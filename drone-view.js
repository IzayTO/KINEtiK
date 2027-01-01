import * as T from './three.module.min.js';
import {clamp} from './physics.js';
import {obstruction} from './navigation.js';

// A single 512 atlas. The left half is brushed, jointed ceramic. The other
// quadrants carry the recessed metal and the dorsal registration panel.
function skin(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const c=canvas.getContext('2d'),paint=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 paint('#e6eaed',0,0,512,512);
 let seed=298;
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<2100;i++)paint(i%3?'#2d4a6110':'#ffffff60',rand()*512,rand()*512,5+rand()*44,.5);
 for(let y=0;y<512;y+=128){
  paint('#62717e',0,y,256,2);paint('#ffffff',0,y+2,256,1);
  const x=y%256?74:174;
  paint('#a3b3bc',x,y,1,128);
  for(const u of [9,245,x-7,x+7])for(const v of [y+8,y+120]){
   paint('#758390',u,v,3,3);paint('#f9fafb',u,v+3,3,1);
  }
  for(let i=0;i<8;i++)paint('#9ca8af',x-18,y+26+i*2,10,1);
 }
 for(let y=0;y<256;y+=8)for(let x=256;x<512;x+=8){
  paint('#bac1c9',x,y,4,4);paint('#c1cbd2',x+4,y+4,4,4);
 }
 paint('#192532',256,256,256,256);paint('#f6b62f',271,271,226,11);
 paint('#f6b62f',271,292,38,5);paint('#8fa8ba',317,292,180,5);
 c.textAlign='center';c.fillStyle='#eff8fc';c.font='900 78px sans-serif';c.fillText('D-09',384,387);
 c.font='bold 21px sans-serif';c.fillStyle='#9fb9c8';c.fillText('K I N E T I K',384,425);
 for(let i=0;i<18;i++)paint(i%2?'#ffc04a':'#476077',276+12*i,465,7,21);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 tex.anisotropy=2;tex.name='D-09 / Cerámica y fibra';return tex;
}

// Bake the rigid detail into one lit draw and one unlit draw. Rotors and
// missiles use shared geometry. Temporary primitives never enter the scene.
function batch(){
 const positions=[],normals=[],colors=[],uv=[],indices=[];
 const mat=new T.Matrix4(),rot=new T.Euler(),n=new T.Vector3(),v=new T.Vector3(),color=new T.Color();
 function append(g,tint,x,y,z,rx=0,ry=0,rz=0,part=0){
  const base=positions.length/3,{position,normal,uv:coords}=g.attributes;
  mat.makeRotationFromEuler(rot.set(rx,ry,rz,'YXZ'));color.set(tint);
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(mat);n.fromBufferAttribute(normal,i).applyMatrix4(mat);
   positions.push(x+v.x,y+v.y,z+v.z);normals.push(n.x,n.y,n.z);
   colors.push(color.r,color.g,color.b);
   let u=coords.getX(i),w=coords.getY(i);
   if(part===3){
    u=.5+v.x*1.36;w=.5-v.z*.9;
   }
   u=clamp(u,0,1);w=clamp(w,0,1);
   if(part===2)uv.push(.504+u*.49,.004+w*.49);
   else if(part===1)uv.push(.506+u*.485,.506+w*.485);
   else uv.push(.008+u*.481,.007+w*.982);
  }
  if(g.index)for(const i of g.index.array)indices.push(i+base);
  else for(let i=0;i<position.count;i++)indices.push(i+base);
  g.dispose();
 }
 return {
  box(w,h,d,col,x,y,z,rx=0,ry=0,rz=0,part=1){
   append(new T.BoxGeometry(w,h,d),col,x,y,z,rx,ry,rz,part);
  },
  cylinder(r,base,h,col,x,y,z,rx=0,k=20,part=1){
   append(new T.CylinderGeometry(r,base,h,k),col,x,y,z,rx,0,0,part);
  },
  ring(r,thick,col,x,y,z,angle=0){
   append(new T.TorusGeometry(r,thick,6,r>.2?30:18),col,x,y,z,angle,0,0,1);
  },
  plate(points,y,h,col,bevel=.012){
   const path=new T.Shape();
   for(let i=0;i<points.length;i++){
    const [x,z]=points[i];if(i)path.lineTo(x,-z);else path.moveTo(x,-z);
   }
   path.closePath();
   const g=new T.ExtrudeGeometry(path,{depth:h,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel});
   append(g,col,0,y,0,-Math.PI/2,0,0,3);
  },
  build(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
   return g;
  }
 };
}
const graphite=0x283546,alloy=0x8395a4,black=0x101926,white=0xe5ebef,amber=0xffac32,ice=0x6cfaff;
const halfTurn=Math.PI/2;
function buildDrone(){
 const root=new T.Group(),h=batch(),lit=batch(),wheel=batch(),rotors=[];
 const armor=new T.MeshPhongMaterial({map:skin(),vertexColors:true,specular:0x576479,
   emissive:0x0a1017,shininess:23,flatShading:true});
 const engine=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const hull=[[-.14,-.69],[.14,-.69],[.25,-.38],[.24,.3],[.14,.57],[-.14,.57],[-.24,.3],[-.25,-.38]];
 h.plate(hull,-.115,.205,graphite,.024);
 h.plate([[-.1,-.64],[.1,-.64],[.213,-.28],[.185,.17],[.113,.34],[-.113,.34],[-.185,.17],[-.213,-.28]],.105,.093,white,.021);
 h.plate([[-.135,.23],[.135,.23],[.168,.36],[.095,.58],[-.095,.58],[-.168,.36]],.097,.053,alloy);
 h.box(.221,.008,.285,0xffffff,0,.224,.023,0,0,0,2);
 h.box(.094,.021,.256,black,0,.22,-.33);
 for(let i=0;i<5;i++)h.box(.079,.011,.012,alloy,0,.234,-.417+i*.041);
 // Suspended sensor turret and nested lens.
 h.cylinder(.144,.148,.205,black,0,-.024,-.634,-halfTurn,12);
 h.ring(.107,.013,alloy,0,-.024,-.743);
 h.cylinder(.083,.091,.037,0x13416d,0,-.024,-.747,-halfTurn);
 lit.ring(.067,.009,ice,0,-.024,-.768);
 lit.cylinder(.036,.045,.01,0xedffff,0,-.024,-.77,-halfTurn);
 // Twin enclosed impellers. Each fan has swept blades, a toothed ceramic
 // shroud, a hub and a contrasting navigation light on the upper lip.
 for(let k=0;k<8;k++){
  const a=k*Math.PI/4;
  wheel.box(.043,.012,.219,alloy,Math.sin(a)*.151,0,Math.cos(a)*.151,.18,a+.24);
 }
 wheel.cylinder(.057,.07,.041,white,0,.021,0);
 const rotorGeometry=wheel.build();
 for(const sign of [-1,1]){
  const x=sign*.566;
  h.box(.39,.079,.123,alloy,sign*.31,.008,-.16,0,sign*.43);
  h.box(.39,.074,.104,graphite,sign*.312,.004,.155,0,-sign*.45);
  h.ring(.291,.045,graphite,x,.018,0,halfTurn);
  h.ring(.298,.029,white,x,.073,0,halfTurn);
  h.ring(.297,.016,alloy,x,-.055,0,halfTurn);
  lit.ring(.261,.008,ice,x,.059,0,halfTurn);
  lit.ring(.287,.01,0x41a9ff,x,-.058,0,halfTurn);
  for(let k=0;k<8;k++){
   const a=k*Math.PI/4;
   h.box(.059,.036,.067,k%4===0?amber:graphite,x+.3*Math.sin(a),.091,.3*Math.cos(a),0,a);
   if(k%2===0)h.box(.022,.022,.24,black,x+.145*Math.sin(a),-.039,.145*Math.cos(a),0,a);
  }
  const fan=new T.Mesh(rotorGeometry,armor);fan.position.set(x,.022,0);
  rotors.push(fan);root.add(fan);
  h.plate([[.12,-.53],[.225,-.4],[.315,-.12],[.25,.21],[.19,.32],[.165,-.13]].map(([a,b])=>[a*sign,b]),.076,.054,white);
  h.box(.035,.045,.29,amber,sign*.205,.146,-.19,0,-sign*.14);
  lit.box(.062,.025,.036,sign<0?0xff5438:ice,sign*.834,.069,.136,0,-sign*.52);
  // Canted fins, vent louvers and annular thrust ports.
  h.box(.046,.285,.225,graphite,sign*.225,.16,.433,.35,0,-sign*.39);
  h.box(.052,.049,.228,amber,sign*.272,.272,.473,.35,0,-sign*.39);
  h.cylinder(.101,.118,.392,graphite,sign*.127,-.013,.466,halfTurn,12);
  h.ring(.09,.013,alloy,sign*.127,-.013,.658);
  lit.ring(.068,.011,ice,sign*.127,-.013,.671);
  lit.cylinder(.049,.052,.014,0x2e89ff,sign*.127,-.013,.668,halfTurn);
  for(let i=0;i<5;i++)h.box(.086,.02,.014,black,sign*.089,.164,.302+i*.039);
  h.box(.116,.135,.444,alloy,sign*.339,-.12,.012);
 }
 for(let i=-1.5;i<=1.5;i++){
  h.cylinder(.079,.079,.58,black,.30*i,-.18,-.064,halfTurn,10);
  h.ring(.077,.011,alloy,.30*i,-.18,.221);
  h.ring(.077,.012,amber,.30*i,-.18,-.321);
 }
 const shell=new T.Mesh(h.build(),armor),glow=new T.Mesh(lit.build(),engine);
 shell.name='D-09 / Blindaje';root.add(shell,glow);
 const missile=batch();
 missile.cylinder(.052,.052,.442,white,0,0,0,halfTurn,10,0);
 missile.cylinder(.052,.008,.15,amber,0,0,-.291,halfTurn,10);
 missile.cylinder(.052,.057,.081,graphite,0,0,.241,halfTurn,10);
 for(let i=0;i<2;i++)missile.box(.021,.176,.112,graphite,0,0,.178,0,0,i*halfTurn);
 const round=missile.build(),bay=new T.Group();
 for(let i=-1.5;i<=1.5;i++){
  const pod=new T.Mesh(round,armor);pod.position.set(.30*i,-.18,-.116);bay.add(pod);
 }
 root.add(bay);root.name='D-09';
 return {root,armor,round,rotors,bay,glow};
}
// A tapered wake with one shared, fading vertex colour gradient.
function plume(){
 const g=new T.CylinderGeometry(.006,.084,2.2,7,4,true);
 g.translate(0,1.1,0);g.rotateX(halfTurn);
 const pos=g.attributes.position,col=new Float32Array(pos.count*4);
 for(let i=0;i<pos.count;i++){
  const t=pos.getZ(i)/2.2;
  col[i*4]=1;col[i*4+1]=1-.65*t;col[i*4+2]=1-.91*t;col[i*4+3]=(1-t)**2;
 }
 g.setAttribute('color',new T.BufferAttribute(col,4));return g;
}
// A single transient discharge batch for all four impacts. The existing
// explosion and its damage stay under the simulation's control.
class Discharges{
 constructor(scene){
  const geo=new T.BufferGeometry();
  this.xyz=new T.BufferAttribute(new Float32Array(4*4*6*2*3),3).setUsage(T.DynamicDrawUsage);
  this.rgb=new T.BufferAttribute(new Float32Array(this.xyz.array.length),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',this.xyz);geo.setAttribute('color',this.rgb);
  this.lines=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,
   blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  this.lines.visible=false;this.lines.frustumCulled=false;this.lines.renderOrder=8;scene.add(this.lines);
  this.ends=Array.from({length:16},()=>new T.Vector3());
  this.shown=new Float64Array(4).fill(-Infinity);this.frame=-1;
 }
 update(m,d){
  const frame=Math.floor(m.time*30);
  if(this.frame===frame)return;
  this.frame=frame;
  let n=0;
  for(const s of d.missiles){
   const age=m.time-s.contact;
   if(!(age>=0&&age<.23)){this.shown[s.i]=-Infinity;continue}
   const p=s.position,f=age/.23;
   for(let j=0;j<4;j++){
    const end=this.ends[4*s.i+j],seed=s.i*19+j*1.57+s.contact*4;
    if(this.shown[s.i]!==s.contact){
     const size=1.7+.64*Math.cos(seed*5.31);
     end.set(p.x+size*Math.cos(seed),p.y+.33+.55*j,p.z+size*Math.sin(seed));
     end.sub(p).multiplyScalar(.94*obstruction(m.world.colliders,p,end)).add(p);
    }
    const flash=(1-f)*(.78+.22*Math.sin(frame*7+seed));
    let x=p.x,y=p.y,z=p.z;
    for(let k=1;k<=6;k++){
     const t=k/6,phase=frame*3+seed+k*4.3,wiggle=.115*Math.sin(t*Math.PI);
     this.xyz.setXYZ(n,x,y,z);this.rgb.setXYZ(n++,.33*flash,.85*flash,flash);
     x=p.x+(end.x-p.x)*t+wiggle*Math.sin(phase);
     y=p.y+(end.y-p.y)*t+wiggle*Math.cos(phase*1.76);
     z=p.z+(end.z-p.z)*t+wiggle*Math.cos(phase);
     this.xyz.setXYZ(n,x,y,z);this.rgb.setXYZ(n++,.62*flash,.88*flash,flash);
    }
   }
   this.shown[s.i]=s.contact;
  }
  this.lines.visible=n>0;
  if(n){this.lines.geometry.setDrawRange(0,n);this.xyz.needsUpdate=this.rgb.needsUpdate=true}
 }
}
export class DroneView{
 constructor(view){
  this.arcs=new Discharges(view.scene);
  this.view=view;this.craft=buildDrone();this.wasFlying=false;this.spin=0;
  const {root,round,armor}=this.craft;
  root.visible=false;view.scene.add(root);
  const jet=plume(),light=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
   blending:T.AdditiveBlending,toneMapped:false});
  this.rounds=Array.from({length:4},()=>{
   const shell=new T.Mesh(round,armor),tail=new T.Mesh(jet,light);
   tail.position.z=.268;shell.add(tail);shell.visible=false;view.scene.add(shell);return shell;
  });
  this.forward=new T.Vector3(0,0,-1);this.axis=new T.Vector3();
 }
 update(dt,alpha){
  const v=this.view,d=v.match?.drone;if(!d)return;
  const {root,rotors,bay,glow}=this.craft;
  if(this.arcs.lines.visible||v.match.time-d.lastShot<2.81)this.arcs.update(v.match,d);
  const pilot=d.active&&d.owner===(v.observer??v.match.player);
  root.visible=d.active&&!pilot;
  if(pilot){
   d.aspect=v.camera.aspect;
   v.camera.position.lerpVectors(d.body.previous,d.body,alpha);
   v.camera.rotation.set(d.pitch,d.yaw,0,'YXZ');v.camera.updateMatrixWorld(true);
   v.gunScene.visible=false;v.field.preview.visible=false;
  }else{
   if(this.wasFlying)v.gunScene.visible=true;
   if(root.visible){
    const p=d.body;
    root.position.lerpVectors(p.previous,p,alpha);
    root.rotation.set(d.nod+d.pitch*.34,d.yaw,d.roll,'YXZ');
    this.spin=(this.spin+(33+p.speed*1.4)*dt)%(2*Math.PI);
    rotors[0].rotation.y=this.spin;rotors[1].rotation.y=-this.spin;
    bay.visible=!d.inFlight&&d.cooldown<.001;
    const heat=clamp((v.match.time-d.lastShot)*6,0,1);
    glow.material.color.setRGB(.9+.32*(1-heat),.85+.15*Math.sin(v.match.time*25),1);
   }
  }
  this.wasFlying=pilot;
  for(const s of d.missiles){
   const mesh=this.rounds[s.i];mesh.visible=s.active&&(!pilot||v.match.time-s.born>.025);
   if(!mesh.visible)continue;
   mesh.position.lerpVectors(s.previous,s.position,alpha);
   mesh.quaternion.setFromUnitVectors(this.forward,this.axis.copy(s.dir));
   mesh.children[0].scale.z=clamp((v.match.time-s.born-.024)*11,.03,1);
  }
 }
}
