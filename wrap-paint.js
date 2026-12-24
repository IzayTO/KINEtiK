import * as T from './three.module.min.js';
import {mapping} from './wrap-map.js';

// Ink changes only the albedo, before the original Phong/Lambert lighting,
// thermal sight, nuclear tint and fog. The stock grain, decals and lights survive.
export function paintMaterial(mat,bank,instanced=false){
 const uniforms={kwPaper:bank};
 if(!instanced){
  uniforms.kwRowX={value:new T.Vector4()};uniforms.kwRowY={value:new T.Vector4()};
 }
 const before=mat.onBeforeCompile,signature=mat.customProgramCacheKey();
 mat.onBeforeCompile=(shader,renderer)=>{
  before.call(mat,shader,renderer);
  Object.assign(shader.uniforms,uniforms);
  const io='varying vec4 kwPrint;\nvarying float kwZone;\n';
  const prefix=instanced?'attribute':'uniform';
  shader.vertexShader=shader.vertexShader.replace('#include <common>',
   '#include <common>\n'+io+'attribute vec3 wrapPoint;\n'+prefix+' vec4 kwRowX;\n'+prefix+' vec4 kwRowY;\n')
   .replace('#include <begin_vertex>',[
    '#include <begin_vertex>',
    'vec3 kwP=vec3(wrapPoint.xy,1.);',
    'kwPrint=vec4(dot(kwP,kwRowX.xyz),dot(kwP,kwRowY.xyz),kwRowX.w,kwRowY.w);',
    'kwZone=wrapPoint.z;'
   ].join('\n'));
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
   '#include <common>\n'+io+(instanced?'uniform highp sampler2DArray kwPaper;\n':'uniform sampler2D kwPaper;\n'))
   .replace('#include <color_fragment>',[
    '#ifdef USE_MAP',
    'vec3 kwGrain=diffuseColor.rgb;',
    '#else',
    'vec3 kwGrain=vec3(1.);',
    '#endif',
    '#include <color_fragment>',
    'if(abs(kwPrint.z)>.5 && kwZone>(kwPrint.z>0.?1.5:.5)){',
    instanced?'vec4 kwInk=texture(kwPaper,vec3(kwPrint.x,1.-kwPrint.y,abs(kwPrint.z)-1.));':'vec4 kwInk=texture2D(kwPaper,kwPrint.xy);',
    'float kwTone=dot(diffuseColor.rgb,vec3(.25,.65,.10));',
    'float kwFlash=floor(kwPrint.w*.25);',
    'vec3 kwTint=kwInk.rgb*kwGrain*(.66+.58*sqrt(max(0.,kwTone)))*(kwPrint.w-kwFlash*4.);',
    'if(kwFlash>1.5)kwTint=mix(kwTint,vec3(1.,.015,.009),.83);',
    'else if(kwFlash>.5)kwTint=mix(kwTint,vec3(.48,1.,.76),.28);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,kwTint,kwInk.a);',
    '}'
   ].join('\n'));
 };
 mat.customProgramCacheKey=()=>signature+(instanced?'/wrap-batch-1':'/wrap-rack-1');
 return uniforms;
}
export function armInk(u,frames,params,asset){
 if(!asset||!params){
  u.kwPaper.value=null;u.kwRowX.value.w=0;return;
 }
 const t=mapping(frames[params.cover],params,asset.aspect);
 u.kwPaper.value=asset.texture;
 u.kwRowX.value.set(t.a,t.b,t.c,params.cover==='classic'?1:-1);
 // The GIF decoder writes top-down RGBA. Invert the mapping once at
 // binding time instead of flipping every texture upload on the CPU.
 if(asset.movie&&asset.texture.isDataTexture)u.kwRowY.value.set(-t.d,-t.e,1-t.f,params.shine);
 else u.kwRowY.value.set(t.d,t.e,t.f,params.shine);
}
export function canvasSkin(canvas,aspect){
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.anisotropy=2;texture.name='WRAP LAB';
 return {texture,aspect,dispose(){texture.dispose();canvas.width=canvas.height=1;}};
}
