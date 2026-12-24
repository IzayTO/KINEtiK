import {transitSpeed} from './hepta-route.js';
// Runs inside the existing tactical monitor. All drawing uses its world transform.
const $=id=>document.getElementById(id);
const orange='#ffce48',blue='#87eeff',pale='#c8baff';
function controls(ui,tip=''){
 const pick=ui.targets,h=ui.match.hepta,rooms=h.plan.rooms;
 const route=pick.length===2?h.plan.route(pick[0],pick[1]):null;
 const ready=ui.state==='ready';
 $('strike-confirm').disabled=!ready||!route||!h.available();
 $('strike-undo').disabled=!ready||!pick.length;
 $('strike-count').textContent=tip||(!pick.length?'01 / ELIGE EL ORIGEN':pick.length===1?'02 / ELIGE EL DESTINO':
  route?Math.round(route.length)+' m · '+(route.length/transitSpeed).toFixed(1)+' s EN TRÁNSITO':'SIN RUTA · CAMBIA EL DESTINO');
 ui.console.querySelector('footer p').textContent=!pick.length?
  'Toca dos habitaciones distintas. La flecha mostrará el recorrido. Tu personaje permanece expuesto.':
  'Origen · '+rooms[pick[0]].name+(pick.length>1?'  →  Destino · '+rooms[pick[1]].name:'  →  Selecciona otra habitación.');
}
function arrow(c,x,z,dx,dz){
 c.save();c.translate(x,z);c.rotate(Math.atan2(dz,dx));
 c.fillStyle=orange;c.strokeStyle='#171929';c.lineWidth=.38;
 c.beginPath();c.moveTo(1.57,0);c.lineTo(-1.16,1.32);c.lineTo(-.59,0);c.lineTo(-1.16,-1.32);c.closePath();c.stroke();c.fill();c.restore();
}
export const heptaPanel={
 icon:'<g transform="rotate(-33 30 30)" stroke="#aeadff" stroke-width="1.7" fill="#9adfff"><path fill="none" d="M30 7L50 18.5V41.5L30 53L10 41.5V18.5ZM30 7V53M10 18.5L50 41.5M10 41.5L50 18.5"/><circle cx="30" cy="30" r="10" fill="#f2fcff"/>'+[[30,7],[50,18.5],[50,41.5],[30,53],[10,41.5],[10,18.5]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5"/>').join('')+'</g>',
 open(ui){
  ui.match.hepta.aiming=true;
  ui.console.querySelector('header small').textContent='ENLACE TÁCTICO / COMPLEJO 09';
  ui.console.querySelector('header b').textContent='HEPTA-09';
  ui.panel.setAttribute('aria-label','HEPTA-09 · Selección de recorrido');
  ui.canvas.setAttribute('aria-label','Selecciona la habitación de origen y después la de destino');
  controls(ui);
 },
 pick(ui,x,z){
  const list=ui.targets,rooms=ui.match.hepta.plan.rooms;
  let hit=null,nearest=Infinity;
  for(const r of rooms)if(r){
   const q=r.zone,dx=x-q.x,dz=z-q.z,d=dx*dx+dz*dz;
   if((d<=5.4**2||Math.abs(dx)<=q.w/2&&Math.abs(dz)<=q.d/2)&&d<nearest){nearest=d;hit=r}
  }
  if(!hit){controls(ui,'TOCA UNA SALA NUMERADA');return}
  if(list[0]===hit.index){
   list.length=1;ui.draw();controls(ui,'ELIGE UNA SALA DIFERENTE');return;
  }
  if(list[1]===hit.index)list.pop();
  else list[Math.min(1,list.length)]=hit.index;
  ui.draw();
 },
 draw(ui,c,refresh){
  const p=ui.targets,h=ui.match.hepta;
  const route=p.length===2?h.plan.route(p[0],p[1]):null;
  c.lineCap=c.lineJoin='round';
  if(route){
   const path=route.path;
   c.beginPath();c.moveTo(path[0].x,path[0].z);
   for(let i=1;i<path.length;i++)c.lineTo(path[i].x,path[i].z);
   c.lineWidth=1.14;c.strokeStyle='#11141f';c.stroke();
   c.lineWidth=.58;c.strokeStyle=orange;c.stroke();
   let next=6;
   for(const a of route.points){
    if(a.d<next||route.length-a.d<7)continue;
    arrow(c,a.x,a.z,a.nz,-a.nx);next+=13;
   }
   const head=route.points.find(a=>a.d>=route.length-5.3);
   arrow(c,head.x,head.z,head.nz,-head.nx);
  }
  c.font='bold 3.35px monospace';c.textAlign='center';c.textBaseline='middle';
  for(const r of h.plan.rooms)if(r){
   const i=p.indexOf(r.index),color=i===0?blue:i===1?orange:pale;
   c.lineWidth=i<0?.27:.52;c.strokeStyle=color;c.fillStyle=i<0?'#101727d9':color;
   c.beginPath();c.arc(r.x,r.z,i<0?3.42:3.84,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle=i<0?'#f4f4fc':'#0f1723';c.fillText(r.name.slice(0,2),r.x,r.z+.12);
  }
  if(refresh)controls(ui);
 }
};
