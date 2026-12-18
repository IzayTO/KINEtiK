// Cabin coordinates in metres. Forward is -Z. Shared by scenery, radar and collision.
import {rectPoly,makeCollider} from './physics.js';
export const DECK=3.72,HEAD=3.5,RUN=6.5,HALF=.97;
export const flights=[{x:1.85,z:-22,dir:-1},{x:0,z:3.25,dir:1},{x:1.85,z:24.5,dir:1}];
export const climates={day:'Vuelo diurno',dawn:'Amanecer',night:'Vuelo nocturno',storm:'Tormenta',blackout:'Tormenta · Apagón'};
export const deckOf=(y,x,z)=>Number(y>=DECK-.32 ||
 (y>=DECK/2 && flights.some(f=>Math.abs(x-f.x)<HALF&&Math.abs(z-f.z)<RUN/2)));
export const cabinDark=mode=>mode==='night'||mode==='blackout';
export const cabinMode=mode=>Object.hasOwn(climates,mode)?mode:'day';
// Only the floor seams and the three continuous stair treads are routable.
// Seat backs, cupboards and the top of the pressure shell are never bot spawns.
function navFloor(c,x,z){
 return (c.id==='keel'||c.id==='mezzanine'||c.id==='stair')&&Math.abs(x)<beam(z)-.38;
}
export function beam(z){
 const t=Math.max(0,(Math.abs(z)-26)/8);
 return 4.25-t*t*(z<0?1.68:1.53);
}
export function createStratos(){
 const solids=[],plan=[],cabin=[],floors=[],zones=[];
 const solid=(id,x,y,z,w,h,d,angle=0)=>solids.push(makeCollider(rectPoly(x,z,w,d,angle),y,y+h,id));
 const floor=(x,z,w,d,y)=>{
  if(d<.001)return;
  solid(y?'mezzanine':'keel',x,y-.22,z,w,.22,d);
  floors.push({x,z,w,d,y});
 };
 floor(0,0,8.5,68,0);
 solid('crown',0,DECK+HEAD,0,8.5,.22,68);
 let last=-34;
 for(const {x,z,dir} of flights){
  const a=z-RUN/2,b=z+RUN/2,low=z-dir*RUN/2;
  floor(0,(last+a)/2,8.5,a-last,DECK);
  for(const s of [-1,1]){
   const edge=x+s*HALF;
   floor((edge+s*4.25)/2,z,4.25-s*edge,RUN,DECK);
   // Solid stringer and guard along the well, down to the lower floor.
   solid('balustrade',edge,0,z,.095,DECK+1.02,RUN);
  }
  solid('landing-guard',x,DECK-.682,low,HALF*2,1.702,.105);
  solids.push(makeCollider(rectPoly(x,z,HALF*2,RUN),-.05,0,'stair',0,dir*DECK/RUN,x,low));
  last=b;
 }
 floor(0,(last+34)/2,8.5,34-last,DECK);
 for(const s of [-1,1]){
  solid('pressure-bulkhead',0,-.2,s*34.09,8.55,DECK*2,.18);
  // Tapered pressure shell. Intersecting strips seal the ends of the two decks.
  for(const [a,b] of [[-34,-32],[-32,-30],[-30,-28],[-28,-26],[-26,26],[26,28],[28,30],[30,32],[32,34]]){
   const slope=s*(beam(b)-beam(a))/(b-a),angle=-Math.atan(slope),length=Math.hypot(b-a,beam(b)-beam(a))+.14;
   const x=s*(beam(a)+beam(b))/2;
   solid('hull',x+s*.035,-.2,(a+b)/2,.28,7.62,length,angle);
   for(const y of [0,DECK]){
    solid('shoulder',x-s*.19,y+2.06,(a+b)/2,.39,1.44,length,angle);
    solid('locker',x-s*.61,y+2.36,(a+b)/2,.89,1.14,length,angle);
    solid('soffit',x-s*1.19,y+2.81,(a+b)/2,.64,.69,length,angle);
   }
  }
 }
 // A furniture entry represents the complete footprint of a bank, not each accessory.
 const put=(kind,y,x,z,w,h,d,opt={})=>{
  const item={kind,x,y,z,w,h,d,...opt};cabin.push(item);
  if(h>0){
   solid(kind,x,y,z,w,h,d,opt.angle||0);
   plan.push(item);
  }
  return item;
 };
 const main=(kind,...args)=>put(kind,0,...args),upper=(kind,...args)=>put(kind,DECK,...args);
 const rows=(z,variant,outerOnly=false)=>{
  for(const s of [-1,1])main('coach',s*3.21,z,1.44,1.39,.91,{count:2,variant});
  if(!outerOnly)main('coach',0,z,2.1,1.39,.91,{count:3,variant});
 };
 const module=(up,s,z,kind='service',d=1.65,h=2.13,x=3.72)=>put(kind,up,s*x,z,.83,h,d,{side:s});
 const plant=(up,x,z)=>put('plant',up,x,z,.48,.59,.48);
 // Lower deck, with the entire central gallery kept clear for the final lineup.
 main('door',-2.78,-31.65,.28,2.25,1.45,{side:-1,angle:-.27});
 main('flightdeck',0,-33.82,4.96,3.34,.3);
 module(0,1,-31.15,'info',1.86,2.16,2.72);
 main('cases',-3.27,-28.66,1.22,.9,1.16);
 module(0,1,-28.52,'locker',1.45,2.16,3.52);
 for(const z of [-24.7,-23,-21.3])main('coach',-3.21,z,1.44,1.39,.91,{variant:0,count:2});
 for(const z of [-17,-15.27,-13.54])rows(z,0);
 for(const s of [-1,1])main('screen',s*3.16,-12.51,1.92,2.27,.17,{side:s});
 main('tv',-3.96,-6.75,.38,2.32,4.52,{side:-1});
 main('sofa',3.39,-6.87,1.27,1.05,5.36,{side:1});
 module(0,-1,-10.56,'beverages',2.35);
 module(0,-1,-2.86,'fridge',1.66,1.28);
 plant(0,3.46,-10.5); plant(0,3.48,-3.17);
 for(const s of [-1,1]){
  module(0,s,.96,s===1?'locker':'service',1.8);
  module(0,s,5.14,s===1?'beverages':'trolley',1.74,s===1?1.94:1.06);
 }
 for(const z of [8.2,9.81,11.42,13.03,15.92,17.53,19.14])rows(z,z>14?2:1);
 for(const s of [-1,1])main('screen',s*3.33,14.45,1.40,1.70,.16,{side:s});
 for(const z of [21.93,23.63,25.33])main('coach',-3.21,z,1.44,1.39,.91,{count:2,variant:2});
 module(0,-1,27.45,'trolley',1.1,1.08,3.59);
 module(0,1,29.3,'locker',1.7,2.18,3.32);
 module(0,-1,30.2,'beverages',1.83,2.12,2.96);
 main('galley',0,33.46,4.98,2.25,.97);
 // Walnut horseshoe and back bar.
 upper('shelves',0,-33.5,4.8,2.28,.85);
 upper('bar',0,-31.32,0,0,0);
 const arc=t=>[2.18*Math.sin(t),-31.32+1.64*Math.cos(t)];
 for(let i=0;i<12;i++){
  const [x,z]=arc(-1.54+i*3.08/12),[u,v]=arc(-1.54+(i+1)*3.08/12);
  upper('counter',(x+u)/2,(z+v)/2,Math.hypot(u-x,v-z)+.05,1.15,.67,{angle:Math.atan2(v-z,u-x)});
 }
 for(const t of [-1.07,-.54,0,.54,1.07])upper('stool',2.71*Math.sin(t),-31.32+2.57*Math.cos(t),.5,.78,.5);
 for(const [x,z] of [[-2.59,-26.7],[-2.99,-23.05],[-2.98,-19.75]]){
  upper('cafe',x,z,.77,.73,.77);
  for(const s of [-1,1])upper('club',x+.08,z+s*.93,.92,.99,.84,{facing:s});
 }
 plant(DECK,3.25,-27.45);plant(DECK,-3.62,-24.83);
 module(DECK,1,-22.2,'info',1.37,1.95,3.81);
 const business=(z,variant,i)=>{
  for(const s of [-1,1])upper('suite',s*3.19,z+.13*s,1.5,1.54,1.61,{side:s,variant});
  upper('suite',0,z,1.61,1.54,1.61,{side:i%2?1:-1,variant,center:true});
 };
 [-17,-14.64,-11.5,-9.14].forEach((z,i)=>business(z,0,i));
 for(const s of [-1,1]){
  const x=3.08*s;
  upper('washroom',x,-5.43,2.08,0,2.82,{side:s});
  for(const sign of [-1,1])upper('wc-wall',x,-5.43+sign*1.39,2.08,2.98,.11);
  upper('wc-jamb',s*2.09,-6.25,.12,2.96,1.13,{side:s});
  upper('wc-jamb',s*2.09,-4.36,.12,2.96,.61,{side:s});
  upper('wc-pan',s*3.55,-6.16,.79,.78,.88,{side:s});
  upper('wc-sink',s*3.74,-4.72,.58,.97,1.11,{side:s});
  module(DECK,s,-2.33,'vanity',2.32,2.18);
  module(DECK,s,2.88,s===1?'info':'locker',2.28,2.09);
  plant(DECK,s*3.46,5.8);
 }
 [8.62,11.11,13.6].forEach((z,i)=>business(z,1,i));
 for(const [x,z,count] of [[-2.54,18.87,3],[2.54,17.88,2]]){
  upper('dinner',x,z,1.13,.81,2.15,{count});
  for(const s of [-1,1])upper('diner',x,z+s*1.46,.62,1.02,.64,{facing:s});
  if(count===3)upper('diner',x-.96,z,.62,1.02,.64,{turn:1});
 }
 plant(DECK,-3.51,16.03);plant(DECK,3.65,20.01);
 module(DECK,-1,22.73,'beverages',2.02,2.06);
 module(DECK,-1,26.01,'trolley',1.72,1.1);
 for(const s of [-1,1])module(DECK,s,30.16,s===1?'fridge':'locker',2.16,2.12,2.98);
 upper('galley',0,33.46,4.98,2.25,.97);
 const names=[['Acceso','Embarque','Cabina A','Salón multimedia','Enlace central','Cabina B','Cabina C','Servicios'],
 ['Bar Altitud','Salón','Ejecutiva A','Lavabos','Enlace central','Ejecutiva B','Restaurante','Cocina']];
 for(let i=0;i<2;i++){
  const cuts=i?[-34,-25.5,-18.5,-7.55,0,7.5,15,27.9,34]:[-34,-26,-18.5,-12.4,0,7.5,20.6,27.9,34];
  names[i].forEach((name,j)=>zones.push({deck:i,name:(i?'02':'01')+' · '+name,x:0,z:(cuts[j]+cuts[j+1])/2,d:cuts[j+1]-cuts[j],w:9}));
 }
 const spawnAnchors={red:[],blue:[]};
 for(const y of [0,DECK])for(const s of [-1,1]){
  const list=spawnAnchors[s===1?'blue':'red'];
  for(const z of [30,27,23,18,13,7])for(const x of [-1.5,1.5])list.push([x,s*z,y]);
 }
 return {id:'stratos09',name:'STRATOS 09',indoor:true,airliner:true,deckOf,deckHeight:DECK,navSpacing:.5,navFloor,gridSize:1.5,
  width:8.5,depth:68,bounds:{minX:-4,maxX:4,minZ:-33.5,maxZ:33.5},ceilingHeight:DECK+HEAD,
  solids,cabin,plan,floors,flights,zones,navLinks:[],lamps:[],visuals:[],labels:[],targets:[],shadows:[],reactiveSites:[],
  spawn:{x:-.5,y:DECK,z:-26.5,yaw:0},spawnAnchors,bases:{blue:[0,30],red:[0,-30]},
  objectiveZones:[[0,-26.5,DECK],[0,-6,0],[0,15,DECK],[-1,26,0]],
  crateSpots:[[-1,0,-28],[3,0,-11],[-2,0,2],[0,0,22],[1,DECK,-27.5],[0,DECK,-4],[-2,DECK,5],[0,DECK,22]]};
}

// In a blackout, interleave distant sheet lightning and brighter, closer bolts.
// Keep the original thunder clock independent of the extra light-only events.
function blackoutLight(w,rng,main){
 const now=w.clock;
 if(main||now>=w.lightAt){
  const near=main||rng()<.53;
  const side=main?w.event.x:(rng()<.5?-6:6);
  const z=main?w.event.z:w.m.player.body.z+(rng()-.5)*(near?7:16);
  const span=near?.23+.33*rng():.41+.39*rng();
  w.bolt={at:now,x:side,z:Math.max(-29.2,Math.min(29.2,z)),span,
   rise:near?.024+.043*rng():.067+.063*rng(),
   peak:near?.68+.32*rng():.32+.33*rng(),
   tail:1.45+2.7*rng(),local:near?72+40*rng():34+28*rng(),
   fill:near?1.85+1.12*rng():1.28+1.02*rng()};
  // Vary the gaps and let each bolt fade fully before the next one.
  const gap=rng()<.68?1.08+1.01*rng():2.09+1.47*rng();
  w.lightAt=now+gap;
  if(w.next-w.lightAt<1.08)w.lightAt=w.next;
 }
 const b=w.bolt;
 if(!b)return;
 const age=now-b.at;
 if(age>=b.span){w.flash=0;return;}
 const t=Math.max(0,(age-b.rise)/(b.span-b.rise));
 w.flash=b.peak*(age<b.rise?Math.sin(Math.PI*.5*age/b.rise)**2:
  .79*(1-t)**b.tail+.21*(1-t)**1.32);
}

// There is no exterior rain volume, puddle, strike collision or lightning damage.
export function cabinClimate(m,rng=Math.random){
 const mode=m.config.environment,dark=mode==='blackout',storm=dark||mode==='storm';
 return {m,cabin:true,storm,mode,clock:0,next:2.2+rng()*2,event:null,flash:0,bolt:null,lightAt:dark?.35+.5*rng():Infinity,
  step(dt){
   this.clock+=dt;
   if(!storm)return;
   const main=this.clock>=this.next;
   if(main){
    this.event={kind:'cloud',at:this.clock,strength:.42+.56*rng(),x:rng()<.5?-6:6,z:m.player.body.z+rng()*16-8,span:.45+.55*rng()};
    this.next=this.clock+(dark?3.7+rng()*5.6:8.5+rng()*10);
   }
   if(dark){blackoutLight(this,rng,main);return;}
   if(this.event){
    const e=this.event,t=(this.clock-e.at)/e.span;
    this.flash=t>=1?0:e.strength*(t<.2?Math.sin(t*7.854)**2:((1-t)/.8)**2);
   }
  }
 };
}
// Pick supported nodes on each floor. One randomly chosen location per
// service area, so there are four crates per deck regardless of density.
export function cabinCrates(m){
 const l=m.level;
 if(!m.cabinSpots)m.cabinSpots=l.crateSpots.map(([x,y,z])=>{
  const candidates=m.nav.nodes.filter(n=>n.y===y&&!n.low&&n.edges.length>=3&&Math.abs(n.z-z)<2.8&&
   Math.abs(n.x)>1.4&&m.world.clear(n.x,n.y+.02,n.z,1.35,.58)&&
   !l.flights.some(f=>Math.abs(f.z-n.z)<4.6&&Math.abs(f.x-n.x)<1.45)&&
   !l.objectiveZones.some(([a,b,h])=>h===y&&Math.hypot(n.x-a,n.z-b)<2.55));
  if(candidates.length)return candidates;
  const nearby=m.nav.nodes.filter(n=>n.y===y&&!n.low&&n.edges.length>=3&&m.world.clear(n.x,n.y+.02,n.z,1.25,.53)&&
    !l.flights.some(f=>Math.abs(f.z-n.z)<4.3&&Math.abs(f.x-n.x)<1.42));
  const score=n=>Math.abs(n.z-z)+Math.abs(n.x-x)*.35;
  return nearby.sort((a,b)=>score(a)-score(b)).slice(0,3);
 });
 m.crates.forEach((c,i)=>{
  const options=m.cabinSpots[i],free=options.filter(n=>m.crates.every((q,k)=>k>=i||q.y!==n.y||Math.hypot(q.x-n.x,q.z-n.z)>1.65));
  const list=free.length?free:options,n=list[Math.floor(m.rng()*list.length)];
  c.x=n.x;c.y=n.y;c.z=n.z;c.visual?.root.position.set(c.x,c.y,c.z);
 });
}
export function cabinSpawn(m,a){
 if(a.human&&m.config.mode==='lab'){
  // A forward view into the lounge, clear of both the landing and service cart.
  a.placed=true;return m.nav.nearest({x:-.5,y:DECK,z:-26.5});
 }
 const team=m.config.mode!=='ffa'&&!m.gunGame;
 const options=team?[a.team]:['blue','red'];
 let best,score=-Infinity;
 m.spawnPools??={};
 for(const key of options){
  const pool=m.spawnPools[key]??=Array.from(new Set(m.level.spawnAnchors[key].map(([x,z,y])=>m.nav.nearest({x,y,z}))))
   .filter(n=>!n.low&&n.edges.length>=3&&(n.y===0||n.y===DECK)&&!flights.some(f=>Math.abs(f.z-n.z)<4&&Math.abs(f.x-n.x)<1.2));
  for(const n of pool){
   let nearest=36,room=4;
   for(const other of m.actors){
    if(other===a||!other.alive||!other.placed)continue;
    const p=other.body,d=Math.hypot(n.x-p.x,n.z-p.z,n.y-p.y);
    room=Math.min(room,d);
    if(m.enemy(a,other))nearest=Math.min(nearest,d+(Math.abs(n.y-p.y)>2.2?9:0));
   }
   const rank=nearest+room*1.5+m.rng()*3-(room<1.24?100:0)-(m.crates.some(c=>n.y===c.y&&Math.hypot(c.x-n.x,c.z-n.z)<1.18)?42:0);
   if(rank>score){best=n;score=rank;}
  }
 }
 a.placed=true;
 return best||m.nav.nearest(m.level.spawn);
}
