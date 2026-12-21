import {gifSession,gifSize} from './wrap-gif.js';
import {canvasSkin} from './wrap-paint.js';
import {LinearFilter} from './three.module.min.js';

// Module worker on Safari. The same bounded decoder also runs without workers
// in restricted environments, including a local offline install.
function channel(receive){
 let worker,process,last,closed=false;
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
   if(!closed&&last?.file)local({...last,buffer:null});
   else if(last)deliver({token:last.token,error:'No se pudo reproducir el GIF.'});
  };
 }catch{worker=null;}
 return {
  send(req){
   last=req;
   if(worker)worker.postMessage(req,req.buffer?[req.buffer]:[]);
   else local(req);
  },
  close(){closed=true;worker?.terminate();last=worker=process=null;}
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
export function animatedSkin(row,poster,limit){
 // Derive both surfaces from the logical screen. Rounding via the 512px
 // poster can otherwise leave one extra row on reduced graphics profiles.
 const width=row.sourceWidth||row.width,height=row.sourceHeight||row.height;
 const [w,h]=gifSize(width,height,limit);
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');if(!ctx)throw Error('No hay memoria para reproducir el GIF.');
 ctx.drawImage(poster,0,0,w,h);
 const asset=canvasSkin(c,width/height);
 asset.movie={ctx,file:row.blob,limit};asset.texture.generateMipmaps=false;
 asset.texture.minFilter=LinearFilter;
 return asset;
}
const STEP=1000/15;
export class GifPlayback{
 constructor(onFrame,onError){
  this.onFrame=onFrame;this.onError=onError;this.generation=0;
 }
 stop(){
  this.generation++;this.ch?.close();this.ch=null;this.pending=false;
  this.asset=this.buffer=null;
 }
 tick(asset,now){
  if(!asset?.movie){if(this.asset)this.stop();return;}
  const changed=this.asset!==asset;
  if(changed){
   this.asset=asset;this.generation++;this.due=this.origin=now;
   this.pending=false;this.buffer=null;
   this.ch??=channel(data=>this.receive(data));
  }
  if(this.pending||now+.01<this.due||asset.movie.failed)return;
  this.pending=true;this.due=now+STEP;
  const req={token:this.generation,ms:now-this.origin,buffer:this.buffer};
  this.buffer=null;
  if(changed){req.file=asset.movie.file;req.limit=asset.movie.limit;}
  try{this.ch.send(req);}catch(e){this.receive({token:req.token,error:e.message});}
 }
 receive({token,buffer,unchanged,error}){
  if(token!==this.generation||!this.asset)return;
  this.pending=false;
  const {texture,movie}=this.asset,canvas=texture.image;
  try{
   if(error)throw Error(error);
   if(buffer&&!unchanged){
    movie.ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer),canvas.width,canvas.height),0,0);
    texture.needsUpdate=true;this.onFrame?.();
   }
   this.buffer=buffer;
  }catch(e){movie.failed=true;this.onError?.(e);}
 }
}
