import {armamentEntry} from './armament.js';

// Ordered identities, not HUD positions. The last entry is the winning weapon.
const sequence=['shotgun','pistol','revolver','sniper','crossbow','rocket',
 'flamer','singularity','rifle','grenade','knife'];
const extras={grenade:{title:'Granada',index:null},knife:{title:'Cuchillo',index:0}};
export const STAGES=Object.freeze(sequence.map(id=>{
 const entry=extras[id]||armamentEntry(id);
 return Object.freeze({id,slot:entry.index,title:entry.title.toLocaleUpperCase('es')});
}));
export const goalFor=value=>Number.isFinite(value)?Math.max(5,Math.min(20,Math.round(value))):5;
export const streakFor=goal=>Math.ceil(goal*.6);
export const rankGuns=(a,b)=>b.progress.index-a.progress.index||
 b.progress.kills-a.progress.kills||b.kills-a.kills||a.deaths-b.deaths;
const GRENADE_DELAY=3;

export class GunGame {
 constructor(match){
  this.match=match;
  const {mode,shotgunMode,pistolMode}=match.player.arsenal;
  this.personalModes={mode,shotgunMode,pistolMode};
  this.goal=goalFor(match.config.gunKills);
  this.limit=streakFor(this.goal);
  this.revision=0;this.sortedAt=-1;this.order=[];
 }
 join(a){
  a.progress={index:0,kills:0,deaths:0,token:null,grenades:[]};
  this.enter(a,0);
  this.order.push(a);
 }
 enter(a,index){
  const p=a.progress;
  p.index=index;p.kills=0;p.deaths=0;p.grenades.length=0;
  // Object identity is unique even when the same stage is reached again.
  // An ordinary respawn keeps the token, promotion and regression replace it.
  p.token=Object.freeze({id:STAGES[index].id,owner:a.id});
  a.arsenal.gunToken=p.token;
 }
 equip(a,spawn=false){
  const p=a.progress,stage=STAGES[p.index],ar=a.arsenal;
  if(!spawn)ar.refill();
  ar.gunToken=p.token;
  // Held equipment uses FieldView. The underlying firearm stays inaccessible.
  ar.selected=stage.slot??1;
  ar.lastUsed=null;ar.combo=0;
  ar.switchUntil=ar.time+(spawn?0:.21);
  a.throwAction=null;a.throwPrevious=false;a.jet=null;a.shotUntil=0;
  a.held=stage.slot===null?stage.id:null;
  a.throwReady=this.match.time+(spawn?0:.21);
  p.grenades.length=0;
  Object.assign(a.equipment,{gas:0,molotov:0,grenade:stage.id==='grenade'?3:0,rocket:stage.id==='rocket'?3:0});
  if(!a.human){
   a.nextThrow=a.throwReady;a.nextTactic=0;a.positionPlanUntil=0;
   a.nextDecision=this.match.time;
  }
 }
 // At most three outstanding releases, using the simulation clock.
 released(a,kind){
  if(kind==='grenade')a.progress.grenades.push(this.match.time+GRENADE_DELAY);
 }
 replenish(a){
  const times=a.progress.grenades;
  while(times.length&&this.match.time+1e-8>=times[0]){
   times.shift();a.equipment.grenade=Math.min(3,a.equipment.grenade+1);
  }
 }
 notify(a,kind){
  const p=a.progress;
  this.match.events.push({type:'gun-stage',actor:a.id,kind,index:p.index,
   weapon:STAGES[p.index].id,position:{x:a.body.x,y:a.body.y,z:a.body.z}});
 }
 death(victim,source,weapon,origin){
  const m=this.match,p=victim.progress;
  this.revision++;
  if(++p.deaths>=this.limit){
   p.deaths=0;
   if(p.index>0){
    this.enter(victim,p.index-1);
    this.notify(victim,'down');
   }
  }else if(p.index>0&&p.deaths===this.limit-1)this.notify(victim,'risk');
  const s=source?.progress;
  if(!s||victim===source||!m.enemy(source,victim)||weapon!==s.token.id||origin!==s.token)return;
  s.deaths=0;
  if(++s.kills<this.goal)return;
  if(s.index===STAGES.length-1){
   m.finish({reason:'gun-complete',winner:source.name,winnerId:source.id});
   return;
  }
  this.enter(source,s.index+1);
  if(source.alive)this.equip(source);
  this.notify(source,'up');
 }
 ranking(){
  if(this.sortedAt!==this.revision){
   this.order.sort(rankGuns);this.sortedAt=this.revision;
  }
  return this.order;
 }
 result(){
  const order=this.ranking(),best=order[0],tie=order.length>1&&rankGuns(best,order[1])===0;
  return {winner:tie?'EMPATE':best.name,winnerId:tie?null:best.id,gunKills:this.goal,
   ranked:order.map(a=>({id:a.id,name:a.name,team:a.team,kills:a.kills,deaths:a.deaths,
    assists:a.assists,assistPoints:a.assistPoints,captures:0,weapon:a.progress.token.id,
    stage:a.progress.index+1,stageKills:a.progress.kills}))};
 }
 leave(){
  const m=this.match;
  for(const a of this.order){
   a.arsenal.gunToken=null;a.progress=null;a.held=null;a.throwAction=null;
   a.jet=a.scorch=null;
  }
  const ar=m.player.arsenal;
  Object.assign(ar,this.personalModes);
  ar.loadout=m.config.loadout;ar.selected=ar.firstGun;ar.refill();
  m.player.held=m.config.loadout[0]==='rocket'?'rocket':null;
 }
}
