import {STAGES,rankGuns} from './gun-game.js';
import {rackIcons} from './field-hud.js';

const el=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const offensive=['knife','grenade','molotov','gas','rocket','atomic','rc','airstrike'];

// Reuse the player's own HUD anchors, sizing and opacity. No persisted layout edits.
export const gunHUD={
 mount(){
  this.rail=document.createElement('div');this.rail.id='gun-rail';
  this.rail.innerHTML=`
   <div class="gg-stage"><img alt=""><span></span></div>
   <div class="gg-track"><strong></strong>
    <div><span class="gg-frags"></span><span class="gg-deaths"></span></div>
    <i><em></em></i><small></small>
   </div><div class="gg-pulse" role="status"></div>`;
  el('weapon-slots').append(this.rail);
  this.leader=document.createElement('div');this.leader.id='gun-leader';
  this.leader.innerHTML='<em></em><div><span></span><small></small></div>';
  el('score-bar').append(this.leader);
  this.message=document.createElement('div');this.message.id='gun-death';
  this.message.setAttribute('role','status');
  el('death-feedback').append(this.message);
  this.pulse=this.rail.querySelector('.gg-pulse');
  this.pulse.addEventListener('animationend',()=>this.pulse.classList.remove('go'));
  this.hidden=offensive.map(k=>el('slot-'+k)?.closest('.hud-shell')).filter(Boolean);
 },
 start(m){
  this.reset();
  if(!m.gunGame)return;
  if(!this.rail)this.mount();
  for(const shell of this.hidden)shell.classList.add('gun-off');
  document.body.classList.add('gun-round');
  this.render(m);
 },
 reset(){
  document.body.classList.remove('gun-round');
  this.revision=-1;this.lastStage=-1;
  if(!this.rail)return;
  for(const shell of this.hidden)shell.classList.remove('gun-off');
  this.respawn();
 },
 respawn(){
  if(!this.rail)return;
  this.message.replaceChildren();this.message.dataset.kind='';
  this.pulse.classList.remove('go');
 },
 render(m){
  const g=m.gunGame;
  if(!g||this.revision===g.revision)return;
  this.revision=g.revision;
  const p=m.player.progress,i=p.index,stage=STAGES[i],next=STAGES[i+1];
  const rail=this.rail,warning=i>0&&p.deaths===g.limit-1;
  rail.classList.toggle('risk',warning);
  if(this.lastStage!==i){
   this.lastStage=i;
   rail.querySelector('img').src=rackIcons[stage.id];
   rail.querySelector('.gg-stage span').textContent='ETAPA '+pad(i+1)+'/'+STAGES.length;
   rail.querySelector('strong').textContent=stage.title;
   rail.querySelector('small').textContent=next?'SIG. › '+next.title:'ÚLTIMA ETAPA';
  }
  rail.querySelector('.gg-frags').textContent='BAJAS '+p.kills+'/'+g.goal;
  const deaths=rail.querySelector('.gg-deaths');
  deaths.textContent=(warning?'! ':'')+'CAÍDAS '+p.deaths+'/'+g.limit;
  deaths.title='Muertes consecutivas sin baja válida';
  rail.querySelector('em').style.width=(100*p.kills/g.goal)+'%';
  if(!warning&&this.message.dataset.kind==='risk')this.message.replaceChildren();
  const ranking=g.ranking(),first=ranking[0],top=first.progress.index;
  this.leader.classList.toggle('final',top===STAGES.length-1);
  const tied=ranking.length>1&&rankGuns(first,ranking[1])===0;
  const place=ranking.findIndex(x=>rankGuns(x,m.player)===0)+1;
  this.leader.querySelector('em').textContent='#'+place;
  this.leader.querySelector('span').textContent=tied?'EMPATE EN CABEZA':'LÍDER · '+first.name;
  this.leader.querySelector('small').textContent=pad(top+1)+' / '+STAGES[top].title+' · '+first.progress.kills+'/'+g.goal;
 },
 notify(m,e){
  this.render(m);
  const title=STAGES[e.index].title,up=e.kind==='up',down=e.kind==='down';
  const box=up&&m.player.alive?this.pulse:this.message;
  const heading=document.createElement('strong'),detail=document.createElement('span');
  heading.textContent=up?'NIVEL SUPERADO':down?'NIVEL PERDIDO':'RIESGO DE REGRESIÓN';
  detail.textContent=up?'NUEVA ARMA · '+title:down?
   m.gunGame.limit+' MUERTES SEGUIDAS · REGRESAS A '+title:'UNA MUERTE MÁS SIN ELIMINAR';
  box.dataset.kind=e.kind;box.replaceChildren(heading,detail);
  if(box===this.pulse)box.classList.add('go');
 }
};
