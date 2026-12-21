import {thumbnail} from './charm-collection.js';
import {BOTS,colorCode,sameDesign,DesignHistory} from './visor-designs.js';
import {botName} from './bot-roster.js';
import {VisorBoard} from './visor-board.js';
import {COLS,ROWS,CELLS,CUTOUT,CHARMS,WEAPON_KEYS,MAX_JSON,charms,floodCharm,encodeCharm,decodeCharm} from './charm-designs.js';
import {CharmPreview} from './charm-preview.js';

const actors=Array.from({length:BOTS+1},(_,id)=>id);
const actorName=id=>id===0?'Tú':'Bot '+String(id).padStart(2,'0')+' · '+botName(id);
const button=(name,label)=>'<button type="button" data-act="'+name+'">'+label+'</button>';
const inks=['#78f9d7','#69bdf4','#ac89fb','#ff889c','#ff9d50','#ffd563','#eef4fb','#132230'];
// Pixel LED exports 20 rows of 40 #RRGGBB values, in row-major order.
const ART_COLS=40, ART_ROWS=20, ART_CELLS=ART_COLS*ART_ROWS;
export function parseCharmArt(text,cols=COLS,rows=ROWS){
 const tokens=String(text).trim().split(/\s+/).filter(Boolean);
 if(tokens.length!==ART_CELLS)throw Error('Se necesitan 800 colores HEX (20 filas × 40 columnas). Recibidos: '+tokens.length+'.');
 const source=new Uint32Array(ART_CELLS);
 for(let i=0;i<ART_CELLS;i++){
  if(!/^#[0-9a-f]{6}$/i.test(tokens[i]))throw Error('HEX inválido en fila '+(Math.floor(i/ART_COLS)+1)+', columna '+(i%ART_COLS+1)+'. Usa #RRGGBB.');
  source[i]=parseInt(tokens[i].slice(1),16)+1; // Active black is 1; zero is off.
 }
 if(cols===ART_COLS&&rows===ART_ROWS)return source;
 // Fit the entire image to the current LED matrix using nearest-neighbour sampling.
 const pixels=new Uint32Array(cols*rows);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const sx=Math.min(ART_COLS-1,Math.floor((x+.5)*ART_COLS/cols));
  const sy=Math.min(ART_ROWS-1,Math.floor((y+.5)*ART_ROWS/rows));
  pixels[y*cols+x]=source[sy*ART_COLS+sx];
 }
 return pixels;
}
function markup(){return `
 <header class="ve-head"><div class="ve-title"><span>K↗　/　PERSONALIZACIÓN</span><h1>Llaveros</h1></div>
 <nav class="ch-tabs" aria-label="Secciones de llaveros">
 ${button('edit-page','Editor')}${button('browse','Galería')}${button('assign-page','Asignaciones')}
 </nav>
 ${button('close','Volver')}</header>
 <div class="charm-loadout"><label>Participante <select data-field="actor">${actors.map(id=>'<option value="'+id+'">'+actorName(id)+'</option>').join('')}</select></label>
 <label>Arma <select data-field="weapon">${Object.entries(CHARMS).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('')}</select></label>
 ${button('save','Aplicar')}</div>
 <div class="ve-panels">
 <section class="ve-card ve-led" data-part="edit" aria-label="Editor"><header><h2>Lienzo LED</h2><span>40 × 20</span></header>
 <canvas id="charm-grid" aria-label="Cuadrícula editable de 40 columnas y 20 filas"></canvas>
 <div class="ve-navigation"><div class="ve-zoom"><button type="button" data-act="minus" aria-label="Alejar cuadrícula">−</button><output id="charm-scale">100%</output><button type="button" data-act="plus" aria-label="Acercar cuadrícula">+</button></div>${button('pan','Desplazar')}${button('mirror','Simetría')}${button('undo','Deshacer')}${button('redo','Rehacer')}</div>
 <div class="ve-colors"><strong>Color</strong>${inks.map(hex=>'<button type="button" data-ink="'+hex+'" style="--ink:'+hex+'" aria-label="Color '+hex+'"></button>').join('')}<label class="ve-custom">＋<input type="color" data-field="color" value="#78f9d7" aria-label="Elegir color"></label></div>
 <div class="ve-tools">${[['pencil','Lápiz'],['erase','Borrar'],['cut','Recortar LED'],['opacity','Opacar LED'],['bucket','Rellenar zona'],['fill','Llenar todo'],['off','Apagar todo']].map(([k,v])=>button(k,v)).join('')}</div> <div class="ch-manage">
 <label>Nombre <input type="text" maxlength="64" placeholder="Nuevo diseño" data-field="preset-name"></label>${button('save-preset','Guardar diseño')}
 </div>
 <details class="ch-drawer">
  <summary>Portapapeles y Pixel LED</summary>
  <div>${button('copy','Copiar diseño')}${button('paste','Pegar diseño')}${button('insert-art','Insertar 20x40 art')}</div>
 </details>
 <details class="ch-drawer">
  <summary>Importar y exportar</summary>
  <div>${button('import','Importar JSON')}${button('export','Exportar diseño')}${button('backup','Exportar todos')}</div>
  <input type="file" data-field="file" accept=".json,application/json,text/json" hidden>
 </details>
 </section>
 <section class="ve-card charm-collection" aria-label="Galería" data-part="gallery" hidden>
  <header><h2>Diseños <span data-field="count"></span></h2>
   <input type="search" data-field="search" placeholder="Buscar por nombre" aria-label="Buscar llaveros" autocomplete="off" autocorrect="off" spellcheck="false">
  </header>
  <div class="ch-shelf" data-field="gallery" role="group" aria-label="Diseños guardados"></div>
  <div class="ch-bar"><span class="ch-current" data-field="equipped"></span>${button('remove-preset','Quitar de galería')}</div>
 </section>
 <section class="ve-card ch-assign" data-part="assign" aria-label="Asignaciones" hidden>
 <header><h2>Destinos</h2>${button('recipients','Destinatarios')}</header>
 <div class="ch-destination">
  <label>Aplicar a<select data-field="scope">
   <option value="slot">Participante y arma actuales</option>
   <option value="mine">Todo mi arsenal</option>
   <option value="kind">Este tipo en todos los bots</option>
   <option value="throw">Lanzables de todos los bots</option>
   <option value="bot">Todo el arsenal de un bot</option>
   <option value="all">Todos los arsenales de bots</option>
   <option value="custom">Destinatarios elegidos</option>
  </select></label>
  <label data-field="bot-row" hidden>Bot<select data-field="bot">${actors.slice(1).map(id=>'<option value="'+id+'">'+actorName(id)+'</option>').join('')}</select></label>
 <label>Reemplazo<select data-field="policy"><option value="replace">Reemplazar existentes</option><option value="empty">Solo espacios sin personalizar</option></select></label>
 </div>
 <section class="charm-recipients" hidden><div>${button('self','Solo yo')}${button('bots','Todos los bots')}${button('clear-targets','Limpiar selección')}</div>
 <div class="charm-checks">${actors.map(id=>'<label><input type="checkbox" value="'+id+'">'+actorName(id)+'</label>').join('')}</div></section>

 <p class="ch-rule">Pulsa Aplicar para enviar el diseño de la vista previa a los destinos elegidos.</p>
 <div class="ch-batch"><h2>Reparto aleatorio</h2>
 <p class="ch-rule">Usa la galería para repartir llaveros entre los ${BOTS} bots y sus ${WEAPON_KEYS.length} espacios por bot. Respeta el reemplazo elegido. Los valores de fábrica cuentan como espacios libres.</p>
 <div class="ch-actions">${button('shuffle','Aleatorizar llaveros')}${button('undo-batch','Deshacer reparto')}</div></div>
 </section>
 <section class="ve-card ve-preview"><header><h2>Vista previa 3D</h2>${button('whole','Ver arma')}</header>
 <div class="ve-stage"><canvas id="charm-model" aria-label="Arma y llavero en 3D"></canvas><span class="ve-preview-error" hidden>Vista 3D no disponible.</span></div>
 <div class="ve-stage-caption"><span data-field="model-name"></span><span>Arrastra para girar</span></div>
 <div class="ch-picked"><div><small>SELECCIÓN</small><strong data-field="picked"></strong></div>
 ${button('restore','Ver equipado')}</div>
 <div class="ch-summary"><span data-field="target"></span></div>
 <p id="charm-status" role="status" aria-live="polite"></p>
 </section>
 </div>
 <style>
 #charm-editor #charm-art-dialog{box-sizing:border-box;width:min(640px,calc(100% - 24px));max-height:calc(100dvh - 24px);overflow:auto;margin:auto;padding:16px;border:1px solid var(--line);border-radius:10px;background:#202d3a;color:var(--text);font:inherit;overscroll-behavior:contain}
 #charm-art-dialog::backdrop{background:rgba(8,14,22,.8)}
 #charm-art-dialog p{margin:8px 0;color:var(--sub)}
 #charm-art-dialog textarea{display:block;width:100%;min-height:86px;max-height:32dvh;resize:vertical;padding:10px;border:1px solid #526478;border-radius:6px;background:#101923;color:var(--text);font:16px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text;touch-action:auto}
 #charm-art-dialog textarea:focus-visible{outline:2px solid var(--mint)}
 #charm-art-dialog [data-field=art-error]{min-height:1em;color:#ffb3a5}
 #charm-art-dialog .charm-art-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}
 #charm-editor [data-act=apply-art]{background:var(--mint);border-color:#c0fff1;color:#0a302c}
 </style>
 <dialog id="charm-art-dialog" aria-labelledby="charm-art-title">
 <h2 id="charm-art-title">insertar 20x40 art</h2>
 <p data-field="art-target"></p><p data-field="art-size"></p>
 <p>Copia los 800 colores HEX de Pixel LED y pégalos aquí. Se leen de izquierda a derecha, de arriba hacia abajo.</p>
 <textarea data-field="art-text" aria-label="800 colores HEX del diseño" rows="5" maxlength="16000" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="#000000 #FFAA00 #FFFFFF …"></textarea>
 <p data-field="art-error" role="alert" aria-live="polite"></p>
 <div class="charm-art-actions"><button type="button" data-act="cancel-art" autofocus>Cancelar</button>${button('apply-art','Cargar')}</div>
 </dialog>`;}

export class CharmEditor{
 constructor(getView,library=charms){
  this.getView=getView;this.library=library;this.actor=0;this.weapon='rifle';this.color=0x78f9d7+1;
  this.histories=new Map();this.clipboard=null;this.tool='pencil';this.mirror=false;this.selectionVersion=0;
  this.dialog=document.createElement('dialog');this.dialog.id='charm-editor';this.dialog.setAttribute('aria-label','Editor de llaveros LED');
  this.dialog.innerHTML=markup();document.body.append(this.dialog);
  this.board=new VisorBoard(this.el('#charm-grid'),this,COLS,ROWS,CUTOUT);
  this.checks=Array.from(this.el('.charm-checks').querySelectorAll('input'));
  this.field('actor').onchange=()=>this.select(Number(this.field('actor').value),this.weapon);
  this.field('weapon').onchange=()=>{
   const selected=this.draft&&this.picked;
   this.select(this.actor,this.field('weapon').value);
   if(selected)this.pick(selected);
  };
  this.field('file').onchange=e=>this.load(e.target);
  this.field('color').oninput=e=>this.setColor(e.target.value);
  this.field('search').oninput=()=>this.filterGallery(true);
  this.field('scope').onchange=()=>{
   this.updateScope();
   this.recipients(this.field('scope').value==='custom');
  };
  this.field('bot').onchange=()=>this.updateScope();
  this.field('policy').onchange=()=>this.updateScope();
  this.dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.ink)this.setColor(b.dataset.ink);else if(b.dataset.act)this.action(b.dataset.act);
  });
  this.el('.charm-checks').onchange=()=>this.updateRecipients(true);
  this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.close();});
  this.el('#charm-art-dialog').addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();this.closeArt();});
  this.dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(this.el('#charm-art-dialog').open)this.closeArt();else this.close();}});
  this.dialog.addEventListener('keyup',e=>e.stopPropagation());
  this.resize=new ResizeObserver(()=>this.redraw(false));
 }
 get opened(){return this.dialog.open;}
 el(selector){return this.dialog.querySelector(selector);}
 field(name){return this.el('[data-field="'+name+'"]');}
 act(name){return this.el('[data-act="'+name+'"]');}
 status(text){
  clearTimeout(this.notice);
  const line=this.el('#charm-status');line.textContent=text;
  if(text)this.notice=setTimeout(()=>{line.textContent='';},text.length>58?5500:3400);
 }
 page(name){
  this.board.cancel();this.pageName=name;
  for(const panel of this.dialog.querySelectorAll('[data-part]'))panel.hidden=panel.dataset.part!==name;
  for(const [key,tab] of [['edit-page','edit'],['browse','gallery'],['assign-page','assign']])
   this.act(key).setAttribute('aria-pressed',String(name===tab));
  this.dialog.dataset.page=name;
  this.status('');this.redraw();
 }
 filterGallery(reset=false){
  const normalize=v=>v.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const q=normalize(this.field('search').value.trim());
  let count=0;
  for(const [name,{card}] of this.cards){
   card.hidden=!!q&&!normalize(name).includes(q);
   if(!card.hidden)count++;
  }
  this.field('count').textContent=q?count+' / '+this.cards.size:String(count);
  this.emptyHint.hidden=count>0;
  this.emptyHint.textContent=this.cards.size?'Sin coincidencias. Prueba con otro nombre.':'Guarda un diseño en Editor para añadirlo aquí.';
  if(reset){
   this.field('gallery').scrollTop=0;
   const active=this.cards.get(this.activeCard);
   this.act('remove-preset').disabled=!active||active.card.hidden;
  }
 }
 get selected(){return this.checks.filter(input=>input.checked).map(input=>Number(input.value));}
 historyFor(actor){
  const key=actor+'/'+this.weapon;
  if(!this.histories.has(key))this.histories.set(key,new DesignHistory());
  return this.histories.get(key);
 }
 get history(){return this.draft||this.historyFor(this.actor);}
 refreshPresets(preferred=''){
  const shelf=this.field('gallery');
  const pos=shelf.scrollTop;
  const previous=this.cards;
  this.cards=new Map();
  const fragment=document.createDocumentFragment();
  for(const [name,pixels] of this.library.presets){
   // Saved arrays are replaced, never edited in place. Reuse all unchanged
   // bitmaps on Save/Delete without retaining a second thumbnail cache.
   const old=previous?.get(name);
   if(old?.pixels===pixels){fragment.append(old.card);this.cards.set(name,old);continue;}
   const card=document.createElement('button'),tile=document.createElement('span'),canvas=document.createElement('canvas');
   card.type='button';card.className='ch-card';card.title=name;card.setAttribute('aria-pressed','false');
   const label=document.createElement('span'),state=document.createElement('small');
   label.textContent=name;label.className='ch-title';tile.className='ch-image';
   canvas.setAttribute('aria-hidden','true');
   const {rgba,cols,rows}=thumbnail(pixels,COLS,ROWS);
   canvas.width=cols;canvas.height=rows;
   const ctx=canvas.getContext('2d');
   if(ctx){const data=ctx.createImageData(cols,rows);data.data.set(rgba);ctx.putImageData(data,0,0);}
   tile.append(canvas);card.append(tile,label,state);
   card.onclick=()=>this.pick(name);this.cards.set(name,{card,state,pixels});fragment.append(card);
  }
  this.emptyHint=document.createElement('p');fragment.append(this.emptyHint);
  shelf.replaceChildren(fragment);this.filterGallery();shelf.scrollTop=pos;
  this.act('shuffle').disabled=!this.cards.size;
  this.field('preset-name').value=preferred&&this.library.presets.has(preferred)?preferred:'';
  this.syncGallery();
 }
 syncGallery(){
  if(!this.cards)return;
  const equipped=this.library.equipped(this.actor,this.weapon),name=equipped.name;
  const current=name||(equipped.custom?'Personalizado':'De fábrica');
  const selected=this.draft?this.picked:'';
  this.field('equipped').textContent='✓ Equipado · '+current;
  this.field('picked').previousElementSibling.textContent=this.draft?'SELECCIÓN':'EQUIPADO';
  this.field('picked').textContent=this.draft?(selected||'Diseño editado'):current;
  // Touch only the previous and next cards, even when painting frame by frame.
  for(const id of new Set([this.activeCard,this.usedCard,selected,name])){
   const entry=this.cards.get(id);if(!entry)continue;
   const {card,state}=entry;
   const active=selected===id,used=name===id;
   card.setAttribute('aria-pressed',String(active));
   card.classList.toggle('ch-equipped',used);
   state.textContent=used?(active?'✓ En uso · Elegido':'✓ Equipado'):active?'Seleccionado':'';
  }
  this.activeCard=selected;this.usedCard=name;
  this.act('restore').disabled=!this.draft;
  this.act('remove-preset').disabled=!selected||!this.cards.has(selected)||this.cards.get(selected).card.hidden;
  const undo=this.act('undo-batch');
  undo.disabled=!this.library.undoBatch;
  undo.textContent='Deshacer reparto'+(this.library.undoBatch?' · '+this.library.undoBatch.size:'');
  this.act('browse').textContent='Galería · '+this.cards.size;
  this.updateScope();
 }
 pick(name){
  const p=this.library.getPreset(name);if(!p)return;
  this.board.cancel();this.selectionVersion++;
  this.picked=name;this.draft=new DesignHistory();this.pixels=p;
  this.field('preset-name').value=name;
  this.syncGallery();this.redraw();
  this.status('Vista previa de '+name+' · Pulsa Aplicar para equiparlo.');
 }
 restore(){
  this.board.cancel();this.draft=null;this.picked='';this.selectionVersion++;
  this.pixels=this.library.get(this.actor,this.weapon);
  const equipped=this.library.equipped(this.actor,this.weapon).name;
  this.field('preset-name').value=equipped;
  this.syncGallery();this.redraw();
 }
 updateScope(){
  const scope=this.field('scope').value,bot=Number(this.field('bot').value);
  this.field('bot-row').hidden=scope!=='bot';
  const n=WEAPON_KEYS.length,weapon=CHARMS[this.weapon];
  const names={slot:actorName(this.actor)+' · '+weapon,mine:'Tú · '+n+' espacios',kind:BOTS+' bots · '+weapon,throw:BOTS+' bots · Granada, Molotov y gas',
   bot:actorName(bot)+' · '+n+' espacios',all:BOTS+' bots · '+(BOTS*n)+' espacios',custom:this.selected.length+' destinatarios · '+weapon};
  this.selectionVersion++;
  this.field('target').textContent=names[scope]+(this.field('policy').value==='empty'?' · Solo libres':'');
  this.act('save').textContent=scope==='slot'?'Aplicar':'Aplicar a grupo';
  this.act('save').title=this.field('target').textContent;
  this.act('save').disabled=scope==='custom'&&!this.selected.length;
 }
 distribute(action){
  this.board.cancel();this.selectionVersion++;
  const empty=this.field('policy').value==='empty',scope=this.field('scope').value;
  try{
   const previous=this.library.get(this.actor,this.weapon);
   let result;
   if(action==='shuffle')result=this.library.randomize(empty);
   else if(action==='undo-batch')result=this.library.undoMass();
   else{
    const target=scope==='bot'?Number(this.field('bot').value):this.actor;
    const name=this.draft?this.picked:this.library.equipped(this.actor,this.weapon).name;
    result=this.library.assign(scope,target,this.weapon,this.pixels,{name,empty,recipients:this.selected});
   }
   const {saved,count}=result;
   if(count){
    for(const slot of result.keys){
     const actor=Math.floor(slot/WEAPON_KEYS.length),weapon=WEAPON_KEYS[slot%WEAPON_KEYS.length];
     if(action==='apply'&&count===1&&actor===this.actor&&weapon===this.weapon){
      if(!sameDesign(previous,this.pixels))this.historyFor(actor).remember(previous);
     }else this.histories.delete(actor+'/'+weapon);
    }
   }
   if(!this.draft||(action==='apply'&&sameDesign(this.library.get(this.actor,this.weapon),this.pixels)))this.restore();
   else this.syncGallery();
   const message=action==='undo-batch'?'Restaurados':action==='shuffle'?'Sorteo completado':'Aplicación completada';
   this.status(!saved?'Cambio en memoria. Exporta todos los llaveros para conservarlo.':
     !count?'Sin cambios · Los espacios ya coinciden o están ocupados.':message+' · '+count+' espacios actualizados.');
  }catch(error){this.status(error.message);}
 }
 open(actor=this.actor,weapon=this.weapon){
  if(this.opened)return;this.dialog.showModal();const canvas=this.el('#charm-model');
  try{this.preview=new CharmPreview(canvas,this.getView(),()=>this.redraw(false));}catch{this.preview=null;}
  this.el('.ve-preview-error').hidden=!!this.preview;this.act('whole').disabled=!this.preview;
  this.field('search').value='';this.page('edit');
  for(const panel of this.dialog.querySelectorAll('[data-part]'))panel.scrollTop=0;
  for(const group of this.dialog.querySelectorAll('.ch-drawer'))group.open=false;
  this.select(actor,weapon);this.refreshPresets('');this.dialog.scrollTop=0;this.resize.observe(this.el('#charm-grid'));this.resize.observe(this.el('.ve-stage'));
 }
 close(){
  if(!this.opened)return;this.closeArt(false);this.board.cancel();this.resize.disconnect();cancelAnimationFrame(this.frame);this.frame=0;
  this.preview?.dispose();this.preview=null;this.draft=null;this.cards=null;this.selectionVersion++;
  this.status('');this.emptyHint=null;this.field('gallery').replaceChildren();
  // A new canvas can immediately acquire a fresh context when the dialog reopens on iOS.
  const canvas=this.el('#charm-model');canvas.replaceWith(canvas.cloneNode(false));this.dialog.close();
 }
 select(actor,weapon){
  this.closeArt(false);this.board.cancel();this.actor=actor;this.weapon=weapon;
  this.draft=null;this.picked='';this.pixels=this.library.get(actor,weapon);
  this.field('scope').value='slot';this.field('bot').value=String(actor||1);
  this.field('preset-name').value='';
  this.field('actor').value=String(actor);this.field('weapon').value=weapon;this.checks.forEach(input=>{input.checked=Number(input.value)===actor;});
  this.recipients(false);this.updateRecipients();
  this.field('model-name').textContent=CHARMS[weapon];this.preview?.select(weapon);
  this.act('whole').textContent=this.preview?.whole?'Ver llavero':'Ver arma';
  this.syncGallery();this.status('');this.redraw();
 }
 recipients(show){
  const panel=this.el('.charm-recipients');panel.hidden=!show;
  this.act('recipients').setAttribute('aria-expanded',String(show));
  if(!show&&this.field('scope').value!=='custom')this.act('recipients').textContent='Destinatarios';
  if(show)this.updateRecipients(true);
 }
 updateRecipients(custom=false){
  if(custom)this.field('scope').value='custom';
  const selected=this.selected;
  this.act('recipients').textContent=custom?'Destinatarios · '+selected.length:'Destinatarios';
  this.updateScope();
 }
 setColor(hex){this.color=parseInt(hex.slice(1),16)+1;if(this.tool==='erase'||this.tool==='cut'||this.tool==='opacity'||this.tool==='pan')this.tool='pencil';this.field('color').value=hex;this.redraw(false);}
 flood(cell){floodCharm(this.pixels,cell.x,cell.y,this.color,this.mirror);}
 // Ordinary drawing still autosaves on its own slot. Previews, filtered
 // and mass operations remain a private draft until the user presses Apply.
 beginEdit(){
  if(!this.draft&&(this.field('scope').value!=='slot'||this.field('policy').value==='empty'))this.draft=new DesignHistory();
 }
 store(){
  if(this.draft){
   if(this.picked&&!sameDesign(this.pixels,this.library.presets.get(this.picked)||[]))this.picked='';
   this.status('Vista previa editada · Pulsa Aplicar para equiparla.');
  }else{
   const saved=this.library.apply([this.actor],this.weapon,this.pixels);
   this.status(saved?'Guardado · '+CHARMS[this.weapon]+' · '+actorName(this.actor):'Cambio en memoria. Exporta una copia JSON para conservarlo.');
  }
  this.syncGallery();
 }
 commit(before){
  if(!sameDesign(before,this.pixels)){this.beginEdit();this.history.remember(before);this.store();}
  this.redraw();
 }
 replace(pixels,apply=false){
  this.board.cancel();const before=this.pixels.slice();this.pixels=pixels.slice();
  if(apply&&sameDesign(before,this.pixels)){this.redraw();this.status('Este diseño ya está en el editor.');}
  else this.commit(before);
 }
 openArt(){
  const dialog=this.el('#charm-art-dialog');if(dialog.open)return;
  this.board.cancel();this.redraw();this.selectionVersion++;
  this.field('art-target').textContent=CHARMS[this.weapon]+' · '+this.field('target').textContent;
  this.field('art-size').textContent=COLS===ART_COLS&&ROWS===ART_ROWS?'Se cargarán los 800 colores sin reducirlos.':'La cuadrícula actual es de '+COLS+' × '+ROWS+'. El arte se adaptará a sus '+CELLS+' LED; se perderá detalle hasta actualizar la resolución.';
  this.field('art-text').value='';this.field('art-error').textContent='';dialog.showModal();
 }
 closeArt(restoreFocus=true){
  const dialog=this.el('#charm-art-dialog');if(!dialog.open)return;
  dialog.close();if(restoreFocus&&this.opened)this.act('insert-art').focus();
 }
 applyArt(){
  if(!this.el('#charm-art-dialog').open)return;
  let pixels;
  try{pixels=parseCharmArt(this.field('art-text').value);}
  catch(error){this.field('art-error').textContent=error.message;return;}
  this.closeArt();this.replace(pixels,true);
  this.status('Arte 20x40 '+(COLS===ART_COLS&&ROWS===ART_ROWS?'cargado (800 LED).':'adaptado a '+COLS+' × '+ROWS+' ('+CELLS+' LED).')+' '+this.el('#charm-status').textContent);
 }
 action(name){
  if(['pencil','erase','cut','opacity','bucket','pan'].includes(name)){this.tool=name;this.redraw(false);return;}
  switch(name){
   case 'close':this.close();return;
   case 'recipients':this.recipients(this.el('.charm-recipients').hidden);return;
   case 'edit-page':this.page('edit');return;
   case 'browse':this.page('gallery');return;
   case 'assign-page':this.page('assign');return;
   case 'restore':this.restore();this.status('Mostrando el llavero equipado.');return;
   case 'shuffle':case 'undo-batch':this.distribute(name);return;
   case 'self':case 'bots':case 'clear-targets':
    for(const input of this.checks)input.checked=name==='self'?input.value==='0':name==='bots'&&input.value!=='0';
    this.updateRecipients(true);return;
   case 'minus':case 'plus':this.board.zoomBy(name==='minus'?1/1.4:1.4);return;
   case 'mirror':this.mirror=!this.mirror;break;
   case 'fill':this.replace(new Uint32Array(CELLS).fill(this.color));return;
   case 'off':this.replace(new Uint32Array(CELLS));return;
   case 'undo':case 'redo':{
    this.board.cancel();const previous=this.history;
    this.beginEdit();
    if(this.history!==previous){
     this.history.past=previous.past.map(p=>p.slice());this.history.future=previous.future.map(p=>p.slice());
    }
    this.pixels=this.history[name](this.pixels);this.store();this.redraw();return;
   }
   case 'copy':this.clipboard=this.pixels.slice();this.status('Diseño copiado. Elige otra arma o personaje y pulsa Pegar diseño.');break;
   case 'paste':if(this.clipboard)this.replace(this.clipboard,true);return;
   case 'save':this.distribute('apply');return;
   case 'save-preset':{
    const name=this.field('preset-name').value.trim();
    try{const saved=this.library.savePreset(name,this.pixels);if(this.draft)this.picked=name;this.refreshPresets(name);this.status(saved?'Diseño guardado en tu colección.':'Diseño en memoria. Exporta el JSON para conservarlo.');}
    catch(error){this.status(error.message);}return;
   }
   case 'remove-preset':{
    const name=this.picked;
    if(!name||!this.library.presets.has(name)||!confirm('¿Quitar «'+name+'» de la galería?'))return;
    const saved=this.library.removePreset(name);
    if(this.picked===name)this.restore();
    this.refreshPresets('');
    this.status(saved?'Diseño retirado de la colección.':'Cambio en memoria. Exporta una copia JSON para conservarlo.');return;
   }
   case 'whole':if(this.preview){this.preview.whole=!this.preview.whole;this.act('whole').textContent=this.preview.whole?'Ver llavero':'Ver arma';}break;
   case 'export':this.download(encodeCharm(this.pixels),'KINETIK-llavero-'+this.weapon+'.json');return;
   case 'backup':this.download(this.library.export(),'KINETIK-todos-los-llaveros.json');return;
   case 'import':this.field('file').click();return;
   case 'insert-art':this.openArt();return;
   case 'cancel-art':this.closeArt();return;
   case 'apply-art':this.applyArt();return;
  }
  this.redraw(false);
 }
 download(text,name){
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=name;this.dialog.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async load(input){
  const file=input.files?.[0];input.value='';if(!file)return;
  const version=++this.selectionVersion;
  try{
   if(file.size>MAX_JSON)throw Error('El archivo es demasiado grande.');
   const text=await file.text();if(!this.opened||version!==this.selectionVersion)return;
   const data=JSON.parse(text);
   if(['kinetik-llavero','pixel-led-panel'].includes(data?.format))this.replace(decodeCharm(data),true);
   else{const saved=this.library.import(text);this.histories.clear();this.select(this.actor,this.weapon);this.refreshPresets('');this.status(saved?'Copia de llaveros restaurada.':'Copia restaurada en memoria. Exporta el JSON para conservarla.');}
  }catch(error){this.status(error instanceof SyntaxError?'El archivo no contiene JSON válido.':error.message);}
 }
 redraw(design=true){
  if(!this.opened)return;this.dirty=this.dirty||design;if(this.frame)return;
  this.frame=requestAnimationFrame(()=>{
   this.frame=0;if(!this.opened)return;if(this.pageName==='edit')this.board.draw(this.pixels);
   if(this.dirty)this.preview?.setDesign(this.pixels);this.dirty=false;this.preview?.draw();
   const zoom=this.board.view.zoom;this.el('#charm-scale').textContent=Math.round(zoom*100)+'%';
   this.act('minus').disabled=zoom<=1.001;this.act('plus').disabled=zoom>=5.999;
   this.act('undo').disabled=!this.history.past.length;this.act('redo').disabled=!this.history.future.length;this.act('paste').disabled=!this.clipboard;
   for(const name of ['pencil','erase','cut','opacity','bucket','pan','mirror'])this.act(name).setAttribute('aria-pressed',String(name==='mirror'?this.mirror:name===this.tool));
   for(const b of this.dialog.querySelectorAll('[data-ink]'))b.setAttribute('aria-pressed',String(b.dataset.ink===colorCode(this.color)));
  });
 }
}

