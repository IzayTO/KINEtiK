import * as T from './three.module.min.js';
import {previewModel} from './charm-preview.js';
import {compactShape} from './wrap-render.js';
import {paintMaterial,armInk} from './wrap-paint.js';
import {charts,mapping} from './wrap-map.js';

const clamp=T.MathUtils.clamp;
// One finger moves the subject, two fingers translate and scale it together.
export function gesture(canvas,move){
 const pointers=new Map();
 function metrics(){
  const [a,b]=pointers.values();
  return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(6,Math.hypot(a[0]-b[0],a[1]-b[1]))]:[...a,1];
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0||pointers.size>=2)return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
 };
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const [x,y,r]=metrics();pointers.set(e.pointerId,[e.clientX,e.clientY]);
  const [a,b,s]=metrics();move(a-x,b-y,s/r);
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
 canvas.onwheel=e=>{e.preventDefault();move(0,0,Math.exp(-clamp(e.deltaY,-100,100)*.002));};
 return ()=>pointers.clear();
}
// Map the very same chart as the 3D shader to a draggable 2D crop.
export function drawCrop(canvas,frame,p,asset,motionOnly=false){
 if(!asset||!frame){canvas.width=canvas.height=1;return;}
 const w=frame.width,h=frame.height,W=Math.round(480*Math.min(1,w/h)),H=Math.round(480*Math.min(1,h/w));
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 const ctx=canvas.getContext('2d'),{movie,texture}=asset;
 let im=texture.image;
 const iw=im.width,ih=im.height;
 // Only the visible crop needs a CanvasImageSource. The game and the
 // preview shader sample the same top-down RGBA data directly.
 if(movie&&texture.isDataTexture){
  if(!movie.crop||movie.crop.width!==iw||movie.crop.height!==ih){
   movie.crop??=document.createElement('canvas');movie.crop.width=iw;movie.crop.height=ih;
   movie.ctx=movie.crop.getContext('2d');
   if(!movie.ctx)return;
   movie.image=movie.ctx.createImageData(iw,ih);movie.version=-1;motionOnly=false;
  }
  if(!movie.ctx)return;
  if(movie.version!==texture.version||movie.textureId!==texture.id){
   movie.image.data.set(im.data);movie.ctx.putImageData(movie.image,0,0);movie.version=texture.version;movie.textureId=texture.id;
  }
  im=movie.crop;
 }
 let transform=motionOnly&&movie?.transform;
 if(!transform){
  const {a,b,c,d,e,f}=mapping(frame,p,asset.aspect),x=frame.cx-w/2,y=frame.cy+h/2;
  transform=new DOMMatrix([a*w*iw/W,-d*w*ih/W,-b*h*iw/H,e*h*ih/H,(a*x+b*y+c)*iw,(1-d*x-e*y-f)*ih]).inverse();
  if(movie)movie.transform=transform;
 }
 ctx.clearRect(0,0,W,H);ctx.save();
 if(p.fit==='repeat'){
  const pattern=ctx.createPattern(im,'repeat');
  pattern.setTransform(transform);ctx.fillStyle=pattern;ctx.fillRect(0,0,W,H);
 }else{
  ctx.setTransform(transform);ctx.drawImage(im,0,0);
 }
 ctx.restore();
}
export function moveCrop(canvas,frame,p,asset,dx,dy,scale){
 p.zoom=clamp(p.zoom*scale,1,6);
 const {sx,sy}=mapping(frame,p,asset.aspect);
 const angle=p.turn*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const du=dx*frame.width/canvas.clientWidth,dv=-dy*frame.height/canvas.clientHeight;
 if(sx>1e-6)p.x=clamp(p.x+(c*du-s*dv)/sx,-1,1);
 if(sy>1e-6)p.y=clamp(p.y+(s*du+c*dv)/sy,-1,1);
}
export class WrapPreview{
 constructor(canvas,invalidate){
  this.canvas=canvas;this.invalidate=invalidate;
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  this.renderer.setPixelRatio(Math.min(1.5,globalThis.devicePixelRatio||1));
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(30,1,.006,18);
  this.scene.add(new T.HemisphereLight(0xfbfcff,0xb2b4ba,1.78));
  const key=new T.DirectionalLight(0xfff8ec,2.22),rim=new T.DirectionalLight(0xd6e6ff,1.08);
  key.position.set(-3,4,-1);rim.position.set(2,1,3);this.scene.add(key,rim);
  this.bounds=new T.Box3();this.center=new T.Vector3();this.size=new T.Vector3();
  this.mats=new Map();this.maps=new Map();this.geos=new Map();this.inks=[];
  this.clearDrag=gesture(canvas,(dx,dy,scale)=>{
   this.yaw-=dx*.012;this.pitch=clamp(this.pitch+dy*.011,-1.55,1.55);this.zoomBy(scale);
  });
 }
 zoomBy(factor){this.zoom=clamp(this.zoom*factor,.45,4.5);this.invalidate();}
 reset(){
  this.yaw=(this.bot&&this.kind==='knife'?1:-1)*1.46;
  this.pitch=this.kind==='crossbow'?.44:.13;this.zoom=1;this.invalidate();
 }
 select(view,kind,bot){
  if(this.model&&this.kind===kind&&this.bot===bot)return;
  this.release();this.bot=bot;this.kind=kind;
  if(bot){
   const geometry=compactShape(kind);
   this.frames=charts(kind,[{geometry}],true);
   this.model=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));
  }else{
   this.model=previewModel(view,kind);this.frames=view.wraps.rack.get(kind).frames;
  }
  this.scene.add(this.model);this.model.updateMatrixWorld(true);this.bounds.makeEmpty();
  const box=new T.Box3();
  this.model.traverse(node=>{
   if(!node.geometry||!node.material)return;
   // Each renderer registers disposal callbacks. Share immutable CPU arrays
   // and texture sources, but never register the preview on live game objects.
   const g=node.geometry,src=node.material;
   if(!this.geos.has(g)){
    const proxy=bot?g:new T.BufferGeometry().setIndex(g.index);
    if(!bot){
     for(const [name,a] of Object.entries(g.attributes))proxy.setAttribute(name,a);
     for(const part of g.groups)proxy.addGroup(part.start,part.count,part.materialIndex);
     proxy.setDrawRange(g.drawRange.start,g.drawRange.count);
    }
    this.geos.set(g,proxy);
   }
   node.geometry=this.geos.get(g);
   if(!this.mats.has(src)){
    const m=bot?src:src.clone();
    if(src.map){
     if(!this.maps.has(src.map))this.maps.set(src.map,src.map.clone());
     m.map=this.maps.get(src.map);
    }
    this.mats.set(src,m);
    if(g.attributes.wrapPoint)this.inks.push(paintMaterial(m,{value:null}));
   }
   node.material=this.mats.get(src);
   if(!g.attributes.wrapPoint)return;
   if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
   this.bounds.union(box.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld));
  });
  this.bounds.getCenter(this.center);this.bounds.getSize(this.size);this.reset();
 }
 draw(params,asset,motionOnly=false){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
  if(!w||!h||!this.model)return;
  if(motionOnly&&this.bound===asset?.texture.id&&this.w===w&&this.h===h){
   this.renderer.render(this.scene,this.camera);return;
  }
  for(const ink of this.inks)armInk(ink,this.frames,params,asset);
  this.bound=asset?.texture.id;
  if(this.w!==w||this.h!==h){
   this.w=w;this.h=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  const v=this.size,span=Math.max((v.z+v.x*.18)/this.camera.aspect,v.y+v.x*(this.kind==='crossbow'?.51:.18),v.x*.63);
  const distance=span*2.32/this.zoom+v.x*.22,cos=Math.cos(this.pitch);
  this.camera.position.set(Math.sin(this.yaw)*cos,Math.sin(this.pitch),Math.cos(this.yaw)*cos)
   .multiplyScalar(distance).add(this.center);
  this.camera.lookAt(this.center);this.renderer.render(this.scene,this.camera);
 }
 release(){
  this.clearDrag();this.model?.removeFromParent();this.model=null;
  for(const pool of [this.geos,this.mats,this.maps]){
   for(const object of pool.values())object.dispose();
   pool.clear();
  }
  this.inks.length=0;this.renderer.renderLists.dispose();
 }
 dispose(){
  this.release();this.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss();
 }
}
