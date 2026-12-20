// A single fixed-step dispatcher for human and bot passengers. No invisible boundary.
import {distance,obstruction} from './navigation.js';
import {clearance,contains} from './galaxy.js';
import {clamp,BODY} from './physics.js';
import {sheltered} from './galaxy-meteors.js';
import {DeepSpace} from './galaxy-events.js';
import {Chaos,EXPOSURE,EARLY} from './galaxy-chaos.js';
const SPEED=17,SEP=3;
const snap=p=>({x:p.x,y:p.y,z:p.z});
export class OrbitalTraffic{
 constructor(m){
  this.m=m;this.ring=m.level.islands;
  this.stops=m.level.lines.map(l=>({l,riders:[]}));
  this.nodes=this.ring.map(r=>m.nav.nodes.filter(n=>n.island===r.id&&!n.low&&n.edges.length>=4&&
    (Math.abs(n.y-r.y)<.03||['deck','crown'].includes(m.world.support(n.x,n.y,n.z,.03,.08)?.c.id))&&clearance(r,n)>2.65&&r.ports.every(q=>distance(n,q)>4.45)&&m.world.clear(n.x,n.y+.002,n.z,1.82,.52)));
  this.shelters=this.nodes.map(list=>list.filter(n=>sheltered(m,n,1.82)));
  this.routes=this.ring.map(from=>this.ring.map(to=>{
   if(from===to)return [];
   const q=[from],seen=new Set([from.id]),first=new Map();
   for(const v of q)for(const p of v.ports)if(!seen.has(p.to)){
    seen.add(p.to);first.set(p.to,first.get(v.id)??p.to);q.push(this.ring[p.to-1]);
   }
   return from.ports.filter(p=>p.to===first.get(to.id));
  }));
 }
 reset(start=false){
  this.chaos=start&&this.m.config.environment==='caos'?new Chaos(this.m.level.lines):null;
  this.sky=start?new DeepSpace(!!this.chaos):null;
  for(const stop of this.stops)stop.riders.length=0;
  for(const a of this.m.actors){a.ride=null;a.magnetic=0;a.placed=false;a.orbit=null;}
 }
 spawn(a){
  const m=this.m,mode=m.config.mode;
  if(mode==='lab')return m.level.spawn;
  const others=m.actors.filter(b=>b!==a&&b.alive&&b.placed);
  const base=m.level.bases[a.team],home={x:base[0],z:base[1]};
  let score=-Infinity,best;
  for(const r of this.ring){
   const list=this.nodes[r.id-1],occupied=others.filter(b=>b.orbit?.island===r.id);
   const risk=this.danger(r.id),team=mode==='ctf'||mode==='domination';
   const near=m.objectives.zones.some(z=>z.owner===a.team&&distance(z,r)<r.bound);
   const cost=occupied.length*5+occupied.filter(b=>b.shotUntil>m.time-.9).length*7+
    (risk?240:0)+(team?distance(home,r)*(mode==='ctf'?.14:.035):0)-(mode==='domination'&&near?6:0);
   const start=Math.floor(m.rng()*list.length);
   for(let i=0;i<Math.min(list.length,12);i++){
    const n=list[(start+Math.floor(i*list.length/12))%list.length];
    if(m.crates.some(c=>distance(n,c)<1.6)||
       m.level.reactiveSites.some(p=>p.island===r.id&&Math.abs(p.y-n.y)<2&&distance(n,p)<1.85))continue;
    let s=m.rng()*6-cost;
    for(const b of others){
     const d=distance(n,b.body);if(d<2){s-=400;break;}
     if(!m.enemy(a,b)||d>58)continue;
     s-=Math.max(0,24-d)*1.9;
     if(obstruction(m.world.colliders,{x:n.x,y:n.y+1.35,z:n.z},{x:b.body.x,y:b.body.y+1.45,z:b.body.z})>.999)s-=18;
    }
    if(s>score){score=s;best=n;}
   }
  }
  return best||m.level.spawn;
 }
 arrive(a){
  this.detach(a);
  const p=a.body,r=this.m.level.islandAt(p.x,p.z);
  const previous=a.orbit;
  a.placed=true;a.voidDeath=false;
  a.orbit={island:r?.id||1,ground:p.y,seconds:0,next:EXPOSURE,lock:0,paid:false,goal:0,
   decide:this.m.time+2+a.id*.32,port:null,force:null};
  if(previous&&previous.island===a.orbit.island){
   for(const k of ['seconds','next','warned','paid'])a.orbit[k]=previous[k];
  }
  a.yaw=a.bodyYaw=a.gunYaw=Math.atan2(p.x,p.z);
 }
 detach(a){
  if(a.ride){
   const slots=this.stops[a.ride.line].riders,i=slots.indexOf(a);
   if(i>=0)slots.splice(i,1);
  }
  a.ride=null;a.magnetic=0;
 }
 recovery(p){
  // A flag or confirmation token dropped over a gap belongs to the nearest safe landing.
  let q=this.m.nav.nearest(p);
  const r=this.ring[q.island-1];
  if(!contains(r,p.x,p.z)||r.ports.some(v=>distance(v,q)<1.9)||clearance(r,q)<1.45){
   const nodes=this.nodes[r.id-1];
   q=nodes.reduce((a,b)=>distance(b,p)<distance(a,p)?b:a);
  }
  return q;
 }
 danger(id){return !!this.m.support?.shower?.ids.includes(id);}
 state(port){return this.chaos?.state(port.line)||'live';}
 open(port){
  if(this.state(port)==='off')return false;
  const {riders,l}=this.stops[port.line];
  return riders.every(b=>b.ride.dir===port.sign&&
   (port.sign===1?b.ride.s:l.length-b.ride.s)*l.len/l.length>=SEP-1e-7);
 }
 mount(a,port){
  const o=a.orbit,p=a.body;
  if(!o||!a.alive||a.ride||o.island!==port.island||this.m.time<o.lock||
     !p.grounded||Math.abs(p.y-port.y)>.42||distance(p,port)>1.04||!this.open(port))return false;
  const stop=this.stops[port.line];
  a.ride={line:port.line,src:port.island,dir:port.sign,s:port.sign>0?0:stop.l.length,age:0,land:0};
  a.magnetic=o.paid?0:75;o.paid=true;stop.riders.push(a);
  p.jumpBuffer=p.coyote=p.slideTime=p.vx=p.vy=p.vz=0;p.sliding=p.airSlide=p.grounded=p.landEvent=p.jumpEvent=false;
  p.ground=null;p.height=BODY.stand;p.state='ENLACE MAGNÉTICO';
  p.x=port.x;p.y=port.y;p.z=port.z;
  if(!a.human){a.path=[];a.goal=null;a.routePending=false;a.input.x=a.input.z=0;a.positionPlanUntil=0;}
  this.m.events.push({type:'mag-on',actor:a.id,position:snap(port)});return true;
 }
 ride(a,dt){
  const v=a.ride,p=a.body,o=a.orbit,stop=this.stops[v.line],l=stop.l;
  Object.assign(p.previous,snap(p));v.age+=dt;
  if(a.human&&!v.land&&v.age>.26&&stop.riders.length===1){
   const looking=-(Math.sin(a.yaw)*l.dx+Math.cos(a.yaw)*l.dz)*Math.cos(a.pitch);
   if(looking*v.dir<-.78)v.dir*=-1;
  }
  const dest=v.dir>0?l.b:l.a;
  v.s+=dt*SPEED*v.dir;
  const t=clamp(v.s/l.length,0,1);
  p.x=l.a.x+(l.b.x-l.a.x)*t;p.z=l.a.z+(l.b.z-l.a.z)*t;
  p.y=l.a.y+(l.b.y-l.a.y)*t+.62*Math.sin(Math.PI*t);
  if(v.s>=l.length||v.s<=0){
   v.land=Math.abs(v.s-clamp(v.s,0,l.length))+.000001;
   const k=Math.min(1,v.land/3);
   p.x=dest.x+(dest.land.x-dest.x)*k;p.z=dest.z+(dest.land.z-dest.z)*k;p.y=dest.y+1.26*k*(1-k);
   if(k===1){
    this.detach(a);
    if(dest.island!==v.src){
     o.seconds=0;o.next=EXPOSURE;o.paid=false;o.warned=false;o.island=dest.island;o.decide=this.m.time+4+a.id%5;
    }
    o.port=null;o.force=null;o.waiting=null;o.arrivedAt=this.m.time;o.lock=this.m.time+.74;o.ground=p.y;
    p.grounded=true;p.ground=this.m.world.support(p.x,p.y,p.z,.1,.2)?.c;p.groundTime=.1;p.coyote=.1;
    p.vx=p.vy=p.vz=0;p.state='QUIETO';p.previous.x=p.x;p.previous.y=p.y;p.previous.z=p.z;
    if(!a.human){a.nextSteer=a.nextDecision=a.nextTactic=a.nextRoute=0;a.stuck=0;a.lastProgress=snap(p);a.input.x=a.input.z=0;}
    this.m.events.push({type:'mag-off',actor:a.id,position:snap(p)});return;
   }
  }
  p.vx=(p.x-p.previous.x)/dt;p.vy=(p.y-p.previous.y)/dt;p.vz=(p.z-p.previous.z)/dt;
 }
 // Advance existing reservations together before checking either end for requests.
 step(dt){
  const m=this.m;
  this.sky?.advance(m.time);
  this.chaos?.advance(m);
  for(const a of m.actors)if(a.alive&&a.ride)this.ride(a,dt);
  for(const a of m.actors){
   if(!a.alive||a.ride||!a.orbit)continue;
   const p=a.body,o=a.orbit,r=this.ring[o.island-1];
   if(p.grounded){
    o.ground=p.y;
    if(!a.dummy&&!m.nuclear.restricted&&m.time>=o.lock&&!(a.human?m.remote.engaged:m.botRemote.active&&m.botRemote.owner===a)){
     for(const q of r.ports)if(distance(q,p)<=1.04&&Math.abs(p.y-q.y)<.42){
      if(this.state(q)!=='off'&&this.mount(a,q))break;
      if(!this.open(q)){
       const l=m.level.lines[q.line],out=(p.vx*l.dx+p.vz*l.dz)*q.sign;
       if(out>0){p.vx-=l.dx*q.sign*out;p.vz-=l.dz*q.sign*out;}
      }
     }
    }
   }else if(o.ground-p.y>=20&&!m.nuclear.restricted){
    const source=o.push&&m.time-o.push.at<3?o.push.owner:a;
    m.damage(a,10000,source,'void',{self:true,healthOnly:true,gunToken:null});continue;
   }
   if(a.ride||a.dummy||m.nuclear.restricted||!a.alive||o.arrivedAt===m.time)continue;
   o.seconds+=dt;
   if(o.seconds>=EARLY-1e-7&&!o.warned){o.warned=true;if(a.human)m.events.push({type:'radiation-alert',actor:0});}
   if(o.seconds+1e-7>=o.next){
    if(a.human&&o.next===EXPOSURE)m.events.push({type:'radiation-alert',actor:0});
    o.next++;m.damage(a,5,a,'radiation',{self:true,healthOnly:true,gunToken:null});
   }
  }
 }
 // Local walking plans terminate at a socket; a crossing starts a fresh plan on landing.
 transfer(b,id){
  const o=b.orbit;let ports=this.routes[o.island-1][id-1];if(!ports?.length)return null;
  if(this.chaos){
   const r=this.ring[o.island-1];
   let usable=ports.filter(q=>this.state(q)!=='off');
   // A short outage costs less than a lap. For urgent evacuations take either safe exit.
   if(!usable.length&&(o.force||this.danger(o.island))){
    usable=r.ports.filter(q=>this.state(q)!=='off');
   }
   if(!usable.length){
    o.port=null;
    if(!o.waiting){
     const socket=ports[b.id%ports.length],nodes=this.nodes[o.island-1];
     let best=Infinity;
     for(const n of nodes){
      const d=distance(n,socket.land)+Math.abs(n.y-socket.y)*3+
       (this.m.bots.some(a=>a!==b&&a.orbit?.waiting===n)?6:0);
      if(d<best){o.waiting=n;best=d;}
     }
    }
    b.state='ESPERA';return o.waiting||ports[0].land;
   }
   o.waiting=null;
   const live=usable.filter(q=>this.state(q)!=='warning');
   ports=live.length?live:usable;
   if(ports.length===1){o.port=ports[0];return o.port;}
  }
  if(!ports.includes(o.port)||!this.open(o.port)&&ports.some(x=>this.open(x))){
   const cost=q=>distance(b.body,q)+(this.open(q)?0:12)+this.stops[q.line].riders.length*3+
    (this.m.bots.filter(a=>a!==b&&a.alive&&a.orbit?.port===q).length*2);
   o.port=ports.reduce((a,q)=>cost(a)<=cost(q)?a:q);
  }
  return o.port;
 }
 target(b,g){
  const o=b.orbit,id=g.island||this.m.level.islandAt(g.x,g.z)?.id;
  if(g.line!=null&&g.to&&g.island===o.island){
   if(this.state(g)==='off')return this.transfer(b,g.to);
   o.port=g;return g;
  }
  if(g!==o.waiting)o.waiting=null;
  if(id&&id!==o.island)return this.transfer(b,id)||g;
  o.port=null;return g;
 }
 strategy(b){
  const m=this.m,o=b.orbit,id=o.island;
  if(b.ride)return true;
  if(this.danger(id)&&o.seconds<EXPOSURE-17){
   if(sheltered(m,b.body,b.body.height)){b.goal=null;b.path=[];b.input.x=b.input.z=0;b.state='A CUBIERTO';return true;}
   if(!o.hide||o.hide.island!==id||distance(o.hide,b.body)<.95){
    let cost=Infinity;
    for(const n of this.shelters[id-1]){
     const d=distance(n,b.body)+Math.abs(n.y-b.body.y)*4+(n===o.hide?6:0);
     if(d<cost){cost=d;o.hide=n;}
    }
   }
   if(o.hide){m.setGoal(b,o.hide);b.state='REFUGIO';return true;}
  }else o.hide=null;
  if(o.force===id)o.force=null;
  if(o.seconds>=EXPOSURE-22&&!o.force){
   const e=this.ring[id-1].ports;
   o.force=(e.find(p=>!this.danger(p.to)&&this.open(p)&&this.state(p)!=='warning')||
    e.find(p=>this.state(p)!=='off'&&!this.danger(p.to))||e.find(p=>this.open(p))||e[0]).to;
  }
  if(o.force){b.state='EVACUAR';m.setGoal(b,this.transfer(b,o.force));return true;}
  if(b.carrying||m.objectives.active&&m.config.mode!=='confirmed'||b.target&&b.lastSeen>=m.time-.6&&distance(b.body,b.target.body)<24){
   o.goal=0;return false;
  }
  if(o.goal===id||this.danger(o.goal))o.goal=0;
  if(m.time>=o.decide&&(!b.target||o.seconds>33)){
   o.decide=m.time+6+b.rng()*6;
   let best=-Infinity,choice=0;
   for(const r of this.ring){
    if(this.danger(r.id))continue;
    let rivals=0,allies=0,heat=0;
    for(const a of m.actors)if(a!==b&&a.alive&&a.orbit?.island===r.id){
     if(m.enemy(b,a))rivals++;else allies++;
     if(a.shotUntil>m.time-.8)heat++;
    }
    const score=5*Math.min(2,rivals)+Math.min(3,heat)-Math.max(0,rivals-3)*1.55-allies*1.35+
     (r.id===id?2-Math.min(9,o.seconds*.22):this.routes[id-1][r.id-1].some(q=>q.to===r.id)?1.3:-.9)+b.rng()*4.6;
    if(score>best){best=score;choice=r.id;}
   }
   o.goal=choice===id?0:choice;
  }
  if(o.goal){
   const q=this.transfer(b,o.goal);
   if(q){b.state='ENLACE';m.setGoal(b,q);return true;}
  }
  return false;
 }
 guard(b){
  const p=b.body,o=b.orbit,r=this.ring[o.island-1],cmd=b.input;
  if(!p.grounded||b.ride)return;
  const q=o.port;
  if(this.chaos?.phase==='off'){
   for(const v of r.ports)if(this.state(v)==='off'&&distance(v,p)<1.68&&Math.abs(p.y-v.y)<.7){
    const d=distance(v.land,p)||1;
    p.vx=p.vz=0;p.sliding=false;cmd.x=(v.land.x-p.x)/d;cmd.z=(v.land.z-p.z)/d;
    cmd.yaw=0;cmd.sprint=cmd.jump=cmd.slide=false;return;
   }
  }
  if(q&&distance(q,p)<2.8&&Math.abs(p.y-q.y)<.55&&this.m.nav.walkable(p,q)>=0){
   const d=distance(q,p)||1;
   cmd.x=(q.x-p.x)/d;cmd.z=(q.z-p.z)/d;cmd.yaw=0;cmd.slide=cmd.jump=cmd.sprint=false;
   if(d<1.35&&!this.open(q)){p.vx=p.vz=cmd.x=cmd.z=0;}
  }
  if(!contains(r,p.x+p.vx*.115,p.z+p.vz*.115)){
   p.vx=p.vz=0;p.sliding=false;cmd.jump=cmd.slide=false;
   const d=distance(r,p);cmd.x=(r.x-p.x)/d;cmd.z=(r.z-p.z)/d;b.routePending=true;
  }
  if((cmd.jump||cmd.slide)&&!contains(r,p.x+p.vx*.8,p.z+p.vz*.8))cmd.slide=cmd.jump=false;
 }
}
