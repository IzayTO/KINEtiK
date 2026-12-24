// COMPLEJO 09 has one storey. Plan in the horizontal plane of the flight,
// using the actual oriented partitions, including the curved meeting room.
import {circleContact,clamp} from './physics.js';

export const flightY=2.56, transitSpeed=8;
const clearance=.96, sideRadius=.43;
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function box(c){
 const [a,b,d]=c.poly,x=(a[0]+d[0])*.5,z=(a[1]+d[1])*.5;
 const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
 return {x,z,ux:(b[0]-a[0])/l,uz:(b[1]-a[1])/l,w:l/2,h:Math.hypot(d[0]-b[0],d[1]-b[1])/2,
  minX:c.minX,maxX:c.maxX,minZ:c.minZ,maxZ:c.maxZ};
}
// Segment vs expanded oriented rectangle. The small extra clearance at
// corners also accounts for the baseboards and the moving plasma skin.
export function openLine(walls,ax,az,bx,bz,pad){
 const x0=Math.min(ax,bx)-pad*1.42,x1=Math.max(ax,bx)+pad*1.42;
 const z0=Math.min(az,bz)-pad*1.42,z1=Math.max(az,bz)+pad*1.42;
 const dx=(bx-ax)*.5,dz=(bz-az)*.5;
 for(let i=0;i<walls.length;i++){
  const c=walls[i];
  if(c.maxX<x0||c.minX>x1||c.maxZ<z0||c.minZ>z1)continue;
  const x=ax+dx-c.x,z=az+dz-c.z,w=c.w+pad,h=c.h+pad;
  const u=dx*c.ux+dz*c.uz,v=dz*c.ux-dx*c.uz;
  if(Math.abs(x*c.ux+z*c.uz)>w+Math.abs(u)||Math.abs(z*c.ux-x*c.uz)>h+Math.abs(v))continue;
  if(Math.abs(x*dz-z*dx)<=w*Math.abs(v)+h*Math.abs(u)+1e-8)return false;
 }
 return true;
}
function hexagon(zone,index,walls,solid){
 const local=solid.filter(c=>c.top>.01&&c.bottom<3.4&&c.minX<zone.x+zone.w*.5+1&&c.maxX>zone.x-zone.w*.5-1&&
  c.minZ<zone.z+zone.d*.5+1&&c.maxZ>zone.z-zone.d*.5-1);
 const nearby=walls.filter(c=>c.minX<zone.x+zone.w*.5+1&&c.maxX>zone.x-zone.w*.5-1&&
  c.minZ<zone.z+zone.d*.5+1&&c.maxZ>zone.z-zone.d*.5-1);
 const free=(x,z,r)=>!local.some(c=>circleContact(c,x,z,r));
 const radius=clamp(.29*Math.min(zone.w,zone.d),2.28,3.25);
 // Keep the seven vertical shafts clear of desks, reactive props and chairs.
 for(let ring=0;ring<=10;ring++)for(let j=0;j<Math.max(1,ring*8);j++){
  const a=j*Math.PI/Math.max(1,ring*4),x=zone.x+.52*ring*Math.cos(a),z=zone.z+.52*ring*Math.sin(a);
  if(!free(x,z,.75)||local.some(c=>c.top>3&&circleContact(c,x,z,3.82)))continue;
  for(let turn=0;turn<6;turn++){
   const points=[{x,z}];
   for(let k=0;k<6;k++){
    const u=Math.PI*(k/3+turn/18),px=x+radius*Math.cos(u),pz=z+radius*Math.sin(u);
    if(Math.abs(px-zone.x)>zone.w/2-.44||Math.abs(pz-zone.z)>zone.d/2-.44||!free(px,pz,.48))break;
    points.push({x:px,z:pz});
   }
   if(points.length===7)return {index,name:zone.name,zone,x,z,points,walls:nearby,local};
  }
 }
 return null;
}
function* graph(walls,rooms){
 const nodes=rooms.filter(Boolean).map(r=>({x:r.x,z:r.z,room:r.index}));
 // Only exposed corners are candidates. No grid or path search per frame.
 for(const b of walls)for(const a of [-1,1])for(const s of [-1,1]){
  const u=a*(b.w+1.19),v=s*(b.h+1.19);
  const x=b.x+u*b.ux-v*b.uz,z=b.z+u*b.uz+v*b.ux;
  if(Math.abs(x)>48||Math.abs(z)>46||!openLine(walls,x,z,x,z,clearance))continue;
  if(!nodes.some(n=>(x-n.x)**2+(z-n.z)**2<.025))nodes.push({x,z});
 }
 for(let i=0;i<nodes.length;i++){
  if(i%35===0)yield 'Trayectorias HEPTA-09';
  const b=nodes[i];b.edges=[];
  for(let j=0;j<i;j++){
   const a=nodes[j];
   if(!openLine(walls,a.x,a.z,b.x,b.z,clearance))continue;
   const d=dist(a,b);a.edges.push({id:i,d});b.edges.push({id:j,d});
  }
 }
 return nodes;
}
function shortest(nodes,from,to){
 const start=nodes.findIndex(p=>p.room===from),end=nodes.findIndex(p=>p.room===to);
 if(start<0||end<0)return null;
 const n=nodes.length,cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n),seen=new Uint8Array(n);
 cost[start]=0;
 for(;;){
  let next=-1,best=Infinity;
  for(let i=0;i<n;i++)if(!seen[i]&&cost[i]<best){best=cost[i];next=i}
  if(next<0)return null;
  if(next===end)break;
  seen[next]=1;
  for(const {id,d} of nodes[next].edges)if(best+d<cost[id]){cost[id]=best+d;prev[id]=next}
 }
 const out=[];
 for(let i=end;;i=prev[i]){out.push(nodes[i]);if(i===start)break}
 return out.reverse();
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
function curve(raw,walls){
 const pts=[raw[0]];
 for(let i=1;i<raw.length-1;i++){
  const a=raw[i-1],b=raw[i],c=raw[i+1];
  const ab=dist(a,b),bc=dist(b,c);
  let r=Math.min(2.1,.42*ab,.42*bc),rounded=false;
  for(;r>.09;r*=.5){
   const left=mix(b,a,r/ab),right=mix(b,c,r/bc),arc=[left];
   for(let j=1;j<=8;j++){
    const t=j/8,p=mix(mix(left,b,t),mix(b,right,t),t),q=arc[j-1];
    if(!openLine(walls,q.x,q.z,p.x,p.z,clearance))break;
    arc.push(p);
   }
   if(arc.length===9){pts.push(...arc);rounded=true;break}
  }
  if(!rounded)pts.push(b);
 }
 pts.push(raw[raw.length-1]);return pts;
}
function inside(r,p){
 return Math.abs(p.x-r.zone.x)<r.zone.w*.5-.43&&Math.abs(p.z-r.zone.z)<r.zone.d*.5-.43&&
  openLine(r.walls,r.x,r.z,p.x,p.z,.46);
}
function track(walls,path,from,to,spacing){
 const a=path[0],b=path[1],length=dist(a,b);
 if(length<.001)return null;
 // A short tail inside the first room lets the pairs line up before launch.
 const tail=mix(a,b,-3*spacing/length);
 if(!inside(from,tail))return null;
 const pts=[{x:tail.x,z:tail.z,d:-3*spacing}];
 let d=-3*spacing,last=tail;
 for(const p of path){
  const len=dist(last,p),n=Math.ceil(len/.20);
  if(!openLine(walls,last.x,last.z,p.x,p.z,.71))return null;
  for(let j=1;j<=n;j++)pts.push({...mix(last,p,j/n),d:d+len*j/n});
  d+=len;last=p;
 }
 // Precompute the two rails at each arc-length sample. Verify the entire
 // swept segment on both sides, not just the centres of the samples.
 // Measure heading across a fixed number of metres. Measuring in vertices
 // would whip the outer pair around a densely subdivided corner.
 let left=0,right=0;
 for(let i=0;i<pts.length;i++){
  const p=pts[i];
  while(left+1<i&&pts[left+1].d<p.d-2.15)left++;
  while(right<pts.length-1&&pts[right].d<p.d+2.15)right++;
  const u=pts[left],v=pts[right],l=dist(u,v);
  if(l<.001)return null;
  p.nx=(u.z-v.z)/l;p.nz=(v.x-u.x)/l;
  let w=clamp(3*l/(v.d-u.d)-1.78,.46,1.22);
  for(const c of walls){
   if(p.x<c.minX-2||p.x>c.maxX+2||p.z<c.minZ-2||p.z>c.maxZ+2)continue;
   const dx=p.x-c.x,dz=p.z-c.z;
   const gap=Math.hypot(Math.max(0,Math.abs(dx*c.ux+dz*c.uz)-c.w),Math.max(0,Math.abs(dz*c.ux-dx*c.uz)-c.h));
   w=Math.min(w,gap-.63);
  }
  p.w=clamp(w,.45,1.22);
  if(i)p.w=Math.min(p.w,pts[i-1].w+.21*(p.d-pts[i-1].d));
 }
 for(let i=pts.length-2;i>=0;i--)pts[i].w=Math.min(pts[i].w,pts[i+1].w+.21*(pts[i+1].d-pts[i].d));
 for(let i=0;i<pts.length;i++){
  const p=pts[i],q=pts[i-1]||p;
  for(const s of [-1,1]){
   if(!openLine(walls,q.x+s*q.nx*q.w,q.z+s*q.nz*q.w,p.x+s*p.nx*p.w,p.z+s*p.nz*p.w,sideRadius))return null;
  }
 }
 const route={points:pts,length:d,path,from,to,spacing,launch:[],arrival:[]};
 for(let i=0;i<7;i++){
  const p={},q={};sample(route,i,0,p);sample(route,i,d,q);
  if(!inside(from,p)||!inside(to,q))return null;
  route.launch.push(p);route.arrival.push(q);
 }
 return route;
}
// A fixed distance delay per pair keeps every rank centre at exactly
// the same speed along the track. Only the lateral displacement changes at doors.
export function sample(route,i,d,out){
 const rank=(i+1)>>1,side=i===0?0:i%2?1:-1;
 const points=route.points,s=d-rank*route.spacing;
 let lo=0,hi=points.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].d<=s)lo=mid;else hi=mid}
 const a=points[lo],b=points[hi],t=clamp((s-a.d)/(b.d-a.d),0,1);
 const ax=a.x+side*a.w*a.nx,az=a.z+side*a.w*a.nz;
 out.x=ax+(b.x+side*b.w*b.nx-ax)*t;out.z=az+(b.z+side*b.w*b.nz-az)*t;out.y=flightY;
}
export class HeptaPlan{
 constructor(level){
  this.walls=level.solids.filter(c=>c.bottom<flightY+.7&&c.top>flightY-.7).map(box);
  this.rooms=level.zones.map((zone,i)=>hexagon(zone,i,this.walls,level.solids));
  this.cache=new Map();
 }
 *prepare(){
  if(!this.nodes)this.nodes=yield* graph(this.walls,this.rooms);
 }
 route(i,j){
  if(!Number.isInteger(i)||!Number.isInteger(j)||i===j||!this.rooms[i]||!this.rooms[j])return null;
  const key=i*6+j;
  if(!this.cache.has(key)){
   if(!this.nodes)for(const _ of this.prepare()){}
   const raw=shortest(this.nodes,i,j);
   let route=null;
   if(raw){
    const path=curve(raw,this.walls);
    // Use the longest train that can fully deploy and arrive inside both rooms.
    for(const spacing of [1.84,1.48,1.12]){
     route=track(this.walls,path,this.rooms[i],this.rooms[j],spacing);
     if(route)break;
    }
   }
   this.cache.set(key,route);
  }
  return this.cache.get(key);
 }
}
