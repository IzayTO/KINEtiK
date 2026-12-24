// One Web Audio graph for the whole swarm, driven by its simulation clock.
// Reuses the world's noise buffer, listener and effects volume.
function circuit(audio){
 const ctx=audio.ctx,hum=ctx.createOscillator(),sub=ctx.createOscillator(),fizz=ctx.createBufferSource();
 const pulse=ctx.createGain(),bass=ctx.createGain(),crack=ctx.createGain(),mix=ctx.createGain();
 const low=ctx.createBiquadFilter(),band=ctx.createBiquadFilter();
 const pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();
 hum.type='sawtooth';sub.type='sine';fizz.buffer=audio.noise;fizz.loop=true;
 low.type='lowpass';low.Q.value=2.3;band.type='bandpass';band.Q.value=1.23;
 mix.gain.value=crack.gain.value=0;pulse.gain.value=.12;bass.gain.value=.13;
 hum.connect(low);low.connect(pulse);pulse.connect(mix);
 sub.connect(bass);bass.connect(mix);
 fizz.connect(band);band.connect(crack);crack.connect(mix);
 mix.connect(pan);pan.connect(audio.master);
 hum.start();sub.start();fizz.start();
 return {hum,sub,low,band,crack,pulse,bass,mix,pan,phase:'',seq:-1,
  stop(){
   if(audio.heptaBus!==this)return;
   audio.heptaBus=null;
   const t=ctx.currentTime;
   mix.gain.cancelScheduledValues(t);mix.gain.setTargetAtTime(0,t,.009);
   hum.onended=()=>{for(const node of [hum,sub,fizz,low,band,crack,pulse,bass,mix,pan])node.disconnect()};
   hum.stop(t+.055);sub.stop(t+.055);fizz.stop(t+.055);
  }
 };
}
export function heptaAudio(audio,h){
 const ctx=audio.ctx,volume=audio.preferences.volumeEffects??.8;
 if(!h?.active||!h.nearest||!audio.params.sound||!audio.worldConnected||ctx?.state!=='running'||!volume){
  audio.heptaBus?.stop();return;
 }
 const p=h.nearest,L=audio.listener,dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,dz);
 if(d>46||(!audio.heptaBus&&d>40)){audio.heptaBus?.stop();return}
 const a=audio.heptaBus??=circuit(audio),t=ctx.currentTime;
 const gain=Math.max(0,1-d/46)/(1+d*d/173),u=h.age;
 const buzz=Math.sin(u*38+Math.sin(u*17)),strike=h.kick,run=h.phase==='travel';
 const amp=volume*h.intensity*gain;
 a.mix.gain.setTargetAtTime(amp,t,.034);
 a.pan.pan?.setTargetAtTime(Math.max(-.89,Math.min(.89,(dx*Math.cos(L.yaw)-dz*Math.sin(L.yaw))/Math.max(2,d))),t,.042);
 a.hum.frequency.setTargetAtTime((run?134:88)+44*h.intensity+19*buzz+28*strike,t,.014);
 a.low.frequency.setTargetAtTime(520+480*h.intensity+218*buzz+890*strike,t,.022);
 a.pulse.gain.setTargetAtTime(.106+.039*buzz+.063*strike,t,.014);
 a.sub.frequency.setTargetAtTime(55+6*Math.sin(u*13)+45*strike,t,.025);
 a.bass.gain.setTargetAtTime(.148+.39*strike*strike,t,.018);
 if(a.seq!==h.discharge||a.phase!==h.phase){
  const hit=a.phase!==h.phase;
  a.phase=h.phase;a.seq=h.discharge;
  const peak=hit?.84:.29+.22*Math.abs(buzz);
  a.band.frequency.cancelScheduledValues(t);a.band.frequency.setValueAtTime(4100+1280*buzz,t);
  a.band.frequency.exponentialRampToValueAtTime(hit?138:560,t+(hit?.15:.066));
  const g=a.crack.gain;
  g.cancelScheduledValues(t);g.setValueAtTime(.002,t);
  g.linearRampToValueAtTime(peak,t+.003);g.exponentialRampToValueAtTime(.021,t+.017);
  g.linearRampToValueAtTime(peak*.43,t+.022);g.exponentialRampToValueAtTime(.001,t+(hit?.2:.086));
  if(hit&&(h.phase==='first'||h.phase==='second'||run))audio.sound('hepta-impact',null,false,0,gain*(run?.36:.73));
 }
}
