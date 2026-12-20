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
export function orbitalPlan(l,p,yaw){
 const islands=l.islands.map(r=>'<polygon stroke="#aac9e0" stroke-width=".48" fill="#344862" points="'+r.rim.map(v=>v.x+','+v.z).join(' ')+'"/>'+
  '<text fill="#fff" font-size="4" font-weight="700" x="'+r.x+'" y="'+r.z+'" text-anchor="middle">0'+r.id+' · '+r.name+'</text>').join('');
 const lines=l.lines.map(({a,b})=>'<path d="M'+a.x+' '+a.z+'L'+b.x+' '+b.z+'" stroke="#f3c28b" stroke-width=".71"/>').join('');
 return '<svg viewBox="-108 -101 216 202" aria-label="Circuito GALAXY">'+islands+lines+
  '<ellipse fill="#7584b444" stroke="#8697bd" cx="0" cy="0" rx="32" ry="11" transform="rotate(-34)"/><path transform="translate('+p.x+' '+p.z+') rotate('+(-yaw*180/Math.PI)+')" d="M0 -4L3 3L0 1L-3 3Z" fill="#fff2a0"/></svg>';
}
export function magnetHUD(m){
 const a=m.player,badge=$('mag-shield'),flag=$('orbit-hazard');
 badge.hidden=!a.ride||!a.alive;
 if(!badge.hidden)$('mag-value').textContent=Math.ceil(a.magnetic);
 const o=a.orbit,s=o?.seconds||0,alarm=m.orbit&&o&&a.alive&&m.running&&!a.ride;
 const storm=alarm&&m.orbit.danger(o.island);
 flag.hidden=!alarm||(!storm&&s<390);
 if(!flag.hidden){
  flag.textContent=storm?'METEORITOS  /  Busca un techo o cambia de isla':s>=420?
   'RADIACIÓN CÓSMICA. Exposición crítica. Trasládate a otra isla':
   'RADIACIÓN CÓSMICA  /  Exposición crítica en '+Math.ceil(420-s)+' s';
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
