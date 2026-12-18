import {clamp} from './physics.js';
export const WEAPONS=Object.freeze([
 {id:'knife',name:'FILO',capacity:0,interval:.44,range:2.7},
 {id:'rifle',name:'K-09',capacity:40,reserve:360,interval:.105,reload:1.55},
 {id:'shotgun',name:'S-07',capacity:7,reserve:56,interval:.82,reload:.58,pellets:9},
 {id:'pistol',name:'P-12',capacity:12,reserve:96,interval:.16,reload:1.1,draw:.14},
 {id:'sniper',name:'L-04',capacity:4,reserve:24,interval:1,reload:3,range:220},
 {id:'revolver',name:'R-01',label:'REVÓLVER',short:'1×',loadSound:'cylinder',capacity:1,reserve:30,interval:1.4,reload:1.4,single:true,draw:.18},
 {id:'crossbow',name:'B-09',label:'BALLESTA',short:'1×',loadSound:'tension',capacity:1,reserve:18,interval:2,reload:2,single:true,range:110},
 {id:'flamer',name:'F-06',label:'LANZALLAMAS',short:'FUEGO',loadSound:'valve',capacity:100,reserve:300,interval:.1,reload:2.35,range:9,dps:70,burnDps:17,burnSeconds:6},
 {id:'singularity',name:'SNG-09',label:'SINGULARITY',title:'Singularity',short:'GRAV',loadSound:'sng-lock',capacity:1,reserve:3,interval:5,reload:5,single:true,draw:.32,range:110}
]);
export function damageFor(weapon,zone,distance,durability=200){
 if(weapon==='singularity')return zone==='core'?Math.ceil(durability):0;
 if(weapon==='revolver'||weapon==='crossbow'){
  const body=weapon==='revolver'?100:150;
  return zone==='head'?Math.max(body,durability):body;
 }
 if(weapon==='flamer')return WEAPONS[7].dps;
 if(weapon==='sniper')return zone==='head'?Math.max(180,durability):180;
 if(weapon==='pistol')return (zone==='head'?78:zone==='limb'?36:45)*clamp(1-(distance-18)/130,.7,1);
 if(weapon==='knife')return 1000;
 if(weapon==='rifle')return 28*(zone==='head'?2:zone==='limb'?.65:1)*clamp(1-(distance-20)/100,.65,1);
 return 19*(zone==='head'?1.6:zone==='limb'?.7:1)*clamp(1-(distance-7)/30,.15,1);
}
export function botWeaponSlot(arsenal,distance,id){
 const [,rifle,shotgun,pistol,sniper]=arsenal.slots;
 const ready=i=>arsenal.slots[i].ammo+arsenal.slots[i].reserve>0;
 if(id%6===2&&distance>=8&&distance<32&&ready(8)&&
    (arsenal.reload?.weapon===8||arsenal.gravity?.available(arsenal)))return 8;
 if(id%4===1&&distance<=WEAPONS[7].range-.2&&ready(7))return 7;
 if(distance<2.6)return 0;
 if(id%4===2&&distance<=23&&ready(5))return 5;
 if(id%4===3&&distance>=9&&distance<36&&ready(6))return 6;
 if(distance<11&&shotgun.ammo+shotgun.reserve>0)return 2;
 if(distance>=28&&id%3===0&&sniper.ammo+sniper.reserve>0)return 4;
 if(!rifle.ammo&&pistol.ammo)return 3;
 if(rifle.ammo+rifle.reserve)return 1;
 if(pistol.ammo+pistol.reserve)return 3;
 if(shotgun.ammo+shotgun.reserve)return 2;
 return sniper.ammo+sniper.reserve?4:ready(5)?5:ready(6)?6:distance<=WEAPONS[7].range&&ready(7)?7:0;
}
export class Arsenal{
 constructor(){
  // Runtime pool belongs to the match, never a serializable part of the kit.
  Object.defineProperty(this,'gravity',{value:null,writable:true});
  this.time=0;this.selected=1;this.slots=WEAPONS.map(w=>({ammo:w.capacity,reserve:w.reserve||0,ready:0}));this.mode='auto';this.pistolMode='auto';this.shotgunMode='pump';this.autoReload=true;this.reload=null;this.switchUntil=0;this.attack=null;this.combo=0;this.queuedAttack=false;this.previousFire=false;this.pumpAt=Infinity;this.lastShot=-100;this.bloom=0;this.shots=0;}
 get weapon(){return WEAPONS[this.selected];}get ammo(){return this.slots[this.selected].ammo;}
 get reserve(){return this.slots[this.selected].reserve;}
 get interval(){return this.selected===2&&this.shotgunMode==='tactical'?.48:this.weapon.interval;}
 refill(){for(let i=0;i<WEAPONS.length;i++){this.slots[i].ammo=WEAPONS[i].capacity;this.slots[i].reserve=WEAPONS[i].reserve||0;this.slots[i].ready=this.time;}this.reload=null;this.attack=null;this.queuedAttack=false;this.previousFire=false;this.switchUntil=this.time;this.pumpAt=Infinity;this.bloom=0;this.lastShot=-100;}
 supplySpecial(){
  for(const [slot,amount] of [[5,6],[6,4],[7,50],[8,1]]){
   const s=this.slots[slot];if(Number.isFinite(s.reserve))s.reserve=Math.min(s.reserve+amount,WEAPONS[slot].reserve);
  }
 }
 supply(rifle=0,shotgun=0,pistol=0,sniper=0){let added=0;for(const [i,n]of [[1,rifle],[2,shotgun],[3,pistol],[4,sniper]]){const s=this.slots[i],a=Math.min(Math.max(0,n),Math.max(0,WEAPONS[i].reserve-s.reserve));s.reserve+=a;added+=a;}return added;}
 // Only the human Arsenal receives a loadout. Slots and reserves stay keyed
 // by the original weapon index, even when HUD positions are reordered.
 allows(id){if(this.gunToken)return id===this.gunToken.id;return id==='knife'||!this.loadout||this.loadout.includes(id);}
 get firstGun(){
  if(!this.loadout)return 1;
  const id=this.loadout.find(id=>id!=='rocket');
  return WEAPONS.findIndex(w=>w.id===id);
 }
 select(slot){if(slot===this.selected||!WEAPONS[slot]||!this.allows(WEAPONS[slot].id))return false;this.selected=slot;this.pumpAt=Infinity;this.reload=null;this.attack=null;this.queuedAttack=false;this.switchUntil=this.time+(this.weapon.draw??.24);return true;}
 get triggerMode(){
  if(this.selected===8)return 'semi';
  if(this.selected===1)return this.mode;
  if(this.selected===3)return this.pistolMode;
  return null;
 }
 toggleMode(){
  if(this.selected===1)this.mode=this.mode==='auto'?'semi':'auto';
  else if(this.selected===3)this.pistolMode=this.pistolMode==='auto'?'semi':'auto';
  else if(this.selected===2)this.shotgunMode=this.shotgunMode==='pump'?'tactical':'pump';
 }
 requestReload(){if(this.gunToken&&!this.allows(this.weapon.id))return false;if(this.selected===0||this.reload||this.ammo>=this.weapon.capacity||this.reserve<=0||this.time<this.switchUntil)return false;this.reload={weapon:this.selected,variant:this.selected>=5?0:Math.floor(Math.random()*3),start:this.time,next:this.time+(this.selected===2?.62:this.weapon.reload)};return true;}
 spread(context={}){if(this.selected===0||this.selected===8||this.selected===7||this.selected===6||this.selected===5&&context.aim||this.selected===4&&context.aim)return 0;const degrees=this.selected===2?(context.aim?1.85:2.7):context.aim?0:.18;return (degrees+(this.selected===1&&context.aim?0:Math.min(1,(context.speed||0)/12)*.16+(context.grounded===false?.28:0)+this.bloom))*Math.PI/180;}
 step(dt,input={},context={},emit=()=>{}){
  this.time+=dt;if(this.gunToken&&!this.allows(this.weapon.id))return;if(this.time>=this.pumpAt){this.pumpAt=Infinity;emit({type:'pump',weapon:'shotgun'});}this.bloom=Math.max(0,this.bloom-dt*.8);const edge=!!input.fireStart||!!input.fire&&!this.previousFire;this.previousFire=!!input.fire;
  if(this.reload&&this.selected===2&&(edge||input.fire)&&this.ammo>0)this.reload=null;
  if(this.reload&&this.time+1e-8>=this.reload.next){if(this.selected!==2){const s=this.slots[this.selected],n=Math.min(this.weapon.capacity-s.ammo,s.reserve);s.ammo+=n;s.reserve-=n;this.reload=null;emit({type:'loaded',weapon:this.weapon.id});}else{this.slots[2].ammo++;this.slots[2].reserve--;emit({type:'shell',weapon:'shotgun'});if(this.ammo>=7||this.reserve<=0)this.reload=null;else this.reload.next+=this.weapon.reload;}}
  if(this.attack){if(edge&&this.time-this.attack.start>this.attack.duration-.18)this.queuedAttack=true;
   if(!this.attack.hit&&this.time>=this.attack.start+.15){this.attack.hit=true;
    const token=this.gunToken;
    emit({type:'melee',weapon:'knife',combo:this.attack.combo,gunToken:token});
    if(token!==this.gunToken)return;}
   if(this.attack&&this.time>=this.attack.start+this.attack.duration)this.attack=null;
  }
  if(!context.busy&&(this.autoReload||this.weapon.single)&&this.selected!==0&&this.ammo===0&&this.reserve>0&&!this.reload&&this.time>=this.switchUntil){if(this.requestReload())emit({type:'reload',weapon:this.weapon.id});}
  if(context.busy||this.time<this.switchUntil||this.reload||this.attack)return;
  const trigger=this.triggerMode==='semi'?edge:edge||input.fire||this.selected===0&&this.queuedAttack;
  const slot=this.slots[this.selected];if(!trigger||this.time+1e-8<slot.ready)return;
  if(this.selected!==0&&slot.ammo===0){if(edge)emit({type:'empty'});return;}
  // Check the same pool that consumes this shot synchronously, before ammo, recoil or reload.
  if(this.selected===8&&this.gravity&&!this.gravity.available(this)){
   if(edge)emit({type:'gravity-busy',weapon:this.weapon.id});
   return;
  }
  this.lastUsed=this.weapon.id;
  if(this.selected===0){const combo=this.combo++%3,duration=[.42,.44,.52][combo];this.attack={combo,start:this.time,duration,hit:false};this.queuedAttack=false;slot.ready=this.time+duration;emit({type:'swing',weapon:'knife',combo});return;}
  slot.ammo--;if(this.selected===2)this.pumpAt=this.time+(this.shotgunMode==='pump'?.15:.09);this.lastShot=this.time;this.shots++;const spread=this.spread(context);this.bloom=Math.min(.32,this.bloom+.09);
  // Carry only one interval of fractional scheduling error; no idle backlog.
  const strictInterval=this.selected===4||this.selected===7||this.weapon.single||this.selected===3&&this.pistolMode==='semi';
  slot.ready=(strictInterval?this.time:Math.max(slot.ready,this.time-dt))+this.interval;
  const fired=this.gunToken;
  emit({type:'shot',gunToken:fired,weapon:this.weapon.id,remaining:slot.ammo,pellets:this.weapon.pellets||1,spread,time:this.time});
  if(fired!==this.gunToken)return;
  if(this.weapon.single&&this.requestReload())emit({type:'reload',weapon:this.weapon.id});
 }
 get reloadProgress(){if(!this.reload)return 0;const duration=this.weapon.reload;return clamp(1-(this.reload.next-this.time)/duration,0,1);}
}
export function knifePose(combo,t){
 const tracks=[[[0,0,0],[.08,.08,.02],[-.30,.015,-.18],[-.08,0,0]],[[-.08,0,0],[-.20,.06,-.02],[.25,.06,-.20],[.06,.03,0]],[[.06,.03,0],[.04,.23,-.04],[-.07,-.14,-.24],[0,0,0]]];
 const points=tracks[combo%3],times=[0,.22,.53,1];let i=0;while(i<2&&t>times[i+1])i++;let q=clamp((t-times[i])/(times[i+1]-times[i]),0,1);q=q*q*(3-2*q);return points[i].map((v,j)=>v+(points[i+1][j]-v)*q);
}
