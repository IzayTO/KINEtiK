import {distance,obstruction,randomStream} from './navigation.js';
import {circleContact} from './physics.js';
import {contains} from './galaxy.js';
export function sheltered(m,p,h){
 const top=p.y+h-.06;
 return m.world.query(p.x,p.z,.05).some(c=>c.bottom>=top&&circleContact(c,p.x,p.z,.002)?.inside);
}
export function callShower(s,points,actor){
 const m=s.match;
 const ids=[...new Set(points.map(p=>p?.island??(p&&m.level.islandAt(p.x,p.z)?.id)))];
 if(ids.length<1||ids.length>2||ids.some(id=>!Number.isInteger(id)||id<1||id>7))return false;
 const rng=randomStream(1765+(++s.serial)*713+Math.floor(m.time*100)),start=m.time+1.8;
 const list=[];
 for(const id of ids){
  const r=m.level.islands[id-1],rate=3.1+r.w*r.d/183;
  let dt=0;
  while(dt<3-1/120){
   // Aim through real terrain. Clip the entire incoming trajectory to the first roof or wall.
   const tri=r.floors[Math.floor(rng()*r.floors.length)],u=Math.sqrt(rng()),v=rng();
   const aim=k=>tri[0][k]*(1-u)+tri[1][k]*u*(1-v)+tri[2][k]*u*v;
   const end={x:aim('x'),y:aim('y')-.07,z:aim('z')};
   const origin={x:end.x-6-rng()*13,y:end.y+40+rng()*22,z:end.z-9+rng()*15};
   const f=obstruction(r.solids,origin,end),p={};
   for(const k of ['x','y','z'])p[k]=origin[k]+(end[k]-origin[k])*f;
   if(f<1&&contains(r,p.x,p.z)){
    const size=.26+rng()**2*.88;
    list.push({id,x:p.x,y:p.y,z:p.z,origin,at:start+dt,travel:.6+rng()*.85,size,seed:rng()*100});
    dt+=(.57+rng()*.86)/rate;
   }else dt+=.0085;
  }
 }
 list.sort((a,b)=>a.at-b.at);if(!list.length)return false;
 list[0].at=start;
 s.shower={owner:actor,ids,list,next:0,start,end:start+3};
 actor.airCharges--;actor.spawnUntil=Math.min(actor.spawnUntil,m.time);m.nuclear?.recordUse('airstrike',actor);
 m.events.push({type:'meteor-call',actor:actor.id,ids});return true;
}
export function meteorHit(m,owner,p){
 const o={x:p.x,y:p.y+.16,z:p.z},r=m.level.islands[p.id-1];
 for(const a of m.actors){
  const b=a.body;
  if(!a.alive||!m.enemy(owner,a)&&!(m.config.mode==='lab'&&a===owner)||!contains(r,b.x,b.z))continue;
  const q={x:b.x,y:b.y+b.height*.61,z:b.z};
  if(Math.hypot(distance(b,p),q.y-p.y)>4.65||sheltered(m,b,b.height)||obstruction(r.solids,o,q)<.999)continue;
  m.damage(a,150,owner,'meteor',{self:m.config.mode==='lab',position:o});
 }
}
export function updateShower(s){
 const m=s.match,f=s.shower;
 if(!f)return;
 if(m.nuclear?.restricted||m.time+1e-8>=f.end){s.afterglow=m.nuclear?.restricted?null:f;s.shower=null;return;}
 while(f.next<f.list.length&&m.time+1e-8>=f.list[f.next].at){
  const p=f.list[f.next++];meteorHit(m,f.owner,p);
  if(m.time>=(f.soundAt||0)){
   f.soundAt=m.time+.11;m.events.push({type:'meteor-impact',actor:f.owner.id,position:{x:p.x,y:p.y,z:p.z}});
  }
 }
}
