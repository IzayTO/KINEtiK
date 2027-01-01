import * as T from './three.module.min.js';
import {workshop} from './nodo-geometry.js';
import {dressYard} from './nodo-yard.js';
import {clearFields,siteTextures} from './nodo-fields.js';
import {clearStencil,stencil,yardMaterial} from './nodo-material.js';

export const isNodo=level=>level.id==='nodo09'||(!level.id&&level.name==='NODO 09');
let buffers;
export function releaseSurface(){buffers=null;clearFields();clearStencil();}
// The still renderer and the world have different WebGL contexts. Share
// immutable CPU bytes, never WebGL handles, draw ranges or dispose events.
function bind(base){
 const g=new T.BufferGeometry();
 for(const [k,a] of Object.entries(base.attributes))g.setAttribute(k,new T.BufferAttribute(a.array,a.itemSize,a.normalized));
 g.setIndex(new T.BufferAttribute(base.index.array,1));
 g.boundingSphere=base.boundingSphere.clone();g.boundingBox=base.boundingBox.clone();return g;
}
function staticMesh(g,mat,label){
 const mesh=new T.Mesh(bind(g),mat);
 mesh.name=label;mesh.matrixAutoUpdate=false;
 return mesh;
}
function fasteners(data,range){
 const mat=new T.MeshLambertMaterial({color:0x95948c,flatShading:true});
 mat.onBeforeCompile=s=>{
  s.uniforms.ydRange=range;
  s.vertexShader='uniform float ydRange;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   if(ydRange>0.)transformed*=1.-smoothstep(ydRange*.72,ydRange,distance(cameraPosition,instanceMatrix[3].xyz));
  `);
 };
 mat.customProgramCacheKey=()=>'n09-fasteners';
 const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),mat,data.length/16);
 mesh.instanceMatrix.array.set(data);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
 mesh.name='N09 · pernos';return mesh;
}
function weatherEquipment(view,uniforms){
 for(const mat of view.reactiveView?.materials||[]){
  if(!mat.isMeshLambertMaterial)continue;
  const before=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(s,renderer){
   before.call(this,s,renderer);
   s.uniforms.ydWear=uniforms.ydWear;
   s.vertexShader='varying vec3 ydLocal; varying vec2 ydShift;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    ydLocal=position;
    ydShift=instanceMatrix[3].xz*.166;
   `);
   s.fragmentShader='varying vec3 ydLocal; varying vec2 ydShift; uniform sampler2D ydWear;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 tinUV=vec2(ydLocal.x+.51*ydLocal.z,ydLocal.y)*.62;
    vec4 ageCoat=texture2D(ydWear,tinUV+ydShift);
    float scuff=smoothstep(.614,.803,ageCoat.g*.66+ageCoat.r*.34+.09*abs(ydLocal.y)+ageCoat.a*.18);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.063,.041),scuff*.72);
    diffuseColor.rgb*=.78+.29*ageCoat.r+.22*smoothstep(-.53,-.28,ydLocal.y);
    // Diamond and caution stroke on the existing square barrel plate.
    if(ydLocal.z>.367 && abs(ydLocal.z-.372)<.006 && abs(ydLocal.x)<.115 && abs(ydLocal.y-.01)<.105){
     vec2 q=ydLocal.xy-vec2(0.,.01);
     float r=abs(q.x)+abs(q.y);
     if((r>.066&&r<.083)||(abs(q.x)<.009&&abs(q.y)<.043&&abs(q.y+.019)>.005))diffuseColor.rgb*=.075;
    }
   `);
  };
  mat.customProgramCacheKey=()=>cache+'-n09-casing-v1';mat.needsUpdate=true;
 }
}

// The loader drains the same builder incrementally. Keep the synchronous
// entry point available for existing callers.
export function buildYard(...args){
 const work=prepareSurface(...args);
 for(;;){const next=work.next();if(next.done)return next.value;}
}
export function* prepareSurface(view,lamps){
 if(!isNodo(view.level))throw new Error('NODO 09 geometry required');
 if(!buffers){
  const kit=workshop(view.level,lamps);
  yield 'Estructuras del patio';
  dressYard(kit,lamps);
  yield 'Geometría de los sectores';
  buffers=kit.finishAll();
 }
 yield 'Texturas y luz del patio';
 const textures={...siteTextures(view.level),ydType:stencil()};
 const uniforms={ydStrike:{value:new T.Vector4(0,0,0,0)},ydRange:{value:0},ydStains:{value:new T.Vector3(0,0,1)},ydGloss:{value:1},
  ydWet:{value:0},ydNight:{value:0},ydStorm:{value:0}};
 for(const [k,value] of Object.entries(textures))uniforms[k]={value};
 yield 'Instalaciones y materiales';
 const root=new T.Group();root.name='NODO 09 · Patio de transferencia';
 const shell=yardMaterial(uniforms);
 // Main triangles precede optional small fittings in every sector. At
 // distance remove only fittings which have already faded to zero size.
 for(const [id,base] of buffers.sectors.entries()){
  const mesh=staticMesh(base,shell,'N09 · sector '+id),g=mesh.geometry;
  if(base.userData.main<g.index.count){
   const closest=new T.Vector3();
   mesh.onBeforeRender=(_r,_s,camera)=>{
    const range=uniforms.ydRange.value;
    const far=range>0&&g.boundingBox.distanceToPoint(closest.setFromMatrixPosition(camera.matrixWorld))>range+.15;
    g.drawRange.count=far?base.userData.main:g.index.count;
   };
  }
  root.add(mesh);
 }
 const distant=new T.MeshLambertMaterial({vertexColors:true});
 distant.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
   #ifdef USE_FOG
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.12+.27*smoothstep(24.,108.,vFogDepth));
   #endif
  `);
 };
 distant.customProgramCacheKey=()=>'n09-horizon';
 for(const g of buffers.horizon)root.add(staticMesh(g,distant,'N09 · horizonte'));
 const bolts=fasteners(buffers.bolts,uniforms.ydRange);
 root.add(bolts);
 // Retain the exact original raycast meshes and frozen support planes.
 for(const mesh of view.architecture)mesh.visible=false;
 const signs=[];
 for(const mesh of view.mapBackdrop){
  if(mesh.geometry?.isPlaneGeometry||mesh.geometry?.type==='PlaneGeometry'){
   if(mesh.material?.color?.getHex()===0x24383b&&mesh.material.opacity===.13)mesh.visible=false;
  }
  if(mesh.material?.map?.isCanvasTexture&&mesh.material.isMeshBasicMaterial)signs.push(mesh.material);
 }
 view.scene.add(root);view.mapBackdrop.push(root);
 weatherEquipment(view,uniforms);
 return {
  root,uniforms,
  setMode(mode){
   const night=mode!=='day',storm=mode==='storm',wet=storm||mode==='rain';
   uniforms.ydNight.value=Number(night);uniforms.ydStorm.value=Number(storm);uniforms.ydWet.value=Number(wet);
   distant.color.setScalar(storm?.36:night?.18:.86);
   for(const mat of signs)mat.color.setScalar(storm?.39:night?.68:.95);
  },
  setProfile(profile){
   const full=profile.stains===1;
   uniforms.ydStains.value.set(Number(profile.stains<.55),Number(!full&&profile.stains>=.55),Number(full));
   uniforms.ydGloss.value=Number(full);
   uniforms.ydRange.value=profile.detail;
  },
  dispose(){
   // Owning renderer releases geometry and materials in its normal pass.
   for(const tex of Object.values(textures))tex.dispose();
  }
 };
}
