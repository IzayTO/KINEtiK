import {WEAPONS} from './combat.js';

// Only the four positions on the primary rail are configurable. These are
// weapon identities, never indices into the animation/ammo tables.
export const DEFAULT_LOADOUT=Object.freeze(['rifle','shotgun','pistol','sniper']);
export const SLOT_COUNT=DEFAULT_LOADOUT.length;
export const EDIT_MS=10000;
const labels={rifle:'Rifle de asalto',shotgun:'Escopeta',pistol:'Pistola',sniper:'Francotirador',
 revolver:'Revólver',crossbow:'Ballesta',flamer:'Lanzallamas'};
export const ARMAMENT=Object.freeze([
 ...WEAPONS.flatMap((w,index)=>w.id==='knife'||w.primary===false?[]:
  [Object.freeze({id:w.id,index,code:w.name,title:w.title||labels[w.id]||w.label||w.name})]),
 // This model, its charges and its firing logic remain in Ordnance.
 Object.freeze({id:'rocket',index:null,code:'R-12',title:'Lanzacohetes'})
]);
const entries=new Map(ARMAMENT.map(w=>[w.id,w]));
export const armamentEntry=id=>entries.get(id);
// Modes opt in. A future fixed-weapon mode can own its equipment instead.
export const usesPersonalLoadout=mode=>['lab','training','ffa','tdm','ctf','domination','confirmed'].includes(mode);
export function complete(ids){
 return Array.isArray(ids)&&ids.length===SLOT_COUNT&&new Set(ids).size===SLOT_COUNT&&
  Array.from(ids).every(id=>entries.has(id));
}
export function normalizeLoadout(ids){
 return Object.freeze(complete(ids)?ids.slice():DEFAULT_LOADOUT.slice());
}
export function fillGaps(ids,previous){
 const slots=Array(SLOT_COUNT).fill(null);
 const put=(i,id)=>{
  if(!slots[i]&&entries.has(id)&&!slots.includes(id))slots[i]=id;
 };
 for(let i=0;i<SLOT_COUNT;i++)put(i,ids?.[i]);
 // Reserve prior positions first. A moved weapon must not cause the other
 // three to slide left, even when two holes are adjacent.
 for(let i=0;i<SLOT_COUNT;i++)put(i,previous?.[i]);
 for(const id of [...(previous||[]),...entries.keys()]){
  const i=slots.indexOf(null);if(i<0)break;
  put(i,id);
 }
 return normalizeLoadout(slots);
}
export class LoadoutDraft{
 constructor(previous,openedAt=null){
  this.previous=normalizeLoadout(previous);
  this.slots=this.previous.slice();
  this.deadline=openedAt===null?null:openedAt+EDIT_MS;
  this.requested=false;
 }
 get timed(){return this.deadline!==null;}
 remaining(now){return this.timed?Math.max(0,this.deadline-now):Infinity;}
 toggle(id){
  if(!entries.has(id))return false;
  const index=this.slots.indexOf(id);
  if(index!==-1){this.slots[index]=null;return true;}
  const hole=this.slots.indexOf(null);
  if(hole<0)return false;
  this.slots[hole]=id;return true;
 }
 clear(){this.slots.fill(null);}
 restore(){this.slots=this.previous.slice();}
 result(){return this.timed?fillGaps(this.slots,this.previous):complete(this.slots)?normalizeLoadout(this.slots):null;}
}
