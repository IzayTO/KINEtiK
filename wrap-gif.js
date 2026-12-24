// GIF87a / 89a raster reader. Indexed blocks stay compressed. A single reduced
// surface and (only for disposal 3) its previous state are kept in CPU memory.
const steps=[8,8,4,2],starts=[0,4,2,1];
// Only the active decoder keeps sampled palette indices, never a GPU frame bank.
const indexBudget=4*1024*1024;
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
  // Full opaque images replace the composition. A restore-previous
  // frame still needs the preceding surface even if it is opaque.
  const key=w===width&&h===height&&clear<0&&dispose!==3;
  frames.push({x,y,w,h,palette,min,data,interlace:!!(info&64),dispose,clear,end:duration,key});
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
 constructor(bytes,limit=512,cache=false){
  this.bytes=bytes;this.meta=parse(bytes);this.cache=cache;
  this.prefix=new Uint16Array(4096);this.suffix=new Uint8Array(4096);
  this.stack=new Uint8Array(4097);
  this.background=this.meta.frames[0].clear<0?this.meta.background:0;
  this.independent=this.meta.frames.every(f=>f.key);
  this.resize(limit);
 }
 resize(limit){
  const {width:w,height:h,frames}=this.meta;
  this.limit=limit;
  const [width,height]=gifSize(w,h,limit);
  if(this.width===width&&this.height===height)return false;
  this.width=width;this.height=height;
  this.cols=sampleAxis(w,width);this.rows=sampleAxis(h,height);
  this.pixels=new Uint32Array(width*height);this.rgba=new Uint8Array(this.pixels.buffer);
  this.saved=null;this.index=-1;this.time=-1;
  let used=0;
  for(const f of frames){
   f.x0=Math.ceil(f.x*width/w-.5);f.x1=Math.ceil((f.x+f.w)*width/w-.5);
   f.y0=Math.ceil(f.y*height/h-.5);f.y1=Math.ceil((f.y+f.h)*height/h-.5);
   const size=(f.x1-f.x0)*(f.y1-f.y0);
   f.cached=false;f.offset=-1;
   if(this.cache&&used+size<=indexBudget){f.offset=used;used+=size}
  }
  // One bounded pool for small loops and delta rectangles. Still validate
  // every source pixel on import, including rows omitted by downsampling.
  this.indices=used?new Uint8Array(used):null;
  return true;
 }
 // Expand LZW codes straight to retained sample positions. Even a large input
 // does not require a full-size canvas or an array of decoded frames.
 raster(f){
  const {bytes,cols,rows,width,pixels,stack,prefix,suffix,indices}=this;
  const {palette,clear,x0,x1,y0,y1}=f,save=f.offset>=0&&indices!==null;
  if(f.cached){
   let j=f.offset;
   for(let y=y0;y<y1;y++){
    let pos=y*width+x0;
    for(let x=x0;x<x1;x++,pos++){
     const index=indices[j++];
     if(index!==clear)pixels[pos]=palette[index];
    }
   }
   return;
  }
  const reset=1<<f.min,stop=reset+1,area=f.w*f.h;
  let bits=f.min+1,next=stop+1,old=-1,first=0,offset=f.data,remain=0,bucket=0,have=0;
  let written=0,col=0,line=0,pass=0,dst=rows[f.y];
  let base=dst*width,at=f.offset+(dst-y0)*(x1-x0)-x0;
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
    if(dst<0&&this.cache){
     const skip=Math.min(top,f.w-col);top-=skip;col+=skip;
    }else{
     const index=stack[--top],x=cols[f.x+col++];
     if(index!==clear&&index>=palette.length)throw bad();
     if(dst>=0&&x>=0){
      if(save)indices[at+x]=index;
      if(index!==clear)pixels[base+x]=palette[index];
     }
    }
    if(col===f.w){
     col=0;
     if(f.interlace){
      line+=steps[pass];
      while(line>=f.h&&pass<3)line=starts[++pass];
     }else line++;
     dst=rows[f.y+line];base=dst*width;at=f.offset+(dst-y0)*(x1-x0)-x0;
    }
   }
  }
  if(written!==area)throw bad();
  f.cached=save;
 }
 advance(){
  const {frames,background}=this.meta,prev=frames[this.index];
  if(!prev)this.pixels.fill(this.background);
  else if(prev.dispose===3)this.pixels.set(this.saved);
  else if(prev.dispose===2){
   const bg=prev.clear>=0?0:background;
   for(let y=prev.y0;y<prev.y1;y++)this.pixels.fill(bg,y*this.width+prev.x0,y*this.width+prev.x1);
  }
  const f=frames[++this.index];
  if(f.dispose===3){this.saved??=new Uint32Array(this.pixels.length);this.saved.set(this.pixels);}
  this.raster(f);
 }
 locate(t){
  const frames=this.meta.frames;
  let lo=0,hi=frames.length-1;
  while(lo<hi){
   const mid=(lo+hi)>>>1;
   if(frames[mid].end<=t)lo=mid+1;else hi=mid;
  }
  return lo;
 }
 frame(ms,index=this.locate(ms%this.meta.duration)){
  const {frames,duration}=this.meta;
  const t=ms%duration;
  if(index!==this.index){
   if(t<this.time||index<this.index)this.index=-1;
   // Skip obsolete independent frames on a missed deadline. Retain all
   // disposal and transparency operations for dependent rectangles.
   for(let i=index;i>this.index;i--)if(frames[i].key){
    this.index=i;this.raster(frames[i]);break;
   }
   while(this.index<index)this.advance();
  }
  this.time=t;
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
 let reader,serial=-1;
 return async ({file,limit=512,inspect,ms,token,rgba,seek})=>{
  if(file){
   reader=null;serial=token;
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(serial!==token)return null;
   reader=new GifReader(bytes,limit,!inspect);
  }
  if(!reader||serial!==token)return null;
  if(inspect)return reader.inspect();
  const start=performance.now(),{duration,frames}=reader.meta,t=ms%duration;
  const index=reader.locate(t),frame=frames[index];
  // Never replay a long delta chain just to resize. Change on a keyframe
  // or a loop boundary, keeping the original clock and compressed stream.
  if(limit!==reader.limit&&(frame.key||index===0||t<reader.time))reader.resize(limit);
  const {width,height}=reader,until=ms+(frame.end-t);
  if(index===reader.index&&!seek){
   reader.time=t;
   return {token,ms,until,rgba,unchanged:true};
  }
  const size=width*height*4;
  if(reader.independent){
   // Decode directly into the returned back buffer. The front buffer
   // remains owned by the renderer until a replacement is ready.
   if(rgba?.byteLength===size)reader.rgba=rgba;
   else if(reader.rgba?.byteLength!==size)reader.rgba=new Uint8Array(size);
   rgba=reader.rgba;
   if(reader.pixels?.buffer!==rgba.buffer)reader.pixels=new Uint32Array(rgba.buffer);
   reader.raster(frame);reader.index=index;reader.time=t;
   reader.rgba=reader.pixels=null;
  }else{
   reader.frame(ms,index);
   if(rgba?.byteLength!==size)rgba=new Uint8Array(size);
   rgba.set(reader.rgba);
  }
  return {token,ms,until,width,height,rgba,cost:performance.now()-start};
 };
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 const process=gifSession();
 self.onmessage=async e=>{
  try{
   const out=await process(e.data);
   if(!out)return;
   const buffer=out.rgba?.buffer||out.buffer;
   if(buffer)self.postMessage(out,[buffer]);else self.postMessage(out);
  }catch(error){self.postMessage({token:e.data.token,error:error.message});}
 };
}
