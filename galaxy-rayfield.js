import * as T from './three.module.min.js';
import {surfaceY,clamp} from './physics.js';
import {randomStream} from './navigation.js';
import {contains,point} from './galaxy.js';
import {fronts} from './galaxy-rays.js';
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
// One indexed mesh per island, only the targeted mesh is visible.
// The profiles and impact points are built once at load time.
export function columnField(r,world){
 const rand=randomStream(2009+r.id*477),pos=[],uv=[],shade=[],idx=[],vents=[],shafts=[];
 const h=r.y+46,pitch=3.12;
 const light=[.04,.13,.28,.08,.015,.05,.18,.65,.055,.018];
 let seen=0;
 for(let row=-Math.ceil(r.d*.58/2.7);row<=Math.ceil(r.d*.58/2.7);row++){
  for(let k=-Math.ceil(r.w*.58/pitch);k<=Math.ceil(r.w*.58/pitch);k++){
   const {x,z}=point(r,(k+(row&1)*.5+rand()*.075)*pitch,row*2.7+rand()*.24);
   if(!contains(r,x,z))continue;
   const radius=.99+.54*rand(),rotation=rand()*tau,hot=rand(),near=world.query(x,z,radius+.01);
   const count=light.length,first=pos.length/3,offset=hot*3.8;
   const density=(.24+rotation*.054)/46;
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
      const arc=(i+t)/count+hot;
      uv.push(arc,offset+(y-h)*density,arc,offset);
      shade.push(.64+c*.54,.86+c*.2);
     }
     idx.push(j,j+1,j+2,j+2,j+1,j+3);
     // Reservoir sampling avoids concentrating the residual vapour in a corner.
     if(i===0&&t0===0){
      const n=seen++<18?seen-1:Math.floor(rand()*seen);
      if(n<18)vents[n]=[u,h0+.16,v];
     }
    });
   }
   if(pos.length/3>first){
    const arrive=fronts[Math.floor(hot*fronts.length)]+.052*Math.sin(rotation);
    shafts.push({first,end:pos.length/3,arrive,travel:.14+.04*hot,phase:rotation,rate:5+hot*8,release:.46+.34*hot});
   }
  }
 }
 const g=new T.BufferGeometry(),stops=new Float32Array(pos.length/6);
 for(let i=0;i<stops.length;i++)stops[i]=pos[6*i+1];
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.BufferAttribute(new Uint8Array(shade.length*4),4,true).setUsage(T.DynamicDrawUsage));
 g.setIndex(idx);g.computeBoundingSphere();
 return {g,vents,shafts,h,stops,shade:new Float32Array(shade),radius:Math.max(...r.rim.map(p=>Math.hypot(p.x-r.x,p.z-r.z)))+1.65};
}
// A single scrolling tile supplies the moving filaments of every beam.
function plasma(){
 const w=64,h=128,pixels=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const v=tau*y/h,u=tau*x/w+.08*Math.sin(v*2+x*tau/w*3)+.045*Math.sin(v*5);
  const ribbon=(.5+.5*Math.cos(9*u+Math.sin(v*3)))**5;
  const thread=(.5+.5*Math.cos(23*u-v*3))**10;
  const heat=.5+.5*Math.sin(4*u+v*2+Math.sin(u*7-v));
  const i=(y*w+x)*4;
  pixels[i]=Math.min(255,155+55*heat+90*ribbon+58*thread);
  pixels[i+1]=Math.min(255,46+95*heat+136*ribbon+80*thread);
  pixels[i+2]=Math.min(255,34+200*thread+90*ribbon);pixels[i+3]=255;
 }
 const tex=new T.DataTexture(pixels,w,h);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
function flow(f,t){
 const pos=f.g.attributes.position,col=f.g.attributes.color,rgba=col.array;
 const moving=t<.85||!f.landed;
 // Keep both moving edges smooth. During steady flow only the UV offset
 // needs to change every frame on high-refresh screens.
 if(!moving&&t<4.2&&t>=f.colorAt&&t-f.colorAt<1/30-1e-6)return;
 f.colorAt=t;
 for(const s of f.shafts){
  const age=t-s.arrive,front=moving?ease(1+age/s.travel):1;
  const flash=Math.max(0,1-Math.abs(age)*6);
  // A fixed release per shaft prevents the flicker from reigniting a fading beam.
  const clock=Math.min(t,5-s.release);
  const wave=.5+.5*Math.sin(clock*s.rate+s.phase+1.15*Math.sin(3*clock+s.phase));
  const heat=Math.min(1,wave**3+.82*flash+.055);
  const fade=ease((5-t)/s.release),opacity=Math.round(255*fade);
  const red=255*(.84+.16*wave)*(.43+.57*fade);
  const green=3+246*heat*heat*fade,blue=2+74*heat**4*fade;
  for(let i=s.first;i<s.end;i+=2){
   // Every pair retains its own clipped endpoint, even at a roof edge.
   if(moving)pos.array[i*3+1]=f.stops[i/2]+(f.h-f.stops[i/2])*(1-front);
   for(let j=i;j<i+2;j++){
    const k=j*4,light=f.shade[j];
    rgba[k]=red*light;rgba[k+1]=green*light;rgba[k+2]=blue*light;rgba[k+3]=opacity;
   }
  }
 }
 if(moving)pos.needsUpdate=true;
 f.landed=t>=.85;col.needsUpdate=true;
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
 const beamMat=new T.MeshBasicMaterial({map:plasma(),vertexColors:true,fog:false,transparent:true,depthWrite:true,side:T.DoubleSide,toneMapped:false});
 beamMat.forceSinglePass=true;beamMat.color.setRGB(1.54,1.46,1.12);
 const steam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
  map:atlas(false),transparent:true,depthWrite:false,toneMapped:false,color:0xd5bcb6
 }),18);
 steam.instanceMatrix.setUsage(T.DynamicDrawUsage);steam.frustumCulled=false;
 const dummy=new T.Object3D(),fields=new Map();
 group.add(portal,steam);
 let current;
 function hide(){
  if(current){current.mesh.visible=false;current.landed=false;}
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
    flow(f,rays.impactTime);
    beamMat.map.offset.y=rays.impactTime*.91;
   }
   steam.visible=a>=10&&a<14;
   if(steam.visible){
    const t=(a-10)/4;
    steam.count=Math.min(f.vents.length,Math.max(8,Math.round(q*18)));steam.material.opacity=.86*ease(t*11)*(1-ease((t-.21)/.79));
    for(let i=0;i<steam.count;i++){
     const [x,y,z]=f.vents[i];
     dummy.position.set(x+Math.sin(i*7+t)*t,y+1.04+t*(3.55+i%4*.52),z+Math.cos(i*13)*t);
     dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(i*7+t*.45);
     dummy.scale.setScalar(2.28+t*4.5+(i%3)*.41);dummy.updateMatrix();steam.setMatrixAt(i,dummy.matrix);
    }
    steam.instanceMatrix.needsUpdate=true;
   }
  }
 };
}
