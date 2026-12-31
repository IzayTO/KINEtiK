// Simulation only. Positions and timers are in match space (metres, seconds).
import {obstruction} from './navigation.js';
import {damageFor,WEAPONS} from './combat.js';
export const BOLT_CAP=48, EMBED_CAP=32;
const speed=68,gravity=7.6,flame=WEAPONS[7],range=flame.range;
const vec=()=>({x:0,y:0,z:0});
const at=(p,o,d,t)=>{p.x=o.x+d.x*t;p.y=o.y+d.y*t;p.z=o.z+d.z*t;return p;};
export class SpecialCombat{
 constructor(match){
  this.match=match;
  this.bolts=Array.from({length:BOLT_CAP},()=>({p:vec(),prev:vec(),dir:vec(),start:vec(),end:vec()}));
  this.embedded=Array.from({length:EMBED_CAP},()=>({p:vec(),dir:vec()}));
  this.target=vec();this.reset();
 }
 reset(){
  this.index=this.stick=this.flying=0;this.lastEmbed=-1;
  for(const b of this.bolts){b.active=false;b.owner=b.near=null;}
  for(const b of this.embedded)b.until=-1;
 }
 spawn(a){
  a.jet=null;a.scorch=null;a.nextWhoosh=-1;
  a.flameNext?.clear();
 }
 // Resolve the authoritative hit once, before allocating a cosmetic arrow.
 launch(owner,o,d,results=[]){
  const m=this.match,hit=m.lineTarget(owner,o,d,WEAPONS[6].range);
  if(hit.drone)m.drone.hit(damageFor('crossbow','torso',hit.distance));
  if(hit.prop)m.reactive.ignite(hit.prop,owner);
  if(hit.actor){
   const target=hit.actor;
   const info=m.damage(target,damageFor('crossbow',hit.zone,hit.distance,target.health+target.shield),owner,
    'crossbow',{zone:hit.zone,distance:hit.distance,gunToken:owner.arsenal.gunToken});
   if(info)results.push({...info,zone:hit.zone});
  }
  const b=this.bolts[this.index++%BOLT_CAP];
  if(!b.active)this.flying++;
  b.near=owner.human?m.world.query(o.x,o.z,6):null;
  b.active=true;b.owner=owner;b.travel=0;b.age=0;b.duration=Math.max(.008,Math.min(hit.actor ? .16 : .36,hit.distance/speed));
  b.embed=!hit.actor&&!hit.drone&&!hit.prop&&hit.distance<WEAPONS[6].range;
  b.impact=!!hit.actor||!!hit.prop||hit.drone||b.embed;
  Object.assign(b.p,o);Object.assign(b.prev,o);Object.assign(b.start,o);
  Object.assign(b.end,hit.point);Object.assign(b.dir,d);
  // Compensating launch angle: same gravity, exact endpoints. Flatten the
  // curve under a low soffit, so a cosmetic arc never climbs through it.
  b.arc=.5*gravity*b.duration*b.duration;
  const mid={x:(o.x+hit.point.x)/2,y:(o.y+hit.point.y)/2+b.arc*.25,z:(o.z+hit.point.z)/2};
  if(obstruction(m.world.colliders,o,mid)<.99999||obstruction(m.world.colliders,mid,b.end)<.99999)b.arc=0;
 }
 advance(b,dt){
  const m=this.match,p=b.p,u=Math.min(1,(b.age+=dt)/b.duration);
  Object.assign(b.prev,p);
  p.x=b.start.x+(b.end.x-b.start.x)*u;
  p.y=b.start.y+(b.end.y-b.start.y)*u+b.arc*u*(1-u);
  p.z=b.start.z+(b.end.z-b.start.z)*u;
  const x=p.x-b.prev.x,y=p.y-b.prev.y,z=p.z-b.prev.z,s=Math.hypot(x,y,z);
  b.travel+=s;
  if(s>1e-7){b.dir.x=x/s;b.dir.y=y/s;b.dir.z=z/s;}
  if(u<1)return;
  if(b.embed){
   const stuck=this.embedded[this.stick++%EMBED_CAP];
   Object.assign(stuck.p,b.end);Object.assign(stuck.dir,b.dir);this.lastEmbed=stuck.until=m.time+8;
  }
  if(b.impact)m.events.push({type:'bolt-impact',position:{...b.end},actor:-1});
  b.active=false;b.owner=b.near=null;this.flying--;
 }
 // One capsule/cone pass per fuel quantum, independent of screen quality.
 spray(a,o,d,results){
  const m=this.match,t=m.time,gunToken=a.arsenal.gunToken;
  const jet=a.jet??={o:vec(),dir:vec(),end:vec(),until:-1,edges:new Float32Array(8)};
  Object.assign(jet.o,o);Object.assign(jet.dir,d);
  if(t>jet.until)jet.start=t;
  jet.until=t+WEAPONS[7].interval+.05;
  const near=jet.near=m.world.query(o.x,o.z,range+1);
  at(jet.end,o,d,range);
  const limit=obstruction(near,o,jet.end)*range;
  jet.length=limit;
  if(m.drone?.active&&m.enemy(a,m.player)){
   const q=m.drone.body,x=q.x-o.x,y=q.y-o.y,z=q.z-o.z,u=x*d.x+y*d.y+z*d.z;
   if(u>0&&u<=limit&&x*x+y*y+z*z-u*u<(.5+u*.128)**2&&obstruction(near,o,q)>.99999)
    m.drone.hit(flame.dps*flame.interval);
  }
  const prop=m.reactive.hit(o,jet.end,limit,range);if(prop)m.reactive.ignite(prop,a);
  // Independently clip the eight outside generators of the jet against cover.
  const r=Math.hypot(d.x,d.z)||1,rx=-d.z/r,rz=d.x/r;
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,h=Math.cos(angle)*.84,v=Math.sin(angle)*.84;
   const q=this.target;
   q.x=jet.end.x+rx*h-rz*d.y*v;q.y=jet.end.y+r*v;q.z=jet.end.z+rz*h+rx*d.y*v;
   jet.edges[i]=Math.min(limit,range*obstruction(near,o,q));
  }
  at(jet.end,o,d,limit);
  for(const b of m.actors){
   if(!b.alive||!m.enemy(a,b))continue;
   const p=b.body,x=p.x-o.x,z=p.z-o.z;
   if(x*x+z*z>range*range)continue;
   const y=Math.max(p.y+.25,Math.min(p.y+p.height-.14,o.y+d.y*Math.hypot(x,z)/r))-o.y;
   const along=x*d.x+y*d.y+z*d.z,dist2=x*x+y*y+z*z;
   if(along<0||along>limit||dist2>range*range||dist2-along*along>(.29+along*.128)**2)continue;
   const q=this.target;q.x=p.x;q.y=o.y+y;q.z=p.z;
   if(obstruction(near,o,q)<.99999)continue;
   if(t<b.spawnUntil||m.staging||m.nuclear.restricted)continue;
   // Fuel and rendering still advance at 10 Hz. Damage is an immediate
   // full pulse, then at most one per second per shooter and target.
   const next=b.flameNext??=new Map();
   if(t+1e-7>=(next.get(a.id)??0)){
    const info=m.damage(b,damageFor('flamer'),a,'flamer',{distance:along,gunToken});
    if(!info)continue;
    next.set(a.id,t+1);results.push(info);
    if(!b.alive)continue;
   }
   const burn=b.scorch??={};burn.source=a;burn.gunToken=gunToken;
   // Contact refreshes a single residual burn, with no overlapping stacks.
   burn.remaining=flame.burnSeconds;burn.next=t+1;
   b.burnUntil=t+flame.burnSeconds;
  }
 }
 step(dt){
  const m=this.match;
  if(this.flying)for(const b of this.bolts)if(b.active)this.advance(b,dt);
  for(const a of m.actors){
   const burn=a.scorch;if(!burn)continue;
   while(a.alive&&burn.remaining&&m.time+1e-7>=burn.next){
    burn.next+=1;burn.remaining--;
    m.damage(a,flame.burnDps,burn.source,'flamer',{afterburn:true,healthOnly:true,gunToken:burn.gunToken});
   }
   if(!a.alive||!burn.remaining)a.scorch=null;
  }
 }
}
