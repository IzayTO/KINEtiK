import * as T from './three.module.min.js';
import {PropParts} from './prop-geometry.js';
import {AREA_LIMIT} from './ordnance.js';
import {BOLT_CAP, EMBED_CAP} from './special-combat.js';
import {WEAPONS} from './combat.js';
import {obstruction} from './navigation.js';

// Four periodic noise fields in one tile. Independent low/high bands keep the
// large rolls coherent while the edges break up. Nothing is redrawn on a canvas.
function turbulence(){
 const N=128,pixels=new Uint8Array(N*N*4),field=new Float32Array(N*N);
 let state=5419;
 const ease=x=>x*x*(3-2*x);
 for(let c=0;c<4;c++){
  field.fill(0);
  let weight=1,sum=0;
  for(let n=c===3?16:4;n<=64;n*=2){
   const cell=new Float32Array(n*n);
   for(let i=0;i<cell.length;i++){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    cell[i]=state/4294967296;
   }
   for(let y=0;y<N;y++){
    const v=y*n/N,b=Math.floor(v),dy=ease(v-b),r=b*n,s=((b+1)%n)*n;
    for(let x=0;x<N;x++){
     const u=x*n/N,a=Math.floor(u),dx=ease(u-a),d=(a+1)%n;
     const lo=cell[r+a]+(cell[r+d]-cell[r+a])*dx;
     const hi=cell[s+a]+(cell[s+d]-cell[s+a])*dx;
     field[y*N+x]+=weight*(lo+(hi-lo)*dy);
    }
   }
   sum+=weight;weight*=.60;
  }
  for(let i=0;i<field.length;i++)pixels[i*4+c]=Math.round(255*field[i]/sum);
 }
 const t=new T.DataTexture(pixels,N,N);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
const vertexShader=`
 attribute vec3 flame;
 varying vec2 st;
 varying vec3 fx;
 void main(){
  st=uv;fx=flame;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragmentShader=`
 uniform float clock, exposure;
 uniform sampler2D field;
 varying vec2 st;
 varying vec3 fx;
 void main(){
  bool stream=fx.x>1.5;
  bool pool=fx.x<.5;
  float t=clock, seed=pool?0.:fx.y;
  vec2 p=st;
  // Two independent angular coordinates meet at the core. Opposite lobes
  // advect together, without a mirrored edge or a bullseye in first person.
  if(stream) p=vec2(st.y*.32+fx.x-2.,st.x*1.85);
  else if(!pool) p.y*=.58;
  vec2 drift=pool?vec2(t*.12,-t*.11):vec2(.036*t,-t*(stream?2.08:.74));
  vec4 curl=texture2D(field,p+drift*.71+seed);
  vec2 w=(curl.rg-.5)*vec2(.40,.28);
  vec4 f=texture2D(field,p+drift+w+seed*.317);
  vec4 micro=texture2D(field,p*2.47+drift*1.51+w.yx*.68+seed);
  float eddy=1.26*(f.g-.5)+.62*(curl.b-.5)+.63*(micro.r-.5)+.30*(f.a-.5);
  float h=st.y, heat, density, smoke=0.;
  if(pool){
   // Each floor spoke has its own contact point and a feathered perimeter.
   float rim=1.-smoothstep(.72,1.01,fx.y);
   heat=.26+eddy*.87;
   density=rim*(.25+.64*smoothstep(-.26,.3,eddy));
  }else{
   float burn=stream?(.97-.30*st.x):.55;
   float taper=stream?(.18+.82*smoothstep(.0,.5,st.x)):1.;
   heat=burn-h+eddy*taper;
   float feather=1.-smoothstep(.70,1.,h);
   density=smoothstep(-.16,.10,heat)*feather;
   smoke=.24*smoothstep(.23,.64,h)*feather*smoothstep(-.49,.12,heat);
   if(stream){
    // Continuous pale core at the injector, turning gold in the mixing plume.
    heat+=.33*(1.-smoothstep(.0,.4,st.x))+.17;
    heat+=.17*smoothstep(.57,.82,micro.a);
    density*=1.-smoothstep(.86,1.035,st.x);
   }
  }
  float a=fx.z*max(density,smoke);
  if(a<.012) discard;
  vec3 rgb=mix(vec3(.19,.017,.003),vec3(1.,.115,.009),smoothstep(-.16,.22,heat));
  rgb=mix(rgb,vec3(1.,.58,.045),smoothstep(.14,.64,heat));
  rgb=mix(rgb,vec3(1.,.965,.61),smoothstep(.55,1.12,heat));
  float filament=smoothstep(.57,.82,micro.b)*smoothstep(.38,.62,f.r);
  rgb=mix(rgb,vec3(1.,.81,.32),filament*.48);
  rgb=mix(vec3(.10,.065,.046),rgb,smoothstep(.02,.27,density));
  gl_FragColor=vec4(rgb*exposure,a);
  #include <colorspace_fragment>
 }`;

function boltMesh(){
 const p=new PropParts(),r=[Math.PI/2,0,0];
 p.add(new T.CylinderGeometry(.009,.009,.493,6),0x52646c,[0,0,.253],r);
 p.add(new T.CylinderGeometry(.018,.001,.058,6),0xc5d4d6,[0,0,.029],r);
 for(let i=0;i<3;i++){
  const angle=i*Math.PI*2/3;
  p.box(i===1?0xffec9b:0xff6022,[.019*Math.cos(angle),.019*Math.sin(angle),.433],[.03,.005,.106],[0,0,angle]);
 }
 p.add(new T.CylinderGeometry(.011,.011,.021,6),0xffa42c,[0,0,.499],r);
 const mesh=new T.InstancedMesh(p.finish(),new T.MeshLambertMaterial({vertexColors:true}),BOLT_CAP+EMBED_CAP);
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);return mesh;
}
const angles=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const NEG_Z=new T.Vector3(0,0,-1),ONE=new T.Vector3(1,1,1);
const VERTICES=AREA_LIMIT*(49*9+1)+24*120;
export class Combustion{
 constructor(view){
  this.view=view;
  const g=this.g=new T.BufferGeometry();
  for(const [key,n] of [['position',3],['uv',2],['flame',3]])g.setAttribute(key,new T.BufferAttribute(new Float32Array(VERTICES*n),n).setUsage(T.DynamicDrawUsage));
  g.setIndex(new T.BufferAttribute(new Uint16Array(VERTICES*6),1).setUsage(T.DynamicDrawUsage));
  const tile=turbulence();
  this.uniforms={clock:{value:0},exposure:{value:1},field:{value:tile}};
  const material=new T.ShaderMaterial({uniforms:this.uniforms,vertexShader,fragmentShader,
   transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  // World disposal collects texture-valued properties on materials.
  material.flowTexture=tile;
  this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=5;
  this.arrows=boltMesh();view.scene.add(this.mesh,this.arrows);
  this.root=new T.Vector3();this.point=new T.Vector3();this.dir=new T.Vector3();
  this.q=new T.Quaternion();this.matrix=new T.Matrix4();
  this.reset();
 }
 reset(){this.arrows.visible=this.mesh.visible=false;this.arrows.count=0;this.g.setDrawRange(0,0);}
 begin(t,dim){
  this.uniforms.clock.value=t;this.uniforms.exposure.value=dim;
  this.n=this.count=this.arrows.count=0;
 }
 vertex(x,y,z,u,v,kind,seed,alpha){
  const i=this.n++,a=this.g.attributes;
  a.position.setXYZ(i,x,y,z);a.uv.setXY(i,u,v);a.flame.setXYZ(i,kind,seed,alpha);return i;
 }
 tri(a,b,c){
  const ii=this.g.index.array;
  ii[this.count++]=a;ii[this.count++]=b;ii[this.count++]=c;
 }
 strip(i){this.tri(i-2,i-1,i);this.tri(i,i-1,i+1);}
 spill(z,shape,growth,fade,far,quality){
  // Warp a continuous pool and low folds of flame to the collision-sampled
  // outline. Use world-length UVs so the base stays anchored as it spreads.
  const edge=shape.edge,N=edge.length-1,t=this.uniforms.clock.value;
  const center=this.vertex(z.x,z.y+.032,z.z,z.x*.32,z.z*.32,0,0,fade*.84);
  for(let i=0;i<=N;i++){
   const e=edge[i],x=z.x+(e.x-z.x)*growth,Z=z.z+(e.z-z.z)*growth;
   const n=this.vertex(x,z.y+(e.y-z.y)*growth+.032,Z,x*.32,Z*.32,0,1,fade*.84);
   if(i)this.tri(center,n-1,n);
  }
  const rings=far?2:quality<.68?3:4;
  for(let j=0;j<rings;j++){
   const seed=(z.id*.711+j*.254)%1,k=(j+.72)/rings,repeat=Math.round(13*k);
   for(let i=0;i<=N;i++){
    const e=edge[i],a=i/N*6.2831853;
    const r=growth*(k+.067*Math.sin(5*a+seed*38)+.035*Math.cos(9*a-seed*16))*.97;
    const x=z.x+(e.x-z.x)*r,Z=z.z+(e.z-z.z)*r,y=z.y+(e.y-z.y)*r+.013;
    const h=(1.55+.32*Math.sin(a*7+t*3.7+seed*21)+.37*Math.cos(3*a-seed*8-t*2.3))*
      (.46+.54*fade)*Math.min(1,growth*4)*Math.min(1,Math.hypot(e.x-z.x,e.z-z.z)*.65);
    const n=this.vertex(x,y,Z,repeat*i/N,0,1,seed,fade*.89);
    this.vertex(x+.08*h,y+h,Z-.045*h,repeat*i/N,1,1,seed,fade*.89);
    if(i)this.strip(n);
   }
  }
 }

 nozzle(a,jet,local){
  const view=this.view,root=this.root;
  if(local){
   // Reproject the actual nozzle. The hands and map have different FOVs.
   view.models[7].muzzle.getWorldPosition(root).project(view.gunCamera);
   root.z=.3;root.unproject(view.camera).sub(view.camera.position).normalize()
    .multiplyScalar(Math.min(.70,jet.length*.40)).add(view.camera.position);
  }else{
   root.copy(jet.o);
   for(const r of view.soldiers?.rigs||[])if(r.bot===a){
    root.set(0,.022,-.566).applyMatrix4(r.gun.matrixWorld);break;
   }
  }
  // A viewmodel can be drawn inside a wall. The effect must stay in front of it.
  if(root.distanceToSquared(jet.o)>jet.length*jet.length||obstruction(jet.near,jet.o,root)<.999)root.copy(jet.o);
 }
 plume(a,jet,local){
  const range=WEAPONS[7].range,L=jet.length;
  if(L<.045)return;
  this.nozzle(a,jet,local);
  const root=this.root,d=jet.dir,r=Math.hypot(d.x,d.z)||1,rx=-d.z/r,rz=d.x/r;
  const seed=a.id*.133%1,t=this.uniforms.clock.value;
  const strength=Math.min(1,(jet.until-t)*20);
  const reach=Math.min(1,(t-jet.start+.012)*14*range/L);
  // Joined longitudinal sections share the axis. The transverse fans keep a
  // real cross section when the camera is looking straight down the stream.
  let previous=0;
  for(let j=0;j<=9;j++){
   const u=j/9,mid=this.point.lerpVectors(root,jet.end,u*reach);
   const x=mid.x,y=mid.y,z=mid.z;
   const alpha=strength*(local?.42:.87);
   const axis=this.vertex(x,y,z,u,0,2,seed,alpha);
   const wobble=5*u-5.9*t+a.id;
   for(let i=0;i<=8;i++){
    const k=i%8,cos=angles[k][0],sin=angles[k][1];
    const clip=Math.min(jet.edges[k],jet.edges[(k+7)%8],jet.edges[(k+1)%8])/L;
    const progress=u*clip*reach;
    const radius=Math.min(.029,L*.04)+(.84*L/range)*progress*
     (.80+.10*Math.sin(wobble+cos*5)+.08*Math.sin(wobble*2+sin*4));
    const h=radius*cos,v=radius*(sin+.045*progress);
    mid.lerpVectors(root,jet.end,progress);
    const edge=this.vertex(mid.x+rx*h-rz*d.y*v,mid.y+r*v,mid.z+rz*h+rx*d.y*v,u,1,2+cos*.31,seed+sin*.26,alpha);
    if(j&&i<8){
     const last=previous+i+1;
     this.tri(previous,last,axis);this.tri(axis,last,edge);
    }
    if(i&&(j===4||j===7||j===9))this.tri(axis,edge-1,edge);
   }
   previous=axis;
  }
 }
 embers(a){
  const p=a.body,base=p.y+p.height*.32,t=this.uniforms.clock.value;
  for(let i=0;i<=8;i++){
   const c=angles[i%8],x=p.x+c[0]*.30,z=p.z+c[1]*.28;
   const n=this.vertex(x,base,z,i*.25,0,1,.27,.59);
   this.vertex(x+.05,base+.99+.15*Math.sin(i*2.356+t*5),z,i*.25,1,1,.27,.59);
   if(i)this.strip(n);
  }
 }
 bolt(b,moving){
  const pos=this.point;
  if(moving){
   pos.lerpVectors(b.prev,b.p,this.view.visualAlpha??1);
   const view=this.view;
   if(b.owner.human&&b.travel<5&&view.models[6].root.visible&&!view.match.remote.engaged){
    // The simulation always starts on the sight ray. Ease the *drawn* bolt
    // off the projected rail over its first few metres without moving a hit.
    const k=1-b.travel/5;
    const rail=view.models[6].muzzle.getWorldPosition(this.root).project(view.gunCamera);
    rail.z=.3;rail.unproject(view.camera).sub(view.camera.position).normalize();
    const tangent=this.dir.copy(b.dir);
    rail.addScaledVector(tangent,-rail.dot(tangent));
    const start=this.dir.copy(pos).addScaledVector(rail,k*k*.86);
    if(obstruction(b.near||view.match.world.colliders,pos,start)>.999)pos.copy(start);
   }
  }else pos.copy(b.p);
  this.q.setFromUnitVectors(NEG_Z,this.dir.copy(b.dir));
  this.arrows.setMatrixAt(this.arrows.count++,this.matrix.compose(pos,this.q,ONE));
 }
 finish(){
  const m=this.view.match,t=this.uniforms.clock.value;
  if(m.special&&!m.nuclear?.restricted){
   for(const a of m.actors){
    if(!a.alive)continue;
    const local=a.human&&!m.remote.engaged;
    if(a.scorch&&!local)this.embers(a);
    if(a.jet?.until>t&&a.arsenal.selected===7&&!a.held&&!a.throwAction)this.plume(a,a.jet,local);
   }
   if(m.special.flying)for(const b of m.special.bolts)if(b.active)this.bolt(b,true);
   if(m.special.lastEmbed>t)for(const b of m.special.embedded)if(b.until>t)this.bolt(b,false);
  }
  this.arrows.visible=this.arrows.count>0;
  if(this.arrows.visible)this.arrows.instanceMatrix.needsUpdate=true;
  this.mesh.visible=this.count>0;
  this.g.setDrawRange(0,this.count);
  if(!this.count)return;
  for(const key in this.g.attributes){
   const a=this.g.attributes[key];
   a.clearUpdateRanges();a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true;
  }
  const ii=this.g.index;ii.clearUpdateRanges();ii.addUpdateRange(0,this.count);ii.needsUpdate=true;
 }
}
