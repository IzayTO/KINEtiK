import {gifSession} from './wrap-gif.js';
import {DataTexture,Texture,LinearFilter,RepeatWrapping,SRGBColorSpace} from './three.module.min.js';

// One active decoder, one request in flight. A module worker keeps LZW off
// the game thread. If it cannot start, use the same decoder locally.
function channel(receive){
 let worker,process,last,source,closed=false;
 const deliver=data=>{if(!closed&&data)receive(data);};
 const local=req=>{
  process??=gifSession();
  process(req).then(deliver,e=>deliver({token:req.token,error:e.message}));
 };
 try{
  worker=new Worker(new URL('./wrap-gif.js',import.meta.url),{type:'module'});
  worker.onmessage=e=>deliver(e.data);
  worker.onerror=e=>{
   e.preventDefault();worker?.terminate();worker=null;
   if(!closed&&last)local({...last,file:source,rgba:null});
  };
 }catch{worker=null;}
 return {
  send(req){
   if(req.file)source=req.file;
   last=req;
   if(!worker){local(req);return}
   if(req.rgba)worker.postMessage(req,[req.rgba.buffer]);
   else worker.postMessage(req);
  },
  get local(){return !worker},
  close(){closed=true;worker?.terminate();last=source=worker=process=null;}
 };
}
export function inspectGif(file){
 return new Promise((resolve,reject)=>{
  const ch=channel(result=>{
   ch.close();if(result.error)reject(Error(result.error));else resolve(result);
  });
  try{ch.send({file,limit:512,inspect:true,token:0});}catch(e){ch.close();reject(e);}
 });
}
function configure(tex){
 tex.colorSpace=SRGBColorSpace;tex.name='WRAP LAB · GIF';
 tex.wrapS=tex.wrapT=RepeatWrapping;
 tex.minFilter=tex.magFilter=LinearFilter;tex.generateMipmaps=false;
 tex.needsUpdate=true;
 return tex;
}
export function animatedSkin(row,poster,limit){
 const width=row.sourceWidth||row.width,height=row.sourceHeight||row.height;
 // Keep only the gallery poster until the first decoded frame is due.
 const texture=configure(new Texture(poster));
 return {texture,aspect:width/height,movie:{file:row.blob,limit},
  dispose(){
   this.texture.dispose();
   const c=this.movie.crop;
   if(c){c.width=c.height=1;this.movie.crop=this.movie.ctx=this.movie.image=null}
  }};
}
function present(asset,frame){
 const {width,height,rgba}=frame,tex=asset.texture;
 if(!tex.isDataTexture||tex.image.width!==width||tex.image.height!==height){
  // WebGL immutable storage must be replaced when the dimensions change.
  asset.texture=configure(new DataTexture(rgba,width,height));
  tex.dispose();return null;
 }
 const back=tex.image.data;
 tex.image.data=rgba;tex.needsUpdate=true;
 return back;
}

const sides=[256,384,512],rates=[15,20,30];
// Measure actual display callbacks, including the cost of the previous GPU
// upload. Fall quickly under load, require sustained headroom to go back up.
class MotionBudget{
 constructor(){this.level=1;this.recover=3;this.reset()}
 reset(){
  this.frames=this.elapsed=this.slow=this.good=this.bad=0;
  this.decodes=this.expensive=0;
 }
 sample(dt){
  if(dt<=0||dt>250){this.reset();return}
  this.frames++;this.elapsed+=dt;
  if(dt>24)this.slow++;
  if(this.elapsed<995)return;
  const mean=this.elapsed/this.frames,slow=this.slow/this.frames;
  const heavy=this.decodes>=4&&this.expensive>this.decodes*.25;
  const strained=mean>19.6||slow>.14||heavy;
  this.bad=strained?this.bad+1:0;
  this.good=mean<17.8&&slow<.045&&!heavy?this.good+1:0;
  if(this.level>0&&(mean>24||slow>.28||this.bad>=2)){
   this.level--;this.recover=Math.min(16,this.recover+4);
   this.good=this.bad=0;
  }else if(this.level<2&&this.good>=this.recover){
   this.level++;this.good=this.bad=0;
  }
  this.frames=this.elapsed=this.slow=this.decodes=this.expensive=0;
 }
 get interval(){return 1000/rates[this.level]}
 limit(movie){return Math.min(sides[this.level],movie.limit)}
}
export class GifPlayback{
 constructor(onFrame,onError){
  this.onFrame=onFrame;this.onError=onError;this.generation=0;
  this.budget=new MotionBudget();
 }
 stop(){
  this.generation++;this.ch?.close();this.ch=null;
  this.asset=this.ready=null;this.budget.reset();
 }
 send(ms,rgba,file,seek=false){
  // Exact centisecond boundaries can land a few ulps early at 30 Hz.
  if(Math.abs(ms-Math.round(ms))<1e-6)ms=Math.round(ms);
  const limit=this.budget.limit(this.asset.movie);
  const req={token:this.generation,ms,rgba,limit,file,seek};
  try{this.ch.send(req)}catch(e){this.receive({token:req.token,error:e.message})}
 }
 receive(data){
  if(data.token!==this.generation||!this.asset)return;
  if(data.error){
   this.asset.movie.failed=true;this.stop();this.onError?.(Error(data.error));return;
  }
  if(data.cost!==undefined){
   this.budget.decodes++;
   if(data.cost>(this.ch.local?4:this.budget.interval*.68))this.budget.expensive++;
  }
  this.ready=data;
 }
 tick(asset,now){
  if(!asset?.movie||asset.movie.failed){if(this.asset)this.stop();return false}
  if(this.asset!==asset){
   this.asset=asset;this.generation++;this.ready=null;this.origin=null;this.seeking=false;
   this.previous=now;this.budget.reset();
   this.ch??=channel(data=>this.receive(data));
   this.send(0,null,asset.movie.file);return false;
  }
  const dt=now-this.previous;this.previous=now;
  this.budget.sample(dt);
  const frame=this.ready;
  if(!frame)return false;
  this.origin??=now;
  const elapsed=now-this.origin;
  if(elapsed+.05<frame.ms)return false;
  this.ready=null;
  // Use absolute GIF time. No drift from RAF quantisation, no backlog
  // after the tactical panel, and no repeated uploads of held frames.
  const cap=this.budget.interval;
  if(!this.seeking&&elapsed-frame.ms>cap*1.5&&elapsed>=frame.until){
   // A late preview may have been decoded but never displayed. Force
   // the seek even if the new loop happens to land on that same frame.
   this.seeking=true;this.send(elapsed,frame.rgba,null,true);return false;
  }
  this.seeking=false;
  let back=frame.rgba;
  if(!frame.unchanged){
   back=present(asset,frame);
   this.onFrame?.();
  }
  // Decode at most one frame ahead. Only a retired buffer goes back to
  // the worker. The current texture remains valid even on context restore.
  // A very short loop may alias with a sampling interval. If nothing
  // changed, wait for the next source boundary instead of the same phase.
  const next=Math.max(frame.until,frame.unchanged?0:frame.ms+cap,elapsed);
  this.send(next,back);
  return !frame.unchanged;
 }
}
