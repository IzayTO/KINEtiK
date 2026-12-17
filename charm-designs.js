import {deal,tileCode,unpack} from './charm-collection.js';
import {validLED,CUTOUT} from './led-opacity.js';
import {BOTS,sameDesign} from './visor-designs.js';

export const COLS=40, ROWS=20, CELLS=COLS*ROWS;
// 0 is an opaque unlit LED. RGB colours occupy 1 through 0x1000000.
export {CUTOUT};
export const CHARMS=Object.freeze({
 knife:'FILO',rifle:'K-09 · Rifle',shotgun:'S-07 · Escopeta',pistol:'P-12 · Pistola',
 sniper:'L-04 · Francotirador',grenade:'Granada',molotov:'Molotov',gas:'N-09 · Gas',
 antidote:'Antídoto',rocket:'R-12 · Lanzador',
 revolver:'R-01 · Revólver',crossbow:'B-09 · Ballesta',flamer:'F-06 · Lanzallamas',singularity:'SNG-09 · Singularity'
});
export const WEAPON_KEYS=Object.keys(CHARMS);
export const MAX_JSON=5*1024*1024;
const KEY='kinetik-charms-v1', kinds=WEAPON_KEYS.length;
// Reserve room in a portable backup for every actor's loadout, even with full RGB designs.
const MAX_PRESETS=192;
const accents=[0x8cd9be,0x6fddca,0xf5b566,0x73cffa,0xbb9afa,0xb3e373,0xff895a,0xd9e769,0x5fe8db,0xe8a675,0xf8b65c,0x4fdacc,0xf57b4d,0xba89ff];
function designKey(actor,weapon){
 const index=WEAPON_KEYS.indexOf(weapon);
 if(!Number.isInteger(actor)||actor<0||actor>BOTS||index<0)throw Error('Arma o personaje desconocido.');
 return actor*kinds+index;
}
function validatePixels(pixels,count=CELLS){
 if(!(Array.isArray(pixels)||pixels instanceof Uint32Array)||pixels.length!==count)throw Error('Cantidad de LED incorrecta para el tamaño del diseño.');
 for(const value of pixels)if(!validLED(value))throw Error('El diseño contiene un color LED inválido.');
 return Uint32Array.from(pixels);
}
function supportedSize(data){
 return (data.columns===COLS&&data.rows===ROWS)||(data.columns===24&&data.rows===10);
}
function readDesign(data,pixels){
 const source=validatePixels(pixels,data.rows*data.columns);
 if(data.columns===COLS)return source;
 const result=new Uint32Array(CELLS);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)
  result[y*COLS+x]=source[Math.floor((y+.5)*data.rows/ROWS)*data.columns+Math.floor((x+.5)*data.columns/COLS)];
 return result;
}
const originals=accents.map((accent,index)=>{
 const pixels=new Uint32Array(CELLS);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
  const sx=Math.floor((x+.5)*24/COLS),sy=Math.floor((y+.5)*10/ROWS);
  const mid=Math.abs((sx+index*2)%12-6);
  const line=Math.abs(sy-(2+mid))<1.2;
  pixels[y*COLS+x]=1+(line?accent:(sx+sy+index)%9<2?0x233a42:0x152931);
 }
 return pixels;
});
export function defaultCharm(weapon){return originals[designKey(0,weapon)].slice();}
export class CharmLibrary{
 constructor(storage){
  this.designs=new Map();this.names=new Map();this.presets=new Map();this.undoBatch=null;
  this.listeners=new Set();this.lastSaved=true;
  try{
   this.storage=storage===undefined?globalThis.localStorage:storage;
   const data=this.storage?.getItem(KEY);if(data)Object.assign(this,this.decode(data));
  }catch{this.lastSaved=false;}
 }
 get(actor,weapon){const key=designKey(actor,weapon);return (this.designs.get(key)||originals[key%kinds]).slice();}
 // Stable identity for batch uploads without exposing mutable LED arrays.
 tileId(key){return tileCode(this.designs.get(key)||originals[key%kinds]);}
 equipped(actor,weapon){
  const key=designKey(actor,weapon),pixels=this.designs.get(key);
  if(!pixels)return {name:'',custom:false};
  const preferred=this.names.get(key);
  if(this.presets.has(preferred)&&sameDesign(this.presets.get(preferred),pixels))return {name:preferred,custom:true};
  for(const [name,p] of this.presets)if(p===pixels||sameDesign(p,pixels))return {name,custom:true};
  return {name:'',custom:true};
 }
 subscribe(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
 notify(keys){for(const fn of this.listeners)fn(keys);}
 slots(scope,actor,weapon,recipients=[]){
  designKey(actor,weapon);
  const bots=Array.from({length:BOTS},(_,i)=>i+1);
  const arsenal=id=>WEAPON_KEYS.map(w=>designKey(id,w));
  switch(scope){
   case 'slot':return [designKey(actor,weapon)];
   case 'mine':return arsenal(0);
   case 'kind':return bots.map(id=>designKey(id,weapon));
   case 'throw':return bots.flatMap(id=>['grenade','molotov','gas'].map(w=>designKey(id,w)));
   case 'bot':if(actor>0)return arsenal(actor);break;
   case 'all':return bots.flatMap(arsenal);
   case 'custom':return Array.from(new Set(recipients),id=>designKey(id,weapon));
  }
  throw Error('Selecciona un bot válido.');
 }
 // Each transaction changes only explicit slots, never mutates preset arrays
 // and publishes a single batch after building the entire assignment.
 commit(plan,mass){
  const before=new Map();
  for(const [key,next]of plan){
   const pixels=this.designs.get(key),name=this.names.get(key);
   if(name===next.name&&(pixels===next.pixels||(pixels&&next.pixels&&sameDesign(pixels,next.pixels))))continue;
   before.set(key,{pixels,name});
   if(next.pixels)this.designs.set(key,next.pixels);else this.designs.delete(key);
   if(next.name)this.names.set(key,next.name);else this.names.delete(key);
  }
  if(!before.size)return {count:0,saved:this.lastSaved};
  if(mass)this.undoBatch=before;
  else if(this.undoBatch){
   // Later manual edits take priority over an older bulk undo.
   for(const key of before.keys())this.undoBatch.delete(key);
   if(!this.undoBatch.size)this.undoBatch=null;
  }
  const saved=this.save();
  const keys=[...before.keys()];this.notify(keys);
  return {count:keys.length,saved,keys};
 }
 assign(scope,actor,weapon,pixels,{name,empty=false,recipients=[]}={}){
  const slots=this.slots(scope,actor,weapon,recipients);
  if(!slots.length)throw Error('Selecciona al menos un personaje.');
  let design=validatePixels(pixels);
  if(name&&this.presets.has(name)&&sameDesign(design,this.presets.get(name)))design=this.presets.get(name);
  else name=undefined;
  const plan=new Map();
  for(const key of slots){
   if(empty&&this.designs.has(key))continue;
   plan.set(key,{name,pixels:!name&&sameDesign(design,originals[key%kinds])?undefined:design});
  }
  return this.commit(plan,slots.length>1);
 }
 apply(actors,weapon,pixels){
  return this.assign('custom',0,weapon,pixels,{recipients:actors}).saved;
 }
 randomize(empty=false,rng=Math.random){
  const hands=[];
  for(let actor=1;actor<=BOTS;actor++){
   const slots=[],locked=[];
   for(const key of this.slots('bot',actor,WEAPON_KEYS[0])){
    if(empty&&this.designs.has(key))locked.push({pixels:this.designs.get(key),name:this.names.get(key)});
    else slots.push(key);
   }
   hands.push({slots,locked});
  }
  return this.commit(deal(this.presets,hands,rng),true);
 }
 undoMass(){
  if(!this.undoBatch)return {count:0,saved:this.lastSaved};
  const plan=this.undoBatch;this.undoBatch=null;
  return this.commit(plan,false);
 }
 savePreset(name,pixels){
  name=name.trim();
  if(!name||name.length>64)throw Error('Escribe un nombre de hasta 64 caracteres.');
  if(!this.presets.has(name)&&this.presets.size>=MAX_PRESETS)throw Error('La colección está llena. Exporta y retira algún diseño para hacer espacio.');
  this.presets.set(name,validatePixels(pixels));
  return this.save();
 }
 getPreset(name){return this.presets.get(name)?.slice();}
 removePreset(name){this.presets.delete(name);return this.save();}
 // The portable v1 format stays readable by older clients. Only local
 // storage uses indexed tiles, including a one-step undo across restarts.
 pack(){
  const table=new Map();
  function ref(p){
   if(!p)return -1;
   const code=tileCode(p);
   if(!table.has(code))table.set(code,table.size);
   return table.get(code);
  }
  const presets=Array.from(this.presets,([name,p])=>[name,ref(p)]);
  const designs=Array.from(this.designs,([key,p])=>[key,ref(p),this.names.get(key)]);
  const undo=Array.from(this.undoBatch||[],([key,v])=>[key,ref(v.pixels),v.name]);
  return JSON.stringify({format:'kinetik-llaveros',version:2,weapons:WEAPON_KEYS,columns:COLS,rows:ROWS,tiles:[...table.keys()],designs,presets,undo});
 }
 save(){try{this.storage.setItem(KEY,this.pack());return this.lastSaved=true;}catch{return this.lastSaved=false;}}
 export(){
  return JSON.stringify({format:'kinetik-llaveros',version:1,columns:COLS,rows:ROWS,
   designs:Array.from(this.designs,([key,pixels])=>({actor:Math.floor(key/kinds),weapon:WEAPON_KEYS[key%kinds],pixels:Array.from(pixels),preset:this.names.get(key)})),
   presets:Array.from(this.presets,([name,pixels])=>({name,pixels:Array.from(pixels)}))});
 }
 decode(text){
  if(typeof text!=='string'||text.length>MAX_JSON)throw Error('El archivo de llaveros es demasiado grande.');
  const data=JSON.parse(text),limit=(BOTS+1)*kinds;
  if(data?.format!=='kinetik-llaveros'||![1,2].includes(data.version)||!supportedSize(data)||
     !Array.isArray(data.designs)||data.designs.length>limit)throw Error('Se esperaba una colección de llaveros KINEtiK.');
  if(data.presets!==undefined&&(!Array.isArray(data.presets)||data.presets.length>MAX_PRESETS))throw Error('La colección de diseños es inválida.');
  const packed=data.version===2,designs=new Map(),names=new Map(),presets=new Map(),undo=new Map();
  if(packed&&(!Array.isArray(data.tiles)||data.tiles.length>MAX_PRESETS+2*limit||!Array.isArray(data.undo)||data.undo.length>limit))throw Error('Índice de llaveros inválido.');
  // The original packed format had ten columns and no weapon header.
  // Translate *both* active and undo references before expanding the stride.
  const stored=packed?(data.weapons===undefined?WEAPON_KEYS.slice(0,10):data.weapons):WEAPON_KEYS;
  if(!Array.isArray(stored)||!stored.length||stored.length>kinds||new Set(stored).size!==stored.length||!stored.every(k=>WEAPON_KEYS.includes(k)))throw Error('Arsenal de llaveros inválido.');
  function translate(id){
   if(!Number.isInteger(id)||id<0)throw Error('Índice de llavero inválido.');
   return designKey(Math.floor(id/stored.length),stored[id%stored.length]);
  }
  const tiles=packed?data.tiles.map(code=>readDesign(data,unpack(code,data.rows*data.columns))):[];
  function tile(i){
   if(!Number.isInteger(i)||!tiles[i])throw Error('Referencia de llavero inválida.');
   return tiles[i];
  }
  function label(name){
   if(typeof name!=='string'||!name.trim()||name!==name.trim()||name.length>64)throw Error('Nombre de diseño inválido.');
   return name;
  }
  for(const item of data.presets??[]){
   const name=label(packed?item[0]:item?.name);
   if(presets.has(name))throw Error('Nombre de diseño duplicado.');
   presets.set(name,packed?tile(item[1]):readDesign(data,item.pixels));
  }
  function check(key,map){
   if(!Number.isInteger(key)||key<0||key>=limit||map.has(key))throw Error('Espacio de llavero inválido o duplicado.');
  }
  for(const entry of data.designs){
   const key=packed?translate(entry[0]):designKey(entry?.actor,entry?.weapon);
   check(key,designs);
   const name=packed?entry[2]:entry.preset;
   if(name!=null)names.set(key,label(name));
   const p=packed?tile(entry[1]):readDesign(data,entry.pixels);
   designs.set(key,presets.has(name)&&sameDesign(presets.get(name),p)?presets.get(name):p);
  }
  if(packed)for(const [oldKey,id,name]of data.undo){
   const key=translate(oldKey);
   check(key,undo);
   undo.set(key,{pixels:id===-1?undefined:tile(id),name:name==null?undefined:label(name)});
  }
  return {designs,names,presets,undoBatch:undo.size?undo:null};
 }
 import(text){Object.assign(this,this.decode(text));const saved=this.save();this.notify(null);return saved;}
}
export const charms=new CharmLibrary();

export function floodCharm(pixels,x,y,color,mirror=false){
 const visit=(sx,sy)=>{
  const start=sy*COLS+sx,old=pixels[start];if(old===color)return;
  const queue=[start];pixels[start]=color;
  const push=i=>{if(pixels[i]===old){pixels[i]=color;queue.push(i);}};
  while(queue.length){
   const i=queue.pop(),col=i%COLS;
   if(col)push(i-1);if(col<COLS-1)push(i+1);
   if(i>=COLS)push(i-COLS);if(i<CELLS-COLS)push(i+COLS);
  }
 };
 visit(x,y);if(mirror)visit(COLS-1-x,y);
}
export function encodeCharm(pixels){
 return JSON.stringify({format:'kinetik-llavero',version:1,columns:COLS,rows:ROWS,pixels:Array.from(validatePixels(pixels))});
}
export function decodeCharm(data){
 if(!['kinetik-llavero','pixel-led-panel'].includes(data?.format)||data.version!==1||!supportedSize(data))throw Error('El diseño debe ser un llavero KINEtiK de 40 × 20.');
 return readDesign(data,data.pixels);
}
