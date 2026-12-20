import {randomStream} from './navigation.js';
import {BODY} from './physics.js';
import {clipFall,surfacePoint} from './galaxy-meteors.js';

// Intersect the swept point with the finite standing/crouching cylinder. The caller
// has already clipped the flight to the first solid. A tie goes to the solid.
export function contact(ray,body,lower,upper){
 const dx=ray.x-body.x,dz=ray.z-body.z;
 const lo=Math.max(lower,(body.y+body.height-ray.y)/ray.vy);
 const hi=Math.min(upper,(body.y-ray.y)/ray.vy);
 if(lo>hi)return Infinity;
 const a=ray.vx*ray.vx+ray.vz*ray.vz;
 const c=dx*dx+dz*dz-BODY.radius*BODY.radius;
 if(a<1e-12)return c<=0?lo:Infinity;
 const b=dx*ray.vx+dz*ray.vz,disc=b*b-a*c;
 if(disc<0)return Infinity;
 const root=Math.sqrt(disc),t=Math.max(lo,(-b-root)/a);
 return t<=hi&&t<=(-b+root)/a?t:Infinity;
}
const FADE=.55,EPS=1e-7;
export class Perseids{
 constructor(start,duration,seed){
  this.list=[];this.free=[];this.aim={};this.from={};this.near=[];this.next=Array(7);
  this.restart(start,duration,seed);
 }
 restart(start,duration,seed){
  this.recycle();
  this.start=start;this.end=start+duration;this.rng=randomStream(seed);
  this.skyAt=start;this.tickAt=start;this.next.fill(start);
  this.near.length=0;this.last=start;
 }
 recycle(){
  while(this.list.length)this.free.push(this.list.pop());
 }
 launch(m,r,actor=null){
  const rng=this.rng,end=this.aim,from=this.from;
  if(!actor)surfacePoint(r,rng,end);
  else{
   // Additional near-field detail around occupied areas, never a homing or guaranteed hit.
   // Project the ray to the underside, so the first roof still stops it even indoors.
   const b=actor.body,t=rng()*6.283185,d=4.6*Math.sqrt(rng());
   end.x=b.x+Math.cos(t)*d;end.y=b.y+.86;end.z=b.z+Math.sin(t)*d;
  }
  const angle=.66+(rng()-.5)*.62,tilt=.22+rng()*.82,h=24+rng()*19;
  const sx=Math.cos(angle)*tilt,sz=Math.sin(angle)*tilt;
  from.x=end.x+sx*h;from.y=end.y+h;from.z=end.z+sz*h;
  if(actor){
   const below=Math.max(1,end.y-r.y+5);
   end.x-=below*sx;end.y-=below;end.z-=below*sz;
  }
  const p=this.free.pop()||{};
  clipFall(m.world.colliders,from,end,p);
  p.vx=p.x-from.x;p.vy=p.y-from.y;p.vz=p.z-from.z;
  p.x=from.x;p.y=from.y;p.z=from.z;
  p.span=Math.hypot(p.vx,p.vy,p.vz);p.life=p.span/(59+rng()*47);
  if(p.vy>-.1){this.free.push(p);return;}
  p.born=m.time;p.until=1;p.stop=0;p.id=r.id;
  p.tint=rng();p.width=.019+.04*rng()**2;p.length=2.1+6.1*rng();p.power=.72+rng()*.83;
  this.list.push(p);
 }
 update(m){
  const now=m.time,t=now+EPS;
  if(t>=this.end+FADE){this.recycle();return false;}
  if(t>=this.end)return true; // Only the short visual tail remains. No spawns, checks or sound.
  const rng=this.rng;
  if(t>=this.skyAt){
   m.events.push({type:'caos-sky'});this.skyAt=now+.78+rng()*.56;
  }
  for(const r of m.level.islands){
   const i=r.id-1;
   if(t<this.next[i])continue;
   this.launch(m,r);this.next[i]=now+(.7+.6*rng())/(10+r.w*r.d/300);
  }
  for(const a of m.actors){
   if(!a.alive||!a.orbit||a.ride||t<(this.near[a.id]||0))continue;
   this.near[a.id]=now+.24+rng()*.27;
   const r=m.level.islands[a.orbit.island-1];
   if(a.body.y>r.y-2)this.launch(m,r,a);
  }
  let closest=26*26,sound=null;
  for(let i=this.list.length-1;i>=0;i--){
   const p=this.list[i];
   if(p.stop){
    if(now-p.stop>.145){
     this.list[i]=this.list[this.list.length-1];this.list.pop();this.free.push(p);
    }
    continue;
   }
   const lo=Math.max(0,(this.last-p.born)/p.life),hi=Math.min(1,(now-p.born)/p.life);
   if(hi<=lo)continue;
   const lowY=p.y+hi*p.vy,highY=p.y+lo*p.vy;
   let first=1,hit=null;
   for(const a of m.actors){
    const b=a.body;
    if(!a.alive||b.y>highY||b.y+b.height<lowY||(!a.ride&&a.orbit?.island!==p.id))continue;
    const u=contact(p,b,lo,hi);
    if(u<first-1e-7){first=u;hit=a;}
   }
   if(hit||hi>=1){
    p.until=first;p.stop=now;
    const x=p.x+p.vx*first,y=p.y+p.vy*first,z=p.z+p.vz*first;
    if(hit)m.damage(hit,.5,hit,'perseid',{self:true,healthOnly:true,gunToken:null,position:{x,y,z}});
    if(now>=this.tickAt){
     const d=(m.player.body.x-x)**2+(m.player.body.z-z)**2;
     if(d<closest){closest=d;sound={x,y,z};}
    }
   }
  }
  if(sound){m.events.push({type:'caos-dust',position:sound});this.tickAt=now+.22+rng()*.36;}
  this.last=now;
  return true;
 }
}
