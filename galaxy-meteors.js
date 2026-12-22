import {distance,obstruction,randomStream} from './navigation.js';
import {circleContact} from './physics.js';
import {contains} from './galaxy.js';
export function sheltered(m,p,h){
 const top=p.y+h-.06;
 return m.world.query(p.x,p.z,.05).some(c=>c.bottom>=top&&circleContact(c,p.x,p.z,.002)?.inside);
}

// Sample the actual triangular terrain, proportional to its projected area.
// The table is owned by the current map and contains no simulation state.
const areas=new WeakMap();
export function surfacePoint(r,rng,out){
 let table=areas.get(r);
 if(!table){
  let total=0;
  table=r.floors.map(([a,b,c])=>total+=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)));
  areas.set(r,table);
 }
 const target=rng()*table[table.length-1];
 let lo=0,hi=table.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(table[mid]<target)lo=mid+1;else hi=mid;}
 const [a,b,c]=r.floors[lo],u=Math.sqrt(rng()),v=u*rng(),w=u-v;
 out.x=a.x*(1-u)+b.x*w+c.x*v;
 out.y=a.y*(1-u)+b.y*w+c.y*v-.06;
 out.z=a.z*(1-u)+b.z*w+c.z*v;
 return out;
}
// Parametric segment clipped against all map solids, including sloping floors.
export function clipFall(solids,from,to,out){
 const f=obstruction(solids,from,to);
 out.x=from.x+(to.x-from.x)*f;out.y=from.y+(to.y-from.y)*f;out.z=from.z+(to.z-from.z)*f;
 return f;
}
const DURATION=6;
function scheduleIsland(m,r,random,start,list){
 const rate=9+r.w*r.d/100;
 // Short clusters within a continuous six-second impact window. No quota per island.
 const end=start+DURATION,step=1/120,last=end-step;
 let at=start;
 while(at<end){
  const aim=surfacePoint(r,random,{}),az=random()*Math.PI*2;
  const angle=random()<.31?.87+random()*.37:.05+random()*.78;
  const length=48+random()*28,span=length*Math.sin(angle);
  const origin={x:aim.x+Math.cos(az)*span,y:aim.y+length*Math.cos(angle),z:aim.z+Math.sin(az)*span};
  const p={};
  if(clipFall(m.world.colliders,origin,aim,p)>=1||!contains(r,p.x,p.z)){
   // Reject oblique paths intercepted over a different island. Use the same local target.
   origin.x=aim.x;origin.y=aim.y+length;origin.z=aim.z;
   clipFall(m.world.colliders,origin,aim,p);
  }
  const size=.19+random()**2*1.03;
  const flight=Math.hypot(origin.x-p.x,origin.y-p.y,origin.z-p.z);
  const travel=Math.min(1.48,Math.max(.39,flight/(42+random()*37)));
  list.push({...p,id:r.id,origin,at,travel,size,seed:random()*100,trail:6+random()*10});
  if(at>=last)break;
  at=Math.min(last,at+(.48+random()*1.04)/rate);
 }
}
export function callShower(s,points,actor){
 const m=s.match;
 const ids=[...new Set(points.map(p=>p?.island??(p&&m.level.islandAt(p.x,p.z)?.id)))];
 if(ids.length<1||ids.length>2||ids.some(id=>!Number.isInteger(id)||id<1||id>7))return false;
 const rng=randomStream(1765+(++s.serial)*713+Math.floor(m.time*100)),start=m.time+1.8;
 const list=[];
 for(const id of ids)scheduleIsland(m,m.level.islands[id-1],rng,start,list);
 list.sort((a,b)=>a.at-b.at);
 s.shower={owner:actor,ids,list,next:0,start,end:start+DURATION};
 actor.airCharges--;actor.spawnUntil=Math.min(actor.spawnUntil,m.time);m.nuclear?.recordUse('airstrike',actor);
 m.events.push({type:'meteor-call',actor:actor.id,ids});return true;
}
export function meteorHit(m,owner,p){
 const r=m.level.islands[p.id-1],src=p.origin||{x:p.x,y:p.y+48,z:p.z};
 // Offset towards the incident half-space, never through the struck wall.
 const dx=src.x-p.x,dy=src.y-p.y,dz=src.z-p.z,k=.075/Math.max(.075,Math.hypot(dx,dy,dz));
 const o={x:p.x+dx*k,y:p.y+dy*k,z:p.z+dz*k};
 for(const a of m.actors){
  const b=a.body;
  if(!a.alive||!m.enemy(owner,a)&&!(m.config.mode==='lab'&&a===owner)||!contains(r,b.x,b.z))continue;
  const q={x:b.x,y:b.y+b.height*.61,z:b.z};
  if(Math.hypot(distance(b,p),q.y-p.y)>4.65)continue;
  // The impact and the sky along this particular incoming angle must both be visible.
  // Open-sided balconies can admit a shallow shot. Closed ceilings, decks and walls win.
  const sky={x:q.x+dx,y:q.y+dy,z:q.z+dz};
  if(obstruction(r.solids,o,q)<.999999||obstruction(m.world.colliders,q,sky)<1)continue;
  m.damage(a,150,owner,'meteor',{self:m.config.mode==='lab',position:o});
 }
}
export function updateShower(s){
 const m=s.match,f=s.shower;
 if(!f)return;
 if(m.nuclear?.restricted||m.time+1e-7>=f.end){s.afterglow=m.nuclear?.restricted?null:f;s.shower=null;return;}
 while(f.next<f.list.length&&m.time+1e-7>=f.list[f.next].at){
  const p=f.list[f.next++];meteorHit(m,f.owner,p);m.rays?.meteor(p);
  if(m.time>=(f.soundAt||0)){
   f.soundAt=m.time+.135;m.events.push({type:'meteor-impact',actor:f.owner.id,position:{x:p.x,y:p.y,z:p.z}});
  }
 }
}
