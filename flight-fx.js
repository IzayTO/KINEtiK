import {detailScale} from './graphics-profile.js';
import * as T from './three.module.min.js';

const smokeSpacing=.43;
const sizes={rifle:[.014,.060,0xcc983e],pistol:[.013,.032,0xe1b260],shotgun:[.022,.075,0xb33727],sniper:[.018,.089,0xc7954d]};
const temp=new T.Object3D(),right=new T.Vector3(),front=new T.Vector3(),color=new T.Color();

export class FlightFX {
 constructor(scene){
  this.shells=new T.InstancedMesh(new T.CylinderGeometry(1,.94,1,7),new T.MeshLambertMaterial(),64);
  this.shells.frustumCulled=false;this.shells.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.shells.setColorAt(0,color);this.shells.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(this.shells);this.pool=Array.from({length:64},()=>({pos:new T.Vector3(),vel:new T.Vector3()}));
  const geo=new T.BufferGeometry(),n=768;
  this.xyz=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  this.birth=new T.BufferAttribute(new Float32Array(n),1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',this.xyz);geo.setAttribute('born',this.birth);
  const seeds=Float32Array.from({length:n*3},()=>Math.random());
  geo.setAttribute('puff',new T.BufferAttribute(seeds,3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},scale:{value:400}},vertexShader:`
   attribute float born; attribute vec3 puff; uniform float clock,scale;
   varying vec3 shape; varying float opacity;
   void main(){
    float age=clamp(clock-born,0.,8.);
    float wave=dot(position,vec3(.55,.67,.4))+age*.6;
    vec3 eddy=vec3(sin(wave),sin(wave*.78),cos(wave*.91));
    vec3 p=position+(puff-.5)*(.17+age*.18)+eddy*(.065+age*.12);
    p+=vec3(.13,.08+.12*puff.y,-.045)*age;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(scale*(.31+.39*puff.x+age*(.09+.095*puff.z))/max(.1,-mv.z),1.,96.);
    shape=puff;
    opacity=(.24+.16*puff.y)*(1.-smoothstep(4.,8.,age));
   }`,
   fragmentShader:`varying vec3 shape;varying float opacity;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    vec2 lobe=(shape.xy-.5)*.63;
    float mist=.65*(1.-smoothstep(.03,.89,length(p-lobe*.48)));
    mist+=.32*(1.-smoothstep(.04,.55,length(p+lobe)));
    float grain=.81+.19*sin(p.x*8.+shape.z*8.)*cos(p.y*7.+shape.y*6.);
    gl_FragColor=vec4(mix(vec3(.57,.59,.60),vec3(.79,.78,.75),shape.y),opacity*mist*grain);
   }`});
  this.smoke=new T.Points(geo,mat);this.smoke.frustumCulled=false;scene.add(this.smoke);this.reset();
 }
 reset(){
  this.next=0;this.cursor=0;this.count=0;this.lastSmoke=-Infinity;
  this.smoke.geometry.setDrawRange(0,0);this.smoke.visible=false;this.shells.count=0;
  for(const s of this.pool)s.life=0;
 }
 eject(v,e){
  const size=sizes[e.weapon],a=v.match.actors.find(a=>a.id===e.actor);if(!size||!a)return;
  const s=this.pool[this.next++%this.pool.length],yaw=a.human?a.yaw:a.gunYaw;
  right.set(Math.cos(yaw),0,-Math.sin(yaw));front.set(-Math.sin(yaw),0,-Math.cos(yaw));
  if(a.human){v.camera.getWorldDirection(front);s.pos.copy(v.camera.position).addScaledVector(front,.54).addScaledVector(right,.16);s.pos.y-=.11;}
  else{s.pos.set(a.body.x,a.body.y+a.body.height*.74,a.body.z).addScaledVector(front,.32).addScaledVector(right,.17);}
  s.vel.copy(right).multiplyScalar(1.35+Math.random()*.6).addScaledVector(front,-.3);s.vel.y=1.15+Math.random()*.55;
  s.floor=v.match.world.support(s.pos.x,s.pos.y,s.pos.z,.02,8)?.y??a.body.y;
  s.size=size;s.life=1.35;s.spin=Math.random()*4;s.bounced=false;
 }
 update(v,dt){
  const m=v.match,now=m.time;let count=0;
  for(const s of this.pool){
   if(s.life<=0)continue;s.life-=dt;s.vel.y-=9.8*dt;s.pos.addScaledVector(s.vel,dt);
   if(s.pos.y<s.floor+s.size[0]){s.pos.y=s.floor+s.size[0];s.vel.y=s.bounced?0:Math.abs(s.vel.y)*.24;s.vel.x*=.48;s.vel.z*=.48;s.bounced=true;}
   s.spin+=dt*(s.bounced?1:14);
   const fade=detailScale(v,s.pos);if(!fade)continue;
   temp.position.copy(s.pos);temp.rotation.set(s.spin,s.spin*.7,s.bounced?1.57:.7);
   temp.scale.set(s.size[0]*fade,s.size[1]*fade,s.size[0]*fade);temp.updateMatrix();this.shells.setMatrixAt(count,temp.matrix);this.shells.setColorAt(count++,color.setHex(s.size[2]));
  }
  this.shells.count=count;if(count){this.shells.instanceMatrix.needsUpdate=true;this.shells.instanceColor.needsUpdate=true;}
  let wrote=false;
  for(const q of m.ordnance.projectiles){
   if(!q.active||q.kind!=='rocket')continue;
   if(q.trailId!==q.id||q.trailBorn!==q.born){q.trailId=q.id;q.trailBorn=q.born;q.trailX=q.previous.x;q.trailY=q.previous.y;q.trailZ=q.previous.z;}
   const dx=q.x-q.trailX,dy=q.y-q.trailY,dz=q.z-q.trailZ,dist=Math.hypot(dx,dy,dz);
   const steps=Math.floor(dist/smokeSpacing);if(!steps)continue;
   for(let i=1;i<=steps;i++){const f=i*smokeSpacing/dist,j=this.cursor++%this.birth.count;
    this.xyz.setXYZ(j,q.trailX+dx*f,q.trailY+dy*f,q.trailZ+dz*f);this.birth.setX(j,now);this.count=Math.min(this.birth.count,this.count+1);}
   const f=steps*smokeSpacing/dist;q.trailX+=dx*f;q.trailY+=dy*f;q.trailZ+=dz*f;this.lastSmoke=now;wrote=true;
  }
  if(wrote){this.xyz.needsUpdate=this.birth.needsUpdate=true;this.smoke.geometry.setDrawRange(0,this.count);}
  this.smoke.visible=now-this.lastSmoke<8;
  this.smoke.material.uniforms.clock.value=now;this.smoke.material.uniforms.scale.value=(v.renderer?.domElement.height||480)*v.camera.projectionMatrix.elements[5]*.5;
 }
}
