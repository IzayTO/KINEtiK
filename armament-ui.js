import {ARMAMENT,armamentEntry,SLOT_COUNT,EDIT_MS} from './armament.js';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');

function makeCard(parent){
 const button=document.createElement('button');
 button.type='button';button.className='kit-card';
 const img=document.createElement('img'),title=document.createElement('b');
 const code=document.createElement('small'),badge=document.createElement('span');
 img.alt='';img.draggable=false;badge.setAttribute('aria-hidden','true');
 button.append(img,code,title,badge);parent.append(button);
 return {button,img,title,code,badge};
}

// One permanent set of controls, shared by the lobby and the running match.
// Only the active draft is transient. The match loop owns the clock.
export class ArmamentPanel{
 constructor(icons,canvas,onConfirm,onDeath){
  Object.assign(this,{icons,canvas,onConfirm,onDeath});
  this.root=$('armament');this.list=$('armament-list');this.clock=$('armament-time');
  this.confirm=$('armament-confirm');this.back=$('armament-back');this.cursor=$('armament-cursor');
  this.slots=Array.from({length:SLOT_COUNT},(_,i)=>{
   const c=makeCard($('armament-slots'));
   c.code.textContent=pad(i+1);c.button.dataset.position=i;return c;
  });
  this.cards=ARMAMENT.map(w=>{
   const c=makeCard(this.list);
   c.img.src=icons[w.id];c.title.textContent=w.title;c.code.textContent=w.code;
   c.button.dataset.weapon=w.id;
   if(w.id==='rocket'){
    this.charge=document.createElement('i');this.charge.className='kit-ammo';
    c.button.append(this.charge);
   }
   return c;
  });
  this.root.addEventListener('click',e=>this.activate(e.target.closest('button')));
  this.change=$('change-loadout');
  this.change.addEventListener('click',onDeath);

  // With pointer lock the desktop cannot hit DOM buttons. Keep the lock so
  // even a timeout can restore mouse look without a second user gesture.
  this.move=e=>this.point(e.movementX,e.movementY);
  this.wheel=e=>{
   if(!this.locked||!this.draft)return;
   e.preventDefault();this.list.scrollTop+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?this.list.clientHeight:1);
   this.point(0,0);
  };
  canvas.addEventListener('mousedown',e=>{
   if(e.button!==0||document.pointerLockElement!==canvas)return;
   if(this.locked){
    e.preventDefault();this.point(0,0);this.hover?.click();
   }
  });
  window.addEventListener('keydown',e=>{
   if(!this.draft){
    if(e.code==='Enter'&&!e.repeat&&this.deathButtonVisible&&!e.target.closest('input,select,textarea,button')){
     e.preventDefault();e.stopImmediatePropagation();onDeath();
    }
    return;
   }
   e.stopImmediatePropagation();
   if(e.key==='Escape'){
    e.preventDefault();if(!this.draft.timed)this.close(true);
   }else if(e.key==='Tab'){
    e.preventDefault();
    const focusable=[...this.root.querySelectorAll('button:not([disabled]):not([hidden])')];
    const i=focusable.indexOf(document.activeElement);
    focusable[(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length]?.focus();
   }else if(!this.root.contains(e.target)||e.repeat&&['Enter',' '].includes(e.key)){
    e.preventDefault();
   }
  },true);
  document.addEventListener('pointerlockchange',()=>{
   this.trackPointer();
  });
 }
 open(draft,mode){
  this.draft=draft;this.returnTo=document.activeElement;
  this.back.hidden=draft.timed;this.clock.hidden=!draft.timed;
  this.confirm.querySelector('span').textContent=draft.timed?'Confirmar y reaparecer':'Comenzar partida';
  const lab=mode==='lab';
  this.charge.textContent=lab?'∞':'Cajas';
  this.charge.title=lab?'Cohetes ilimitados':'Recoge cohetes en las cajas';
  this.lastTick=-1;this.refresh();this.updateTime(performance.now());
  this.root.hidden=false;this.list.scrollTop=0;
  this.root.focus({preventScroll:true});this.trackPointer();
  if(this.locked)this.point(0,0);
 }
 close(back=false){
  if(!this.draft)return;
  this.draft=null;this.trackPointer();this.root.hidden=true;
  if(back){this.returnTo?.focus?.({preventScroll:true});this.onBack?.();}
  this.returnTo=null;
 }
 get deathButtonVisible(){
  return !this.change.hidden&&!$('death-feedback').hidden&&!$('hud').hidden;
 }
 trackPointer(){
  const locked=document.pointerLockElement===this.canvas&&(!!this.draft||this.deathButtonVisible);
  if(locked===this.locked)return;
  this.locked=locked;this.cursor.hidden=!locked;
  if(locked){
   this.x=innerWidth/2;this.y=innerHeight*(this.draft?.timed ? .5:.43);
   document.addEventListener('mousemove',this.move);
   document.addEventListener('wheel',this.wheel,{passive:false});
   this.point(0,0);
  }else{
   document.removeEventListener('mousemove',this.move);document.removeEventListener('wheel',this.wheel);
   this.hover?.classList.remove('kit-hover');this.hover=null;
  }
 }
 point(dx,dy){
  this.x=Math.max(0,Math.min(innerWidth-1,this.x+dx));
  this.y=Math.max(0,Math.min(innerHeight-1,this.y+dy));
  this.cursor.style.transform='translate3d('+this.x+'px,'+this.y+'px,0)';
  const target=document.elementFromPoint(this.x,this.y)?.closest('button');
  const next=target&&(this.draft?this.root.contains(target):target===this.change)&&!target.disabled?target:null;
  if(next===this.hover)return;
  this.hover?.classList.remove('kit-hover');this.hover=next;next?.classList.add('kit-hover');
 }
 activate(button){
  const draft=this.draft;
  if(!draft||draft.requested||!button||button.disabled||draft.remaining(performance.now())<=0)return;
  if(button===this.back){if(!draft.timed)this.close(true);return;}
  if(button===this.confirm){this.onConfirm(draft);return;}
  if(button.id==='armament-restore')draft.restore();
  else if(button.id==='armament-clear')draft.clear();
  else if(!draft.toggle(button.dataset.weapon||draft.slots[+button.dataset.position]))return;
  this.refresh();
 }
 refresh(){
  const {slots,timed}=this.draft,first=slots.indexOf(null),count=slots.filter(Boolean).length;
  this.slots.forEach((c,i)=>{
   const w=armamentEntry(slots[i]);
   c.button.disabled=!w;c.button.classList.toggle('next',i===first);
   c.button.setAttribute('aria-label','Espacio '+(i+1)+(w?', retirar '+w.title:', vacío'));
   c.badge.textContent=w?'×':'+';c.img.hidden=!w;c.title.textContent=w?.code||'';
   if(w&&c.id!==w.id){c.id=w.id;c.img.src=this.icons[w.id];}
  });
  this.cards.forEach(c=>{
   const id=c.button.dataset.weapon,i=slots.indexOf(id),selected=i!==-1;
   c.button.disabled=!selected&&first<0;
   c.button.setAttribute('aria-pressed',String(selected));
   c.badge.textContent=selected?'✓ '+(i+1):'+';
  });
  $('armament-clear').disabled=!count;
  $('armament-count').textContent=count+' / '+SLOT_COUNT;
  $('armament-hint').textContent=first===-1?'Retira un arma para cambiarla.':
   timed?'Al reaparecer se completarán los espacios vacíos.':'La siguiente arma ocupará el espacio '+pad(first+1)+'.';
  this.confirm.disabled=!timed&&first!==-1;
 }
 updateTime(now){
  if(!this.draft?.timed)return;
  const tenths=Math.ceil(this.draft.remaining(now)/100);
  if(tenths===this.lastTick)return;
  this.lastTick=tenths;
  $('armament-seconds').textContent=(tenths/10).toFixed(1)+' s';
  this.clock.classList.toggle('urgent',tenths<=30);
  this.clock.querySelector('i').style.transform='scaleX('+(tenths*100/EDIT_MS)+')';
 }
}
