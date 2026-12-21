// Decode local raster files only. Drop EXIF and flatten animated images on import.
const decodeError=()=>Error('No se pudo leer la imagen. Elige un PNG, JPEG o WebP válido.');
export async function sourceImage(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{
  await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(decodeError());im.src=url;});
  if(!im.naturalWidth||!im.naturalHeight)throw decodeError();
  return im;
 }finally{URL.revokeObjectURL(url);}
}
export function scaled(im,limit,square=false){
 const c=document.createElement('canvas'),ratio=Math.min(1,limit/Math.max(im.naturalWidth,im.naturalHeight));
 c.width=square?limit:Math.max(1,Math.round(im.naturalWidth*ratio));
 c.height=square?limit:Math.max(1,Math.round(im.naturalHeight*ratio));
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
export async function packImage(file,backup=false){
 if(!file?.size||file.size>32*1024*1024)throw Error('Elige una imagen de hasta 32 MB.');
 if(!await isRaster(file))throw decodeError();
 const im=await sourceImage(file);
 try{
  const w=im.naturalWidth,h=im.naturalHeight;
  if(w*h>64000000||backup&&Math.max(w,h)>512)throw Error('Las dimensiones de la imagen exceden el límite.');
  const canvas=scaled(im,512),width=canvas.width,height=canvas.height;
  // Keep one canonical lossless bitmap, so restore never recompresses a JPEG twice.
  const thumb=await encode(scaled(im,128),'image/webp');
  const blob=await encode(canvas);
  const bytes=await blob.arrayBuffer();
  let id;
  if(globalThis.crypto?.subtle){
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   id=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
  }else{
   let a=2166136261,b=5381;for(const n of new Uint8Array(bytes)){a=Math.imul(a^n,16777619);b=(Math.imul(b,33)^n)>>>0;}
   id='p'+(a>>>0).toString(16)+'-'+b.toString(16)+'-'+bytes.byteLength;
  }
  return {id,blob,thumb,width,height};
 }finally{im.removeAttribute('src');}
}
export function toData(blob){
 return new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(decodeError());r.readAsDataURL(blob);
 });
}
export function fromData(url){
 if(typeof url!=='string'||url.length>1800000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(url))throw decodeError();
 const data=atob(url.slice(url.indexOf(',')+1)),a=new Uint8Array(data.length);
 for(let i=0;i<data.length;i++)a[i]=data.charCodeAt(i);
 return new Blob([a],{type:'image/png'});
}
