// Static irradiance fields for Complejo 09. A texel covers 15.625 cm. The
// two planes share visibility, but have different distributions and spill.
import * as T from './three.module.min.js';

const N=640, extent=100, step=extent/N;
const index=x=>Math.min(N-1,Math.max(0,Math.floor((x+50)/step)));
const center=i=>(i+.5)*step-50;
const byte=x=>Math.round(255*Math.max(0,Math.min(1,x)));
const encode=x=>byte(Math.sqrt(x/8));
const smooth=t=>t*t*(3-2*t);

// Office finishes terminate at the partitions or a threshold. Layout points
// are kept in the same reference frame as the partition strokes.
const suites=[
 [[39,49],[174,49],[174,166],[39,166]],
 [[217,215],[318,115],[403,201],[302,302]],
 [[246,365],[494,115],[529,149],[560,120],[655,216],[581,289],[624,331],[414,538]],
 [[815,262],[910,165],[1004,250],[904,351]],
 [[728,402],[840,288],[984,437],[878,546]],
 [[243,594],[408,594],[408,861],[243,861]],
 [[244,925],[445,925],[445,1165],[244,1165]],
 [[932,766],[1158,766],[1158,1088],[962,1088],[918,1044],[918,969],[932,969]],
];
function officeMask(tex){
 const plans=suites.map(p=>p.map(([x,y])=>[(x-620)*.084,(y-607)*.084]));
 plans.push(Array.from({length:48},(_,i)=>{
  const a=Math.PI*i/24;
  return [(.084*(676+193*Math.cos(a)-620)),(.084*(896+189*Math.sin(a)-607))];
 }));
 // Scan conversion avoids a polygon test for each fragment at runtime.
 for(const outline of plans){
  const z=outline.map(p=>p[1]);
  for(let row=index(Math.min(...z));row<=index(Math.max(...z));row++){
   const y=center(row),hits=[];
   for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const a=outline[i],b=outline[j];
    if((a[1]>y)!==(b[1]>y))hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
   }
   hits.sort((a,b)=>a-b);
   for(let k=0;k+1<hits.length;k+=2){
    for(let x=Math.ceil((hits[k]+50)/step-.5);center(x)<hits[k+1];x++)tex[(row*N+x)*4+3]=255;
   }
  }
 }
}

function bounds(v){
 const c=Math.cos(v.angle),s=Math.sin(v.angle),w=v.w/2,d=v.d/2;
 return {...v,c,s,hw:w,hd:d,rx:Math.abs(c)*w+Math.abs(s)*d,rz:Math.abs(s)*w+Math.abs(c)*d};
}
// Separating axes of a segment and an oriented rectangle, in the wall frame.
// Ceilings and floors cannot see around a corner through a diagonal wall.
function visible(blockers,x,z,tx,tz){
 const dx=tx-x,dz=tz-z;
 for(let i=0;i<blockers.length;i++){
  const b=blockers[i],px=x-b.x,pz=z-b.z;
  const u=px*b.c+pz*b.s,v=pz*b.c-px*b.s;
  const du=dx*b.c+dz*b.s,dv=dz*b.c-dx*b.s;
  if(Math.abs(2*u+du)>2*b.hw+Math.abs(du)||Math.abs(2*v+dv)>2*b.hd+Math.abs(dv))continue;
  if(Math.abs(u*dv-v*du)<=b.hw*Math.abs(dv)+b.hd*Math.abs(du))return 0;
 }
 return 1;
}
function shadeFootprint(field,b){
 const wall=b.id==='partition',reach=wall?.86:b.id==='desk'?.55:.39;
 const bottom=b.y-b.h/2,amount=wall?.62:bottom>.18?.36:.74;
 const right=index(b.x+b.rx+reach),last=index(b.z+b.rz+reach);
 for(let j=index(b.z-b.rz-reach);j<=last;j++){
  const dz=center(j)-b.z;
  for(let i=index(b.x-b.rx-reach);i<=right;i++){
   const dx=center(i)-b.x;
   const u=Math.max(0,Math.abs(dx*b.c+dz*b.s)-b.hw);
   const v=Math.max(0,Math.abs(dz*b.c-dx*b.s)-b.hd);
   const k=(j*N+i)*4+3,f=Math.min(1,Math.sqrt(u*u+v*v)/reach);
   field[k]=Math.min(field[k],byte(1-amount*(1-smooth(f))));
  }
 }
}
let fields;
export function bakeComplexLight(level){
 if(fields)return fields;
 const foot=new Uint8Array(N*N*4),high=new Uint8Array(foot.length);
 for(let i=3;i<foot.length;i+=4)foot[i]=255;
 officeMask(high);
 const walls=[];
 for(const item of level.visuals){
  if(!['partition','desk','desk support','chair','computer','archive cabinet','coffee table','sofa','vent recess'].includes(item.id))continue;
  const b=bounds(item);
  shadeFootprint(foot,b);
  if(item.id==='partition')walls.push(b);
 }
 for(const l of level.lamps){
  const colour=new T.Color(l.color),r=l.r,dx=Math.cos(l.angle),dz=Math.sin(l.angle);
  const radius=l.type==='white'?.36:.135;
  const candidates=walls.filter(b=>Math.abs(b.x-l.x)<b.rx+r+.5&&Math.abs(b.z-l.z)<b.rz+r+.5);
  const right=index(l.x+r),last=index(l.z+r);
  for(let j=index(l.z-r);j<=last;j++){
   const z=center(j),v=z-l.z;
   for(let i=index(l.x-r);i<=right;i++){
    const x=center(i),u=x-l.x,sq=u*u+v*v;
    if(sq>=r*r)continue;
    // Three taps along the diffuser give a restrained penumbra at openings.
    const open=.5*visible(candidates,l.x,l.z,x,z)
       +.25*visible(candidates,l.x+dx*radius,l.z+dz*radius,x,z)
       +.25*visible(candidates,l.x-dx*radius,l.z-dz*radius,x,z);
    if(!open)continue;
    const profile=Math.pow(1-sq/(r*r),l.edge);
    const floor=l.gain*open*profile/(1+sq/(l.y*l.y*.94));
    const cross=u*dz-v*dx;
    const ceiling=l.gain*open*profile*(.25/(1+.17*sq)+1.48/(1+sq*1.9+cross*cross*2.7));
    const p=(j*N+i)*4;
    for(let k=0;k<3;k++){
     const n=p+k,ch=k===0?colour.r:k===1?colour.g:colour.b;
     foot[n]=encode(8*(foot[n]/255)**2+floor*ch);
     high[n]=encode(8*(high[n]/255)**2+ceiling*ch);
    }
   }
  }
 }
 fields={foot,high};
 return fields;
}
export function fieldTexture(data){
 const t=new T.DataTexture(data,N,N);
 t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;
 return t;
}

// Give moving armour, supplies and the existing reactive objects the same
// baked colour as the floor below them. No extra lights, timers or raycasts.
// Only attach to the current interior's own materials, never the visor atlas.
export function shadeOccupants(view,field,signMaterial){
 const mats=[view.soldiers.material,view.soldiers.rangedMaterial,view.crateMesh?.material,
  ...view.reactiveView.materials.filter(m=>m.isMeshLambertMaterial),signMaterial];
 for(const m of new Set(mats)){
  if(!m||m.userData.complexLight===true)continue;
  m.userData.complexLight=true;
  const prev=m.onBeforeCompile,cacheKey=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   shader.uniforms.cxLight={value:field};
   shader.vertexShader='uniform sampler2D cxLight; varying vec3 cxIrradiance;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
     vec4 cxSample=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      cxSample=instanceMatrix*cxSample;
     #endif
     vec3 cxRGB=texture2D(cxLight,(modelMatrix*cxSample).xz*.01+.5).rgb;
     cxIrradiance=cxRGB*cxRGB*3.5+vec3(.049,.054,.060);
    `);
   shader.fragmentShader='varying vec3 cxIrradiance;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=diffuseColor.rgb*cxIrradiance;`);
  };
  m.customProgramCacheKey=()=>cacheKey+'-cx09-local';
  m.needsUpdate=true;
 }
}

export function clearLight(){fields=null;}
