import {randomStream} from './navigation.js';
import {Perseids} from './galaxy-perseids.js';

// All boundaries are absolute simulation times. No wall clock, render or audio timers.
export const EXPOSURE=120,EARLY=EXPOSURE-30;
const PERIOD=20,WARN=5,OUT=5,RESTORE=.32,SHOWER=60,DURATION=15,EPS=1e-7;
export class Chaos{
 constructor(lines,seed=Math.floor(Math.random()*4294967296)){
  this.random=randomStream(seed);this.seed=seed;
  this.history=lines.map(l=>({id:l.id,last:0,count:0,score:0}));
  this.selected=new Set();this.cycle=0;this.phase='live';this.edge=0;
  this.rain=null;this.rainIndex=0;
 }
 draw(cycle){
  // Exponential race without replacement. Each lane owes its own share of failures.
  const mean=(cycle-1)/2;
  for(const h of this.history){
   const weight=(cycle-h.last)**1.55*1.8**Math.max(-8,Math.min(8,mean-h.count));
   h.score=-Math.log(1-this.random())/weight;
  }
  this.history.sort((a,b)=>a.score-b.score);
  this.selected.clear();
  for(let i=0;i<7;i++){
   const h=this.history[i];h.count++;h.last=cycle;this.selected.add(h.id);
  }
  this.cycle=cycle;this.edge=cycle*PERIOD;
 }
 state(line){return this.selected.has(line)?this.phase:'live';}
 advance(m){
  const t=m.time+EPS,cycle=Math.floor((t+WARN)/PERIOD);
  if(cycle>this.cycle)this.draw(cycle);
  const age=t-this.edge;
  const phase=!cycle?'live':age<0?'warning':age<OUT?'off':age<OUT+RESTORE?'restoring':'live';
  if(this.phase!==phase){
   this.phase=phase;
   if(phase==='warning'||phase==='restoring')m.events.push({type:phase==='warning'?'caos-warn':'caos-online'});
   // Invalidate only routes ending at an affected socket. Riders already aboard keep their slot.
   if(phase!=='live')for(const b of m.bots){
    if(!b.alive||b.dummy||b.ride||!b.orbit)continue;
    const o=b.orbit;
    if(o.port&&this.selected.has(o.port.line)||o.waiting){
     o.port=null;o.waiting=null;b.goal=null;b.path=[];b.routePending=false;
     b.nextDecision=b.nextRoute=b.nextSteer=0;b.input.x=b.input.z=0;
    }
   }
  }
  const index=Math.floor(t/SHOWER),start=index*SHOWER;
  if(index>this.rainIndex&&t<start+DURATION){
   this.rainIndex=index;
   if(this.pool)this.pool.restart(start,DURATION,this.seed+index*2371);
   else this.pool=new Perseids(start,DURATION,this.seed+index*2371);
   this.rain=this.pool;
  }
  if(this.rain&&!this.rain.update(m))this.rain=null;
 }
}
