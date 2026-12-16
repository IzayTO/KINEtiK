import * as T from './three.module.min.js';

// All UVs are in metres. The map is in world space even where sector
// boundaries split a wall. No cubemap, extra camera, feedback or depth pass.
const vary=`
varying vec3 apWorld,apNormal;
varying vec4 apUV,apInfo;
`;
const head=`
uniform sampler2D apDepth,apGrain,apMarks,apAtlas,apLights;
uniform float apNight,apWet,apStorm,apGloss,apClock,apFlash;
uniform vec3 apStains;

float apLine(float u,float w){
 float aa=max(.0001,fwidth(u));
 return (1.-smoothstep(w-aa*.48,w+aa*.57,abs(fract(u+.5)-.5)))*(1.-smoothstep(.34,.92,aa));
}
float apGrid(vec2 u,vec2 w){return max(apLine(u.x,w.x),apLine(u.y,w.y));}
float apHash(vec2 cell){
 vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float apRim(vec2 p,vec2 hw,float radius){
 vec2 d=abs(p)-hw+radius;
 return min(max(d.x,d.y),0.)+length(max(d,0.))-radius;
}
float apFill(float dist){
 float w=max(.0006,fwidth(dist)*.53);return 1.-smoothstep(-w,w,dist);
}
vec4 apInk(float cell,vec2 st){
 vec2 index=vec2(mod(cell,4.),7.-floor(cell/4.));
 vec2 inset=vec2(.011,.036);
 return texture2D(apAtlas,(index+mix(inset,1.-inset,clamp(st,0.,1.)))*vec2(.25,.125));
}
float apPulse(float shift){
 float p=fract(apClock*.83+shift);
 return .12+.88*(1.-smoothstep(.036,.102,min(abs(p-.13),abs(p-.275))));
}
`;
const jet=`
 // Surface-space livery, frames and seams follow the rounded fuselage
 // without floating decals. Reverse the print direction on the starboard side.
 bool smallJet=key>.5;
 vec3 body=(pos-vec3(smallJet?34.:5.,0.,smallJet?29.:1.))/(smallJet?.72:1.);
 float port=body.x>0.?-1.:1.;
 vec2 skin=body.zy;
 float z=skin.x,y=skin.y;
 float belly=1.-smoothstep(1.68,1.78,y-.032*z);
 base=mix(base,vec3(.368,.433,.458),belly);
 float sweep=y-(1.83+.061*z+.031*max(z-4.,0.)*max(z-4.,0.));
 float tail=smoothstep(7.4,7.54,z-.72*(y-2.2));
 base=mix(base,vec3(.86,.157,.026),max(tail,1.-smoothstep(.045,.059,abs(sweep))));
 float ribs=apLine((z+.09)/1.37,.0024);
 float horizontal=apLine((y+.19)/.884,.0036);
 float rivets=apLine(z*10.,.128)*apLine((y+.175)/.884,.006);
 base*=1.-.112*ribs-.095*horizontal-.14*rivets;
 float drain=smoothstep(.49,.81,grain.b*.63+coarse.b*.37);
 base*=1.-drain*(.077+.099*belly)*(1.-smoothstep(2.24,2.93,y))-.038*grain.a;
 spec=.71;
 float windowLight=0.;
 if(z> -7.04&&z<5.45){
  float pitch=.776;
  float along=(z+6.62)/pitch;
  vec2 at=vec2((fract(along+.5)-.5)*pitch,y-2.719);
  float win=apRim(at,vec2(.133,.173),.094);
  float rim=apFill(win-.039),rubber=apFill(win-.012),pane=apFill(win+.007);
  float shade=apHash(vec2(floor(along+.5),key+3.));
  base=mix(base,vec3(.546,.603,.628),rim);
  base=mix(base,vec3(.024,.052,.066),rubber);
  vec3 tint=mix(vec3(.071,.131,.17),vec3(.015,.033,.056),smoothstep(-.17,.155,at.y));
  tint+=vec3(.38,.49,.58)*smoothstep(.086,.178,at.y+at.x*.47)*(.32+.62*shade);
  base=mix(base,tint,pane);
  windowLight=pane*step(.79,shade)*.22;
  spec+=pane*.32;
  relief-=.012*pane;
 }
 if(z> -13.12&&z< -10.01){
  float ax=abs(body.x);
  float cut=min(min(y-(2.209+ax*.13),2.617+.15*ax-y),min(z+12.999,-10.29-z));
  float bars=max(1.-smoothstep(.022,.046,ax),1.-smoothstep(.032,.061,abs(z+11.655)));
  float mask=apFill(-cut);
  base=mix(base,vec3(.28,.331,.358),apFill(-cut-.032));
  vec3 cab=mix(vec3(.018,.051,.077),vec3(.141,.245,.318),smoothstep(2.24,2.75,y));
  base=mix(base,cab,mask*(1.-bars));spec+=mask*.59;
 }
 if(z> -8.04&&z<6.77){
  vec2 hatch=skin-vec2(z<0.?-7.4:6.04,2.464);
  float door=apRim(hatch,vec2(.394,.795),.104);
  float seam=apFill(abs(door)-.014);
  base=mix(base,vec3(.165,.212,.221),seam);
  base=mix(base,vec3(.041,.086,.108),apFill(apRim(hatch-vec2(0.,.348),vec2(.115,.146),.069)));
  base=mix(base,vec3(.553,.117,.018),apFill(apRim(hatch-vec2(.183,-.14),vec2(.104,.028),.013)));
 }
 if(z> -6.88&&z< -1.82){
  vec2 st=(skin-vec2(-4.488,2.087))*vec2(port/3.56,1./.835)+.5;
  vec4 decal=apInk(0.,st);base=mix(base,decal.rgb,decal.a);
 }
 if(z>3.03&&z<5.86){
  vec2 st=(skin-vec2(4.558,2.286))*vec2(port/1.711,1./.389)+.5;
  vec4 reg=apInk(1.+key,st);base=mix(base,reg.rgb,reg.a);
 }
 if(body.x>0.){
  float hold=apRim(skin-vec2(z>0.?4.46:-5.274,1.73),vec2(.891,.32),.068);
  base*=1.-apFill(abs(hold)-.012)*.565;
 }
 totalEmissiveRadiance+=windowLight*vec3(1.,.659,.343)*apNight;
 reflectivity=.38;
`;
const floorFinish=`
 vec4 usage=texture2D(apMarks,pos.xz/vec2(128.,104.)+.5);
 float track=usage.a*(.42+.86*grain.r);
 float oil=dot(usage.rgb,apStains);
 oil=clamp(oil*(.57+.58*grain.g+.25*grit),0.,1.);
 float fissure=grain.a*smoothstep(.49,.68,coarse.g);
 if(type==7.){
  vec2 tile=(flatPos+vec2(.12,.26))/.76;
  float seam=apGrid(tile,vec2(.0049));
  float traffic=1.-smoothstep(.35,2.02,abs(pos.x+41.51));
  base*=.914+.113*apHash(floor(tile))+.035*grain.r-.38*seam;
  base*=1.-.094*traffic*coarse.g;
  if(abs(pos.x+41.76)<1.47)base*=vec3(.845,.911,.945);
  if(abs(abs(pos.x+41.76)-1.48)<.043)base=vec3(.492,.354,.097);
  reflectivity=.26+.145*traffic;
  spec=.55;relief-=seam*.003;
 }else if(type==6.){
  vec2 repairs=flatPos/vec2(2.89,4.71);
  vec2 grid=abs(fract(repairs)-.5);
  float repairMask=step(.829,apHash(floor(repairs)))*(1.-smoothstep(.307,.33,max(grid.x,grid.y)+.058*grain.g));
  base*=.646+.489*grit+.19*coarse.g-.224*repairMask-.661*fissure;
  base*=1.-.48*track;relief-=.005*fissure+.004*repairMask;
  spec=.104;
 }else{
  vec2 grid=(flatPos+vec2(.29,1.04))/(type==24.?vec2(3.9,4.5):vec2(5.23,5.11));
  float seam=apGrid(grid,vec2(.00257));
  float lip=apGrid(grid+.0041,vec2(.0019));
  float curtain=apLine((flatPos.x+flatPos.y*.072)*12.,.052);
  base*=.825+.115*apHash(floor(grid))+.133*coarse.r+.095*grit-.37*seam+.095*lip-.029*curtain;
  base*=1.-.391*fissure-.45*track;
  relief-=.006*seam+.003*fissure;
  spec=type==24.?.31:.123;
 }
 if(type!=7.){
  base=mix(base,vec3(.022,.028,.026),oil*.81);
  spec=mix(spec,apGloss*.956,oil);
  float water=wet*clamp(.372+.675*coarse.g-.173*grain.r,0.,1.);
  base*=1.-.309*water;
  reflectivity=apGloss*max(oil*.42,water*.92);
  spec+=water*apGloss*.71;
  if(apGloss<.5&&oil>.001)spec=0.;
 }
`;
const logic=`
 vec3 pos=apWorld,fn=normalize(apNormal);
 float type=floor(apInfo.x+.5),key=apInfo.y;
 vec2 flatPos=pos.xz;
 vec2 uv=abs(fn.y)>.69?flatPos:vec2(pos.x*abs(fn.z)+pos.z*abs(fn.x),pos.y);
 vec2 dims=max(apUV.zw,vec2(.0001)),st=apUV.xy/dims;
 vec2 margin=min(apUV.xy,dims-apUV.xy);
 float edge=max(0.,min(margin.x,margin.y));
 vec4 grain=texture2D(apGrain,uv*vec2(.199,.213)+.21);
 vec4 coarse=texture2D(apGrain,mat2(.058,-.024,.024,.058)*uv+.52);
 float grit=grain.r*.68+coarse.r*.32;
 vec3 sampleP=pos+fn*.127;
 vec2 fieldScale=vec2(7.5/1024.,7.5/896.);
 vec4 field=texture2D(apDepth,sampleP.xz*fieldScale+.5);
 vec2 projected=sampleP.xz+vec2(.5333333,-.4666667)*sampleP.y;
 float sunHeight=texture2D(apDepth,projected*fieldScale+.5).r*17.;
 float sunOpen=1.-smoothstep(.094,.337,sunHeight-sampleP.y);
 float covered=smoothstep(.127,.532,field.g*17.-sampleP.y);
 float contact=field.b*(1.-smoothstep(.041,.87,pos.y));
 float wet=apWet*(1.-covered);
 float apSun=mix(.066,1.,sunOpen)*mix(1.,.105,apNight*(1.-apStorm));
 float apAmbient=(1.-covered*(.192+.414*field.a))*(1.-.514*contact)*mix(1.,.32,apNight);
 vec3 base=diffuseColor.rgb;
 float spec=.217,reflectivity=0.;
 float relief=(grain.r-.5)*.00128;
 float rim=1.-smoothstep(.002,.016,edge);
 if(type==5.||type==6.||type==7.||type==24.){
 ${floorFinish}
 }else if(type==1.){
  vec2 wall=(uv+vec2(.69,.11))/vec2(2.72,1.66);
  float joints=apGrid(wall,vec2(.0029,.0046));
  float tie=length((abs(fract(wall)-.5)-vec2(.382,.335))*vec2(2.72,1.66));
  float pin=1.-smoothstep(.011,.024+fwidth(tie),tie);
  float rain=smoothstep(.576,.756,grain.b*.64+coarse.b*.36+.083*(1.-fract(wall.y)));
  float dust=1.-smoothstep(.06,.63+coarse.g*.36,pos.y);
  base*=.891+.074*apHash(floor(wall))+.137*grit-.3*joints-.21*pin-.141*rain-.147*dust-.106*grain.a;
  base=mix(base,vec3(.407,.316,.217),dust*.15);
  relief-=.004*joints+.003*pin;
  spec=.081;
 }else if(type==2.||type==4.||type==21.){
  bool corrugated=type!=2.;
  vec2 panel=uv/(corrugated?vec2(3.12,2.81):vec2(1.45,.742));
  float joint=apGrid(panel,vec2(.004,.007));
  float jointHi=apGrid(panel+.01,vec2(.002,.003));
  float along=(type==21.?uv.y:uv.x)*6.26;
  float rib=corrugated?apLine(along,.172):0.;
  base*=.913+.078*apHash(floor(panel))+.08*grain.b-.35*joint+.083*jointHi-.118*rib;
  if(corrugated)base+=.034*apLine(along+.213,.049);
  base*=1.-.088*smoothstep(.61,.826,grain.b+.077*coarse.g)-.126*grain.a;
  relief+=min(.018,edge)*.27-.0042*joint-.009*rib;
  spec=.486;reflectivity=.124;
 }else if(type==3.){
  vec2 panes=vec2(floor(uv.x/1.744),floor(uv.y/4.86));
  vec3 refl=reflect(normalize(pos-cameraPosition),fn);
  float sky=smoothstep(-.26,.38,refl.y+grain.b*.011);
  float band=1.-smoothstep(.012,.052,abs(refl.y+.047*refl.x-.12));
  base*=.625+.287*apHash(panes)+.451*sky-.12*rim;
  base*=1.-.095*smoothstep(.565,.771,grain.b+.064*coarse.g);
  totalEmissiveRadiance+=vec3(.112,.228,.346)*(.07+sky*.26+band*.37)*mix(1.,.17,apNight);
  if(pos.y>13.)totalEmissiveRadiance+=apNight*vec3(.072,.132,.155)*(.34+.49*apHash(panes));
  spec=.96;reflectivity=.87;relief=0.;
 }else if(type==8.){
  vec2 panel=flatPos/vec2(.62,1.24);
  float joint=apGrid(panel,vec2(.012,.007));
  float rail=apLine(flatPos.x/3.72,.023);
  float slot=apLine(flatPos.x/.124,.193);
  base=vec3(.668,.70,.708)*(.965-.51*joint-.62*rail-.13*slot+.052*apHash(floor(panel)));
  if(pos.x< -30.&&apLine(flatPos.x/7.44,.106)>.5)base*=vec3(.792,.656,.503);
  relief-=.005*joint+.005*slot;
  totalEmissiveRadiance+=base*mix(.16,.19,apNight)*(1.-apStorm*.64);
 }else if(type==9.){
  float loss=smoothstep(.591,.792,grain.g*.48+coarse.g*.34+grit*.18+.084*rim);
  base*=.84+.23*grain.r-.46*loss;
  spec=.126+apGloss*wet*.29;
 }else if(type==10.){
  float lip=key==2.?apUV.x:margin.y;
  float edgePaint=1.-smoothstep(.043,.061,lip);
  if(key==0.)edgePaint=1.-smoothstep(.114,.138,min(margin.x,margin.y));
  float grip=apLine((key==2.?pos.x:pos.z)*15.41,.067);
  base*=.72+.14*grit-.146*grip;
  base=mix(base,vec3(.69,.426,.031),edgePaint*(.71+.285*grain.g));
  relief+=grip*.002;
 }else if(type==11.){
 ${jet}
 }else if(type==12.){
  base*=.726+.17*grain.r+.164*apLine(uv.y*18.,.17);
  if(pos.x< -45.5&&pos.z>18.4&&pos.z<23.6&&fn.y>.7){
   float onEnd=step(abs(pos.z-21.)*1.20,abs(pos.x+49.));
   float belt=apLine(mix(pos.x,pos.z,onEnd)*6.4,.063);
   base*=1.-.56*belt;relief-=.005*belt;
  }
  spec=.118;
 }else if(type==13.||type==14.){
  vec4 ink=apInk(floor(key+.5),st);
  base=mix(base,ink.rgb,ink.a);
  if(type==13.)totalEmissiveRadiance+=base*mix(.378,1.,apNight)*(1.-apStorm*.52);
  spec=.048;relief=0.;
 }else if(type==15.||type==16.){
  float pulse=(type==16.?apPulse(key):1.);
  totalEmissiveRadiance+=base*pulse*mix(.819,3.14,apNight);
  spec=.05;
 }else if(type==17.){
  float groove=apLine((abs(fn.y)>.85?uv.x:uv.y)*17.4,.21);
  base*=.39+.63*groove;relief+=.009*groove;
 }else if(type==18.){
  base*=.769+.225*grain.r+.14*rim;
  float hole=apLine(uv.x*37.,.123)*apLine(uv.y*37.,.116);
  base*=1.-.49*hole;spec=.21;
 }else if(type==19.){
  vec2 local=(pos.xz-(key>.5?vec2(34.,29.):vec2(5.,1.)))/(key>.5?.72:1.);
  float span=abs(local.x);
  float a=local.y-(span-1.)*.30;
  float flap=1.-smoothstep(.01,.019+fwidth(a),abs(a-1.397));
  float panel=apLine(span*.481,.0048);
  float lead=1.-smoothstep(.102,.163,abs(local.y+2.-(span-.8)*.4902));
  base*=.97-.31*flap-.126*panel-.17*lead-.035*grain.b;
  relief-=.005*flap+.002*panel;spec=.69;reflectivity=.36;
 }else if(type==20.){
  base*=.89+.21*grain.r;
 }else if(type==22.){
  float exhaust=smoothstep(.45,1.08,(pos.z-(pos.x>20.?29.:1.))*.5);
  base*=1.-exhaust*(.114+.22*grain.b)-.052*grain.a;
  spec=.73;reflectivity=.428;
 }else if(type==25.){
  base*=.81+.21*grain.b-.167*apLine(uv.x*12.83,.068);
 }else{
  base*=.934+.077*grain.b+.039*rim;
  relief+=min(.012,edge)*.24;spec=.52;reflectivity=.145;
 }
 base*=mix(vec3(1.),vec3(.784,.923,1.07),apWet);
 base*=1.-.115*contact-.074*wet;
 diffuseColor.rgb=max(vec3(.00025),base);
 // Tiny profile in screen derivatives. Fade out before seams alias.
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 sx=cross(dy,normal),sy=cross(normal,dx);
 float det=dot(dx,sx);
 vec3 slope=sx*dFdx(relief)+sy*dFdy(relief);
 float nearDetail=1.-smoothstep(5.,21.,vViewPosition.z);
 normal=normalize(normal-slope*(nearDetail*sign(det)/max(.00000001,abs(det))));
 specularStrength*=spec;
 vec3 circuit=vec3(.968,.798,.591)*apInfo.z*mix(.028,.872,apNight)*mix(1.,.37,apStorm);
 circuit+=vec3(.76,.897,1.)*apInfo.w*mix(.218,.876,apNight)*mix(1.,.521,apStorm);
 totalEmissiveRadiance+=base*circuit*(1.-contact*.5);
 // Fresnel bands approximate a cold sky and pools around the real fixtures.
 if(reflectivity>.0){
  vec3 ray=reflect(normalize(pos-cameraPosition),fn);
  float fres=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float horizon=1.-smoothstep(.045,.18,abs(ray.y-.063));
  vec3 sky=mix(vec3(.086,.103,.112),vec3(.379,.611,.826),smoothstep(-.3,.37,ray.y));
  sky*=mix(.836,.113,apNight)+.758*apFlash;
  vec3 bounce=sky*(.11+fres*fres+horizon*.223);
  bounce+=circuit*(.025+.154*fres*fres)*smoothstep(.17,.78,grain.b);
  if(apGloss>.5 && wet>.01 && (type==5.||type==6.) && ray.y>.045){
   // Intersect the broken reflection direction with the plane of the
   // fixed light heads. Streaks move with the eye, never with random time.
   vec2 hit=pos.xz+ray.xz*((7.9-pos.y)/max(.045,ray.y));
   hit+=ray.xz*((grain.g-.5)*5.9+(grain.r-.5)*2.67);
   float spot=texture2D(apLights,hit/vec2(128.,104.)+.5).r;
   bounce+=vec3(1.,.83,.639)*spot*(.36+fres)*(.46+grit)*mix(1.,.49,apStorm);
  }
  totalEmissiveRadiance+=reflectivity*bounce;
 }
`;

const direct=T.ShaderChunk.lights_fragment_begin
 .replace('getPointLightInfo( pointLight, geometryPosition, directLight );',
 'getPointLightInfo( pointLight, geometryPosition, directLight );\n if(pointLight.distance>6.9 && pointLight.decay==1.5)directLight.color=vec3(0.);')
 .replace('getDirectionalLightInfo( directionalLight, directLight );',
 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=apSun;');
export function terminalMaterial(u){
 const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x424953,shininess:31});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader=vary+`
   attribute vec4 apPanel,apData;
   attribute vec3 apDelta;
   uniform float apRange,apClock,apWet;
  `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   apInfo=apData;apUV=apPanel;apNormal=normal;
   if(apData.x==20.){
    float w=clamp((position.x-67.21)/3.31,0.,1.);
    float phase=apClock*(1.64+.41*apWet)-w*3.34;
    transformed.z+=w*(.31*sin(phase)+.073*cos(phase*2.59));
    transformed.y+=w*(.122*cos(phase)+.34*apWet);
   }
   if(apRange>0.&&any(notEqual(apDelta,vec3(0.)))){
    vec3 d=apDelta/320.;
    transformed-=d*smoothstep(apRange*.73,apRange,distance(cameraPosition,position-d));
   }
   apWorld=transformed;`);
  s.fragmentShader=vary+head+s.fragmentShader
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+logic)
   .replace('#include <lights_fragment_begin>',direct)
   .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=apAmbient;');
 };
 mat.customProgramCacheKey=()=>'terminal09-surfaces-r1';
 return mat;
}
export function distantMaterial(u){
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader='attribute float apSignal;varying float apLight;\n'+s.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\napLight=apSignal;');
  s.fragmentShader='varying float apLight;uniform float apNight,apClock,apStorm;\n'+s.fragmentShader
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     float pulse=apLight>1.5?.16+.84*step(.71,sin(apClock*4.67)):1.;
     totalEmissiveRadiance+=diffuseColor.rgb*step(.5,apLight)*pulse*mix(.92,4.4,apNight);
     diffuseColor.rgb*=mix(1.,mix(.175,.77,apStorm),apNight);`)
    .replace('#include <fog_fragment>',`#include <fog_fragment>
     #ifdef USE_FOG
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.054+.246*smoothstep(18.,113.,vFogDepth));
     #endif`);
 };
 mat.customProgramCacheKey=()=>'terminal09-airside-r1';
 return mat;
}
