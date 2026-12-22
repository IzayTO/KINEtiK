import {rackIcons} from './field-hud.js';
import {charms,CHARMS,COLS,ROWS,WEAPON_KEYS} from './charm-designs.js';
import {ink} from './menu-studio.js';
import {buildModels} from './weapon-models.js';
import {heldEquipment} from './rack-detail.js';
import {itemGeometry,modelThumbnail} from './field-models.js';
const byId=id=>document.getElementById(id);
export function buildRack(preferences){
 const models=buildModels(),handItems={};
 for(const k of ['dummy','grenade','molotov','gas','antidote','rocket'])
  handItems[k]=heldEquipment(k,models.finish,k==='rocket'?itemGeometry(k):null);
 return {models,preferences,field:{handItems},restingWeaponParts:new Map()};
}
export function fillRack(studio,v){
 if(studio.tiles)return;
 for(const w of v.models)rackIcons[w.kind]??=modelThumbnail(w.item||w.root);
 for(const [k,node] of Object.entries(v.field.handItems))rackIcons[k]??=modelThumbnail(node);
 studio.refreshTiles=()=>{for(const [k,c] of studio.tiles)ink(c,charms.get(0,k),COLS,ROWS,0x12191e);};
  studio.tiles=new Map();
  for(const k of ['knife','grenade','molotov','gas','rifle','shotgun','pistol','sniper','antidote','rocket','revolver','crossbow','flamer','singularity']){
   const b=document.createElement('button');b.dataset.charm=k;b.setAttribute('aria-label','Editar llavero · '+CHARMS[k]);
   const icon=document.createElement('img');icon.alt='';icon.src=rackIcons[k];
   const tag=document.createElement('canvas'),name=document.createElement('b');name.textContent=CHARMS[k].split(' ·')[0];
   b.append(icon,name,tag);byId('charm-rack').append(b);studio.tiles.set(k,tag);
  }
  studio.refreshTiles();charms.subscribe(keys=>{
   if(!keys){studio.refreshTiles();return;}
   for(const key of keys){
    if(key>=WEAPON_KEYS.length)continue;
    const kind=WEAPON_KEYS[key],canvas=studio.tiles.get(kind);
    if(canvas)ink(canvas,charms.get(0,kind),COLS,ROWS,0x12191e);
   }
  });
}
