import {mapNames,mapKey} from './map-info.js';

// Separate entry points keep orbital traffic, satellite imagery and baked
// lighting out of the menu and out of the other arenas' module graphs.
const plans={
 nodo09:{layout:async()=>{
  const [{createLevel},{refineLevel},thor,panel]=await Promise.all([
   import('./level.js'),import('./refinements.js'),import('./thor09.js'),import('./thor-panel.js')]);
  return {create:()=>refineLevel(createLevel()),...thor,...panel};
 },surface:async()=>Object.assign({},...await Promise.all([
  import('./nodo-finish.js'),import('./thor-fx.js'),import('./thor-audio.js')]))},
 complejo09:{layout:async()=>{
  const [{createComplex},hepta]=await Promise.all([import('./complex09.js'),import('./hepta09.js')]);
  return {create:createComplex,...hepta};
 },surface:()=>import('./complex-finish.js')},
 galaxy:{layout:async()=>{
  const [{createGalaxy},...systems]=await Promise.all([import('./galaxy.js'),import('./galaxy-transit.js'),
   import('./galaxy-supplies.js'),import('./galaxy-meteors.js'),import('./galaxy-ui.js'),import('./galaxy-rays.js')]);
  return Object.assign({create:createGalaxy},...systems);
 },surface:async()=>Object.assign({},...await Promise.all([
  import('./galaxy-view.js'),import('./impact-fx.js'),import('./thor-audio.js')])),image:async()=>{
  const {diskURL}=await import('./galaxy-core.js');
  const image=new Image();image.src=diskURL;await image.decode();return image;
 }}
};
const el=id=>document.getElementById(id);
export function indicate(id,caption='Preparando partida',done=0,total=0){
 el('stream').hidden=false;el('stream-name').textContent=mapNames[mapKey(id)];
 const pct=total?Math.floor(100*done/total):0;
 el('stream-step').textContent=caption;
 el('stream-count').textContent=total?done+' / '+total+' TAREAS':'';
 el('stream-pct').textContent=pct+'%';
 el('stream-bar').value=pct;
 el('stream-back').hidden=true;
}
export function hideLoader(){el('stream').hidden=true;el('stream-back').onclick=null;}
export function loadError(error,back){
 console.error(error);
 el('stream-step').textContent='No se pudo completar la carga. Comprueba la conexión o los archivos disponibles.';
 el('stream-back').hidden=false;el('stream-back').textContent='Volver al menú';
 el('stream-back').onclick=()=>{hideLoader();back()};
}
export function continueOnClick(fn){
 el('stream-back').hidden=false;el('stream-back').textContent='Comenzar partida';
 el('stream-back').onclick=()=>{hideLoader();fn()};
}
// Return control only after consuming a CPU budget. No intervals, simulated
// percentages or minimum display time. Each stage owns real preparation work.
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
export async function execute(id,jobs,report=indicate){
 const total=jobs.length;
 let done=0,last=performance.now();
 for(const [label,job] of jobs){
  const update=name=>report(id,name||label,done,total);
  update(label);
  if(done===0||performance.now()-last>7){await paint();last=performance.now()}
  const result=await job();
  if(result?.next){
   let completed=false;
   try{
    while(!completed){
     const next=result.next();completed=next.done;
     if(!completed&&performance.now()-last>7){update(next.value);await paint();last=performance.now()}
    }
   }finally{if(!completed)result.return?.()}
  }
  done++;
 }
 report(id,'Escenario listo',done,total);
}
export async function loadLayout(id){
 id=mapKey(id);
 const [layout,car,air]=await Promise.all([plans[id].layout(),
  id==='galaxy'?null:import('./rc.js'),
  id==='nodo09'||id==='galaxy'?import('./drone.js'):null]);
 return {...layout,...car,...air};
}
export function prepareMap(id,actions){
 const p=plans[mapKey(id)];
 let layout,finish,art;
 return execute(id,[
  ['Motor y controles',actions.systems],
  ['Plano y sistemas del mapa',async()=>{layout=await loadLayout(id)}],
  ['Materiales y efectos',async()=>{finish=Object.assign({},...await Promise.all([p.surface(),
   id==='galaxy'?null:import('./rc-view.js'),layout.StrikeDrone?import('./drone-view.js'):null]))}],
  ...(p.image?[['Imagen de Andrómeda',async()=>{art=await p.image()}]]:[]),
  ['Arquitectura y terreno',()=>{const l=layout.create();l.services={...layout,...finish};if(art)l.diskImage=art;actions.install(l)}],
  ['Colisiones y navegación',actions.nav],
  ['Equipos, objetivos y suministros',actions.round],
  ['Cámara y equipamiento',actions.world],
  ['Texturas e iluminación',actions.surface],
  ['Personajes, clima y partículas',actions.bind],
  ['Minimapa y armamento',actions.ui],
  ['Preparando gráficos',actions.compile],
  ['Primer encuadre',actions.render]
 ]);
}
