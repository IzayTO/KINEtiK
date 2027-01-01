import {BRUSH,MIN_STROKE} from './thor09.js';
const el=id=>document.getElementById(id);
function meter(ui){
 const stroke=ui.match.thor.stroke,rest=Math.max(0,stroke.limit-stroke.length);
 const caption=el('strike-count');
 caption.textContent='DISPONIBLE · '+rest.toFixed(1)+' m';
 caption.style.setProperty('--ink-left',100*rest/stroke.limit+'%');
 el('strike-undo').disabled=ui.state!=='ready'||!stroke.raw.length||stroke.pointer!==null;
 el('strike-confirm').disabled=ui.state!=='ready'||!stroke.ready;
}
function release(ui,id){
 if(id!=null&&ui.canvas.hasPointerCapture?.(id))ui.canvas.releasePointerCapture(id);
}
export const thorPanel={
 open(ui){
  ui.match.thor.stroke.clear();ui.panel.classList.add('thor-console');
  ui.panel.setAttribute('aria-label','THOR-09 · Designador orbital');
  ui.canvas.setAttribute('aria-label','Dibuja la trayectoria del bombardeo');
  ui.console.querySelector('header small').textContent='ENLACE ORBITAL / NODO 09';
  ui.console.querySelector('header b').textContent='THOR-09';
  ui.console.querySelector('footer p').textContent='Dibuja una franja de al menos '+MIN_STROKE+' m. Suelta para revisarla. Tu personaje sigue expuesto.';
  el('strike-undo').textContent='Borrar trazo';meter(ui);
 },
 close(ui){
  const stroke=ui.match.thor.stroke,id=stroke.pointer;stroke.clear();release(ui,id);
  ui.panel.classList.remove('thor-console');el('strike-undo').textContent='Deshacer';
  el('strike-count').style.removeProperty('--ink-left');
 },
 erase(ui){ui.match.thor.stroke.clear();ui.draw()},
 start(ui,e,x,z){
  if(e.button!==0||!ui.match.thor.stroke.start(e.pointerId,x,z))return;
  try{ui.canvas.setPointerCapture(e.pointerId)}catch{ui.match.thor.stroke.clear();return}
  ui.draw();
 },
 input(ui,e){
  const stroke=ui.match.thor.stroke;
  if(stroke.pointer!==e.pointerId||ui.state!=='ready')return;
  const end=e.type!=='pointermove',cancel=end&&e.type!=='pointerup';
  if(!cancel){
   const rect=ui.canvas.getBoundingClientRect(),extent=ui.minimap.extent;
   // Coalesced pen/touch samples retain fast bends between display frames.
   const events=e.getCoalescedEvents?.();
   if(events?.length)for(const p of events)stroke.move(e.pointerId,
    ((p.clientX-rect.left)/rect.width-.5)*extent,((p.clientY-rect.top)/rect.height-.5)*extent);
   stroke.move(e.pointerId,((e.clientX-rect.left)/rect.width-.5)*extent,
    ((e.clientY-rect.top)/rect.height-.5)*extent,end);
  }
  if(end){stroke.finish(e.pointerId,cancel);release(ui,e.pointerId);ui.draw()}
  else ui.redrawIn=0;
 },
 draw(ui,c,refresh){
  const stroke=ui.match.thor.stroke,path=stroke.points;
  if(refresh||stroke.pointer!==null)meter(ui);
  if(!path.length)return;
  const a=path[0];
  c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(a.x,a.z);
  for(let i=1;i<path.length;i++)c.lineTo(path[i].x,path[i].z);
  if(path.length===1)c.lineTo(a.x+.001,a.z);
  c.lineWidth=BRUSH*2+.44;c.strokeStyle='#ffa53630';c.stroke();
  c.lineWidth=BRUSH*2;c.strokeStyle='#ff8d1b68';c.stroke();
  c.lineWidth=.26;c.strokeStyle='#ffde9bcc';c.setLineDash([.44,.75]);c.stroke();
  const b=path[path.length-1];
  c.beginPath();c.arc(b.x,b.z,BRUSH,0,Math.PI*2);c.setLineDash([]);c.stroke();
  c.beginPath();c.arc(a.x,a.z,.53,0,Math.PI*2);c.fillStyle='#fff1ce';c.fill();
 }
};
