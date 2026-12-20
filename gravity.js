// Fixed-step simulation. A launch reserves one of three slots through the
// complete flight, formation, active field and collapse. No wall-clock callbacks.
import {BODY,clamp} from './physics.js';
import {obstruction} from './navigation.js';
import {floorAt,projectileTrace} from './ordnance.js';
import {WEAPONS,damageFor} from './combat.js';
export const GRAVITY=Object.freeze({limit:3,speed:32,radius:7,core:.86,form:.3,active:5,close:.5,swallow:.48});
const G=GRAVITY, epsilon=1e-8, radius2=G.radius*G.radius;
const vec=()=>({x:0,y:0,z:0});
const set=(q,x,y,z)=>{q.x=x;q.y=y;q.z=z;return q;};
const move=(q,p,d,t)=>set(q,p.x+d.x*t,p.y+d.y*t,p.z+d.z*t);
const release=g=>{g.phase='idle';g.owner=g.near=g.gunToken=null;};

// A well must stand in free, supported space on the impact side of the
// surface. Check both the path from the contact and the player's footprint.
// Only impacts run this search. A shot into open sky does not create a well.
export function placeCore(match,contact,dir,normal){
 const world=match.world,bounds=match.level?.bounds;
 const candidate=(x,z)=>{
  if(bounds&&(x<bounds.minX||z<bounds.minZ||x>bounds.maxX||z>bounds.maxZ))return null;
  const floor=floorAt(world,{x,y:contact.y,z},64);
  if(!floor||!world.clear(x,floor.y+.012,z,BODY.slide,BODY.radius))return null;
  const near=world.query(x,z,2.2);
  // Exclude caps of walls and unreachable exterior roofs.
  if(floor.y>1.2&&match.nav?.nodes.length){
   const n=match.nav.nearest(floor);
   if(!n||!n.edges.length||Math.abs(floor.y-n.y)>1.4||Math.hypot(n.x-x,n.z-z)>3)return null;
  }
  for(const h of [1.4,1.12,.9,.68,.47]){
   const q={x,y:floor.y+h,z};
   if(!world.clear(x,q.y-.4,z,.8,.4))continue;
   if(!world.clear(x,floor.y+.012,z,h+.35,BODY.radius))continue;
   if(obstruction(near,contact,q)<.99999)continue;
   return q;
  }
  return null;
 };
 const nx=normal?.x||0,nz=normal?.z||0;
 let q=candidate(contact.x+nx*.5,contact.z+nz*.5);
 if(q)return q;
 // Oblique shots and inside corners need a short search back toward the shooter.
 const len=Math.hypot(dir.x,dir.z),x=len?dir.x/len:0,z=len?dir.z/len:1;
 for(const back of [.34,.7,1.16,1.65]){
  for(const side of [0,.49,-.49]){
   q=candidate(contact.x+nx*.46-x*back+z*side,contact.z+nz*.46-z*back-x*side);
   if(q)return q;
  }
 }
 // Vertical hits beside a parapet may need to slide toward any open side.
 for(const r of [.62,1.22]){
  for(let i=0;i<8;i++){
   q=candidate(contact.x+Math.cos(i*Math.PI/4)*r,contact.z+Math.sin(i*Math.PI/4)*r);
   if(q)return q;
  }
 }
 return null;
}

export class GravityFields{
 constructor(match){
  this.match=match;this.serial=0;this.count=0;
  this.slots=Array.from({length:G.limit},(_,id)=>({id,phase:'idle',owner:null,
    p:vec(),prev:vec(),dir:vec(),end:vec(),core:vec(),origin:vec()}));
  this.test=vec();
 }
 reset(){
  for(const g of this.slots)release(g);
  this.count=0;
  for(const a of this.match.actors)a.absorption=null;
 }
 available(arsenal){
  return this.count<G.limit&&!this.slots.some(g=>g.owner?.arsenal===arsenal);
 }
 launch(owner,origin,dir){
  if(!this.available(owner.arsenal))return false;
  const g=this.slots.find(g=>g.phase==='idle');
  g.phase='flight';g.owner=owner;g.gunToken=owner.arsenal.gunToken;g.serial=++this.serial;g.travel=0;g.age=0;g.near=null;
  Object.assign(g.p,origin);Object.assign(g.prev,origin);Object.assign(g.dir,dir);
  this.count++;return true;
 }
 free(g){release(g);this.count--;}
 advance(g,dt){
  const m=this.match,d=g.dir,p=g.p,step=Math.min(G.speed*dt,WEAPONS[8].range-g.travel);
  const length=step+.00001;
  move(g.end,p,d,length);
  if(!g.near||g.travel>=g.refresh){
   g.near=m.world.query(p.x,p.z,3.5+length);g.refresh=g.travel+3;
  }
  // Swept contact, including actors moving between physics steps. The
  // normal is only needed on the single step which hits solid geometry.
  const hit=m.lineTarget(g.owner,p,d,length,g.near);
  const contact=!!hit.actor||hit.distance<length;
  Object.assign(g.prev,p);
  if(!contact){
   move(p,g.prev,d,step);g.travel+=step;
   if(g.travel>=WEAPONS[8].range-epsilon)this.free(g);
   return;
  }
  const wall=!hit.actor&&projectileTrace(m.world,p,g.end,.002);
  move(p,g.prev,d,Math.max(0,hit.distance-.018));
  const core=placeCore(m,p,d,wall?.normal);
  if(!core){this.free(g);return;}
  Object.assign(g.origin,p);Object.assign(g.core,core);
  g.phase='form';g.born=m.time;g.age=0;
  g.near=m.world.query(core.x,core.z,G.radius+.4);
  m.events.push({type:'sng-open',actor:-1,position:{...core}});
 }
 pull(a,dt){
  const m=this.match,p=a.body,q=this.test;
  let nearest=null,dist2=radius2,dy=0;
  for(const g of this.slots){
   if(g.phase!=='active')continue;
   const c=g.core,x=c.x-p.x,z=c.z-p.z,r=x*x+z*z;
   if(r>dist2||!m.enemy(g.owner,a))continue;
   // Distance to the character's vertical segment, also while crouched.
   const y=clamp(c.y,p.y+.12,p.y+p.height-.045),h=c.y-y,rr=r+h*h;
   if(rr>dist2||(nearest&&rr===dist2))continue;
   set(q,p.x,y,p.z);
   if(obstruction(g.near,q,c)<.99999)continue;
   // Do not capture a torso through a low parapet just because the head is visible.
   q.y=p.y+p.height*.54;
   if(obstruction(g.near,q,c)<.99999)continue;
   nearest=g;dist2=rr;dy=h;
  }
  if(!nearest)return;
  const c=nearest.core,d=Math.sqrt(dist2);
  if(d<=G.core){
   const result=m.damage(a,damageFor('singularity','core',d,a.health+a.shield+(a.magnetic||0)),nearest.owner,'singularity',{position:c,core:c,gunToken:nearest.gunToken});
   if(result?.killed&&nearest.owner.human)m.events.push({type:'gravity-hit',actor:0});
   return;
  }
  // Only the strongest unobstructed field applies. Impulses modify velocity;
  // Player.step still owns steering, gravity, substeps and solid contact.
  if(a.orbit&&!a.ride)a.orbit.push={owner:nearest.owner,at:m.time};
  const k=1-d/G.radius,force=(18+126*k*k)*dt/d;
  const vx=p.vx+(c.x-p.x)*force,vz=p.vz+(c.z-p.z)*force;
  const cap=Math.max(12,p.speed),scale=Math.min(1,cap/(Math.hypot(vx,vz)||1));
  p.vx=vx*scale;p.vz=vz*scale;
  if(dy>0&&p.vy<6)p.vy=Math.min(6,p.vy+dy*force);
  if(dy<0&&p.vy>-10)p.vy=Math.max(-10,p.vy+dy*force);
 }
 step(dt){
  const m=this.match;
  if(!this.count)return;
  // Swallow is shorter than collapse, so the slot always survives its last victim.
  for(const a of m.actors)if(a.absorption&&m.time-a.absorption.at+epsilon>=G.swallow)a.absorption=null;
  let active=false;
  for(const g of this.slots){
   if(g.phase==='idle')continue;
   if(g.phase==='flight'){this.advance(g,dt);continue;}
   g.age=m.time-g.born;
   const live=g.age-G.form+epsilon;
   if(live<0)continue;
   if(live<G.active){g.phase='active';active=true;}
   else if(live<G.active+G.close)g.phase='collapse';
   else this.free(g);
  }
  if(active)for(const a of m.actors)if(a.alive&&m.time>=a.spawnUntil)this.pull(a,dt);
 }
}
