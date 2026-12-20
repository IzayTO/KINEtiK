import * as T from './three.module.min.js';
import {tile as U} from './galaxy-atlas.js';
import {randomStream} from './navigation.js';
export const tau=Math.PI*2,ink=0x37465b,silver=0xc6d1dd,snow=0xf1f5fa,black=0x1d2734,brass=0xd39b60;
export const accents=[0x668ba8,0x8aa9be,0xd78b48,0x648f94,0x758db6,0xa9765d,0xc59764];
const up=new T.Vector3(0,1,0),vec=(x,y,z)=>new T.Vector3(x,y,z);
const faceNormal=new T.Vector3(),side=new T.Vector3(),col=new T.Color();
// Indexed opaque, mineral, glazing and cosmetic batches. All light is evaluated here once.
class MeshData{
 constructor(r,key){this.r=r;this.key=key;this.xyz=[];this.rgb=[];this.uv=[];this.index=[];}
 face(points,id=0,tint=snow,emission=0,light=1){
  const {xyz,rgb,uv,index,r}=this,i=xyz.length/3;
  const n=faceNormal.subVectors(points[1],points[0]).cross(side.subVectors(points[2],points[0])).normalize();
  if(n.lengthSq()<.01)return;
  const rock=this.key==='stone',x=points[0].x,z=points[0].z,y=points[0].y;
  let gain=light*(.49+.58*Math.max(0,n.z*.86+n.y*.54-n.x*.12)+.14*n.y);
  if(!rock&&emission<1){
   for(const room of r.rooms){
    const dx=Math.abs(x-room.x),dz=Math.abs(z-room.z);
    if(y<room.y-.1||y>room.y+room.h+.1||dx>room.w/2-.06||dz>room.d/2-.06)continue;
    const window=Math.max(0,(z-room.z)*2/room.d);
    gain*=.52+.38*window+.09*Math.cos(x*.85);
    break;
   }
  }
  col.setHex(tint);
  const tx=(id%8)*256+6,ty=Math.floor(id/8)*256+6;
  for(let j=0;j<points.length;j++){
   const v=points[j];
   xyz.push(v.x,v.y,v.z);
   const value=gain*(rock?Math.max(.39,1+v.y*.032):1);
   rgb.push(col.r*(emission+value*.82),col.g*(emission+value*.96),col.b*(emission+value*1.18));
   if(rock)uv.push((v.x+v.y*.44)*.17,(v.z+v.y*.71)*.17);
   else uv.push((tx+(j===1||j===2?244:0))/2048,1-(ty+(j<2?244:0))/2048);
  }
  index.push(i,i+1,i+2);if(points.length===4)index.push(i,i+2,i+3);
 }
 bake(){
  if(!this.index.length)return null;
  const g=new T.BufferGeometry();
  for(const [key,src,len] of [['position',this.xyz,3],['uv',this.uv,2],['color',this.rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(src,len));
  g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
}
export function workshop(r){
 const rng=randomStream(912+r.id*101),group=new T.Group();
 group.position.set(r.x,r.y,r.z);group.rotation.y=-r.a;group.name=r.name;
 const buckets={};for(const k of ['stone','base','detail','glass','trim','shadow','signal'])buckets[k]=new MeshData(r,k);
 let x=0,y=0,z=0,c=1,s=0,k=1,active='base';
 const frame=(X=0,Y=0,Z=0,a=0,scale=1,key='base')=>{x=X;y=Y;z=Z;c=Math.cos(a);s=Math.sin(a);k=scale;active=key;};
 const pt=(u,h,v)=>vec(x+k*(c*u-s*v),y+k*h,z+k*(s*u+c*v));
 const local=p=>vec((p.x-r.x)*r.c+(p.z-r.z)*r.s,p.y-r.y,(p.z-r.z)*r.c-(p.x-r.x)*r.s);
 const face=(p,id,color,e=0,lit=1,key=active)=>buckets[key].face(p,id,color,e,lit);
 function box(X,Y,Z,w,h,d,id=0,color=silver,e=0,key=active,a=0){
  const co=Math.cos(a),si=Math.sin(a);
  const corner=(u,v,t)=>pt(X+u*w*co/2-t*d*si/2,Y+v*h/2,Z+u*w*si/2+t*d*co/2);
  const A=corner(-1,-1,1),B=corner(1,-1,1),C=corner(1,1,1),D=corner(-1,1,1),
   E=corner(-1,-1,-1),F=corner(1,-1,-1),G=corner(1,1,-1),H=corner(-1,1,-1);
  face([A,B,C,D],id,color,e,1,key);face([F,E,H,G],id,color,e,1,key);
  face([B,F,G,C],id,color,e,.87,key);face([E,A,D,H],id,color,e,.87,key);
  face([D,C,G,H],id,color,e,1,key);face([E,F,B,A],id,color,e,.72,key);
 }
 function panel(X,Y,Z,w,h,id,color=snow,e=0,dir=1,key=active){
  const a=dir*w/2,b=h/2;
  face([pt(X-a,Y-b,Z),pt(X+a,Y-b,Z),pt(X+a,Y+b,Z),pt(X-a,Y+b,Z)],id,color,e,1,key);
 }
 function flat(X,Y,Z,w,d,id,color=silver,e=0,key=active){
  face([pt(X-w/2,Y,Z+d/2),pt(X+w/2,Y,Z+d/2),pt(X+w/2,Y,Z-d/2),pt(X-w/2,Y,Z-d/2)],id,color,e,1,key);
 }
 function beam(a,b,rad,id=0,color=silver,e=0,key=active,n=6){
  const A=pt(...a),B=pt(...b),dir=B.clone().sub(A).normalize();
  const u=dir.clone().cross(Math.abs(dir.y)>.96?vec(1,0,0):up).normalize().multiplyScalar(k*rad),v=dir.clone().cross(u);
  let last;
  for(let j=0;j<=n;j++){
   const t=j*tau/n,q=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
   const next=[A.clone().add(q),B.clone().add(q)];
   if(j)face([last[0],next[0],next[1],last[1]],id,color,e,1,key);
   last=next;
  }
 }
 function tube(X,Y,Z,R,H,id=1,color=silver,n=14,top=R,e=0,key=active,phase=0){
  let b,t;
  const center=pt(X,Y+H,Z);
  for(let i=0;i<=n;i++){
   const a=i*tau/n+phase,u=Math.cos(a),v=Math.sin(a),B=pt(X+u*R,Y,Z+v*R),T=pt(X+u*top,Y+H,Z+v*top);
   if(i){face([B,b,t,T],id,color,e,1,key);face([center,T,t],id===U.vent?U.grille:id===U.cargo?U.slab:0,color,e,1,key);}
   t=T;b=B;
  }
 }
 function rock(X,Y,Z,R,H,D,n=8){
  let last;
  const q=rng()*.6;
  for(const [v,m] of [[0,1],[.56,.94],[.9,.69],[1,.23]]){
   const row=[];
   for(let j=0;j<n;j++){
    const a=tau*j/n+q,u=m*(.85+rng()*.23);
    row.push(pt(X+R*(Math.cos(a)*u+v*.14),Y+H*(v+.13*(rng()-.5)),Z+D*Math.sin(a)*u));
   }
   for(let j=0;j<n;j++){
    const b=(j+1)%n;
    if(last){
     face([last[b],last[j],row[j]],0,silver,0,.75,'stone');
     face([row[j],row[b],last[b]],0,silver,0,.83,'stone');
    }
    if(v===1)face([row[b],row[j],pt(X+.14*R,Y+H,Z)],0,silver,0,.8,'stone');
   }
   last=row;
  }
 }
 return {group,buckets,signals:[],frame,pt,local,face,box,panel,flat,beam,tube,rock,rng,accent:accents[r.id-1]};
}
export function lithosphere(r,b){
 const {frame,pt,local,face,rock,tube,beam,rng}=b;
 frame(0,0,0,0,1,'stone');
 // Split the long radial facets so the vertex light field can pick up building shade.
 for(const tri of r.floors){
  const [a,c,d]=tri.map(local);
  const n=tri[0]===r?5:2;
  const p=(u,v)=>a.clone().lerp(c,u/n).addScaledVector(d.clone().sub(a),v/n);
  function soil(A,B,C){
   const x=(A.x+B.x+C.x)/3,z=(A.z+B.z+C.z)/3;
   let k=.7+.24*(z/r.d)+.08*Math.sin(x*.9+z*.64);
   for(const room of r.rooms){
    if(room.y>0)continue;
    const edge=Math.max(Math.abs(x-room.x)-room.w/2,Math.abs(z-room.z)-room.d/2);
    if(edge<1.6)k*=.61+.39*Math.max(0,edge)/1.6;
   }
   face([A,C,B],0,silver,0,k);
  }
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
   soil(p(i,j),p(i+1,j),p(i,j+1));
   if(i+j+2<=n)soil(p(i+1,j),p(i+1,j+1),p(i,j+1));
  }
 }
 const rim=r.rim.map(local),N=rim.length,depth=r.d*.41;
 let last=rim;
 for(const [scale,h,amp,tone] of [[1.012,.045,.24,.78],[1.018,.12,.43,.46],[.984,.134,.35,.72],[1.0,.22,.48,.86],[.953,.28,.49,.4],[.97,.306,.4,.86],[.9,.43,1.5,.72],[.79,.61,2.1,.67],[.66,.72,3.6,.62],[.45,.91,3.1,.75],[.22,1,2.8,.57],[0,1.08,0,.6]]){
  const row=rim.map((v,j)=>{
   const k=scale*(1+(h>.4?.18:.012)*(rng()-.5));
   return vec(v.x*k+h*h*1.7,v.y*(1-h)-depth*h+amp*(rng()-.5)-h*Math.sin(j*1.7),v.z*k-h*h*1.25);
  });
  for(let j=0;j<N;j++){
   const i=(j+1)%N;
   face([last[j],last[i],row[i]],0,silver,.08,tone);
   face([row[i],row[j],last[j]],0,silver,.07,tone*(.79+.38*rng()));
   if(h===.61&&j%2===1){
    const v=row[i];rock(v.x,v.y-3-rng()*3,v.z,1.4+rng(),5.5+rng()*3,1.4+rng(),5);
   }
  }
  last=row;
 }
 for(let i=0;i<14;i++){
  const v=rim[Math.floor(rng()*N)],k=.95+rng()*.24,u=.14+rng()*.74;
  rock(v.x*k,-depth*(.4+.56*rng()),v.z*k,u,u*1.97,u*.8,5);
 }
 frame();
 for(const v of [-1,1]){
  const x=r.w*.19*v;
  tube(x,-depth*.94,0,2,depth*.45,U.vent,ink,10,2.52);
  tube(x,-depth*.95,0,1.87,.21,U.guide,0x92caff,12,1.87,.98);
  tube(x,-depth*.985,0,1.21,.63,U.alloy,ink,12,1.6);
  for(let j=-1;j<=1;j++)beam([x+j*.5,-depth*.77,1],[x+j*.5,-depth*.5,6],.12,1,ink);
 }
}
