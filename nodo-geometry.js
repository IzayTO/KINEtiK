// Render-only geometry. No registration with physics, navigation or raycasts.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';
import {outline,makeIrradiance} from './nodo-fields.js';

export const K=Object.freeze({wall:0,slabs:1,road:2,shop:3,steel:4,rust:5,sheet:6,plate:7,ramp:8,step:9,
 paint:10,warning:11,glass:12,enamel:13,patch:14,wood:15,sign:16,grille:17,lit:18,backup:19,grass:20});
const swatch={concrete:0x85847c,light:0xa19e92,dark:0x2d4048,steel:0x354b53,coral:0xa05c32,
 cargoBlue:0x415b68,cargoGold:0x987937,cargoRed:0x894c32,teal:0x427b7c,yellow:0xb49a45,
 asphalt:0x4e5151,floor:0x969286,white:0xd8d2b9,glass:0x607579};
const floors=['east sprint surface','arrival surface','north court surface','workshop floor','control floor'];
const steelDeck=new Set(['central upper deck','west bridge','east bridge','mezzanine','stair landing','slide port roof','service duct roof','pump island']);
function finish(v,ny){
 const id=v.id,mat=v.mat,up=ny>.8;
 if(id==='route'||id==='ramp route'||id.includes('-lip-')||mat==='yellow'||mat==='teal')return K.paint;
 if(id==='sawtooth roof'||id==='arrival canopy'||id==='control roof'&&!up)return K.sheet;
 if(up){
  if(id.startsWith('workshop stairs'))return K.step;
  if(v.sx||v.sz)return K.ramp;
  if(steelDeck.has(id))return K.plate;
  if(['east terrace','jump landing','control roof'].includes(id))return K.slabs;
 }
 if(id==='control angled divider'||id==='workshop end header'||id==='control front lintel')return K.sheet;
 if(mat==='coral'||mat==='cargoRed')return K.rust;
 if(mat==='glass')return K.glass;
 if(mat==='dark'||mat==='steel'||mat==='cargoBlue'||mat==='cargoGold')return K.steel;
 return K.wall;
}
const lengths=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const blank=()=>({p:[],n:[],t:[],panel:[],info:[],offset:[],index:[],fine:[]});
function store(g,pt,n,tint,u,v,w,h,type,seed,light,centre){
 g.p.push(pt.x,pt.y,pt.z);
 g.n.push(Math.round(n.x*127),Math.round(n.y*127),Math.round(n.z*127));
 g.t.push(Math.round(65535*tint.r),Math.round(65535*tint.g),Math.round(65535*tint.b));
 g.panel.push(u,v,w,h);g.info.push(type,seed,light[0],light[1]);
 if(centre)g.offset.push(Math.round((pt.x-centre.x)*400),Math.round((pt.y-centre.y)*400),Math.round((pt.z-centre.z)*400));
 else g.offset.push(0,0,0);
}
function pack(g,remote=false){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
 geo.setAttribute('normal',new T.Int8BufferAttribute(g.n,3,true));
 geo.setAttribute('color',new T.Uint16BufferAttribute(g.t,3,true));
 if(!remote){
  geo.setAttribute('ydPanel',new T.Float32BufferAttribute(g.panel,4));
  geo.setAttribute('ydInfo',new T.Float32BufferAttribute(g.info,4));
  geo.setAttribute('ydDelta',new T.Int8BufferAttribute(g.offset,3));
 }
 geo.userData.main=g.index.length;
 geo.setIndex(g.index.concat(g.fine));geo.computeBoundingBox();geo.computeBoundingSphere();
 return geo;
}
export function workshop(level,lamps){
 const lampAt=makeIrradiance(level,lamps),rnd=randomStream(0xd0975);
 const sectors=new Map(),far=new Map(),bolts=[],color=new T.Color(),normal=new T.Vector3(),pt=new T.Vector3();
 const horizontal=new T.Vector3(),vertical=new T.Vector3();
 const zone=x=>Math.min(3,Math.max(0,Math.floor((x+50)/25)));
 function sector(x,z,remote=false){
  const key=remote?(Math.abs(x)>Math.abs(z)?(x<0?0:1):(z<0?2:3)):zone(x)+zone(z)*4;
  const groups=remote?far:sectors;
  if(!groups.has(key))groups.set(key,blank());
  return groups.get(key);
 }
 // Subdivide large receivers only, for baked local light. Splits are
 // bilinear within the exact source face, including the sloped prisms.
 function panel(v,a,b,c,d,seed,tone,override){
  horizontal.fromArray(b).sub(pt.fromArray(a));vertical.fromArray(d).sub(pt);
  normal.crossVectors(horizontal,vertical).normalize();
  const style=override??finish(v,normal.y);
  const w=Math.max(.001,lengths(a,b)),h=Math.max(.001,lengths(a,d),lengths(b,c));
  const dx=Math.max(1,Math.ceil(w/1.85)),dy=Math.max(1,Math.ceil(h/1.85));
  const g=sector((a[0]+c[0])/2,(a[2]+c[2])/2),start=g.p.length/3;
  color.setHex(tone??swatch[v.mat]);
  for(let j=0;j<=dy;j++)for(let i=0;i<=dx;i++){
   const s=i/dx,t=j/dy,aa=(1-s)*(1-t),bb=s*(1-t),cc=s*t,dd=(1-s)*t;
   pt.set(a[0]*aa+b[0]*bb+c[0]*cc+d[0]*dd,a[1]*aa+b[1]*bb+c[1]*cc+d[1]*dd,a[2]*aa+b[2]*bb+c[2]*cc+d[2]*dd);
   const intensity=lampAt(pt.x,pt.y,pt.z,normal.x,normal.y,normal.z);
   store(g,pt,normal,color,s*w,t*h,w,h,style,seed,intensity);
   if(i&&j){
    const k=start+j*(dx+1)+i;
    g.index.push(k-dx-2,k-dx-1,k,k-dx-2,k,k-1);
   }
  }
 }
 function prism(v){
  const {p,top,bottom}=outline(v),n=p.length,seed=rnd();
  const lower=p.map(([x,z])=>[x,bottom,z]),upper=p.map(([x,z],i)=>[x,top[i],z]);
  if(n===4){
   panel(v,upper[3],upper[2],upper[1],upper[0],seed);
   if(bottom>.05)panel(v,...lower,seed);
  }else{
   const cx=p.reduce((s,b)=>s+b[0],0)/n,cz=p.reduce((s,b)=>s+b[1],0)/n;
   const g=sector(cx,cz);
   for(const y of [top[0],bottom]){
    if(y<.01)continue;
    const idx=g.p.length/3,up=y===top[0];
    normal.set(0,up?1:-1,0);color.setHex(swatch[v.mat]);
    for(let j=0;j<n;j++){
     const [x,z]=p[j];pt.set(x,y,z);
     store(g,pt,normal,color,x-cx+4,z-cz+4,8,8,finish(v,normal.y),seed,lampAt(x,y,z,0,normal.y,0));
     if(j>1)g.index.push(idx,idx+(up?j:j-1),idx+(up?j-1:j));
    }
   }
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   panel(v,lower[j],lower[i],upper[i],upper[j],seed);
  }
 }
 // Single topmost receiver per patch, same y values as in level.js.
 // This avoids drawing the entire yard underneath three road overlays.
 const regions=level.visuals.filter(v=>floors.includes(v.id)).sort((a,b)=>b.y-a.y);
 const ground=level.visuals.find(v=>v.id==='ground');
 function cuts(k,dim){
  return [...new Set([-50,-25,0,25,50,...regions.flatMap(v=>[v[k]-v[dim]/2,v[k]+v[dim]/2])])].sort((a,b)=>a-b);
 }
 const X=cuts('x','w'),Z=cuts('z','d');
 for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
  const a=X[i-1],b=X[i],c=Z[j-1],d=Z[j],x=(a+b)/2,z=(c+d)/2;
  const v=regions.find(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)||ground;
  const y=v.y+v.h/2;
  panel(v,[a,y,d],[b,y,d],[b,y,c],[a,y,c],.36,v===ground?0x969386:v.mat==='asphalt'?0x505253:v.id==='workshop floor'?0x837e71:0x7b837e,
   v===ground?K.slabs:v.mat==='asphalt'?K.road:K.shop);
 }
 for(const v of level.visuals){
  if(v===ground||regions.includes(v))continue;
  // These volumes get fitted cabinets, pallet stacks and a real hook below.
  if(v.id==='repair bench'||v.id==='arrival bench'||v.id==='gantry hook')continue;
  prism(v);
 }

 // Reusable component library. Bake component matrices once into their
 // sector's indexed stream. Small fasteners are true instances.
 const cube=new T.BoxGeometry(1,1,1),units=new Map();
 const axis=new T.Vector3(0,1,0),p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3();
 const q=new T.Quaternion(),rot=new T.Quaternion(),mat=new T.Matrix4(),norm=new T.Matrix3(),scale=new T.Vector3();
 const euler=new T.Euler(),origin=new T.Vector3();
 function cylinder(sides){
  if(!units.has(sides))units.set(sides,new T.CylinderGeometry(1,1,1,sides));
  return units.get(sides);
 }
 function frame(x=0,z=0,yaw=0,remote=false){
  const cs=Math.cos(yaw),sn=Math.sin(yaw),base=new T.Quaternion().setFromAxisAngle(axis,yaw);
  function point(target,u,y,v){return target.set(x+cs*u+sn*v,y,z-sn*u+cs*v);}
  function place(geometry,centre,orient,size,tone,kind,seed,micro){
   const g=sector(centre.x,centre.z,remote),start=g.p.length/3;
   mat.compose(centre,orient,size);norm.getNormalMatrix(mat);color.setHex(tone);
   const {position:src,normal:ns,uv}=geometry.attributes;
   const light=remote?null:lampAt(centre.x,centre.y,centre.z,0,1,0);
   const small=micro&&!remote&&size.lengthSq()<.37;
   for(let i=0;i<src.count;i++){
    pt.fromBufferAttribute(src,i).applyMatrix4(mat);normal.fromBufferAttribute(ns,i).applyNormalMatrix(norm);
    if(remote){
     g.p.push(pt.x,pt.y,pt.z);g.n.push(Math.round(normal.x*127),Math.round(normal.y*127),Math.round(normal.z*127));
     g.t.push(Math.round(65535*color.r),Math.round(65535*color.g),Math.round(65535*color.b));
    }else{
     const w=Math.abs(ns.getX(i))>.8?size.z:size.x,h=Math.abs(ns.getY(i))>.8?size.z:size.y;
     store(g,pt,normal,color,uv.getX(i)*w,uv.getY(i)*h,w,h,kind,seed,light,small?centre:null);
    }
   }
   const index=small?g.fine:g.index;
   for(const i of geometry.index.array)index.push(start+i);
  }
  function box(u,y,v,w,h,d,tone,kind=K.enamel,tilt=0,micro=false,seed=rnd()){
   point(origin,u,y,v);q.copy(base);
   if(tilt)q.multiply(rot.setFromEuler(Array.isArray(tilt)?euler.set(...tilt):euler.set(0,0,tilt)));
   place(cube,origin,q,scale.set(w,h,d),tone,kind,seed,micro);
  }
  function link(a,b,r,tone,kind=K.enamel,sides=7,micro=false){
   point(p0,...a);point(p1,...b);p2.subVectors(p1,p0);
   const length=p2.length();if(length<1e-5)return;
   origin.lerpVectors(p0,p1,.5);q.setFromUnitVectors(axis,p2.normalize());
   place(sides?cylinder(sides):cube,origin,q,scale.set(r,length,r),tone,kind,rnd(),micro);
  }
  function wire(points,r,tone,sides=6){
   for(let i=1;i<points.length;i++)link(points[i-1],points[i],r,tone,K.enamel,sides);
  }
  function bolt(u,y,v,r=.035){
   point(origin,u,y,v);q.copy(base).multiply(rot.setFromEuler(euler.set(Math.PI/2,0,0)));
   mat.compose(origin,q,scale.set(r,r*.75,r));bolts.push(...mat.elements);
  }
  function sign(u,y,v,w,h,id,tone=0x293c43){box(u,y,v,w,h,.018,tone,K.sign,0,false,id);}
  return {box,link,wire,bolt,sign};
 }
 function finishAll(){
  cube.dispose();for(const geo of units.values())geo.dispose();
  return {sectors:Array.from(sectors.values(),g=>pack(g)),horizon:Array.from(far.values(),g=>pack(g,true)),bolts:new Float32Array(bolts)};
 }
 return {frame,finishAll};
}
