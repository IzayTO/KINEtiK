// The orbital trail batch is only imported for NODO 09.
import {ImpactView,Batch,common,frag} from './impact-fx.js';
import {keepParticle} from './graphics-profile.js';
const sat=x=>Math.min(1,Math.max(0,x)),fraction=x=>x-Math.floor(x);
const hash=i=>fraction(52.982*fraction(i*.06711+.005837));
// A view-facing, subdivided strip oriented in world space. Tapering and
// transverse motion grow toward the trailing end, leaving the tip pinned.
const ribbon=common+`
 uniform float flightTime;
 void main(){
  float t=position.y;
  float wobble=(sin(15.*t+flightTime*18.+form.y)+.36*sin(31.*t-flightTime*25.))*t;
  vec3 center=anchor.xyz+vec3(form.z*t,form.x*t,form.w*t);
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


export class ThorView extends ImpactView{
 constructor(view){
  super(view);
  this.trail=new Batch(view.scene,this.uniforms,12,'Ablación',ablation,10,true,ribbon);
 }
 // All ordered hits are dispatched on the match clock even if a display
 // frame is missed. Rendering only handles the remaining falling shells.
 approach(op,ratio){
  if(!op?.active)return;
  const t=op.age;
  for(let i=op.landed;i<op.count;i++){
   const shot=op.shots[i];
   if(t>=shot.entry&&!shot.hit)this.descend(shot,t,ratio);
  }
 }
 descend(s,age,ratio){
  const t=sat((age-s.entry)/(s.eta-s.entry)),seed=s.seed;
  const h=s.peak*(1-t*(.31+.69*t*t)),x=s.x+h*(.060+.00055*h)*Math.sin(seed),z=s.z+h*(.057+.00062*h)*Math.cos(seed);
  const y=s.y+h+.08,amp=(.84+.25*hash(seed))*(1+.086*Math.sin(46*age+seed));
  const len=(9+25*t*t)*(1+.23*Math.sin(seed+age*6)),w=(.46+.52*hash(2*seed))*amp;
  const fade=sat(t*8);
  // Align each glowing sheath with the tangent of its own curved descent.
  this.trail.put(x,y,z,w,len,seed,len*(.060+.0011*h)*Math.sin(seed),len*(.057+.00124*h)*Math.cos(seed),0xffffff,fade*1.25);
  this.light.put(x,y,z,w*3.3,w*3.8,0,0,.22,0xff5e0d,.67*fade);
  this.light.put(x,y,z,w*.79,w*1.3,0,0,1,0xffed9a,fade);
  for(let k=0;k<10;k++){
   if(!keepParticle(k,ratio))continue;
   const a=seed+k*2.4,v=fraction(age*(1.3+hash(a))+k*.618+seed),d=(.45+v*2.5)*w;
   this.light.put(x+d*Math.sin(a)+v*len*.067*Math.sin(seed),y+v*len*.65,z+d*Math.cos(a)+v*len*.067*Math.cos(seed),.065,.14+.46*v,.07*Math.sin(a),0,.47,0xffac45,fade*(1-v));
  }
 }
}
