import * as T from './three.module.min.js';
import {clamp} from './physics.js';
import {openLine} from './hepta-route.js';

const tau=Math.PI*2;
const noise=n=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296};
function tile(skin){
 const size=skin?128:192,pixels=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const k=(j*size+i)*4;
  if(skin){
   const x=i/size*tau,y=j/size*tau;
   const u=x+.32*Math.sin(3*y+Math.sin(2*x))+.19*Math.sin(4*x+y);
   const v=y+.22*Math.sin(2*x-3*y)+.11*Math.cos(5*x+4*y);
   const ridge=1-Math.abs(Math.cos(4*u+3*v+Math.sin(5*v-u)));
   const lace=1-Math.abs(Math.cos(11*v-6*u+.53*Math.sin(8*u)));
   const hot=.27*ridge+1.25*ridge**5+.69*lace**6;
   pixels[k]=Math.min(255,64+95*hot+65*Math.sin(2*u+v)**2);
   pixels[k+1]=Math.min(255,45+170*hot);pixels[k+2]=255;pixels[k+3]=255;
   continue;
  }
  // Four small tiles: ionised corona, contact ring, discharge and sparks.
  const x=(i%96+.5)/48-1,y=(j%96+.5)/48-1,r=Math.hypot(x,y),a=Math.atan2(y,x);
  const cell=(j>=96?2:0)+(i>=96?1:0);
  let R,G,B=1,A;
  if(cell===0){
   const rim=.312+.018*Math.sin(7*a)+.01*Math.sin(17*a+2.8*Math.sin(8*a));
   const filament=Math.exp(-Math.abs(r-rim)*62),flare=(.5+.5*Math.sin(a*27+Math.sin(a*13)))**6;
   A=(.86*(1-r)**3+.62*filament+.17*flare)*clamp(1.6-1.7*r,0,1);
   R=.34+filament*.59;G=.18+.78*filament+.47*Math.max(0,1-2*r);
  }else if(cell===1){
   const wisp=Math.exp(-Math.abs(r-.72-.022*Math.sin(a*9)) *42);
   A=.66*Math.max(0,1-r)**2+wisp*(.3+.18*Math.sin(5*a));R=.28;G=.36+ .45*wisp;
  }else if(cell===2){
   const t=Math.abs(y),hot=Math.exp(-t*13);
   R=.22+hot;G=.055+.91*hot;A=.58*(1-t)**3+hot;
  }else{
   R=.55;G=.88;A=Math.exp(-r*5.6)+.56*Math.exp(-Math.min(Math.abs(x),Math.abs(y))*30)*Math.max(0,1-r);
  }
  pixels[k]=255*clamp(R,0,1);pixels[k+1]=255*clamp(G,0,1);pixels[k+2]=255*B;
  pixels[k+3]=255*clamp(A,0,1)*(cell===2?1:clamp((1-r)*9,0,1));
 }
 const t=new T.DataTexture(pixels,size,size);t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
 if(skin)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.needsUpdate=true;return t;
}
function attr(g,key,n,size){
 const a=new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage);
 g.setAttribute(key,a);return a.array;
}
// Seven actual spheres in one indexed draw. Cache the surface modes in
// object space to deform the seams and poles continuously with the plasma.
function bodies(root){
 const src=new T.SphereGeometry(1,18,12),unit=src.attributes.position.array;
 const n=unit.length/3,g=new T.BufferGeometry(),modes=new Float32Array(n*4);
 const xyz=attr(g,'position',n*7,3),rgb=attr(g,'color',n*7,3),indices=[],uv=[];
 for(let j=0;j<n;j++){
  const x=unit[j*3],y=unit[j*3+1],z=unit[j*3+2],k=4*j;
  modes[k]=Math.sin(5*x+2*z)*Math.cos(4*y-z);
  modes[k+1]=Math.cos(5*z-3*x+2*y);modes[k+2]=Math.sin(7*y+2*x+3*z);
  modes[k+3]=Math.sin(x*9-z*7+y*5);
 }
 for(let i=0;i<7;i++){
  for(const id of src.index.array)indices.push(id+n*i);
  for(let j=0;j<n;j++)uv.push(src.attributes.uv.getX(j)+.21*i,src.attributes.uv.getY(j)+.37*i);
 }
 src.dispose();g.setIndex(indices);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const map=tile(true),mat=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false,fog:false});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;root.add(mesh);
 return {
  set(i,p,r,t,eye,hot){
   const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z,inv=1/(Math.hypot(dx,dy,dz)||1);
   const a=.067*Math.sin(t*14+i),b=.059*Math.cos(t*18+i*3),c=.041*Math.sin(t*24+i*4),d=.028*Math.sin(t*29-i);
   for(let j=0;j<n;j++){
    const k=j*4,v=j*3,h=i*n*3+v,x=unit[v],y=unit[v+1],z=unit[v+2];
    const pulse=modes[k]*a+modes[k+1]*b+modes[k+2]*c+modes[k+3]*d;
    const size=r*Math.min(1.055,1+pulse);
    xyz[h]=p.x+size*x;xyz[h+1]=p.y+size*y;xyz[h+2]=p.z+size*z;
    const facing=clamp((dx*x+dy*y+dz*z)*inv+.22*pulse,0,1),f=facing*facing;
    const white=f*f*f*(4.9+hot*2.1);
    rgb[h]=.42*(1-f)+white;rgb[h+1]=.072+f*1.2+white;rgb[h+2]=.91+f*.9;
   }
  },
  commit(t){
   map.offset.set(t*.29,-t*.47);
   g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
  }
 };
}
// All the transparent light, including both sides of an arc, uses one
// reusable batch with depth testing. There is no light or sprite per spark.
function ribbons(root){
 const g=new T.BufferGeometry(),n=384,idx=[];
 const pos=attr(g,'position',4*n,3),uv=attr(g,'uv',4*n,2),col=attr(g,'color',4*n,4);
 for(let i=0;i<n;i++){const j=i*4;idx.push(j,j+1,j+2,j,j+2,j+3)}
 g.setIndex(idx);
 const mat=new T.MeshBasicMaterial({map:tile(false),transparent:true,vertexColors:true,
  side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false});
 mat.forceSinglePass=true;
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
 let count=0;
 const right=new T.Vector3(),up=new T.Vector3(),eye=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
 const floorX=new T.Vector3(1,0,0),floorZ=new T.Vector3(0,0,1);
 function quad(cell,x,y,z,ax,ay,az,bx,by,bz,alpha,violet){
  if(count===n||alpha<.002)return;
  const start=4*count++,s=(cell&1)*.5+.25,t=(cell>>1)*.5+.25;
  for(let i=0;i<4;i++){
   const k=start+i,a=i===0||i===3?-1:1,b=i<2?-1:1;
   pos[3*k]=x+ax*a+bx*b;pos[3*k+1]=y+ay*a+by*b;pos[3*k+2]=z+az*a+bz*b;
   uv[2*k]=s+.239*a;uv[2*k+1]=t+.239*b;
   col[4*k]=.66+violet*.65;col[4*k+1]=1.04-.61*violet;col[4*k+2]=1;col[4*k+3]=alpha;
  }
 }
 return {
  begin(camera){
   count=0;right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
   eye.setFromMatrixPosition(camera.matrixWorld);
  },eye,
  glow(p,r,a,cell,alpha,violet){
   const c=Math.cos(a)*r,s=Math.sin(a)*r,rx=cell===1?floorX:right,ry=cell===1?floorZ:up;
   u.copy(rx).multiplyScalar(c).addScaledVector(ry,s);v.copy(ry).multiplyScalar(c).addScaledVector(rx,-s);
   quad(cell,p.x,cell===1?.045:p.y,p.z,u.x,u.y,u.z,v.x,v.y,v.z,alpha,violet);
  },
  link(a,b,w,alpha,violet){
   u.subVectors(b,a).multiplyScalar(.5);v.subVectors(eye,a).cross(u);
   if(v.lengthSq()<1e-10)return;
   v.setLength(w);
   quad(2,a.x+u.x,a.y+u.y,a.z+u.z,u.x,u.y,u.z,v.x,v.y,v.z,alpha,violet);
  },
  commit(){
   g.setDrawRange(0,count*6);
   g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.uv.needsUpdate=true;
  }
 };
}
export function heptaView(view){
 const root=new T.Group();root.name='HEPTA-09';root.visible=false;view.scene.add(root);
 const cores=bodies(root),fx=ribbons(root),spark=new T.Vector3(),bolt=new T.Vector3(),last=new T.Vector3();
 const pos=Array.from({length:7},()=>new T.Vector3()),trail=Array.from({length:7},()=>Array.from({length:11},()=>new T.Vector3()));
 let serial=-1,stamp=-1,head=0;
 function arc(a,b,seed,power,q){
  const len=a.distanceTo(b),steps=Math.min(Math.ceil(8+q*7),3+Math.ceil(len*2));
  const rough=Math.min(.48,len*.11),width=.095+.086*noise(seed+71);
  last.copy(a);
  for(let k=1;k<=steps;k++){
   const t=k/steps,amp=rough*4*t*(1-t),key=seed+77*k;
   bolt.lerpVectors(a,b,t);
   bolt.x+=(noise(key)-.5)*amp;bolt.y+=(noise(key+1)-.5)*amp*1.75;bolt.z+=(noise(key+2)-.5)*amp;
   fx.link(last,bolt,width*(.78+noise(key+3)*.55),power,.27+noise(key+4)*.55);
   if(k!==steps&&noise(key+6)<.19*q){
    spark.set(bolt.x+(noise(key+8)-.5)*amp*2,bolt.y+amp*(noise(key+9)-.5)*1.8,bolt.z+amp*(noise(key+10)-.5)*2);
    fx.link(bolt,spark,width*.54,.63*power,.7);
   }
   last.copy(bolt);
  }
 }
 function update(alpha){
  const h=view.match?.hepta;
  if(!h?.active){root.visible=false;return}
  const t=h.age,q=view.graphics?.particles??1,N=Math.round(q*8)+2;
  fx.begin(view.camera);
  const fresh=serial!==h.serial||stamp<0||t-stamp>.16||t<stamp;
  root.visible=true;serial=h.serial;
  if(fresh){stamp=t;head=0}
  const store=t-stamp>=1/50;
  if(store){head=(head+1)%11;stamp=t}
  for(const s of h.orbs){
   const i=s.i,p=pos[i],past=trail[i];
   p.lerpVectors(s.previous,s,alpha);
   if(fresh)for(const point of past)point.copy(p);
   if(store)past[head].copy(p);
   const heat=s.flash+.42*h.kick;
   const pulse=1+.051*Math.sin(t*22+i*7.3)+.028*Math.cos(t*36+i)+.04*heat;
   const r=Math.min(s.radius*pulse,s.pad*.94)*s.scale,visibility=clamp((fx.eye.distanceTo(p)-r)*1.85,0,1);
   cores.set(i,p,r,t,fx.eye,heat);
   const light=(.8+.17*heat)*visibility;
   fx.glow(p,r*3.17,t*(i%2?1.9:-2.5)+i,0,light,.68);
   fx.glow(p,r*5.1,i-t*1.22,0,light*.38,.21);
   fx.glow(p,(i?1.18:1.6)*(.42+.58*s.scale)*pulse,t+i,1,(.86-.2*p.y)*s.scale,.59);
   if(h.phase!=='rise'&&h.phase!=='fade'){
    let prev=p;
    for(let k=1;k<=N;k++){
     const b=past[(head+11-k)%11],w=1-k/(N+1);
     fx.link(prev,b,r*1.56*w,.72*w*visibility,.41+.5*(1-w));
     prev=b;
    }
   }
   for(let k=0;k<Math.round(5*q);k++){
    const seed=i*19+k+1,lifetime=t*(1.7+noise(seed))+.49*seed,f=lifetime%1;
    const a=(seed+Math.floor(lifetime)*.618)*2.43+f*.92;
    spark.set(p.x+Math.cos(a)*r*(.84+f*1.82),p.y+r*(f*2.5-.85),p.z+Math.sin(a)*r*(.84+1.55*f));
    fx.glow(spark,r*(.25+.12*heat),a,3,Math.sin(Math.PI*f)*visibility,.28);
   }
  }
  // Change both connectivity and electrical paths. In transit each rank
  // favours the rank ahead, so the discharge follows the turn in the corridor.
  const epoch=Math.floor(t*7),tick=Math.floor(t*(20+q*11)),walls=h.plan.walls;
  for(let i=1;i<=6;i++){
   const a=pos[i],key=i*859+epoch*87;
   let best=Infinity,jump=-1;
   for(let j=0;j<i;j++){
    const b=pos[j],sameRank=i%2===0&&j===i-1;
    if(h.phase==='travel'&&(i>2&&j<i-3||!sameRank&&j>0&&i-j===1))continue;
    const score=a.distanceToSquared(b)*(.35+noise(key+j*193));
    if(score<best&&openLine(walls,a.x,a.z,b.x,b.z,.14)){best=score;jump=j}
   }
   if(jump>=0)arc(a,pos[jump],tick*181+i*31,(.59+.37*noise(key+tick))*h.intensity,q);
   if(i%2===0&&noise(key+41)<.84*q&&jump!==i-1){
    const b=pos[i-1];if(openLine(walls,a.x,a.z,b.x,b.z,.15))arc(a,b,tick*97+i*151,.63*h.intensity,q);
   }
  }
  cores.commit(t);fx.commit();
 }
 return {update,root};
}
