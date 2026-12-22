// NODO 09. Immutable fields in site coordinates. One CPU bake shared by the
// catalog and every round. Nothing here runs on a frame or uses match RNG.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';
import {rectPoly} from './physics.js';

const sat=x=>Math.max(0,Math.min(1,x));
const N=1024, span=112, texels=N/span;
export function outline(v){
 const p=v.poly||rectPoly(v.x,v.z,v.w,v.d,v.angle);
 const bottom=v.poly?v.bottom:v.y-v.h/2;
 const top=p.map(([x,z])=>v.poly?v.top+v.sx*(x-v.ox)+v.sz*(z-v.oz):v.y+v.h/2);
 return {p,top,bottom};
}

// Orthographic elevation projected both from above and from the fixed sun
// (-40,75,35). Blue stores ground contact, alpha the blurred roof footprint.
function exposure(level){
 const data=new Uint8Array(N*N*4);
 function triangle(a,b,c,channel){
  const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(N-1,Math.floor(Math.max(a[0],b[0],c[0])));
  const z0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),z1=Math.min(N-1,Math.floor(Math.max(a[1],b[1],c[1])));
  const bx=b[0]-a[0],bz=b[1]-a[1],cx=c[0]-a[0],cz=c[1]-a[1],det=bx*cz-bz*cx;
  if(Math.abs(det)<1e-8)return;
  const du=cz/det,dv=-bz/det,h=a[2],hu=b[2]-h,hv=c[2]-h;
  for(let j=z0;j<=z1;j++){
   let u=(x0-a[0])*du-(j-a[1])*cx/det,v=(x0-a[0])*dv+(j-a[1])*bx/det;
   let k=4*(j*N+x0)+channel;
   for(let i=x0;i<=x1;i++,k+=4,u+=du,v+=dv)if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001){
    const value=Math.round((h+hu*u+hv*v)*15);
    if(data[k]<value)data[k]=Math.min(255,value);
   }
  }
 }
 function project(x,y,z,sun){
  return [(x+(sun?40/75*y:0))*texels+N/2-.5,(z-(sun?35/75*y:0))*texels+N/2-.5,y];
 }
 for(const v of level.visuals){
  const {p,top,bottom}=outline(v);
  if(Math.max(...top)<.06||v.id==='ramp route'||v.id.includes('lip-'))continue;
  for(const ch of [0,1]){
   const hi=p.map(([x,z],i)=>project(x,top[i],z,!ch));
   for(let j=2;j<p.length;j++)triangle(hi[0],hi[j-1],hi[j],ch);
   if(!ch){
    const lo=p.map(([x,z])=>project(x,bottom,z,true));
    for(let j=0;j<p.length;j++){
     const k=(j+1)%p.length;
     triangle(lo[j],hi[j],hi[k],0);triangle(lo[j],hi[k],lo[k],0);
    }
   }
  }
  // Small contact shadows, feathered in metres. Work in the footprint's
  // own frame so tilted fins and octagonal pillars don't get square halos.
  if(bottom>.16)continue;
  const r=v.id.includes('boundary')?1.05:.62;
  const x0=Math.floor((Math.min(...p.map(q=>q[0]))-r)*texels+N/2),x1=Math.ceil((Math.max(...p.map(q=>q[0]))+r)*texels+N/2);
  const z0=Math.floor((Math.min(...p.map(q=>q[1]))-r)*texels+N/2),z1=Math.ceil((Math.max(...p.map(q=>q[1]))+r)*texels+N/2);
  const edges=p.map(([x,z],i)=>{const b=p[(i+1)%p.length],dx=b[0]-x,dz=b[1]-z,d=Math.hypot(dx,dz);return [x,z,dz/d,-dx/d];});
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const x=(i+.5-N/2)/texels,z=(j+.5-N/2)/texels;
   let d=0;
   for(const e of edges)d=Math.max(d,(x-e[0])*e[2]+(z-e[1])*e[3]);
   const k=(j*N+i)*4+2;
   data[k]=Math.max(data[k],Math.round(255*sat(1-d/r)**2));
  }
 }
 // Two separable running sums, 2.7 m-wide penumbra at the edge of a roof.
 const tmp=new Uint8Array(N*N),r=12;
 for(let y=0;y<N;y++){
  const start=N*y;let s=0;
  for(let x=-r;x<N;x++){
   if(x+r<N&&data[(start+x+r)*4+1]>14)s++;
   if(x>r&&data[(start+x-r-1)*4+1]>14)s--;
   if(x>=0)tmp[start+x]=s;
  }
 }
 for(let x=0;x<N;x++){
  let s=0;
  for(let y=-r;y<N;y++){
   if(y+r<N)s+=tmp[(y+r)*N+x];
   if(y>r)s-=tmp[(y-r-1)*N+x];
   if(y>=0)data[(y*N+x)*4+3]=Math.round(s*255/(2*r+1)**2);
  }
 }
 return data;
}

// Periodic pigment and aggregate field, packed independently of the road
// layout. The same texels are sampled at different angles and physical scales.
function wear(){
 const n=512,mask=n-1,bytes=new Uint8Array(n*n*4),rng=randomStream(0x6bd7209);
 const layer=new Float32Array(n*n);
 function band(nx,ny,amp){
  const f=Float32Array.from({length:nx*ny},()=>rng()-.5);
  for(let j=0;j<n;j++){
   const y=j*ny/n,b=y|0,row=b*nx,next=((b+1)%ny)*nx,v=y-b,t=v*v*(3-2*v);
   for(let i=0;i<n;i++){
    const x=i*nx/n,a=x|0,a1=(a+1)%nx,u=x-a,s=u*u*(3-2*u);
    const lo=f[row+a]+s*(f[row+a1]-f[row+a]),hi=f[next+a]+s*(f[next+a1]-f[next+a]);
    layer[j*n+i]+=amp*(lo+t*(hi-lo));
   }
  }
 }
 for(let channel=0;channel<3;channel++){
  layer.fill(0);
  if(channel===0){band(32,32,.38);band(93,93,.42);band(245,245,.4);}
  if(channel===1){band(5,5,.52);band(13,13,.38);band(33,33,.32);band(117,117,.24);}
  if(channel===2){band(18,4,.43);band(57,7,.46);band(145,9,.37);band(320,13,.26);}
  for(let i=0;i<layer.length;i++)bytes[4*i+channel]=Math.round(255*sat(.5+layer[i]+(rng()-.5)*(channel?.095:.37)));
 }
 function split(x,y,angle,duration,w,nest){
  let a=angle;
  for(let i=0;i<duration;i++){
   if(i%5===0)a+=(rng()-.5)*1.26+.24*(angle-a);
   x+=Math.cos(a)+(rng()-.5)*.65;y+=Math.sin(a)+(rng()-.5)*.65;
   const r=w*(1-.78*i/duration);
   for(let j=Math.floor(y)-1;j<=y+2;j++)for(let k=Math.floor(x)-1;k<=x+2;k++){
    const index=4*((j&mask)*n+(k&mask))+3;
    bytes[index]=Math.max(bytes[index],Math.round(255*sat(r+.53-Math.sqrt((x-k)**2+(y-j)**2))));
   }
   if(nest&&i>6&&rng()<.043)split(x,y,a+(rng()>.5?.75:-.88),8+rng()*28,w*.68,false);
  }
 }
 for(let i=0;i<18;i++)split(n*rng(),n*rng(),rng()*6.28,17+rng()*122,.44+rng()*.75,true);
 return bytes;
}

const R=768;
// RGB = three nested sets of permanent oil spills, A = tracks and scuffs.
// Rank whole spills, not pixels. Interleaving by area keeps the large and
// small marks represented even in the performance profile.
function traffic(){
 const bytes=new Uint8Array(4*R*R),rng=randomStream(9030104),spots=[],scale=R/100;
 function dab(x,z,rx,rz,cs,sn,strength,channel){
  const l=Math.max(rx,rz)*1.3+.10;
  for(let j=Math.max(0,Math.floor((z+50-l)*scale));j<=Math.min(R-1,(z+50+l)*scale);j++){
   const dz=(j+.5)/scale-50-z;
   for(let i=Math.max(0,Math.floor((x+50-l)*scale));i<=Math.min(R-1,(x+50+l)*scale);i++){
    const dx=(i+.5)/scale-50-x,u=(cs*dx+sn*dz)/rx,v=(cs*dz-sn*dx)/rz;
    const s=channel===3?sat((1-u*u-v*v)*1.52):sat(1.32-(u*u+v*v)*1.1+(rng()-.5)*.37);
    if(!s)continue;
    const k=(j*R+i)*4,value=Math.round(255*strength*s);
    for(let h=channel;h<=(channel===3?3:2);h++)if(bytes[k+h]<value)bytes[k+h]=value;
   }
  }
 }
 // Twin tracks take authored turns through the west bay and south apron.
 function tracks(ax,az,bx,bz,cx,cz,width,pressure){
  const steps=Math.ceil(Math.hypot(ax-bx,az-bz)+Math.hypot(cx-bx,cz-bz))*9;
  for(let k=0;k<=steps;k++){
   const t=k/steps,s=1-t,x=s*s*ax+2*t*s*bx+t*t*cx,z=s*s*az+2*t*s*bz+t*t*cz;
   const dir=Math.atan2(s*(bz-az)+t*(cz-bz),s*(bx-ax)+t*(cx-bx)),co=Math.cos(dir),si=Math.sin(dir);
   const value=pressure*(.76+rng()*.24)*sat(8*t)*sat(4*s);
   for(const d of [-width,width])if(rng()>.055)dab(x-si*d,z+co*d,.24,.14,co,si,value,3);
  }
 }
 tracks(-32.8,-14,-33,8,-32.4,24,.86,.57);
 tracks(-32,14,-33,32,-20,37,.94,.7);
 tracks(-1,38,22,39,41,36,1.03,.57);
 tracks(30,34,41.4,34,41.35,21,.98,.45);
 tracks(44.9,14,44.8,4,44.1,-17,.83,.82);
 tracks(41,-35,41,-18,29,-18.5,.91,.51);
 tracks(24,-20,4,-20,-13,-20,.76,.38);
 tracks(-5,19,12,20,12,7,.69,.31);
 tracks(-22,-7,-27,-2,-25,9,.58,.52);
 tracks(-34,-25,-32,-22,-32,-8,.87,.44);
 for(const [x,z,w,d,count] of [[-26,-1,9,32,23],[-37,-4,8,25,13],[4,-33,33,15,8],
  [42,0,7,80,10],[-.5,-19,75,6,11],[0,36,75,16,13],[5,-2,28,24,9],[25,14,14,5,5],[-9,19,23,12,8]]){
  for(let i=0;i<count;i++){
   const a=rng()*Math.PI,r=.3+rng()**1.6*1.32;
   spots.push({x:x+(rng()-.5)*w,z:z+(rng()-.5)*d,r,depth:r*(.34+.48*rng()),a,intensity:.55+rng()*.45});
  }
 }
 spots.sort((a,b)=>b.r*b.depth*b.intensity-a.r*a.depth*a.intensity);
 const tier=[1,2,2,0,0,1,0,2,0,1];
 for(let i=0;i<spots.length;i++){
  const {x,z,r,depth,a,intensity}=spots[i],c=Math.cos(a),s=Math.sin(a),group=tier[i%10];
  dab(x,z,r,depth,c,s,intensity,group);
  for(let j=0;j<11;j++){
   const t=rng()*6.28,k=(.07+rng()**2*.44)*r,d=.5+.88*rng();
   const u=r*Math.cos(t)*d,v=depth*Math.sin(t)*d;
   dab(x+c*u-s*v,z+s*u+c*v,k,k*(.33+rng()*.5),c,s,intensity*.82,group);
  }
 }
 return bytes;
}
function map(bytes,size,wrap=false,mips=true){
 const t=new T.DataTexture(bytes,size,size);
 if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.magFilter=T.LinearFilter;t.minFilter=mips?T.LinearMipmapLinearFilter:T.LinearFilter;
 t.generateMipmaps=mips;t.needsUpdate=true;return t;
}
let cached;
export function siteTextures(level){
 if(!cached)cached={open:exposure(level),grain:wear(),marks:traffic()};
 return {ydOpen:map(cached.open,N,false,false),ydWear:map(cached.grain,512,true),ydTraffic:map(cached.marks,R)};
}

// Local pools for the independent maintenance circuit. Main ceiling lamps
// still fail during storms. The few backup strips have no moving lights.
export const safety=[
 [-31,6.39,3.5,8.9],[-22,6.39,-5.5,7.9],[-36.5,2.706,-5,5.6],
 [11.2,5.91,-27.2,8.1],[-9.8,5.91,-36.2,8.5],[-19.2,2.72,-8,5.7],
 [5.9,2.693,-8,5.5],[1.7,3.82,42,5.6]
];
// Static irradiance at panel vertices. Preselect solid prisms per fixture,
// then clip each short segment against the same convex planes as the level.
export function makeIrradiance(level,lamps){
 const blocks=level.solids.filter(c=>c.top>.1&&!c.id.startsWith('reactive-')).map(c=>{
  const planes=c.poly.map(([x,z],i)=>{
   const [u,v]=c.poly[(i+1)%c.poly.length];
   return [z-v,0,u-x,x*v-z*u];
  });
  planes.push([0,1,0,-c.bottom],[c.slopeX,-1,c.slopeZ,c.top-c.slopeX*c.originX-c.slopeZ*c.originZ]);
  return {c,planes};
 });
 function source(x,y,z,r,special){
  const list=[];
  for(const {c,planes} of blocks){
   if(x<c.minX-r||x>c.maxX+r||z<c.minZ-r||z>c.maxZ+r||c.bottom>y+r||c.top<y-r)continue;
   const end=planes.map(([a,b,d,e])=>a*x+b*y+d*z+e);
   if(!end.every(h=>h>=0))list.push({c,planes,end});
  }
  return {x,y,z,r,rr:r*r,special,list};
 }
 const lights=lamps.map(l=>source(l.x+l.n[0]*.23,l.y+l.n[1]*.23,l.z+l.n[2]*.23,l.r*.91,false));
 for(const [x,y,z,r] of safety)lights.push(source(x,y-.12,z,r,true));
 function hidden(l,x,y,z){
  blockers:for(const {c,planes,end} of l.list){
   if((x<c.minX&&l.x<c.minX)||(x>c.maxX&&l.x>c.maxX)||(z<c.minZ&&l.z<c.minZ)||(z>c.maxZ&&l.z>c.maxZ)||
    (y<c.bottom&&l.y<c.bottom)||(!c.slopeX&&!c.slopeZ&&y>c.top&&l.y>c.top))continue;
   let lo=.001,hi=.999;
   for(let i=0;i<planes.length;i++){
    const p=planes[i],a=p[0]*x+p[1]*y+p[2]*z+p[3],b=end[i];
    if(a<0){if(b<0)continue blockers;lo=Math.max(lo,a/(a-b));}
    else if(b<0)hi=Math.min(hi,a/(a-b));
    if(lo>=hi)continue blockers;
   }
   return true;
  }
  return false;
 }
 // One reused pair, consumed immediately by the vertex packer.
 const pair=[0,0];
 return (x,y,z,nx,ny,nz)=>{
  pair[0]=pair[1]=0;
  x+=.044*nx;y+=.044*ny;z+=.044*nz;
  for(const l of lights){
   const dx=l.x-x,dy=l.y-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz;
   if(d2>l.rr||d2<.00001)continue;
   const dot=dx*nx+dy*ny+dz*nz;
   if(dot<0||hidden(l,x,y,z))continue;
   const d=Math.sqrt(d2);
   pair[l.special?1:0]+=(1-d/l.r)**2*(.31+.69*dot/d)*3.05;
  }
  return pair;
 };
}

export function clearFields(){cached=null;}
