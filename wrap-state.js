// Cosmetics use the same stable actor numbers and equipment names as the LED editors.
import {BOTS} from './visor-designs.js';
import {CHARMS} from './charm-designs.js';
export {BOTS,CHARMS};
export const INCOMPATIBLE='Envoltorio incompatible. Las texturas animadas son exclusivas del jugador';
export const TYPES=Object.freeze(Object.keys(CHARMS));
export const keyOf=(actor,kind)=>actor+':'+(kind==='dummy'?'grenade':kind);
export const defaults=Object.freeze({cover:'classic',fit:'crop',zoom:1,x:0,y:0,turn:0,
 flipX:false,flipY:false,repeatX:3,repeatY:3,shine:1});
export const limits={zoom:[1,6],x:[-1,1],y:[-1,1],turn:[0,360],repeatX:[1,16],repeatY:[1,16],shine:[.35,1.8]};
export function settings(raw={}){
 const out={...defaults};
 if(raw.cover==='full')out.cover='full';
 if(['repeat','stretch'].includes(raw.fit))out.fit=raw.fit;
 for(const [k,[lo,hi]] of Object.entries(limits))if(Number.isFinite(raw[k]))out[k]=Math.max(lo,Math.min(hi,raw[k]));
 out.flipX=raw.flipX===true;out.flipY=raw.flipY===true;
 return out;
}
export function nameOf(s){
 const n=typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,40):'';
 if(!n)throw Error('Escribe un nombre para el diseño.');
 return n;
}
export const fresh=()=>({designs:[],slots:{},undo:null,revision:0});
export function targets(actor,kind,scope){
 const keys=[],many=scope==='type'||scope==='bots';
 if(!Number.isInteger(actor)||actor<0||actor>BOTS||!TYPES.includes(kind)||!['one','actor','type','bots'].includes(scope))throw Error('Destino desconocido.');
 for(let id=many?1:actor;id<=(many?BOTS:actor);id++)
  for(const item of scope==='actor'||scope==='bots'?TYPES:[kind])keys.push(keyOf(id,item));
 return keys;
}
function change(s,key,value,undo){
 const before=s.slots[key]||null;
 if(JSON.stringify(before)===JSON.stringify(value))return;
 if(undo)undo[key]=before;
 else if(s.undo)delete s.undo[key];
 if(value)s.slots[key]={...value};else delete s.slots[key];
}
export function equip(s,actor,kind,scope,id,params){
 if(id!==null&&!s.designs.some(d=>d.id===id))throw Error('Elige un diseño de la galería.');
 const keys=targets(actor,kind,scope),undo=scope==='one'?null:{};
 if(s.designs.find(d=>d.id===id)?.animated&&keys.some(k=>!k.startsWith('0:')))throw Error(INCOMPATIBLE);
 for(const k of keys)change(s,k,id?{id,...settings(params)}:null,undo);
 if(undo&&Object.keys(undo).length)s.undo=undo;
 return keys.length;
}
export function removeDesign(s,id){
 s.designs=s.designs.filter(d=>d.id!==id);
 for(const [key,p] of Object.entries(s.slots))if(p.id===id)delete s.slots[key];
 for(const [key,p] of Object.entries(s.undo||{}))if(p?.id===id)s.undo[key]=null;
}
export function undoLast(s){
 const entries=Object.entries(s.undo||{});
 for(const [key,prev] of entries){
  if(prev)s.slots[key]={...prev};else delete s.slots[key];
 }
 s.undo=null;return entries.length;
}
// Draw without replacement. At a bag boundary choose unseen designs on the
// current bot first, including the equipment kept by "fill empty only".
export function distribute(s,bots,cover,fill,rng=Math.random){
 if(!s.designs.length)throw Error('Importa al menos una imagen.');
 const pool=bots?s.designs.filter(d=>!d.animated):s.designs;
 if(!pool.length)throw Error(INCOMPATIBLE);
 const undo={},pick=list=>list[Math.floor(rng()*list.length)],draws=[];
 let bag=[],start=0;
 for(let actor=bots?1:0;actor<=(bots?BOTS:0);actor++){
  const used=new Map();
  const count=(d,n)=>used.set(d,(used.get(d)||0)+n);
  if(fill)for(const kind of TYPES){
   const p=s.slots[keyOf(actor,kind)];if(p)count(p.id,1);
  }
  for(const kind of TYPES){
   const key=keyOf(actor,kind);
   if(fill&&s.slots[key])continue;
   if(!bag.length){bag=pool.slice();start=draws.length;}
   const unseen=bag.filter(d=>!used.get(d.id));
   let d=pick(unseen.length?unseen:bag);
   // A bot with existing wraps may already own the last design in this
   // round. Trade with an earlier draw in that same round when possible.
   let trade;
   if(!unseen.length&&fill&&used.size<pool.length){
    for(let i=draws.length-1;i>=start;i--){
     const prev=draws[i];
     if(prev.used===used||used.get(prev.d.id))continue;
     const alternatives=bag.filter(t=>!prev.used.get(t.id));
     if(alternatives.length){d=pick(alternatives);trade=prev;break;}
    }
   }
   bag.splice(bag.indexOf(d),1);
   if(trade){
    trade.count(trade.d.id,-1);trade.count(d.id,1);
    [trade.d,d]=[d,trade.d];
   }
   count(d.id,1);draws.push({key,d,used,count});
  }
 }
 for(const {key,d} of draws){
  const mode=cover==='random'?(rng()<.5?'classic':'full'):cover;
  change(s,key,{id:d.id,...settings(d.preset),cover:mode},undo);
 }
 if(Object.keys(undo).length)s.undo=undo;
 return draws.length;
}
