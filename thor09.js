// NODO 09. All path lengths, offsets and radii are measured in map metres.
import {clamp} from './physics.js';
import {floorAt} from './ordnance.js';
import {obstruction,randomStream} from './navigation.js';

export const THOR_KILLS=20, BLAST_RADIUS=7, THOR_DAMAGE=250;
export const APPROACH=2, END_FIRE=6, END=8, BRUSH=4.5;
export const MIN_STROKE=4;
const EPS=1e-7;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inside=(b,x,z)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;

// A new stroke requires an explicit erase. Separate taps are never joined.
// Keep the raw length for the budget and a lightly filtered centre line for
// both the displayed ink and the strike sampler (including self crossings).
export class ThorStroke{
 constructor(level){
  const w=level.width,h=level.depth;
  this.limit=.4*Math.hypot(w,h);
  this.bounds=level.bounds||{minX:1-w/2,maxX:w/2-1,minZ:1-h/2,maxZ:h/2-1};
  this.raw=[];this.points=[];this.clear();
 }
 clear(){this.pointer=null;this.raw.length=this.points.length=0;this.length=0}
 get ready(){return this.pointer===null&&this.length>=MIN_STROKE&&this.points.at(-1)?.s>=MIN_STROKE*.85}
 start(id,x,z){
  if(this.raw.length||id==null||!inside(this.bounds,x,z))return false;
  this.pointer=id;this.raw.push({x,z});this.points.push({x,z,s:0});return true;
 }
 move(id,x,z,final=false){
  if(id!==this.pointer||id==null||!Number.isFinite(x+z)||this.length>=this.limit-EPS)return;
  const b=this.bounds,raw=this.raw,path=this.points,i=raw.length,p=raw[i-1];
  x=clamp(x,b.minX,b.maxX);z=clamp(z,b.minZ,b.maxZ);
  const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz);
  if(r<(final?EPS:.20))return;
  const step=Math.min(r,this.limit-this.length);
  this.length+=step;x=p.x+dx*step/r;z=p.z+dz*step/r;
  if(i>=2){
   const prev=raw[i-2],q=path[i-1],a=path[i-2];
   // Round the corner, but protect sparse pointer events and sharp turns.
   const reach=.19*Math.min(1,step,distance(prev,p));
   const k=reach/Math.max(EPS,distance(prev,p)),j=reach/step;
   q.x=p.x+k*(prev.x-p.x)+j*(x-p.x);q.z=p.z+k*(prev.z-p.z)+j*(z-p.z);
   q.s=a.s+distance(a,q);
  }
  raw.push({x,z});const a=path[i-1];path.push({x,z,s:a.s+Math.hypot(x-a.x,z-a.z)});
 }
 finish(id,cancel=false){
  if(id!==this.pointer||id==null)return;
  this.pointer=null;
  if(cancel||!this.ready)this.clear();
 }
}

function round(){
 return {x:0,y:0,z:0,deck:[],eta:0,seed:0,entry:0,peak:0,slopeX:0,slopeZ:0,
  approach:false,crack:false,hit:false,occluded:false};
}
export class Thor09{
 constructor(match){
  this.m=match;this.stroke=new ThorStroke(match.level);
  this.shots=Array.from({length:18},round);this.serial=0;
  this.origin={x:0,y:0,z:0};this.target={x:0,y:0,z:0};
  this.reset();
 }
 reset(){
  for(const shot of this.shots){shot.deck.length=0;shot.hit=shot.approach=shot.crack=false}
  this.active=false;this.start=0;this.count=this.landed=0;
  this.stroke.clear();this.kickAt=-Infinity;this.power=0;
 }
 get age(){return this.active?this.m.time-this.start:-1}
 available(){
  const m=this.m,a=m.player;
  return !!(m.running&&!m.staging&&!m.ended&&!m.gunGame&&!m.nuclear.active&&!m.nuclear.restricted&&
   !m.remote.engaged&&!this.active&&a.alive&&a.thorCharges>0);
 }
 launch(){
  const m=this.m,path=this.stroke.points;
  if(!this.available()||!this.stroke.ready)return false;
  const length=path.at(-1).s;
  if(!(length>0&&length<=this.stroke.limit+EPS))return false;
  const rand=randomStream(7057+this.serial*1699+Math.floor(m.time*120));
  const count=12+Math.round(6*length/this.stroke.limit);
  let cursor=1;
  for(let i=0;i<count;i++){
   const shot=this.shots[i],progress=i/(count-1);
   const s=length*progress;
   while(cursor<path.length-1&&path[cursor].s<s)cursor++;
   const a=path[cursor-1],b=path[cursor],stride=Math.max(EPS,b.s-a.s);
   const ux=(b.x-a.x)/stride,uz=(b.z-a.z)/stride;
   const x=a.x+ux*(s-a.s),z=a.z+uz*(s-a.s);
   // Prefer an unoccupied part of the brush at loops, rather than piling
   // every crossing on the same pixel. Always include the centre as fallback.
   let best=-Infinity;
   for(let k=0;k<12;k++){
    const offset=k===0?0:(rand()*2-1)*BRUSH*.91;
    const along=k===0?0:(rand()-.5)*Math.min(1.6,.68*length/(count-1));
    const X=x-uz*offset+ux*along,Z=z+ux*offset+uz*along;
    if(!inside(this.stroke.bounds,X,Z))continue;
    let nearest=25;
    for(let j=0;j<i;j++){
     const q=this.shots[j];nearest=Math.min(nearest,(q.x-X)**2+(q.z-Z)**2);
    }
    const quality=nearest-.16*offset*offset+rand()*.80;
    if(quality>best){best=quality;shot.x=X;shot.z=Z}
   }
   if(!Number.isFinite(best))return false;
   shot.y=96;
   const surface=floorAt(m.world,shot,120);
   if(!surface)return false;
   shot.deck.length=0;
   if(surface.y>.02)shot.deck.push(surface.c);
   shot.y=surface.y;shot.slopeX=surface.c.slopeX||0;shot.slopeZ=surface.c.slopeZ||0;
   shot.seed=rand()*99;
   shot.eta=APPROACH+(END_FIRE-APPROACH-.07)*progress+(i&&i<count-1?(rand()-.5)*.088:0);
   shot.entry=i===0?0:Math.max(0,shot.eta-1.55-rand()*.48);
   shot.peak=88+rand()*38;
   shot.hit=shot.approach=shot.crack=shot.occluded=false;
  }
  this.serial++;this.start=m.time;this.active=true;this.count=count;this.landed=0;
  this.kickAt=-Infinity;this.power=0;
  m.player.thorCharges--;m.player.spawnUntil=Math.min(m.player.spawnUntil,m.time);
  m.events.push({type:'thor-called',actor:m.player.id});
  return true;
 }
 listener(){
  const m=this.m,p=m.remote.engaged?m.remote.body:m.player.body,q=this.target;
  q.x=p.x;q.y=p.y+(m.drone?.active?0:m.remote.engaged ? .53 : p.height*.82);q.z=p.z;
  return q;
 }
 sound(shot,phase){
  const p=this.listener(),o=this.origin;
  o.x=shot.x;o.z=shot.z;o.y=shot.y+(phase==='fall'?26:.19);
  const block=obstruction(this.m.world.colliders,o,p)<.99999;
  const dist=Math.hypot(o.x-p.x,o.z-p.z,o.y-p.y);
  if(phase==='hit'){
   shot.occluded=block;
   const strength=clamp(1-dist/44,0,1)**1.4*(block ? .6 : 1);
   this.power=Math.min(1.5,.54*this.vibration()+strength);this.kickAt=this.m.time;
  }
  this.m.events.push({type:'thor-sound',phase,shot,block,dist});
 }
 impact(shot){
  const m=this.m,owner=m.player,lab=m.config.mode==='lab';
  shot.hit=true;this.landed++;
  this.sound(shot,'hit');
  const o=this.origin,q=this.target;
  o.y=shot.y+.09;
  for(const a of m.actors){
   if(!a.alive||m.time<a.spawnUntil||(!m.enemy(owner,a)&&!(lab&&owner===a)))continue;
   const p=a.body,dy=clamp(shot.y,p.y,p.y+p.height)-shot.y;
   if((p.x-shot.x)**2+(p.z-shot.z)**2+dy*dy>BLAST_RADIUS**2+EPS)continue;
   q.x=p.x;q.y=p.y+p.height*.64;q.z=p.z;
   if(obstruction(m.world.colliders,o,q)<.99999)continue;
   m.damage(a,THOR_DAMAGE,owner,'thor',{self:lab,position:shot});
  }
  m.sounds.push({id:owner.id,team:owner.team,x:shot.x,y:shot.y,z:shot.z,radius:45,kind:'explosion',stamp:m.time,expires:m.time+.7});
  if(m.sounds.length>40)m.sounds.shift();
 }
 vibration(){
  return this.power*clamp(1-(this.m.time-this.kickAt)/.36,0,1)**2;
 }
 step(){
  if(!this.active)return;
  const m=this.m,t=this.age;
  if(m.ended||m.nuclear.restricted){this.reset();return}
  for(let i=this.landed;i<this.count;i++){
   const s=this.shots[i];
   if(!s.approach&&t+EPS>=s.entry){s.approach=true;this.sound(s,'fall')}
   if(!s.crack&&t+EPS>=s.eta-.088){s.crack=true;this.sound(s,'crack')}
   if(t+EPS>=s.eta)this.impact(s);
  }
  if(t+EPS>=END)this.reset();
 }
}
