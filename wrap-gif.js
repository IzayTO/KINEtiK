// GIF87a / 89a raster reader. Indexed blocks stay compressed. A single reduced
// surface and (only for disposal 3) its previous state are kept in CPU memory.
const bad=()=>Error('El GIF está dañado o incompleto.');
const durationError=()=>Error('El GIF supera los 5 segundos. Elige un bucle más corto.');
function parse(bytes){
 let offset=0;
 const skip=n=>{const at=offset;offset+=n;if(offset>bytes.length)throw bad();return at;};
 const byte=()=>bytes[skip(1)],word=()=>byte()+(byte()<<8);
 function blocks(){for(let n=byte();n;n=byte())skip(n);}
 function colors(flags){
  if(!(flags&128))return null;
  const n=2<<(flags&7),raw=new Uint8Array(n*4);
  for(let i=0;i<n*4;i+=4){raw[i]=byte();raw[i+1]=byte();raw[i+2]=byte();raw[i+3]=255;}
  return new Uint32Array(raw.buffer);
 }
 const signature=String.fromCharCode(...bytes.subarray(skip(6),6));
 if(signature!=='GIF89a'&&signature!=='GIF87a')throw bad();
 const width=word(),height=word(),flags=byte(),bg=byte();skip(1);
 if(!width||!height||width*height>64000000)throw bad();
 const global=colors(flags),frames=[];
 let duration=0,delay=100,clear=-1,dispose=0;
 for(;;){
  const op=byte();
  if(op===59)break;
  if(op===33){
   if(byte()===249){
    if(byte()!==4)throw bad();
    const bits=byte();dispose=(bits>>2)&7;delay=word()*10||100;
    const index=byte();clear=bits&1?index:-1;
    if(byte()!==0)throw bad();
   }else blocks();
   continue;
  }
  if(op!==44)throw bad();
  const x=word(),y=word(),w=word(),h=word(),info=byte();
  if(!w||!h||x+w>width||y+h>height)throw bad();
  const palette=colors(info)||global,min=byte(),data=offset;
  if(!palette||min<2||min>8)throw bad();
  duration+=delay;if(duration>5000)throw durationError();
  blocks();
  frames.push({x,y,w,h,palette,min,data,interlace:!!(info&64),dispose,clear,end:duration});
  delay=100;dispose=0;clear=-1;
 }
 if(!frames.length)throw bad();
 return {width,height,frames,duration,background:global?.[bg]??0};
}
export function gifSize(w,h,limit=512){
 const k=Math.min(1,Math.min(limit,512)/Math.max(w,h));
 return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))];
}
function sampleAxis(n,d){
 const map=new Int32Array(n);map.fill(-1);
 for(let i=0;i<d;i++)map[Math.floor((i+.5)*n/d)]=i;
 return map;
}
export class GifReader{
 constructor(bytes,limit=512){
  const meta=parse(bytes);this.bytes=bytes;this.meta=meta;
  [this.width,this.height]=gifSize(meta.width,meta.height,limit);
  this.cols=sampleAxis(meta.width,this.width);this.rows=sampleAxis(meta.height,this.height);
  this.pixels=new Uint32Array(this.width*this.height);
  this.prefix=new Uint16Array(4096);this.suffix=new Uint8Array(4096);
  this.stack=new Uint8Array(4097);this.index=-1;this.time=-1;
  this.background=meta.frames[0].clear<0?meta.background:0;
 }
 // Expand LZW codes straight to retained sample positions. Even a large input
 // does not require a full-size canvas or an array of decoded frames.
 raster(f){
  const {bytes,cols,rows,width,pixels,stack,prefix,suffix}=this;
  const reset=1<<f.min,stop=reset+1,area=f.w*f.h;
  let bits=f.min+1,next=stop+1,old=-1,first=0,offset=f.data,remain=0,bucket=0,have=0;
  let written=0,col=0,line=0,pass=0,dst=rows[f.y];
  const steps=[8,8,4,2],starts=[0,4,2,1];
  for(;;){
   while(have<bits){
    if(!remain){remain=bytes[offset++];if(!remain)throw bad();}
    bucket|=bytes[offset++]<<have;have+=8;remain--;
   }
   const key=bucket&((1<<bits)-1);bucket>>>=bits;have-=bits;
   if(key===reset){bits=f.min+1;next=stop+1;old=-1;continue;}
   if(key===stop)break;
   if(key>next||(old<0&&key>=reset))throw bad();
   let code=key,top=0;
   if(code===next){stack[top++]=first;code=old;}
   while(code>=reset){
    if(code>=next||top>=4096)throw bad();
    stack[top++]=suffix[code];code=prefix[code];
   }
   stack[top++]=first=code;
   if(old>=0&&next<4096){
    prefix[next]=old;suffix[next++]=first;
    if(next===(1<<bits)&&bits<12)bits++;
   }
   old=key;written+=top;if(written>area)throw bad();
   while(top){
    const index=stack[--top];
    if(index!==f.clear){
     if(index>=f.palette.length)throw bad();
     if(dst>=0){const x=cols[f.x+col];if(x>=0)pixels[dst*width+x]=f.palette[index];}
    }
    if(++col===f.w){
     col=0;
     if(f.interlace){
      line+=steps[pass];
      while(line>=f.h&&pass<3)line=starts[++pass];
     }else line++;
     dst=rows[f.y+line];
    }
   }
  }
  if(written!==area)throw bad();
 }
 advance(){
  const {frames,background}=this.meta,prev=frames[this.index];
  if(!prev)this.pixels.fill(this.background);
  else if(prev.dispose===3)this.pixels.set(this.saved);
  else if(prev.dispose===2){
   const x0=Math.max(0,Math.ceil(prev.x*this.width/this.meta.width-.5));
   const x1=Math.ceil((prev.x+prev.w)*this.width/this.meta.width-.5);
   for(let j=prev.y;j<prev.y+prev.h;j++){
    const y=this.rows[j];if(y>=0)this.pixels.fill(prev.clear>=0?0:background,y*this.width+x0,y*this.width+x1);
   }
  }
  const f=frames[++this.index];
  if(f.dispose===3){this.saved??=new Uint32Array(this.pixels.length);this.saved.set(this.pixels);}
  this.raster(f);
 }
 frame(ms){
  const t=ms%this.meta.duration,frames=this.meta.frames;
  if(t<this.time)this.index=-1;
  this.time=t;
  while(this.index<0||frames[this.index].end<=t)this.advance();
  return this.pixels;
 }
 inspect(){
  const first=this.frame(0).slice();
  while(this.index+1<this.meta.frames.length)this.advance();
  return {width:this.width,height:this.height,sourceWidth:this.meta.width,sourceHeight:this.meta.height,
   buffer:first.buffer,duration:this.meta.duration,animated:this.meta.frames.length>1};
 }
}
// A single worker receives requests from the active playback only. It has
// no interval of its own, so a paused game cannot leave a running animation.
export function gifSession(){
 let reader,last=-1,serial=-1;
 return async ({file,limit,inspect,ms,token,buffer})=>{
  if(file){
   reader=null;last=-1;serial=token;
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(serial!==token)return null;
   reader=new GifReader(bytes,limit);
  }
  if(!reader||serial!==token)return null;
  if(inspect)return reader.inspect();
  const pixels=reader.frame(ms);
  if(reader.index===last)return {token,buffer,unchanged:true};
  last=reader.index;
  if(buffer?.byteLength!==pixels.byteLength)buffer=new ArrayBuffer(pixels.byteLength);
  new Uint32Array(buffer).set(pixels);
  return {token,buffer};
 };
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 const process=gifSession();
 self.onmessage=async e=>{
  try{
   const out=await process(e.data);
   if(out)self.postMessage(out,out.buffer?[out.buffer]:[]);
  }catch(error){self.postMessage({token:e.data.token,error:error.message});}
 };
}
