import * as T from './three.module.min.js';
import {surfaceY,clamp} from './physics.js';
import {randomStream} from './navigation.js';
import {contains,point} from './galaxy.js';
const tau=Math.PI*2;
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};

// Break a vertical curtain precisely at convex footprint edges, then take
// the upper envelope (including crossings of sloped planes). No extrusion
// below a balcony, through a roof, or across a gap in the terrain.
export function intercept(solids,x,z,dx,dz,write){
 const spans=[],cuts=[0,1];
 for(const c of solids){
  if(c.minX>Math.max(x,x+dx)||c.maxX<Math.min(x,x+dx)||c.minZ>Math.max(z,z+dz)||c.maxZ<Math.min(z,z+dz))continue;
  let lo=0,hi=1;
  for(let i=0;i<c.poly.length&&lo<hi;i++){
   const a=c.poly[i],b=c.poly[(i+1)%c.poly.length],u=b[0]-a[0],v=b[1]-a[1];
   const side=u*(z-a[1])-v*(x-a[0]),rate=u*dz-v*dx;
   if(Math.abs(rate)<1e-9){if(side<0)hi=-1}
   else if(rate>0)lo=Math.max(lo,-side/rate);
   else hi=Math.min(hi,-side/rate);
  }
  if(hi-lo<=1e-7)continue;
  const y=surfaceY(c,x,z),s=dx*c.slopeX+dz*c.slopeZ;
  for(const q of spans){
   if(Math.abs(q.s-s)<1e-8)continue;
   const t=(y-q.y)/(q.s-s);
   if(t>lo&&t<hi&&t>q.lo&&t<q.hi)cuts.push(t);
  }
  spans.push({lo,hi,y,s,terrain:c.terrain});
  if(lo>0)cuts.push(lo);if(hi<1)cuts.push(hi);
 }
 cuts.sort((a,b)=>a-b);
 for(let i=1;i<cuts.length;i++){
  const a=cuts[i-1],b=cuts[i];if(b-a<1e-6)continue;
  const mid=(a+b)/2;
  let best=-Infinity,top,ground=false;
  for(const q of spans)if(q.lo<=mid&&q.hi>=mid){
   if(q.terrain)ground=true;
   const y=q.y+mid*q.s;if(y>best){best=y;top=q}
  }
  if(ground)write(a,b,top.y+a*top.s,top.y+b*top.s);
 }
}
// One indexed opaque mesh per island, only the targeted mesh is visible.
// The profiles and impact points are built once at load time.
export function columnField(r,world){
 const rand=randomStream(2009+r.id*477),pos=[],rgb=[],idx=[],vents=[];
 const h=r.y+46,pitch=3.12;
 let seen=0;
 for(let row=-Math.ceil(r.d*.58/2.7);row<=Math.ceil(r.d*.58/2.7);row++){
  for(let k=-Math.ceil(r.w*.58/pitch);k<=Math.ceil(r.w*.58/pitch);k++){
   const {x,z}=point(r,(k+(row&1)*.5+rand()*.075)*pitch,row*2.7+rand()*.24);
   if(!contains(r,x,z))continue;
   const radius=.99+.54*rand(),rotation=rand()*tau,hot=rand(),near=world.query(x,z,radius+.01);
   // A hot filament along the curved edge of each shaft and a darker core.
   const light=[.04,.13,.28,.08,.015,.05,.18,.65,.055,.018];
   const count=light.length;
   for(let i=0;i<count;i++){
    const a=rotation+i*tau/count,b=rotation+(i+1)*tau/count;
    const u=x+radius*Math.cos(a),v=z+radius*Math.sin(a);
    const dx=x+radius*Math.cos(b)-u,dz=z+radius*Math.sin(b)-v;
    const l=light[i],dl=light[(i+1)%count]-l;
    intercept(near,u,v,dx,dz,(t0,t1,h0,h1)=>{
     const j=pos.length/3;
     for(const t of [t0,t1]){
      const X=u+t*dx,Z=v+t*dz,y=t===t0?h0:h1;
      pos.push(X,y+.016,Z,X,h,Z);
      const c=(l+t*dl)*(.38+hot*.62);
      rgb.push(.70+c*.44,c*.32,c*.17, .94+c*.06,c*.12,c*.035);
     }
     idx.push(j,j+1,j+2,j+2,j+1,j+3);
     // Reservoir sampling avoids concentrating the residual vapour in a corner.
     if(i===0&&t0===0){
      const n=seen++<18?seen-1:Math.floor(rand()*seen);
      if(n<18)vents[n]=[u,h0+.16,v];
     }
    });
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);
 g.computeBoundingSphere();
 return {g,vents,radius:Math.max(...r.rim.map(p=>Math.hypot(p.x-r.x,p.z-r.z)))+1.65};
}
function atlas(portal){
 const c=document.createElement('canvas'),n=c.width=c.height=portal?512:96,g=c.getContext('2d');
 g.translate(n/2,n/2);
 const r=n/2,rand=randomStream(4193),base=g.createRadialGradient(0,0,0,0,0,r);
 for(const [t,col] of portal?
  [[0,'#260414dc'],[.33,'#520513da'],[.68,'#c90219dd'],[.78,'#ff2108'],[.80,'#fff3be'],[.82,'#ff4e24'],[.855,'#dd031cb0'],[1,'#ff000000']]:
  [[0,'#f6ebdecc'],[.35,'#bb9a8b88'],[1,'#82656400']])base.addColorStop(t,col);
 g.fillStyle=base;g.fillRect(-r,-r,n,n);
 if(portal){
  g.globalCompositeOperation='lighter';g.lineCap='round';
  for(let i=0;i<560;i++){
   const a=rand()*tau,k=.28+rand()*.565;
   g.beginPath();g.lineWidth=.35+rand()*1.9;
   g.strokeStyle=i%8?'#dc240832':'#ffb25891';
   g.arc(0,0,r*k,a,a+.01+rand()*.43);g.stroke();
  }
  for(let i=0;i<175;i++){
   g.rotate(tau/175);
   const t=rand();
   g.beginPath();g.moveTo(r*.75,0);g.quadraticCurveTo(.85*r,-3,r*(.84+t*.14),-t*11);
   g.lineWidth=rand()*3.2;g.strokeStyle='#ff5a2369';g.stroke();
  }
  for(const k of [.23,.57,.78,.817]){
   g.beginPath();g.arc(0,0,r*k,0,tau);g.lineWidth=1.5;g.strokeStyle='#ff90527c';g.stroke();
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function rayField(group){
 const portal=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
  map:atlas(true),transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,fog:false
 }));
 portal.material.forceSinglePass=true;portal.rotation.x=Math.PI/2;portal.renderOrder=2;
 const beamMat=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,toneMapped:false});
 const steam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
  map:atlas(false),transparent:true,depthWrite:false,toneMapped:false,color:0xd5bcb6
 }),18);
 steam.instanceMatrix.setUsage(T.DynamicDrawUsage);steam.frustumCulled=false;
 const dummy=new T.Object3D(),fields=new Map();
 group.add(portal,steam);
 let current;
 function hide(){
  if(current)current.mesh.visible=false;
  current=null;portal.visible=steam.visible=false;
 }
 hide();
 return {
  add(r,world){
   const f=columnField(r,world);
   f.mesh=new T.Mesh(f.g,beamMat);f.mesh.visible=false;group.add(f.mesh);fields.set(r,f);
  },
  reset:hide,
  update(m,camera,q){
   const rays=m.rays,r=rays?.visibleTarget(m.player);
   if(!r){if(current)hide();return}
   const a=rays.age,f=fields.get(r);
   if(current!==f){hide();current=f}
   portal.visible=a<12;
   if(portal.visible){
    const phase=ease((a-3)/2)*ease((12-a)/2);
    portal.scale.setScalar(f.radius*phase/.80);
    portal.position.set(r.x,r.y+46,r.z);portal.rotation.z=a*.31;
    portal.material.opacity=phase;
   }
   f.mesh.visible=rays.impact;
   if(f.mesh.visible){
    const wave=.94+.045*Math.sin(13*a)+.015*Math.cos(23*a);
    beamMat.color.setRGB(wave,.96+.19*Math.sin(7*a),.92);
   }
   steam.visible=a>=10&&a<14;
   if(steam.visible){
    const t=(a-10)/4;
    steam.count=Math.min(f.vents.length,Math.round(q*18));steam.material.opacity=.47*ease(t*8)*(1-ease(t));
    for(let i=0;i<steam.count;i++){
     const [x,y,z]=f.vents[i];
     dummy.position.set(x+Math.sin(i*7+t)*t,y+.48+t*(2.4+i%4*.44),z+Math.cos(i*13)*t);
     dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(i*7+t*.45);
     dummy.scale.setScalar(1.3+t*3.3+(i%3)*.27);dummy.updateMatrix();steam.setMatrixAt(i,dummy.matrix);
    }
    steam.instanceMatrix.needsUpdate=true;
   }
  }
 };
}
