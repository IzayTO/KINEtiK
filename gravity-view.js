import * as T from './three.module.min.js';
import {clamp} from './physics.js';
import {obstruction} from './navigation.js';
import {GRAVITY as G} from './gravity.js';

const ease=x=>(x=clamp(x,0,1),x*x*(3-2*x));
// One local disc per emitter. The lensed far rim is drawn analytically,
// with no screen texture, background capture, shadow, or extra camera.
const screenVertex=`
 varying vec2 v;
 void main(){
  v=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const horizon=`
 varying vec2 v;
 uniform float clock,hot,fade;
 void main(){
  float r=length(v);
  if(r>1.)discard;
  float a=atan(v.y,v.x+0.00001);
  float rim=abs(r-.321);
  float thin=1.-smoothstep(.003,.017,rim);
  float aura=.013/(.013+rim*rim*11.);
  float u=a+5.6*r+clock*1.6;
  float veins=.56+.24*sin(5.*u+.91*sin(8.*r-clock))+.16*sin(11.*u+clock*2.3);
  vec2 p=mat2(.958,.287,-.287,.958)*v;
  // The dark horizon occludes the near and far sides of the flow.
  float curve=p.y-.16*max(0.,1.-p.x*p.x*3.);
  float disk=length(vec2(p.x,curve*3.4));
  float line=abs(disk-.68-.022*sin(6.*u-clock));
  float arc=(1.-smoothstep(.005,.135,line))*(.64+.36*cos(u*3.-clock));
  float orbit=fract(clock*.46+.28*sin(a+clock)+.35);
  float strand=abs(r-.33-.42*(1.-orbit)-.033*cos(a*2.-clock*2.));
  float fall=(1.-smoothstep(.0,.017,strand))*sin(orbit*3.14159);
  arc+=.51*fall*(.5+.5*cos(3.*a+clock*3.));
  float gas=(1.-smoothstep(.24,.94,r))*(.21+.74*veins);
  float outside=smoothstep(.306,.317,r);
  float energy=(gas+.78*arc+.82*aura+thin)*outside;
  vec3 violet=vec3(.51,.23,1.);
  vec3 color=violet*energy+vec3(.52,.42,.59)*(thin+arc*.84+aura*.48)*outside;
  float alpha=max(1.-outside,clamp(energy*1.6,0.,1.));
  float glow=1.-smoothstep(.06,.64,r);
  color=mix(color,violet*(.65+glow)+vec3(.94,.95,1.)*glow*glow,hot);
  alpha=mix(alpha,min(1.,glow*1.86+.44*(1.-r)),hot);
  gl_FragColor=vec4(color,alpha*(1.-smoothstep(.84,1.,r))*fade);
 }`;
const dustVertex=`
 uniform float clock,fade;
 varying float power;
 void main(){
  float f=fract(position.x+clock*(.39+.26*position.y));
  float r=1.62-1.29*f;
  float a=position.z*6.2831853+f*(2.75+5.75*f);
  vec3 p=vec3(cos(a)*r,sin(a)*r*.53+(position.y-.5)*r*.72,sin(a)*r*.68);
  p.y+=.25*p.x;
  vec4 q=modelViewMatrix*vec4(p,1.);
  power=fade*smoothstep(.0,.22,f)*(1.-smoothstep(.82,1.,f));
  gl_Position=projectionMatrix*q;
  gl_PointSize=clamp((9.+14.*position.y)/max(1.,-q.z),1.,6.);
 }`;
const dustFragment=`
 varying float power;
 void main(){
  vec2 p=gl_PointCoord-.5;
  gl_FragColor=vec4(.53+power*.39,.22+power*.49,1.,power*(1.-smoothstep(.015,.25,dot(p,p))));
 }`;

export class GravityView{
 constructor(view){
  this.view=view;
  const plane=new T.PlaneGeometry(2,2),seeds=new T.BufferGeometry();
  const points=new Float32Array(112*3);
  for(let i=0;i<points.length;i++)points[i]=(i*.754877666+i*i*.11317)%1;
  seeds.setAttribute('position',new T.BufferAttribute(points,3));
  this.offset=new T.Vector3();this.dir=new T.Vector3();this.check=new T.Vector3();
  this.pool=Array.from({length:G.limit},()=>{
   const uniforms={clock:{value:0},hot:{value:0},fade:{value:1}};
   const options={uniforms,transparent:true,depthWrite:false,toneMapped:false};
   const disc=new T.Mesh(plane,new T.ShaderMaterial({...options,vertexShader:screenVertex,fragmentShader:horizon}));
   const dust=new T.Points(seeds,new T.ShaderMaterial({...options,vertexShader:dustVertex,fragmentShader:dustFragment,blending:T.AdditiveBlending}));
   // Dynamic orbital bounds are wider than the seed cloud.
   dust.frustumCulled=false;dust.renderOrder=-1;
   disc.visible=dust.visible=false;
   view.scene.add(dust,disc);return {disc,dust,uniforms};
  });
  this.seeds=seeds;this.idle=true;
 }
 reset(){
  this.idle=true;
  for(const e of this.pool)e.disc.visible=e.dust.visible=false;
 }
 update(){
  const v=this.view,field=v.match.gravity;
  if(!field.count){if(!this.idle)this.reset();return;}
  this.idle=false;
  const budget=Math.round(112*(v.graphics?.particles??1));
  if(this.seeds.drawRange.count!==budget)this.seeds.setDrawRange(0,budget);
  for(const g of field.slots){
   const {disc,dust,uniforms}=this.pool[g.id],flying=g.phase==='flight';
   disc.visible=g.phase!=='idle';dust.visible=disc.visible&&!flying;
   if(!disc.visible)continue;
   const t=ease(g.age/G.form),shut=ease((g.age-G.form-G.active)/G.close);
   const size=(.19+.81*t)*(1-shut),pos=disc.position;
   uniforms.clock.value=(flying?g.travel/G.speed:g.age)+g.id*1.75;
   uniforms.fade.value=1-ease((shut-.76)/.24);
   uniforms.hot.value=1-t+shut*shut;
   disc.quaternion.copy(v.camera.quaternion);
   disc.scale.setScalar(1.32*size*(flying?1+.08*Math.sin(g.travel*1.4):1));
   if(flying){
    pos.lerpVectors(g.prev,g.p,v.visualAlpha??1);
    const local=g.owner.human&&!v.match.remote.engaged;
    if(local&&g.travel<4&&v.models[8].root.visible){
     const offset=v.models[8].muzzle.getWorldPosition(this.offset).project(v.gunCamera);
     offset.z=.3;offset.unproject(v.camera).sub(v.camera.position).normalize();
     const dir=this.dir.copy(g.dir);
     offset.addScaledVector(dir,-offset.dot(dir));
     this.check.copy(pos).addScaledVector(offset,.92*(1-g.travel/4)**2);
     if(obstruction(g.near,pos,this.check)>.999)pos.copy(this.check);
     disc.scale.multiplyScalar(.32+.68*ease(g.travel/1.8));
    }
   }else{
    pos.lerpVectors(g.origin,g.core,t);
    dust.position.copy(pos);dust.scale.setScalar(size);
   }
  }
 }
}
