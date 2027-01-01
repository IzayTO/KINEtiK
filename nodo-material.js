import * as T from './three.module.min.js';

// Small stencil atlas. Rows are independent identifiers on the crane,
// service bays, transfer tower, freight pallets and perimeter sectors.
const legend=['N-09','08 T','TX 09','02','03','04','A-17','B-12','P-03','E-04','C-08','L-09','09','220','N-02','S-01'];
const glyphs={
 '0':'0e11111111110e','1':'040c040404040e','2':'1e01010e10101f','3':'1e01010e01011e',
 '4':'1212121f020202','5':'1f10101e01011e','6':'0f10101e11110e','7':'1f010204080808',
 '8':'0e11110e11110e','9':'0e11110f01011e','-':'0000001f000000',' ':'00000000000000',
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',E:'1f10101e10101f',
 L:'1010101010101f',N:'11191915131311',P:'1e11111e101010',S:'0f10100e01011e',
 T:'1f040404040404',X:'11110a040a1111'
};
let lettering;
export function stencil(){
 if(!lettering){
  lettering=new Uint8Array(512*256);
  for(let i=0;i<legend.length;i++){
   const label=legend[i],pitch=label.length<=2?8:4;
   const x0=i%4*128+64-(label.length*6-1)*pitch/2,y0=(i>>2)*64+4;
   for(let j=0;j<label.length;j++)for(let y=0;y<7;y++){
    const bits=parseInt(glyphs[label[j]].slice(2*y,2*y+2),16);
    for(let x=0;x<5;x++)if(bits&(16>>x))for(let k=0;k<8;k++){
     const a=x0+(j*6+x)*pitch,b=y0+(6-y)*8+k;
     if(y===3&&k===6)continue;
     lettering.fill(255,512*b+a,512*b+a+pitch);
    }
   }
  }
 }
 const map=new T.DataTexture(lettering,512,256,T.RedFormat);map.generateMipmaps=true;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;return map;
}

const varying=`
 varying vec3 ydPos,ydFace;
 varying vec4 ydUV,ydData;
`;
const header=`
 uniform sampler2D ydOpen,ydWear,ydTraffic,ydType;
 uniform vec3 ydStains;
 uniform vec4 ydStrike;
 uniform float ydWet,ydNight,ydStorm,ydGloss;
 float ydLine(float u,float halfWidth){
  float width=max(fwidth(u),.00025);
  return (1.-smoothstep(halfWidth-width*.48,halfWidth+width*.54,abs(fract(u+.5)-.5)))
     *(1.-smoothstep(.38,.9,width));
 }
 float ydGrid(vec2 p,vec2 t){return max(ydLine(p.x,t.x),ydLine(p.y,t.y));}
`;
// All dimensions below are metres. World projection continues over sector
// boundaries; local coordinates follow the actual corners of each panel.
const finish=`
 vec3 wp=ydPos;
 vec3 fn=normalize(ydFace);
 float faceUp=max(0.,fn.y);
 vec2 dim=max(ydUV.zw,vec2(.001)),pq=ydUV.xy;
 vec2 margin=min(pq,dim-pq);
 float edge=max(0.,min(margin.x,margin.y));
 float type=floor(ydData.x+.5),seed=ydData.y;
 vec2 floorP=wp.xz;
 vec2 uv=abs(fn.y)>.69?floorP:vec2(wp.x*abs(fn.z)+wp.z*abs(fn.x),wp.y);
 vec4 grain=texture2D(ydWear,uv*vec2(.21,.194)+.14);
 vec4 broad=texture2D(ydWear,mat2(.055,-.026,.026,.055)*uv+vec2(.23,.71));
 vec4 detail=texture2D(ydWear,mat2(.64,.307,-.307,.64)*uv+.46);
 float paint=grain.g*.46+broad.g*.34+detail.r*.20;
 float grit=grain.r*.62+detail.r*.38;
 float chipped=smoothstep(.59,.735,paint+detail.a*.22);
 float gritEdge=(1.-smoothstep(.005,.067,edge))*(.62+grit*.66);
 float fissure=grain.a*smoothstep(.28,.67,broad.g+.15*grain.g);
 vec3 sampleAt=wp+fn*.109;
 vec4 field=texture2D(ydOpen,sampleAt.xz/112.+.5);
 float above=field.g*17.-sampleAt.y;
 float covered=smoothstep(.08,.54,above);
 float recess=covered*(.38+.62*field.a);
 float dirt=field.b*(1.-smoothstep(.04,.8,wp.y));
 vec2 projected=sampleAt.xz+vec2(.53333333,-.46666667)*sampleAt.y;
 float depth=texture2D(ydOpen,projected/112.+.5).r*17.-sampleAt.y;
 float sun=1.-smoothstep(.08,.31,depth);
 // Daylight and skylight are blocked separately. A flashlight or flash
 // can still illuminate a receiving surface inside the shadow of a roof.
 float ydSun=mix(.095,1.,sun)*mix(1.,.12,ydNight*(1.-ydStorm));
 float ydSky=(1.-recess*.63)*(1.-.48*dirt)*mix(1.,.44,ydNight);
 float rain=ydWet*(1.-covered);
 float damp=rain*(.36+.64*faceUp);
 float slick=0.,spec=.13;
 vec3 base=diffuseColor.rgb;
 vec3 dust=vec3(.371,.332,.246),iron=vec3(.205,.222,.217),rust=vec3(.226,.087,.035);
 vec3 yellow=vec3(.465,.335,.058);
 float stain=0.;
 float relief=(grain.r-.5)*.0024;
 if(type<.5){
  // Uneven board lines, shutter-tie holes, vertical mineral blooms.
  vec2 joint=(uv+vec2(.28+floor(uv.y/1.32)*.053,.01))/vec2(2.71,1.32);
  float seam=ydGrid(joint,vec2(.0034,.006));
  float side=ydGrid(joint+vec2(.0065,.012),vec2(.0028,.004));
  vec2 rivet=(abs(fract(joint)-.5)-vec2(.37,.31))*vec2(2.71,1.32);
  float hole=1.-smoothstep(.012,.026+fwidth(rivet.x),length(rivet));
  float stream=smoothstep(.47,.77,grain.b*.71+broad.b*.29+.10*(1.-fract(joint.y)));
  float skirt=1.-smoothstep(.11,1.13+grain.g*.61,wp.y);
  float board=ydLine(uv.y*4.5,.021);
  vec2 form=abs(fract(joint+.5)-.5);
  relief+=min(edge,.024)*.31-.003*fissure-.006*(1.-smoothstep(.002,.016,min(form.x,form.y)));
  base*=.77+.26*broad.r+.15*grain.b-.38*seam+.11*side-.29*hole-.055*board;
  base*=1.-.31*stream-.23*skirt-.49*fissure;
  base=mix(base,vec3(.133,.150,.137),.24*skirt);
  base+=vec3(.05)*gritEdge*smoothstep(.26,.68,grit);
  if(dim.y>3.8 && abs(fn.y)<.2){
   float stripe=(1.-smoothstep(.077,.088,abs(wp.y-1.09)))*(1.-chipped)*smoothstep(.24,.51,paint);
   base=mix(base,vec3(.064,.108,.125),stripe*.75);
  }
 }else if(type<3.5||type==14.){
  vec4 marks=texture2D(ydTraffic,floorP*.01+.5);
  float track=marks.a*(.44+.76*grain.r);
  stain=smoothstep(.035,.96,dot(marks.rgb,ydStains)*(.69+.58*grain.g+.19*grit));
  float chips=smoothstep(.71,.82,detail.r);
  if(type==1.){
   vec2 grid=(floorP+vec2(.55,.35))/vec2(3.85,3.85);
   float joint=ydGrid(grid,vec2(.0037));
   vec2 cut=abs(fract(grid+.5)-.5);
   relief-=.007*(1.-smoothstep(.002,.009,min(cut.x,cut.y)));
   float tone=texture2D(ydWear,(floor(grid)+.5)*.087,0.).r;
   base*=.78+.30*tone+.13*broad.g;
   base*=1.-.59*joint+.16*ydGrid(grid+vec2(.006),vec2(.0027))-.12*chips;
  }else if(type==3.){
   vec2 bay=(floorP+vec2(.13,-.45))/4.5;
   float wheel=abs(fract((wp.x+33.)/3.2)-.5);
   base*=.87+.21*broad.g-.27*ydGrid(bay,vec2(.002))-.13*(1.-smoothstep(.02,.14,wheel))*broad.r;
   base=mix(base,vec3(.125,.137,.126),.21*chipped);
   spec=.25;
  }else{
   float tar=smoothstep(.55,.73,broad.r*.45+grain.g*.55);
   base*=.63+.43*grain.r+.25*detail.r+.16*broad.g-.15*tar;
   base+=vec3(.033,.029,.024)*chips;
   if(type==14.)base*=.84+.26*paint-.32*(1.-smoothstep(.035,.069,edge));
   fissure=min(1.,fissure*1.32+.62*broad.a*smoothstep(.38,.64,grain.g));
   spec=.085;
  }
  relief+=(detail.r-.5)*.0016-.003*fissure;
  base*=1.-.55*fissure-.45*track;
  base=mix(base,vec3(.013,.015,.017)*(.66+.88*grain.r),.85*stain);
  base=mix(base,dust,(.35*dirt+.115*smoothstep(.49,.73,broad.b))*grain.r);
  float water=smoothstep(.35,.7,paint+.16*grain.r);
  slick=ydGloss*(.70*stain+rain*(.19+.58*water));
  damp*=.53+.47*water;
  spec=ydGloss*(spec+slick*2.5);
 }else if(type==6.){
  float pitch=(abs(fn.y)>.7?wp.x:uv.x)*5.2;
  float wave=fract(pitch);
  float ridge=smoothstep(.07,.26,wave)*(1.-smoothstep(.62,.88,wave));
  relief+=.019*ridge;
  float aa=1.-smoothstep(.15,.86,fwidth(pitch));
  base*=1.+aa*(ridge*.35-.17-.25*ydLine(pitch,.064));
  base*=.86+.21*grain.b-.32*ydLine(pitch/7.,.004);
  base=mix(base,rust,.64*smoothstep(.58,.77,paint+.11*gritEdge));
  spec=.61;
 }else if(type==7.||type==8.||type==9.){
  // Diamond tread with a derivative cutoff to avoid distant shimmer.
  vec2 diamond=mat2(.707,-.707,.707,.707)*pq/vec2(.096,.054);
  float first=mod(floor(diamond.x)+floor(diamond.y),2.);
  vec2 cell=fract(diamond)-.5;
  cell=mix(cell,cell.yx,first);
  float line=(1.-smoothstep(.01,.17,abs(cell.y)))*(1.-smoothstep(.17,.37,abs(cell.x)));
  relief+=.0036*line;
  float farFade=1.-smoothstep(.15,.8,max(fwidth(diamond.x),fwidth(diamond.y)));
  float plate=ydGrid(pq/vec2(1.58,1.23),vec2(.0045));
  float tire=1.-smoothstep(.12,.48,abs(margin.x-.78));
  float rail=1.-smoothstep(.087,.11,edge);
  if(type==8.){
   base*=.81+.21*broad.g-.29*ydLine((dim.x>dim.y?pq.x:pq.y)*2.10,.029);
   rail=1.-smoothstep(.092,.126,min(margin.x,margin.y));
   base*=1.-.23*tire*grain.g-.39*fissure;
  }else{
   if(type==7.)base=mix(base,vec3(.052,.089,.108),.79);
   else base*=.81+.19*grain.r;
   base*=1.-.29*plate+farFade*(line*.39-.14*ydLine(diamond.y+.37,.095));
   base=mix(base,iron,.23*tire*grit);
   if(type==9.)rail=1.-smoothstep(.065,.09,min(margin.x,pq.y));
  }
  base=mix(base,yellow,rail*(.92-.69*chipped));
  base*=1.-.16*gritEdge*broad.r;
  spec=.32+rain*ydGloss*.89;
 }else if(type==10.||type==11.){
  if(type==11.){
   float mark=fract((pq.x+pq.y*.73)/.39);
   base=mix(vec3(.018,.021,.022),yellow,smoothstep(.45,.5,mark)*(1.-smoothstep(.95,1.,mark)));
  }
  base=mix(base,wp.y<.05?vec3(.096,.102,.097):iron,.74*chipped+.12*detail.a);
  base*=.78+.23*grain.r;
 }else if(type==12.){
  base*=.60+.32*grain.b+.3*faceUp;
  spec=1.65;
 }else if(type==15.){
  float fib=texture2D(ydWear,vec2(uv.y*2.3,uv.x*.18)).b;
  base*=.52+.84*fib+.26*grain.r;
  base*=1.-.29*ydLine(pq.y*6.8,.023);
 }else if(type==16.){
  vec2 uvSign=(vec2(mod(floor(seed+.5),4.),floor((seed+.5)/4.))+.015+.97*pq/dim)*.25;
  float ink=texture2D(ydType,uvSign).r;
  base*=.94-.38*gritEdge;
  base=mix(base,vec3(.758,.705,.514),ink*(.98-.5*chipped));
 }else if(type==17.){
  float slot=ydLine(pq.y*13.,.23);
  base*=.57+.51*slot-.24*ydLine(pq.x*2.4,.027);
 }else if(type==18.||type==19.){
  float on=type==19. ? mix(.37,1.,ydNight):mix(.16,1.,ydNight)*(1.-ydStorm);
  totalEmissiveRadiance+=base*on*2.44;
 }else if(type==20.){
  base*=.72+.38*grain.b;
 }else{
  // Paint pull-back around exposed edges, fine sanding lines, bare steel.
  float exposed=smoothstep(.66,.85,paint+.25*gritEdge+.14*grain.b+.12*detail.a);
  float scaleRust=type==5. ? 1. : type==13. ? .45 : .79;
  float oxide=scaleRust*smoothstep(.63,.86,paint+.16*gritEdge+.18*grain.b+.088*broad.g);
  vec3 metal=mix(iron,vec3(.095,.109,.116),.67*grain.r);
  base*=.83+.23*grain.b+.085*broad.r+.056*seed;
  base=mix(base,metal,.69*exposed+.25*detail.a);
  base=mix(base,rust*(.48+.89*grit),oxide*.83);
  relief+=min(edge,.018)*.36-.0013*exposed;
  spec=.46+.34*exposed-.30*oxide;
 }
 base*=.75+.35*grit+.11*broad.r;
 base*=1.-.24*damp-.16*dirt;
 base*=mix(vec3(1.),vec3(.76,.91,1.07),ydWet);
 diffuseColor.rgb=max(vec3(.0006),base);
 // Derive the local relief from the existing samples. No extra normal
 // maps or displaced vertices. Fade sub-pixel relief before it shimmers.
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
 vec3 rx=cross(sy,normal),ry=cross(normal,sx);
 float det=dot(sx,rx);
 vec3 slope=rx*dFdx(relief)+ry*dFdy(relief);
 float amount=1.-smoothstep(5.,22.,vViewPosition.z);
 normal=normalize(normal-(amount*sign(det)/max(abs(det),.00000001))*slope);
 specularStrength*=spec;
 vec3 normalPool=vec3(1.,.654,.359)*ydData.z*mix(.065,1.,ydNight)*(1.-ydStorm);
 vec3 auxiliary=vec3(.63,.79,1.)*ydData.w*mix(.22,.64,ydNight);
 vec3 lamp=normalPool+auxiliary;
 float glancing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 totalEmissiveRadiance+=base*lamp;
 totalEmissiveRadiance+=vec3(.12,.169,.224)*slick*glancing*glancing*
  (mix(.64,.34,ydStorm)+min(1.,ydData.z*.36));
`;

// Only the fixed sun and hemisphere use the baked visibility field. Direct
// spotlights and short flashes are unmodified. The two 1.5-decay moving
// lamp slots light actors only to avoid doubling baked wall illumination.
const direct=T.ShaderChunk.lights_fragment_begin
 .replace('getPointLightInfo( pointLight, geometryPosition, directLight );',
 'getPointLightInfo( pointLight, geometryPosition, directLight );\n if(pointLight.distance>6.9 && pointLight.decay==1.5)directLight.color=vec3(0.);')
 .replace('getDirectionalLightInfo( directionalLight, directLight );',
 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=ydSun;');
export function yardMaterial(uniforms){
 const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x333738,shininess:23});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms);
  s.vertexShader=varying+`
   attribute vec4 ydPanel,ydInfo;
   attribute vec3 ydDelta;
   uniform float ydRange;
  `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   ydPos=position;ydFace=normal;ydUV=ydPanel;ydData=ydInfo;
   if(ydRange>0. && any(notEqual(ydDelta,vec3(0.)))){
    vec3 d=ydDelta/400.;
    transformed-=d*smoothstep(.72*ydRange,ydRange,distance(cameraPosition,position-d));
   }`);
  s.fragmentShader=varying+header+s.fragmentShader
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+finish)
   .replace('#include <lights_fragment_begin>',direct)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    reflectedLight.indirectDiffuse*=ydSky;
    // One shared, short-lived impact source. No extra light variants or passes.
    if(ydStrike.w>0.){
     vec3 radial=ydStrike.xyz-ydPos;
     float r2=dot(radial,radial);
     float fall=max(0.,1.-r2/196.);
     float facing=max(0.,dot(normalize(ydFace),radial)*inversesqrt(.01+r2));
     vec3 irradiance=vec3(1.,.365,.077)*ydStrike.w*fall*fall/(1.+.078*r2);
     reflectedLight.directDiffuse+=irradiance*(.11+facing)*diffuseColor.rgb;
     reflectedLight.directSpecular+=irradiance*pow(facing,6.)*(.09+.21*ydWet);
    }`);
 };
 mat.customProgramCacheKey=()=>'n09-machinery-r2';
 return mat;
}

export function clearStencil(){lettering=null;}
