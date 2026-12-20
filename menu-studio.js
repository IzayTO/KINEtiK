import {buildTerminal} from './terminal-finish.js';
import {buildYard,isNodo} from './nodo-finish.js';
import {diskURL} from './galaxy-core.js';
import {buildGalaxy} from './galaxy-view.js';
import {buildCabin} from './stratos-view.js';
import {LAMPS} from './environment.js';
import * as T from './three.module.min.js';
import {HelmetPreview} from './visor-preview.js';
import {visors} from './visor-designs.js';
import {rackIcons} from './field-hud.js';
import {charms,CHARMS,COLS,ROWS,WEAPON_KEYS} from './charm-designs.js';
import {ledAlpha,ledRGB} from './led-opacity.js';
import {PALETTE} from './level.js';
import {WorldView} from './render.js';

const byId=id=>document.getElementById(id);
const modes={
 lab:['special','M6 12 24 3l18 9v23l-18 10L6 35ZM6 12l18 10 18-10M24 22v23'],
 training:['single special','M9 44v-8q0-8 9-10a9 9 0 1 1 12 0q9 2 9 10v8ZM18 34h12m-6-6v12'],
 gun:['single special','M6 38h10V28h10V18h10V8M26 8h10v10M8 22 22 8M8 13V8h5M23 41h18V23'],
 ffa:['single','M9 25a15 15 0 1 1 30 0l-4 7-6 1v6H19v-6l-6-1ZM16 22l5 2m6 0 5-2M22 29h4'],
 tdm:['team','M6 36 18 6l12 6-4 10-11-5m27 19L30 6l-12 6 4 10 11-5M17 36l7 6 7-6'],
 ctf:['team','M12 40V7q7-6 16 0 5 4 12 0l-4 15q-6 3-12-1-5-4-12 0M5 41q14 6 29 0'],
 confirmed:['team','M15 7l14 3 3 5-5 23-5 3-13-4-2-4 5-22ZM16 16l8 2m-9 4 7 2m10-11 7 5-3 22-6 4'],
 domination:['team','M4 36h40M10 34V18l6-4 6 4v16m3 0V8l6-4 6 4v26M7 40h34']
};
function ink(canvas,pixels,cols,rows,off){
 canvas.width=cols;canvas.height=rows;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(cols,rows);
 pixels.forEach((code,i)=>{const rgb=ledRGB(code,off),at=4*i;
  image.data[at]=rgb>>16;image.data[at+1]=(rgb>>8)&255;image.data[at+2]=rgb&255;image.data[at+3]=ledAlpha(code);});
 ctx.putImageData(image,0,0);
}
function exhibit(scene){
 const stand=new T.Group();scene.add(stand);
 const metal=new T.MeshStandardMaterial({color:0x36383b,metalness:.35,roughness:.42});
 const gold=new T.MeshBasicMaterial({color:0xffca24});
 for(const side of [-1,1]){
  const y=side<0?-.25:.32;
  const shell=new T.Mesh(new T.CylinderGeometry(.244,.272,.026,32,1,true),metal);shell.position.y=y;stand.add(shell);
  const lip=new T.Mesh(new T.RingGeometry(.207,.244,48),metal);lip.material.side=T.DoubleSide;lip.rotation.x=-Math.PI/2;lip.position.y=y-side*.012;stand.add(lip);
  for(let i=0;i<3;i++){
   const ring=new T.Mesh(new T.TorusGeometry(.215,.0034,5,28,Math.PI*.61),gold);
   ring.rotation.set(Math.PI/2,0,i*Math.PI*2/3);ring.position.y=y-side*.015;stand.add(ring);
  }
 }
 return stand;
}
// Make catalog stills once with the actual level geometry, using the exhibit renderer.
function arenaImage(renderer,level,id,disk){
 const airport=id==='airport',scene=new T.Scene(),materials={};
 for(const [k,color] of Object.entries({...PALETTE,...level.palette}))materials[k]=new T.MeshLambertMaterial({color,flatShading:true});
 const architecture={scene,level,materials,renderer,shootables:[]};
 WorldView.prototype.buildArchitecture.call(architecture);WorldView.prototype.buildSigns.call(architecture);
 scene.background=new T.Color(airport?0x81909c:0x42454a);scene.fog=new T.Fog(scene.background,48,140);
 scene.add(new T.HemisphereLight(0xe8ebf3,0x716141,1.35));
 const sun=new T.DirectionalLight(0xffdea8,2.2);sun.position.set(-10,17,-7);scene.add(sun);
 let yard;
 if(level.orbital){yard=buildGalaxy(architecture,disk);}else if(level.airliner){yard=buildCabin(architecture,'dawn',true);}else if(isNodo(level)||airport){
  architecture.architecture=architecture.shootables;
  architecture.mapBackdrop=scene.children.slice();
  yard=airport?buildTerminal(architecture):buildYard(architecture,LAMPS);
  scene.background.setHex(0xa5bbc2);scene.fog.color.copy(scene.background);
  sun.position.set(-40,75,35);
 }
 const camera=new T.PerspectiveCamera(41,2.45,.1,200);
 if(level.orbital){camera.far=368;camera.fov=50;camera.updateProjectionMatrix();camera.position.set(-131,86,72);camera.lookAt(2,-3,-3);}
 else if(level.airliner){camera.fov=53;camera.updateProjectionMatrix();camera.position.set(-.64,5.39,-26.34);camera.lookAt(.15,5.1,-31.48);}
 else if(level.indoor){camera.position.set(3,2.5,28);camera.lookAt(5,1.9,14);}
 else if(airport){camera.position.set(17,5.45,-18.9);camera.lookAt(-1,4.3,29);}
 else{camera.position.set(10,3.6,29);camera.lookAt(-8,3,-13);}
 renderer.setSize(490,200,false);renderer.render(scene,camera);
 const url=renderer.domElement.toDataURL('image/jpeg',.89);
 if(yard){yard.dispose();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}
 const geometries=new Set(),mats=new Set(Object.values(materials));
 scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)mats.add(o.material);});
 for(const g of geometries)g.dispose();for(const m of mats){m.map?.dispose();m.dispose();}return url;
}
export class MenuStudio{
 constructor(makeLevel,diagnostic){
  this.makeLevel=makeLevel;this.diagnostic=diagnostic;this.dirty=true;this.images=new Map();
  this.canvas=document.createElement('canvas');this.lastDraw=-Infinity;
  this.home=byId('k-display');this.custom=document.querySelector('.k-visor-stage');
  this.cards=[...document.querySelectorAll('[data-pick-mode]')];
  for(const b of this.cards){
   const [group,path]=modes[b.dataset.pickMode];b.dataset.group=group;
   b.querySelector('i').innerHTML='<svg aria-hidden="true" viewBox="0 0 48 48"><path d="'+path+'"/></svg>';
  }
  this.filters=[...document.querySelectorAll('[data-filter]')];
  for(const b of this.filters)b.onclick=()=>{
   for(const f of this.filters)f.setAttribute('aria-pressed',String(f===b));
   for(const card of this.cards)card.hidden=b.dataset.filter!=='all'&&!card.dataset.group.split(' ').includes(b.dataset.filter);
   if(this.cards.find(c=>c.dataset.pickMode===byId('match-mode').value)?.hidden)byId('match-config').hidden=true;
  };
  this.maps=[...document.querySelectorAll('[data-arena]')];
  for(const b of this.maps)b.onclick=()=>{const s=byId('match-map');s.value=b.dataset.arena;s.dispatchEvent(new Event('change',{bubbles:true}));};
  this.tiles=new Map();
  for(const k of ['knife','grenade','molotov','gas','rifle','shotgun','pistol','sniper','antidote','rocket','revolver','crossbow','flamer','singularity']){
   const b=document.createElement('button');b.dataset.charm=k;b.setAttribute('aria-label','Editar llavero · '+CHARMS[k]);
   const icon=document.createElement('img');icon.alt='';icon.src=rackIcons[k];
   const tag=document.createElement('canvas'),name=document.createElement('b');name.textContent=CHARMS[k].split(' ·')[0];
   b.append(icon,name,tag);byId('charm-rack').append(b);this.tiles.set(k,tag);
  }
  this.refreshTiles();charms.subscribe(keys=>{
   if(!keys){this.refreshTiles();return;}
   for(const key of keys){
    if(key>=WEAPON_KEYS.length)continue;
    const kind=WEAPON_KEYS[key],canvas=this.tiles.get(kind);
    if(canvas)ink(canvas,charms.get(0,kind),COLS,ROWS,0x12191e);
   }
  });
  visors.subscribe(slot=>{if(!slot){this.head?.setDesign(visors.get(0));this.dirty=true;}});
  this.observer=new ResizeObserver(()=>{this.dirty=true;});this.observer.observe(this.home);this.observer.observe(this.custom);
 }
 refreshTiles(){for(const [k,c] of this.tiles)ink(c,charms.get(0,k),COLS,ROWS,0x12191e);}
 ensureHead(){
  if(this.head||this.failed||this.diagnostic)return;
  try{this.head=new HelmetPreview(this.canvas,()=>{this.dirty=true;});
   this.head.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));this.stand=exhibit(this.head.scene);
   this.head.setDesign(visors.get(0));
  }catch{this.failed=true;}
 }
 syncMaps(){
  this.ensureHead();
  const id=byId('match-map').value;
  for(const b of this.maps){
   const key=b.dataset.arena;
   if(key==='galaxy'&&!this.images.has(key)&&this.head){
    if(!this.loadingDisk){
     this.loadingDisk=true;const disk=new Image();
     disk.onload=()=>{
      if(!this.head)return;
      const src=arenaImage(this.head.renderer,this.makeLevel(key),key,disk);
      this.images.set(key,src);b.querySelector('img').src=src;this.head.width=0;this.dirty=true;
      if(byId('match-map').value===key)byId('map-hero').src=src;
     };
     disk.onerror=()=>{this.loadingDisk=false;};disk.src=diskURL;
    }
   }else if(!this.images.has(key)&&this.head){
    const image=arenaImage(this.head.renderer,this.makeLevel(key),key);
    this.images.set(key,image);b.querySelector('img').src=image;this.head.width=0;this.dirty=true;
   }
   b.setAttribute('aria-pressed',String(key===id));
   if(key===id){if(this.images.has(key))byId('map-hero').src=this.images.get(key);byId('map-caption').textContent=b.textContent;}
  }
 }
 frame(now){
  const home=!byId('welcome').hidden,custom=!byId('pause').hidden&&!byId('tab-personalization').hidden;
  if(!home&&!custom)return;
  const host=home?this.home:this.custom;
  if(this.canvas.parentNode!==host){host.append(this.canvas);this.dirty=true;}
  this.ensureHead();
  if(!this.head){if(this.dirty){ink(this.canvas,visors.get(0),22,8);this.canvas.className='k-flat';this.dirty=false;}return;}
  const animate=home&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!this.dirty&&(!animate||now-this.lastDraw<1000/24))return;
  this.head.camera.zoom=home?.55:2.65;this.head.camera.updateProjectionMatrix();
  this.stand.visible=home;this.head.head.rotation.set(.035,home?-.35+Math.sin(now*.00039)*.08:-.18,home?-.035:0);
  this.head.head.position.y=home&&animate?Math.sin(now*.00145)*.012:0;
  this.head.draw();this.lastDraw=now;this.dirty=false;
 }
}
