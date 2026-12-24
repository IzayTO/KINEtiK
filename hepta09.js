import {clamp,circleContact} from './physics.js';
import {obstruction,randomStream} from './navigation.js';
import {HeptaPlan,sample,openLine,flightY} from './hepta-route.js';
export {heptaAudio} from './hepta-sound.js';
export {heptaPanel} from './hepta-panel.js';

const tau=2*Math.PI, speed=16, stepDamage=.1;
const ease=t=>t*t*(3-2*t);
const copy=(to,from)=>{to.x=from.x;to.y=from.y;to.z=from.z};
function inside(room,x,z,pad){
 const z0=room.zone;
 return Math.abs(x-z0.x)<=z0.w/2-pad&&Math.abs(z-z0.z)<=z0.d/2-pad&&
  openLine(room.walls,room.x,room.z,x,z,pad);
}
function orb(i){
 return {i,x:0,y:0,z:0,vx:0,vy:0,vz:0,scale:0,turn:0,flash:0,
  previous:{x:0,y:0,z:0},source:{},radius:i?.355:.565,reach:i?5.5:7,pad:i?.43:.68};
}
export class Hepta09{
 constructor(match){
  this.m=match;this.plan=new HeptaPlan(match.level);
  this.orbs=Array.from({length:7},(_,i)=>orb(i));this.chest={};this.serial=0;
  this.reset();
 }
 reset(){
  this.active=false;this.phase='idle';this.owner=this.route=null;this.age=0;
  this.aiming=false;this.intensity=this.kick=this.proximity=0;
  this.nextArc=0;this.discharge=0;this.nearest=null;
  for(const s of this.orbs)s.scale=s.flash=0;
 }
 available(a=this.m.player){
  const m=this.m;
  return !!(m.level.id==='complejo09'&&m.running&&!m.staging&&!m.ended&&!m.gunGame&&
   a?.alive&&a.heptaCharges>0&&!a.absorption&&!this.active&&
   (a.human?!m.remote.engaged:!this.aiming&&!(m.botRemote.engaged&&m.botRemote.owner===a)));
 }
 launch(points,a=this.m.player){
  if(!this.available(a)||!Array.isArray(points)||points.length!==2)return false;
  const route=this.plan.route(points[0],points[1]);
  if(!route)return false;
  this.reset();this.owner=a;this.route=route;this.active=true;
  this.start=this.m.time;this.serial++;this.rng=randomStream(311+this.serial*797+a.id*199);
  this.phase='rise';this.damageAt=stepDamage;this.nextArc=.025;
  this.travel=route.length/speed;
  a.heptaCharges--;a.spawnUntil=Math.min(a.spawnUntil,this.start);
  for(const s of this.orbs){
   const p=route.from.points[s.i];s.x=p.x;s.z=p.z;s.y=.018;s.scale=.025;
   copy(s.previous,s);
  }
  this.intensity=.025;return true;
 }
 // Only use the bot's confirmed observation. There is no search for
 // unseen opponents in other rooms.
 tryBot(b){
  if(!this.available(b)||!b.target?.alive||!b.memory?.confirmed)return false;
  const p=b.target.body,rooms=this.plan.rooms;
  const start=rooms.find(r=>r&&inside(r,p.x,p.z,0));
  if(!start)return false;
  let second=null,best=Infinity;
  const x=p.x+p.vx*2,z=p.z+p.vz*2;
  for(const r of rooms)if(r&&r!==start){
   const d=(r.x-x)**2+(r.z-z)**2;
   if(d<best&&this.plan.route(start.index,r.index)){best=d;second=r}
  }
  return !!second&&this.launch([start.index,second.index],b);
 }
 // Steer for a short interval, then ricochet or aim just ahead of a visible enemy.
 steer(s,room,burst=false,bounce=false){
  const rnd=this.rng;
  let angle=rnd()*tau;
  if(burst)angle=s.i?Math.atan2(s.z-room.z,s.x-room.x)+(rnd()-.5)*.48:angle;
  else if(bounce)angle=Math.atan2(room.z-s.z,room.x-s.x)+(rnd()-.5)*1.22;
  else if(rnd()<.67){
   let rank=Infinity;
   for(const a of this.m.actors){
    if(!a.alive||!this.m.enemy(this.owner,a)||this.m.time<a.spawnUntil)continue;
    const p=a.body;
    if(!inside(room,p.x,p.z,0))continue;
    const dx=p.x-s.x,dz=p.z-s.z,d=(dx*dx+dz*dz)*(.6+.8*rnd());
    if(d>rank||d<.9||!openLine(room.walls,s.x,s.z,p.x,p.z,0))continue;
    rank=d;const lead=Math.min(.45,Math.sqrt(d)/17);
    angle=Math.atan2(dz+p.vz*lead,dx+p.vx*lead)+(rnd()-.5)*.42;
   }
  }
  const pace=burst?16:12+4*rnd();
  s.turn=.18+rnd()*.36;
  s.vy=clamp((1.84+.85*rnd()-s.y)/s.turn,-2.3,2.3);
  const v=Math.sqrt(pace*pace-s.vy*s.vy);
  s.vx=Math.cos(angle)*v;s.vz=Math.sin(angle)*v;
 }
 burst(room,phase){
  this.phase=phase;this.kick=1;this.nextArc=this.age;
  for(const s of this.orbs){this.steer(s,room,true);s.flash=1}
 }
 attack(room,dt){
  for(const s of this.orbs){
   s.turn-=dt;
   if(s.turn<=0)this.steer(s,room);
   for(let attempt=0;attempt<4;attempt++){
    const x=s.x+s.vx*dt,z=s.z+s.vz*dt;
    if(s.y+dt*s.vy<1.81||s.y+dt*s.vy>2.77)s.vy=-s.vy;
    const y=s.y+dt*s.vy;
    let free=inside(room,x,z,s.pad);
    if(free)for(const c of room.local){
     if(c.top>3||c.top<=y-s.pad||c.bottom>=y+s.pad)continue;
     if(circleContact(c,x,z,s.pad)){free=false;break}
    }
    if(free){s.x=x;s.y=y;s.z=z;break}
    s.flash=.8;
    if(attempt===2){s.vx=-s.vx;s.vz=-s.vz;s.vy=Math.abs(s.vy)}
    else this.steer(s,room,false,true);
   }
  }
 }
 // Lift clear of furniture, then converge. If a partition obstructs the
 // chord, the room centre is a guaranteed line-of-sight waypoint.
 gather(room,goals,phase){
  this.phase=phase;this.kick=.55;
  let longest=0;
  for(const s of this.orbs){
   copy(s.source,s);const p=goals[s.i];
   const direct=openLine(room.walls,s.x,s.z,p.x,p.z,s.pad);
   s.via=direct?0:Math.hypot(s.x-room.x,s.z-room.z);
   s.length=direct?Math.hypot(s.x-p.x,s.z-p.z):s.via+Math.hypot(p.x-room.x,p.z-room.z);
   longest=Math.max(longest,s.length);
  }
  return .09+Math.max(.31,longest/speed);
 }
 converge(room,goals,t,duration){
  const k=clamp((t-.09)/(duration-.09),0,1);
  for(const s of this.orbs){
   const p=goals[s.i],a=s.source;
   s.y=a.y+(flightY-a.y)*ease(clamp(t/.09,0,1));
   if(!s.via){s.x=a.x+(p.x-a.x)*k;s.z=a.z+(p.z-a.z)*k}
   else{
    const d=k*s.length;
    if(d<s.via){s.x=a.x+(room.x-a.x)*d/s.via;s.z=a.z+(room.z-a.z)*d/s.via}
    else{const u=(d-s.via)/(s.length-s.via||1);s.x=room.x+(p.x-room.x)*u;s.z=room.z+(p.z-room.z)*u}
   }
  }
 }
 move(dt){
  const a=this.age,r=this.route;
  if(a<3){
   for(const s of this.orbs){
    const t=a/3,k=ease(t**(1+s.i*.045));
    s.scale=.025+.975*k;s.y=.018+(2-.018)*k;
   }
   this.intensity=this.orbs[0].scale;
   return;
  }
  if(this.phase==='rise'){
   for(const s of this.orbs){s.y=2;s.scale=1}
   this.intensity=1;this.burst(r.from,'first');
  }
  if(a<7){this.attack(r.from,Math.min(dt,a-3));return}
  if(this.phase==='first'){
   this.attack(r.from,Math.max(0,7-(a-dt)));
   this.groupTime=this.gather(r.from,r.launch,'group');
   this.arrive=7+this.groupTime+this.travel;
  }
  if(a<7+this.groupTime){this.converge(r.from,r.launch,a-7,this.groupTime);return}
  if(a<this.arrive){
   this.phase='travel';
   for(const s of this.orbs)sample(r,s.i,(a-7-this.groupTime)*speed,s);
   return;
  }
  if(this.phase==='travel'||this.phase==='group'){
   for(const s of this.orbs)copy(s,r.arrival[s.i]);
   this.burst(r.to,'second');
  }
  const t=a-this.arrive;
  if(t<4){this.attack(r.to,Math.min(dt,t));return}
  if(this.phase==='second'){
   this.attack(r.to,Math.max(0,4-(t-dt)));
   this.fold=Math.min(1.1,this.gather(r.to,r.to.points,'fade'));
  }
  if(t>=7){this.reset();return}
  if(t<4+this.fold){this.converge(r.to,r.to.points,t-4,this.fold);return}
  const u=clamp((t-4-this.fold)/(3-this.fold),0,1);
  for(const s of this.orbs){
   const p=r.to.points[s.i];s.x=p.x;s.z=p.z;
   s.scale=1-ease(u**(1+s.i*.04));s.y=flightY*s.scale;
  }
  this.intensity=this.orbs[0].scale;
 }
 damage(amount){
  const m=this.m,lab=m.config.mode==='lab',q=this.chest;
  for(const a of m.actors){
   if(!a.alive||m.time<a.spawnUntil||(!m.enemy(this.owner,a)&&!(lab&&a===this.owner)))continue;
   const b=a.body;q.x=b.x;q.y=b.y+b.height*.64;q.z=b.z;
   for(const s of this.orbs){
    const r=s.reach*s.scale;
    if((q.x-s.x)**2+(q.y-s.y)**2+(q.z-s.z)**2>r*r)continue;
    if(obstruction(m.world.colliders,s,q)<.999999)continue;
    m.damage(a,amount,this.owner,'hepta',{self:lab,position:s});
    break; // One damage transaction even when all seven fields overlap.
   }
  }
 }
 step(){
  if(!this.active)return;
  const next=Math.round((this.m.time-this.start)*1e8)/1e8,dt=next-this.age;
  if(dt<=0)return;
  this.age=next;this.kick=Math.max(0,this.kick-4.6*dt);
  for(const s of this.orbs){copy(s.previous,s);s.flash=Math.max(0,s.flash-6*dt)}
  this.move(dt);
  if(!this.active)return;
  if(this.age>=this.nextArc){
   const n=Math.floor(this.rng()*7);this.orbs[n].flash=1;
   this.discharge++;this.nextArc=this.age+.09+this.rng()*.22;
   this.kick=Math.max(this.kick,.16+.36*this.rng());
  }
  // Use the fixed match clock, independently of render rate and quality.
  while(this.age+1e-8>=this.damageAt){
   this.damageAt+=stepDamage;this.damage(80*stepDamage);
  }
  const p=this.m.remote.engaged?this.m.remote.body:this.m.player.body;
  let d2=Infinity;
  for(const s of this.orbs){
   const d=(s.x-p.x)**2+(s.z-p.z)**2+(s.y-p.y-1)**2;
   if(d<d2){d2=d;this.nearest=s}
  }
  this.proximity=clamp(1-Math.sqrt(d2)/32,0,1)**2*this.intensity;
 }
 vibration(){return !this.active?0:this.proximity*(.32+.18*Math.sin(26*this.age)**2+1.48*this.kick)}
}
