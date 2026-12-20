// GALAXY • coordinates in metres. Local +Z is the side facing the core.
// Shared by collision, chart, render batches and the magnetic railway.
import {rectPoly,makeCollider,clamp} from './physics.js';
import {distance,randomStream} from './navigation.js';
import {mountPanels} from './galaxy-supplies.js';
import {installations} from './galaxy-sites.js';
const TAU=2*Math.PI;
const specs=[
 ['NEXUS',64,46,2.6,.71,-.07],['OBSERVATORY',58,48,4.4,.83,.11],
 ['DEPOT',70,42,1.7,.65,-.04],['REACTOR',42,32,3.3,.81,.15],
 ['RELAY',28,23,2.2,.73,-.09],['SHELTER',24,20,4.1,.93,.13],
 ['EXTRACTOR',32,25,1.4,.78,-.12]
];
// Three broad campuses separated by small relay rocks, clockwise from north.
const order=[3,5,7,2,1,6,4];
export function contains(r,x,z){
 if(Math.abs(x-r.x)>r.bound||Math.abs(z-r.z)>r.bound)return false;
 let hit=false;
 for(let i=0,j=r.rim.length-1;i<r.rim.length;j=i++){
  const a=r.rim[i],b=r.rim[j];
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;
 }
 return hit;
}
export function point(r,x,z,h=0){return {x:r.x+x*r.c-z*r.s,y:r.y+h,z:r.z+x*r.s+z*r.c};}
export function clearance(r,p){
 let d2=Infinity;
 for(let i=0;i<r.rim.length;i++){
  const a=r.rim[i],b=r.rim[(i+1)%r.rim.length],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
  d2=Math.min(d2,(a.x+t*dx-p.x)**2+(a.z+t*dz-p.z)**2);
 }
 return Math.sqrt(d2);
}
function outline(id,t,rng){
 const [name,w,d,y,p,tilt]=specs[id-1],a=t+tilt;
 const r={id,name,w,d,y,a,c:Math.cos(a),s:Math.sin(a),x:73*Math.sin(t),z:-66*Math.cos(t),
  bound:Math.hypot(w,d)*.58,rim:[],ports:[],shapes:[],details:[],floors:[],rooms:[],solids:[]};
 const n=w>=40?32:24,curve=q=>Math.sign(q)*Math.abs(q)**p;
 for(let k=0;k<n;k++){
  const u=TAU*k/n,m=1+.05*Math.sin(3*u+id*2.3)+.055*Math.cos(5*u+id)+.08*(rng()-.5);
  r.rim.push(point(r,w*.5*m*curve(Math.cos(u)),d*.5*m*curve(Math.sin(u))));
 }
 return r;
}
function connect(l,a,b){
 const D=distance(a,b),dx=(b.x-a.x)/D,dz=(b.z-a.z)/D;
 // Measure both intersections and use the shallower of the two sockets.
 function dock(r,sign){
  const at=(s,k)=>({x:r.x+s*sign*dx-k*dz,y:r.y,z:r.z+s*sign*dz+k*dx});
  let span=r.bound;
  for(const k of [-3.35,-2.25,0,2.25,3.35]){
   let lo=0,hi=r.bound;
   for(let i=0;i<16;i++){
    const mid=(lo+hi)/2,p=at(mid,k);
    if(contains(r,p.x,p.z))lo=mid;else hi=mid;
   }
   span=Math.min(span,lo);
  }
  return k=>at(span-1.35,k);
 }
 const A=dock(a,1),B=dock(b,-1);
 for(const k of [-2.25,2.25]){
  const one=A(k),two=B(k),len=distance(one,two);
  const line={id:l.lines.length,a:one,b:two,dx,dz,len,length:Math.hypot(len,two.y-one.y)};
  for(const [p,r,s,other] of [[one,a,1,b],[two,b,-1,a]]){
   p.sign=s;p.island=r.id;p.to=other.id;p.line=line.id;
   p.land={x:p.x-s*dx*3,y:r.y,z:p.z-s*dz*3};
   r.ports.push(p);
  }
  l.lines.push(line);
 }
}
function terrain(r){
 // Continuous piecewise planar ground. Stations and building foundations are level.
 const rim=r.rim,N=rim.length;
 function tri(a,b,c){
  const x=b.x-a.x,z=b.z-a.z,u=c.x-a.x,v=c.z-a.z,dy=b.y-a.y,h=c.y-a.y,det=x*v-u*z;
  const f=makeCollider([a,b,c].map(p=>[p.x,p.z]),r.y-8,a.y,'basalt',(dy*v-h*z)/det,(x*h-u*dy)/det,a.x,a.z);
  f.walk=true;f.island=r.id;f.terrain=true;r.solids.push(f);r.floors.push([a,b,c]);
 }
 let last;
 for(const scale of [.6,.81,1]){
  const ring=rim.map((q,i)=>{
   const x=r.x+(q.x-r.x)*scale,z=r.z+(q.z-r.z)*scale;
   const t=TAU*i/N,amp=r.d>30?1.9:1.03;
   const h=(.26+.51*Math.cos(t*4+r.id)+.3*Math.sin(t*7)+.09*Math.sin(t*13))*amp;
   const safe=r.id===2&&distance({x,z},point(r,-22,-4))<9||r.w>=40&&Math.abs((x-r.x)*r.c+(z-r.z)*r.s)<9&&(z-r.z)*r.c>(x-r.x)*r.s||r.ports.some(p=>distance({x,z},p)<(r.w>40?9:6)||distance({x,z},p.land)<(r.w>40?9:5));
   const p={x,z,y:r.y+(safe?0:h*(scale===1?.83:scale===.81?.55:0))};
   if(scale===1)q.y=p.y;return p;
  });
  for(let i=0;i<N;i++){
   const j=(i+1)%N;
   if(!last)tri(r,ring[i],ring[j]);
   else{tri(last[i],ring[i],ring[j]);tri(last[i],ring[j],last[j]);}
  }
  last=ring;
 }
}
export function createGalaxy(){
 const rng=randomStream(17291),islands=[],lines=[],solids=[];
 const l={id:'galaxy',name:'GALAXY',orbital:true,indoor:false,islands,lines,solids,gridSize:3.8,navSpacing:1.25,
  width:216,depth:216,bounds:{minX:-107,maxX:107,minZ:-107,maxZ:107},lamps:[],visuals:[],labels:[],targets:[],shadows:[],reactiveSites:[],
  navLinks:[],navFloor:(c,x,z)=>c.walk&&(!c.terrain||clearance(islands[c.island-1],{x,z})>.94),
  islandAt:(x,z)=>islands.find(r=>contains(r,x,z))};
 let t=.02;
 const arc=TAU/(318+7*17.8);
 for(let i=0;i<7;i++){
  const id=order[i],other=order[(i+1)%7];
  islands[id-1]=outline(id,t,rng);
  t+=arc*((specs[id-1][1]+specs[other-1][1])/2+17.8);
 }
 for(let i=0;i<7;i++)connect(l,islands[order[i]-1],islands[order[(i+1)%7]-1]);
 for(const r of islands){
  terrain(r);
  installations(r,(x,z,y)=>point(r,x,z,y),rng);
  for(const p of r.ports){
   const line=l.lines[p.line],s=p.line%2?-1:1;
   const post=makeCollider(rectPoly(p.x+s*1.36*line.dz,p.z-s*1.36*line.dx,.66,.87,Math.atan2(-line.dx,line.dz)),r.y,r.y+3,'socket');
   post.island=r.id;r.solids.push(post);
  }
  solids.push(...r.solids);
 }
 const at=(id,x,z,h=0)=>point(islands[id-1],x,z,h);
 const anchor=(...args)=>{const p=at(...args);return [p.x,p.z,p.y];};
 l.zones=islands.map(r=>({x:r.x,z:r.z,w:r.w,d:r.d,name:'0'+r.id+' · '+r.name}));
 l.bases={blue:anchor(1,0,16),red:anchor(3,0,14)};
 l.objectiveZones=[anchor(1,0,16),anchor(4,1,9),anchor(3,0,14),anchor(2,-4,13)];
 l.crateSpots=[[1,-19,1],[1,18,0],[2,16,5],[3,19,10],[3,-20,8],[4,-12,4],[5,0,6],[6,1,5],[7,0,7]].map(args=>{
  const {x,y,z}=at(...args);return [x,y,z];
 });
 const p=at(1,0,16);
 l.spawn={...p,yaw:Math.atan2(p.x,p.z)};
 l.reactiveSites=mountPanels(l,point);
 // Per-island broad phase for line of sight, ballistic rays and occlusion.
 Object.defineProperty(solids,'sectors',{value:islands});
 return l;
}
