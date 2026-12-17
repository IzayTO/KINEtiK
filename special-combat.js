// Simulation only. Positions and timers are in match space (metres, seconds).
import {obstruction} from './navigation.js';
import {damageFor,WEAPONS} from './combat.js';
export const BOLT_CAP=48, EMBED_CAP=32;
const speed=68,gravity=7.6,range=WEAPONS[7].range;
const vec=()=>({x:0,y:0,z:0});
const at=(p,o,d,t)=>{p.x=o.x+d.x*t;p.y=o.y+d.y*t;p.z=o.z+d.z*t;return p;};
export class SpecialCombat{
 constructor(match){
  this.match=match;
  this.bolts=Array.from({length:BOLT_CAP},()=>({p:vec(),prev:vec(),dir:vec()}));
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
 }
 launch(owner,o,d){
  const b=this.bolts[this.index++%BOLT_CAP];
  if(!b.active)this.flying++;
  Object.assign(b.p,o);Object.assign(b.prev,o);
  b.active=true;b.near=null;b.owner=owner;b.vx=d.x*speed;b.vy=d.y*speed;b.vz=d.z*speed;
  Object.assign(b.dir,d);b.travel=0;b.cell=-10;
 }
 advance(b,dt){
  const m=this.match,p=b.p;
  const vx=b.vx,vy=b.vy-gravity*dt*.5,vz=b.vz,s=Math.hypot(vx,vy,vz);
  const length=Math.min(s*dt,WEAPONS[6].range-b.travel);
  b.dir.x=vx/s;b.dir.y=vy/s;b.dir.z=vz/s;b.vy-=gravity*dt;
  if(b.travel-b.cell>3){
   b.cell=b.travel;b.near=m.world.query(p.x,p.z,4+length);
  }
  const hit=m.lineTarget(b.owner,p,b.dir,length,b.near);
  Object.assign(b.prev,p);Object.assign(p,hit.point);b.travel+=hit.distance;
  if(hit.actor||hit.distance<length-1e-7||hit.prop){
   if(hit.prop)m.reactive.ignite(hit.prop,b.owner);
   if(hit.actor){
    const target=hit.actor;
    const info=m.damage(target,damageFor('crossbow',hit.zone,b.travel,target.health+target.shield),b.owner,'crossbow',{zone:hit.zone,distance:b.travel});
    if(info&&b.owner.human)m.events.push({type:'bolt-hit',info});
   }else if(!hit.prop){
    const stuck=this.embedded[this.stick++%EMBED_CAP];
    Object.assign(stuck.p,p);Object.assign(stuck.dir,b.dir);this.lastEmbed=stuck.until=m.time+8;
   }
   m.events.push({type:'bolt-impact',position:{...p},actor:-1});
   b.active=false;
  }else if(b.travel>=WEAPONS[6].range-1e-6)b.active=false;
  if(!b.active){b.owner=b.near=null;this.flying--;}
 }
 // One capsule/cone pass per fuel quantum, independent of screen quality.
 spray(a,o,d,results){
  const m=this.match,t=m.time;
  const jet=a.jet??={o:vec(),dir:vec(),end:vec(),until:-1,edges:new Float32Array(8)};
  Object.assign(jet.o,o);Object.assign(jet.dir,d);
  if(t>jet.until)jet.start=t;
  jet.until=t+WEAPONS[7].interval+.05;
  const near=jet.near=m.world.query(o.x,o.z,range+1);
  at(jet.end,o,d,range);
  const limit=obstruction(near,o,jet.end)*range;
  jet.length=limit;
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
   const info=m.damage(b,damageFor('flamer'),a,'flamer',{distance:along});
   if(!info)continue;
   results.push(info);
   if(!b.alive)continue;
   const burn=b.scorch??={};burn.source=a;
   // A new hit refreshes one tail. Never stack tails or charge burn during contact.
   burn.remaining=12;burn.next=t+.5;
   b.burnUntil=t+6;
  }
 }
 step(dt){
  const m=this.match;
  if(this.flying)for(const b of this.bolts)if(b.active)this.advance(b,dt);
  for(const a of m.actors){
   const burn=a.scorch;if(!burn)continue;
   while(a.alive&&burn.remaining&&m.time+1e-7>=burn.next){
    burn.next+=.5;burn.remaining--;
    m.damage(a,7.5,burn.source,'flamer',{afterburn:true});
   }
   if(!a.alive||!burn.remaining)a.scorch=null;
  }
 }
}
