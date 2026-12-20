import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';
const tau=Math.PI*2;
export const diskURL=new URL('./galaxy-m31.webp',import.meta.url).href;
export function radial(stops){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
 const g=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [p,col] of stops)g.addColorStop(p,col);
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
export function andromeda(parent,image){
 const tilt=new T.Group(),core=new T.Group(),rng=randomStream(319);
 tilt.name='M31 • Andrómeda';tilt.rotation.set(-Math.PI/4,.32,0,'YXZ');tilt.position.y=-6;
 parent.add(tilt);tilt.add(core);
 const tex=image?new T.Texture(image):new T.TextureLoader().load(diskURL);
 if(image)tex.needsUpdate=true;
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const glow=radial([[0,'#fffdeb'],[.056,'#fff1c6f0'],[.22,'#ffdaa32e'],[.51,'#ffd58d10'],[1,'#d3c2ac00']]);
 const spark=radial([[0,'#ffffff'],[.31,'#ffffffc0'],[1,'#ffffff00']]);
 // Warped arm sheets on either side of the dust plane, visible at grazing angles.
 const layers=[];
 for(const k of [0,-1,1]){
  const g=new T.PlaneGeometry(118,118,36,36),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),r=Math.hypot(x,y)/59;
   p.setZ(i,Math.sin(Math.atan2(y,x)*2+.82)*2.1*r*r+.34*Math.sin(x*.18)*Math.cos(y*.17)+k*(1.15+1.4*(1-r)));
  }
  g.computeBoundingSphere();
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:k?.17:.9,side:T.DoubleSide,depthWrite:false,fog:false,
   blending:k?T.AdditiveBlending:T.NormalBlending,color:k?0x9ec4ff:0xffffff});
  mat.forceSinglePass=true;
  const sheet=new T.Mesh(g,mat);sheet.rotation.z=k*.025;sheet.renderOrder=k?3:2;
  core.add(sheet);if(k)layers.push(sheet);
 }
 function starField(count,size,bulge){
  const xyz=[],rgb=[],c=new T.Color();
  for(let i=0;i<count;i++){
   const gaussian=()=>rng()+rng()+rng()+rng()-2;
   if(bulge){
    const d=2.3+9*rng()**2;
    xyz.push(d*gaussian(),d*gaussian(),.61*d*gaussian());c.setHex(rng()<.74?0xffdda8:0xfff7e7);
   }else{
    const r=.11+.84*rng(),t=Math.PI*(i%2)-5.25*Math.log(.085+r)+gaussian()*.36;
    xyz.push(59*r*Math.cos(t),59*r*Math.sin(t),gaussian()*(1.27+2*r)+Math.sin(t*2+.82)*2.1*r*r);
    c.setHex(rng()<.56?0x9fc6ff:rng()<.83?0xeef5ff:0xffd0af);
   }
   const b=.24+rng()**3;
   rgb.push(c.r*b,c.g*b,c.b*b);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const cloud=new T.Points(g,new T.PointsMaterial({size,vertexColors:true,transparent:true,depthWrite:false,map:spark,blending:T.AdditiveBlending,fog:false}));
  cloud.renderOrder=4;core.add(cloud);return [g,count];
 }
 const clouds=[starField(10500,.36,false),starField(1550,.83,false),starField(4200,.52,true)];
 for(const [scale,opacity] of [[53,.78],[22,.94],[7,.96]]){
  const s=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  s.scale.setScalar(scale);s.renderOrder=5;tilt.add(s);
 }
 // The bulge remains a spheroid when the disk is edge on.
 for(const [radius,strength] of [[3,.6],[6,.21],[10,.09],[15,.045]]){
  const sph=new T.Mesh(new T.SphereGeometry(radius,24,12),new T.MeshBasicMaterial({color:0xffd3a1,transparent:true,opacity:strength,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  sph.scale.z=.61;sph.renderOrder=4;core.add(sph);
 }
 return {core,update(t){core.rotation.z=(t%90)*tau/90;},profile(f){
  for(const [g,n] of clouds)g.setDrawRange(0,Math.round(n*f));
  for(const [i,p] of layers.entries()){p.visible=f>.5;p.material.opacity=f<1?.125:.17;}
 }};
}
