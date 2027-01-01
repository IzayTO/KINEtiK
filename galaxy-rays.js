import {contains} from './galaxy.js';
import {sheltered} from './galaxy-meteors.js';
import {clamp} from './physics.js';

const warning=5,impactEnd=warning+5;
export const fronts=[.20,.37,.54,.71];
// No shared ping or target event. A spectator may only ask for the publicly
// visible island. The simulation retains the private order until it expires.
export class CosmicRays{
 #island=null;
 #owner=null;
 constructor(match){this.m=match;this.reset()}
 reset(){
  this.#owner=this.#island=null;this.start=0;
  this.kickAt=-Infinity;this.strength=0;
 }
 get active(){return this.#island!==null}
 get age(){return this.active?Math.round((this.m.time-this.start)*1e8)/1e8:-1}
 get alarm(){return this.active&&this.age<warning}
 get impact(){return this.age>=warning&&this.age<impactEnd}
 get impactTime(){return Math.round((this.age-warning)*1e8)/1e8}
 get alarmSeconds(){return this.alarm?Math.ceil(warning-this.age):0}
 get alarmPhase(){return this.age/(warning/4)%1}
 get energy(){
  if(!this.impact)return 0;
  const p=this.m.player.body,r=this.#island;
  return contains(r,p.x,p.z)?1:clamp(36/(26+Math.hypot(p.x-r.x,p.z-r.z)),.17,.55);
 }
 // The renderer and the audio mixer follow the same four arrivals.
 get frontIndex(){
  const t=this.impactTime;
  for(let i=fronts.length-1;i>=0;i--)if(t>=fronts[i])return t-fronts[i]<.2?i:-1;
  return -1;
 }
 get surge(){
  const i=this.frontIndex;
  return i<0?0:(1-(this.impactTime-fronts[i])*5)**2;
 }
 visibleTarget(observer){
  if(!this.active||this.age>=14||this.age<(observer===this.#owner?warning-2:warning))return null;
  return this.#island;
 }
 available(a=this.m.player){
  const m=this.m;
  return !!(a?.alive&&a.rayCharges>0&&!this.active&&m.running&&!m.ended&&!m.staging&&
   !m.nuclear.active&&!m.gunGame&&!a.ride&&!a.absorption);
 }
 launch(points,a=this.m.player){
  if(!this.available(a)||!Array.isArray(points)||points.length!==1)return false;
  const id=points[0]?.island;
  if(!Number.isInteger(id)||id<1||id>7)return false;
  const m=this.m;
  this.#island=m.level.islands[id-1];this.#owner=a;
  this.start=m.time;
  a.rayCharges--;a.spawnUntil=Math.min(a.spawnUntil,m.time);
  m.nuclear.recordUse('rays',a);
  return true;
 }
 step(){
  if(!this.active)return;
  const m=this.m,age=this.age;
  if(m.ended||age>=14){this.reset();return}
  if(!this.impact)return;
  const r=this.#island,owner=this.#owner,lab=m.config.mode==='lab';
  // Test every fixed step, including entry and the exact leading edge at 5 s.
  // Preserve the existing combat transaction, kill credit and protection rules.
  for(const a of m.actors){
   const p=a.body;
   if(!a.alive||(!m.enemy(owner,a)&&!(lab&&owner===a))||m.time<a.spawnUntil||
      !contains(r,p.x,p.z)||p.y<r.y-3||sheltered(m,p,p.height))continue;
   const lethal=Math.max(1000,Math.ceil(a.health+a.shield+(a.magnetic||0)));
   m.damage(a,lethal,owner,'rays',{self:lab,position:{x:p.x,y:r.y+46,z:p.z}});
  }
 }
 meteor(p){
  const m=this.m,b=m.player.body,d=Math.hypot(p.x-b.x,p.y-b.y-1,p.z-b.z);
  if(d>=30)return;
  const power=(1-d/30)**1.35;
  if(m.time-this.kickAt<.13&&power<=this.strength)return;
  this.kickAt=m.time;this.strength=power;
 }
 // Camera offsets are visual only. The aiming ray never uses them.
 get meteorPulse(){
  return 1.85*this.strength*clamp(1-(this.m.time-this.kickAt)/.40,0,1)**2;
 }
 vibration(){
  const hit=this.meteorPulse;
  if(!this.impact)return hit;
  const t=this.impactTime;
  return Math.min(2.35,hit+this.energy*(.87+.24*Math.sin(t*19)**2+1.13*this.surge)*clamp((5-t)*5,0,1));
 }
}
export const rayIcon='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g fill="none" stroke="#ff795d" stroke-width="3"><ellipse cx="32" cy="14" rx="26" ry="9"/><ellipse cx="32" cy="14" rx="17" ry="4"/><path stroke-width="5" d="m19 21-6 29m32-29 6 29M32 24v33"/><path stroke="#ffeac4" d="m20 21-4 27m28-27 4 27M32 24v33M4 55h56"/></g></svg>');
