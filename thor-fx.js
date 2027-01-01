// THOR-09: four bounded batches in the existing camera pass. No shadow
// casters, scene copies, render targets or light-count changes.
import * as T from './three.module.min.js';
import {clamp} from './physics.js';
import {randomStream,obstruction} from './navigation.js';
import {keepParticle} from './graphics-profile.js';
import {END} from './thor09.js';

const TAU=2*Math.PI, sat=x=>clamp(x,0,1);
const fraction=x=>x-Math.floor(x);
const hash=i=>fraction(52.982*fraction(i*.06711+.005837));
const SECTORS=48, WAVES=4;
const cos=new Float32Array(SECTORS+1),sin=new Float32Array(SECTORS+1);
for(let i=0;i<=SECTORS;i++){cos[i]=Math.cos(TAU*i/SECTORS);sin[i]=Math.sin(TAU*i/SECTORS)}

// Two independently tiled, band-limited fields shared by plasma, rolling
// combustion and pressure fronts. Generate once while loading this map.
function turbulence(){
 const N=128,rng=randomStream(4811),pixels=new Uint8Array(N*N*4);
 const cells=new Float32Array(64*64),layer=new Float32Array(N*N);
 for(let channel=0;channel<2;channel++){
  layer.fill(0);
  for(let size=4,amp=.51;size<=64;size*=2,amp*=.5){
   for(let i=0;i<size*size;i++)cells[i]=rng();
   for(let y=0;y<N;y++){
    const v=y*size/N,j=Math.floor(v),lo=j*size,hi=((j+1)%size)*size;
    const b=(v-j)**2*(3-2*(v-j));
    for(let x=0;x<N;x++){
     const u=x*size/N,i=Math.floor(u),k=(i+1)%size,a=(u-i)**2*(3-2*(u-i));
     layer[y*N+x]+=amp*((1-b)*((1-a)*cells[lo+i]+a*cells[lo+k])+b*((1-a)*cells[hi+i]+a*cells[hi+k]));
    }
   }
  }
  for(let i=0;i<layer.length;i++)pixels[i*4+channel]=Math.round(255*sat(.5+(layer[i]-.49)*1.19));
 }
 const tex=new T.DataTexture(pixels,N,N);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 return tex;
}
function group(scene,name,geo,uniforms,vertexShader,fragmentShader,order,add){
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
  blending:add?T.AdditiveBlending:T.NormalBlending,depthTest:true,depthWrite:false,
  side:T.DoubleSide,toneMapped:false});
 mat.forceSinglePass=true;
 const mesh=new T.Mesh(geo,mat);mesh.name='THOR / '+name;mesh.visible=false;
 mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);return mesh;
}
const common=`
 attribute vec4 anchor,form,tint;
 varying vec2 plane;
 varying vec4 dye,data;
`;
const facing=common+`
 void main(){
  plane=position.xy;data=form;dye=tint;
  vec2 offset=plane*vec2(anchor.w,form.x);
  float c=cos(form.y),s=sin(form.y);
  vec4 center=viewMatrix*vec4(anchor.xyz,1.);
  center.xy+=mat2(c,s,-s,c)*offset;
  gl_Position=projectionMatrix*center;
 }`;
const frag=`
 varying vec2 plane;
 varying vec4 dye,data;
 uniform sampler2D turbulenceMap;
 uniform float flightTime;
`;
// One advected low-frequency lobe and a faster, counter-rotating detail
// layer. Heat follows the folds of the smoke instead of a uniform disc.
const cloud=frag+`
 void main(){
  float rr=dot(plane,plane);
  if(rr>1.)discard;
  vec2 coord=plane*.34+vec2(data.z*.37,-data.z*.19-flightTime*.15);
  vec2 field=texture2D(turbulenceMap,coord).rg;
  float fine=texture2D(turbulenceMap,coord*2.13+field*.24+vec2(.0,flightTime*.33)).g;
  float flow=(field.x-.5)*.72+(field.y-.5)*.36+(fine-.5)*.31;
  float body=smoothstep(.0,.59,1.-rr+flow)*smoothstep(.0,.22,1.-rr);
  float temp=clamp(data.w*(1.22-.62*rr+flow),0.,1.);
  vec3 ash=dye.rgb*(.91+.38*flow+.17*plane.y-.27*rr);
  vec3 fire=mix(vec3(.53,.09,.015),vec3(1.,.49,.055),smoothstep(.08,.68,temp));
  fire=mix(fire,vec3(1.,.995,.87),smoothstep(.68,1.,temp));
  gl_FragColor=vec4(mix(ash,fire,smoothstep(.06,.44,temp)),body*dye.a);
 }`;
const glow=frag+`
 void main(){
  float r2=dot(plane,plane);
  if(r2>=1.)discard;
  float halo=(1.-r2)/(1.+9.*r2);
  float white=1.-smoothstep(.0,.18,r2);
  gl_FragColor=vec4(mix(dye.rgb,vec3(1.,.98,.88),white*data.w),dye.a*halo*halo*(1.8+.35*white));
 }`;
// A view-facing, subdivided strip oriented in world space. Tapering and
// transverse motion grow toward the trailing end, leaving the tip pinned.
const ribbon=common+`
 uniform float flightTime;
 void main(){
  float t=position.y;
  float wobble=(sin(15.*t+flightTime*18.+form.y)+.36*sin(31.*t-flightTime*25.))*t;
  vec3 center=anchor.xyz+vec3(form.z*t*t,form.x*t,form.w*t*t);
  vec3 v=cameraPosition-center;
  vec3 right=normalize(vec3(v.z+.0001,0.,-v.x)+vec3(.0,.00001,.0));
  center+=right*anchor.w*(position.x*(1.+.43*t)+wobble*.45);
  plane=position.xy;data=form;dye=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(center,1.);
 }`;
const ablation=frag+`
 void main(){
  float t=plane.y;
  vec2 flow=texture2D(turbulenceMap,vec2(.27*plane.x+data.y,t*1.38-flightTime*2.1)).rg-.5;
  float offset=plane.x+flow.x*(.11+t*.65);
  float width=clamp(.81-.48*t+flow.y*.32,.22,1.);
  float r=abs(offset)/width;
  float sheath=1.-smoothstep(.05,1.,r);
  float core=1.-smoothstep(.015,.26,r);
  float filament=1.-smoothstep(.0,.043,abs(abs(offset)-.28-flow.y*.25));
  vec3 heat=mix(vec3(1.,.073,.008),vec3(1.,.62,.09),sheath*sheath);
  heat=mix(heat,vec3(1.,1.,.93),clamp(core+.74*filament,0.,1.));
  float density=(.56*sheath+.67*core+.39*filament)*(1.-t)*(1.-t);
  gl_FragColor=vec4(heat,density*dye.a*(1.-smoothstep(.76,1.,abs(plane.x))));
 }`;

class Batch{
 constructor(scene,uniforms,n,name,shader,order,add,trail=false){
  const g=new T.InstancedBufferGeometry(),steps=trail?12:1,v=[],idx=[];
  for(let i=0;i<=steps;i++){
   const y=trail?i/steps:2*i-1;
   v.push(-1,y,0,1,y,0);
   if(i<steps){const a=2*i;idx.push(a,a+1,a+2,a+2,a+1,a+3)}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
  this.array=new Float32Array(n*12);
  this.buf=new T.InstancedInterleavedBuffer(this.array,12).setUsage(T.DynamicDrawUsage);
  for(const [i,key] of ['anchor','form','tint'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(this.buf,4,i*4));
  this.mesh=group(scene,name,g,uniforms,trail?ribbon:facing,shader,order,add);
  this.range={start:0,count:0};
  this.capacity=n;this.count=g.instanceCount=0;
 }
 put(x,y,z,w,h,angle,seed,temp,color,alpha){
  if(alpha<.006||this.count>=this.capacity)return;
  const a=this.array;let i=this.count++*12;
  a[i++]=x;a[i++]=y;a[i++]=z;a[i++]=w;a[i++]=h;a[i++]=angle;a[i++]=seed;a[i++]=temp;
  a[i++]=(color>>16&255)/255;a[i++]=(color>>8&255)/255;a[i++]=(color&255)/255;a[i]=alpha;
 }
 flush(){
  const n=this.count;this.mesh.visible=n>0;this.mesh.geometry.instanceCount=n;
  if(n){
   this.range.start=0;this.range.count=n*12;
   this.buf.clearUpdateRanges();this.buf.updateRanges.push(this.range);this.buf.needsUpdate=true;
  }
  this.count=0;
 }
}
const waveVS=`
 attribute vec3 radial;
 varying vec3 wave;
 void main(){wave=radial;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const waveFS=`
 uniform sampler2D turbulenceMap;
 varying vec3 wave;
 void main(){
  float dust=texture2D(turbulenceMap,vec2(wave.x*5.,wave.y*.45)).r;
  float ring=abs(wave.y+.32*(dust-.5));
  float flash=1.-smoothstep(.02,.24,ring);
  float body=(1.-smoothstep(.1,1.,ring))*(.24+.55*dust);
  gl_FragColor=vec4(mix(vec3(.99,.45,.11),vec3(1.,.93,.68),flash),wave.z*(flash*.72+body));
 }`;
class Pressure{
 constructor(scene,uniforms){
  const g=new T.BufferGeometry(),index=[];
  this.xyz=new T.BufferAttribute(new Float32Array(WAVES*(SECTORS+1)*6),3).setUsage(T.DynamicDrawUsage);
  this.ring=new T.BufferAttribute(new Float32Array(this.xyz.array.length),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<WAVES;i++)for(let j=0;j<SECTORS;j++){
   const k=(i*(SECTORS+1)+j)*2;index.push(k,k+1,k+2,k+1,k+2,k+3);
  }
  g.setAttribute('position',this.xyz);g.setAttribute('radial',this.ring);g.setIndex(index);
  this.mesh=group(scene,'Frente de presión',g,uniforms,waveVS,waveFS,9,true);
  this.count=0;
 }
 draw(s,t,edge){
  if(t>=.63||this.count>=WAVES)return;
  const f=t/.63,r=.32+8.4*(1-(1-f)**2),a=(1-f)**1.32;
  let i=this.count++*(SECTORS+1)*2;
  for(let j=0;j<=SECTORS;j++){
   const phase=j*TAU/SECTORS,rough=Math.sin(phase*9+s.seed+f*4)+.5*Math.cos(phase*16-s.seed);
   const center=r*(1+.031*rough),width=(.23+.65*f)*(.9+.2*rough);
   for(let k=-1;k<=1;k+=2){
    const d=Math.max(.03,Math.min(edge[j],center+width*k)),x=d*cos[j],z=d*sin[j];
    this.xyz.setXYZ(i,s.x+x,s.y+.083+s.slopeX*x+s.slopeZ*z+.035*rough,s.z+z);
    this.ring.setXYZ(i++,j/SECTORS,k,a*sat((edge[j]-center+width)/.37));
   }
  }
 }
 flush(){
  this.mesh.visible=this.count>0;this.mesh.geometry.setDrawRange(0,this.count*SECTORS*6);
  if(this.count)this.xyz.needsUpdate=this.ring.needsUpdate=true;
  this.count=0;
 }
}

export class ThorView{
 constructor(view){
  this.view=view;this.tex=turbulence();
  const u={turbulenceMap:{value:this.tex},flightTime:{value:0}};
  this.clock=u.flightTime;
  this.cloud=new Batch(view.scene,u,110,'Convección',cloud,7,false);
  this.waves=new Pressure(view.scene,u);
  this.trail=new Batch(view.scene,u,12,'Ablación',ablation,10,true,true);
  this.light=new Batch(view.scene,u,280,'Brasas',glow,11,true);
  this.edges=Array.from({length:18},()=>new Float32Array(SECTORS+1));
  this.last=-1;this.running=false;this.bias=1;this.frameCost=1/60;
  this.a=new T.Vector3();this.b=new T.Vector3();
 }
 // Clip each front against walls once at impact, and against the edge
 // of an elevated slab before it can spread across open air.
 limits(s,edge){
  const a=this.a.set(s.x,s.y+.13,s.z),b=this.b;
  const near=this.view.match.world.query(s.x,s.z,10);
  for(let j=0;j<SECTORS;j++){
   const dx=10*cos[j],dz=10*sin[j];
   b.set(s.x+dx,a.y+s.slopeX*dx+s.slopeZ*dz,s.z+dz);
   let r=10*obstruction(near,a,b);
   if(s.y>.02&&s.deck?.length){
    a.y-=.16;b.y-=.16;
    r=Math.min(r,10*(1-obstruction(s.deck,b,a)));a.y+=.16;
   }
   edge[j]=Math.max(0,r-.04);
  }
  edge[SECTORS]=edge[0];
 }
 descend(s,age,ratio){
  const t=sat((age-s.entry)/(s.eta-s.entry)),seed=s.seed;
  const h=s.peak*(1-t*t*t),x=s.x+h*h*.00045*Math.sin(seed),z=s.z+h*h*.00054*Math.cos(seed);
  const y=s.y+h+.08,amp=(.84+.25*hash(seed))*(1+.086*Math.sin(46*age+seed));
  const len=(9+25*t*t)*(1+.23*Math.sin(seed+age*6)),w=(.46+.52*hash(2*seed))*amp;
  const fade=sat(t*8);
  this.trail.put(x,y,z,w,len,seed,.96*Math.sin(seed),.93*Math.cos(seed),0xffffff,fade*1.25);
  this.light.put(x,y,z,w*3.3,w*3.8,0,0,.22,0xff5e0d,.67*fade);
  this.light.put(x,y,z,w*.79,w*1.3,0,0,1,0xffed9a,fade);
  for(let k=0;k<10;k++){
   if(!keepParticle(k,ratio))continue;
   const a=seed+k*2.4,v=fraction(age*(1.3+hash(a))+k*.618+seed),d=(.45+v*2.5)*w;
   this.light.put(x+d*Math.sin(a),y+v*len*.65,z+d*Math.cos(a),.065,.14+.46*v,.07*Math.sin(a),0,.47,0xffac45,fade*(1-v));
  }
 }
 burst(s,t,edge,ratio){
  const x=s.x,y=s.y+.11,z=s.z,seed=s.seed;
  const power=.90+.23*hash(seed),rise=1-Math.exp(-11*t),r=(.4+2.14*rise)*power;
  const fade=sat((1.98-t)*1.3),cam=this.view.camera.position;
  const proximity=sat((Math.hypot(cam.x-x,cam.z-z,cam.y-y)-.4)/5.6);
  const size=.44+.56*proximity;
  this.waves.draw(s,t,edge);
  if(t<.55){
   const pulse=Math.exp(-11*t),halo=(2.6+rise*6.5)*size;
   this.light.put(x,y+.8,z,halo,halo*.92,0,0,.5,0xff720e,pulse*.92);
   this.light.put(x,y+.43,z,r*1.55,r*1.34,0,0,1,0xffca46,1.5*Math.exp(-6*t));
  }
  // Turbulent column, outward lobes and cooling soot. Keep near-camera
  // transparent coverage bounded even when looking directly into the hit.
  for(let k=0;k<7;k++){
   if(k>1&&!keepParticle(k,ratio))continue;
   const phase=k*2.4+seed,spin=Math.sin(phase),f=hash(phase);
   const spread=k===0?0:rise*(.85+f*1.5);
   const h=k===0?1.04+rise*1.3+t*4.1:.34+rise*(.8+f*.85)+t*(1.7+f*2);
   const w=r*(k===0 ? .98 : .47+.21*f)*(1+t*.27)*size;
   const heat=sat(1.19-t*(1.78+.58*f));
   const opacity=(k===0 ? .89 : .52)*fade*(.27+.73*proximity)*(.54+.46*heat);
   this.cloud.put(x+spin*spread+.46*t,y+h*power,z+Math.cos(phase)*spread,w,w*(k===0?1.52:1.13),
      phase+t*spin*.64,phase,heat,k%2?0x584f4b:0x3e3c42,opacity);
  }
  if(t>.98)return;
  for(let k=0;k<12;k++){
   if(!keepParticle(k,ratio))continue;
   const j=k*4,f=hash(seed+j),d=Math.min(edge[j],(.5+7.4*(1-Math.exp(-4.6*t)))*(.76+.24*f));
   if(d<.16)continue;
   const w=(.24+1.04*rise)*size;
   this.cloud.put(x+cos[j]*d,y+d*(s.slopeX*cos[j]+s.slopeZ*sin[j])+.21+t*f*.7,z+sin[j]*d,
    w,w*(.42+.21*f),.18*Math.cos(seed+j),seed+j,.38*sat(1-4*t),0xb3977a,.52*sat(1-t)*proximity);
  }
  for(let k=0;k<26;k++){
   if(!keepParticle(k,ratio))continue;
   const theta=seed+k*2.4,q=hash(theta+19),d=t*(2+hash(theta)*9),h=(4+q*11)*t-11*t*t;
   if(h<0)continue;
   const dx=d*Math.sin(theta),dz=d*Math.cos(theta);
   const v=this.view.camera.matrixWorldInverse.elements;
   const dir=Math.atan2(-(v[0]*dx+v[8]*dz),v[1]*dx+v[5]*(h-11*t*t)+v[9]*dz);
   this.light.put(x+dx,y+h,z+dz,.036+q*.046,.08+.41*q*(1-t),dir,0,.63,k%3?0xff8b17:0xffdb73,(1-t)*1.15);
  }
 }
 update(dt){
  const v=this.view,op=v.match?.thor;
  if(!op?.active&&!this.running)return;
  const flash=v.environment?.yard?.uniforms?.ydStrike?.value;
  if(flash)flash.w=0;
  if(op?.active){
   if(this.last!==op.serial){this.last=op.serial;this.sampled=0}
   const age=this.clock.value=op.age;
   this.frameCost+=(Math.min(dt,.067)-this.frameCost)*.065;
   if(this.frameCost>.027)this.bias=.5;
   else if(this.frameCost<.019)this.bias=1;
   const ratio=Math.min(v.graphics?.particles??1,this.bias);
   for(let i=0;i<op.count;i++){
    const s=op.shots[i],t=age-s.eta;
    if(age<s.entry||t>=1.98)continue;
    if(!s.hit){this.descend(s,age,ratio);continue}
    if(i>=this.sampled){this.limits(s,this.edges[i]);this.sampled=i+1}
    this.burst(s,Math.max(0,t),this.edges[i],ratio);
    if(flash&&t<.49){
     const power=3.2*Math.exp(-11*t)+.55*Math.exp(-5*t);
     if(power>flash.w)flash.set(s.x,s.y+1.7,s.z,power*sat((END-age)*4));
    }
   }
  }
  this.running=!!op?.active;
  this.cloud.flush();this.waves.flush();this.trail.flush();this.light.flush();
 }
 dispose(){this.tex.dispose()}
}
