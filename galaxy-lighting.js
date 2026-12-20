import * as T from './three.module.min.js';
import {radial} from './galaxy-core.js';

// Separate receivers on the ground and raised walkways. Local projection means
// a whole campus shares the same continuous shadow even across material seams.
const span=r=>Math.max(r.w,r.d)*1.22+2;
export function lightUV(dst,r,v,layer){
 if(layer<0){dst.push(.875,.125);return;}
 const i=(r.id-1)*2+layer,w=span(r);
 dst.push(((i%4)+.5+v.x/w)*.25,1-((i>>2)+.5+v.z/w)*.25);
}
export function bakeLight(level){
 const a=document.createElement('canvas');a.width=a.height=1024;
 const c=a.getContext('2d');
 c.fillStyle='#a6a6a6';c.fillRect(0,0,1024,1024);
 function pool(x,z,w,d,angle,color){
  c.save();c.translate(x,z);c.rotate(angle);c.scale(w,d);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 function shadow(f,r){
  const {x,z,w,d,h,a,type,rise}=f;
  const height=h+rise*.65;
  const round=['core','tank','mount','rock','power'].includes(type);
  const dx=r.x*r.c+r.z*r.s+x,dz=r.z*r.c-r.x*r.s+z;
  const reach=Math.min(4.8,height*.83)/Math.hypot(dx,dz);
  function pad(t,extra,alpha){
   c.save();c.translate(x+dx*reach*t,z+dz*reach*t);c.rotate(a);
   c.fillStyle='rgba(6,10,19,'+alpha+')';
   if(round){
    c.beginPath();c.ellipse(0,0,w*.5+extra,d*.5+extra,0,0,Math.PI*2);c.fill();
   }else c.fillRect(-w*.5-extra,-d*.5-extra,w+2*extra,d+2*extra);
   c.restore();
  }
  // Short penumbra, longer on the unlit side. Broad occlusion under bridges.
  if(type==='deck'||type==='crown'){
   if(type==='crown')pool(x,z,w*1.4,w*1.4,0,'#0b101963');
   else {pad(0,.1,.12);pad(.12,.65,.09);pad(.22,1,.05);}
   return;
  }
  const narrow=Math.min(w,d)<.56;
  for(let j=1;j<=6;j++)pad(j/6,.085+j*.053,narrow?.093:.064);
  pad(0,.74,.075);pad(0,.41,.14);pad(0,.18,.28);pad(0,.065,.34);
 }
 for(const r of level.islands)for(let tier=0;tier<2;tier++){
  const index=2*(r.id-1)+tier,scale=256/span(r);
  c.save();c.translate(128+256*(index%4),128+256*(index>>2));
  c.beginPath();c.rect(-125,-125,250,250);c.clip();c.scale(scale,scale);
  for(const room of r.rooms){
   if((room.y>2.85)!==!!tier)continue;
   const {x,z,w,d}=room;
   const nx=Math.ceil(w/3.5),nz=Math.ceil(d/3.5);
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j+=2){
    const u=(i+.5)*w/nx-w*.5,v=(j+.5)*d/nz-d*.5;
    if(r.id===1&&Math.hypot(u,v)>.49*w)continue;
    pool(x+u,z+v,2.9,2.25,0,'#ffae52ae');
    pool(x+u,z+v,1.64,.61,0,'#ffd5926d');
   }
  }
  for(const f of r.shapes){
   const {type,x,z,w,a,y}=f;
   if(type==='portal'&&(y-2.74>2.85)===!!tier){
    pool(x,z,w*.73,2.6,a,'#ffb463d9');pool(x,z,w*.54,.84,a,'#ffda9db2');
   }
   if(type==='glass'&&(y-.86>2.85)===!!tier){
    const k=Math.cos(a);
    pool(x+Math.sin(a)*k*1.3,z-k*k*1.3,w*.66,2.1+2*k*k,a,'#b7d9ffac');
   }
  }
  for(const f of r.shapes){
   if(['glass','portal','lintel'].includes(f.type))continue;
   const cover=f.type==='deck'||f.type==='crown';
   if(cover?(tier||f.y>5.8):((f.y>2.85)!==!!tier))continue;
   shadow(f,r);
  }
  if(!tier)for(const p of r.ports){
   const line=level.lines[p.line],s=p.line%2?-1:1;
   const a=Math.atan2(-line.dx,line.dz)-r.a;
   const x=(p.x-r.x)*r.c+(p.z-r.z)*r.s,z=(p.z-r.z)*r.c-(p.x-r.x)*r.s;
   shadow({x:x+1.36*s*Math.cos(a),z:z+1.36*s*Math.sin(a),w:.79,d:.96,h:2.9,a,rise:0},r);
  }
  c.restore();
 }
 const map=new T.CanvasTexture(a);map.channel=1;
 return map;
}
// Supplies move on a new round. One batch follows the placement revision, never
// the camera, and never changes hit tests or the interactable objects themselves.
export function supplyShadows(root){
 const map=radial([[0,'#03050acf'],[.41,'#06080d93'],[.68,'#090b122d'],[1,'#0b0e1300']]);
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const batch=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),mat,64);
 batch.frustumCulled=false;batch.name='Contactos de suministros';batch.count=0;root.add(batch);
 let placement=null;
 const mx=new T.Matrix4();
 function put(x,y,z,w,d){
  if(batch.count<batch.instanceMatrix.count)batch.setMatrixAt(batch.count++,mx.makeScale(w,1,d).setPosition(x,y+.05,z));
 }
 return m=>{
  const sites=m?.level?.reactiveSites;
  if(placement===sites)return;
  placement=sites;batch.count=0;
  if(!m)return;
  for(const p of sites||[])if(!p.mounted)put(p.x,p.collider.bottom,p.z,1.72,1.72);
  for(const p of m.crates||[])put(p.x,p.y,p.z,2.19,1.83);
  batch.instanceMatrix.needsUpdate=true;
 };
}
