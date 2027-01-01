import {clamp} from './physics.js';
const $=id=>document.getElementById(id),team=t=>t==='blue'?'AZUL':'ROJO';
// The same mode limits exposed by the menu; quick play always selects their upper tier.
export {quickConfig} from './map-info.js';
function flightText(id,value){
 const el=$(id),text=String(value);if(el.textContent!==text)el.textContent=text;
}
function flightBar(id,amount){
 const bar=$(id),level=Math.round(amount*240);
 if(bar._level!==level){bar._level=level;bar.style.transform='scaleX('+(level/240)+')'}
}
export class GameInterface{
 constructor(view,match,input){Object.assign(this,{view,match,input});this.queue=[];this.current=null;this.noiseClock=0;this.noise=$('rc-noise');this.noiseContext=this.noise.getContext('2d');this.noise.width=160;this.noise.height=96;this.noiseImage=this.noiseContext.createImageData(160,96);this.age=0;this.lastRC='';this.screen=$('hud-backdrop');this.snapshotContext=this.screen.getContext('2d');this.remoteUnderlay=$('rc-underlay');this.remoteContext=this.remoteUnderlay.getContext('2d');this.fireLabel=document.createElement('small');this.fireLabel.className='action-caption';document.querySelector('.fire-button').append(this.fireLabel);}
 reset(){this.flightMode(false);this.goAge=-1;$('round-start').hidden=true;$('game').style.filter='';this.queue.length=0;this.current=null;this.age=0;$('objective-notice').hidden=true;this.lastRC='';document.body.classList.remove('rc-active','rc-lost');$('rc-monitor').hidden=true;this.input.remoteMode=false;this.remoteUnderlay.hidden=true;$('game').style.clipPath='';$('game').style.visibility='';document.body.classList.remove('rc-connecting');}
 prepareRemote(){this.view.render();const src=this.view.renderer?.domElement;if(src){this.remoteUnderlay.width=src.width;this.remoteUnderlay.height=src.height;this.remoteContext.drawImage(src,0,0);}}
 capture(){// Read the just-rendered frame synchronously: preserveDrawingBuffer is unnecessary.
  this.view.render();const src=this.view.renderer?.domElement;if(src){this.screen.width=src.width;this.screen.height=src.height;this.snapshotContext.drawImage(src,0,0);}this.screen.hidden=false;document.body.classList.add('reference-view');
 }
 releaseCapture(){this.screen.hidden=true;document.body.classList.remove('reference-view');}
 notice(title,detail='',color='mint'){const e={title,detail,color};if(this.queue.length>=5)this.queue.shift();this.queue.push(e);}
 onEvent(e){const a=this.match.actors.find(a=>a.id===e.actor),name=a?.name||e.name||'',t=e.team||a?.team;
  if(e.type==='round-live'){const phrases=['A GANAR','A VER QUÉ SALE','TÚ PUEDES','DALE CON TODO','AVANZA','LISTO','ES TU MOMENTO','HAZ QUE CUENTE','VAMOS EQUIPO','TODOS A UNA'];this.goMessage=phrases[Math.floor(Math.random()*phrases.length)];this.goAge=0;}
  if(e.type==='kill-confirmed')this.notice('BAJA CONFIRMADA',name+' · +1 para '+team(e.team),e.team);
  if(e.type==='kill-denied')this.notice(e.team!==this.match.player.team?'BAJA PERDIDA':'BAJA RECUPERADA',name+' recuperó una estrella',e.team);
  if(e.type==='flag-taken')this.notice('BANDERA ROBADA',name+' · rumbo a su base',t);
  if(e.type==='flag-dropped')this.notice('BANDERA CAÍDA',name+' soltó la bandera '+team(e.flagTeam),t);
  if(e.type==='flag-return')this.notice('BANDERA RECUPERADA',(name?name+' · ':'')+'Base '+team(e.team)+' asegurada',e.team);
  if(e.type==='capture')this.notice('CAPTURA CONFIRMADA',name+' suma para '+team(e.team),e.team);
  if(e.type==='zone-captured')this.notice('ZONA '+e.zone+' CONTROLADA','Equipo '+team(e.team),e.team);
  if(e.type==='zone-neutralized')this.notice('ZONA '+e.zone+' NEUTRALIZADA','Captura en curso · '+team(e.team),e.team);
  if(e.type==='zone-defended')this.notice('ZONA '+e.zone+' DEFENDIDA','Equipo '+team(e.team)+' mantiene el control',e.team);
  if(e.type==='meteor-call')this.notice('LLUVIA DE METEORITOS',e.ids.map(id=>this.match.level.islands[id-1].name).join(' · '));
  if(e.type==='thor-earned')this.notice('THOR-09 DISPONIBLE','20 bajas · Dibuja la zona de impacto');
  if(e.type==='thor-called')this.notice('THOR-09','Bombardeo orbital en camino');
  if(e.type==='drone-earned')this.notice('DRON D-09 DISPONIBLE','20 bajas · '+e.count+' '+(e.count===1?'carga guardada':'cargas guardadas'));
  if(e.type==='airstrike-earned')this.notice(this.match.orbit?'METEORITOS DISPONIBLES':'APOYO AÉREO DISPONIBLE',(this.match.orbit?'10':'20')+' bajas · '+e.count+' carga(s) guardada(s)');
  if(e.type==='airstrike-called')this.notice('APOYO AÉREO EN CAMINO','Tres objetivos confirmados');
  if(e.type==='hepta-earned')this.notice('HEPTA-09 DISPONIBLE','10 bajas · Selecciona dos habitaciones');
  if(e.type==='ray-earned')this.notice('RAYOS CÓSMICOS DISPONIBLES','20 bajas · Elige una isla');
  if(e.type==='rc-earned')this.notice('RC EXPLOSIVO DISPONIBLE','10 bajas · '+e.count+' '+(e.count===1?'carga guardada':'cargas guardadas'));
 }
 flightMode(active){
  if(this.flying===active)return;
  this.flying=active;
  document.body.classList.toggle('drone-active',active);$('drone-monitor').hidden=!active;
  for(const [name,label,aria] of [['jump',active?'SUBIR':'SALTO',active?'Ascender':'Saltar'],
    ['slide',active?'BAJAR':'DESLIZA',active?'Descender':'Deslizarse o agacharse'],
    ['sprint',active?'TURBO':'SPRINT',active?'Activar turbo':'Activar sprint']]){
   const btn=document.querySelector('.'+name+'-button');
   btn.querySelector('small').textContent=label;btn.setAttribute('aria-label',aria);
  }
  if(active){
   this.fireLabel.textContent='SALVA';this.fireLabel.parentElement.setAttribute('aria-label','Lanzar cuatro misiles');
   this.sensor=null;this.projection??=this.view.camera.position.clone();
   this.marks??=$('drone-monitor').querySelectorAll('.d09-target');
  }else{
   this.fireLabel.textContent='';this.fireLabel.parentElement.setAttribute('aria-label','Disparar y arrastrar para mirar');
  }
 }
 droneFrame(editing,playing){
  const m=this.match,d=m.drone,a=m.player,slot=$('slot-drone');
  const hidden=!editing&&(!d||!a.droneCharges||!!m.gunGame);
  if(slot.hidden!==hidden)slot.hidden=hidden;
  const shell=slot.closest('.hud-shell');
  if(shell&&shell.hidden!==hidden)shell.hidden=hidden;
  if(!hidden){
   const disabled=!editing&&!d?.available;
   if(slot.disabled!==disabled)slot.disabled=disabled;
   const count='×'+(a.droneCharges===Infinity?'∞':a.droneCharges||0);
   if(slot.lastElementChild.textContent!==count)slot.lastElementChild.textContent=count;
  }
  this.flightMode(!!(d?.active&&a.alive&&playing&&!editing));
  if(!this.flying)return;
  const hud=$('drone-monitor'),p=d.body,v=this.projection;
  const left=d.remaining,health=Math.ceil(d.health),shield=Math.ceil(d.shield),reload=d.cooldown;
  flightText('d09-time',left.toFixed(1)+' s');flightText('d09-shield',shield);flightText('d09-health',health);
  flightText('d09-pilot',Math.ceil(a.health+a.shield+(a.magnetic||0)));
  flightText('d09-speed','ALT '+p.y.toFixed(1)+' m   /   '+Math.round(p.speed)+' m/s');
  flightText('d09-ready',d.inFlight?'EN VUELO':reload>1e-8?'RECARGA '+reload.toFixed(1):'LISTOS');
  flightBar('d09-battery',left/30);flightBar('d09-health-bar',health/1000);flightBar('d09-shield-bar',shield/500);
  hud.classList.toggle('spent',d.inFlight>0||reload>1e-8);
  hud.classList.toggle('low',left<5);hud.classList.toggle('hit',m.time-d.hitAt<.22);
  hud.classList.toggle('pilot-hit',m.time-a.lastDamage<1);
  hud.classList.toggle('locked',!!d.locks[0]?.alive);
  if(this.sensor!==d.thermal){
   this.sensor=d.thermal;hud.classList.toggle('infrared',!!this.sensor);
   $('d09-thermal').setAttribute('aria-pressed',String(!!this.sensor));
  }
  for(let i=0;i<d.locks.length;i++){
   const mark=this.marks[i],target=d.locks[i],b=target?.body;
   if(!target?.alive){if(!mark.hidden)mark.hidden=true;continue}
   v.set(b.x,b.y+b.height*.64,b.z).project(this.view.camera);
   if(v.z>1||v.z< -1||Math.abs(v.x)>.99||Math.abs(v.y)>.99){if(!mark.hidden)mark.hidden=true;continue}
   if(mark.hidden)mark.hidden=false;
   mark.style.transform='translate3d('+((1+v.x)*50).toFixed(2)+'vw,'+((1-v.y)*50).toFixed(2)+'vh,0)';
   const dist=Math.round(Math.hypot(b.x-p.x,b.y+b.height*.64-p.y,b.z-p.z))+' m';
   if(mark.firstChild.textContent!==dist)mark.firstChild.textContent=dist;
  }
 }
 frame(dt,editing,playing){
  this.droneFrame(editing,playing);
  const r=this.match.car,a=this.match.player,rc=r.engaged&&a.alive&&playing,button=$('slot-rc'),shell=button.closest('.hud-shell');const rays=this.match.rays,charges=rays?a.rayCharges:a.rcCharges;
  if(button.dataset.item!==(rays?'rays':'rc')){
   button.dataset.item=rays?'rays':'rc';
   const icon=button.querySelector('img');
   icon.src=rays?this.match.level.services.rayIcon:this.view.rcView.thumbnail();
   icon.alt=rays?'Rayos cósmicos':'RC explosivo';
   button.querySelector('b').textContent=rays?'RAYOS':'RC · RACHA';
   button.setAttribute('aria-label',rays?'Rayos cósmicos · Elegir isla':'Desplegar RC explosivo');
  }
  button.hidden=!editing&&!charges;if(shell)shell.hidden=button.hidden;
  button.disabled=!editing&&(rays?!rays.available():!charges||this.match.remote.engaged);
  button.querySelector('.quantity').textContent='×'+(charges===Infinity?'∞':charges||0);
  const state=rc?r.state:'idle';if(state!==this.lastRC){this.lastRC=state;document.body.classList.toggle('rc-active',rc);document.body.classList.toggle('rc-lost',rc&&state==='lost');$('rc-monitor').hidden=!rc;$('rc-monitor').classList.toggle('lost',state==='lost');}
  if(rc){const {RC_CONNECT_SECONDS}=this.match.level.services;const age=this.match.time-r.born,left=clamp(20-age,0,20),lost=r.state==='lost',opening=clamp(age/.65,0,1),closing=lost?clamp((r.until-this.match.time)/.48,0,1):1,phase=lost?closing:opening*opening*(3-2*opening),signal=lost?0:clamp((age-.65)/(RC_CONNECT_SECONDS-.65),0,1),angle=(1-phase)*82;
   $('rc-time').textContent=left.toFixed(1)+' s';$('rc-battery').style.transform='scaleX('+left/20+')';$('rc-status').textContent=lost?r.reason:signal<1?'ADQUIRIENDO SEÑAL…':'RC / ENLACE ACTIVO';$('rc-signal-lost').hidden=!lost;
   // The lower edge never translates. Only the upper edge unfolds toward the operator.
   $('rc-monitor').style.transform=`perspective(${Math.max(innerWidth,innerHeight)*1.6}px) rotateX(${angle}deg)`;$('rc-monitor').style.opacity=String(clamp(phase*8,0,1));
   this.noise.style.opacity=String(lost?.82:1-signal);this.noise.hidden=!lost&&signal>=1;$('game').style.visibility=signal>0&&!lost?'':'hidden';this.remoteUnderlay.hidden=!lost&&opening>=1;document.body.classList.toggle('rc-connecting',!r.ready||lost);
   if(!this.noise.hidden){this.noiseClock+=dt;if(this.noiseClock>.07){this.noiseClock=0;const data=this.noiseImage.data;for(let i=0;i<data.length;i+=4){const k=22+Math.random()*95;data[i]=data[i+1]=data[i+2]=k;data[i+3]=255;}this.noiseContext.putImageData(this.noiseImage,0,0);}}
  }
  if(!rc){$('game').style.clipPath='';$('game').style.visibility='';this.remoteUnderlay.hidden=true;document.body.classList.remove('rc-connecting');}
  if(!this.flying){
   document.querySelector('.sprint-button small').textContent=rc?'TURBO':'SPRINT';this.fireLabel.textContent=rc?'DETONAR':a.held==='rocket'?'COHETE':a.held?(this.input.firing?'SUELTA':'LANZAR'):'';
   document.querySelector('.aim-button').classList.toggle('selected',this.input.aiming);this.fireLabel.parentElement.setAttribute('aria-label',rc?'Detonar RC':a.held==='rocket'?'Disparar cohete':a.held?'Mantener, arrastrar y soltar para lanzar':'Disparar y arrastrar para mirar');
  }
  this.warmupFrame(dt,playing,editing);if(!playing||editing||this.match.staging){$('objective-notice').hidden=true;return;}
  if(!this.current&&this.queue.length){this.current=this.queue.shift();this.age=0;const n=$('objective-notice');n.children[0].textContent=this.current.title;n.children[1].textContent=this.current.detail;n.dataset.team=this.current.color;}
  if(this.current){this.age+=dt;const n=$('objective-notice');n.hidden=!a.alive;const enter=clamp(this.age/.24,0,1),exit=clamp((2-this.age)/.34,0,1),fade=Math.min(enter,exit);n.style.opacity=String(fade);const rect=$('score-bar').closest('.hud-shell').getBoundingClientRect(),status=$('match-status').closest('.hud-shell').getBoundingClientRect(),bottom=status.left<rect.right&&status.right>rect.left&&status.top<rect.bottom+75?Math.max(rect.bottom,status.bottom):rect.bottom;const x=clamp(rect.left+rect.width/2,Math.min(innerWidth/2,170),Math.max(innerWidth/2,innerWidth-170));n.style.left=x+'px';n.style.top=clamp(bottom+6,8,innerHeight-60)+'px';n.style.transform=`translateX(-50%) translateY(${(1-enter)*5-(1-exit)*4}px)`;if(this.age>=2){this.current=null;n.hidden=true;}}
 }
 warmupFrame(dt,playing,editing){const m=this.match,el=$('round-start'),active=playing&&!editing&&m.staging;
  if(active){this.goAge=-1;el.hidden=false;el.classList.remove('live');el.querySelector('strong').textContent='ESPERA';el.querySelector('b').textContent=String(Math.min(10,Math.floor(m.warmupElapsed)));el.querySelector('span').textContent='PREPARANDO EQUIPOS · 10 S';$('game').style.filter=`grayscale(${clamp((10-m.warmupElapsed)/2,0,1)})`;el.style.opacity='1';}
  else{$('game').style.filter='';if(playing&&!editing&&this.goAge>=0){this.goAge+=dt;el.hidden=this.goAge>2;el.classList.add('live');el.querySelector('strong').textContent=this.goMessage;el.querySelector('b').textContent='';el.querySelector('span').textContent='OPERACIÓN EN MARCHA';el.style.opacity=String(clamp((2-this.goAge)/.45,0,1));}else el.hidden=true;}
 }

}
