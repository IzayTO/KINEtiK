// NODO 09 and D-09. Precompute the pressure wave and its short reflections in mono.
// Only the one-shot sources have to be created again with each pass.
const RATE=24000, TAU=2*Math.PI;
function sample(ctx,kind,seconds){
 const buf=ctx.createBuffer(1,Math.round(seconds*RATE),RATE),out=buf.getChannelData(0);
 let seed=7209,low=0,deep=0,phase=0;
 for(let i=0;i<out.length;i++){
  const t=i/RATE,u=t/seconds;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grit=seed/2147483648-1;
  low+=.21*(grit-low);deep+=.024*(low-deep);
  let s;
  if(kind==='fall'){
   phase+=TAU*(1620-1120*u*u+21*Math.sin(44*t)+36*low)/RATE;
   s=(.32*Math.sin(phase)+.12*Math.sin(1.985*phase)+.95*low+.16*grit)*u*u*(.75+.18*Math.sin(27*t));
  }else if(kind==='d09'){
   // An ion snap, a pitched-down electrical arc, then the pressure tail.
   phase+=TAU*(58+192*Math.exp(-35*t)+deep*35)/RATE;
   const snap=(grit+.76*low)*Math.exp(-42*t);
   const ions=.21*Math.sin(TAU*(910*t+26*(1-Math.exp(-35*t)))+2.7*low);
   s=Math.tanh(snap+ions*Math.exp(-14*t)+(.85*Math.sin(phase)+2*low)*Math.exp(-7*t)
     +deep*3.8*Math.exp(-4*t)+(out[i-1344]||0)*.23);
  }else if(kind==='crack'){
   const a=t<.027?t:t-.027;
   s=(grit*.71+low*.8+.43*Math.sin(TAU*(410-2480*a)*a))*Math.exp(-64*a)*(t<.027?1:-.69);
  }else{
   phase+=TAU*(39+119*Math.exp(-38*t)+17*Math.exp(-4*t)+deep*12)/RATE;
   const punch=(.68*Math.sin(phase)+.21*Math.sin(1.98*phase))*Math.exp(-4.9*t);
   const debris=.45*grit*Math.exp(-25*t)+1.1*low*Math.exp(-7*t)+3.8*deep*Math.exp(-2.8*t);
   // Reflections at 83, 151 and 317 ms, with alternating polarity.
   s=Math.tanh(punch+debris+(out[i-1992]||0)*.21-(out[i-3624]||0)*.16+(out[i-7608]||0)*.12);
  }
  out[i]=s*Math.min(1,t*1500,(1-u)*21);
 }
 return buf;
}
class OrbitalAudio{
 constructor(audio,nodo){
  const ctx=audio.ctx;
  this.audio=audio;
  // GALAXY only needs the short D-09 discharge.
  this.buffers={d09:sample(ctx,'d09',1.12)};
  this.slots=[];this.busy=false;
  if(nodo)this.prepareSalvo();
 }
 prepareSalvo(){
  if(this.buffers.fall)return;
  const ctx=this.audio.ctx;
  this.buffers.fall=sample(ctx,'fall',1.8);
  this.buffers.crack=sample(ctx,'crack',.084);
  this.buffers.hit=sample(ctx,'hit',1.72);
 }
 add(){
  const a=this.audio,c=a.ctx;
  const filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner?.()||c.createGain();
  filter.type='lowpass';filter.Q.value=.57;
  filter.connect(gain);gain.connect(pan);pan.connect(a.master);
  const voice={filter,gain,pan,source:null,end:0};
  this.slots.push(voice);return voice;
 }
 release(v){
  if(!v.source)return;
  v.source.onended=null;
  try{v.source.stop()}catch{}
  v.source.disconnect();v.source=null;v.end=0;
 }
 play({phase,shot,dist,block},volume){
  const a=this.audio,c=a.ctx,p=a.listener,now=c.currentTime;
  const fall=phase==='fall',hit=phase==='hit',dx=shot.x-p.x,dz=shot.z-p.z;
  let v=this.slots.find(q=>!q.source||q.end<=now);
  if(!v)v=this.slots.length<18?this.add():this.slots.reduce((i,j)=>i.end<j.end?i:j);
  this.release(v);
  const src=c.createBufferSource();
  const electric=shot.kind==='d09',heavy=shot.kind==='airstrike';
  src.buffer=this.buffers[electric?'d09':phase];
  const pitch=(heavy?.81:1)+(electric?.102:.061)*Math.sin(shot.seed);
  const lead=fall?shot.eta-shot.entry:0;
  // For short lead-ins, start inside the existing dive rather than
  // doubling its pitch. The whistle still meets the scheduled contact.
  const rate=src.playbackRate.value=fall?Math.min(1.14,src.buffer.duration/lead):pitch;
  const offset=fall?Math.max(0,src.buffer.duration-rate*lead):0;
  const falloff=.035+.965/(1+dist*dist/(fall?1550:heavy?1820:electric?525:890));
  const gain=fall?.126:heavy?.92:electric?.43:hit?.74:.36;
  v.filter.frequency.value=block?(fall?940:620):Math.max(2900,11300-99*dist);
  v.gain.gain.value=gain*volume*falloff*(block?.54:1);
  if(v.pan.pan)v.pan.pan.value=.91*(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))/Math.max(2,Math.hypot(dx,dz));
  v.source=src;v.end=now+(src.buffer.duration-offset)/rate;
  src.onended=()=>{src.disconnect();if(v.source===src)v.source=null};
  src.connect(v.filter);src.start(0,offset);this.busy=true;
 }
 stop(){
  if(!this.busy)return;
  this.busy=false;for(const v of this.slots)this.release(v);
 }
 dispose(){
  this.stop();
  for(const v of this.slots){v.filter.disconnect();v.gain.disconnect();v.pan.disconnect()}
  this.slots.length=0;this.buffers=null;this.audio.thorBus=null;
 }
}
export function prepareThorAudio(audio,nodo=true){
 if(!audio.ctx||audio.ctx.state==='closed'||!audio.params.sound)return;
 if(!audio.thorBus)audio.thorBus=new OrbitalAudio(audio,nodo);
 else if(nodo)audio.thorBus.prepareSalvo();
}
export function thorSound(audio,event){
 const volume=audio.preferences.volumeEffects??.8;
 if(!audio.worldConnected||!audio.params.sound||audio.ctx?.state!=='running'||volume<=0)return;
 prepareThorAudio(audio,event.shot.kind!=='d09');
 audio.thorBus.play(event,volume);
}
export function missileSound(audio,shot){
 thorSound(audio,{phase:'hit',shot,dist:shot.dist,block:shot.block});
}
