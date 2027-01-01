// Air support, D-09 and THOR share the same three GPU batches and noise
// texture. Simulation events are copied on arrival. No actor references,
// damage checks or ordnance slots outlive an effect in this pool.
import * as T from './three.module.min.js';
import {clamp} from './physics.js';
import {randomStream,obstruction} from './navigation.js';
import {keepParticle} from './graphics-profile.js';
import {floorAt} from './ordnance.js';

const TAU=2*Math.PI, sat=x=>clamp(x,0,1);
const fraction=x=>x-Math.floor(x);
const hash=i=>fraction(52.982*fraction(i*.06711+.005837));
const SECTORS=48, WAVES=12, POOL=24;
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
 const mesh=new T.Mesh(geo,mat);mesh.name='Impacto / '+name;mesh.visible=false;
 mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);return mesh;
}
export const common=`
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
export const frag=`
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
  float flow=(field.x-.5)*.89+(field.y-.5)*.37+(fine-.5)*.48;
  float body=smoothstep(.0,.49,.86-rr+flow)*smoothstep(.0,.26,1.-rr);
  float temp=clamp(data.w*(1.22-.62*rr+flow),0.,1.);
  float fold=smoothstep(.41,.72,field.y+.27*flow);
  vec3 ash=dye.rgb*(.70+.53*fold+.27*flow+.15*plane.y-.19*rr);
  ash+=vec3(.43,.137,.018)*smoothstep(.23,.74,fine)*data.w;
  vec3 fire=mix(vec3(.54,.052,.009),vec3(1.,.51,.063),smoothstep(.09,.69,temp));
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
export class Batch{
 constructor(scene,uniforms,n,name,shader,order,add,trail=null){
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
  this.mesh=group(scene,name,g,uniforms,trail||facing,shader,order,add);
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
  flash+=.27*(1.-smoothstep(.01,.135,abs(wave.y+.48+.35*dust)));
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
  const f=t/.63,r=(.32+8.4*(1-(1-f)**2))*s.scale,a=(1-f)**1.32;
  let i=this.count++*(SECTORS+1)*2;
  for(let j=0;j<=SECTORS;j++){
   const phase=j*TAU/SECTORS,rough=Math.sin(phase*9+s.seed+f*4)+.5*Math.cos(phase*16-s.seed);
   const center=r*(1+.031*rough),width=(.23+.65*f)*(.9+.2*rough)*s.scale;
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


function slot(){
 return {active:false,born:0,seed:0,x:0,y:0,z:0,kind:'',ground:false,dist:0,block:false,
  speed:1,scale:1,slopeX:0,slopeZ:0,deck:[null],edge:new Float32Array(SECTORS+1)};
}
export class ImpactView{
 constructor(view){
  this.view=view;this.tex=turbulence();
  this.uniforms={turbulenceMap:{value:this.tex},flightTime:{value:0}};
  this.clock=this.uniforms.flightTime;
  this.cloud=new Batch(view.scene,this.uniforms,216,'Convección',cloud,7,false);
  this.waves=new Pressure(view.scene,this.uniforms);
  this.light=new Batch(view.scene,this.uniforms,416,'Plasma y brasas',glow,11,true);
  this.pool=Array.from({length:POOL},slot);this.serial=0;
  this.bias=1;this.frameCost=1/60;this.running=false;
  this.a=new T.Vector3();this.b=new T.Vector3();this.flash=new T.Vector4(0,0,0,0);
  this.kick=0;this.at=-Infinity;
 }
 // The heat pulse is part of the existing surface shader. The space
 // background, signals, glass and other objects never receive this uniform.
 bindSurface(mat){
  const pulse=this.flash,prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(shader,renderer){
   prior.call(this,shader,renderer);
   shader.uniforms.hitHeat={value:pulse};
   shader.vertexShader='varying vec3 hitWorld;\n'+shader.vertexShader.replace(
    '#include <project_vertex>','#include <project_vertex>\nhitWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 hitWorld;uniform vec4 hitHeat;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
    if(hitHeat.w>0.){
     vec3 toHit=hitWorld-hitHeat.xyz;
     float d=dot(toHit,toHit);
     float atten=max(0.,1.-d*.012);
     outgoingLight+=vec3(1.,.31,.043)*hitHeat.w*atten*atten/(1.+.3*d);
    }
    #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>key+'-impact-heat';
 }
 // Copy the contact here, before a new salvo can recycle the projectile.
 // A blast on a wall or in the air gets a free fireball, never ground dust.
 ignite(p,kind){
  const v=this.view,m=v.match,cam=v.camera.position;
  const s=this.pool[this.serial++%POOL],air=kind==='airstrike',drone=kind==='d09';
  s.active=this.running=true;s.born=m.time;s.kind=kind;
  s.seed=kind==='thor'?p.seed:hash(this.serial*21.67+m.time)*96;
  s.scale=air?1.92:drone?.56:1;
  s.speed=air?.64:drone?1.53:1;
  s.x=p.x;s.y=p.y-(air?.12:0);s.z=p.z;
  const floor=floorAt(m.world,s,.46);
  s.ground=!!floor;
  if(floor){
   s.y=floor.y;s.slopeX=floor.c.slopeX||0;s.slopeZ=floor.c.slopeZ||0;
   s.deck[0]=s.y>.02&&!floor.c.terrain?floor.c:null;
   this.limits(s);s.deck[0]=null;
  }
  if(kind!=='thor'){
   this.a.set(s.x,s.y+.16,s.z);
   s.dist=this.a.distanceTo(cam);
   s.block=obstruction(m.world.colliders,this.a,cam)<.99999;
   const power=sat(1-s.dist/(drone?22:67))**1.45*(s.block?.47:1)*(drone?.38:1.35);
   this.kick=Math.min(1.48,.60*this.vibration()+power);this.at=m.time;
  }
  return s;
 }
 vibration(){return this.kick*sat(1-(this.view.match.time-this.at)/.42)**2}
 // Clip the front once per contact, against walls and elevated slab edges.
 limits(s){
  const a=this.a.set(s.x,s.y+.13,s.z),b=this.b,r=10*s.scale;
  const near=this.view.match.world.query(s.x,s.z,r);
  for(let j=0;j<SECTORS;j++){
   const dx=r*cos[j],dz=r*sin[j];
   b.set(s.x+dx,a.y+s.slopeX*dx+s.slopeZ*dz,s.z+dz);
   let reach=r*obstruction(near,a,b);
   if(s.deck[0]){
    a.y-=.16;b.y-=.16;
    reach=Math.min(reach,r*(1-obstruction(s.deck,b,a)));a.y+=.16;
   }
   s.edge[j]=Math.max(0,reach-.04);
  }
  s.edge[SECTORS]=s.edge[0];
 }
 // Match the support mesh's interpolated position. Sample the actual
 // parabolic path backwards so the wake stays attached at every angle.
 exhaust(b,time,alpha,ratio){
  const u=sat((time-b.start)/b.duration);
  const px=b.previous.x+(b.x-b.previous.x)*alpha;
  const py=b.previous.y+(b.y-b.previous.y)*alpha;
  const pz=b.previous.z+(b.z-b.previous.z)*alpha;
  const dx=b.target.x-b.origin.x,dy=b.target.y-b.origin.y,dz=b.target.z-b.origin.z;
  const v=this.view.camera.matrixWorldInverse.elements;
  const size=.89+.15*Math.sin(39*time+b.id)+.28*u;
  const dir=Math.atan2(-v[0]*dx-v[4]*2*u*dy-v[8]*dz,v[1]*dx+v[5]*2*u*dy+v[9]*dz);
  for(let i=0;i<13;i++){
   if(i>4&&!keepParticle(i,ratio))continue;
   const f=i/13,d=Math.min(u,f*.074),r=size*(.48+f*.77);
   const x=px-dx*d,y=py+dy*d*(d-2*u),z=pz-dz*d;
   this.light.put(x,y,z,r,r*(2.2+u),dir,0,1-f,i<4?0xffe583:0xff530e,(1-f)**2*.92);
   if(i>2&&i%3===0)this.cloud.put(x,y,z,r*.48,r*.92,dir,b.id+i,.6*(1-f),0x63574d,(1-f)*.43);
  }
 }
 burst(s,t,ratio){
  const air=s.kind==='airstrike',drone=s.kind==='d09',seed=s.seed;
  const x=s.x,y=s.y+.095,z=s.z,scale=s.scale;
  const power=(.90+.23*hash(seed))*scale,rise=1-Math.exp(-11*t);
  const r=(.38+2.14*rise)*power,fade=sat((1.98-t)*1.35);
  const cam=this.view.camera.position,mat=this.view.camera.matrixWorldInverse.elements;
  const proximity=sat((Math.hypot(cam.x-x,cam.z-z,cam.y-y)/scale-.5)/6);
  const size=.36+.64*proximity;
  if(s.ground)this.waves.draw(s,t,s.edge);
  if(t<.75){
   // White-hot ignition followed by a smaller orange afterburn.
   const pulse=Math.exp(-11*t),halo=(2.6+rise*6.5)*scale*size;
   const glow=3.2*pulse+.55*Math.exp(-5*t);
   if(glow>.035&&glow*scale>this.flash.w)this.flash.set(x,y+1.65*scale,z,glow*scale);
   this.light.put(x,y+.71*scale,z,halo,halo*.92,0,0,.71,drone?0x67bbff:0xff6011,pulse);
   this.light.put(x,y+.46*scale,z,r*1.75*size,r*1.42*size,0,0,1,0xffc454,1.58*Math.exp(-5.8*t));
   if(air){
    const jet=power*(1.25+3.02*rise);
    this.cloud.put(x,y+jet*.72,z,jet*.42*size,jet*1.18*size,.08*Math.sin(seed),seed+2,
      sat(1.14-t*1.57),0x553c34,.87*sat(1-t*1.4)*size);
    this.light.put(x,y+jet*.23,z,halo*1.56,halo*.26,0,0,.64,0xff8618,1.4*Math.exp(-6*t));
   }
  }
  // Crown, turbulent column and cooler rolling lobes. Small lateral
  // eddies lift at different rates. Prefer the central body under load.
  const lobes=air?10:drone?5:7;
  for(let k=0;k<lobes;k++){
   if(k>1&&!keepParticle(k,ratio))continue;
   const phase=k*2.4+seed,spin=Math.sin(phase),f=hash(phase);
   const spread=k===0?0:rise*(.83+f*1.59)*scale;
   const h=(k===0?1.04+rise*1.33+t*4.1:.31+rise*(.73+f*.99)+t*(1.64+f*2))*power;
   const w=r*(k===0?.96:.45+.25*f)*(1+t*.28)*size;
   const heat=sat(1.23-t*(1.74+.61*f)+.065*Math.sin(18*t+phase));
   const opacity=(k===0?.93:.63)*fade*(.23+.77*proximity)*(.58+.42*heat);
   const lift=s.ground?h:h*.62-.52*power;
   this.cloud.put(x+spin*spread+.49*t*scale,y+lift,z+Math.cos(phase)*spread,
    w,w*(k===0?1.48:1.12),k===0?.13*spin:phase+t*spin*.74,phase,heat,
    k%2?0x655953:0x444149,opacity);
  }
  if(t>=1)return;
  if(s.ground)for(let k=0;k<12;k++){
   if(!keepParticle(k,ratio))continue;
   const j=(k*4+(seed|0))%SECTORS,f=hash(seed+j);
   const d=Math.min(s.edge[j],(.5+7.4*(1-Math.exp(-4.6*t)))*(.76+.24*f)*scale);
   if(d<.16)continue;
   const w=(.24+1.04*rise)*size*scale;
   this.cloud.put(x+cos[j]*d,y+d*(s.slopeX*cos[j]+s.slopeZ*sin[j])+(.21+t*f*.7)*scale,z+sin[j]*d,
    w,w*(.42+.21*f),.18*Math.cos(seed+j),seed+j,.38*sat(1-4*t),0xb3977a,.52*(1-t)*proximity);
  }
  // Short ballistic streaks projected in camera space. Blue-white ion
  // fragments are reserved for the D-09's existing electric discharges.
  const count=air?38:drone?18:25;
  for(let k=0;k<count;k++){
   if(!keepParticle(k,ratio))continue;
   const theta=seed+k*2.4,q=hash(theta+19),d=t*(2+hash(theta)*9),h=(4+q*11)*t-11*t*t;
   if(s.ground&&h<0)continue;
   const dx=d*Math.sin(theta),dz=d*Math.cos(theta),vy=h-11*t*t;
   const dir=Math.atan2(-(mat[0]*dx+mat[4]*vy+mat[8]*dz),mat[1]*dx+mat[5]*vy+mat[9]*dz);
   const color=drone&&k%2?0x7ed9ff:k%3?0xff8b17:0xffe282;
   this.light.put(x+dx*scale,y+h*scale,z+dz*scale,(.059+q*.068)*scale,(.13+.68*q*(1-t))*scale,
    dir,0,.69,color,(1-t)*1.18);
  }
 }
 flush(){this.cloud.flush();this.waves.flush();this.trail?.flush();this.light.flush()}
 update(dt){
  const v=this.view,m=v.match,bombs=m?.support?.bombs;
  if(!m||(!this.running&&!m.thor?.active&&!m.support?.flight))return;
  this.flash.w=0;this.clock.value=m.time;
  this.frameCost+=(Math.min(dt,.067)-this.frameCost)*.065;
  if(this.frameCost>.027)this.bias=.5;
  else if(this.frameCost<.019)this.bias=1;
  const ratio=Math.min(v.graphics?.particles??1,this.bias);
  this.approach?.(m.thor,ratio);
  if(bombs)for(let k=0;k<bombs.length;k++)if(bombs[k].active)
   this.exhaust(bombs[k],m.time,v.visualAlpha??1,ratio);
  this.running=!!(m.thor?.active||m.support?.flight);
  for(let i=0;i<this.pool.length;i++){
   const s=this.pool[i];if(!s.active)continue;
   const t=(m.time-s.born)*s.speed;
   if(t>=1.98||t<0){s.active=false;continue}
   this.running=true;this.burst(s,t,ratio);
  }
  if(m.rays?.alarm||m.nuclear?.restricted)this.flash.w=0;
  v.environment?.yard?.uniforms?.ydStrike?.value.copy(this.flash);
  this.flush();
 }
 reset(){
  this.running=false;this.at=-Infinity;this.kick=this.serial=this.flash.w=0;
  for(const s of this.pool)s.active=false;
  const flash=this.view.environment?.yard?.uniforms?.ydStrike?.value;
  if(flash)flash.w=0;
  this.flush();
 }
 dispose(){this.reset();this.tex.dispose()}
}
