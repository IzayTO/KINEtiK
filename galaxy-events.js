import {randomStream} from './navigation.js';

// Both schedules use the simulation clock, independent of AI, rain and rail draws.
const EPS=1e-7,WINDOW=70,FLIGHT=6,STORM=14,RESIDUAL=2;
export class DeepSpace {
 constructor(chaos,seed=Math.floor(Math.random()*4294967296)){
  this.tail=randomStream(seed^0x4e305831);
  this.bands=randomStream(seed^0x49c05317);
  this.heading=this.tail()*Math.PI*2;
  this.flight=null;this.storm=null;
  this.chaos=chaos;
  if(chaos)this.schedule(0);
  this.advance(0);
 }
 schedule(previous){
  // Starts 85–125 s apart, including the first window from the start of play.
  const rng=this.bands,t=previous+85+40*rng();
  this.storm={start:t,end:t+STORM,release:t+STORM+RESIDUAL,azimuth:rng()*Math.PI*2,seed:rng()*40};
 }
 advance(time){
  const t=time+EPS,slot=Math.floor(t/WINDOW);
  if(this.flight?.slot!==slot){
   const rng=this.tail,at=slot*WINDOW+2+rng()*(WINDOW-FLIGHT-4);
   this.heading+=.9+rng()*(Math.PI*2-1.8);
   this.flight={slot,start:at,end:at+FLIGHT,dx:Math.cos(this.heading),dz:Math.sin(this.heading),
    height:81+19*rng(),slope:12+20*rng(),offset:42*rng()-21,spread:12*rng()};
  }
  if(this.storm)while(t>=this.storm.release)this.schedule(this.storm.start);
 }
 boosting(time){
  const s=this.storm,t=time+EPS;
  return !!s&&t>=s.end&&t<s.release;
 }
}
