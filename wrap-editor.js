import {wraps} from './wrap-library.js';
import {animatedSkin,GifPlayback} from './wrap-motion.js';
import {INCOMPATIBLE,settings,nameOf,limits,equip,distribute,removeDesign,undoLast,TYPES,BOTS,CHARMS,keyOf} from './wrap-state.js';
import {botName} from './bot-roster.js';
import {WrapPreview,drawCrop,gesture,moveCrop} from './wrap-preview.js';
import {sourceImage,scaled} from './wrap-images.js';
import {canvasSkin} from './wrap-paint.js';

const ranges={zoom:'Escala',turn:'Giro',x:'Posición X',y:'Posición Y',repeatX:'Repetir X',repeatY:'Repetir Y',shine:'Brillo'};
const rangeText=(k,v)=>k==='turn'?Math.round(v)+'°':k.startsWith('repeat')?v+'×':Math.round(v*100)+'%';
const actorName=id=>id?'Bot '+String(id).padStart(2,'0')+' · '+botName(id):'Mi arsenal';
const design=id=>wraps.state.designs.find(d=>d.id===id);
function markup(){
 return `
 <header>
  <div class="wl-brand"><small>KINEtiK　/　ENVOLTORIOS</small><strong>WRAP <em>LAB</em></strong></div>
  <label>Participante<select id="wl-actor"></select></label>
  <label>Arma<select id="wl-kind"></select></label>
  <button data-do="close" class="wl-stop" aria-label="Cerrar y descartar ajustes sin aplicar">×</button>
 </header>
 <main>
  <section class="wl-show">
   <div class="wl-stage">
    <canvas id="wl-view" aria-label="Vista 3D. Arrastra para girar y pellizca para ampliar."></canvas>
    <div class="wl-overline"><b id="wl-model"></b><span id="wl-state"></span></div>
    <div id="wl-lost" hidden>Vista 3D no disponible. Cierra el editor y vuelve a abrirlo.</div>
    <div class="wl-tools">
     <button data-do="compare" aria-pressed="false">Ver original</button>
     <button data-do="reset-camera" aria-label="Restablecer vista">Centrar</button>
     <span></span><button data-do="out" aria-label="Alejar">−</button><button data-do="in" aria-label="Acercar">+</button>
    </div>
   </div>
   <div class="wl-collection"><span>GALERÍA <b id="wl-count"></b></span><span id="wl-equipped"></span></div>
   <div class="wl-strip">
    <button data-do="import" class="wl-import"><b>＋</b>Importar</button>
    <input type="file" id="wl-file" hidden accept="image/png,image/jpeg,image/webp,image/gif,.gif,.jpg,.jpeg,.png,.webp">
    <div id="wl-gallery" aria-label="Diseños guardados"></div>
   </div>
  </section>
  <section class="wl-panel">
   <nav aria-label="Herramientas">
    <button data-page="adjust">Ajustes</button><button data-page="design">Diseño</button><button data-page="bulk">Acciones</button>
   </nav>
   <div class="wl-scroll">
    <section id="wl-adjust">
     <h3>Cobertura</h3>
     <div class="wl-row"><button data-cover="classic">Clásico</button><button data-cover="full">Integral</button></div>
     <h3>Adaptación</h3>
     <div class="wl-row"><button data-fit="stretch">Estirar</button><button data-fit="crop">Recortar</button><button data-fit="repeat">Repetir</button></div>
     <div id="wl-layout" hidden>
      <div class="wl-window"><canvas id="wl-crop" aria-label="Mover y ampliar la imagen con los dedos"></canvas></div>
      <p>Arrastra la imagen o pellizca para cambiar la escala.</p>
     </div>
     <div id="wl-ranges"></div>
     <div class="wl-row"><button data-flip="flipX">Voltear X</button><button data-flip="flipY">Voltear Y</button></div>
     <button data-do="reset">Restablecer transformación</button>
    </section>
    <section id="wl-design" hidden>
     <h3>Diseño seleccionado</h3>
     <label>Nombre<input type="text" id="wl-name" maxlength="40" placeholder="Nombre del diseño" autocomplete="off"></label>
     <p>Guarda el nombre y los ajustes como punto de partida para otras armas. Las que ya lo llevan conservan su adaptación.</p>
     <button data-do="save" class="wl-accent">Guardar diseño</button>
     <div class="wl-row"><button data-do="duplicate">Duplicar</button><button data-do="delete" class="wl-danger">Eliminar</button></div>
     <h3>Colección universal</h3>
     <p>Importa PNG, JPEG, WebP o GIF de hasta 5 s. Los GIF animados son exclusivos del jugador. Las copias comparten la misma imagen. El respaldo incluye los diseños guardados y sus asignaciones.</p>
     <button data-do="import">＋ Importar imagen</button>
     <h3>Respaldo · WRAP LAB</h3>
     <button data-do="backup">Exportar envoltorios</button>
     <button data-do="recover">Importar envoltorios</button>
     <input type="file" id="wl-backup" hidden accept=".json,application/json">
    </section>
    <section id="wl-bulk" hidden>
     <h3>Destino</h3>
     <select id="wl-scope" aria-label="Destino"><option value="one"></option><option value="actor"></option><option value="type"></option><option value="bots">Todo el arsenal de todos los bots</option></select>
     <div class="wl-row"><button data-do="apply-to" class="wl-accent">Aplicar aquí</button><button data-do="restore" class="wl-danger">Restaurar original</button></div>
     <h3>Aleatorización</h3>
     <label>Cobertura<select id="wl-mode"><option value="random">Aleatoria</option><option value="classic">Clásica</option><option value="full">Integral</option></select></label>
     <label>Asignaciones<select id="wl-rule"><option value="all">Reemplazar las existentes</option><option value="empty">Solo armas sin envoltorio</option></select></label>
     <button data-do="my-random">Aleatorizar mi arsenal</button>
     <button data-do="bot-random">Aleatorizar arsenal de los bots</button>
     <button data-do="undo">↶ Deshacer última acción masiva</button>
    </section>
   </div>
  </section>
 </main>
 <footer><output role="status" aria-live="polite" id="wl-notice"></output><button data-do="cancel">Cancelar</button><button class="wl-accent" data-do="apply">Aplicar al arma</button></footer>`;
}

export class WrapEditor{
 constructor(getView){
  this.getView=getView;this.version=0;this.urls=new Map();this.session=0;this.frame=0;
  const el=this.dialog=document.createElement('dialog');el.id='wrap-lab';el.setAttribute('aria-label','Envoltorios · WRAP LAB');
  el.innerHTML=markup();document.body.append(el);
  this.q=s=>el.querySelector(s);this.all=s=>el.querySelectorAll(s);
  this.f=k=>this.q('#wl-'+k);this.btn=k=>this.q('[data-do="'+k+'"]');
  for(let i=0;i<=BOTS;i++)this.f('actor').add(new Option(actorName(i),i));
  for(const k of TYPES)this.f('kind').add(new Option(CHARMS[k],k));
  this.f('kind').value='rifle';
  for(const [key,title] of Object.entries(ranges)){
   const [min,max]=limits[key],step=key==='turn'||key.startsWith('repeat')?1:.01;
   const row=document.createElement('label');
   row.innerHTML='<span>'+title+'</span><input aria-label="'+title+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-param="'+key+'"><output></output>';
   this.f('ranges').append(row);
  }
  this.f('actor').onchange=this.f('kind').onchange=()=>this.selectTarget();
  this.f('backup').onchange=e=>{
   const file=e.target.files[0];e.target.value='';
   if(file)this.run(async()=>{
    this.message('Verificando diseños, imágenes y asignaciones…');
    const ok=await wraps.importWraps(file,(n,count)=>confirm('Se integrarán '+n+' diseños y se restaurarán '+count+' asignaciones. Las asignaciones incluidas sustituirán las de esas armas. Se conservarán los demás diseños y armas. ¿Continuar?'));
    if(ok){this.refresh();this.message('Colección y asignaciones restauradas.')}
    else this.message('Importación cancelada.');
   });
  };
  this.f('file').onchange=e=>{
   const file=e.target.files[0];e.target.value='';
   if(file)this.run(async()=>{
    const token=this.version;
    const id=await wraps.create(file,file.name.replace(/\.[^.]+$/,'').trim()||'Mi diseño');
    if(!this.opened)return;
    if(token!==this.version){this.gallery();this.markCards();return;}
    if(this.actor&&design(id)?.animated){this.gallery();this.markCards();this.message(INCOMPATIBLE,true);return;}
    this.refresh(id);this.message('Imagen guardada. Ajusta el encuadre antes de aplicar.');
   });
  };
  el.addEventListener('input',e=>{
   const key=e.target.dataset.param;
   if(key){this.p[key]=Number(e.target.value);this.adjust();}
  });
  el.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled||this.busy)return;
   const d=b.dataset;
   if(d.page)this.page(d.page);
   else if(d.pick)this.pick(d.pick);
   else if(d.cover||d.fit||d.flip){
    if(d.cover)this.p.cover=d.cover;
    if(d.fit)this.p.fit=d.fit;
    if(d.flip)this.p[d.flip]=!this.p[d.flip];
    this.adjust();
   }else this.action(d.do);
  });
  el.addEventListener('cancel',e=>{e.preventDefault();this.close();});
  for(const name of ['keydown','keyup'])el.addEventListener(name,e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();this.close();}});
  this.crop=this.f('crop');
  this.clearCrop=gesture(this.crop,(dx,dy,r)=>{
   if(!this.asset||this.busy)return;
   moveCrop(this.crop,this.frames[this.p.cover],this.p,this.asset,dx,dy,r);this.adjust();
  });
  this.playback=new GifPlayback(()=>{this.cropDirty=true;this.invalidate();},e=>this.message(e.message,true));
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)this.stopMotion();else if(this.opened)this.invalidate();
  });
  this.resize=new ResizeObserver(()=>this.invalidate());
 }
 get opened(){return this.dialog.open;}
 get slot(){return wraps.state.slots[keyOf(this.actor,this.kind)];}
 message(msg,error=false){this.f('notice').textContent=msg;this.f('notice').classList.toggle('wl-error',error);}
 async open(){
  if(this.opened)return;
  const token=++this.session;this.dialog.showModal();this.page('adjust');
  this.message('Cargando galería…');this.f('lost').hidden=true;
  try{this.preview=new WrapPreview(this.f('view'),()=>this.invalidate());}
  catch(e){this.f('lost').hidden=false;console.warn(e);}
  this.resize.observe(this.q('.wl-stage'));
  this.ready=false;this.enabled();
  try{
   await wraps.check();if(token!==this.session)return;
   this.ready=true;this.gallery();this.selectTarget();
  }catch(e){this.message(e.message,true);this.enabled();}
 }
 close(){
  if(this.busy||!this.opened)return;
  this.session++;this.version++;this.ready=false;this.resize.disconnect();this.clearCrop();
  cancelAnimationFrame(this.frame);this.frame=0;
  this.preview?.dispose();this.preview=null;
  const c=this.f('view');c.replaceWith(c.cloneNode(false));
  this.clearImage();this.f('gallery').replaceChildren();this.f('name').value='';
  for(const url of this.urls.values())URL.revokeObjectURL(url);
  this.urls.clear();this.selected=null;this.frames=null;this.dialog.close();
 }
 stopMotion(){
  clearTimeout(this.motionTimer);this.motionTimer=0;this.playback.stop();
 }
 updateMotion(){
  if(this.motionTimer||!this.asset?.movie||this.asset.movie.failed||this.original||!this.opened||document.hidden)return;
  this.playback.tick(this.asset,performance.now());
  this.motionTimer=setTimeout(()=>{this.motionTimer=0;this.updateMotion();},67);
 }
 clearImage(){
  this.stopMotion();
  this.asset?.dispose();this.asset=null;this.assetId=null;
  this.crop.width=this.crop.height=1;this.f('layout').hidden=true;
 }
 async run(fn){
  if(this.busy||!this.ready)return;
  this.busy=true;this.enabled();this.message('Guardando…');
  try{await fn();}catch(e){this.message(e.message||'No se pudo guardar el cambio.',true);}
  finally{this.busy=false;this.enabled();}
 }
 enabled(){
  const saved=!!design(this.selected),off=this.busy||!this.ready;
  for(const b of this.all('button, select, input')){
   const k=b.dataset.do;
   b.disabled=!!(k==='close'||k==='cancel'?this.busy:off||
    (['delete','duplicate','save'].includes(k)||b.id==='wl-name')&&!saved||
    ['apply','apply-to','compare'].includes(k)&&!this.asset||
    ['bot-random','my-random'].includes(k)&&!wraps.state.designs.length||
    k==='undo'&&!Object.keys(wraps.state.undo||{}).length);
  }
 }
 page(name){
  for(const b of this.all('[data-page]')){
   this.f(b.dataset.page).hidden=b.dataset.page!==name;
   b.setAttribute('aria-pressed',b.dataset.page===name);
  }
  this.q('.wl-scroll').scrollTop=0;this.cropDirty=true;this.invalidate();
 }
 selectTarget(){
  if(!this.ready)return;
  ++this.version;
  this.actor=Number(this.f('actor').value);this.kind=this.f('kind').value;
  this.f('model').textContent=(this.actor?'BOT':'1P')+' / '+CHARMS[this.kind];
  const dst=this.f('scope');dst.value='one';
  dst.options[0].text=actorName(this.actor)+' · '+CHARMS[this.kind];
  dst.options[1].text=this.actor?'Todo el arsenal de '+actorName(this.actor):'Todo mi arsenal';
  dst.options[2].text=CHARMS[this.kind]+' · Todos los bots';
  const view=this.getView();
  this.preview?.select(view,this.kind,!!this.actor);
  this.frames=this.preview?.frames||view.wraps.rack.get(this.kind).frames;
  this.pick(this.slot?.id||null);
 }
 refresh(id=this.slot?.id||null){
  this.gallery();this.pick(id);
 }
 gallery(){
  const list=this.f('gallery'),x=list.scrollLeft,token=this.session;
  list.replaceChildren();this.f('count').textContent=wraps.state.designs.length;
  const images=new Map();
  for(const d of wraps.state.designs){
   const b=document.createElement('button'),im=document.createElement('img'),n=document.createElement('span');
   if(d.animated){b.classList.add('wl-gif');b.setAttribute('aria-label',d.name+' · GIF animado · Solo jugador');}
   b.dataset.pick=d.id;b.title=d.name;n.textContent=d.name;im.alt='';im.loading='lazy';
   b.append(im,n);list.append(b);
   if(!images.has(d.image))images.set(d.image,[]);
   images.get(d.image).push(im);
  }
  if(!images.size)list.textContent='Importa una imagen para crear tu primer envoltorio.';
  list.scrollLeft=x;
  for(const [key,url] of this.urls)if(!images.has(key)){URL.revokeObjectURL(url);this.urls.delete(key);}
  const load=async()=>{
   for(const [id,thumbs] of images){
    if(token!==this.session||!thumbs[0].isConnected)return;
    try{
     if(!this.urls.has(id)){
      const row=await wraps.image(id);
      if(token!==this.session||!thumbs[0].isConnected)return;
      this.urls.set(id,URL.createObjectURL(row.thumb));
     }
     for(const im of thumbs)im.src=this.urls.get(id);
    }catch(e){if(token===this.session)this.message(e.message,true);}
   }
  };
  load();
 }
 markCards(){
  const id=this.selected;
  for(const b of this.all('[data-pick]')){
   b.setAttribute('aria-pressed',b.dataset.pick===id);
   b.classList.toggle('wl-on',b.dataset.pick===this.slot?.id);
   if(b.dataset.pick===id){
    const list=this.f('gallery'),a=b.getBoundingClientRect(),box=list.getBoundingClientRect();
    if(a.left<box.left||a.right>box.right)list.scrollLeft+=a.left-box.left-(box.width-a.width)/2;
   }
  }
 }
 async pick(id){
  const d=design(id);
  if(d?.animated&&this.actor){this.message(INCOMPATIBLE,true);return;}
  const token=++this.version,same=d&&this.assetId===d.image;
  this.selected=d?.id||null;this.original=false;this.clearCrop();
  if(!same)this.clearImage();
  this.p=settings(d&&this.slot?.id===id?this.slot:d?.preset);
  this.f('equipped').textContent='Equipado · '+(design(this.slot?.id)?.name||'Original');
  this.f('name').value=d?.name||'';
  this.btn('apply').title='Aplicar a '+actorName(this.actor)+' · '+CHARMS[this.kind];
  this.markCards();
  this.message(d?'Selección · '+d.name:'Elige un diseño o importa una imagen.');
  this.adjust();this.enabled();
  if(!d||same)return;
  try{
   const data=await wraps.image(d.image);if(token!==this.version)return;
   const image=await sourceImage(data.animated?data.thumb:data.blob);if(token!==this.version)return;
   this.asset=data.animated?animatedSkin(data,image,512):canvasSkin(scaled(image,512),data.width/data.height);this.assetId=d.image;
   this.adjust();this.enabled();
  }catch(e){if(token===this.version)this.message(e.message,true);}
 }
 adjust(){
  this.original=false;
  for(const b of this.all('[data-cover],[data-fit],[data-flip]')){
   const d=b.dataset;b.setAttribute('aria-pressed',d.flip?this.p[d.flip]:d.cover?d.cover===this.p.cover:d.fit===this.p.fit);
  }
  for(const input of this.all('[data-param]')){
   const k=input.dataset.param,value=this.p[k];
   input.parentElement.hidden=k.startsWith('repeat')&&this.p.fit!=='repeat';
   input.value=value;input.nextElementSibling.textContent=rangeText(k,value);
  }
  this.f('layout').hidden=!this.asset;this.cropDirty=true;this.invalidate();
 }
 invalidate(){
  if(!this.opened||this.frame)return;
  this.frame=requestAnimationFrame(()=>{
   this.frame=0;if(!this.ready||!this.frames)return;
   const asset=this.original?null:this.asset;
   this.btn('compare').setAttribute('aria-pressed',this.original);
   this.btn('compare').textContent=this.original?'Ver diseño':'Ver original';
   this.f('state').textContent=asset?this.p.cover==='classic'?'CLÁSICO':'INTEGRAL':'ORIGINAL';
   if(asset?.movie)this.updateMotion();
   else if(this.motionTimer||this.playback.asset)this.stopMotion();
   this.preview?.draw(this.p,asset);
   if(this.cropDirty&&this.asset&&!this.f('adjust').hidden){
    drawCrop(this.crop,this.frames[this.p.cover],this.p,this.asset);this.cropDirty=false;
   }
  });
 }
 action(cmd){
  const d=design(this.selected),id=this.selected,p=this.p;
  switch(cmd){
   case 'close':case 'cancel':return this.close();
   case 'recover':this.f('backup').click();return;
   case 'backup':return this.run(async()=>{
    this.message('Preparando respaldo…');
    const blob=await wraps.exportWraps();
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.download='KINETIK_WRAPS.json';a.href=url;
    document.body.append(a);
    try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
    this.message('Respaldo preparado · KINETIK_WRAPS.json');
   });
   case 'import':this.f('file').click();return;
   case 'compare':this.original=!this.original;return this.invalidate();
   case 'reset-camera':return this.preview?.reset();
   case 'in':case 'out':return this.preview?.zoomBy(cmd==='in'?1.2:1/1.2);
   case 'reset':this.p=settings({cover:p.cover,fit:p.fit});return this.adjust();
   case 'save':return this.run(async()=>{
    const name=nameOf(this.f('name').value);
    await wraps.edit(s=>Object.assign(s.designs.find(x=>x.id===id),{name,preset:settings(p)}));
    this.gallery();this.pick(id);this.p=p;this.adjust();this.message('Diseño guardado en la galería.');
   });
   case 'duplicate':return this.run(async()=>{
    this.refresh(await wraps.duplicate(id,p));this.message('Copia guardada. Puedes cambiarle el nombre.');
   });
   case 'delete':{
    const n=Object.values(wraps.state.slots).filter(x=>x.id===id).length;
    if(!confirm('¿Eliminar «'+d.name+'» de la galería?'+(n?' Se restaurará el acabado original en '+n+' asignaciones.':'')))return;
    return this.run(async()=>{
     await wraps.edit(s=>removeDesign(s,id));this.refresh();this.message('Diseño eliminado. Acabados restaurados.');
    });
   }
   case 'apply':case 'apply-to':case 'restore':{
    const dst=this.f('scope'),scope=cmd==='apply'?'one':dst.value,clear=cmd==='restore';
    if(!clear&&d?.animated&&(this.actor||scope==='type'||scope==='bots'))return this.message(INCOMPATIBLE,true);
    if(scope!=='one'&&!confirm('¿'+(clear?'Restaurar originales':'Aplicar «'+d.name+'»')+' en «'+dst.selectedOptions[0].text+'»?'))return;
    return this.run(async()=>{
     const n=await wraps.edit(s=>equip(s,this.actor,this.kind,scope,clear?null:id,p));
     const other=!this.actor&&(scope==='bots'||scope==='type');
     this.refresh(other?id:this.slot?.id);if(other){this.p=p;this.adjust();}
     this.message((clear?'Acabado restaurado':'Envoltorio aplicado')+' · '+n+(n===1?' arma':' armas'));
    });
   }
   case 'my-random':case 'bot-random':return this.run(async()=>{
    const bots=cmd==='bot-random';
    const n=await wraps.edit(s=>distribute(s,bots,this.f('mode').value,this.f('rule').value==='empty'));
    if(bots===!!this.actor)this.refresh();this.message(n?'Sorteo aplicado a '+n+' armas.':'No hay armas vacías.');
   });
   case 'undo':return this.run(async()=>{
    const n=await wraps.edit(undoLast);this.refresh();this.message('Acción deshecha · '+n+' cambios revertidos.');
   });
  }
 }
}
