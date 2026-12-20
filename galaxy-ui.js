import {EARLY,EXPOSURE} from './galaxy-chaos.js';
const $=id=>document.getElementById(id);
export function outline(c,r){
 c.beginPath();for(const p of r.rim)c.lineTo(p.x,p.z);c.closePath();
}
export function orbitalChart(level,canvas,extent){
 canvas.width=canvas.height=768;
 const c=canvas.getContext('2d');c.translate(384,384);c.scale(768/extent,768/extent);
 c.fillStyle='#0d1726';c.fillRect(-extent/2,-extent/2,extent,extent);
 c.save();c.rotate(-.43);
 for(let i=1;i<=4;i++){c.beginPath();c.ellipse(0,0,9*i,4*i,0,0,2*Math.PI);c.strokeStyle='#677ca1';c.lineWidth=.33;c.stroke();}
 c.restore();
 for(const {a,b} of level.lines){
  c.beginPath();c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.strokeStyle='#e4bd85';c.lineWidth=.74;c.stroke();
 }
 for(const r of level.islands){
  outline(c,r);c.fillStyle='#394c60';c.strokeStyle='#9eb8cd';c.lineWidth=.55;c.fill();c.stroke();
  for(const b of r.solids)if(!b.terrain&&!b.walk&&b.id!=='rail'){
   c.fillStyle=b.id==='rock'?'#293b50':'#859cb1';c.beginPath();for(const p of b.poly)c.lineTo(...p);c.closePath();c.fill();
  }
  for(const p of r.ports){c.beginPath();c.arc(p.x,p.z,.94,0,Math.PI*2);c.fillStyle='#ffe2aa';c.fill();}
  c.fillStyle='#142533';c.fillRect(r.x-4.2,r.z-3.2,8.4,6.4);
  c.fillStyle='#fff3e6';c.font='bold 5.6px Arial';c.textAlign='center';c.fillText('0'+r.id,r.x,r.z+2);
 }
 return canvas;
}
export function railRadar(c,m){
 const chaos=m.orbit?.chaos;
 if(!chaos||!['warning','off'].includes(chaos.phase))return;
 const off=chaos.phase==='off';
 c.save();c.lineWidth=1.9;c.lineCap='round';c.strokeStyle=off?'#354256':'#ff4545';
 for(const id of chaos.selected){
  const {a,b}=m.level.lines[id];
  c.beginPath();c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.stroke();
  if(off){
   const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
   c.fillStyle='#e78773';c.fillRect(x-1.35,z-1.35,2.7,2.7);
  }
 }
 c.restore();
}
export function orbitalPlan(l,p,yaw,chaos){
 const islands=l.islands.map(r=>'<polygon stroke="#aac9e0" stroke-width=".48" fill="#344862" points="'+r.rim.map(v=>v.x+','+v.z).join(' ')+'"/>'+
  '<text fill="#fff" font-size="4" font-weight="700" x="'+r.x+'" y="'+r.z+'" text-anchor="middle">0'+r.id+' · '+r.name+'</text>').join('');
 const lines=l.lines.map(({a,b,id})=>{
  const state=chaos?.state(id);
  const style=state==='off'?'stroke="#7d8295" stroke-dasharray="2 2"':state==='warning'?'stroke="#ff4e45"':'stroke="#f3c28b"';
  return '<path d="M'+a.x+' '+a.z+'L'+b.x+' '+b.z+'" '+style+' stroke-width=".85"/>';
 }).join('');
 return '<svg viewBox="-108 -101 216 202" aria-label="Circuito GALAXY">'+islands+lines+
  '<ellipse fill="#7584b444" stroke="#8697bd" cx="0" cy="0" rx="32" ry="11" transform="rotate(-34)"/><path transform="translate('+p.x+' '+p.z+') rotate('+(-yaw*180/Math.PI)+')" d="M0 -4L3 3L0 1L-3 3Z" fill="#fff2a0"/></svg>';
}
export function magnetHUD(m){
 const a=m.player,badge=$('mag-shield'),flag=$('orbit-hazard');
 badge.hidden=!a.ride||!a.alive;
 if(!badge.hidden)$('mag-value').textContent=Math.ceil(a.magnetic);
 const o=a.orbit,s=(o?.seconds||0)+1e-7,chaos=m.orbit?.chaos;
 if(!m.orbit||!a.alive||!m.running){flag.hidden=true;return;}
 const lines=[];
 const sky=m.orbit.sky,storm=sky?.storm;
 if(storm&&!m.nuclear.restricted){
  if(sky.boosting(m.time))lines.push('IMPULSO RESIDUAL  /  Velocidad y salto aumentados');
  else if(m.time>=storm.start&&m.time<storm.start+3.2)lines.push('TORMENTA GEOMAGNÉTICA');
  else if(m.time>=storm.end-2&&m.time<storm.end)lines.push('IMPULSO RESIDUAL EN '+Math.max(1,Math.ceil(storm.end-m.time))+' s');
 }
 if(chaos?.phase==='warning'){
  lines.push('FALLO MAGNÉTICO EN '+Math.max(1,Math.ceil(chaos.edge-m.time-1e-7))+' s  /  Evita los cables rojos');
 }else if(chaos?.phase==='off'&&!a.ride){
  lines.push('7 ENLACES SIN SERVICIO  /  Vuelven en '+Math.max(1,Math.ceil(chaos.edge+5-m.time-1e-7))+' s');
 }
 if(chaos?.rain&&m.time-chaos.rain.start<3.2)lines.push('LLUVIA DE PERSEIDAS  /  7 ISLAS');
 if(!a.ride&&o){
  if(m.orbit.danger(o.island))lines.push('METEORITOS  /  Busca un techo o cambia de isla');
  if(s>=EXPOSURE)lines.push('RADIACIÓN CÓSMICA. Exposición crítica. Trasládate a otra isla');
  else if(s>=EARLY)lines.push('RADIACIÓN CÓSMICA  /  Exposición crítica en '+Math.ceil(EXPOSURE-s)+' s');
 }
 flag.hidden=!lines.length;
 if(lines.length){
  const text=lines.join('\n');
  if(flag.textContent!==text){flag.style.whiteSpace='pre-line';flag.textContent=text;}
 }
}
export function strikeText(ui){
 const sky=ui.match.level.orbital;
 ui.console.querySelector('header small').textContent=sky?'ENLACE ORBITAL / GALAXY':'ENLACE TÁCTICO / APOYO AÉREO';
 ui.console.querySelector('header b').textContent=sky?'Lluvia de meteoritos':'Designa tres objetivos';
 ui.console.querySelector('footer p').textContent=sky?'Toca una o dos islas. Toca de nuevo para quitar una. Tu personaje permanece expuesto.':'Enemigos en tiempo real · aliados ocultos. Toca tres puntos. Tu personaje permanece expuesto.';
 ui.panel.setAttribute('aria-label',sky?'Ataque de meteoritos':'Designador de ataque aéreo');
 ui.canvas.setAttribute('aria-label',sky?'Selecciona una o dos islas':'Toca tres ubicaciones en el mapa');
}
export function toggleIsland(ui,p){
 const r=ui.match.level.islandAt(p.x,p.z);if(!r)return;
 const i=ui.targets.findIndex(t=>t.island===r.id);
 if(i>=0)ui.targets.splice(i,1);
 else if(ui.targets.length<2)ui.targets.push({island:r.id});
 ui.draw();
}
export function markIslands(ui,c){
 for(const {island} of ui.targets){
  const r=ui.match.level.islands[island-1];
  outline(c,r);c.strokeStyle='#ffbe67';c.lineWidth=1.22;c.fillStyle='#ff7b433d';c.fill();c.stroke();
 }
 const n=ui.targets.length;
 $('strike-count').textContent=n+' / 2 ISLAS MARCADAS';
 $('strike-confirm').disabled=ui.state!=='ready'||n<1||n>2;
 $('strike-undo').disabled=ui.state!=='ready'||!n;
}
