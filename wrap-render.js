import * as T from './three.module.min.js';
import {wraps} from './wrap-library.js';
import {BOTS} from './wrap-state.js';
import {animatedSkin,GifPlayback} from './wrap-motion.js';
import {scaled,sourceImage} from './wrap-images.js';
import {chartModel,charts,mapping,vertical} from './wrap-map.js';
import {paintMaterial,armInk,canvasSkin} from './wrap-paint.js';
import {compactWeapon} from './soldier.js';
import {itemGeometry} from './field-models.js';
import {PROJECTILE_LIMIT} from './ordnance.js';

const MAX_ACTORS=BOTS+1;
export function compactShape(kind){
 return vertical.has(kind)||kind==='rocket'?itemGeometry(kind).clone():compactWeapon(kind);
}
function layerSize(profile,n){
 return Math.min(profile===.5?128:profile===.75?192:256,n>36?128:n>20?192:256);
}
// Texture array slots are shared by all equipment using a source. The capacity
// is bounded by visible hands and the existing projectile pool, not gallery size.
class LayerCache{
 constructor(){this.slots=new Map();this.stamp=0;this.uniform={value:null};}
 configure(profile,refs){
  const capacity=Math.min(refs.size,MAX_ACTORS+PROJECTILE_LIMIT);
  const size=layerSize(profile,capacity);
  if(this.capacity!==capacity||this.size!==size){
   this.dispose();this.capacity=capacity;this.size=size;
  }else for(const [id,row] of this.slots)if(!refs.has(id)||row.failed)this.slots.delete(id);
 }
 allocate(){
  const size=this.size;
  const tex=new T.DataArrayTexture(new Uint8Array(size*size*4*this.capacity),size,size,this.capacity);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
  tex.name='WRAP LAB · Mundo';this.uniform.value=tex;
 }
 get(id){
  const curr=this.slots.get(id);
  if(curr){curr.stamp=this.stamp;return curr.ready?curr:null;}
  if(!this.capacity)return null;
  if(!this.uniform.value)this.allocate();
  let next=0;
  if(this.slots.size>=this.capacity){
   let oldest=null;
   for(const row of this.slots.values())if(row.stamp<this.stamp&&(!oldest||row.stamp<oldest.stamp))oldest=row;
   if(!oldest)return null;
   this.slots.delete(oldest.id);next=oldest.index;
  }else{
   const used=new Set();for(const row of this.slots.values())used.add(row.index);
   while(used.has(next))next++;
  }
  const task={stamp:this.stamp,id,index:next,ready:false};this.slots.set(id,task);
  this.fill(task).catch(err=>{
   if(this.slots.get(id)===task){task.failed=true;console.warn('WRAP LAB',err);}
  });
  return null;
 }
 async fill(task){
  const {id,index}=task;
  const asset=await wraps.image(id);
  if(this.slots.get(id)!==task)return;
  const im=await sourceImage(asset.animated?asset.thumb:asset.blob);
  if(this.slots.get(id)!==task)return;
  const tex=this.uniform.value,n=this.size,c=scaled(im,n,true);
  const pixels=c.getContext('2d').getImageData(0,0,n,n);
  tex.image.data.set(pixels.data,index*n*n*4);
  c.width=c.height=1;
  tex.addLayerUpdate(index);tex.needsUpdate=true;
  task.aspect=(asset.sourceWidth||asset.width)/(asset.sourceHeight||asset.height);task.ready=true;
 }
 dispose(){this.slots.clear();this.uniform.value?.dispose();this.uniform.value=null;}
}
export function batchChart(geometry,kind,count,compact=true,unit=1){
 const frames=charts(kind,[{geometry}],compact,unit);
 for(const name of ['kwRowX','kwRowY'])geometry.setAttribute(name,
  new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage));
 return {frames,keys:new Map(),g:geometry};
}
function bind(chart,index,assignment,layer,flash){
 const {kwRowX:x,kwRowY:y}=chart.g.attributes;
 const p=assignment?.params;
 if(!layer){if(x.getW(index)!==0){x.setW(index,0);x.needsUpdate=true;}return;}
 let t=chart.keys.get(p);
 if(!t){t=mapping(chart.frames[p.cover],p,layer.aspect);chart.keys.set(p,t);}
 const addr=(layer.index+1)*(p.cover==='classic'?1:-1),gain=p.shine+4*flash;
 if(x.getW(index)===addr&&y.getW(index)===gain&&x.getX(index)===Math.fround(t.a)&&x.getY(index)===Math.fround(t.b)&&
    x.getZ(index)===Math.fround(t.c)&&y.getX(index)===Math.fround(t.d)&&y.getY(index)===Math.fround(t.e)&&y.getZ(index)===Math.fround(t.f))return;
 x.setXYZW(index,t.a,t.b,t.c,addr);y.setXYZW(index,t.d,t.e,t.f,gain);
 x.needsUpdate=y.needsUpdate=true;
}
export class WrapRender{
 constructor(view){
  this.playback=new GifPlayback(null,err=>console.warn('WRAP LAB',err));
  this.view=view;this.layers=new LayerCache();this.groups=new Map();this.profile=1;
  this.assignments=[];this.rack=new Map();this.textures=new Map();this.disposed=false;
  this.material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  paintMaterial(this.material,this.layers.uniform,true);
  for(const model of view.models)this.prepare(model.kind,model.item||model.root,model);
  for(const [kind,node] of Object.entries(view.field.handItems))this.prepare(kind,node);
  this.unsubscribe=wraps.subscribe(()=>this.sync());
  this.sync();
 }
 prepare(kind,root,model){
  const chart=chartModel(model,kind,root,this.view.restingWeaponParts);
  const byMaterial=new Map(),inks=[];
  for(const {node} of chart.items){
   const original=node.material;
   let material=byMaterial.get(original);
   if(!material){
    // Shared finishes also clothe gloves. Isolate just the weapon's materials.
    material=original===this.view.models.finish?original.clone():original;
    byMaterial.set(original,material);inks.push(paintMaterial(material,{value:null}));
   }
   node.material=material;
  }
  this.rack.set(kind,{root,frames:chart.frames,inks,active:null});
 }
 setProfile(q){if(this.profile===q)return;this.profile=q;this.sync();}
 sync(){
  this.playback.stop();this.activeRack=this.activeHand=null;
  const {slots,designs}=wraps.state;
  const animated=new Set(designs.filter(d=>d.animated).map(d=>d.id));
  const byId=new Map(designs.map(d=>[d.id,d.image])),refs=new Set(),personal=new Set(),equipped=new Set();
  this.assignments=Array.from({length:MAX_ACTORS},()=>Object.create(null));
  for(const [key,params] of Object.entries(slots)){
   const [id,kind]=key.split(':'),image=byId.get(params.id);
   if(!image||!this.assignments[id]||id!=='0'&&animated.has(params.id))continue;
   this.assignments[id][kind]={params,image};
   refs.add(image);equipped.add(kind);if(id==='0')personal.add(image);
  }
  const limit=this.profile===.5?256:this.profile===.75?384:512;
  for(const [id,t] of this.textures)if(!personal.has(id)||limit!==t.limit||t.failed){
   this.textures.delete(id);t.ready?.dispose();
  }
  this.limit=limit;this.layers.configure(this.profile,refs);
  for(const entry of this.rack.values()){
   entry.active=null;for(const u of entry.inks)armInk(u,null,null,null);
  }
  for(const [kind,group] of this.groups){
   group.chart.keys.clear();group.mesh.visible=false;
   if(!equipped.has(kind==='dummy'?'grenade':kind)){this.drop(group);this.groups.delete(kind);}
  }
 }
 // Only allocate the compact geometry once its first visible carrier needs it.
 group(kind){
  if(!this.groups.has(kind)){
   const g=compactShape(kind),size=MAX_ACTORS+(vertical.has(kind)?PROJECTILE_LIMIT:0);
   const chart=batchChart(g,kind,size),mesh=new T.InstancedMesh(g,this.material,size);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name='WRAP LAB / '+kind;
   mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;mesh.userData.soldier=true;
   if(this.view.thermal?.ready)this.view.thermal.prepareMaterial(this.material);
   this.groups.set(kind,{mesh,chart});this.view.scene.add(mesh);
  }
  return this.groups.get(kind);
 }
 async loadHand(task){
  const data=await wraps.image(task.id);
  if(this.textures.get(task.id)!==task)return;
  const im=await sourceImage(data.animated?data.thumb:data.blob);
  if(this.textures.get(task.id)!==task)return;
  task.ready=data.animated?animatedSkin(data,im,task.limit):canvasSkin(scaled(im,task.limit),data.width/data.height);
 }
 begin(){
  this.layers.stamp++;
  for(const group of this.groups.values())group.mesh.count=0;
 }
 hand(kind){
  const rack=this.rack.get(kind),slot=this.assignments[0][kind==='dummy'?'grenade':kind];
  if(!slot||!rack)return;
  this.activeRack=rack;
  let task=this.textures.get(slot.image);
  if(!task){
   task={id:slot.image,limit:this.limit};this.textures.set(slot.image,task);
   this.loadHand(task).catch(err=>{task.failed=true;console.warn('WRAP LAB',err);});
  }
  if(task.ready){
   this.bindHand(rack,slot,task.ready);
   return task.ready;
  }
 }
 bindHand(rack,slot,asset){
  if(rack.active===slot&&rack.textureId===asset.texture.id)return;
  for(const u of rack.inks)armInk(u,rack.frames,slot.params,asset);
  rack.active=slot;rack.textureId=asset.texture.id;
 }
 submit(actor,kind,matrix,flash=0){
  const id=actor.designId??actor.id;
  const slot=this.assignments[id]?.[kind==='dummy'?'grenade':kind];
  if(!slot)return false;
  const layer=this.layers.get(slot.image);if(!layer)return false;
  const {mesh,chart}=this.group(kind);
  if(mesh.count>=mesh.instanceMatrix.count)return false;
  bind(chart,mesh.count,slot,layer,flash);mesh.setMatrixAt(mesh.count++,matrix);return true;
 }
 portrait(chart,index,actor,kind){
  const slot=this.assignments[actor.designId??actor.id]?.[kind];
  bind(chart,index,slot,slot?this.layers.get(slot.image):null,0);
 }
 end(){
  for(const {mesh} of this.groups.values()){
   mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
  }
  const view=this.view;this.activeRack=this.activeHand=null;
  if(view.field.hand.visible){
   for(const [kind,entry] of this.rack)if(vertical.has(kind)||kind==='rocket'){
    if(entry.root.visible)this.activeHand=this.hand(kind);
   }
  }else this.activeHand=this.hand(view.models[view.selectedModel]?.kind);
 }
 animate(now){
  const v=this.view;
  const visible=v.match?.player?.alive&&!v.match.remote?.engaged&&v.gunScene.visible&&(!v.scoped||v.cantedScope);
  if(this.playback.tick(visible?this.activeHand:null,now)){
   this.bindHand(this.activeRack,this.activeRack.active,this.activeHand);
  }
 }
 drop({mesh}){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();}
 dispose(){
  this.playback.stop();this.activeRack=this.activeHand=null;this.unsubscribe();this.disposed=true;
  for(const g of this.groups.values())this.drop(g);
  this.groups.clear();this.layers.dispose();this.material.dispose();
  for(const t of this.textures.values())t.ready?.dispose();
  this.textures.clear();this.rack.clear();
 }
}
