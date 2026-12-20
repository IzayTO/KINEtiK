import {climates,beam,HALF,RUN} from './stratos09.js';

const outdoors={day:'Día',night:'Noche estrellada',rain:'Lluvioso',storm:'Tormenta'};
export function climateMenu(control,map,requested){
 const kind=map==='galaxy'?'space':map==='stratos09'?'cabin':map==='complejo09'?'inside':'outside';
 const prev=control.dataset.climate;
 if(prev===kind&&requested===undefined)return;
 const list=kind==='space'?{space:'Órbita permanente'}:kind==='cabin'?climates:kind==='inside'?{interior:'Interior'}:outdoors;
 const current=control.value;
 if(prev&&current)control.dataset[prev]=current;
 const wanted=requested??control.dataset[kind]??current;
 control.replaceChildren(...Object.entries(list).map(([value,label])=>new Option(label,value)));
 control.value=Object.hasOwn(list,wanted)?wanted:Object.keys(list)[0];
 control.dataset.climate=kind;
 control.disabled=kind==='inside'||kind==='space';
}
export const floorOf=(l,p)=>l.deckOf(p.y,p.x,p.z);
export function cabinChart(level,deck,canvas){
 const c=canvas.getContext('2d');canvas.width=canvas.height=768;
 c.translate(384,384);c.scale(768/76,768/76);
 c.fillStyle='#182636';c.fillRect(-38,-38,76,76);
 c.fillStyle=deck?'#785c49':'#385570';c.beginPath();
 for(let z=-34;z<=34;z++)c.lineTo(beam(z),z);
 for(let z=34;z>=-34;z--)c.lineTo(-beam(z),z);
 c.closePath();c.fill();c.lineWidth=.14;c.strokeStyle='#dcc9a2';c.stroke();
 for(const v of level.plan)if(Number(v.y>0)===deck){
  c.save();c.translate(v.x,v.z);c.rotate(v.angle||0);c.fillStyle=v.h>1.55?'#26313e':'#afbbc2';
  c.fillRect(-v.w/2,-v.d/2,v.w,v.d);c.restore();
 }
 for(const f of level.flights){
  c.fillStyle='#e7b052';c.fillRect(f.x-HALF,f.z-RUN/2,HALF*2,RUN);
  c.fillStyle='#452b17';for(let j=-2.5;j<3;j+=.6)c.fillRect(f.x-.85,f.z+j,1.7,.14);
 }
 return canvas;
}
// The floor plan, shots and objectives always use the same tracking transform.
export function cabinTrack(ctx,p,extent){
 ctx.scale(2.45,2.45);ctx.translate(-p.x*240/extent,-p.z*240/extent);
}
export function cabinPlan(l,p,yaw){
 const deck=floorOf(l,p),rects=l.plan.filter(v=>Number(v.y>0)===deck).map(v=>
  `<rect transform="translate(${v.x} ${v.z}) rotate(${(v.angle||0)*180/Math.PI})" x="${-v.w/2}" y="${-v.d/2}" width="${v.w}" height="${v.d}" rx=".1" fill="${v.h>1.6?'#58718a':'#a99a83'}"/>`).join('');
 const stairs=l.flights.map(f=>`<rect x="${f.x-HALF}" y="${f.z-RUN/2}" width="${HALF*2}" height="${RUN}" fill="#dda448"/><text x="${f.x}" y="${f.z+.5}" fill="#162331" text-anchor="middle" font-size="1.65">${deck?'↓':'↑'}</text>`).join('');
 const labels=l.zones.filter(a=>a.deck===deck).map(a=>`<path d="M4.3 ${a.z}h2.5" stroke="#75899f" stroke-width=".13"/><text x="7.6" y="${a.z+.57}" fill="#e0e7ec" font-size="1.72">${a.name.slice(5)}</text>`).join('');
 return `<svg viewBox="-29 -40 58 80" role="img" aria-label="STRATOS 09"><text fill="#f2c686" font-size="2.5" y="-36" text-anchor="middle">${deck?'02 · SUPERIOR':'01 · PRINCIPAL'}</text><rect x="-4.25" y="-34" width="8.5" height="68" rx="3" fill="#293b51"/>${rects}${stairs}${labels}<path transform="translate(${p.x} ${p.z}) rotate(${-yaw*180/Math.PI})" d="M0 -1.4L1.05 .9L0 .4L-1.05 .9Z" fill="#fff" stroke="#112338" stroke-width=".12"/></svg>`;
}
