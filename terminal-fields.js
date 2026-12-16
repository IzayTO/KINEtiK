import * as T from './three.module.min.js';
import {randomStream,obstruction} from './navigation.js';

// Separate circuits for the high apron lights and the cool interior LEDs.
// These points are also used to mount the actual ceiling panels.
export const panels=[
 ...[-28,-18,-8,4,14,25,30].flatMap(z=>[-34,-43,-50].map(x=>[x,7.14,z,10])),
 ...[-25,-20,-10,-4,2].map(z=>[-49,2.785,z,6]),
 [-16,2.794,37,7],[-27.6,5.98,-12,6],
 ...[3,14,25].flatMap(x=>[-43,-28].map(z=>[x,6.65,z,12]))
];
export function illumination(level){
 // Reject static blockers by bounding box first. Neither random pickups nor
 // destructible props are written into the persistent irradiance.
 const walls=level.solids.filter(c=>c.top>.45&&!c.id.startsWith('reactive-'));
 const lamps=[];
 function add(x,y,z,r,channel){
  const blocks=walls.filter(c=>c.minX<x+r&&c.maxX>x-r&&c.minZ<z+r&&c.maxZ>z-r&&c.bottom<y+.01);
  lamps.push({x,y,z,r,blocks,channel});
 }
 for(const l of level.lamps)add(l.x,l.y-.13,l.z,l.r*.91,0);
 for(const p of panels)add(p[0],p[1]-.09,p[2],p[3],1);
 const point={x:0,y:0,z:0},energy=[0,0];
 return (x,y,z,nx,ny,nz)=>{
  point.x=x+.038*nx;point.y=y+.038*ny;point.z=z+.038*nz;
  energy[0]=energy[1]=0;
  for(let i=0;i<lamps.length;i++){
   const l=lamps[i],dx=l.x-x,dz=l.z-z,dy=l.y-y;
   if(dy<-.07||Math.abs(dx)>l.r||Math.abs(dz)>l.r)continue;
   const ds=dx*dx+dz*dz+dy*dy,dot=dx*nx+dy*ny+dz*nz;
   if(ds>=l.r*l.r||ds<.0001||dot<-.1)continue;
   if(obstruction(l.blocks,point,l)<.9999)continue;
   const d=Math.sqrt(ds);
   energy[l.channel]+=(1-d/l.r)**2*(.25+.75*Math.max(0,dot/d))*(l.channel?2.8:2.15);
  }
  return energy;
 };
}

function map(bytes,w,h,tile=false,mips=true){
 const t=new T.DataTexture(bytes,w,h);
 if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=mips;t.magFilter=T.LinearFilter;t.minFilter=mips?T.LinearMipmapLinearFilter:T.LinearFilter;
 t.needsUpdate=true;return t;
}
const sat=x=>Math.max(0,Math.min(1,x));
const W=1024,H=896,unit=7.5;
// Fixed orthographic sun, vertical rain mask and contact shadows in one map.
// Use actual indexed shells incl. the curved jets rather than bounding boxes.
function elevation(level,sectors){
 const a=new Uint8Array(W*H*4);
 for(const g of sectors){
  const p=g.attributes.position.array,styles=g.attributes.apData.array,idx=g.index.array;
  for(let i=0;i<g.userData.main;i+=3){
   const j=idx[i]*3,k=idx[i+1]*3,h=idx[i+2]*3;
   if(Math.max(p[j+1],p[k+1],p[h+1])<.09)continue;
   const type=styles[idx[i]*4];
   if(type===9||type===13||type===14||type===15||type===16||type===20)continue;
   for(let ch=0;ch<2;ch++){
    const sx=ch?0:40/75,sz=ch?0:-35/75;
    const x=(p[j]+sx*p[j+1])*unit+W/2-.5,z=(p[j+2]+sz*p[j+1])*unit+H/2-.5;
    const u=(p[k]+sx*p[k+1])*unit+W/2-.5-x,v=(p[k+2]+sz*p[k+1])*unit+H/2-.5-z;
    const s=(p[h]+sx*p[h+1])*unit+W/2-.5-x,t=(p[h+2]+sz*p[h+1])*unit+H/2-.5-z;
    const area=u*t-s*v;
    if(Math.abs(area)<.0001)continue;
    const x0=Math.max(0,Math.ceil(x+Math.min(0,u,s))),x1=Math.min(W-1,Math.floor(x+Math.max(0,u,s)));
    const z0=Math.max(0,Math.ceil(z+Math.min(0,v,t))),z1=Math.min(H-1,Math.floor(z+Math.max(0,v,t)));
    const y=p[j+1],dy=p[k+1]-y,ey=p[h+1]-y;
    for(let row=z0;row<=z1;row++){
     let f=((x0-x)*t-(row-z)*s)/area,b=((row-z)*u-(x0-x)*v)/area,o=4*(row*W+x0)+ch;
     for(let col=x0;col<=x1;col++,o+=4,f+=t/area,b-=v/area)if(f>=-1e-5&&b>=-1e-5&&f+b<=1.00001)
      a[o]=Math.max(a[o],Math.round((y+f*dy+b*ey)*15));
    }
   }
  }
 }
 function contact(x,z,w,d,r,opacity,ellipse=false){
  const ix=x*unit+W/2-.5,iz=z*unit+H/2-.5,bw=w/2*unit,bd=d/2*unit,rr=r*unit;
  const l=Math.max(0,Math.floor(ix-bw-rr)),right=Math.min(W-1,Math.ceil(ix+bw+rr));
  const top=Math.max(0,Math.floor(iz-bd-rr)),end=Math.min(H-1,Math.ceil(iz+bd+rr));
  for(let j=top;j<=end;j++)for(let i=l;i<=right;i++){
   const dx=Math.abs(ix-i),dz=Math.abs(iz-j),dist=ellipse?
    1-Math.sqrt((dx/(bw+rr))**2+(dz/(bd+rr))**2):
    1-Math.sqrt(Math.max(0,dx-bw)**2+Math.max(0,dz-bd)**2)/rr;
   const k=(j*W+i)*4+2;
   a[k]=Math.max(a[k],Math.round(255*opacity*sat(dist)**(ellipse?1.2:2)));
  }
 }
 for(const v of level.visuals)if(v.type==='box'&&v.y-v.h/2<.1&&v.h>.1)
   contact(v.x,v.z,v.w,v.d,v.id==='perimeter'?1.5:.61,.94);
 for(const [x,z,k] of [[5,1,1],[34,29,.72]]){
  contact(x,z-k,5*k,26*k,1.2*k,.7,true);contact(x,z+2*k,22*k,4*k,1.7*k,.48,true);
  for(const side of [-1,1])contact(x+4*side*k,z+1.1*k,2*k,4*k,.7*k,.64,true);
 }
 // Blurred sky occlusion independent from the harder directional shadow.
 const temp=new Uint8Array(W*H),r=10;
 for(let z=0;z<H;z++){
  let sum=0;
  for(let x=-r;x<W;x++){
   if(x+r<W&&a[(z*W+x+r)*4+1]>12)sum++;
   if(x>r&&a[(z*W+x-r-1)*4+1]>12)sum--;
   if(x>=0)temp[z*W+x]=sum;
  }
 }
 for(let x=0;x<W;x++){
  let sum=0;
  for(let z=-r;z<H;z++){
   if(z+r<H)sum+=temp[(z+r)*W+x];
   if(z>r)sum-=temp[(z-r-1)*W+x];
   if(z>=0)a[(z*W+x)*4+3]=Math.round(255*sum/(2*r+1)**2);
  }
 }
 return a;
}

// Smooth aggregate, coating variation, rain streaks and hairline cracks.
// Each octave is periodic. Layered at different physical scales by material.
function grain(){
 const n=512,rng=randomStream(29471),bytes=new Uint8Array(n*n*4),sum=new Float32Array(n*n);
 function octave(w,h,amplitude){
  const data=Float32Array.from({length:w*h},()=>rng()-.5);
  for(let j=0;j<n;j++){
   const y=j*h/n,t=y-(y|0),v=t*t*(3-2*t),a=(y|0)*w,b=(a+w)%(w*h);
   for(let i=0;i<n;i++){
    const x=i*w/n,l=x|0,r=(l+1)%w,d=x-l,u=d*d*(3-2*d);
    const A=data[a+l]+(data[a+r]-data[a+l])*u,B=data[b+l]+(data[b+r]-data[b+l])*u;
    sum[j*n+i]+=amplitude*(A+(B-A)*v);
   }
  }
 }
 for(let k=0;k<3;k++){
  sum.fill(0);
  for(const [w,h,a]of [[[48,48,.29],[142,142,.5],[251,251,.38]],[[6,6,.57],[11,11,.42],[30,30,.27],[81,81,.16]],
    [[19,4,.44],[84,5,.5],[229,14,.33]]][k])octave(w,h,a);
  for(let i=0;i<n*n;i++)bytes[i*4+k]=Math.round(255*sat(.5+sum[i]+(rng()-.5)*(k?.09:.43)));
 }
 function crack(x,y,angle,count,branch){
  let a=angle;
  for(let i=0;i<count;i++){
   if(i%4===0)a+=(rng()-.5)*1.36+.23*(angle-a);
   x+=Math.cos(a);y+=Math.sin(a);
   if(branch&&rng()<.026)crack(x,y,a+.93,10+rng()*18,false);
   const idx=4*(((y|0)&511)*512+((x|0)&511))+3;
   bytes[idx]=Math.max(bytes[idx],Math.round(245*(1-i/count*.73)));
  }
 }
 for(let i=0;i<17;i++)crack(rng()*n,rng()*n,rng()*6.28,22+rng()*110,true);
 return bytes;
}

// Oil lives around engines, loading bays and parking positions. A single
// shuffled, weighted list gives nested coverage without per-frame sampling.
function useMarks(){
 const w=832,h=676,r=6.5,bytes=new Uint8Array(w*h*4),rng=randomStream(0x148fa);
 function dab(x,z,rx,rz,turn,alpha,k){
  const X=x*r+w*.5-.5,Z=z*r+h*.5-.5,c=Math.cos(turn),s=Math.sin(turn),radius=Math.max(rx,rz)*r*1.48;
  for(let j=Math.max(0,Math.floor(Z-radius));j<=Math.min(h-1,Z+radius);j++)
   for(let i=Math.max(0,Math.floor(X-radius));i<=Math.min(w-1,X+radius);i++){
    const dx=i-X,dz=j-Z,u=(dx*c+dz*s)/(rx*r),v=(dz*c-dx*s)/(rz*r);
    const d=k===3?1:1+.16*Math.sin(u*4+v*2)+.12*Math.cos(v*6-u*2)+.09*Math.sin(v*12+u*7);
    const b=(j*w+i)*4+k;
    bytes[b]=Math.max(bytes[b],Math.round(255*alpha*sat((d-Math.sqrt(u*u+v*v))*2.3)));
   }
 }
 const list=[];
 for(const [x,z,rx,rz,n] of [[1,2,2.8,5,5],[9,2,3,5,5],[34,30,10,4,8],[14,-36,26,14,12],
  [-9,14,3.4,6,4],[-24,23,3,8,4],[47,18,20,14,5],[52,-24,17,8,5],[15,39,26,4,5],[59,1,6,78,5],
  [-22,-22,4,36,4],[7,-16,15,7,5],[-2,34,12,11,3]]){
  for(let i=0;i<n;i++)list.push({x:x+(rng()-.5)*rx,z:z+(rng()-.5)*rz,r:.45+rng()*.97,a:rng()*6.28,b:.4+rng()*.49,t:.48+.52*rng(),p:rng()});
 }
 list.sort((a,b)=>a.p-b.p);
 // Bucket by actual deposited coverage, not by varying ellipse count.
 for(const l of list){
  dab(l.x,l.z,l.r,l.r*l.b,l.a,l.t,2);
  for(let j=0;j<4;j++)dab(l.x+(rng()-.5)*l.r*2.25,l.z+(rng()-.5)*l.r*1.95,l.r*.23,l.r*.17,l.a,l.t*.84,2);
 }
 let total=0;
 for(let i=2;i<bytes.length;i+=4)total+=bytes[i];
 let acc=0;
 for(const l of list){
  const x=l.x*r+w/2,z=l.z*r+h/2,R=l.r*r*1.7+2;
  const cluster=[];
  let amount=0;
  for(let j=Math.max(0,Math.floor(z-R));j<Math.min(h,z+R);j++)for(let i=Math.max(0,Math.floor(x-R));i<Math.min(w,x+R);i++){
   const at=(j*w+i)*4;
   if(bytes[at+1]||!bytes[at+2])continue;
   amount+=bytes[at+2];cluster.push(at);
  }
  if(!amount)continue;
  const low=sat((total*.4-acc)/amount),mid=sat((total*.7-acc)/amount);
  for(const at of cluster){
   bytes[at+1]=Math.round(bytes[at+2]*mid);bytes[at]=Math.round(bytes[at+2]*low);
  }
  acc+=amount;
  if(acc>=total*.7)break;
 }
 // Double tyre paths from the gates into the service loops.
 for(const [x,z,dx,dz,curve,span]of [[-23,-46,0,53,0,1.5],[-23,44,0,-31,0,1.45],[59,-46,0,91,0,1.65],
   [5,-19,0,22,0,2.8],[34,8,0,23,0,2],[-23,13,17,11,4,1.4],[45,46,-32,-5,2,1.5],[42,-23,14,9,-2,1.3],[14,-44,-4,30,0,1.6]]){
  const length=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
  for(let j=0;j<length*r;j++){
   const f=j/(length*r),p=curve*4*f*(1-f),t=a+Math.atan(4*curve*(1-2*f)/length);
   for(const side of [-1,1])dab(x+dx*f-p*Math.sin(a)-side*span*.5*Math.sin(t),z+dz*f+p*Math.cos(a)+side*span*.5*Math.cos(t),.41,.16,t,.32+.16*Math.sin(f*21)+rng()*.17,3);
  }
 }
 return bytes;
}
// An unlit plan of the apron heads at 7.9 m. High uses this small static
// mask for wet-pavement highlights instead of reflecting the world in a pass.
function fixtures(level){
 const w=256,h=208,bytes=new Uint8Array(w*h);
 for(const lamp of level.lamps){
  if(lamp.y<7.8)continue;
  const x=lamp.x*2+w/2-.5,z=lamp.z*2+h/2-.5;
  for(let j=Math.max(0,Math.floor(z)-6);j<=Math.min(h-1,z+6);j++)
   for(let i=Math.max(0,Math.floor(x)-7);i<=Math.min(w-1,x+7);i++){
    const d=(x-i)**2*.119+(z-j)**2*.21;
    bytes[j*w+i]=Math.round(255*(.62*Math.exp(-d*3)+.38*Math.exp(-d)));
   }
 }
 const t=new T.DataTexture(bytes,w,h,T.RedFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;
 return t;
}
export function fields(level,sectors){
 return {apLights:fixtures(level),apDepth:map(elevation(level,sectors),W,H,false,false),
   apGrain:map(grain(),512,512,true),apMarks:map(useMarks(),832,676)};
}
