import {MATCH_MODES,MATCH_DEFAULTS,DIFFICULTY} from './map-info.js';
export {MATCH_MODES,MATCH_DEFAULTS,DIFFICULTY};
import {GunGame,goalFor} from './gun-game.js';
import {armamentEntry,LoadoutDraft,normalizeLoadout,usesPersonalLoadout,SLOT_COUNT} from './armament.js';
import {MatchWeather} from './weather.js';
import {ReactiveProps} from './reactive-props.js';
import {Nuclear} from './nuclear.js';
import {Accolades} from './accolades.js';
import {Support} from './support.js';
// An unavailable item has no bodies, controls or update cost.
const unavailable=Object.freeze({engaged:false,active:false,reset(){},deploy(){return false}});
// Local authoritative simulation. No network, DOM or render timing dependency.
import {Player,DEFAULTS,clamp,BODY} from './physics.js';
import {GravityFields} from './gravity.js';
import {SpecialCombat} from './special-combat.js';
import {Arsenal,damageFor,botWeaponSlot,WEAPONS} from './combat.js';
import {Supplies} from './supplies.js';
import {Ordnance} from './ordnance.js';
import {Objectives,TEAM_MODES} from './objectives.js';
import {BloodTrail} from './blood.js';
import {botName,drawAllies} from './bot-roster.js';
import {Navigation,obstruction,angleDelta,distance,randomStream} from './navigation.js';
export const PROFILES=Object.freeze([
 {name:'Agresivo',range:12,advance:.85,flank:.48,slide:.75,retreat:.32},
 {name:'Táctico',range:23,advance:.45,flank:.80,slide:.38,retreat:.65},
 {name:'Ágil',range:16,advance:.65,flank:.75,slide:.95,retreat:.42},
 {name:'Defensivo',range:25,advance:.25,flank:.25,slide:.24,retreat:.76},
 {name:'Equilibrado',range:18,advance:.55,flank:.50,slide:.55,retreat:.5}
]);
const copyPos=p=>({x:p.x,y:p.y,z:p.z});
const chest=a=>({x:a.body.x,y:a.body.y+Math.min(1.38,a.body.height*.78),z:a.body.z});
const eye=a=>({x:a.body.x,y:a.body.y+a.body.height-.16,z:a.body.z});
const direction=(yaw,pitch)=>({x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)});
function sphereDistance(o,d,c,r){const x=o.x-c.x,y=o.y-c.y,z=o.z-c.z,b=x*d.x+y*d.y+z*d.z,h=b*b-(x*x+y*y+z*z-r*r);if(h<0)return Infinity;const t=-b-Math.sqrt(h);return t>=0?t:(-b+Math.sqrt(h)>=0?0:Infinity);}
export class Match{
 constructor(world,player,arsenal,params=DEFAULTS,level={},nav=null){this.world=world;this.level=level;world.level=level;this.params=params;this.nav=nav||new Navigation(world,level.navSpacing);this.player={id:0,name:'TÚ',body:player,arsenal,team:'blue',human:true};this.actors=[this.player];this.bots=[];this.events=[];this.sounds=[];this.time=0;this.running=false;this.ended=false;this.config={...MATCH_DEFAULTS};this.rng=randomStream(91223);this.crates=[];this.routeBudget=0;this.metrics={decisions:0,los:0,shots:0,replans:0,jumps:0,slides:0};this.qualityScale=1;this.setupCrates();this.initialize(this.player);this.supplies=new Supplies(this);this.supplies.reset();this.blood=new BloodTrail(world);this.reactive=new ReactiveProps(this);this.ordnance=new Ordnance(this);this.special=new SpecialCombat(this);this.gravity=new GravityFields(this);this.objectives=new Objectives(this);this.car=level.orbital?unavailable:new level.services.RemoteCar(this);this.botRemote=level.orbital?unavailable:new level.services.RemoteCar(this);this.support=new Support(this);this.awards=new Accolades(this);this.nuclear=new Nuclear(this);
  if(level.services.Thor09)this.thor=new level.services.Thor09(this);
  if(level.services.StrikeDrone)this.drone=new level.services.StrikeDrone(this);
  if(level.id==='complejo09')this.hepta=new level.services.Hepta09(this);
  if(level.orbital){this.orbit=new level.services.OrbitalTraffic(this);this.rays=new level.services.CosmicRays(this);}}
 get remote(){return this.drone?.active?this.drone:this.car}
 initialize(a){a.arsenal.lastUsed=null;a.progress=null;a.arsenal.gunToken=null;this.gunGame?.join(a);a.waiting=false;a.atomicDown=false;a.health=100;a.shield=100;a.alive=true;a.kills=0;a.assists=0;a.assistPoints=0;a.contributors=new Map();a.deaths=0;a.captures=0;a.rayCharges=0;a.heptaCharges=0;a.droneCharges=0;a.thorCharges=0;a.rcCharges=0;a.airCharges=0;a.spawnUntil=0;a.deadUntil=0;a.lastDamage=-100;a.hit=0;a.yaw=0;a.pitch=0;a.shotUntil=0;a.radarShot=null;}
 enemy(a,b){return a!==b&&(this.config.mode==='ffa'||this.config.mode==='gun'||a.team!==b.team);}
 visible(a,b,range=52,fov=true){if(!b.alive||!this.enemy(a,b)||this.time<b.spawnUntil)return false;const pa=eye(a),pb=chest(b),d=distance(pa,pb);if(d>range||Math.abs(pa.y-pb.y)>14)return false;const yaw=Math.atan2(-(pb.x-pa.x),-(pb.z-pa.z));if(fov&&Math.abs(angleDelta(a.yaw,yaw))>1.12)return false;this.metrics.los++;return !this.reactive.blocksSight(pa,pb)&&obstruction(this.world.colliders,pa,pb)>.999;}
 setupCrates(){const spots=this.level.crateSpots||[[-9,0,37],[-37,0,20],[-26,0,-10],[3,0,-39],[30,0,29],[44,0,-10],[15,2.4,4],[-34,3.2,-14]];this.crates=spots.map((v,id)=>{const n=this.nav.nearest({x:v[0],y:v[1],z:v[2]});return{id,x:n.x,y:n.y,z:n.z,available:true,ready:0,lid:0,rifle:0,shotgun:0};});for(const c of this.crates)this.stock(c);}
 crateLocations(){
  if(this.crateCandidates)return this.crateCandidates;
  const home=this.nav.nearest(this.level.spawn||this.player.body);
  const reserved=[...Object.values(this.level.bases||{}),...(this.level.objectiveZones||[])];
  this.crateCandidates=this.nav.nodes.filter(n=>n.component===home.component&&Math.abs(n.y)<.05&&!n.low&&n.edges.length>=5&&
   reserved.every(([x,z])=>Math.hypot(x-n.x,z-n.z)>3)&&this.world.clear(n.x,.02,n.z,1.55,1.05));
  return this.crateCandidates;
 }
 shuffleCrates(){
  if(this.orbit)return this.level.services.distribute(this);
  const candidates=this.crateLocations();
  const placed=[];
  for(const c of this.crates){
   let best=null,gap=-1;
   for(let i=0;i<55&&candidates.length;i++){
    const n=candidates[Math.floor(Math.random()*candidates.length)];
    const d=placed.length?Math.min(...placed.map(p=>distance(p,n))):1;
    if(d>gap){best=n;gap=d;}
   }
   if(placed.length&&gap<8)best=candidates.find(n=>placed.every(p=>distance(p,n)>=8));
   if(best){c.x=best.x;c.y=best.y;c.z=best.z;c.visual?.root.position.set(c.x,c.y,c.z);}
   placed.push(c);
  }
 }
 stock(c){const type=this.rng();c.rifle=type<.78?(this.rng()<.5?60:100):0;c.shotgun=type>.48?(this.rng()<.5?14:21):0;c.available=true;c.ready=0;}
 // Slot numbers come only from the existing HUD (0 is the fixed knife).
 selectPlayerSlot(position){
  const a=this.player;
  if(this.gunGame||!this.running||this.ended||!a.alive||a.throwAction||this.staging||this.nuclear.restricted||
    !Number.isInteger(position)||position<0||position>SLOT_COUNT)return false;
  const entry=position?armamentEntry(this.config.loadout[position-1]):null;
  if(position&&!entry)return false;
  if(entry?.id==='rocket')return this.ordnance.select(a,'rocket');
  const wasHeld=!!a.held;
  this.supplies.cancel(a);a.held=null;
  return a.arsenal.select(entry?.index??0)||wasHeld;
 }
 get canEditLoadout(){
  return this.running&&!this.ended&&!this.staging&&!this.nuclear.restricted&&
   !this.player.alive&&!this.pendingLoadout&&usesPersonalLoadout(this.config.mode);
 }
 beginLoadout(now){
  if(!this.canEditLoadout)return null;
  return this.pendingLoadout=new LoadoutDraft(this.config.loadout,now);
 }
 // Resolve only after all simulation steps for this frame. Finishing the
 // match or a forced cinematic spawn invalidates the draft before this call.
 resolveLoadout(draft,now){
  if(!draft||draft!==this.pendingLoadout||this.player.alive||!this.running||this.ended||
    this.nuclear.restricted||(!draft.requested&&draft.remaining(now)>0))return null;
  this.pendingLoadout=null;
  this.config.loadout=this.player.arsenal.loadout=draft.result();
  this.player.deadUntil=this.time;
  this.spawn(this.player,null,true);
  return this.config.loadout;
 }
 spawn(a,location=null,fromLoadout=false){
  if(a===this.player){
   this.pendingLoadout=null;
   if(fromLoadout)a.arsenal.select(a.arsenal.firstGun);
  }
  if(!location&&this.orbit)location=this.orbit.spawn(a);
  const anchors=(this.level.spawnAnchors?.[a.team]||(a.team==='red'?[[0,-36],[38,-18],[-34,-25],[14,-18]]:[[-5,37],[34,36],[-33,22],[44,10]])).map(p=>[...p]);
  if(this.config.mode==='ffa'||this.gunGame)anchors.push(...(this.level.spawnAnchors?Object.values(this.level.spawnAnchors).flat():[[0,24],[0,-35],[-30,1],[41,0]]));
  let best=null,score=-Infinity;if(!location)for(const [x,z]of anchors)for(const off of [0,-3,3]){const n=this.nav.nearest({x:x+off,y:0,z});if(n.low||n.y>.5||n.edges.length<3)continue;let s=40;const pos={x:n.x,y:n.y+1.4,z:n.z};for(const b of this.actors){if(b===a||!b.alive)continue;const d=distance(n,b.body);if(this.enemy(a,b)){s=Math.min(s,d);if(d<35&&obstruction(this.world.colliders,eye(b),pos)>.99)s-=12;if(b.shotUntil>this.time)s-=Math.max(0,12-d);}else s-=d<2?30:0;}s+=this.rng()*1.5;if(s>score){score=s;best=n;}}
  a.absorption=null;a.gravityDeath=false;a.arsenal.gravity=this.gravity;
  const n=location||best||this.nav.nearest({x:0,y:0,z:39});a.deathView=null;a.socialUntil=0;a.socialCheck=this.time+3+a.id*.53;a.glanceUntil=0;a.socialGoal=false;
  a.lampOn=(this.level.indoor||this.config.environment==='storm')&&(a.human||a.rng()<.55);a.lampCheck=(this.weather?.clock||0)+2+a.id*.47;
  a.contributors.clear();a.atomicDown=false;a.body.reset(n);a.health=100;a.shield=100;a.alive=true;a.spawnUntil=this.time+2.2;a.arsenal.refill();a.yaw=(a.team==='blue')?0:Math.PI;a.pitch=0;a.bodyYaw=a.yaw;a.gunYaw=a.yaw;a.lastDamage=-100;a.hit=0;a.radarShot=null;this.supplies?.resetActor(a);this.ordnance?.resetActor(a);this.special.spawn(a);a.carrying=null;a.nextObjective=0;
  if(!a.human){a.airSerial=-1;a.airUntil=-1;a.lootUntil=0;a.path=[];a.pathAt=0;a.goal=null;a.routePending=false;a.target=null;a.seenId=null;a.memory=null;a.recognizedAt=Infinity;a.state='EXPLORAR';a.nextDecision=this.time+a.id*.013;a.nextTactic=this.time+.2;a.nextRoute=0;a.positionPlanUntil=0;a.stuck=0;a.lastProgress=copyPos(a.body);a.input.x=a.input.z=0;}
  if(a.human&&this.config.mode==='lab'){
   if(this.drone)a.droneCharges=Infinity;
   if(this.thor)a.thorCharges=Infinity;
   if(this.orbit)a.rayCharges=Infinity;else a.rcCharges=Infinity;a.airCharges=this.level.indoor?0:Infinity;if(this.hepta)a.heptaCharges=Infinity;
   for(const key of ['grenade','molotov','gas','rocket','dummy'])a.equipment[key]=Infinity;
   for(const slot of a.arsenal.slots.slice(1))slot.reserve=Infinity;
   a.spawnUntil=this.time;
  }
  this.orbit?.arrive(a);
  this.gunGame?.equip(a,true);
  if(fromLoadout&&a===this.player&&this.config.loadout[0]==='rocket')this.ordnance.select(a,'rocket');
  this.events.push({type:'spawn',actor:a.id,position:copyPos(a.body)});
 }
 leaveGunGame(){
  if(!this.gunGame)return;
  this.ordnance.reset();this.gunGame.leave();this.gunGame=null;
 }
 start(config={}){
  this.prepareRound(config);this.activateRound();
 }
 // Construct the roster, spawn points, weather, props and objectives at t=0.
 // Simulation remains disarmed until the loadout has actually been accepted.
 activateRound(loadout=this.config.loadout){
  if(!this.prepared||this.running)return false;
  if(usesPersonalLoadout(this.config.mode)){
   const a=this.player,kit=this.config.loadout=normalizeLoadout(loadout);
   a.arsenal.loadout=kit;a.held=null;
   a.arsenal.select(a.arsenal.firstGun);a.arsenal.switchUntil=a.arsenal.time;
   if(kit[0]==='rocket')this.ordnance.select(a,'rocket');
  }
  this.prepared=false;this.running=true;return true;
 }
 prepareRound(config={}){
  this.leaveGunGame();
  this.gravity.reset();
  this.config={...MATCH_DEFAULTS,...config};this.config.bots=clamp(Math.round(this.config.bots),1,20);if(!DIFFICULTY[this.config.difficulty])this.config.difficulty='normal';if(!MATCH_MODES.includes(this.config.mode))this.config.mode=MATCH_DEFAULTS.mode;
  this.config.captureLimit=clamp(Math.round(+this.config.captureLimit||10),1,100);this.config.dominationLimit=clamp(Math.round(+this.config.dominationLimit||500),50,5000);this.config.environment=this.level.orbital?(this.config.environment==='caos'?'caos':'space'):this.level.indoor?'interior':['night','rain','storm'].includes(this.config.environment)?this.config.environment:'day';this.config.minutes=Number.isFinite(+this.config.minutes)?clamp(+this.config.minutes,0,240):15;this.config.limit=Number.isFinite(+this.config.limit)?clamp(Math.round(+this.config.limit),1,2000):100;this.config.crateSeconds=Number.isFinite(+this.config.crateSeconds)?clamp(+this.config.crateSeconds,15,60):35;
  this.pendingLoadout=null;
  this.config.loadout=normalizeLoadout(this.config.loadout);
  this.config.gunKills=goalFor(this.config.gunKills);
  this.gunGame=this.config.mode==='gun'?new GunGame(this):null;
  this.player.arsenal.loadout=usesPersonalLoadout(this.config.mode)?this.config.loadout:null;
  this.time=0;this.warmup=TEAM_MODES.includes(this.config.mode)?10:0;this.warmupElapsed=0;this.events.length=0;this.sounds.length=0;this.running=false;this.prepared=true;this.ended=false;this.score={red:0,blue:0};this.result=null;this.rng=randomStream(9021);this.actors=[this.player];this.bots=[];this.initialize(this.player);this.player.team=this.config.mode==='ffa'?'blue':this.config.team==='red'?'red':'blue';
  const opponent=this.player.team==='blue'?'red':'blue';
  const allies=TEAM_MODES.includes(this.config.mode)?drawAllies(this.config.bots):new Set();
  this.blood.reset();
  this.dummyPool=[];this.dummyDesign=1;
  for(let i=0;i<(this.config.mode==='lab'?20:this.config.bots);i++){const rng=randomStream(7723+i*1297),profile=PROFILES[i%5],b={id:i+1,name:botName(i+1),profile,rng,body:new Player(this.world,{...this.params,autoSprint:false}),arsenal:new Arsenal(),human:false,team:allies.has(i+1)?this.player.team:opponent,traits:{reaction:.85+rng()*.3,range:.82+rng()*.36,aim:.8+rng()*.4,bias:rng()*6.28,bravery:.85+rng()*.3},input:{x:0,z:0,yaw:0,sprint:false,jump:false,slide:false,crouch:false},path:[],pathAt:0,goal:null,state:'EXPLORAR',aimYaw:0,aimPitch:0,yawRate:0,nextManeuver:0,strafeSign:rng()<.5?-1:1,stepDistance:0};this.initialize(b);
   if(this.config.mode==='lab'){b.alive=false;b.dummy=true;this.dummyPool.push(b);}
   else{this.bots.push(b);this.actors.push(b);}
  }
  this.weather=['rain','storm'].includes(this.config.environment)?new MatchWeather(this):null;
  this.thor?.reset();this.hepta?.reset();this.rays?.reset();this.orbit?.reset(true);this.shuffleCrates();this.reactive.reset();this.awards.reset();this.nuclear.reset();this.supplies.reset();this.ordnance.reset();this.special.reset();this.objectives.reset();this.drone?.reset();this.car.reset();this.botRemote.reset();this.support.reset();for(const a of this.actors)this.spawn(a,null,a===this.player&&!!a.arsenal.loadout);if(this.warmup)this.stageTeams();for(const c of this.crates)this.stock(c);this.metrics={decisions:0,los:0,shots:0,replans:0,jumps:0,slides:0};
 }
 placeDummy(point,design){
  if(this.config.mode!=='lab'||!Number.isInteger(design)||design<1||design>20)return false;
  const slot=this.dummyPool.find(b=>!b.alive&&!b.absorption);
  const fail=text=>{this.events.push({type:'lab-message',text});return false;};
  if(!slot)return fail('Ya hay 20 dummies vivos.');
  let spot=null;
  for(let ring=0;ring<=5&&!spot;ring++){
   const count=Math.max(1,ring*8);
   for(let i=0;i<count;i++){
    const ang=i*Math.PI*2/count,x=point.x+ring*1.04*Math.cos(ang),z=point.z+ring*1.04*Math.sin(ang);
    const floor=this.world.support(x,point.y+.08,z,.12,24);
    if(!floor||!this.world.clear(x,floor.y,z,1.82)||this.actors.some(a=>a.alive&&Math.abs(a.body.y-floor.y)<1.8&&Math.hypot(a.body.x-x,a.body.z-z)<.93))continue;
    spot={x,y:floor.y,z};break;
   }
  }
  if(!spot)return fail('No hay espacio para el dummy en ese punto.');
  if(!this.bots.includes(slot)){this.bots.push(slot);this.actors.push(slot);}
  this.spawn(slot,spot);slot.designId=design;slot.name=botName(design);slot.spawnUntil=this.time;
  slot.arsenal.select(1+Math.floor(slot.rng()*(WEAPONS.length-1)));
  slot.bodyYaw=slot.yaw=slot.gunYaw=Math.atan2(spot.x-this.player.body.x,spot.z-this.player.body.z);
  slot.waiting=true;slot.waitHeadYaw=slot.yaw;slot.waitPitch=0;slot.lookAt=this.time;slot.state='DUMMY';
  return true;
 }
 idleDummy(b,dt){
  const p=b.body;
  if(this.time>=b.lookAt){
   const player=this.player.body,face=Math.atan2(p.x-player.x,p.z-player.z);
   b.lookYaw=this.player.alive&&b.rng()<.48?face:b.bodyYaw+(b.rng()-.5)*2.6;
   b.lookAt=this.time+1+b.rng()*2.5;
  }
  const delta=angleDelta(b.bodyYaw,b.lookYaw);
  b.bodyYaw+=clamp(delta,-.42,.42)*dt;
  b.yaw+=angleDelta(b.yaw,b.bodyYaw+clamp(delta,-.85,.85))*(1-Math.exp(-3*dt));b.gunYaw=b.yaw;
  b.waitHeadYaw+=angleDelta(b.waitHeadYaw,b.lookYaw)*(1-Math.exp(-4*dt));
  p.step(dt,{yaw:b.bodyYaw,x:0,z:0});
 }
 stageTeams(){
  const used=[];for(const a of this.actors){const home=this.level.bases?.[a.team]||(a.team==='blue'?[-3,37]:[0,-36]),side=a.team==='blue'?1:-1;
   // Staging is a spawn operation, before play. Every participant has distinct supported feet.
   const candidates=this.nav.nodes.filter(n=>!n.low&&(this.orbit?Math.abs(n.y-home[2])<.18&&this.level.islandAt(n.x,n.z)?.ports.every(q=>distance(q,n)>4):n.y<.35)&&n.edges.length>=3&&Math.hypot(n.x-home[0],n.z-home[1])<10).sort((n,b)=>Math.hypot(n.x-home[0],n.z-home[1])-Math.hypot(b.x-home[0],b.z-home[1]));
   const node=candidates.find(n=>used.every(p=>distance(p,n)>1.25));if(node){a.body.reset(node);used.push(node);}a.body.vx=a.body.vy=a.body.vz=0;a.body.previous={x:a.body.x,y:a.body.y,z:a.body.z};a.yaw=a.bodyYaw=a.gunYaw=side===1?0:Math.PI;a.pitch=0;this.orbit?.arrive(a);if(!a.human){a.waiting=true;a.waitBase=a.yaw;a.waitTarget=a.yaw;a.waitHeadYaw=a.yaw;a.waitPitch=0;a.waitNext=.15+(a.id%5)*.41;a.waitRng=randomStream(1917+a.id*71);}
  }
 }
 get staging(){return this.warmup>0;}
 stageGaze(dt){for(const b of this.bots){
  if(this.warmupElapsed>=b.waitNext){const rng=b.waitRng,near=this.actors.filter(a=>a!==b&&a.team===b.team&&distance(a.body,b.body)<12),other=near.includes(this.player)&&rng()<.34?this.player:near.length?near[Math.floor(rng()*near.length)]:null,lookAtOther=other&&rng()<.55;
   const yaw=lookAtOther?Math.atan2(-(other.body.x-b.body.x),-(other.body.z-b.body.z)):b.waitBase+(rng()-.5)*3.15;
   b.waitTarget=b.waitBase+clamp(angleDelta(b.waitBase,yaw),-1.65,1.65);b.waitPitchTarget=lookAtOther?clamp(Math.atan2(other.body.y-b.body.y,Math.max(1,distance(other.body,b.body))),-.18,.18):(rng()-.5)*.25;b.waitNext=this.warmupElapsed+1.05+rng()*2.45;
  }
  b.waitHeadYaw+=angleDelta(b.waitHeadYaw,b.waitTarget)*(1-Math.exp(-dt*4.8));b.waitPitch+=( (b.waitPitchTarget||0)-b.waitPitch)*(1-Math.exp(-dt*3.8));
  b.yaw+=angleDelta(b.yaw,b.waitBase+angleDelta(b.waitBase,b.waitTarget)*.87)*(1-Math.exp(-dt*1.6));b.bodyYaw=b.waitBase;b.gunYaw=b.yaw;
 }}

 hear(source,radius,kind){const p=source.body;this.sounds.push({id:source.id,team:source.team,x:p.x,y:p.y,z:p.z,radius,kind,expires:this.time+.7,stamp:this.time});if(this.sounds.length>40)this.sounds.shift();}
 decision(b){
  this.metrics.decisions++;const diff=DIFFICULTY[this.config.difficulty],p=b.body;
  let candidate=null,best=Infinity;for(const a of this.actors){if(!a.alive||!this.enemy(b,a))continue;const d=distance(p,a.body);if(d>=best)continue;if(this.visible(b,a,52,true)){candidate=a;best=d;}}
  if(candidate){if(b.seenId!==candidate.id){b.seenId=candidate.id;b.recognizedAt=this.time+diff.reaction*b.traits.reaction;}b.target=candidate;b.memory={...copyPos(candidate.body),id:candidate.id,expires:this.time+5.5,confirmed:this.time>=b.recognizedAt};b.lastSeen=this.time;}
  else{b.target=null;b.seenId=null;b.recognizedAt=Infinity;if(b.memory&&this.time>b.memory.expires)b.memory=null;}
  if(!b.target){for(let i=this.sounds.length-1;i>=0;i--){const s=this.sounds[i];if(s.id===b.id||s.expires<this.time||(!this.gunGame&&this.config.mode!=='ffa'&&s.team===b.team)||s.stamp<=(b.lastHeard??-1))continue;const d=distance(p,s);if(d<s.radius){const error=2+d*.08,angle=b.rng()*6.28;b.memory={x:s.x+Math.cos(angle)*error,y:s.y,z:s.z+Math.sin(angle)*error,expires:this.time+3.5,id:null};b.lastHeard=s.stamp;break;}}}
  // Nearby allies can suggest a coarse last-seen sector, never reveal live hidden coordinates.
  if(TEAM_MODES.includes(this.config.mode)&&!b.memory&&diff.tactics>=.7)for(const ally of this.bots){if(ally!==b&&ally.team===b.team&&ally.memory&&distance(p,ally.body)<12){b.memory={...ally.memory,x:ally.memory.x+1.5,z:ally.memory.z-1.5,expires:Math.min(ally.memory.expires,this.time+2)};break;}}
  if(this.drone?.active&&this.drone.observe(b,diff,best))return;
  this.support.botPing(b);
  if(this.orbit?.strategy(b))return;
  if(b.consuming||b.opening||this.time<(b.lootUntil||0))return;
  if(!this.gunGame&&b.target&&this.time>=b.recognizedAt&&!b.throwAction&&!b.held&&!b.carrying&&this.time>=b.spawnUntil){
   const t=b.target.body;
   if(b.heptaCharges&&this.hepta?.tryBot(b))return;
   if(this.rays?.available(b)&&distance(p,t)>18&&b.memory?.confirmed){
    const r=this.level.islandAt(t.x,t.z);
    if(r&&r.id!==b.orbit.island&&this.rays.launch([{island:r.id}],b))return;
   }
   if(b.airCharges&&this.support.available(b)&&distance(p,t)>23){
    const marks=this.orbit?[t]:[{x:t.x-4,z:t.z},{x:t.x,z:t.z},{x:t.x+4,z:t.z}];
    if(this.support.deploy(marks,b))return;
   }
   if(!this.orbit&&b.rcCharges&&!this.botRemote.engaged&&distance(p,t)>9&&this.botRemote.deployBot(b,b.target))return;
  }
  if(this.ordnance.botDecision(b,diff))return;
  if(this.supplies.planForBot(b))return;
  if(this.gunGame&&b.target&&this.time>=b.recognizedAt&&this.stageTactic(b))return;
  if(this.socialSupport(b))return;
  if((!b.target||b.health+b.shield>=65&&!b.arsenal.reload||b.carrying)&&this.objectives.botGoal(b))return;
  if(b.positionPlanUntil>this.time&&b.goal&&(distance(p,b.goal)>1.4||Math.abs(p.y-b.goal.y)>.5)&&b.health+b.shield>65)return;
  if(this.time<b.nextTactic)return;b.nextTactic=this.time+(.65+b.rng()*.55)*(diff.tactics<.5?1.35:diff.tactics>1.1?.85:1);
  if(b.arsenal.selected!==0&&b.arsenal.ammo<b.arsenal.weapon.capacity*.38&&!b.arsenal.reload&&(!b.target||distance(p,b.target.body)>15)){if(b.arsenal.requestReload())this.events.push({type:'reload',actor:b.id,weapon:b.arsenal.weapon.id,position:copyPos(p)});}
  if(b.target&&this.time>=b.recognizedAt){const target=b.target,dist=distance(p,target.body),weak=b.health+b.shield<65,desired=this.gunGame&&b.arsenal.weapon.id==='sniper'?30:b.profile.range*b.traits.range;
   if(!this.gunGame&&b.arsenal.select(botWeaponSlot(b.arsenal,dist,b.id)))this.events.push({type:'switch',actor:b.id,position:copyPos(p)});
   if(!weak&&!b.arsenal.reload&&(b.profile.name==='Táctico'||b.profile.name==='Ágil')&&b.rng()<.32*diff.tactics){const high=this.nav.overwatch(p,b.memory,desired);if(high){b.state='ALTURA';b.positionPlanUntil=this.time+14;this.setGoal(b,high);return;}}
   if((weak||b.arsenal.reload||b.profile.name==='Táctico'||b.profile.name==='Defensivo')&&b.rng()<b.profile.retreat*diff.tactics+.15){const cover=this.nav.coverFrom(p,b.memory,desired);if(cover){b.state=weak?'RETIRARSE':'COBERTURA';b.cover=cover;this.setGoal(b,cover);return;}}
   const bearing=Math.atan2(p.z-target.body.z,p.x-target.body.x),flank=b.rng()<b.profile.flank*diff.tactics;
   const advance=dist>desired+5||target.health+target.shield<60||target.arsenal.reload;
   const radius=advance?Math.max(2.1,desired*(.9-.35*b.profile.advance*b.traits.bravery)):weak?desired+7:desired;
   const angle=bearing+(flank?b.strafeSign*(.4+b.rng()*.4):b.strafeSign*.18);
   const guess={x:target.body.x+Math.cos(angle)*radius,y:target.body.y,z:target.body.z+Math.sin(angle)*radius};
   b.state=flank?'FLANQUEAR':advance?'PRESIONAR':'DESPLAZAMIENTO';this.setGoal(b,this.nav.nearest(guess,this.nav.nearest(p).component));if(b.rng()<.2)b.strafeSign*=-1;
  }else if(b.memory){b.state='INVESTIGAR';this.setGoal(b,this.nav.nearest(b.memory,this.nav.nearest(p).component));}
  else if(!b.goal||(distance(p,b.goal)<2)||!b.path.length){b.state='EXPLORAR';this.setGoal(b,this.nav.destination(p,b.rng));}
  if(b.arsenal.selected!==0&&b.arsenal.ammo<b.arsenal.weapon.capacity*.38&&!b.arsenal.reload&&(!b.target||distance(p,b.target.body)>15||b.state==='COBERTURA')){if(b.arsenal.requestReload())this.events.push({type:'reload',actor:b.id,weapon:b.arsenal.weapon.id,position:copyPos(p)});}
 }
 // Special ranges reuse the same target perception, route planner and movement.
 stageTactic(b){
  const id=b.progress.token.id;
  const reach=id==='knife'?0:id==='flamer'?4.8:id==='shotgun'?6.2:
   id==='rocket'?25:id==='grenade'?13:null;
  if(reach===null)return false;
  if(this.time<b.nextTactic)return true;
  b.nextTactic=this.time+(id==='knife'?.22:.42)+b.rng()*.12;
  const p=b.body,t=b.target.body,d=distance(p,t),ar=b.arsenal;
  if(!b.held&&ar.selected&&!ar.reload&&(!ar.ammo||d>15&&ar.ammo<ar.weapon.capacity*.38)&&ar.requestReload())
   this.events.push({type:'reload',actor:b.id,weapon:id,position:copyPos(p)});
  const angle=Math.atan2(p.z-t.z,p.x-t.x)+b.strafeSign*.26;
  const dest={x:t.x+Math.cos(angle)*reach,y:t.y,z:t.z+Math.sin(angle)*reach};
  b.state=d<reach*.75?'RETIRARSE':d>reach+2||!reach?'PRESIONAR':'DESPLAZAMIENTO';
  this.setGoal(b,this.nav.nearest(dest,this.nav.nearest(p).component));
  if(b.rng()<.2)b.strafeSign*=-1;
  return true;
 }
 socialSupport(b){
  const p=this.player,t=this.time;b.socialYaw=Math.atan2(b.body.x-p.body.x,b.body.z-p.body.z);
  const available=p.alive&&b.team===p.team&&TEAM_MODES.includes(this.config.mode)&&!b.carrying&&!b.target&&!b.memory&&b.health+b.shield>=75;
  if(available&&t>=b.socialCheck){
   b.socialCheck=t+3+b.rng()*5;
   if(p.body.speed>1&&distance(b.body,p.body)<12&&Math.abs(angleDelta(b.yaw,b.socialYaw))<1.25&&!this.reactive.blocksSight(eye(b),chest(p))&&obstruction(this.world.colliders,eye(b),chest(p))>.999){
    b.glanceUntil=t+.7+b.rng()*.5;
    if(t>=b.socialUntil&&b.rng()<.28&&!this.bots.some(a=>a!==b&&a.socialUntil>t)){
     b.socialUntil=t+3+b.rng()*3;b.socialSide=b.rng()<.5?-1:1;b.socialRoute=0;
    }
   }
  }
  if(!available||t>=b.socialUntil||distance(p.body,b.body)>18){
   b.socialUntil=0;
   if(b.socialGoal){b.goal=null;b.path=[];b.routePending=false;b.socialGoal=false;}
   return false;
  }
  if(t>=b.socialRoute){
   b.socialRoute=t+.8;const s=Math.sin(p.yaw),c=Math.cos(p.yaw),offset=2.4*b.socialSide;
   const dest={x:p.body.x+3*s+offset*c,y:p.body.y,z:p.body.z+3*c-offset*s};
   this.setGoal(b,this.nav.nearest(dest,this.nav.nearest(b.body).component));b.socialGoal=true;
  }
  b.state='APOYAR';return true;
 }
 setGoal(b,goal){if(!goal)return;if(this.orbit)goal=this.orbit.target(b,goal);b.socialGoal=false;if(b.goal&&distance(b.goal,goal)<2&&(!(this.orbit)||Math.abs(b.goal.y-goal.y)<.6)&&b.path.length)return;b.goal=copyPos(goal);b.routePending=true;}
 route(b){if(!b.goal){b.routePending=false;return;}if(!b.routePending||this.routeBudget<1||this.time<b.nextRoute)return;this.routeBudget--;b.nextRoute=this.time+.65;b.routePending=false;const hazards=this.ordnance.known(b);b.path=this.nav.path(b.body,b.goal,b.traits.bias,hazards.length?n=>this.ordnance.risk(n,hazards):null);b.pathAt=0;if(!b.path.length){b.goal=null;b.input.x=b.input.z=0;}this.metrics.replans++;}
 steer(b,dt){
  const p=b.body,cmd=b.input;cmd.jump=cmd.slide=false;cmd.crouch=false;cmd.sprint=false;
  let node=b.path[b.pathAt];while(node&&distance(p,node)<.7&&Math.abs(p.y-node.y)<.55){b.pathAt++;node=b.path[b.pathAt];}
  let dx=0,dz=0;
  if(node){
   // Safe look-ahead follows corners without arriving, stopping, then rotating on the spot.
   let aim=node;const lookEnd=Math.min(b.pathAt+4,b.path.length);if(node.kind!=='jump')for(let k=b.pathAt+1;k<lookEnd;k++){const n=b.path[k];if(n.kind==='jump'||distance(p,n)>4.5||Math.abs(n.y-p.y)>.65)break;if(this.nav.walkable(p,n)>=0&&this.ordnance.safeSegment(b,p,n)){aim=n;b.pathAt=k;}else break;}node=aim;
   dx=aim.x-p.x;dz=aim.z-p.z;const len=Math.hypot(dx,dz);if(len){dx/=len;dz/=len;}
   const under=!this.world.clear(p.x+dx*.8,p.y,p.z+dz*.8,BODY.stand,.35)&&this.world.clear(p.x+dx*.8,p.y,p.z+dz*.8,BODY.crouch,.35);
   cmd.crouch=node.low||under;
   const fighting=!!b.target&&this.time>=b.recognizedAt;cmd.sprint=!cmd.crouch&&(!fighting||b.state==='RETIRARSE'||b.state==='FLANQUEAR'||b.state==='PRESIONAR');
   if(p.grounded&&this.time>b.nextManeuver){
    if(node.kind==='jump'&&distance(p,node)<6.5&&p.speed>6){cmd.jump=true;cmd.sprint=true;b.nextManeuver=this.time+1.4;this.metrics.jumps++;}
    else if(p.speed>8&&((under&&distance(p,node)>1)||(b.state==='RETIRARSE'&&distance(p,b.goal)<7)||(b.state==='FLANQUEAR'&&b.profile.slide>.6&&b.rng()<.035*DIFFICULTY[this.config.difficulty].mobility))){cmd.slide=true;b.nextManeuver=this.time+4+b.rng()*3;this.metrics.slides++;}
   }
   if(p.sliding&&!cmd.crouch&&b.profile.name==='Ágil'&&p.slideTime>.28&&p.slideTime<.31&&b.target&&this.world.clear(p.x,p.y+.8,p.z,BODY.stand)){cmd.jump=true;this.metrics.jumps++;}
   // Human-scale separation, applied to steering rather than teleported positions.
   for(const other of this.bots){if(other===b||!other.alive||Math.abs(p.y-other.body.y)>1)continue;const x=p.x-other.body.x,z=p.z-other.body.z,d2=x*x+z*z;if(d2<1.8*1.8&&d2>.001){const force=(1.8-Math.sqrt(d2))*.7/d2;dx+=x*force;dz+=z*force;}}
   const l=Math.hypot(dx,dz);if(l>0){dx/=l;dz/=l;}
   // A predictive clearance guard brakes before a wall or an unlinked edge.
   if(node.kind!=='jump'&&p.grounded){const s=this.world.support(p.x+dx*.6,p.y,p.z+dz*.6,.35,.6);if(!s||!this.world.clear(p.x+dx*.5,s.y+.31,p.z+dz*.5,(cmd.crouch?BODY.crouch:BODY.stand)-.31,.31)){dx*=.25;dz*=.25;b.routePending=true;}}
  }
  if(this.gunGame&&b.arsenal.selected===0&&b.state==='PRESIONAR'&&b.target&&this.time>=b.recognizedAt){
   const t=b.target.body,d=Math.hypot(t.x-p.x,t.z-p.z);
   if(d>1.1&&d<4.5&&Math.abs(p.y-t.y)<.55&&this.nav.walkable(p,t)>=0&&this.ordnance.safeSegment(b,p,t)){
    dx=(t.x-p.x)/d;dz=(t.z-p.z)/d;cmd.sprint=!cmd.crouch;
   }
  }
  cmd.x=dx;cmd.z=dz;cmd.yaw=0;
  b.stuck=(Math.hypot(dx,dz)>.2&&distance(p,b.lastProgress)<.22)?b.stuck+dt:0;
  if(distance(p,b.lastProgress)>.8){b.lastProgress=copyPos(p);b.stuck=0;}
  if(b.stuck>1.35){b.stuck=0;b.lastProgress=copyPos(p);b.goal=null;b.path=[];b.positionPlanUntil=0;b.routePending=false;b.nextTactic=0;b.memory=null;b.state='RECUPERAR';this.setGoal(b,this.nav.destination(p,b.rng,5));}
 }
 aim(b,dt){const diff=DIFFICULTY[this.config.difficulty],p=b.body;let targetYaw=Math.hypot(b.input.x,b.input.z)>.1?Math.atan2(-b.input.x,-b.input.z):b.yaw,targetPitch=0;
  const air=this.drone?.tracking(b);
  if(air){
   const q=this.drone.body,dx=q.x-p.x,dz=q.z-p.z,err=diff.error*b.traits.aim*(1+p.speed*.034);
   targetYaw=Math.atan2(-dx,-dz)+Math.sin(this.time*3.6+b.id)*err;
   targetPitch=Math.atan2(q.y-p.y-Math.min(1.38,p.height*.78),Math.hypot(dx,dz))+Math.cos(this.time*4.3+b.id)*err*.72;
  }else if(b.target&&this.time>=b.recognizedAt){const a=eye(b),t=chest(b.target),d=distance(a,t);const error=diff.error*b.traits.aim*(1+p.speed*.045+(p.grounded?0:.7));targetYaw=Math.atan2(-(t.x-a.x),-(t.z-a.z))+Math.sin(this.time*2.5+b.traits.bias)*error;targetPitch=Math.atan2(t.y-a.y,d)+Math.sin(this.time*1.9+b.id)*error*.65;}
  const error=angleDelta(b.yaw,targetYaw),wanted=clamp(error*5,-diff.turn,diff.turn);b.yawRate+=clamp(wanted-b.yawRate,-dt*14,dt*14);b.yaw+=b.yawRate*dt;b.pitch+=clamp(targetPitch-b.pitch,-dt*2.5,dt*2.5);
  const travel=p.speed>.3?Math.atan2(-p.vx,-p.vz):b.yaw,relative=angleDelta(b.yaw,travel),want=(air||b.target)?b.yaw+clamp(relative,-.30,.30):travel;b.bodyYaw+=clamp(angleDelta(b.bodyYaw,want),-dt*4.5,dt*4.5);b.gunYaw=b.bodyYaw+clamp(angleDelta(b.bodyYaw,b.yaw),-.95,.95);
 }
 step(dt){if(!this.running||this.ended)return;this.weather?.step(dt);
  if(this.level.indoor)for(const b of this.bots)if(b.alive&&this.time>=b.lampCheck){
   b.lampCheck=this.time+4+b.rng()*7;b.lampOn=b.rng()<(b.target?.alive ? .4 : .7);
  }
  if(this.staging){this.warmupElapsed=Math.min(10,this.warmupElapsed+dt);this.warmup=Math.max(0,10-this.warmupElapsed);this.stageGaze(dt);if(this.warmup<1e-7){this.warmup=0;for(const a of this.actors){a.spawnUntil=this.time+2.2;a.waiting=false;}this.events.push({type:'round-live'});}return;}this.time+=dt;this.nuclear.step(dt);if(this.nuclear.restricted&&this.gravity.count)this.gravity.reset();if(this.nuclear.impacted||this.ended)return;this.reactive.step();this.routeBudget=Math.min(2,this.routeBudget+dt*12);this.sounds=this.sounds.filter(s=>s.expires>this.time);
  for(const a of this.actors){a.hit=Math.max(0,a.hit-dt);if(!a.alive&&!a.dummy&&this.time>=a.deadUntil&&!(a===this.player&&this.pendingLoadout))this.spawn(a);}
  this.orbit?.step(dt);
  for(const b of this.bots){if(this.ended)return;if(!b.alive)continue;if(b.dummy){this.idleDummy(b,dt);continue;}
   if(!(this.botRemote.active&&this.botRemote.owner===b)&&this.time>=b.nextDecision){if(!this.nuclear.restricted)this.decision(b);const far=distance(b.body,this.player.body)>38&&!b.target;b.nextDecision=this.time+(far?.25:.11)*(this.config.quality==='low'?1.5:this.config.quality==='high'?.8:this.qualityScale);}
   if(this.botRemote.active&&this.botRemote.owner===b){
    b.body.step(dt,{yaw:b.yaw});b.arsenal.step(dt,{},{busy:true});continue;
   }
   if(!b.ride&&(b.opening||this.time<(b.lootUntil||0))){
    b.body.step(dt,{yaw:b.yaw});b.arsenal.step(dt,{},{busy:true});continue;
   }
   if(!b.ride){this.route(b);if(this.time>=(b.nextSteer||0)){this.steer(b,1/20);this.orbit?.guard(b);b.nextSteer=this.time+.05;}}this.aim(b,dt);if(this.nuclear.restricted)b.input.jump=b.input.slide=b.input.crouch=false;const wasSlide=b.body.sliding;if(!b.ride)b.body.step(dt,b.input,!this.nuclear.restricted&&this.orbit?.sky?.boosting(this.time));b.input.jump=b.input.slide=false;
   if(b.body.jumpEvent)this.events.push({type:'jump',actor:b.id,position:copyPos(b.body)});
   if(b.body.landEvent&&b.body.landImpact>4){this.hear(b,15,'land');this.events.push({type:'land',actor:b.id,position:copyPos(b.body)});}
   if(!wasSlide&&b.body.sliding)this.events.push({type:'slide',actor:b.id,position:copyPos(b.body)});
   b.stepDistance+=b.body.speed*dt;if(b.stepDistance>2.7&&b.body.grounded&&!b.body.sliding){b.stepDistance=0;this.events.push({type:b.body.speed>9?'sprint':'step',actor:b.id,position:copyPos(b.body)});if(b.body.speed>9)this.hear(b,13,'sprint');}
   let fire=false;
   if(!this.nuclear.restricted&&this.drone?.tracking(b)){
    const q=this.drone.body,dx=q.x-b.body.x,dz=q.z-b.body.z;
    const azimuth=Math.atan2(-dx,-dz),pitch=Math.atan2(q.y-chest(b).y,Math.hypot(dx,dz));
    fire=b.arsenal.selected>0&&Math.abs(angleDelta(b.gunYaw,azimuth))<.16&&Math.abs(b.pitch-pitch)<.14&&
     (this.time+b.traits.bias)%.85<.62&&this.drone.canFireAt(b,eye(b));
   }else if(!this.nuclear.restricted&&!(this.gunGame&&b.held)&&b.target&&this.time>=b.recognizedAt&&this.time>=b.spawnUntil){const pos=eye(b),t=chest(b.target),d=distance(pos,t),yaw=Math.atan2(-(t.x-pos.x),-(t.z-pos.z));const angle=Math.abs(angleDelta(b.gunYaw,yaw));
    if(b.arsenal.selected===0)fire=d<=2.7;
    else if(this.gunGame)fire=angle<.16&&this.visible(b,b.target,55,false);
    else{
     fire=angle<.16&&this.visible(b,b.target,55,false)&&this.lineTarget(b,pos,direction(b.gunYaw,b.pitch),60)?.actor?.team!==b.team;
     if(this.config.mode==='ffa'&&angle<.16)fire=this.visible(b,b.target,55,false);
    }
    // Bursts and deliberate pauses preserve readable combat, especially at range.
    fire=fire&&(b.arsenal.selected!==7||d<=WEAPONS[7].range)&&(b.arsenal.selected!==1||((this.time+b.traits.bias)%(d>22?1.1:.8)<(d>22?.46:.58)));
   }
   b.arsenal.step(dt,{fireStart:fire&&b.arsenal.triggerMode==='semi'&&b.arsenal.time+dt>=b.arsenal.slots[b.arsenal.selected].ready,fire:fire&&!b.held&&!b.throwAction&&!b.consuming&&!b.opening},{busy:this.nuclear.restricted||!!b.held||!!b.throwAction||!!b.consuming||!!b.opening,speed:b.body.speed,grounded:b.body.grounded,aim:!!b.target},e=>this.weaponEvent(b,e));
  }
  if(this.ended)return;
  if(!this.orbit)this.car.step(dt);if(this.drone?.active||this.drone?.inFlight)this.drone.step(dt);if(this.botRemote.engaged){if(this.nuclear.restricted)this.botRemote.reset();else this.botRemote.step(dt);}this.support.step(dt);this.thor?.step();this.hepta?.step();this.rays?.step();if(!this.nuclear.restricted){this.gravity.step(dt);this.special.step(dt);this.ordnance.step(dt);this.objectives.step(dt);this.supplies.step(dt);}this.blood.step(this.actors,this.time);
  if(this.gunGame){
   if(this.config.minutes>0&&this.time+1e-8>=this.config.minutes*60)this.finish({reason:'time'});
   return;
  }
  if(!this.nuclear.active&&!['training','lab'].includes(this.config.mode)&&((this.config.minutes>0&&this.time>=this.config.minutes*60)||(TEAM_MODES.includes(this.config.mode)?Math.max(this.score.red,this.score.blue):Math.max(...this.actors.map(a=>a.kills)))>=this.objectives.limit()))this.finish();
 }
 weaponEvent(a,event,origin=null,dir=null){if((a===this.player&&event.type==='shot'&&!a.arsenal.allows(event.weapon))||this.nuclear.restricted||!a.alive||!this.running||this.ended||this.staging)return[];const d=dir||direction(a.human?a.yaw:a.gunYaw,a.pitch),base=chest(a),o=origin||(a.human?eye(a):{x:base.x+d.x*.85+Math.cos(a.gunYaw)*.15,y:base.y+d.y*.85,z:base.z+d.z*.85-Math.sin(a.gunYaw)*.15});const muzzleBlocked=!origin&&!a.human&&obstruction(this.world.colliders,base,o)<.999;const result=[];
  const gunToken=a.arsenal.gunToken;
  if(this.gunGame&&(event.type==='shot'||event.type==='melee')){
   const id=event.type==='melee'?'knife':event.weapon;
   if(!gunToken||gunToken.id!==id||a.held||a.throwAction||
      (event.gunToken&&event.gunToken!==gunToken)||
      (event.type==='shot'&&id==='knife'))return result;
  }
  if(event.type==='gravity-busy')return result;
  if(event.type==='shot'&&event.weapon==='singularity'&&!this.gravity.launch(a,origin||eye(a),d))return result;
  if(event.type==='shot'){const range=event.weapon==='sniper'?WEAPONS[4].range:110;a.spawnUntil=Math.min(a.spawnUntil,this.time);this.metrics.shots++;a.shotUntil=this.time+.1;a.radarShot={x:a.body.x,z:a.body.z,y:a.body.y,yaw:a.human?a.yaw:a.gunYaw,at:this.time,from:a.radarShot?Math.max(0,Math.min(1,(3.2-(this.time-a.radarShot.at))/1.4)):0};if(event.weapon!=='flamer'||this.time+1e-7>=a.nextWhoosh)this.hear(a,event.weapon==='crossbow'?17:event.weapon==='shotgun'?52:46,'shot');
   if(event.weapon==='crossbow')this.special.launch(a,origin||eye(a),d,result);
   else if(event.weapon==='flamer'){
    this.special.spray(a,origin||eye(a),d,result);
    event.audible=this.time+1e-7>=a.nextWhoosh;
    if(event.audible)a.nextWhoosh=this.time+.3;
   }else if(event.weapon!=='singularity')for(let i=0;i<(event.pellets||1);i++){const r=Math.sqrt(this.rng())*Math.tan(event.spread||0),t=this.rng()*Math.PI*2;const yaw=Math.atan2(-d.x,-d.z),pitch=Math.asin(clamp(d.y,-1,1)),ray=direction(yaw+Math.cos(t)*r,pitch+Math.sin(t)*r),hit=muzzleBlocked?this.lineTarget(a,base,ray,1):this.lineTarget(a,o,ray,range);
    if(!muzzleBlocked&&hit.drone)this.drone.hit(damageFor(event.weapon,'torso',hit.distance));
    if(!muzzleBlocked&&hit.prop)this.reactive.ignite(hit.prop,a);
    if(!muzzleBlocked&&hit?.actor&&this.enemy(a,hit.actor)){const info=this.damage(hit.actor,damageFor(event.weapon,hit.zone,hit.distance,hit.actor.health+hit.actor.shield),a,event.weapon,{zone:hit.zone,distance:hit.distance,gunToken});if(info)result.push({...info,zone:hit.zone});}
    if(i===0)this.events.push({type:'trace',actor:a.id,from:copyPos(muzzleBlocked?base:o),impact:hit.distance<range,bodyHit:!!(hit.actor||hit.drone),to:hit?.point||{x:o.x+ray.x*range,y:o.y+ray.y*range,z:o.z+ray.z*range}});
   }
  }else if(event.type==='melee'){a.spawnUntil=Math.min(a.spawnUntil,this.time);const victim=this.meleeTarget(a);if(victim){const info=this.damage(victim,1000,a,'knife',{gunToken});if(info)result.push({...info,zone:'torso'});}}
  this.events.push({...event,actor:a.id,position:copyPos(a.body)});return result;
 }
 lineTarget(attacker,o,d,range=110,near=null){const end={x:o.x+d.x*range,y:o.y+d.y*range,z:o.z+d.z*range},wall=obstruction(near||this.world.colliders,o,end)*range;let best=wall,actor=null,zone=null;
  for(const a of this.actors){if(a===attacker||!a.alive)continue;const p=a.body;if(distance(o,p)>range+(near?2:1))continue;
   const crouch=p.height/1.82;for(const [part,y,r]of [['head',1.64,.22],['torso',1.16,.33],['limb',.52,.30]]){const t=sphereDistance(o,d,{x:p.x,y:p.y+y*crouch,z:p.z},r);if(t<best-.002){best=t;actor=a;zone=part;}}
  }
  let drone=false;
  if(this.drone?.active&&this.enemy(attacker,this.drone.owner)){
   const h=this.drone,q=h.body;
   const t=Math.min(sphereDistance(o,d,q,.43),sphereDistance(o,d,h.left,.31),sphereDistance(o,d,h.right,.31));
   if(t<best-.002){best=t;drone=true;actor=zone=null}
  }
  const prop=actor||drone?null:this.reactive.hit(o,end,wall,range);return{actor,prop,drone,zone,distance:best,point:{x:o.x+d.x*best,y:o.y+d.y*best,z:o.z+d.z*best}};
 }
 meleeTarget(a){let selected=null,best=Infinity;const p=a.body,o=chest(a);for(const b of this.actors){if(!b.alive||!this.enemy(a,b)||this.time<b.spawnUntil)continue;const d=distance(p,b.body);if(d>2.7+1e-9||Math.abs(p.y-b.body.y)>.95)continue;const t=chest(b);if(obstruction(this.world.colliders,o,t)<.999)continue;const yaw=Math.atan2(-(t.x-o.x),-(t.z-o.z)),rank=d+Math.abs(angleDelta(a.yaw,yaw))*.6;if(rank<best){best=rank;selected=b;}}return selected;}
 fall(a){
  const variant=Math.floor(Math.random()*4),side=Math.random()<.5?-1:1;
  const p=a.body,yaw=a.human?a.yaw:a.bodyYaw;
  // Carry a short, bounded part of the actor's motion through contact.
  const carry=Math.min(.10,.36/Math.max(1,Math.hypot(p.vx,p.vz)));
  const driftX=p.vx*carry,driftZ=p.vz*carry;
  const dx=variant===1?side*.62:variant===3?side*.53:0;
  const dz=[.75,0,-.52,-.33][variant];
  const x=p.x+driftX+dx*Math.cos(yaw)+dz*Math.sin(yaw);
  const z=p.z+driftZ-dx*Math.sin(yaw)+dz*Math.cos(yaw);
  const floor=this.blood.surface(p.x,p.y,p.z,120),base=floor?.y??p.y;
  const float=this.orbit&&!a.atomicDown?{x:(Math.random()-.5)*.68,z:(Math.random()-.5)*.68,
   lift:.32+Math.random()*.4,pitch:(Math.random()-.5)*.30,spin:side*(.075+Math.random()*.15),roll:(Math.random()-.5)*.36}:null;
  if(a.human)a.deathView={ground:base,yaw:a.yaw,pitch:a.pitch,side,float};
  if(!this.orbit)this.blood.pool(a,this.time,x,z,base);
  this.events.push({type:'actor-fall',actor:a.id,float,variant,side,yaw,x:p.x,y:p.y,z:p.z,
   ground:base,slopeX:floor?.c.slopeX??0,slopeZ:floor?.c.slopeZ??0,
   driftX,driftZ,vy:p.vy,grounded:p.grounded,gravity:this.params.gravity,at:this.time});
 }
 damage(a,amount,source,weapon=source.arsenal.weapon.id,options={}){if(this.ended||this.nuclear?.restricted||this.staging||!a.alive||(this.time<a.spawnUntil&&weapon!=='lightning'&&weapon!=='void')||(!this.enemy(source,a)&&!(options.self&&a===source))||!(amount>0))return null;const magnetic=options.healthOnly?0:Math.min(a.magnetic||0,amount);
  if(magnetic)a.magnetic-=magnetic;
  const regular=options.healthOnly?0:Math.min(a.shield,amount-magnetic),shield=magnetic+regular,oldHealth=a.health;
  a.shield-=regular;a.health=Math.max(options.nonlethal?1:0,a.health-(amount-shield));const health=oldHealth-a.health;if(!(shield+health>0))return null;if(['rifle','shotgun','pistol','sniper','revolver','crossbow'].includes(weapon))this.blood.wound(a,health,this.time);const origin=options.position||source.body;this.events.push({type:'damage',actor:a.id,source:source.id,weapon,shield,magnetic,health,position:{x:a.body.x,y:a.body.y+a.body.height,z:a.body.z},origin:{x:origin.x,y:origin.y,z:origin.z}});if(['rifle','shotgun','pistol','sniper','revolver','crossbow'].includes(weapon)){
   const dx=a.body.x-origin.x,dz=a.body.z-origin.z,d=Math.hypot(dx,dz)||1;
   a.impactX=dx/d;a.impactZ=dz/d;
  }else{a.impactX=a.impactZ=0;}
  a.hit=.25;a.lastDamage=this.time;this.events.push({type:shield?'shield-hit':'health-hit',actor:a.id,position:copyPos(a.body)});if(weapon!=='perseid'&&!a.human&&!a.target){a.memory={x:origin.x+(a.rng()-.5)*4,y:origin.y,z:origin.z+(a.rng()-.5)*4,expires:this.time+3,id:null};}
  if(source!==a&&this.enemy(source,a))a.contributors.set(source,this.time);
  this.awards?.hit(a,source,options.zone);const killed=a.health<=0;if(killed){
   if(source!==a)for(const [helper,at] of a.contributors){
    if(helper===source||this.enemy(helper,source)||this.time-at>10)continue;
    helper.assists++;helper.assistPoints+=50;
    this.events.push({type:'kill-assist',actor:helper.id,victim:a.name,points:50});
   }
   a.contributors.clear();this.awards?.death(a,source);
   this.orbit?.detach(a);
   if(weapon==='void'){a.voidDeath=true;a.gravityDeath=!!a.human;a.deathView=null;}
   else if(weapon==='singularity'&&options.core){
    if(a.human){
     a.gravityDeath=true;a.deathView=null;
     this.events.push({type:'sng-swallow',actor:a.id,position:copyPos(a.body)});
    }else{
     // Copy the destination: an absorption can outlive the well's pooled slot.
     const item=this.time-a.antidoteAt<.6?'antidote':a.throwAction?.kind||a.held;
     a.absorption={at:this.time,core:copyPos(options.core),item,
      released:!!a.throwAction?.released&&item!=='rocket'&&item!=='antidote'};
    }
   }else this.fall(a);
   a.alive=false;if(a===this.player)this.drone?.stop('OPERADOR CAÍDO');a.scorch=a.jet=null;this.objectives.onDeath(a);this.supplies.cancel(a);a.throwAction=null;a.held=null;a.poison=null;a.deaths++;a.deadUntil=this.time+3.2;a.deathTime=this.time;if(source!==a){source.kills++;this.awards?.kill(a,source,weapon,options);if(!this.gunGame){this.nuclear?.checkUnlock();if(this.orbit&&source.kills%20===0){
    source.rayCharges++;if(source.human)this.events.push({type:'ray-earned',actor:source.id,count:source.rayCharges});
   }
   if(this.drone&&source.human&&source.kills%this.level.services.DRONE_STREAK===0){
    source.droneCharges++;this.events.push({type:'drone-earned',actor:source.id,count:source.droneCharges});
   }
   if(this.thor&&source===this.player&&source.kills%this.level.services.THOR_KILLS===0){
    source.thorCharges++;this.events.push({type:'thor-earned',actor:source.id,count:source.thorCharges});
   }
   if(this.hepta&&source.kills%10===0){
    source.heptaCharges++;
    if(source.human)this.events.push({type:'hepta-earned',actor:source.id,count:source.heptaCharges});
   }
   if(!this.orbit&&source.kills%10===0){source.rcCharges++;if(source.human)this.events.push({type:'rc-earned',actor:source.id,count:source.rcCharges});}if(!this.level.indoor&&source.kills%(this.orbit?10:20)===0){source.airCharges++;if(source.human)this.events.push({type:'airstrike-earned',actor:source.id,count:source.airCharges});}if(!this.objectives.active)this.score[source.team]++;}}a.body.vx=a.body.vy=a.body.vz=0;this.events.push({type:'elimination',actor:a.id,killer:source.id,weapon,killerName:source.name,victimName:a.name,killerTeam:source.team,victimTeam:a.team,position:copyPos(a.body)});
   this.gunGame?.death(a,source,weapon,'gunToken' in options?options.gunToken:source.arsenal.gunToken);
  }
  return{target:a.id,damage:shield+health,shieldDamage:shield,healthDamage:health,killed};
 }
 finish(extra={}){if(this.ended)return;this.drone?.reset();this.thor?.reset();this.hepta?.reset();this.gravity.reset();this.special.reset();if(this.orbit){this.rays.reset();this.orbit.reset();this.support.shower=this.support.afterglow=null;}this.pendingLoadout=null;this.ended=true;this.running=false;
  if(this.gunGame){
   this.result={mode:'gun',score:{...this.score},...this.gunGame.result(),...extra,
    medals:this.awards.earned.map(a=>({...a}))};
   this.leaveGunGame();this.events.push({type:'finished'});return;
  }
  const ranked=[...this.actors].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths);this.result={winner:TEAM_MODES.includes(this.config.mode)?(this.score.red===this.score.blue?'EMPATE':this.score.red>this.score.blue?'ROJO':'AZUL'):ranked[0].name,mode:this.config.mode,score:{...this.score},ranked:ranked.map(a=>({id:a.id,name:a.name,team:a.team,weapon:a.arsenal.lastUsed||a.held||a.arsenal.weapon.id,kills:a.kills,assists:a.assists,assistPoints:a.assistPoints,deaths:a.deaths,captures:a.captures||0}))};Object.assign(this.result,extra);this.result.medals=this.awards.earned.map(a=>({...a}));this.events.push({type:'finished'});}
 snapshot(){return{time:this.time,mode:this.config.mode,score:{...this.score},running:this.running,ended:this.ended,bots:this.bots.map(b=>({id:b.id,state:b.state,profile:b.profile.name,x:b.body.x,y:b.body.y,z:b.body.z,speed:b.body.speed,alive:b.alive,health:b.health,shield:b.shield,weapon:b.progress?.token.id||b.arsenal.weapon.id,path:b.path.length-b.pathAt,target:b.target?.id??null,ammo:b.progress&&b.held?b.equipment[b.held]:b.arsenal.ammo,reserve:b.progress&&b.held?0:b.arsenal.reserve})),metrics:{...this.metrics}};}
}
