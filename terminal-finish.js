// This module owns only the airport render pass. Do not add its objects to
// the support planes, shot list, match state or bot graph.
import * as T from './three.module.min.js';
import {kitFor} from './terminal-kit.js';
import {hall} from './terminal-hall.js';
import {apron} from './terminal-apron.js';
import {fleet} from './terminal-aircraft.js';
import {horizon} from './terminal-horizon.js';
import {fields} from './terminal-fields.js';
import {wayfinding} from './terminal-atlas.js';
import {terminalMaterial,distantMaterial} from './terminal-material.js';

// The selector can reuse the same immutable bytes as play, but it has its
// own GL context. Never keep a strong reference after the last view closes.
let recent;
function prepare(level){
 const shared=recent?.deref();
 if(shared)return shared;
 const kit=kitFor(level);
 hall(kit,level);fleet(kit);apron(kit,level);horizon(kit,level);
 const data=kit.finish();
 data.textures={...fields(level,data.sectors),apAtlas:wayfinding()};
 if(typeof WeakRef==='function')recent=new WeakRef(data);
 return data;
}
function batch(src,material,name){
 const g=new T.BufferGeometry();
 for(const [key,a]of Object.entries(src.attributes))g.setAttribute(key,new T.BufferAttribute(a.array,a.itemSize,a.normalized));
 g.setIndex(new T.BufferAttribute(src.index.array,1));
 g.boundingBox=src.boundingBox.clone();g.boundingSphere=src.boundingSphere.clone();
 g.userData.main=src.userData.main;
 const mesh=new T.Mesh(g,material);
 mesh.matrixAutoUpdate=false;mesh.name=name;
 return mesh;
}
function studs(base,uniforms){
 const geo=new T.CylinderGeometry(.78,1,1,8),mat=new T.MeshLambertMaterial({color:0x476d79});
 mat.onBeforeCompile=s=>{
  s.uniforms.apNight=uniforms.apNight;
  s.vertexShader='varying float apCentre;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\napCentre=step(.73,normal.y);');
  s.fragmentShader='varying float apCentre; uniform float apNight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.059,.611,1.)*apCentre*mix(.29,2.28,apNight);');
 };
 mat.customProgramCacheKey=()=>'terminal09-inset';
 const mesh=new T.InstancedMesh(geo,mat,base.length/16);
 mesh.instanceMatrix.array.set(base);mesh.instanceMatrix.needsUpdate=true;
 mesh.computeBoundingSphere();mesh.name='T09 · luces de plataforma';return mesh;
}
export function buildTerminal(view){
 if(view.level.id!=='airport')throw new Error('Expected airport');
 let data=prepare(view.level);
 const root=new T.Group(),u={apNight:{value:0},apStorm:{value:0},apWet:{value:0},apFlash:{value:0},
  apClock:{value:0},apStains:{value:new T.Vector3(0,0,1)},apGloss:{value:1},apRange:{value:0}};
 root.name='TERMINAL 09 · Kínea';
 const maps=[];
 for(const [name,src]of Object.entries(data.textures)){
  const value=src.clone();maps.push(value);u[name]={value};
 }
 const shell=terminalMaterial(u),distance=distantMaterial(u);
 const eye=new T.Vector3();
 for(const [n,src]of data.sectors.entries()){
  const mesh=batch(src,shell,'T09 · sector '+n),g=mesh.geometry;
  if(g.userData.main<g.index.count)mesh.onBeforeRender=(_r,_s,camera)=>{
   const end=u.apRange.value;
   const far=end>0&&g.boundingBox.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld))>end+.22;
   g.drawRange.count=far?g.userData.main:g.index.count;
  };
  root.add(mesh);
 }
 for(const [n,src]of data.horizon.entries())root.add(batch(src,distance,'T09 · horizonte '+n));
 root.add(studs(data.markers,u));
 // Original boxes stay available to raycasts. Supersede the three old
 // contact planes and the original label batch, never the sky or emitters.
 for(const mesh of view.architecture)mesh.visible=false;
 for(const obj of view.mapBackdrop){
  const m=obj.material;
  if(m?.isMeshBasicMaterial&&(m.map?.isCanvasTexture||
      (m.opacity===.13&&obj.geometry?.type==='PlaneGeometry')))obj.visible=false;
 }
 view.scene.add(root);view.mapBackdrop.push(root);
 return {
  root,uniforms:u,
  setMode(mode){
   u.apNight.value=Number(mode==='night'||mode==='storm'||mode==='rain');
   u.apStorm.value=Number(mode==='storm');
   u.apWet.value=Number(mode==='storm'||mode==='rain');
   u.apFlash.value=0;
  },
  setProfile(profile){
   const high=profile.stains===1;
   u.apStains.value.set(+(profile.stains<.55),+(!high&&profile.stains>=.55),+high);
   u.apGloss.value=+high;u.apRange.value=profile.detail;
  },
  update(dt,flash){
   u.apClock.value=(u.apClock.value+dt)%3600;
   u.apFlash.value=flash||0;
  },
  dispose(){
   if(!data)return;
   // The world/preview owner disposes all meshes, instances and materials
   // during traversal. Samplers added via onBeforeCompile need explicit disposal.
   for(const t of maps)t.dispose();
   data=null;
  }
 };
}
