// Complejo 09 · single-pass surface finishes. Red = aggregate, green = paint
// erosion, blue = gravity streaks, alpha = branching fractures. All pattern
// data is repeatable, mipmapped and shared with the static equipment.
import * as T from './three.module.min.js';
import {heptaView} from './hepta-fx.js';
import {randomStream} from './navigation.js';
import {clearLight,bakeComplexLight,fieldTexture,shadeOccupants} from './complex-light.js';
import {roomVisibility,packetGeometry} from './complex-visibility.js';
import {clearDressing,complexDressing} from './complex-dressing.js';

const SIZE=512;
let grainData,architecture;
export function releaseSurface(){grainData=architecture=null;clearLight();clearDressing();}
const palette={
 cement:0x353936,sage:0x3e433c,slate:0x373d40,clay:0x46403a,plaster:0x404241,
 deck:0x444441,soffit:0x292b2c
};
const sat=x=>Math.max(0,Math.min(1,x));
function finishBytes(){
 if(grainData)return grainData;
 const n=SIZE,mask=n-1,rng=randomStream(0x9cab),out=new Uint8Array(n*n*4);
 const grain=new Float32Array(n*n),paint=new Float32Array(n*n),runs=new Float32Array(n*n);
 // Periodic value noise, sampled just once per octave, not in the shader.
 function layer(dest,nx,ny,weight){
  const values=Float32Array.from({length:nx*ny},()=>rng()*2-1);
  for(let y=0;y<n;y++){
   const v=y*ny/n,j=v|0,a=j*nx,b=((j+1)%ny)*nx,d=v-j,t=d*d*(3-2*d);
   for(let x=0;x<n;x++){
    const u=x*nx/n,i=u|0,k=(i+1)%nx,f=u-i,s=f*f*(3-2*f);
    const lo=values[a+i]+(values[a+k]-values[a+i])*s;
    const hi=values[b+i]+(values[b+k]-values[b+i])*s;
    dest[y*n+x]+=(lo+(hi-lo)*t)*weight;
   }
  }
 }
 for(const [freq,amt] of [[4,.18],[9,.15],[22,.115],[55,.09],[136,.08],[244,.05]])layer(grain,freq,freq,amt);
 for(const [freq,amt] of [[5,.21],[13,.17],[28,.13],[72,.09],[163,.06]])layer(paint,freq,freq,amt);
 layer(runs,18,4,.20);layer(runs,74,9,.19);layer(runs,217,12,.13);layer(runs,389,19,.08);
 for(let i=0;i<n*n;i++){
  const p=i*4;
  out[p]=255*sat(.5+grain[i]+(rng()-.5)*.31-(rng()<.015?.28:0));
  out[p+1]=255*sat(.5+paint[i]+(rng()-.5)*.11);
  out[p+2]=255*sat(.49+runs[i]+grain[i]*.25);
 }
 function dab(x,y,r,opacity){
  for(let j=Math.floor(y)-1;j<=Math.ceil(y)+1;j++)for(let i=Math.floor(x)-1;i<=Math.ceil(x)+1;i++){
   const d=Math.sqrt((x-i)**2+(y-j)**2),k=((j&mask)*n+(i&mask))*4+3;
   out[k]=Math.max(out[k],Math.round(255*opacity*sat(r+.58-d)));
  }
 }
 function hairline(x,y,angle,len,width,branch){
  let a=angle;
  for(let i=0;i<len;i++){
   if(i%5===0)a+=(rng()-.5)*1.18+.27*(angle-a);
   x+=Math.cos(a)+(rng()-.5)*.46;y+=Math.sin(a)+(rng()-.5)*.46;
   dab(x,y,width*(1-.75*i/len),.58+.4*rng());
   if(branch&&i>8&&rng()<.031)hairline(x,y,a+(rng()<.5?-1:1)*(.56+rng()),9+24*rng(),width*.57,false);
  }
 }
 for(let i=0;i<14;i++)hairline(n*rng(),n*rng(),6.28*rng(),31+111*rng(),.4+.62*rng(),true);
 grainData=out;return out;
}
function patina(){
 const map=new T.DataTexture(finishBytes(),SIZE,SIZE);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}

// Indexed panels have their own longitudinal coordinate. This keeps square
// proportions on oblique runs and gives actual return faces worn corners.
function buildShell(level){
 if(architecture)return architecture;
 const positions=[],normals=[],tints=[],panel=[],indices=[],rng=randomStream(4711);
 function face(points,n,color,width,height,seed){
  const i=positions.length/3;
  for(let k=0;k<4;k++){
   positions.push(...points[k]);normals.push(...n);tints.push(color.r,color.g,color.b);
   panel.push(k>1?width:0,k===0||k===3?0:height,width,seed);
  }
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 const w=level.width/2,d=level.depth/2,h=level.ceilingHeight;
 face([[-w,0,-d],[-w,0,d],[w,0,d],[w,0,-d]],[0,1,0],new T.Color(palette.deck),0,0,0);
 face([[-w,h,d],[-w,h,-d],[w,h,-d],[w,h,d]],[0,-1,0],new T.Color(palette.soffit),-1,0,0);
 const swatches=level.visuals.filter(v=>v.id==='partition');
 let k=0;
 for(const solid of level.solids){
  if(solid.id!=='partition')continue;
  const paint=new T.Color(palette[swatches[k++].mat]).multiplyScalar(.94+.12*rng());
  for(let j=0;j<4;j++){
   const [x,z]=solid.poly[j],[u,v]=solid.poly[(j+1)%4],length=Math.hypot(u-x,v-z);
   face([[x,0,z],[x,h,z],[u,h,v],[u,0,v]],[(v-z)/length,0,(x-u)/length],
    paint,length,h,rng());
  }
 }
 const geo=new T.BufferGeometry();
 for(const [name,a,n] of [['position',positions,3],['normal',normals,3],['color',tints,3],['cxPanel',panel,4]]){
  geo.setAttribute(name,new T.Float32BufferAttribute(a,n));
 }
 geo.setIndex(indices);geo.computeBoundingSphere();
 architecture=geo;return geo;
}

const varyings=`
 varying vec3 cxPosition;
 varying vec3 cxFacing;
`;
const sampling=`
 uniform sampler2D cxFoot;
 uniform sampler2D cxHigh;
 uniform sampler2D cxGrain;
 vec3 cxDecode(vec3 rgb){return rgb*rgb*8.;}
`;
const shellSource=`
 uniform float cxStains;
 // Physical joints with derivative-based antialiasing at glancing angles.
 float cxJoint(vec2 units,vec2 width){
  vec2 fw=max(fwidth(units),vec2(.0001));
  vec2 line=vec2(.5)-abs(fract(units)-.5);
  vec2 mask=(1.-smoothstep(width-.5*fw,width+.5*fw,line))*min(vec2(1.),width*2./fw);
  return max(mask.x,mask.y);
 }
`;
const shellFinish=`
 vec3 wp=cxPosition;
 vec2 projectUV=(wp.xz+cxFacing.xz*.14)*.01+.5;
 vec4 lower=texture2D(cxFoot,projectUV);
 vec4 upper=texture2D(cxHigh,projectUV);
 bool wall=cxFace.z>.0;
 bool deck=cxFace.z==.0;
 float age=cxFace.w;
 vec2 metre=wall?vec2(cxFace.x+age*39.,wp.y+age*15.):wp.xz;
 vec4 rough=texture2D(cxGrain,metre*vec2(.159,.157));
 vec4 spread=texture2D(cxGrain,mat2(.046,-.023,.023,.046)*metre+vec2(.27,.46));
 vec3 base=diffuseColor.rgb;
 float cracks=rough.a*smoothstep(.28,.64,spread.g);
 float chalk=clamp(.73+.45*rough.r+.21*(spread.r-.34),.53,1.32);
 vec3 glow=cxDecode(lower.rgb);
 float contact=1.;
 float gloss=.2;
 if(wall){
  float y=wp.y;
  float edge=min(cxFace.x,cxFace.z-cxFace.x);
  float wear=rough.g*.53+spread.g*.25+rough.b*.14+rough.r*.08;
  float washed=smoothstep(.54,.70,wear);
  float grime=1.-smoothstep(.04,.94,y+.55*(rough.g-.5));
  float streak=smoothstep(.55,.78,rough.b+.25*(spread.r-.55));
  float seeping=streak*(.24+.76*smoothstep(.8,4.15,y+1.9*(spread.g-.5)));
  // Pigmented lower course, interrupted old stripe and a narrow ghost line.
  float lip=y+.033*(rough.r-.5)+.027*(rough.g-.5);
  float lowerPaint=1.-smoothstep(1.17,1.19,lip);
  float stripe=smoothstep(1.245,1.265,lip)*(1.-smoothstep(1.43,1.45,lip));
  stripe+=.57*smoothstep(1.48,1.49,lip)*(1.-smoothstep(1.509,1.519,lip));
  float chip=smoothstep(.56,.64,wear+.105*grime+.07*cracks+(1.-smoothstep(.0,.135,edge))*.18);
  vec3 enamel=mix(vec3(.072,.080,.058),base,.3);
  base=mix(base,enamel,lowerPaint*(1.-chip)*.77);
  vec3 oxide=mix(vec3(.161,.080,.051),vec3(.25,.165,.067),spread.r);
  // Traces of two different paint campaigns meet at the service wing.
  float sector=smoothstep(-12.,16.,wp.x-wp.z*.34+spread.b*10.);
  vec3 band=mix(oxide,vec3(.082,.117,.108),sector);
  stripe*=smoothstep(.21,.43,spread.g+.17*rough.g);
  base=mix(base,band,stripe*(1.-max(chip,washed))*.9);
  // The narrow return at a few passage ends still carries hazard paint.
  if(abs(cxFace.z-1.12)<.012 && age>.42){
   float warning=smoothstep(.04,.11,edge)*(1.-smoothstep(.22,.25,edge));
   float bars=smoothstep(.42,.54,fract((lip+cxFace.x*.78)*3.6));
   warning*=smoothstep(.25,.31,lip)*(1.-smoothstep(1.68,1.73,lip));
   base=mix(base,mix(vec3(.012),vec3(.244,.158,.049),bars),warning*(1.-chip)*.84);
  }
  // Pin holes, formwork joints and scuffed aggregate at the returns.
  vec2 casting=vec2(cxFace.x/2.4,y/2.);
  float joint=cxJoint(casting,vec2(.0028,.0035));
  vec2 hole=abs(fract(casting)-.5)-vec2(.413,.395);
  float pit=(1.-smoothstep(.005,.011+min(.022,fwidth(y)*.3),length(hole)))*(1.-smoothstep(.024,.095,fwidth(y)));
  float corner=1.-smoothstep(.014,.04+.115*rough.g,edge);
  base=mix(base,vec3(.117,.112,.088),corner*(.31+.62*chip));
  base=mix(base,oxide,seeping*smoothstep(.51,.77,spread.g)*.34);
  base*=1.-.32*seeping-.17*washed-.25*joint-.28*pit;
  float plinth=1.-smoothstep(.19,.212,lip);
  base*=1.-plinth*.34;
  contact=(1.-.42*grime)*(1.-.45*smoothstep(3.42,4.,y));
  glow=mix(glow,cxDecode(upper.rgb),smoothstep(.6,4.,y)*.72)*(.61+.21*rough.g);
  gloss=.16+.29*seeping;
 }else if(deck){
  float tiles=step(.5,upper.a);
  vec2 grid=(wp.xz+vec2(.14,.08))/.60;
  vec2 tileIndex=floor(grid);
  float tileTone=texture2D(cxGrain,(tileIndex+.5)*.074,0.).r;
  float line=cxJoint(grid,vec2(.009));
  float rim=cxJoint(grid-vec2(.012),vec2(.011));
  float seam=cxJoint(wp.xz/4.8,vec2(.0014));
  float oil=smoothstep(.58,.68,spread.g*.54+rough.g*.31+spread.r*.15);
  float wet=smoothstep(.55,.71,spread.r*.62+rough.g*.38);
  // A second world-space erosion field selects coherent islands. Unlike
  // screen-space noise this stays locked to the same spots as the eye moves.
  if(cxStains<.999){
   float cellNoise=texture2D(cxGrain,mat2(.037,.019,-.019,.037)*wp.xz+vec2(.61,.32)).g;
   float threshold=cxStains < .55 ? .559 : .443;
   float retained=smoothstep(threshold-.048,threshold+.048,cellNoise);
   oil*=retained;wet*=retained;
  }
  float stain=.16*wet+.30*oil;
  vec3 tile=vec3(.085,.085,.076)*(.76+.40*tileTone+.1*spread.b);
  tile*=1.-line*.56+.12*(rim-line*.35)-.09*rough.b;
  base=mix(base*(1.-.28*seam),tile,tiles)*(1.-stain);
  base=mix(base,vec3(.017,.022,.020),oil*.46);
  contact=lower.a;
  // Leave clean tiles and concrete intact. Cut both the direct highlight
  // and the baked grazing term on the retained stains, feathering the edge.
  gloss=.22+.33*tiles+1.34*wet+1.75*oil;
  if(cxStains<.999)gloss=(.22+.33*tiles)*(1.-smoothstep(0.,.025,max(wet,oil)));
  glow*=1.+gloss*.25*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 }else{
  float seam=cxJoint((wp.xz+1.13)/vec2(2.4,1.2),vec2(.0028,.005));
  float damp=smoothstep(.51,.77,spread.g*.61+rough.g*.39);
  base*=1.-.36*seam-.28*damp;
  glow=cxDecode(upper.rgb);
  contact=.91;
 }
 diffuseColor.rgb=max(vec3(.001),base*chalk*(1.-.68*cracks))*contact;
 specularStrength*=gloss;
 totalEmissiveRadiance+=diffuseColor.rgb*(glow+vec3(.143,.160,.176));
`;

const propFinish=`
 vec2 floorUV=(cxPosition.xz+cxFacing.xz*.086)*.01+.5;
 vec4 ground=texture2D(cxFoot,floorUV);
 vec3 overhead=texture2D(cxHigh,floorUV).rgb;
 vec3 light=mix(cxDecode(ground.rgb),cxDecode(overhead),smoothstep(2.2,3.97,cxPosition.y));
 float upness=clamp(cxFacing.y*.29+.71,.36,1.);
 vec2 faceUV=vec2(cxPosition.x+cxPosition.z*.61,cxPosition.y+cxPosition.z*.72);
 vec4 detail=texture2D(cxGrain,faceUV*.58);
 float finish=.81+.23*detail.r+.14*detail.g;
 diffuseColor.rgb*=finish*(.76+.24*smoothstep(0.,.34,cxPosition.y));
 totalEmissiveRadiance+=diffuseColor.rgb*(light*upness+vec3(.135,.149,.157)+cxEmission);
`;
function surfaceMaterial(textures,shell,control){
 const material=new T.MeshPhongMaterial({vertexColors:true,specular:shell?0x111314:0x161613,shininess:shell?16:19});
 material.onBeforeCompile=shader=>{
  for(const [k,v] of Object.entries(textures))shader.uniforms[k]={value:v};
  shader.uniforms[shell?'cxStains':'cxDistance']=control;
  const extra=shell?'varying vec4 cxFace;':'varying float cxEmission;';
  const attrs=shell?'attribute vec4 cxPanel;':'attribute float cxEmit; attribute vec3 cxOffset; uniform float cxDistance;';
  shader.vertexShader=varyings+extra+attrs+'\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   cxPosition=position;
   cxFacing=normal;
   ${shell?'cxFace=cxPanel;':`cxEmission=cxEmit;
   if(cxDistance>0. && any(notEqual(cxOffset,vec3(0.)))){
    vec3 delta=cxOffset/480.;
    float dist=distance(position-delta,cameraPosition);
    transformed-=delta*smoothstep(cxDistance*.71,cxDistance,dist);
   }`}
  `);
  shader.fragmentShader=varyings+extra+sampling+(shell?shellSource:'')+shader.fragmentShader.replace(
   '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(shell?shellFinish:propFinish));
 };
 material.customProgramCacheKey=()=>shell?'cx09-concrete-1':'cx09-equipment-1';
 return material;
}

// The loader drains the same builder incrementally. Keep the synchronous
// entry point available for existing callers.
export function buildInterior(...args){
 const work=prepareSurface(...args);
 for(;;){const next=work.next();if(next.done)return next.value;}
}
export function* prepareSurface(view){
 const hepta=view.match?.hepta;
 if(hepta)yield* hepta.plan.prepare();
 const level=view.level,{foot,high}=bakeComplexLight(level);
 yield 'Texturas interiores';
 const textures={cxFoot:fieldTexture(foot),cxHigh:fieldTexture(high),cxGrain:patina()};
 const stains={value:1},detail={value:0};
 yield 'Muros y superficies';
 const shell=new T.Mesh(buildShell(level),surfaceMaterial(textures,true,stains));
 shell.name='Complejo 09 · obra civil';
 const props=surfaceMaterial(textures,false,detail);
 yield 'Mobiliario e instalaciones';
 const dressing=complexDressing(level);
 yield 'Visibilidad por sectores';
 for(const geo of dressing){
  const batch=new T.Mesh(packetGeometry(geo),props);
  batch.name='Complejo 09 · instalaciones';shell.add(batch);
 }
 // Keep the game geometry available to original raycasts. Neither the
 // baked surfaces nor the visible dressing enter any collision registry.
 for(const mesh of view.architecture)mesh.visible=false;
 // Relight the existing atlas without touching its contents or menu copy.
 let signMaterial;
 for(const sign of view.mapBackdrop){
  if(!sign.isMesh||!sign.material?.map?.isCanvasTexture||!sign.material.isMeshBasicMaterial)continue;
  const old=sign.material;
  sign.geometry.computeVertexNormals();
  sign.material=new T.MeshLambertMaterial({map:old.map,side:old.side,color:0xbab9ab});
  old.dispose();
  signMaterial=sign.material;
 }
 view.scene.add(shell);
 view.mapBackdrop.push(shell);
 const cull=roomVisibility(level,shell.children);
 const oldBefore=view.scene.onBeforeRender;
 view.scene.onBeforeRender=function(renderer,scene,camera,renderTarget){
  oldBefore.call(this,renderer,scene,camera,renderTarget);
  cull(camera,detail.value);
 };
 return {
  shell,hepta:hepta?heptaView(view):null,
  setProfile(profile){stains.value=profile.stains;detail.value=profile.detail;},
  shade:()=>shadeOccupants(view,textures.cxFoot,signMaterial),
  dispose(){view.scene.onBeforeRender=oldBefore;for(const tex of Object.values(textures))tex.dispose();}
 };
}
