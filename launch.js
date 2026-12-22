import {MenuStudio} from './menu-studio.js';
import {InterfaceAudio} from './interface-audio.js';
import {loadPreferences} from './preferences.js';
import {indicate,hideLoader,loadError} from './map-loader.js';
const $=id=>document.getElementById(id),qa=new URLSearchParams(location.search).has('qa');
const saved=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
export const menuStudio=new MenuStudio(qa);
export const interfaceAudio=new InterfaceAudio({
 params:{sound:saved('kinetic-fps-settings-v1').sound!==false},preferences:loadPreferences(),
 getContext(){try{return this.ctx??=new (globalThis.AudioContext||globalThis.webkitAudioContext)()}catch{return null}}
});
interfaceAudio.bind(document);
const cssTasks=new Map();
export function styles(area){
 return Promise.all(Array.from(document.querySelectorAll('link[data-area="'+area+'"]'),l=>{
  if(!cssTasks.has(l))cssTasks.set(l,new Promise((resolve,reject)=>{
   l.onload=()=>resolve();l.onerror=()=>{cssTasks.delete(l);l.removeAttribute('href');reject(Error('Falta '+l.dataset.src))};
   l.href=l.dataset.src;
  }));
  return cssTasks.get(l);
 }));
}
let pending=false,booted=false;
function frame(now){
 if(booted)return;
 if(!document.hidden&&!pending)menuStudio.frame(now);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const actions=['start','home-options','configure-match','home-custom'];
async function open(e){
 if(pending)return;
 pending=true;
 const button=e.currentTarget;
 if(button.id==='start')indicate(saved('kinetic-match-v3').map,'Inicializando sistemas');
 else $('load-status').hidden=false;
 try{
  await styles('settings');
  await import('./game.js');
  for(const id of actions)$(id).removeEventListener('click',open);
  booted=true;$('load-status').hidden=true;
  if(!$('fatal').hidden){hideLoader();return}
  button.click();
 }catch(error){
  $('load-status').hidden=true;indicate(saved('kinetic-match-v3').map);loadError(error,()=>{});
 }finally{pending=false}
}
for(const id of actions)$(id).addEventListener('click',open);
$('start').disabled=false;$('load-status').hidden=true;
if(!qa&&'serviceWorker'in navigator&&location.protocol==='https:'){
 const sw=navigator.serviceWorker;
 if(!sw.controller)sw.addEventListener('controllerchange',()=>{
  // Cover first-visit requests that completed before the initial claim.
  sw.controller?.postMessage({seen:performance.getEntriesByType('resource').map(r=>r.name)});
 },{once:true});
 sw.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});
}
