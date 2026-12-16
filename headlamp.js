import * as T from './three.module.min.js';
import {PropParts} from './prop-geometry.js';

// Head-local metres, facing -Z. The highest point of the existing bezel is
// +.169 m. The mount starts at +.182 and the helmet crown is at +.260.
const axisY=.218,front=-.213;
const socket=new T.Matrix4().makeTranslation(0,axisY,front);
function fixture(){
 const parts=new PropParts(),dark=0x202326,band=0x292b2d;
 const rim=[[-.092,-.135],[.092,-.135],[.143,-.086],[.143,.086],[.092,.135],[-.092,.135],[-.143,.086],[-.143,-.086]];
 for(let i=0;i<8;i++){
  const [a,b]=rim[i],[c,d]=rim[(i+1)%8];
  parts.box(band,[(a+c)/2,.213,(b+d)/2],[Math.hypot(c-a,d-b)+.004,.042,.009],[0,-Math.atan2(d-b,c-a),0]);
 }
 parts.box(0x404548,[0,.215,-.144],[.128,.066,.019]);
 parts.box(dark,[0,axisY,-.163],[.103,.066,.038]);
 for(const side of [-1,1]){
  parts.box(0x474d51,[side*.052,axisY,-.163],[.009,.039,.027]);
  parts.box(0x131619,[side*.146,.213,.041],[.009,.047,.019]);
 }
 const barrel=(z,r,d,col)=>parts.add(new T.CylinderGeometry(r,r,d,12),col,[0,axisY,z],[Math.PI/2,0,0]);
 barrel(-.184,.034,.024,0x343a3e);
 barrel(-.197,.033,.012,0x151819);
 barrel(-.204,.029,.006,0x626669);
 const first=parts.positions.length/3;
 barrel(-.208,.023,.004,0x546779);
 const g=parts.finish(),lens=new Uint8Array(g.attributes.position.count);
 lens.fill(1,first);g.setAttribute('isLens',new T.BufferAttribute(lens,1));
 return g;
}

// One instanced batch covers both lit and unlit hardware. Only the circular
// insert emits light. Carry the body's existing fade for the fallen rigs.
export class Headlamps{
 constructor(parent,capacity=84){
  const g=fixture();
  this.states=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('lampState',this.states);
  const material=new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:true});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float isLens; attribute vec2 lampState; varying vec2 lampOutput;\n'+
    shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlampOutput=vec2(lampState.x*isLens,lampState.y);');
   shader.fragmentShader='varying vec2 lampOutput;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    diffuseColor.a*=lampOutput.y;
    totalEmissiveRadiance+=vec3(2.65,2.31,1.78)*lampOutput.x;
   `);
  };
  material.customProgramCacheKey=()=>'headlamp-led-v1';
  const mesh=this.mesh=new T.InstancedMesh(g,material,capacity);
  mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
 }
 begin(){this.mesh.count=0;}
 add(rig,on,opacity=1,lift=0){
  if(this.mesh.count>=this.states.count||opacity<=0)return;
  const i=this.mesh.count++;
  this.mesh.setMatrixAt(i,rig.head.matrixWorld);
  if(lift)this.mesh.instanceMatrix.array[16*i+13]+=lift;
  this.states.setXY(i,on?1:0,opacity);
 }
 end(){
  const mesh=this.mesh;mesh.visible=mesh.count>0;
  if(!mesh.visible)return;
  mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
  this.states.clearUpdateRanges();this.states.addUpdateRange(0,mesh.count*2);
  mesh.instanceMatrix.needsUpdate=this.states.needsUpdate=true;
 }
 dispose(){
  this.mesh.removeFromParent();this.mesh.dispose();
  this.mesh.geometry.dispose();this.mesh.material.dispose();
 }
}
export function lampFrame(out,rig){return out.multiplyMatrices(rig.head.matrixWorld,socket);}
