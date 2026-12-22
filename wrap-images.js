import {inspectGif} from './wrap-motion.js';
// Animated files never go through the browser's continuously running image decoder.
const decodeError=()=>Error('No se pudo leer la imagen. Elige un PNG, JPEG, WebP o GIF válido.');
export async function sourceImage(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{
  await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(decodeError());im.src=url;});
  if(!im.naturalWidth||!im.naturalHeight)throw decodeError();
  return im;
 }finally{URL.revokeObjectURL(url);}
}
export function scaled(im,limit,square=false){
 const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
 const c=document.createElement('canvas'),ratio=Math.min(1,limit/Math.max(w,h));
 c.width=square?limit:Math.max(1,Math.round(w*ratio));
 c.height=square?limit:Math.max(1,Math.round(h*ratio));
 const ctx=c.getContext('2d');if(!ctx)throw Error('Memoria de imagen insuficiente.');
 ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,c.width,c.height);return c;
}
async function encode(canvas,type='image/png'){
 try{return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(decodeError()),type,.92));}
 finally{canvas.width=canvas.height=1;}
}
async function isRaster(blob){
 const b=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 return b[0]===255&&b[1]===216&&b[2]===255||
  b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71||
  String.fromCharCode(...b.slice(0,4),...b.slice(8,12))==='RIFFWEBP';
}
export async function imageKey(blob,legacy=false){
  const bytes=await blob.arrayBuffer();
  let id;
  if(!legacy&&globalThis.crypto?.subtle){
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   id=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
  }else{
   let a=2166136261,b=5381;for(const n of new Uint8Array(bytes)){a=Math.imul(a^n,16777619);b=(Math.imul(b,33)^n)>>>0;}
   id='p'+(a>>>0).toString(16)+'-'+b.toString(16)+'-'+bytes.byteLength;
  }
  return id;
}
async function packed(blob,thumb,width,height,extra={}){
  return {id:await imageKey(blob),blob,thumb,width,height,...extra};
}
async function packGif(file){
 const {buffer,width,height,sourceWidth,sourceHeight,duration,animated}=await inspectGif(file);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 try{
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Memoria de imagen insuficiente.');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer),width,height),0,0);
  const thumb=await encode(scaled(canvas,128),'image/webp');
  if(!animated)return packed(await encode(canvas),thumb,width,height);
  // Store just the original compressed stream plus a static gallery poster.
  return packed(file.slice(0,file.size,'image/gif'),thumb,width,height,{animated:true,duration,sourceWidth,sourceHeight});
 }finally{canvas.width=canvas.height=1;}
}
export async function packImage(file,backup=false){
 if(!file?.size||file.size>32*1024*1024)throw Error('Elige una imagen de hasta 32 MB.');
 const sig=String.fromCharCode(...new Uint8Array(await file.slice(0,6).arrayBuffer()));
 if(sig==='GIF87a'||sig==='GIF89a')return packGif(file);
 if(!await isRaster(file))throw decodeError();
 if(backup&&file.type==='image/png'){
  const h=new DataView(await file.slice(0,24).arrayBuffer());
  if(h.byteLength<24||h.getUint32(0)!==0x89504e47||h.getUint32(4)!==0x0d0a1a0a||
   h.getUint32(12)!==0x49484452||Math.max(h.getUint32(16),h.getUint32(20))>512)throw decodeError();
 }
 const im=await sourceImage(file);
 try{
  const w=im.naturalWidth,h=im.naturalHeight;
  if(w*h>64000000||backup&&Math.max(w,h)>512)throw Error('Las dimensiones de la imagen exceden el límite.');
  if(backup&&file.type==='image/png')return packed(file,await encode(scaled(im,128),'image/webp'),w,h);
  const canvas=scaled(im,512),width=canvas.width,height=canvas.height;
  // Keep one canonical lossless bitmap, so restore never recompresses a JPEG twice.
  const thumb=await encode(scaled(im,128),'image/webp');
  const blob=await encode(canvas);
  return packed(blob,thumb,width,height);
 }finally{im.removeAttribute('src');}
}
export function toData(blob){
 return new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(decodeError());r.readAsDataURL(blob);
 });
}
export function fromData(url){
 const match=typeof url==='string'&&/^data:image\/(png|gif);base64,/.exec(url);
 if(!match||url.length>(match[1]==='gif'?44739270:1800000))throw decodeError();
 const raw=url.slice(match[0].length);
 if(!raw||/[^a-zA-Z0-9+/=]/.test(raw))throw decodeError();
 let data;
 try{data=atob(raw);}catch{throw decodeError();}
 const a=new Uint8Array(data.length);
 for(let i=0;i<data.length;i++)a[i]=data.charCodeAt(i);
 return new Blob([a],{type:'image/'+match[1]});
}
