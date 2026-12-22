import {INCOMPATIBLE,fresh,settings,nameOf,TYPES,BOTS,keyOf} from './wrap-state.js';
import {packImage,toData,fromData,imageKey} from './wrap-images.js';
const invalid=()=>Error('La colección de envoltorios está incompleta o dañada.');
const blocked=()=>Error('Almacenamiento no disponible. Revisa los permisos del sitio y el espacio libre.');
const describe=e=>e?.name==='QuotaExceededError'?Error('Espacio insuficiente. Se conservó la colección anterior.'):e;
const uid=()=>globalThis.crypto?.randomUUID?.()||'w'+Date.now().toString(36)+Math.random().toString(36).slice(2);
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(x);
const refs=s=>new Set(s.designs.map(d=>d.image));
const slotNames=new Set(Array.from({length:BOTS+1},(_,i)=>TYPES.map(k=>keyOf(i,k))).flat());
// Still a normal JSON configuration. Each image gets one line so Safari can
// read it from a File slice, without holding the whole base64 gallery as JS text.
const start='{"wrapLab":{"version":1,"images":[\n';
export async function readConfigFile(file){
 if(await file.slice(0,start.length).text()!==start){
  // Plain JSON, including legacy configurations and re-formatted backups.
  if(file.size>84*1024*1024)throw Error('Archivo demasiado grande. Usa el respaldo original sin reformatear.');
  return JSON.parse(await file.text());
 }
 const images=[],chunk=512*1024,maxLine=45*1024*1024;
 let pos=start.length,tail=false;
 for(let offset=pos;offset<file.size&&!tail;offset+=chunk){
  const bytes=new Uint8Array(await file.slice(offset,offset+chunk).arrayBuffer());
  let i=0;
  while(i<bytes.length){
   if(offset+i===pos&&bytes[i]===93){tail=true;break;}
   const end=bytes.indexOf(10,i);
   if(end<0)break;
   if(offset+end-pos>maxLine||offset+end<=pos)throw invalid();
   images.push(file.slice(pos,offset+end));
   pos=offset+end+1;i=end+1;
  }
  if(!tail&&offset+bytes.length-pos>maxLine)throw invalid();
 }
 if(!tail||file.size-pos>32*1024*1024)throw invalid();
 const raw=JSON.parse(start+await file.slice(pos).text());
 if(!Array.isArray(raw?.wrapLab?.images)||raw.wrapLab.images.length)throw invalid();
 raw.wrapLab.images=images;return raw;
}
function read(db,store,key){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,'readonly'),q=tx.objectStore(store).get(key);
  tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error||blocked());
 });
}
// Validate the complete portable collection before starting the single write.
function validSettings(p,slot=false){
 const canonical=settings(p);
 if(Object.keys(p).length!==Object.keys(canonical).length+Number(slot)||
  Object.keys(canonical).some(k=>p[k]!==canonical[k]))throw invalid();
}
export async function unpack(payload,decode=packImage,strict=false){
 if(payload?.version!==1||!Array.isArray(payload.designs)||!Array.isArray(payload.images)||
   !payload.slots||typeof payload.slots!=='object'||Array.isArray(payload.slots))throw invalid();
 const ids=new Set(),needed=new Set(),assets=new Map(),originals=new Map();
 const designs=payload.designs.map(d=>{
  if(!idOK(d?.id)||!idOK(d.image)||ids.has(d.id)||!d.preset)throw invalid();
  if(strict){
   if(d.name!==nameOf(d.name)||Object.keys(d).some(k=>!['id','name','image','preset','animated','duration'].includes(k)))throw invalid();
   validSettings(d.preset);
  }
  ids.add(d.id);needed.add(d.image);return {id:d.id,name:nameOf(d.name),image:d.image,preset:settings(d.preset)};
 });
 const slots={};
 for(const [k,p] of Object.entries(payload.slots)){
  if(!slotNames.has(k)||!ids.has(p?.id))throw invalid();
  if(strict)validSettings(p,true);
  slots[k]={id:p.id,...settings(p)};
 }
 if(needed.size!==payload.images.length)throw invalid();
 for(const [index,line] of payload.images.entries()){
  let entry=line;
  if(line instanceof Blob){
   const text=await line.text(),comma=index<payload.images.length-1;
   if(text.endsWith(',')!==comma)throw invalid();
   entry=JSON.parse(comma?text.slice(0,-1):text);
  }
  if(!needed.delete(entry?.id))throw invalid();
  const file=fromData(entry.data);
  const asset=await decode(file,true);
  if(strict){
   if(Object.keys(entry).length!==2||(file.type==='image/gif')!==!!asset.animated)throw invalid();
   const key=entry.id.startsWith('p')?await imageKey(file,true):asset.id;
   if(key!==entry.id)throw invalid();
  }
  originals.set(entry.id,asset.id);assets.set(asset.id,asset);
 }
 const animated=new Set();
 for(const [i,d] of designs.entries()){
  d.image=originals.get(d.image);
  const asset=assets.get(d.image);
  const raw=payload.designs[i];
  if(strict&&(raw.animated!==asset.animated||raw.duration!==asset.duration))throw invalid();
  if(asset.animated){d.animated=true;d.duration=asset.duration;animated.add(d.id);}
 }
 // The decoded file, never the user-supplied JSON flags, establishes eligibility.
 for(const [key,p] of Object.entries(slots))
  if(!key.startsWith('0:')&&animated.has(p.id))throw Error(INCOMPATIBLE);
 return {designs,slots,assets};
}
export function mergeBackup(state,{designs,slots}){
 const remap=new Map();
 for(const item of designs){
  const found=state.designs.find(d=>d.id===item.id);
  if(found?.image===item.image){Object.assign(found,item);continue;}
  const id=found?uid():item.id;remap.set(item.id,id);
  state.designs.push({...item,id});
 }
 for(const [key,p] of Object.entries(slots))state.slots[key]={...p,id:remap.get(p.id)||p.id};
 state.undo=null;
}
// Backups merge without overwriting local names or presets. Match each
// distinct design at most once, even when an intentional copy is identical.
export function combineWraps(state,{designs,slots}){
 const used=new Set(),byId=new Map(state.designs.map(d=>[d.id,d])),remap=new Map();
 const signature=d=>JSON.stringify([d.image,d.name,settings(d.preset)]);
 const groups=new Map();
 for(const d of state.designs){
  const key=signature(d);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(d.id);
 }
 for(const d of designs){
  if(byId.has(d.id)&&signature(byId.get(d.id))===signature(d)){
   used.add(d.id);remap.set(d.id,d.id);
  }
 }
 for(const d of designs){
  if(remap.has(d.id))continue;
  const list=groups.get(signature(d));
  while(list?.length&&used.has(list[list.length-1]))list.pop();
  let id=list?.pop();
  if(!id){
   id=byId.has(d.id)?uid():d.id;
   state.designs.push({...d,id});byId.set(id,d);
  }
  used.add(id);remap.set(d.id,id);
 }
 for(const [key,p] of Object.entries(slots))state.slots[key]={...p,id:remap.get(p.id)};
 state.undo=null;
}
export class WrapLibrary{
 constructor(){
  this.state=fresh();this.listeners=new Set();this.queue=Promise.resolve();
  this.ready=this.open().catch(e=>{this.error=e;return false;});
 }
 async open(){
  if(!globalThis.indexedDB)throw blocked();
  this.db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('kinetik-wrap-lab',1);
   q.onupgradeneeded=()=>{q.result.createObjectStore('images');q.result.createObjectStore('meta');};
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||blocked());q.onblocked=()=>reject(blocked());
  });
  this.db.onversionchange=()=>{this.db.close();this.error=blocked();};
  this.state=await read(this.db,'meta','collection')||fresh();
  this.notify();return true;
 }
 notify(){for(const fn of this.listeners)try{fn();}catch(e){console.error(e);}}
 subscribe(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
 async check(){if(!await this.ready||this.error)throw this.error||blocked();}
 async image(id){
  await this.check();
  const row=await read(this.db,'images',id);
  if(!row?.blob||!row?.thumb)throw invalid();return row;
 }
 // Metadata, new blobs and deletion of last references commit or roll back together.
 edit(fn,assets=new Map()){
  const job=this.queue.then(async()=>{
   await this.check();
   const previous=this.state,next=JSON.parse(JSON.stringify(previous));
   const result=fn(next),before=refs(previous),after=refs(next);
   next.revision++;
   await new Promise((resolve,reject)=>{
    const tx=this.db.transaction(['meta','images'],'readwrite');
    const data=tx.objectStore('images'),meta=tx.objectStore('meta'),version=meta.get('collection');
    let failure;
    tx.oncomplete=resolve;tx.onabort=()=>reject(describe(failure||tx.error||blocked()));
    version.onsuccess=()=>{
     try{
      if((version.result?.revision||0)!==previous.revision)throw Error('Hay cambios en otra pestaña. Vuelve a cargar el juego.');
      for(const id of after)if(!before.has(id)){
       if(!assets.has(id))throw invalid();
       data.put(assets.get(id),id);
      }
      for(const id of before)if(!after.has(id))data.delete(id);
      meta.put(next,'collection');
     }catch(e){failure=e;tx.abort();}
    };
   });
   this.state=next;this.notify();return result;
  });
  this.queue=job.catch(()=>{});return job;
 }
 async create(file,name){
  await this.check();const asset=await packImage(file);
  return this.edit(s=>{
   const id=uid();s.designs.push({id,name:nameOf(name),image:asset.id,preset:settings(),...(asset.animated?{animated:true,duration:asset.duration}:{})});return id;
  },new Map([[asset.id,asset]]));
 }
 duplicate(id,params){
  return this.edit(s=>{
   const d=s.designs.find(x=>x.id===id);if(!d)throw invalid();
   const copy={...d,id:uid(),name:d.name.slice(0,32)+' · copia',preset:settings(params)};
   s.designs.push(copy);return copy.id;
  });
 }
 async portable(snapshot){
  await this.check();await this.queue;
  const {designs,slots}=this.state,ids=Array.from(new Set(designs.map(d=>d.image)));
  const pieces=[start];
  for(const [i,id] of ids.entries()){
   const {blob}=await this.image(id);
   pieces.push(new Blob([JSON.stringify({id,data:await toData(blob)}),i+1===ids.length?'\n':',\n']));
  }
  pieces.push('],"designs":',JSON.stringify(designs),',"slots":',JSON.stringify(slots),'},',
   JSON.stringify({...snapshot,formatVersion:2}).slice(1));
  return new Blob(pieces,{type:'application/json'});
 }
 async exportWraps(){
  return this.portable({application:'KINETIK_WRAPS'});
 }
 async importWraps(file,approve=()=>true){
  await this.check();await this.queue;
  const revision=this.state.revision;
  const raw=await readConfigFile(file);
  if(raw?.application!=='KINETIK_WRAPS'||raw.formatVersion!==2||Object.keys(raw).length!==3||
   !raw.wrapLab||Object.keys(raw.wrapLab).length!==4)throw invalid();
  const decoded=await unpack(raw.wrapLab,packImage,true);
  if(!approve(decoded.designs.length,Object.keys(decoded.slots).length))return false;
  return this.edit(s=>{
   if(s.revision!==revision)throw Error('La colección cambió. Vuelve a importar el archivo.');
   combineWraps(s,decoded);return true;
  },decoded.assets);
 }
 async restore(payload){
  await this.check();const decoded=await unpack(payload);
  return this.edit(s=>mergeBackup(s,decoded),decoded.assets);
 }
}
export const wraps=new WrapLibrary();
