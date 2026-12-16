// TERMINAL 09 | local frames in metres. Only render buffers leave this module.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';
import {illumination} from './terminal-fields.js';

export const M=Object.freeze({metal:0,wall:1,clad:2,glass:3,flute:4,apron:5,road:6,tile:7,
 ceiling:8,paint:9,tread:10,jet:11,rubber:12,screen:13,label:14,lamp:15,beacon:16,
 vent:17,seat:18,wing:19,wind:20,shutter:21,hold:22,skirt:23,service:24,wood:25});
export const C=Object.freeze({white:0xeff1ed,al:0xd8dad8,wall:0xb6b8b6,cloud:0x9faeb2,dark:0x253641,
 navy:0x163245,black:0x18232a,steel:0x627781,blue:0x45636d,asphalt:0x343b40,
 orange:0xc56c37,sun:0xd6ac36,red:0xb83f37,bright:0xed732b,ice:0xc7ecfc,ink:0x10212e});
const arrays=()=>({p:[],n:[],t:[],uv:[],info:[],delta:[],idx:[],fine:[]});
function pack(a,far){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
 g.setAttribute('normal',new T.Int8BufferAttribute(a.n,3,true));
 g.setAttribute('color',new T.Uint16BufferAttribute(a.t,3,true));
 if(!far){
  g.setAttribute('apPanel',new T.Float32BufferAttribute(a.uv,4));
  g.setAttribute('apData',new T.Float32BufferAttribute(a.info,4));
  g.setAttribute('apDelta',new T.Int8BufferAttribute(a.delta,3));
 }else g.setAttribute('apSignal',new T.Uint8BufferAttribute(a.info,1));
 g.userData.main=a.idx.length;g.setIndex(a.idx.concat(a.fine));
 g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
export function kitFor(level){
 const local=new Map(),outskirts=new Map(),bases=[],unit=new T.BoxGeometry(1,1,1),round=new Map();
 const light=illumination(level),rnd=randomStream(90283);
 const hi=new T.Vector3(0,1,0),clr=new T.Color(),at=new T.Vector3(),pt=new T.Vector3(),norm=new T.Vector3(),
   p0=new T.Vector3(),p1=new T.Vector3(),s=new T.Vector3(),e=new T.Euler(),spin=new T.Quaternion(),
   q=new T.Quaternion(),matrix=new T.Matrix4(),nm=new T.Matrix3();
 function group(x,z,remote){
  const collection=remote?outskirts:local;
  const key=remote?(Math.abs(x)*.85>Math.abs(z)?(x<0?0:1):(z<0?2:3)):
   Math.min(3,Math.max(0,Math.floor(x/32+2)))+4*Math.min(3,Math.max(0,Math.floor(z/26+2)));
  if(!collection.has(key))collection.set(key,arrays());
  return collection.get(key);
 }
 function emit(a,remote,u,v,w,h,kind,k,lit,small){
  a.p.push(pt.x,pt.y,pt.z);a.n.push(Math.round(norm.x*127),Math.round(norm.y*127),Math.round(norm.z*127));
  a.t.push(Math.round(clr.r*65535),Math.round(clr.g*65535),Math.round(clr.b*65535));
  if(remote){a.info.push(kind===M.lamp?1:kind===M.beacon?2:0);return;}
  a.uv.push(u,v,w,h);a.info.push(kind,k,lit[0],lit[1]);
  if(small)a.delta.push(Math.round((pt.x-at.x)*320),Math.round((pt.y-at.y)*320),Math.round((pt.z-at.z)*320));
  else a.delta.push(0,0,0);
 }
 function frame(x=0,z=0,angle=0,scale=1,remote=false){
  const cs=Math.cos(angle),sn=Math.sin(angle),yaw=new T.Quaternion().setFromAxisAngle(hi,angle);
  function to(target,u,y,v){return target.set(x+(cs*u+sn*v)*scale,y*scale,z+(cs*v-sn*u)*scale);}
  function place(geo,color,kind,k,small){
   const a=group(at.x,at.z,remote),start=a.p.length/3;
   matrix.compose(at,q,s);nm.getNormalMatrix(matrix);clr.setHex(color);
   // Receivers such as baggage belts, counters and ULDs must be sampled
   // on their outer faces, not inside their own solid collision volume.
   const broad=!remote&&geo===unit&&Math.max(s.x,s.y,s.z)>.82;
   const constant=remote||broad?null:light(at.x,at.y,at.z,0,1,0);
   const {position,normal,uv}=geo.attributes;
   small=small&&!remote&&s.lengthSq()<.53;
   for(let i=0;i<position.count;i++){
    pt.fromBufferAttribute(position,i).applyMatrix4(matrix);
    norm.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
    const w=Math.abs(normal.getX(i))>.8?s.z:s.x,h=Math.abs(normal.getY(i))>.8?s.z:s.y;
    const lit=broad?light(pt.x,pt.y,pt.z,norm.x,norm.y,norm.z):constant;
    emit(a,remote,uv.getX(i)*w,uv.getY(i)*h,w,h,kind,k,lit,small);
   }
   const ids=small?a.fine:a.idx;
   for(const i of geo.index.array)ids.push(i+start);
  }
  function box(u,y,v,w,h,d,color,kind=M.metal,tilt=0,small=false,k=rnd()){
   to(at,u,y,v);q.copy(yaw);
   if(tilt)q.multiply(spin.setFromEuler(Array.isArray(tilt)?e.set(...tilt):e.set(0,0,tilt)));
   s.set(w,h,d).multiplyScalar(scale);place(unit,color,kind,k,small);
  }
  // Sides=0 makes a rectangular beam. End radii can differ for tapered parts.
  function rod(a,b,r,color,kind=M.metal,sides=8,small=false,r2=r){
   to(p0,...a);to(p1,...b);pt.subVectors(p1,p0);const length=pt.length();
   if(length<.00001)return;
   at.lerpVectors(p0,p1,.5);q.setFromUnitVectors(hi,pt.normalize());
   s.set(r*scale,length,r*scale);
   if(!sides){place(unit,color,kind,rnd(),small);return;}
   const key=sides+'/'+r2/r;
   if(!round.has(key))round.set(key,new T.CylinderGeometry(r2/r,1,1,sides));
   place(round.get(key),color,kind,rnd(),small);
  }
  // Winding follows the outside. Optional normals follow curved skins.
  // Tessellate only large light receivers. UV0 spans the original unsplit panel.
  function panel(a,b,c,d,color,kind=M.metal,key=rnd(),step=0,ns=null){
   const A=to(new T.Vector3(),...a),B=to(new T.Vector3(),...b),D=to(new T.Vector3(),...d),P=to(new T.Vector3(),...c);
   const w=Math.max(A.distanceTo(B),D.distanceTo(P),.0001),h=Math.max(A.distanceTo(D),B.distanceTo(P),.0001);
   const nx=step?Math.max(1,Math.ceil(w/step)):1,ny=step?Math.max(1,Math.ceil(h/step)):1;
   norm.crossVectors(p0.subVectors(B,A),p1.subVectors(D,A)).normalize();
   if(norm.lengthSq()<.5)return;
   const g=group((A.x+P.x)/2,(A.z+P.z)/2,remote),start=g.p.length/3;
   clr.setHex(color);
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny;
    pt.copy(A).multiplyScalar((1-u)*(1-v)).addScaledVector(B,u*(1-v)).addScaledVector(P,u*v).addScaledVector(D,(1-u)*v);
    if(ns)norm.fromArray(ns[j?(i?2:3):i]).applyQuaternion(yaw).normalize();
    const lit=remote?null:light(pt.x,pt.y,pt.z,norm.x,norm.y,norm.z);
    emit(g,remote,u*w,v*h,w,h,kind,key,lit,false);
    if(i&&j){const n=start+j*(nx+1)+i;g.idx.push(n-nx-2,n-nx-1,n,n-nx-2,n,n-1);}
   }
  }
  function floor(u,y,v,w,d,color,kind=M.paint,k=rnd(),step=0){
   const a=u-w/2,b=u+w/2,f=v+d/2,r=v-d/2;
   panel([a,y,f],[b,y,f],[b,y,r],[a,y,r],color,kind,k,step);
  }
  function sign(u,y,v,w,h,id,dir=1,lit=true){
   const a=u-w*dir/2,b=u+w*dir/2;
   panel([a,y-h/2,v],[b,y-h/2,v],[b,y+h/2,v],[a,y+h/2,v],0xffffff,lit?M.screen:M.label,id);
  }
  function inset(u,y,v){
   to(at,u,y,v);matrix.compose(at,yaw,s.set(.115,.018,.115));bases.push(...matrix.elements);
  }
  return {box,rod,panel,floor,sign,inset};
 }
 function finish(){
  unit.dispose();for(const g of round.values())g.dispose();
  return {sectors:Array.from(local.values(),a=>pack(a,false)),horizon:Array.from(outskirts.values(),a=>pack(a,true)),
    markers:new Float32Array(bases)};
 }
 return {frame,finish};
}
