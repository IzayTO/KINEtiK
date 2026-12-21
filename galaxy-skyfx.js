import * as T from './three.module.min.js';
import {radial} from './galaxy-core.js';

const {sin,cos,exp,PI}=Math;
const sectors=[0,2.65,.34],arcs=[2.07,1.59,1.32];
function smooth(t){
 t=Math.max(0,Math.min(t,1));
 return t*t*(3-2*t);
}
// Small linear RGBA masks. Both are generated just once per environment.
function sheet(w,h,pixel){
 const a=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w;i++)for(let j=0;j<h;j++)pixel(a,4*(i+j*w),i/(w-1),j/(h-1));
 const t=new T.DataTexture(new Uint8Array(a.buffer),w,h);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.needsUpdate=true;return t;
}
// Pre-bake the braided wake in the existing linear mask. The leading edge
// shares its origin with the instanced core. No per-fragment noise at runtime.
function incandescent(){
 const bell=x=>exp(-x*x);
 return sheet(256,96,(a,k,u,v)=>{
  const r=1-u,drift=.018*sin(19*u)+.012*sin(57*u+.8)+.006*sin(149*u);
  const y=(v-.5)*2-u*(drift+.048*sin(11*u));
  const ripple=.11*sin(41*u+2*sin(17*u))+.052*sin(117*u)+.027*sin(207*u);
  const radius=(.021+.065*r)*(1+ripple);
  const shock=bell(u/.073)*bell(y/.185),hot=bell(y/radius);
  const haze=bell(y/(.19+.14*sin(PI*u)))*(.39+.075*sin(89*y+9*u+sin(31*u)));
  const fringe=(.045+.105*u)*(1+ripple);
  const white=bell((y-.51*fringe-.022*sin(26*u)-.007*cos(124*u))/(.012+.012*r));
  const gold=bell((y+.81*fringe+.026*sin(34*u+sin(57*u)))/(.014+.019*r));
  const split=bell((y-1.48*fringe-.04*sin(16*u)-.009*sin(99*u))/.018)*smooth(8*u);
  const flare=hot*(.89+.1*sin(39*u))+.78*white+.82*shock;
  const stream=gold*(.64+.28*sin(18*u))+.5*split;
  a[k]=255;
  a[k+1]=255*(.3+.38*r+.51*flare+.31*stream);
  a[k+2]=255*(.042+.19*r*r+(.52+.42*r)*flare+.09*stream);
  a[k+3]=255*(flare+stream+haze+.21*exp(-5.1*Math.abs(y)))*
   (1-smooth(u))**.57*smooth(5*(1-Math.abs(y)));
 });
}
function auroralVeil(){
 // Aligned fine rays emerge from a folded lower arc and disperse into violet.
 return sheet(512,128,(a,k,u,v)=>{
  const x=u+.016*sin(u*31)+.004*sin(121*u),p=x*PI*2;
  const foot=.16+.05*cos(p*4)+.018*sin(12*p);
  const comb=(.5+.5*cos(107*p+sin(39*p)))**4;
  const striae=.64+.21*sin(47*p)+.18*sin(73*p)+.48*comb;
  const gate=.66+.18*sin(9*p)+.14*cos(17*p)+.12*sin(31*p);
  const y=(v-foot)/(.77+.09*sin(p*5)+.06*cos(28*p)+.09*comb);
  const base=exp(-Math.abs(y)*14),ray=exp(-2*Math.max(0,y))*smooth(1+y*23)*striae;
  const high=smooth((y-.16)*2.2),blue=smooth((y+.015)*8);
  a[k]=255*(.045+.26*base+.41*high);
  a[k+1]=255*(.88+.14*base-.48*blue-.32*high);
  a[k+2]=255*(.83+.17*blue);
  a[k+3]=255*(.53*base+ray*.81+.13*exp(-Math.abs(y)*3))*gate*
   smooth(u*8)*smooth((1-u)*8)*smooth((1-y)*3)*smooth(v*11)*smooth((1-v)*6);
 });
}
function light(map){
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:true,
  blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,fog:false});
 mat.forceSinglePass=true;
 return mat;
}
function fireball(root){
 const plane=new T.PlaneGeometry(),tail=new T.Mesh(plane,light(incandescent()));
 const embers=new T.InstancedMesh(plane,light(radial([[0,'#ffffff'],[.16,'#fffffffb'],
  [.32,'#fff8e67b'],[.55,'#ffe1bb2d'],[1,'#ff965600']])),32);
 embers.instanceMatrix.setUsage(T.DynamicDrawUsage);
 tail.name='Bólido / plasma';embers.name='Bólido / núcleo';
 for(const o of [tail,embers]){
  o.visible=false;o.frustumCulled=false;o.renderOrder=4;root.add(o);
 }
 tail.matrixAutoUpdate=false;
 const head=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3(),eye=new T.Vector3();
 const pos=new T.Vector3(),scale=new T.Vector3(),matrix=new T.Matrix4(),c=new T.Color();
 function spark(camera,size,hex,intensity){
  matrix.compose(pos,camera.quaternion,scale.set(size,size,1));
  embers.setMatrixAt(embers.count,matrix);
  embers.setColorAt(embers.count++,c.setHex(hex).multiplyScalar(intensity));
 }
 return function fly(f,t,camera,quality){
  const show=!!f&&t>=f.start&&t<f.end;
  tail.visible=embers.visible=show;
  if(!show)return;
  const age=t-f.start,u=age/(f.end-f.start),s=2*u-1;
  const fade=smooth(age/.5)*smooth((f.end-t)/.85);
  const pulse=.96+.045*sin(age*13)+.03*sin(age*26+f.spread);
  head.set(f.dx*s*144-f.dz*f.offset,f.height-f.slope*s+7*(1-s*s),f.dz*s*144+f.dx*f.offset);
  axis.set(-144*f.dx,f.slope+14*s,-144*f.dz).normalize();
  eye.subVectors(camera.position,head).normalize();
  across.crossVectors(eye,axis).normalize();
  eye.crossVectors(axis,across);
  const length=12+88*smooth(age/1.85);
  tail.matrix.makeBasis(axis,across,eye).scale(scale.set(length,20.8*pulse,1))
   .setPosition(pos.copy(head).addScaledVector(axis,length*.5));
  tail.matrixWorldNeedsUpdate=true;tail.material.opacity=fade*.97;
  embers.count=0;embers.material.opacity=fade;pos.copy(head);
  spark(camera,39*pulse,0xff8534,.27);
  spark(camera,22*pulse,0xffb055,.48);
  spark(camera,13*pulse,0xffdc90,1.12);
  spark(camera,8.7*pulse,0xfff9eb,1.88);
  spark(camera,5.4,0xffffff,1.93);
  const count=Math.round(26*quality);
  for(let i=0;i<count;i++){
   const key=i*7.91+f.spread,life=age*(.52+.21*sin(key))+i*.618;
   const q=life-Math.floor(life),w=smooth(8*q)*smooth((1-q)*3);
   pos.copy(head).addScaledVector(axis,q*length*(.63+.32*sin(key*3)))
    .addScaledVector(across,(.35+q*7.4)*cos(key*2.3)+.44*q*sin(6*age+key));
   pos.y-=(2.9+1.4*sin(key))*q*q;
   spark(camera,1.25+2.48*(1-q)+.73*cos(key),i%3?0xffbd60:0xfff9e6,
    w*(1.16+.53*sin(t*16+key)+.28*cos(9*q+key)));
  }
  embers.instanceMatrix.needsUpdate=true;embers.instanceColor.needsUpdate=true;
 };
}
// Three strips share one material and draw. Only their silhouettes move.
function curtains(root){
 const n=72,g=new T.BufferGeometry(),uv=[],indices=[];
 for(let j=0;j<3;j++)for(let i=0;i<=n;i++){
  const k=uv.length/2,u=j===1?1-i/n:i/n;
  uv.push(u,0,u,1);if(i)indices.push(k-2,k,k+1,k-2,k+1,k-1);
 }
 const xyz=new T.BufferAttribute(new Float32Array(uv.length*1.5),3).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',xyz);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
 const mesh=new T.Mesh(g,light(auroralVeil()));
 mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=1;mesh.name='Arcos geomagnéticos';
 root.add(mesh);
 return function wave(storm,time,quality){
  const show=!!storm&&time>=storm.start&&time<storm.end;
  mesh.visible=show;
  if(!show)return 0;
  const age=time-storm.start,fade=smooth(age/2.6)*smooth((storm.end-time)/2.8);
  const count=quality>.8?3:2;
  mesh.material.opacity=fade*.65;g.setDrawRange(0,count*6*n);
  let k=0;
  for(let j=0;j<count;j++){
   const phi=storm.azimuth+sectors[j],arc=arcs[j];
   const t=storm.seed+j*2.8+age*(j===1?-.36:.43);
   for(let i=0;i<=n;i++){
    const u=i/n,a=phi+arc*(u-.5)+.043*sin(t+u*11);
    const fold=sin(u*14+t)+.43*sin(31*u-.7*t);
    const r=164-13*j+9*fold,base=25+8*j+8*fold+5*cos(5*u-t);
    const high=base+72+17*sin(10*u+t*.84)+9*fold;
    xyz.setXYZ(k++,cos(a)*r,base,sin(a)*r);
    xyz.setXYZ(k++,cos(a+.065)*(r-22),high,sin(a+.065)*(r-22));
   }
  }
  xyz.needsUpdate=true;
  return fade*(.035*sin(3.1*age)+.046*cos(5.4*age)-.035);
 };
}
export function skyEvents(root,lamps){
 const fly=fireball(root);
 let wave=null;
 function reset(){fly(null);wave?.(null);lamps.color.setScalar(1);}
 function update(m,camera,q){
  const sky=m.orbit?.sky,t=m.time;
  fly(sky?.flight,t,camera,q);
  if(sky?.storm&&!wave)wave=curtains(root);
  if(wave)lamps.color.setScalar(1+wave(sky?.storm,t,q));
 }
 return {update,reset};
}
