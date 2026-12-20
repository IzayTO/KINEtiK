import * as T from './three.module.min.js';
import {radial} from './galaxy-core.js';
import {randomStream} from './navigation.js';
// Small shared instance pools. No scene nodes allocated on impact.
export function fieldFX(root){
 const t=new T.Object3D(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),color=new T.Color();
 const pools=[],rng=randomStream(86);
 let dust=null;
 function pool(g,m,n){
  const mesh=new T.InstancedMesh(g,m,n);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.count=0;mesh.visible=false;root.add(mesh);pools.push(mesh);return mesh;
 }
 const basic=(c,add=false)=>new T.MeshBasicMaterial({color:c,transparent:add,depthWrite:!add,blending:add?T.AdditiveBlending:T.NormalBlending,fog:false});
 const rocks=[];
 for(let j=0;j<3;j++){
  const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=.85+.18*Math.cos(7*x+2*y+j)*Math.sin(z*4+1);
   p.setXYZ(i,x*r,y*r*(.89+j*.17),z*r*(.98-j*.09));
   if(i%3===0)color.setHex(rng()<.27?0xffad39:rng()<.51?0x752812:0x38262b);
   c.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));rocks.push(pool(g,new T.MeshBasicMaterial({vertexColors:true}),84));
 }
 const trail=pool(new T.CylinderGeometry(.015,1,1,7,1,true),basic(0xff7738,true),176);
 const tail=pool(new T.CylinderGeometry(.03,.43,1,6,1,true),basic(0xffecc6,true),176);
 const flashes=pool(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:radial([[0,'#ffffdf'],[.2,'#ffc36ea0'],[1,'#fa792000']]),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),240);
 const sparks=pool(new T.OctahedronGeometry(.15),basic(0xffb260,true),512);
 const clamp=pool(new T.BoxGeometry(),basic(0x5b6574),84),led=pool(new T.BoxGeometry(),basic(0xffda83),84);
 function put(mesh,x,y,z,w,h,d,rot=0){
  if(mesh.count>=mesh.instanceMatrix.count)return false;
  t.position.set(x,y,z);t.scale.set(w,h,d);
  if(typeof rot==='number')t.rotation.set(0,rot,0);else t.quaternion.copy(rot);
  t.updateMatrix();mesh.setMatrixAt(mesh.count++,t.matrix);return true;
 }
 const rot=new T.Quaternion(),angles=new T.Euler();
 // Only created for a live CAOS shower. One batch each for streaks, tips and embers.
 function createDust(){
  const stream=randomStream(92873),distant=[];
  const hot=()=>{const m=basic(0xffffff,true);m.toneMapped=false;return m;};
  const ribbons=pool(new T.CylinderGeometry(.001,1,1,4,1,true),hot(),640);
  const beads=pool(new T.OctahedronGeometry(1),hot(),640);
  const embers=pool(new T.OctahedronGeometry(1),hot(),112);
  // Horizon trails are tangent to an outer cylinder. Overhead ones stay above
  // the tallest building, so decorative particles cannot impersonate local hits.
  for(let i=0;i<340;i++){
   const a=stream()*Math.PI*2,co=Math.cos(a),si=Math.sin(a),high=i%4===0;
   const radius=high?stream()*135:154+stream()*34,speed=25+stream()*57;
   const turn=(stream()>.26?1:-1)*(.31+stream()*.67),slope=.45+stream()*.51;
   const span=Math.hypot(turn,slope),duration=.46+stream()*.79;
   distant.push({x:co*radius,z:si*radius,y:high?123+stream()*39:-35+stream()*164,
    dx:si*turn/span,dy:-slope/span,dz:-co*turn/span,speed,duration,
    length:7+stream()*24,width:.065+.165*stream()**2,
    tint:stream(),power:.52+stream()*.98,phase:stream(),period:duration+.12+stream()*.78});
  }
  return {distant,ribbons,beads,embers};
 }
 function dropDust(){
  if(!dust)return;
  for(const mesh of [dust.ribbons,dust.beads,dust.embers]){
   pools.splice(pools.indexOf(mesh),1);mesh.removeFromParent();
   mesh.dispose();mesh.material.dispose();mesh.geometry.dispose();
  }
  dust=null;
 }
 const hues=[0xff3823,0xff6328,0xff8834,0xffb33a,0xffd16a,0xffe5ac,0xfff2d2];
 function tint(mesh,hex,scale){
  mesh.setColorAt(mesh.count-1,color.setHex(hex).multiplyScalar(scale));
 }
 function streak(x,y,z,dx,dy,dz,length,width,hue,power){
  const {ribbons,beads}=dust;
  const half=length*.5,hot=hues[Math.floor(hue*hues.length)];
  axis.set(-dx,-dy,-dz);rot.setFromUnitVectors(up,axis);
  if(put(ribbons,x-dx*half,y-dy*half,z-dz*half,width,length,width,rot))tint(ribbons,hot,power);
  const b=width*1.36;
  if(put(beads,x,y,z,b,b*1.95,b,rot))tint(beads,hue>.55?0xfff5dc:0xffbc5c,power*1.8);
 }
 function drawDust(m,camera,f){
  const rain=m.orbit?.chaos?.rain;
  if(!rain){dropDust();return;}
  dust??=createDust();
  const elapsed=m.time-rain.start,fade=Math.max(0,1-Math.max(0,m.time-rain.end)/.55)**2;
  const far=dust.distant,limit=Math.round(far.length*f);
  for(let i=0;i<limit;i++){
   const p=far[i],age=(elapsed+p.phase*p.period)%p.period;
   if(age>=p.duration||m.time-age>=rain.end)continue;
   const u=age/p.duration,power=fade*Math.min(1,u*7,(1-u)*5)*p.power;
   const d=(u-.5)*p.speed*p.duration;
   streak(p.x+d*p.dx,p.y+d*p.dy,p.z+d*p.dz,p.dx,p.dy,p.dz,
    p.length*Math.min(1,u*5),p.width,p.tint,power);
  }
  for(const p of rain.list){
   const age=m.time-p.born;
   if(age<=0)continue;
   const u=Math.min(p.until,age/p.life),x=p.x+p.vx*u,y=p.y+p.vy*u,z=p.z+p.vz*u;
   const d=p.stop?m.time-p.stop:0,tail=Math.max(0,1-d/.145);
   // Actual projectiles are never dropped by the profile. LOD affects only decoration.
   if(tail>0){
    const len=Math.min(p.span*u,p.length)*tail;
    streak(x,y,z,p.vx/p.span,p.vy/p.span,p.vz/p.span,len,p.width,p.tint,p.power*tail*fade);
   }
   if(!p.stop||d>=.145||m.time>=rain.end)continue;
   const radius=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z);
   if(radius>72*f)continue;
   const w=(.43+p.width*4)*tail;
   put(flashes,x,y+.065,z,w,w,1,camera.quaternion);
   for(let j=0;j<Math.ceil(f*3);j++){
    const a=p.tint*23+j*2.1,e=tail*.035;
    if(put(dust.embers,x+d*1.7*Math.cos(a),y+d*(1.7+Math.cos(a*4)),z+d*1.7*Math.sin(a),e,2*e,e,a))
     tint(dust.embers,0xffac52,tail);
   }
  }
 }
 function reset(){
  dropDust();
  for(const mesh of pools){mesh.count=0;mesh.visible=false;}
 }
 function update(m,camera,f){
  for(const pool of pools)pool.count=0;
  for(const a of m.actors){
   if(!a.alive||!a.ride||a.ride.land)continue;
   const p=a.body,l=m.level.lines[a.ride.line],yaw=Math.atan2(l.dx,l.dz);
   put(clamp,p.x,p.y+2.32,p.z,.43,.23,.56,yaw);
   put(clamp,p.x,p.y+2.09,p.z,.19,.28,.19,yaw);
   put(led,p.x,p.y+2.2,p.z,.45,.055,.51,yaw);
   for(const k of [-1,1]){
    const x=p.x+k*l.dz*.16,z=p.z-k*l.dx*.16;
    put(clamp,x,p.y+2.5,z,.088,.24,.56,yaw);
    put(led,x,p.y+2.626,z,.09,.024,.44,yaw);
   }
  }
  const shower=m.support.shower||m.support.afterglow;
  // Scan only the active portion of the sorted impacts, independent of frame rate.
  let first=shower?.next||0;
  while(first&&shower.list[first-1].at>=m.time-.68)first--;
  if(shower)for(let i=first;i<shower.list.length;i++){
   const p=shower.list[i];
   if(p.at>m.time+1.48)break;
   const age=m.time-p.at,s=p.size,k=p.seed;
   if(age< -p.travel||age>.68)continue;
   if(age<0){
    axis.set(p.origin.x-p.x,p.origin.y-p.y,p.origin.z-p.z);
    const u=-age/p.travel,x=p.x+axis.x*u,y=p.y+axis.y*u,z=p.z+axis.z*u;
    rot.setFromEuler(angles.set(k+age*3.4,k*.27,k-age*2.7));
    put(rocks[Math.floor(k)%3],x,y,z,s,s,s,rot);
    axis.normalize();rot.setFromUnitVectors(up,axis);
    const len=(s+.13)*p.trail,hot=len*(.26+(k%1)*.42);
    if(put(trail,x+axis.x*len*.5,y+axis.y*len*.5,z+axis.z*len*.5,s,len,s,rot))
     tint(trail,k%3<1?0xffac70:k%3<2?0xffcd87:0xff652e,.76+k%1);
    put(tail,x+axis.x*hot*.5,y+axis.y*hot*.5,z+axis.z*hot*.5,s,hot,s,rot);
    put(flashes,x,y,z,4*s,4*s,1,camera.quaternion);
   }else{
    const w=(1-age/.68)**2*(5.7+5*s);
    put(flashes,p.x,p.y+.3,p.z,w,w,1,camera.quaternion);
    for(let j=0;j<Math.ceil((5+s*5)*f);j++){
     const a=k+j*2.4,d=(1-age/.68)*(.42+s),q=age*(2+4*Math.sin(a*2));
     put(sparks,p.x+q*Math.sin(a),p.y+.06+age*(5.8+Math.cos(a)*2-9*age),p.z+q*Math.cos(a),d,d,d,a);
    }
   }
  }
  drawDust(m,camera,f);
  for(const pool of pools){
   pool.visible=pool.count>0;
   if(pool.visible){
    pool.instanceMatrix.needsUpdate=true;
    if(pool.instanceColor)pool.instanceColor.needsUpdate=true;
   }
  }
 }
 return {update,reset};
}
