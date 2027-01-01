// NODO 09. All path lengths, offsets and radii are measured in map metres.
import {clamp} from './physics.js';
import {floorAt} from './ordnance.js';
import {obstruction,randomStream} from './navigation.js';

export const THOR_KILLS=20, BLAST_RADIUS=7, THOR_DAMAGE=250;
// The ten-second window starts on confirmation. The panel folds over
// the first descent (.64 s); cooling embers do not extend the order.
export const END=10, APPROACH=.84, END_FIRE=END-.025, BRUSH=4.5;
export const SHOTS=30;
const SWEEPS=3, ZONES=SHOTS/SWEEPS;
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
 return {x:0,y:0,z:0,eta:0,seed:0,entry:0,peak:0,
  approach:false,crack:false,hit:false,occluded:false};
}

// Distribute by distance along the actual ink, never by touch sample index.
// Each third of the strike revisits the entire path. The first two passes
// approach from opposite ends, with locally shuffled clusters. The last
// pass breaks formation. Order in memory is always chronological.
function plan(order,lanes,shots,rand){
 for(let i=0;i<ZONES;i++)lanes[i]=Math.floor(rand()*3);
 for(let pass=0;pass<SWEEPS;pass++){
  const base=pass*ZONES;
  for(let j=0;j<ZONES;j++){
   const k=pass===1?ZONES-1-j:j;
   const low=pass===2?0:Math.floor(j/4)*4;
   const to=base+low+Math.floor(rand()*(j-low+1));
   order[base+j]=order[to];order[to]=k;
  }
  if(pass&&order[base]===order[base-1]){
   const swap=order[base];order[base]=order[base+1];order[base+1]=swap;
  }
 }
 // Uneven pairs and triplets; normalize the actual intervals so short
 // strokes, frame drops and random timing cannot truncate the salvo.
 let sum=0,run=0;
 shots[0].eta=0;
 for(let i=1;i<SHOTS;i++){
  if(run===0)run=rand()<.57?2:3;
  sum+=--run===0?1.31+.37*rand():.54+.39*rand();
  shots[i].eta=sum;
 }
 for(let i=0;i<SHOTS;i++)shots[i].eta=APPROACH+shots[i].eta/sum*(END_FIRE-APPROACH);
}

// Sample the whole rounded brush. For each length band, visit the middle,
// left and right once, in a different order. At a border, bend the scatter
// back inside the playable area instead of clamping many hits to one line.
function place(shots,i,path,length,bounds,zone,lane,rand){
 const shot=shots[i];
 let best=-Infinity;
 for(let k=0;k<16;k++){
  const s=length*(zone+.04+.92*rand())/ZONES;
  let lo=0,hi=path.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].s<s)lo=mid;else hi=mid}
  const a=path[lo],b=path[hi],stride=Math.max(EPS,b.s-a.s);
  const ux=(b.x-a.x)/stride,uz=(b.z-a.z)/stride;
  const offset=k===0?0:k<12?(lane?lane*(.36+.59*rand()):(rand()-.5)*.64):(rand()-.5)*1.9;
  const tangent=k===0?0:(rand()-.5)*1.65*Math.sqrt(.96-offset*offset);
  const u=s-a.s+BRUSH*tangent,w=BRUSH*offset;
  const x=a.x+ux*u-uz*w,z=a.z+uz*u+ux*w;
  if(!inside(bounds,x,z))continue;
  let nearest=16,previous=1;
  for(let j=0;j<i;j++){
   const q=shots[j],d=(q.x-x)**2+(q.z-z)**2;
   if(j===i-1)previous=Math.min(1,d/26);
   nearest=Math.min(nearest,d);
  }
  const preferred=k>0&&k<12;
  const quality=Math.sqrt(nearest)+.62*previous+(preferred?1.08:0)+rand()*.36;
  if(quality>best){best=quality;shot.x=x;shot.z=z}
 }
 return Number.isFinite(best);
}
export class Thor09{
 constructor(match){
  this.m=match;this.stroke=new ThorStroke(match.level);
  this.shots=Array.from({length:SHOTS},round);
  this.order=new Uint8Array(SHOTS);this.lanes=new Uint8Array(ZONES);this.serial=0;
  this.origin={x:0,y:0,z:0};this.target={x:0,y:0,z:0};
  this.reset();
 }
 reset(){
  for(const shot of this.shots){shot.hit=shot.approach=shot.crack=false}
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
  plan(this.order,this.lanes,this.shots,rand);
  const count=SHOTS;
  for(let i=0;i<count;i++){
   const shot=this.shots[i],zone=this.order[i];
   const lane=(this.lanes[zone]+Math.floor(i/ZONES))%3-1;
   if(!place(this.shots,i,path,length,this.stroke.bounds,zone,lane,rand))return false;
   shot.y=96;
   const surface=floorAt(m.world,shot,120);
   if(!surface)return false;
   shot.y=surface.y;
   shot.seed=rand()*99;
   shot.entry=Math.max(0,shot.eta-1.37-rand()*.47);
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
  if(t+EPS>=END){
   // Keep the last kick decaying and let the independent FX pool finish.
   this.active=false;this.stroke.clear();
  }
 }
}
