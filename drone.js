// D-09 • remote vehicle. All timers run on the same fixed clock as the pilot.
import {clamp,circleContact,surfaceY} from './physics.js';
import {angleDelta,obstruction} from './navigation.js';

export const DRONE_STREAK=20, DRONE_TIME=30, RELOAD=1.5, BLAST=3.5;
const PORT_ORDER=[2,0,1,3], CONE_SQ=.75; // cos²(30°)
const HULL=.91, HALF=.39, RANGE=136, SPEED=62;
const vec=()=>({x:0,y:0,z:0});
function set(p,x,y,z){p.x=x;p.y=y;p.z=z;return p}
function copy(p,q){return set(p,q.x,q.y,q.z)}
function chest(out,a){const p=a.body;return set(out,p.x,p.y+p.height*.64,p.z)}
function normalize(v){
 const k=1/(Math.hypot(v.x,v.y,v.z)||1);
 return set(v,v.x*k,v.y*k,v.z*k);
}
function missile(i){
 return {i,active:false,position:vec(),previous:vec(),dir:vec(),aim:vec(),target:null};
}
export class StrikeDrone{
 constructor(match){
  this.m=match;this.owner=match.player;this.serial=0;
  this.body={...vec(),previous:vec(),height:HALF*2,speed:0};
  this.command={};this.left=vec();this.right=vec();this.eye=vec();this.forward=vec();this.fix=vec();this.aspect=0;
  this.tmp=vec();this.end=vec();this.aimPoint=vec();
  this.bounds=match.level.bounds||{minX:-48,maxX:48,minZ:-48,maxZ:48};
  this.missiles=Array.from({length:4},(_,i)=>missile(i));
  this.locks=[null,null,null,null];this.scores=new Float64Array(4);
  this.visibleAllies=new Set();
  this.reset();
 }
 reset(){
  this.active=false;this.reason='';this.reloadAt=this.inFlight=0;
  this.local=null;
  this.visibleAllies.clear();this.thermal=false;this.manualUntil=0;this.focusSince=0;
  this.savedPitch=this.savedYaw=this.roll=this.nod=0;this.locks.fill(null);
  for(const p of this.missiles){p.active=false;p.target=null;p.near=null;p.contact=-Infinity}
 }
 get engaged(){return this.active}
 get ready(){return this.active}
 get remaining(){return this.active?Math.max(0,this.born+DRONE_TIME-this.m.time):0}
 get cooldown(){return Math.max(0,this.reloadAt-this.m.time)}
 get available(){
  const m=this.m,a=this.owner;
  return m.running&&!m.staging&&!m.ended&&!m.gunGame&&a.alive&&a.droneCharges>0&&
   !m.remote.engaged&&!this.inFlight&&!a.ride&&!a.absorption&&!a.throwAction&&!a.opening&&!m.nuclear.restricted;
 }
 // Cache a neighbourhood wider than the hull.
 // Rebuild only after the craft has moved a full metre.
 nearby(){
  const p=this.body;
  if(!this.local||Math.abs(p.x-this.cx)>1||Math.abs(p.z-this.cz)>1){
   this.cx=p.x;this.cz=p.z;this.local=this.m.world.query(p.x,p.z,6);
  }
 }
 free(x,y,z){
  const b=this.bounds;
  if(x<b.minX+HULL||x>b.maxX-HULL||z<b.minZ+HULL||z>b.maxZ-HULL||
     y<(this.m.orbit?1.02:HALF+.03)||y>(this.m.orbit?42:34))return false;
  for(const c of this.local){
   if(y+HALF<=c.bottom||(!c.slopeX&&!c.slopeZ&&y-HALF>=c.top))continue;
   const hit=circleContact(c,x,z,HULL);
   if(hit&&y-HALF<surfaceY(c,hit.x,hit.z)+HULL*(Math.abs(c.slopeX)+Math.abs(c.slopeZ)))return false;
  }
  return true;
 }
 deploy(yaw,pitch){
  if(!this.available)return false;
  const a=this.owner,m=this.m,q=this.body,p=a.body;
  const origin=set(this.tmp,p.x,p.y+p.height-.17,p.z);
  copy(q,origin);this.local=null;this.nearby();
  let found=false;
  for(const offset of [0,.78,-.78,1.57,-1.57,Math.PI]){
   const x=p.x-Math.sin(yaw+offset)*1.36,z=p.z-Math.cos(yaw+offset)*1.36;
   for(const height of [2.8,2.08,1.36]){
    set(q,x,p.y+height,z);
    if(this.free(q.x,q.y,q.z)&&obstruction(this.local,origin,q)>.99999){found=true;break}
   }
   if(found)break;
  }
  if(!found)return false;
  this.reset();this.active=true;this.serial++;this.born=m.time;
  this.health=1000;this.shield=500;this.hitAt=-10;this.lastShot=-10;
  this.yaw=this.savedYaw=yaw;this.savedPitch=pitch;this.pitch=clamp(pitch-.11,-1.25,.65);
  this.command.x=this.command.z=this.command.lift=0;this.command.fire=this.command.sprint=false;
  q.vx=q.vy=q.vz=q.speed=0;copy(q.previous,q);
  m.supplies.cancel(a);a.arsenal.reload=null;a.held=null;a.spawnUntil=Math.min(a.spawnUntil,m.time);
  a.yaw=yaw;a.pitch=pitch;p.vx=p.vz=0;p.sliding=false;
  a.droneCharges--;this.nearby();this.camera();this.scan();
  m.events.push({type:'drone-start',actor:a.id});return true;
 }
 stop(reason){
  if(!this.active)return;
  this.active=false;this.reason=reason;this.locks.fill(null);this.thermal=false;this.visibleAllies.clear();
  // Already launched ordnance continues ballistically without a data link.
  for(const p of this.missiles){p.target=null;p.proximity=false}
  this.m.events.push({type:'drone-end',actor:this.owner.id,reason});
 }
 control(input){
  const c=this.command;
  c.x=input.x||0;c.z=input.z||0;c.lift=input.lift||0;c.sprint=!!input.sprint;
  c.fire=!!(input.fireStart||input.fire);
  const pitch=clamp(input.pitch,-1.48,1.35);
  if(Math.abs(input.yaw-this.yaw)+Math.abs(pitch-this.pitch)>.00015)this.manualUntil=this.m.time+.105;
  this.yaw=input.yaw;this.pitch=pitch;
 }
 move(dt){
  const p=this.body,c=this.command,cs=Math.cos(this.yaw),sn=Math.sin(this.yaw);
  const gain=1-Math.exp(-dt*8),speed=c.sprint?22:13.5;
  copy(p.previous,p);
  p.vx+=((c.x*cs+c.z*sn)*speed-p.vx)*gain;
  p.vz+=((c.z*cs-c.x*sn)*speed-p.vz)*gain;
  p.vy+=(c.lift*9-p.vy)*gain;
  this.roll+=(-c.x*.32-this.roll)*gain;
  this.nod+=(c.z*.18-this.nod)*gain;
  this.nearby();
  // Independent axes let the vehicle slide along a wall or a ceiling.
  const n=Math.max(1,Math.ceil(dt*Math.max(Math.abs(p.vx),Math.abs(p.vy),Math.abs(p.vz))/.16));
  for(let i=0;i<n;i++){
   const x=p.x+p.vx*dt/n,y=p.y+p.vy*dt/n,z=p.z+p.vz*dt/n;
   if(p.vy&&this.free(p.x,y,p.z))p.y=y;else p.vy=0;
   if(p.vx&&this.free(x,p.y,p.z))p.x=x;else p.vx=0;
   if(p.vz&&this.free(p.x,p.y,z))p.z=z;else p.vz=0;
  }
  p.speed=Math.hypot(p.vx,p.vy,p.vz);
 }
 camera(){
  const p=this.body,sy=Math.sin(this.yaw),cy=Math.cos(this.yaw),sp=Math.sin(this.pitch),cp=Math.cos(this.pitch);
  // The outer hit volumes stay active for incoming fire in first person.
  set(this.left,p.x-.56*cy,p.y,p.z+.56*sy);
  set(this.right,p.x+.56*cy,p.y,p.z-.56*sy);
  set(this.forward,-sy*cp,sp,-cy*cp);
  copy(this.eye,p);
 }
 clear(a,b){
  const m=this.m;
  return obstruction(m.world.colliders,a,b)>.99999&&!m.reactive.blocksSight(a,b);
 }
 valid(a){return a?.alive&&this.m.enemy(this.owner,a)&&this.m.time>=a.spawnUntil}
 scan(){
  const m=this.m,d=this.forward,e=this.eye,locks=this.locks,scores=this.scores,prev=locks[0];
  const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
  const halfWidth=Math.tan((m.params.droneFov??100)*Math.PI/360);
  this.nextScan=m.time+.075;locks.fill(null);scores.fill(Infinity);this.visibleAllies.clear();
  for(const a of m.actors){
   if(a===this.owner||!a.alive)continue;
   const t=chest(this.tmp,a),x=t.x-e.x,y=t.y-e.y,z=t.z-e.z;
   const front=x*d.x+y*d.y+z*d.z,dist2=x*x+y*y+z*z;
   if(front<.2)continue;
   if(!m.enemy(this.owner,a)){
    if(this.clear(e,t))this.visibleAllies.add(a);
    continue;
   }
   if(m.time<a.spawnUntil||dist2>RANGE*RANGE||front*front<dist2*CONE_SQ)continue;
   // Keep the cone inside the current projection on narrow or very wide displays.
   if(this.aspect){
    const side=cy*x-sy*z,vertical=y*Math.cos(this.pitch)+(sy*x+cy*z)*d.y;
    if(Math.abs(side)>front*halfWidth||Math.abs(vertical)*this.aspect>front*halfWidth)continue;
   }
   const rank=1-front*front/dist2+dist2*.000003-(a===prev ? .011 : 0);
   if(rank>=scores[3]||!this.clear(e,t))continue;
   let i=3;
   while(i>0&&rank<scores[i-1]){scores[i]=scores[i-1];locks[i]=locks[i-1];i--}
   scores[i]=rank;locks[i]=a;
  }
  if(prev!==locks[0])this.focusSince=m.time;
  if(locks[0])chest(this.fix,locks[0]);
 }
 assist(dt){
  const a=this.locks[0],now=this.m.time;
  if(!this.valid(a)||now<this.manualUntil)return;
  // Only use the last visible fix. Ease in after a hand movement or lock change.
  const age=now-Math.max(this.manualUntil,this.focusSince);
  const x=this.fix.x-this.eye.x,y=this.fix.y-this.eye.y,z=this.fix.z-this.eye.z;
  const dy=angleDelta(this.yaw,Math.atan2(-x,-z)),dp=Math.atan2(y,Math.hypot(x,z))-this.pitch;
  const error=Math.hypot(dy,dp);
  if(error<.009||error>.64)return;
  const amount=clamp(age/.21,0,1)*Math.min(1-Math.exp(-1.05*dt),dt*.235/error);
  this.yaw+=amount*dy;this.pitch=clamp(this.pitch+amount*dp,-1.48,1.35);
  this.camera();
 }
 shoot(){
  const m=this.m,q=this.body,d=this.forward,e=this.eye;
  this.scan();
  const sight=set(this.end,e.x+d.x*RANGE,e.y+d.y*RANGE,e.z+d.z*RANGE);
  const dist=Math.max(.85,obstruction(m.world.colliders,e,sight)*RANGE);
  const point=set(this.aimPoint,e.x+d.x*dist,e.y+d.y*dist,e.z+d.z*dist);
  const cs=Math.cos(this.yaw),sn=Math.sin(this.yaw);
  const count=this.locks[3]?4:this.locks[2]?3:this.locks[1]?2:this.locks[0]?1:0;
  for(const s of this.missiles){
   const side=s.i-1.5,p=s.position;
   set(p,q.x+side*cs*.30+d.x*.38,q.y-.15+d.y*.18,q.z-side*sn*.30+d.z*.38);
   copy(s.previous,p);s.active=true;s.born=m.time;
   s.nextFix=s.lastSeen=m.time;s.cellX=Infinity;s.proximity=false;
   s.target=count?this.locks[PORT_ORDER[s.i]%count]:null;
   const t=s.target?chest(s.aim,s.target):point;
   const spread=side*(s.target ? .065 : .022)*Math.min(45,Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z));
   normalize(set(s.dir,t.x-p.x+cs*spread,t.y-p.y,t.z-p.z-sn*spread));
  }
  this.inFlight=this.missiles.length;this.lastShot=m.time;
  m.events.push({type:'drone-shot',actor:this.owner.id});
  m.sounds.push({id:this.owner.id,team:this.owner.team,x:q.x,y:q.y,z:q.z,radius:55,kind:'shot',stamp:m.time,expires:m.time+.7});
  if(m.sounds.length>40)m.sounds.shift();
 }
 guide(s,dt){
  const a=s.target,p=s.position,d=s.dir;
  const now=this.m.time;
  if(!this.valid(a)){
   // A previous missile can remove the target in the same tick. Its siblings
   // fuse at the last fix instead of passing through the fresh explosion.
   s.proximity=!a.alive&&now-s.lastSeen<.08;
   s.target=null;return;
  }
  // Sight updates at 30 Hz. Steering and segment collision stay on the
  // physics clock. No hidden position or velocity enters the predictor.
  if(now+1e-8>=s.nextFix){
   s.nextFix=now+1/30;
   const t=chest(this.tmp,a);
   if((t.x-p.x)**2+(t.y-p.y)**2+(t.z-p.z)**2>RANGE*RANGE){s.target=null;return}
   if(this.clear(p,t)){
    const lead=Math.min(.31,Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z)/SPEED);
    set(s.aim,t.x+a.body.vx*lead,t.y+clamp(a.body.vy*lead,-.6,.6),t.z+a.body.vz*lead);
    s.lastSeen=now;
   }else if(now-s.lastSeen>.16){s.target=null;return}
  }
  const v=normalize(set(this.tmp,s.aim.x-p.x,s.aim.y-p.y,s.aim.z-p.z));
  const dot=d.x*v.x+d.y*v.y+d.z*v.z;
  if(dot<.4){s.target=null;return}
  const turn=Math.min(1,dt*2.4/Math.sqrt(Math.max(1e-9,2-2*dot)));
  normalize(set(d,d.x+(v.x-d.x)*turn,d.y+(v.y-d.y)*turn,d.z+(v.z-d.z)*turn));
 }
 explode(o){
  const m=this.m;
  this.burst(o,true);
  for(const a of m.actors){
   if(!this.valid(a))continue;
   const b=a.body,x=b.x-o.x,z=b.z-o.z,y=clamp(o.y,b.y,b.y+b.height)-o.y;
   if(x*x+y*y+z*z>BLAST*BLAST+1e-8)continue;
   const target=chest(this.tmp,a);
   if(obstruction(m.world.colliders,o,target)<.99999)continue;
   // One lethal hit, even against a full or magnetically augmented shield.
   m.damage(a,Math.max(190,Math.ceil(a.health+a.shield+(a.magnetic||0))),this.owner,'drone',{position:o});
  }
 }
 burst(o,missile=false){
  // A missile has its own contact effect. Only the hull uses a generic blast.
  const m=this.m,area=!missile&&m.ordnance.areas.find(z=>!z.active);
  if(area)Object.assign(area,{active:true,id:++m.ordnance.serial,kind:'grenade',owner:this.owner,
    x:o.x,y:o.y,z:o.z,impact:null,start:m.time,seed:m.time*2.4+this.inFlight});
  m.events.push({type:'rocket-explosion',droneMissile:missile,actor:this.owner.id,position:{x:o.x,y:o.y,z:o.z}});
 }
 advance(s,dt){
  const m=this.m,t=m.time-s.born,p=s.position;
  if(s.target)this.guide(s,dt);
  const step=dt*Math.min(SPEED,34+140*t),d=s.dir;
  const end=set(this.end,p.x+d.x*step,p.y+d.y*step,p.z+d.z*step);
  copy(s.previous,p);
  // Continuous segment against the map, then the nearest exposed body.
  const world=m.world,size=world.cell,cx=Math.floor(p.x/size),cz=Math.floor(p.z/size);
  if(cx!==s.cellX||cz!==s.cellZ){
   s.cellX=cx;s.cellZ=cz;s.near=world.grid.get(cx+','+cz);
  }
  // Only segments crossing a grid boundary need the full sector test.
  const local=cx===Math.floor(end.x/size)&&cz===Math.floor(end.z/size);
  const solids=local?s.near:world.colliders;
  let hit=solids?obstruction(solids,p,end):1,impact=hit<1;
  if(s.proximity){
   const x=s.aim.x-p.x,y=s.aim.y-p.y,z=s.aim.z-p.z;
   const along=clamp(x*d.x+y*d.y+z*d.z,0,hit*step);
   if((x-d.x*along)**2+(y-d.y*along)**2+(z-d.z*along)**2<.52**2){
    hit=along/step;impact=true;
   }
  }
  for(const a of m.actors){
   if(!this.valid(a))continue;
   const b=a.body,dx=b.x-p.x,dz=b.z-p.z;
   if(Math.abs(dx)>step+.5||Math.abs(dz)>step+.5)continue;
   const dy=clamp(p.y,b.y+.13,b.y+b.height-.1)-p.y;
   const along=clamp(dx*d.x+dy*d.y+dz*d.z,0,hit*step);
   const y=p.y+along*d.y;
   if((dx-d.x*along)**2+(dz-d.z*along)**2+(clamp(y,b.y+.1,b.y+b.height-.08)-y)**2<.42**2){
    hit=along/step;impact=true;
   }
  }
  const travel=impact?Math.max(0,hit*step-.035):step;
  set(p,p.x+travel*d.x,p.y+travel*d.y,p.z+travel*d.z);
  if(!impact&&t<2.55&&p.y>-8)return;
  s.active=false;s.target=null;
  if(impact){s.contact=m.time;this.explode(p)}
  if(!--this.inFlight)this.reloadAt=m.time+RELOAD;
 }
 // Bots have to see the aircraft and turn their actual guns. A nearby
 // soldier (including the exposed pilot) retains priority.
 observe(b,diff,nearest){
  const m=this.m,p=b.body,q=this.body;
  if(!this.active||!m.enemy(b,this.owner)||b.held||b.throwAction||b.consuming||b.opening||b.ride||m.time<b.spawnUntil){
   b.airUntil=-1;return false;
  }
  const o=set(this.tmp,p.x,p.y+p.height-.16,p.z);
  const dist=Math.hypot(o.x-q.x,o.y-q.y,o.z-q.z);
  const seen=b.airSerial===this.serial&&b.airUntil>=m.time;
  if(dist>68||nearest<Math.min(18,dist*1.15)||(!seen&&dist>14&&Math.abs(angleDelta(b.yaw,Math.atan2(p.x-q.x,p.z-q.z)))>1.38)||!this.clear(o,q)){
   b.airUntil=-1;return false;
  }
  if(!seen)b.airAt=m.time+diff.reaction*b.traits.reaction;
  b.airUntil=m.time+.42;b.airSerial=this.serial;b.airCheck=m.time+.05;
  if(m.time>=b.airAt){
   const gun=b.arsenal,slot=dist>32&&b.id%3===0?4:1;
   if(gun.selected!==slot&&gun.slots[slot].ammo+gun.slots[slot].reserve>0)gun.select(slot);
   if(!gun.ammo&&!gun.reload)gun.requestReload();
  }
  return true;
 }
 tracking(b){
  return this.active&&b.airSerial===this.serial&&b.airUntil>=this.m.time&&this.m.time>=b.airAt&&
   !b.held&&!b.throwAction&&!b.consuming&&!b.opening&&!b.ride;
 }
 canFireAt(b,origin){
  // Bot decisions already check sight. Refresh that check at most 20 times
  // a second. Actual rounds always intersect the map at firing time.
  if(this.m.time<b.airCheck)return true;
  b.airCheck=this.m.time+.05;
  if(this.clear(origin,this.body))return true;
  b.airUntil=-1;return false;
 }
 hit(amount){
  if(!this.active||!(amount>0))return;
  const absorbed=Math.min(amount,this.shield);
  this.shield-=absorbed;this.health=Math.max(0,this.health-(amount-absorbed));
  this.hitAt=this.m.time;
  if(!this.health){this.burst(this.body);this.stop('DRON DESTRUIDO')}
 }
 blast(owner,point,radius,damage){
  if(!this.active||!this.m.enemy(owner,this.owner))return;
  const q=this.body,d=Math.hypot(q.x-point.x,q.y-point.y,q.z-point.z);
  if(d<radius&&obstruction(this.m.world.colliders,point,q)>.99999)this.hit(damage*(1-d/radius));
 }
 step(dt){
  const m=this.m;
  if(this.active){
   if(!this.owner.alive)this.stop('OPERADOR CAÍDO');
   else if(m.time-this.born+1e-8>=DRONE_TIME)this.stop('VUELO FINALIZADO');
   else if(m.nuclear.restricted)this.stop('ENLACE PERDIDO');
   else{
    this.move(dt);this.camera();
    if(m.time+1e-8>=this.nextScan)this.scan();
    this.assist(dt);
    if(this.command.fire&&!this.inFlight&&this.cooldown<1e-8)this.shoot();
    this.command.fire=false;
   }
  }
  if(this.inFlight)for(const s of this.missiles)if(s.active)this.advance(s,dt);
 }
}
