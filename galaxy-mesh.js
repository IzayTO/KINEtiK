import * as T from './three.module.min.js';
import {tile as U} from './galaxy-atlas.js';
import {lightUV} from './galaxy-lighting.js';
import {randomStream} from './navigation.js';
export const tau=Math.PI*2,ink=0x798185,silver=0xc5c6c2,snow=0xe9eae5,black=0x414850,brass=0xc39966;
export const accents=[0x8c9fa3,0x9da9ac,0xc59b66,0x78958f,0x8896a5,0xad8072,0xb9966e];
const up=new T.Vector3(0,1,0),vec=(x,y,z)=>new T.Vector3(x,y,z);
const faceNormal=new T.Vector3(),side=new T.Vector3(),col=new T.Color();
// Indexed opaque, mineral, glazing and cosmetic batches. All light is evaluated here once.
class MeshData{
 constructor(r,key){this.r=r;this.key=key;this.xyz=[];this.rgb=[];this.uv=[];this.lightUV=[];this.index=[];}
 face(points,id=0,tint=snow,emission=0,light=1){
  const {xyz,rgb,uv,index,r}=this,i=xyz.length/3;
  const n=faceNormal.subVectors(points[1],points[0]).cross(side.subVectors(points[2],points[0])).normalize();
  if(n.lengthSq()<.01)return;
  const rock=this.key==='stone',floor=this.key==='floor',signal=this.key==='signal';
  const first=points[0],opposite=points[2];
  // Pick one receiver for the entire primitive, including straddling rocks.
  // Interpolating across atlas cells would leak unrelated shadows onto cliffs.
  const cliff=rock&&first.rimU!==undefined;
  const layer=cliff||(!rock&&first.y>5.8)?-1:(!rock&&first.y>2.85?1:0);
  const repeats=cliff?Math.round((r.w+r.d)*.24):0;
  // Stable sheet choices, independent of rock silhouettes and game RNG.
  const variant=Math.abs(Math.floor(17*(first.x+opposite.x)+31*(first.z+opposite.z)+7*first.y+r.id))%4;
  if(id===U.wall&&variant)id=46+variant;
  if(id===U.deck&&variant)id=49+variant;
  const metal=id===U.alloy||id===U.steel;
  const cx=-r.x*r.c-r.z*r.s,cz=r.x*r.s-r.z*r.c;
  col.setHex(tint);
  const tx=(id%8)*256+6,ty=Math.floor(id/8)*256+6;
  for(let j=0;j<points.length;j++){
   const v=points[j],x=v.x,y=v.y,z=v.z;
   xyz.push(x,y,z);
   if(signal){
    const k=light*(.49+.58*Math.max(0,n.z*.86+n.y*.54-n.x*.12)+.14*n.y);
    rgb.push(col.r*(emission+k*.82),col.g*(emission+k*.96),col.b*(emission+k*1.18));
   }else{
    // The core is below the horizon. A broad sky lobe represents its upper arm.
    const dx=cx-x,dz=cz-z,inv=1/Math.sqrt(dx*dx+dz*dz);
    const dot=(n.x*dx+n.z*dz)*inv,upward=Math.max(0,n.y);
    const key=Math.max(0,.84*dot+.57*n.y);
    let sky=.32+.49*key+.24*upward+.085*n.y,amber=0;
    if(!rock&&emission<1){
     for(const room of r.rooms){
      const h=y-room.y;
      if(h<-.04||h>room.h+.035)continue;
      const u=x-room.x+n.x*.31,w=z-room.z+n.z*.31;
      const edge=r.id===1?room.w/1.8-Math.hypot(u,w):
        Math.min(room.w*.5-Math.abs(u),room.d*.5-Math.abs(w));
      if(edge<-.04)continue;
      const front=Math.max(0,2*w/room.d),near=Math.max(0,1-edge/1.8);
      sky*=.57+.33*front+.13*near;
      amber=(.15+.13*h/room.h+.07*Math.cos(u*1.9))*(1-.26*near);
      if(h<.12&&!floor){sky*=.69;amber*=.54;}
      break;
     }
     if(metal){
      // A broad reflection band, baked once rather than sampled per pixel.
      const band=.5+.5*Math.cos(2.15*y+.48*x+.24*z);
      sky+=.09+.19*band*(.25+key);
     }
     if(!floor&&Math.abs(n.y)<.2&&y>=0&&y<.19)sky*=.74;
    }
    const value=sky*light*(rock?Math.max(.44,1+y*.032):1);
    const warm=amber*light;
    rgb.push(col.r*(emission+value*.77+warm*1.45),
             col.g*(emission+value*.905+warm*.86),
             col.b*(emission+value*1.145+warm*.4));
   }
   if(rock||floor)lightUV(this.lightUV,r,v,layer);
   if(rock){
    if(cliff){
     const u=v.rimU+Math.round(first.rimU-v.rimU);
     uv.push(u*repeats+.024*y,.162*y+.021*x-.014*z);
    }else if(Math.abs(n.y)>.64)uv.push((x+y*.28)*.163,(z+y*.41)*.163);
    else uv.push((Math.abs(n.x)>Math.abs(n.z)?z:x)*.176,(y+.085*x-.07*z)*.195);
   }
   else uv.push((tx+(j===1||j===2?244:0))/2048,1-(ty+(j<2?244:0))/2048);
  }
  index.push(i,i+1,i+2);if(points.length===4)index.push(i,i+2,i+3);
 }
 bake(){
  if(!this.index.length)return null;
  const g=new T.BufferGeometry();
  for(const [key,src,len] of [['position',this.xyz,3],['uv',this.uv,2],['color',this.rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(src,len));
  if(this.lightUV.length)g.setAttribute('uv1',new T.Float32BufferAttribute(this.lightUV,2));
  g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
}
export function workshop(r){
 const rng=randomStream(912+r.id*101),group=new T.Group();
 group.position.set(r.x,r.y,r.z);group.rotation.y=-r.a;group.name=r.name;
 const buckets={};for(const k of ['stone','base','detail','glass','trim','floor','lamps','signal'])buckets[k]=new MeshData(r,k);
 let x=0,y=0,z=0,c=1,s=0,k=1,active='base';
 const frame=(X=0,Y=0,Z=0,a=0,scale=1,key='base')=>{x=X;y=Y;z=Z;c=Math.cos(a);s=Math.sin(a);k=scale;active=key;};
 const pt=(u,h,v)=>vec(x+k*(c*u-s*v),y+k*h,z+k*(s*u+c*v));
 const local=p=>vec((p.x-r.x)*r.c+(p.z-r.z)*r.s,p.y-r.y,(p.z-r.z)*r.c-(p.x-r.x)*r.s);
 const face=(p,id,color,e=0,lit=1,key=active)=>{
  if(key!=='signal'&&key!=='glass'&&e>.55&&(id===U.warm||id===U.strip||id===U.guide||id===U.wire))key='lamps';
  if(key==='base'){
   if(id===U.deck)key='floor';
   else if((id===U.warm||id===U.strip)&&e>.6)key='lamps';
  }
  buckets[key].face(p,id,color,e,lit);
 };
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
   let k=.77+.2*(z/r.d)+.054*Math.sin(x*.85+z*.57);
   for(const room of r.rooms){
    if(room.y>0)continue;
    const edge=Math.max(Math.abs(x-room.x)-room.w/2,Math.abs(z-room.z)-room.d/2);
    if(edge<1.6)k*=.86+.14*Math.max(0,edge)/1.6;
   }
   face([A,C,B],0,silver,0,k);
  }
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
   soil(p(i,j),p(i+1,j),p(i,j+1));
   if(i+j+2<=n)soil(p(i+1,j),p(i+1,j+1),p(i,j+1));
  }
 }
 const rim=r.rim.map(local),N=rim.length,depth=r.d*.41;
 // Carry arclength around the rim. The last facet wraps by a whole number
 // of repeats, so veins continue around bends regardless of face orientation.
 let perimeter=0;
 for(let i=0;i<N;i++){
  rim[i].rimU=perimeter;
  perimeter+=rim[i].distanceTo(rim[(i+1)%N]);
 }
 for(const p of rim)p.rimU/=perimeter;
 let last=rim;
 for(const [scale,h,amp,tone] of [[1.012,.045,.24,.78],[1.018,.12,.43,.46],[.984,.134,.35,.72],[1.0,.22,.48,.86],[.953,.28,.49,.4],[.97,.306,.4,.86],[.9,.43,1.5,.72],[.79,.61,2.1,.67],[.66,.72,3.6,.62],[.45,.91,3.1,.75],[.22,1,2.8,.57],[0,1.08,0,.6]]){
  const row=rim.map((v,j)=>{
   const k=scale*(1+(h>.4?.18:.012)*(rng()-.5));
   const p=vec(v.x*k+h*h*1.7,v.y*(1-h)-depth*h+amp*(rng()-.5)-h*Math.sin(j*1.7),v.z*k-h*h*1.25);
   p.rimU=v.rimU;return p;
  });
  for(let j=0;j<N;j++){
   const i=(j+1)%N;
   const bed=.27+.56*tone+.085*Math.sin(j*1.42+3*h+r.id)+.053*Math.cos(j*.86-12*h);
   face([last[j],last[i],row[i]],0,silver,.06,bed);
   face([row[i],row[j],last[j]],0,silver,.055,bed*(.84+.32*rng()));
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
