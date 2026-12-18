// STRATOS 09 | Static geometry, shared materials and a single clock for weather.
import * as T from './three.module.min.js';
import {cabinAtlas,horizon,rainFilm,falloff} from './stratos-atlas.js';
import {library,levels,lightAt} from './stratos-kit.js';
import {DECK,HALF,RUN,cabinMode,cabinDark} from './stratos09.js';
import {fuselage} from './stratos-hull.js';
import {furnish} from './stratos-cabin.js';

const bucket=z=>z< -18.45?0:z<0?1:z<17?2:3;
const temp=new T.Vector3();
const white=new T.Color();
const emptyProfile={stains:1,detail:0};
// A conservative projected box test: a ray to a mesh on the other deck
// must pierce one of the three real wells at the middle of the intervening slab.
function throughWell(p,box,flights){
 const {min:a,max:b}=box,h=DECK-.11;
 if(Math.abs(p.y-h)<.35||(p.y<h? a.y<h : b.y>h))return true;
 const t=(h-p.y)/((p.y<h?b.y:a.y)-p.y);
 const x=p.x+(a.x-p.x)*t,X=p.x+(b.x-p.x)*t,z=p.z+(a.z-p.z)*t,Z=p.z+(b.z-p.z)*t;
 for(const f of flights){
  if(Math.min(x,a.x)<=f.x+HALF+.12&&Math.max(X,b.x)>=f.x-HALF-.12&&
    Math.min(z,a.z)<=f.z+RUN/2+.12&&Math.max(Z,b.z)>=f.z-RUN/2-.12)return true;
 }
 return false;
}
function surfaces(mode,tex){
 const common={side:T.DoubleSide,vertexColors:true,forceSinglePass:true};
 const basic=(map,params)=>new T.MeshBasicMaterial({...common,map,toneMapped:false,...params});
 const wet=mode==='storm'||mode==='blackout';
 return {
  body:new T.MeshPhongMaterial({...common,map:tex.atlas,specular:0x121418,shininess:23}),
  lit:basic(tex.atlas),
  port:basic(tex.port),starboard:basic(tex.starboard),
  shadow:basic(tex.halo,{transparent:true,opacity:.49,color:0x110f16,depthWrite:false}),
  aura:basic(tex.halo,{transparent:true,blending:T.AdditiveBlending,depthWrite:false}),
  ...(wet?{rain:basic(tex.rain,{transparent:true,opacity:.65,depthWrite:false})}:{})
 };
}
// Construction also works without a DOM for structural checks of the buffers.
export function assembleCabin(level,mode,mat,preview=false){
 const root=new T.Group(),chunks=new Map(),templates=new Map(),placements=new Map(),parts=[],solid=[];
 root.name='STRATOS 09 • '+mode;
 function get(deck,z){
  const key=deck+':'+bucket(z);
  if(!chunks.has(key)){
   const base=Math.max(0,deck);
   chunks.set(key,library(mode,base).at(0,base,0));
  }
  return chunks.get(key);
 }
 function repeat(key,pose,make,far){
  if(!templates.has(key)){
   const stub=library(mode,0,true);
   make(stub);const output=stub.lib.outputs();
   if(far&&!preview){
    const low=library(mode,0,true);far(low);
    output.find(o=>o.pass==='body'&&!o.tier).distant=low.lib.outputs()[0].g;
   }
   templates.set(key,output);
  }
  const slot=key+':'+pose.lib.deck+':'+bucket(pose.m.elements[14]);
  if(!placements.has(slot))placements.set(slot,{key,poses:[]});
  placements.get(slot).poses.push(pose);
 }
 function add(mesh,name,pass,tier,distant){
  mesh.name=name+' · '+pass+' · '+tier;
  if(pass==='shadow')mesh.renderOrder=1;
  if(pass==='aura'||pass==='rain')mesh.renderOrder=2;
  if(pass==='body'&&!tier)solid.push(mesh);
  const box=(mesh.isInstancedMesh?mesh.boundingBox:mesh.geometry.boundingBox);
  parts.push({mesh,box,tier,pass,near:mesh.geometry,distant});
  root.add(mesh);
 }
 fuselage(level,get,preview);
 furnish(level,get,repeat,preview);
 for(const [key,pose] of chunks)for(const {g,pass,tier}of pose.lib.outputs()){
  add(new T.Mesh(g,mat[pass]),key,pass,tier);
 }
 for(const [id,{key,poses}]of placements){
  for(const {pass,tier,g,distant}of templates.get(key)){
   const mesh=new T.InstancedMesh(g,mat[pass],poses.length);
   for(let j=0;j<poses.length;j++){
    const pose=poses[j];mesh.setMatrixAt(j,pose.m);
    if(pass==='body'){
     temp.setFromMatrixPosition(pose.m);
     const rgb=lightAt(mode,temp.x,temp.y+1.08,temp.z,pose.lib.deck);
     mesh.setColorAt(j,white.setRGB(...rgb));
    }
   }
   mesh.computeBoundingBox();mesh.computeBoundingSphere();add(mesh,id,pass,tier,distant);
  }
 }
 root.updateMatrixWorld(true);
 return {root,parts,solid};
}
export function buildCabin(view,selected,preview=false){
 const mode=cabinMode(selected),mood=levels[mode],wet=mode==='storm'||mode==='blackout';
 const textures={atlas:cabinAtlas(),halo:falloff(),port:horizon(mode,true),starboard:horizon(mode,false)};
 if(wet)textures.rain=rainFilm();
 const mat=surfaces(mode,textures);
 const {root,parts,solid}=assembleCabin(view.level,mode,mat,preview);
 let disposed=false,profile=emptyProfile,previousFlash=-1;
 const lights=[];
 for(const scene of [view.scene,view.gunScene]){
  if(!scene)continue;
  for(const light of scene.children){
   if(!(light.isHemisphereLight||light.isDirectionalLight))continue;
   const gun=scene===view.gunScene,hemi=light.isHemisphereLight;
   if(hemi)light.groundColor.setHex(mood.ground);
   else if(!gun)light.position.set(-32,mode==='dawn'?9:37,-9);
   const intensity=Math.max(gun?.21:0,hemi?mood.hemi:mood.key);
   light.intensity=intensity;light.color.setHex(hemi?mood.sky:mood.sun);
   lights.push({light,intensity,boost:hemi?.48:.84,color:light.color.clone()});
  }
 }
 const strike=wet?new T.PointLight(0xb9d7ff,0,7.8,1.45):null;
 if(strike)root.add(strike);
 view.scene.add(root);view.mapBackdrop?.push(root);
 if(view.sky)view.sky.visible=false;
 view.scene.fog?.color.setHex(cabinDark(mode)?0x0f1522:0x706761);
 if(!preview)view.renderer?.setClearColor(view.scene.fog.color);
 view.architecture?.push(...solid);view.shootables?.push(...solid);
 const cold=new T.Color(0xc2dbff);
 function visibility(p){
  for(const {mesh,box,tier,pass,near,distant}of parts){
   if(distant){
    // Switch prebuilt buffers with hysteresis, preserving the same transforms,
    // seat count, screens, collision footprints and instanced colour attributes.
    const cutoff=profile.detail||47,delta=mesh.geometry===near?1:-1;
    mesh.geometry=box.distanceToPoint(p)>cutoff+delta?distant:near;
   }
   if(tier===2&&profile.stains<1){mesh.visible=false;continue;}
   if(tier&&profile.detail&&box.distanceToPoint(p)>profile.detail){mesh.visible=false;continue;}
   mesh.visible=throughWell(p,box,view.level.flights);
  }
 }
 function update(player){
  if(disposed)return;
  const eye=player?.isVector3?player:view.camera.position;
  visibility(eye);
  if(!wet)return;
  const weather=view.match?.weather;
  if(!weather?.cabin)return;
  // Same physics clock as the thunder. UV drift is restricted to the oval glass.
  const clock=profile.stains<.55?Math.floor(weather.clock*15)/15:weather.clock;
  textures.rain.offset.set(-clock*.48,clock*.745);
  const power=weather.flash;
  if(power===0&&previousFlash===0)return;
  previousFlash=power;
  const bolt=mode==='blackout'?weather.bolt:null;
  const source=bolt||weather.event;
  if(source)strike.position.set(Math.sign(source.x)*3.77,eye.y,source.z);
  strike.intensity=power*(bolt?bolt.local:13);
  for(const q of lights){
   q.light.color.copy(q.color).lerp(cold,power*.77);
   q.light.intensity=q.intensity+power*q.boost*(bolt?bolt.fill:1);
  }
  if(bolt){
   // The facing windows flare first in brightness, with softer reflected light opposite.
   mat.port.color.setScalar(1+power*(bolt.x<0?24:6));
   mat.starboard.color.setScalar(1+power*(bolt.x>0?24:6));
  }else for(const m of [mat.port,mat.starboard])m.color.setScalar(1+power*6);
 }
 return {root,mode,update,setProfile(p){
  profile=p||emptyProfile;
  mat.body.specular.setHex(profile.stains<.55?0x070808:profile.stains<1?0x0d0f11:0x121418);
  if(view.camera)visibility(view.camera.position);
 },dispose(){
  if(disposed)return;disposed=true;root.removeFromParent();
  const geometry=new Set();
  for(const {mesh,near,distant} of parts){geometry.add(near);if(distant)geometry.add(distant);if(mesh.isInstancedMesh)mesh.dispose();}
  for(const g of geometry)g.dispose();
  for(const t of Object.values(textures))t.dispose();
  for(const m of Object.values(mat))m.dispose();
  for(const list of [view.mapBackdrop,view.architecture,view.shootables]){
   if(!list)continue;
   for(let i=list.length-1;i>=0;i--)if(list[i]===root||list[i].parent===root)list.splice(i,1);
  }
  root.clear();parts.length=solid.length=0;
 }};
}
