// Only for the static room dressing. The original 16 batches and their
// frustum bounds stay intact. A packet is a few nearby whole primitives.
import * as T from './three.module.min.js';
const cell=3.2;
const half=cell/2;

// In wall coordinates, the segment from eye to object must cross v=0.
// Bound the crossing interval for the ENTIRE eye cell and object box.
// A single solid partition must cover that whole interval. Corners,
// openings and uncertain cases are deliberately left to the depth buffer.
function covered(p,x,z,walls){
 for(let i=0;i<walls.length;i++){
  const w=walls[i],a=(z-w.z)*w.c-(x-w.x)*w.s;
  if(Math.abs(a)<=w.eye)continue;
  const b=(p.z-w.z)*w.c-(p.x-w.x)*w.s;
  if(a*b>=0)continue;
  const nv=p.rx*w.as+p.rz*w.ac;
  if(Math.abs(b)<=nv)continue;
  const da=Math.abs(a),db=Math.abs(b);
  const t0=(da-w.eye)/(da-w.eye+db+nv),t1=(da+w.eye)/(da+w.eye+db-nv);
  const u=(x-w.x)*w.c+(z-w.z)*w.s,v=(p.x-w.x)*w.c+(p.z-w.z)*w.s;
  const nu=p.rx*w.ac+p.rz*w.as;
  const lo=u-w.eye,hi=u+w.eye,dl=v-nu-lo,dh=v+nu-hi;
  if(lo+Math.min(t0*dl,t1*dl)>-w.span&&hi+Math.max(t0*dh,t1*dh)<w.span)return true;
 }
 return false;
}

export function packetGeometry(base){
 // Cached source data is immutable, even when the next match reuses it.
 const geo=new T.BufferGeometry();
 for(const key in base.attributes)geo.setAttribute(key,base.attributes[key]);
 geo.setIndex(base.index.clone().setUsage(T.DynamicDrawUsage));
 geo.boundingSphere=base.boundingSphere.clone();
 geo.userData.packets=base.userData.packets;
 return geo;
}
export function roomVisibility(level,batches){
 const walls=level.visuals.filter(w=>w.id==='partition'&&w.h===level.ceilingHeight&&w.w>2)
 .map(w=>{
  const c=Math.cos(w.angle),s=Math.sin(w.angle),ac=Math.abs(c),as=Math.abs(s);
  return {x:w.x,z:w.z,c,s,ac,as,eye:half*(ac+as)+.01,span:w.w*.5-.04};
 }).sort((a,b)=>b.span-a.span);
 const sets=batches.map(mesh=>{
  const packets=mesh.geometry.userData.packets;
  return {mesh,packets,draw:new Uint8Array(packets.length).fill(1)};
 });
 let lastX,lastZ,lastDetail;
 return (camera,detail)=>{
  const m=camera.matrixWorld.elements;
  const x=Math.floor(m[12]/cell)*cell+half,z=Math.floor(m[14]/cell)*cell+half;
  const indoor=m[13]>.001&&m[13]<level.ceilingHeight;
  const range=indoor?detail:-1;
  if(x===lastX&&z===lastZ&&range===lastDetail)return;
  lastX=x;lastZ=z;lastDetail=range;
  for(const {mesh,packets,draw} of sets){
   let changed=false;
   for(let i=0;i<packets.length;i++){
    const p=packets[i];
    let far=false;
    if(p.micro&&range>0){
     const dx=Math.max(0,Math.abs(x-p.x)-p.rx-half);
     const dz=Math.max(0,Math.abs(z-p.z)-p.rz-half);
     far=dx*dx+dz*dz>(range+.05)**2;
    }
    const show=far||(indoor&&covered(p,x,z,walls))?0:1;
    if(draw[i]!==show){changed=true;draw[i]=show;}
   }
   if(!changed)continue;
   const geo=mesh.geometry,idx=geo.index;
   let count=0;
   for(let i=0;i<packets.length;i++)if(draw[i]){
    const src=packets[i].src;idx.array.set(src,count);count+=src.length;
   }
   mesh.visible=count>0;geo.setDrawRange(0,count);
   if(count){idx.clearUpdateRanges();idx.addUpdateRange(0,count);idx.needsUpdate=true;}
  }
 };
}
