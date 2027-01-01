import * as T from './three.module.min.js';

const opticalGLSL=`
 uniform float heatMode,heatShape,heatClock;
 uniform mat3 heatAperture;
 uniform vec2 heatViewport;
 bool inLens(){
  vec3 local=heatAperture*vec3(gl_FragCoord.xy*heatViewport-1.,1.);
  vec2 uv=abs(local.xy/local.z);
  return (heatShape<1.5?length(uv):max(uv.x,uv.y))<=1.;
 }
 // False-colour response in the original depth-tested pass. Scan ripple
 // perturbs luminance only, never the positions used to aim or test cover.
 vec3 opticalSweep(vec3 color){
  float y=gl_FragCoord.y+.66*sin(gl_FragCoord.x*.027+heatClock*2.7);
  return color*(.973+.025*sin(y*2.0944)+.018*sin(y*.039-heatClock*3.));
 }
 vec3 coldSignal(vec3 rgb){
  float signal=clamp(dot(rgb,vec3(.2126,.7152,.0722)),0.,1.);
  if(heatMode>2.5){
   vec3 blue=mix(vec3(.012,.032,.128),vec3(.025,.314,.89),smoothstep(.0,.76,signal));
   return opticalSweep(mix(blue,vec3(.12,.90,.99),smoothstep(.60,1.,signal)));
  }
  return mix(vec3(.045,.11,.30),vec3(.27,.62,.96),sqrt(signal));
 }
`;

// Apply false colour after fog and conversion to display colour. This also covers
// custom weather shaders, lines, sprite halos and unlit effects.
function finishShader(source,body){
 return opticalGLSL+source.replace(/void\s+main\s*\(\s*(?:void)?\s*\)/,'void renderSource()')+
  '\nvoid main(){renderSource();'+body+'}';
}

// The sight samples the existing depth-tested soldier pass. Its projected aperture
// follows the actual rear lens, even with cant, recoil or dynamic resolution.
export class ThermalSight{
 constructor(model){
  this.model=model;this.enabled=false;
  this.watched=new WeakSet();this.worldMaterials=new WeakSet();
  this.actorMaterials=new WeakSet();
  this.visit=node=>{
   if(node.isGroup||node.isScene){
    if(!this.watched.has(node)){
     this.watched.add(node);node.addEventListener('childadded',this.onAdded);
    }
   }
   if(Array.isArray(node.material)){for(const m of node.material)this.prepareMaterial(m);}
   else if(node.material)this.prepareMaterial(node.material);
  };
  this.onAdded=e=>{
   if(this.ready&&!this.match?.ended)e.child.traverse(this.visit);
  };
  this.uniforms={heatClock:{value:0},heatMode:{value:0},heatShape:{value:0},heatAperture:{value:new T.Matrix3()},heatViewport:{value:new T.Vector2()}};
  this.clip=new T.Matrix4();
  this.glass=model.circleSight.children.find(o=>o.material?.vertexColors).material;
  this.marks=model.circleSight.children.find(o=>o.isLineSegments).material;
  const vertices=[];
  for(let quadrant=0;quadrant<4;quadrant++)for(let step=0;step<5;step++){
   for(const n of [step,step+1]){const t=quadrant*Math.PI/2+.23+n*.19;
    vertices.push(.019*Math.cos(t),.019*Math.sin(t),.0035);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const material=new T.LineBasicMaterial({color:0xffb358,transparent:true,opacity:.83,depthWrite:false});
  this.hologram=new T.LineSegments(geometry,material);this.hologram.visible=false;this.hologram.renderOrder=4;
  model.rear.add(this.hologram);
 }
 attach(batch,match){
  this.match=match;
  for(const {mesh,parts} of batch.batches){
   const mask=Float32Array.from(parts,p=>p.weapon!==null?0:match.enemy(match.player,p.bot)?1:-1);
   mesh.geometry.setAttribute('enemyHeat',new T.InstancedBufferAttribute(mask,1));
  }
  for(const mat of [batch.material,batch.ledMaterial]){
   this.actorMaterials.add(mat);
   const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.onBeforeCompile=(shader,renderer)=>{
    original.call(mat,shader,renderer);
    Object.assign(shader.uniforms,this.uniforms);
    shader.vertexShader='attribute float enemyHeat; varying float isWarm;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nisWarm=enemyHeat;');
    shader.fragmentShader='varying float isWarm;float bodyHeat;\n'+shader.fragmentShader.replace(
     '#include <opaque_fragment>',
     'bodyHeat=clamp(.20+.60*abs(normal.z)+.20*dot(outgoingLight,vec3(.33)),0.,1.);\n#include <opaque_fragment>');
    shader.fragmentShader=finishShader(shader.fragmentShader,`
     if(heatMode>2.5){
      gl_FragColor.rgb=abs(isWarm)>.5?
       opticalSweep(mix(vec3(1.,.67,.015),vec3(1.,.985,.76),smoothstep(.25,1.,bodyHeat))):
       coldSignal(gl_FragColor.rgb);
     }else if(heatMode>.5 && inLens()){
      if(isWarm>.5){
       gl_FragColor.rgb=heatMode>1.5?
        mix(vec3(1.,.86,.12),vec3(1.,.16,.055),bodyHeat):
        mix(vec3(.98,.40,.12),vec3(1.,.94,.70),bodyHeat*bodyHeat);
      }else if(heatMode>1.5)gl_FragColor.rgb=coldSignal(gl_FragColor.rgb);
     }`);

   };
   mat.customProgramCacheKey=()=>key+'-thermal-aperture-v1';
  }
 }
 prepareMaterial(material){
  if(!material||this.actorMaterials.has(material)||this.worldMaterials.has(material))return;
  this.worldMaterials.add(material);
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  const attenuate=material.blending===T.AdditiveBlending?'gl_FragColor.a*=.30;':'';
  material.onBeforeCompile=(shader,renderer)=>{
   before.call(material,shader,renderer);
   Object.assign(shader.uniforms,this.uniforms);
   shader.fragmentShader=finishShader(shader.fragmentShader,
    'if(heatMode>2.5 || (heatMode>1.5 && inLens())){gl_FragColor.rgb=coldSignal(gl_FragColor.rgb);'+attenuate+'}');
  };
  material.customProgramCacheKey=()=>key+'-cold-output';
  material.needsUpdate=true;
 }
 // Install the aperture after all environment, atlas and colour hooks. Both
 // thermal palettes and the unfiltered view use the same compiled programs.
 prepare(view){
  this.uniforms.heatMode.value=0;this.uniforms.heatShape.value=0;
  this.lastMode=-1;this.hologram.visible=false;
  view.scene.traverse(this.visit);
  this.ready=true;
  if(!view.renderer)return;
  // compile() uses the actual fog and light counts, including hidden objects.
  // The rear assembly contains the initially hidden reticle line material.
  view.renderer.compile(view.scene,view.camera);
  view.renderer.compile(this.model.rear,view.gunCamera,view.gunScene);
 }
 update(v,input){
  const m=v.match,p=m?.player,a=p?.arsenal;
  const active=!!(this.enabled&&p?.alive&&a.selected===1&&input.aim&&v.aim>.55&&
   !a.reload&&!p.held&&!p.throwAction&&!p.opening&&!p.consuming&&v.models[1].root.visible&&
   !m.remote.engaged&&!m.staging&&!m.ended&&!m.nuclear.restricted);
  const mode=active?Number(this.enabled):0;
  if(this.lastMode!==mode){
   this.lastMode=mode;this.glass.visible=mode!==2;
   this.active=active;this.hologram.visible=active;this.marks.color.setHex(active?0xffc466:0xe1e8ef);
   this.marks.opacity=active?1:.66;this.glass.color.setHex(active?0xe8b879:0xffffff);
  }
  const u=this.uniforms;
  const sensor=m?.drone?.active&&m.drone.thermal&&m.drone.owner===(v.observer??p);
  u.heatMode.value=sensor?3:mode;
  if(sensor)u.heatClock.value=m.time-m.drone.born;
  if(!active){u.heatShape.value=0;return;}
  const round=this.model.circleSight.visible,r=round?.040:.035;
  this.model.rear.updateWorldMatrix(true,false);
  this.clip.multiplyMatrices(v.gunCamera.projectionMatrix,v.gunCamera.matrixWorldInverse).multiply(this.model.rear.matrixWorld);
  const e=this.clip.elements,z=0;
  u.heatAperture.value.set(e[0]*r,e[4]*r,e[12]+z*e[8],e[1]*r,e[5]*r,e[13]+z*e[9],e[3]*r,e[7]*r,e[15]+z*e[11]).invert();
  if(v.renderer)v.renderer.getDrawingBufferSize(u.heatViewport.value);
  else u.heatViewport.value.set(v.width,v.height);
  u.heatViewport.value.set(2/u.heatViewport.value.x,2/u.heatViewport.value.y);
  u.heatShape.value=round?1:2;
 }
}
