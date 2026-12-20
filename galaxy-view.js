import * as T from './three.module.min.js';
import {bakeLight,supplyShadows} from './galaxy-lighting.js';
import {skyEvents} from './galaxy-skyfx.js';
import {Cosmos} from './galaxy-sky.js';
import {andromeda} from './galaxy-core.js';
import {surfaceAtlas} from './galaxy-atlas.js';
import {workshop,lithosphere} from './galaxy-mesh.js';
import {buildCampus,terminals,aprons} from './galaxy-architecture.js';
import {RailLights} from './galaxy-signals.js';
import {fieldFX} from './galaxy-effects.js';

export function buildGalaxy(v,image=null){
 const root=new T.Group(),level=v.level,solid=[],detail=[];
 root.name='GALAXY';v.scene.add(root);v.mapBackdrop?.push(root);
 const sky=new Cosmos(root),core=andromeda(root,image),maps=surfaceAtlas(level);
 const texture=(map,opts={})=>{
  const m=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,...opts});
  m.userData.atomicBaked=true;m.forceSinglePass=true;return m;
 };
 maps.lighting=bakeLight(level);
 const lit={lightMap:maps.lighting,lightMapIntensity:Math.PI*1.53};
 const body=texture(maps.atlas),mats={base:body,trim:body,detail:body,stone:texture(maps.stone,lit),
   floor:texture(maps.atlas,lit),lamps:texture(maps.atlas),
   signal:texture(maps.atlas,{fog:false,toneMapped:false}),
   glass:texture(maps.atlas,{transparent:true,opacity:.31,depthWrite:false})};
 mats.stone.color.setHex(0x878b92);
 const signals=new RailLights();
 for(const r of level.islands){
  const b=workshop(r);lithosphere(r,b);buildCampus(r,b);terminals(r,level,b);aprons(r,b);
  root.add(b.group);
  for(const [k,data] of Object.entries(b.buckets)){
   const g=data.bake();if(!g)continue;
   if(k==='signal'&&!image)signals.add(g.attributes.color.setUsage(T.DynamicDrawUsage),b.signals);
   const mesh=new T.Mesh(g,mats[k]);mesh.name=r.name+'/'+k;b.group.add(mesh);
   if(k==='detail'||k==='trim')detail.push({mesh,r,trim:k==='trim'});
   else solid.push(mesh);
   if(k==='glass')mesh.renderOrder=6;
  }
 }
 v.scene.background=new T.Color(0x02040a);v.scene.fog.color.set(0x060916);
 v.scene.fog.near=148;v.scene.fog.far=326;
 v.architecture?.push(...solid);v.shootables?.push(...solid);
 if(v.camera){v.camera.far=310;v.camera.updateProjectionMatrix();}
 for(const s of [v.scene,v.gunScene])for(const l of s?.children||[]){
  if(l.isHemisphereLight){l.color.set(0xd6e5ff);l.groundColor.set(0x657494);l.intensity=1.79;}
  else if(l.isDirectionalLight){l.color.set(0xbad9ff);l.intensity=1.57;}
 }
 root.updateMatrixWorld(true);
 const dynamic=image?null:new T.Group();
 if(dynamic)v.scene.add(dynamic);
 const effects=dynamic&&fieldFX(dynamic);
 const skyFX=dynamic&&skyEvents(dynamic,mats.lamps),contacts=dynamic&&supplyShadows(dynamic);
 let profile={particles:1,detail:0},disposed=false;
 function setProfile(p){
  profile=p;core.profile(p.particles);sky.u.skyDetail.value=p.particles===.5?0:1;
 }
 function update(p){
  const m=v.match;
  core.update(m.time+(m.warmupElapsed||0));
  for(const {mesh,r,trim} of detail){
   const range=(profile.detail||65)*(trim?.68:1)+r.w*.46;
   mesh.visible=(!trim||profile.particles>.5)&&((p.x-r.x)**2+(p.z-r.z)**2<range*range);
  }
  signals.update(m.orbit?.chaos,m.time);
  effects?.update(m,v.camera,profile.particles);
  skyFX?.update(m,v.camera,profile.particles);
  contacts?.(m);
 }
 function reset(){signals.reset();effects?.reset();skyFX?.reset();contacts?.(null);}
 function dispose(){
  if(disposed)return;disposed=true;reset();
  const materials=new Set(Object.values(mats)),textures=new Set(Object.values(maps)),geos=new Set();
  for(const group of [root,dynamic])if(group){
   group.traverse(o=>{
    if(o.geometry)geos.add(o.geometry);
    if(o.material)materials.add(o.material);
    if(o.isInstancedMesh)o.dispose();
   });
   group.removeFromParent();
  }
  for(const mat of materials){if(mat.map)textures.add(mat.map);mat.dispose();}
  for(const tex of textures)tex.dispose();for(const g of geos)g.dispose();
  for(const list of [v.mapBackdrop,v.shootables,v.architecture])if(list){
   for(const mesh of [root,...solid]){const i=list.indexOf(mesh);if(i!==-1)list.splice(i,1);}
  }
 }
 return {update,setProfile,reset,dispose};
}
