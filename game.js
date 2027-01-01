import {setGraphics} from './graphics-profile.js';
import {configurationSnapshot,parseConfiguration,downloadConfiguration} from './config-io.js';
import {DEFAULTS,Player,CollisionWorld,FixedClock,clamp} from './physics.js';
import {Arsenal,WEAPONS} from './combat.js';
import {HUDEditor,Minimap,Reticle} from './hud.js';
import {loadPreferences,savePreferences,assistDelta} from './preferences.js';
import {setupV2Settings} from './settings-v2.js';
import {Input} from './input.js';
import {STAGES,goalFor,streakFor} from './gun-game.js';
import {LoadoutDraft,normalizeLoadout,usesPersonalLoadout} from './armament.js';
import {mapKey,MATCH_DEFAULTS,MATCH_MODES,climateMenu,quickConfig} from './map-info.js';
import {menuStudio,interfaceAudio,styles} from './launch.js';
import {prepareMap,indicate,hideLoader,loadError,continueOnClick} from './map-loader.js';
let MovementFeedback,updateWeather,nextOpticMark,SquadPresentation,MatchEnding,OperationUI,medalIcon,SupportUI,V3World,AimSupport,CombatUI,FieldHUD,rackIcons,gunHUD,ArmamentPanel,Match,GameInterface,Navigation,wraps;
let motion,armamentPanel,loading=false,renderer=null,rack=null;
let rackPromise;
async function studio(){
 if(rackPromise)return rackPromise;
 const token=import('./studio-rack.js').then(({buildRack,fillRack})=>{
  if(token!==rackPromise)return;
  const v=view||(rack??=buildRack(preferences));
  fillRack(menuStudio,v);return v;
 });
 rackPromise=token;
 try{return await token}finally{if(rackPromise===token)rackPromise=null}
}
function dropRack(){
 rackPromise=null;rack?.wraps?.dispose();rack=null;
}
async function equipment(){
 if(!view&&!rack)await studio();
 return view||rack;
}

const $=id=>document.getElementById(id),canvas=$('game');
const settingsKey='kinetic-fps-settings-v1';
const controls=[
 ['walkSpeed','Velocidad al caminar',1,7,0.1,'m/s'],['runSpeed','Carrera normal',4,10,0.1,'m/s'],
 ['sprintSpeed','Velocidad de sprint',8,16,0.1,'m/s'],['acceleration','Aceleración',15,85,1,'m/s²'],
 ['friction','Fricción / frenado',2,15,0.1,'s⁻¹'],['jumpSpeed','Impulso de salto',4,12,0.1,'m/s'],
 ['gravity','Gravedad',12,38,0.5,'m/s²'],['slideBoost','Impulso del deslizamiento',0,5,0.1,'m/s'],
 ['slideDuration','Duración máxima del slide',0.4,2.4,0.05,'s'],['slideDrag','Desaceleración del slide',1,10,0.1,'m/s²'],
 ['airControl','Control aéreo',0,0.8,0.01,'×'],['sensitivity','Sensibilidad',0.25,2.5,0.05,'×'],
 ['hFov','Campo de visión horizontal',75,120,1,'°'],['droneFov','Campo de visión horizontal · D-09',65,125,1,'°'],['adsFov','Campo de visión al apuntar · menos = más zoom',35,100,1,'°'],['cameraMotion','Movimiento de cámara',0,4,0.05,'×'],
 ['recoil','Retroceso visual',0,1.5,0.05,'×'],['resolution','Escala de resolución',0.55,1.25,0.05,'×']
];
const params={...DEFAULTS};
try{
  const saved=JSON.parse(localStorage.getItem(settingsKey)||'null');
  if(saved){for(const [key,,min,max]of controls)if(Number.isFinite(saved[key]))params[key]=clamp(saved[key],min,max);
    for(const key of ['autoSprint','autoResolution','contextualSlide','sound'])if(typeof saved[key]==='boolean')params[key]=saved[key];}
}catch{}
const saveSettings=()=>{try{localStorage.setItem(settingsKey,JSON.stringify(params));}catch{}};
let playing=false,started=false,view,input,player,level,clock,frame=0,lastTime=0;
let fps=60,frameCount=0,frameSum=0,hudTime=0,hitTimer=0,hits=0,shots=0,playTime=0,footDistance=0,autoTime=0;
const preferences=loadPreferences(),arsenal=new Arsenal();
let audio=interfaceAudio.engine;
audio.params=params;
// Explicit diagnostic mode does not pretend to render a game. Normal startup always requires WebGL.
const diagnostic=new URLSearchParams(location.search).has('qa');
let presentation,visorEditor,charmEditor,wrapEditor,editor,minimap,reticle,refreshV2,assistCache=null,assistTime=0,match,aimSupport,combatUI,fieldHUD,gameUI,supportUI,operationUI;
let matchConfig={...MATCH_DEFAULTS};try{const saved=JSON.parse(localStorage.getItem('kinetic-match-v3'));if(saved)Object.assign(matchConfig,saved);}catch{}
if(mapKey(matchConfig.map)!==matchConfig.map){matchConfig.map='nodo09';matchConfig.environment='day';saveMatchConfig()}
matchConfig.loadout=normalizeLoadout(matchConfig.loadout);
matchConfig.gunKills=goalFor(matchConfig.gunKills);
audio.preferences=preferences;arsenal.autoReload=preferences.autoReload;
const events=[],metrics={physicsMS:0,renderMS:0,hudMS:0,minimapMS:0,physicsSteps:0};

function toast(message){$('toast').textContent=message;$('toast').style.opacity='1';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.opacity='0',2200);}
function tab(name){
 const titles={match:'Selección de modos',personalization:'Personalización',map:'Mapa de la partida'};
 $('pause').dataset.page=titles[name]?name:'config';
 $('settings-heading').textContent=titles[name]||'Configuración';
 if(name==='personalization')studio().catch(()=>toast('No se pudo cargar la personalización.'));
 if(name==='match'){
  $('return-menu').textContent=started?'Abandonar partida':'Volver al menú';
  menuStudio?.syncMaps();
 }
 $('tab-'+name).scrollTop=0;
 for(const button of document.querySelectorAll('[data-tab]'))button.classList.toggle('active',button.dataset.tab===name);for(const id of ['settings','map','controls','reticle','match','audio','personalization'])$('tab-'+id).hidden=id!==name;if(name==='map')drawMap($('pause-map'),true);}
function pause(settings=false){
  if(loading||armamentPanel?.draft||presentation?.active||!$('match-result').hidden||visorEditor?.opened||charmEditor?.opened||wrapEditor?.opened||$('pixel-page').open||match?.nuclear.impacted)return;
  if(supportUI?.opened){supportUI.close();return;}
  if(editor?.editing){editor.close(false);return;}if(!started){openOptions();return;}playing=false;input.active=false;input.clear();clock.reset();audio.suspend?.();
  $('resume').hidden=false;$('pause').hidden=false;$('touch-controls').hidden=true;$('hud').hidden=true;
  if(document.pointerLockElement)document.exitPointerLock();tab(settings?'controls':'settings');
}
async function start(){
  if(loading||!view||editor?.editing||presentation?.active||armamentPanel?.draft)return;
  if((!started||match.ended)&&!match.running)return requestArmament();
  audio.unlock();audio.ambient();
  if(!input.touchMode&&!diagnostic){
    try{
      const lock=canvas.requestPointerLock();if(lock&&typeof lock.then==='function')await lock;
    }catch{
      if(!started){$('stream').hidden=false;continueOnClick(start);$('start-help').textContent='Haz clic de nuevo para capturar el cursor. Abre la página directamente, fuera de visores incrustados.';}
      else document.querySelector('.settings-note').textContent='Vuelve a pulsar CONTINUAR para capturar el cursor.';
      return;
    }
  }
  gameUI?.releaseCapture();$('deployment-curtain').hidden=false;clearTimeout(start.curtain);start.curtain=setTimeout(()=>$('deployment-curtain').hidden=true,700);
  playing=true;started=true;input.active=match.player.alive;input.clear();clock.reset();lastTime=performance.now();frameCount=0;frameSum=0;autoTime=0;
  $('welcome').hidden=true;$('pause').hidden=true;$('match-result').hidden=true;$('hud').hidden=false;$('touch-controls').hidden=!input.touchMode;
  // Fullscreen is optional. Safari can play directly in the normal viewport.
  if(!diagnostic&&input.touchMode){
    try{
      // Fullscreen the host so the landscape frame keeps its orientation and touch coordinates.
      const host=window.frameElement?.id==='game-frame'?parent.document:document;
      const installed=host.defaultView.navigator.standalone||host.defaultView.matchMedia('(display-mode: standalone)').matches;
      if(!installed&&!host.fullscreenElement)await host.documentElement.requestFullscreen?.();
    }catch{}
  }
}
function reset(){if(!match||match?.staging||match?.nuclear.restricted||match?.player.ride)return;
 const o=match?.player.orbit;
 if(o&&o.island!==level.islandAt(level.spawn.x,level.spawn.z).id){
  const r=level.islands[o.island-1],nodes=match.orbit.nodes[o.island-1];
  player.reset(nodes.reduce((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)<Math.hypot(b.x-r.x,b.z-r.z)?a:b));
 }else player.reset();
 match?.orbit?.arrive(match.player);input.clear();input.yaw=level.spawn.yaw;input.pitch=0;view.eye=1.67;view.landing=0;view.recoil=0;clock.reset();toast('Punto de inicio restablecido');}
function drawMap(container,withPlayer){
  $('reset-position').disabled=!level;
  if(!level){container.textContent='El plano táctico estará disponible al cargar la partida.';return;}
  if(level.orbital){container.innerHTML=level.services.orbitalPlan(level,withPlayer?player:level.spawn,withPlayer?input.yaw:level.spawn.yaw,withPlayer?match.orbit?.chaos:null);return;}let shapes='';
  for(const v of level.visuals){
    if(v.id==='roof'||v.id==='ground'||v.id==='route'||v.id.includes('lip')||v.id.includes('fascia')||v.id.includes('trim')||v.id.includes('rib'))continue;
    const fill=level.palette?.[v.mat]?'#'+level.palette[v.mat].toString(16):['teal','coral','yellow'].includes(v.mat)?({teal:'#8299b5',coral:'#b56f59',yellow:'#bdab76'}[v.mat]):v.mat==='asphalt'?'#2d3949':'#536377';
    if(v.type==='box')shapes+=`<rect x="${v.x-v.w/2}" y="${v.z-v.d/2}" width="${v.w}" height="${v.d}" fill="${fill}" stroke="#a8b8cc" stroke-opacity=".2" stroke-width=".12" transform="rotate(${v.angle*180/Math.PI} ${v.x} ${v.z})"/>`;
    else if(v.poly)shapes+=`<polygon points="${v.poly.map(p=>p.join(',')).join(' ')}" fill="${fill}" stroke="#becbdc" stroke-opacity=".35" stroke-width=".2"/>`;
  }
  const path=level.indoor?'':'M0 39 L-3 23 L-3 9 L-3 -8 L25 -8 L25 2 L14 2 L14 18 L14 30 L43 30 L43 -19 L11 -19 L11 -35 L-17 -35 L-17 -21 L-34 -21 L-34 -12 L-29 -10 L-16 -10 L-16 20 L-3 20 L0 39';
  const x=withPlayer?player.x:level.spawn.x,z=withPlayer?player.z:level.spawn.z,yaw=withPlayer?input.yaw:0;
  container.innerHTML=`<svg viewBox="${-(Math.max(level.width,level.depth)+10)/2} ${-(Math.max(level.width,level.depth)+10)/2} ${Math.max(level.width,level.depth)+10} ${Math.max(level.width,level.depth)+10}" role="img" aria-label="Plano de ${level.name}"><defs><pattern id="grid-${withPlayer?'p':'w'}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#a6b9d0" stroke-opacity=".12" stroke-width=".15"/></pattern></defs><rect x="-50" y="-50" width="100" height="100" fill="url(#grid-${withPlayer?'p':'w'})"/>${shapes}<path d="${path}" fill="none" stroke="#becddf" stroke-width=".65" stroke-dasharray="1.8 1.4" opacity=".8"/>${level.zones.map(v=>[v.x,v.z,v.name.slice(0,2)]).map(([a,b,t])=>`<circle cx="${a}" cy="${b}" r="3.2" fill="#24354c"/><text x="${a}" y="${b+1.1}" text-anchor="middle" font-family="Arial" font-size="3" fill="#dce4ef">${t}</text>`).join('')}<g transform="translate(${x} ${z}) rotate(${-yaw*180/Math.PI})"><circle r="3.4" fill="#b7c6da" fill-opacity=".15"/><path d="M0 -2.8L1.8 2L0 1L-1.8 2Z" fill="#e5ecf4"/></g></svg>`;
}
function setupSettings(){
  const sections={};for(const [id,title]of [['camera','01 / Cámara y respuesta'],['movement','02 / Movimiento'],['performance','03 / Gráficos y rendimiento']]){const section=document.createElement('section');section.className='settings-group';section.innerHTML='<h3 class="section-label">'+title+'</h3><div class="settings-grid"></div>';$('sliders').append(section);sections[id]=section.lastElementChild;}
  const profiles=document.createElement('div');
  profiles.className='reticle-options';
  profiles.innerHTML='<label for="graphics-profile">Perfil gráfico<select id="graphics-profile"><option value="performance">Mejor rendimiento</option><option value="medium">Medio</option><option value="high">Alto</option></select></label>';
  sections.performance.append(profiles);
  const selector=$('graphics-profile');
  selector.value=preferences.graphicsProfile;
  selector.onchange=()=>{
    preferences.graphicsProfile=selector.value;
    if(view)setGraphics(view,selector.value);
    savePreferences(preferences);
  };
  for(const [key,title,min,max,step,unit]of controls){
    const wrap=document.createElement('div');wrap.className='setting';
    wrap.innerHTML=`<label for="setting-${key}">${title}<output id="value-${key}" for="setting-${key}"></output></label><input id="setting-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${params[key]}">`;
    sections[['sensitivity','hFov','droneFov','adsFov','cameraMotion','recoil'].includes(key)?'camera':key==='resolution'?'performance':'movement'].append(wrap);
    const el=$('setting-'+key);el.addEventListener('input',()=>{params[key]=Number(el.value);refreshSettings();saveSettings();if(key==='resolution')resizeGame(true);});
  }
  for(const key of ['autoSprint','autoResolution','contextualSlide','sound'])$(key).addEventListener('change',()=>{params[key]=$(key).checked;if(key==='autoResolution'&&!params[key]){if(view)view.dynamicScale=1;resizeGame(true);}saveSettings();});
  $('defaults').addEventListener('click',()=>{Object.assign(params,DEFAULTS);if(view)view.dynamicScale=1;refreshSettings();resizeGame(true);saveSettings();});
  refreshSettings();
}
let pendingOrbitResize=false;
function resizeGame(force=false){
  // Changing the drawing buffer size would clear the frozen canvas in Safari.
  if(supportUI?.coversWorld){pendingOrbitResize=true;return;}
  pendingOrbitResize=false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(view&&w>0&&h>0)view.resize(w,h,force);
}
function refreshSettings(){
  for(const [key,,,max,step,unit]of controls){$('setting-'+key).value=params[key];$('value-'+key).textContent=(step>=1?params[key].toFixed(0):params[key].toFixed(step===0.01||step===0.05?2:1))+' '+unit;}
  $('value-adsFov').textContent=params.adsFov.toFixed(0)+'° · '+(Math.tan(params.hFov*Math.PI/360)/Math.tan(Math.min(params.hFov,params.adsFov)*Math.PI/360)).toFixed(2)+'×';
  for(const key of ['autoSprint','autoResolution','contextualSlide','sound'])$(key).checked=params[key];
}
let recoveringOrbit=false;
function tick(now){
  frame=requestAnimationFrame(tick);const rawDt=Math.max(0,(now-lastTime)/1000||0),dt=Math.min(rawDt,0.1);lastTime=now;
  if(recoveringOrbit||loading)return;
  if(!playing&&view?.wraps?.playback?.asset)view.wraps.playback.stop();
  if(presentation?.active){presentation.frame(now);return;}
  if(armamentPanel?.draft&&!armamentPanel.draft.timed)return;
  if(!playing&&!editor?.editing&&(!$('welcome').hidden||!$('pause').hidden)){
   if(!document.hidden&&!visorEditor?.opened&&!charmEditor?.opened&&!wrapEditor?.opened&&!$('pixel-page').open)menuStudio?.frame(now);
   return;
  }
  if(visorEditor?.opened||charmEditor?.opened||wrapEditor?.opened||$('pixel-page').open||!$('match-result').hidden)return;
  if(!view||!match?.running)return;
  let alpha=1;
  if(playing){
    const physicsStart=performance.now();let steps=0;
    playTime+=dt;input.speed=player.speed;input.airborne=!player.grounded;
    alpha=clock.advance(dt,h=>{
      if(match.ended)return;
      input.remoteMode=match.remote.engaged;input.throwableMode=!!match.player.held&&match.player.held!=='rocket';input.actionADS=(arsenal.selected!==0||match.player.held==='rocket')&&!input.throwableMode;
      const wasSlide=player.sliding,wasSpeed=player.speed,sample=supportUI.opened?{x:0,z:0,yaw:input.yaw,pitch:input.pitch,actions:[],fire:false,aim:false}:input.sample(true);match.nuclear.filterInput(sample);
      if(match.nuclear.impacted){match.player.yaw=input.yaw;match.player.pitch=input.pitch;match.step(h);steps++;return;}
      if(match.staging){if((match.level.indoor||match.weather?.storm)&&sample.actions?.includes('flashlight'))match.player.lampOn=!match.player.lampOn;match.player.yaw=input.yaw;match.player.pitch=input.pitch;player.previous={x:player.x,y:player.y,z:player.z};match.step(h);if(!match.staging){input.clear();footDistance=0;}steps++;return;}
      const aimOrigin={x:player.x,y:player.y+view.eye,z:player.z};
      [input.yaw,input.pitch]=aimSupport.track(h,aimOrigin,input.yaw,input.pitch,sample.aim&&!match.nuclear.restricted&&!match.remote.engaged&&!match.player.held&&!match.player.throwAction&&arsenal.selected!==0&&!arsenal.reload,input.touchMode||preferences.assistMouse);
      sample.yaw=input.yaw;sample.pitch=input.pitch;
      if(!match.remote.engaged){match.player.yaw=input.yaw;match.player.pitch=input.pitch;}
      if(match.player.alive&&!match.player.ride)player.step(h,match.remote.engaged?{yaw:match.player.yaw}:sample,!match.remote.engaged&&!match.nuclear.restricted&&match.orbit?.sky?.boosting(match.time+h));steps++;
      for(const action of (match.player.alive&&!match.remote.engaged?sample.actions:[])){
        if(match.gunGame&&(action.startsWith('slot')||action.startsWith('equip-')||
           action==='atomic'||action==='rc'||action==='drone'||action==='thor'||action==='airstrike'||
           (match.player.held&&(action==='reload'||action==='mode'))))continue;
        if(match.config.mode==='lab'&&(action==='dummy-prev'||action==='dummy-next')){
         match.dummyDesign=1+(match.dummyDesign-1+(action==='dummy-next'?1:19))%20;
         $('dummy-design').value=String(match.dummyDesign);
        }
        else if(action==='flashlight'&&(match.level.indoor||match.weather?.storm)&&match.player.alive)match.player.lampOn=!match.player.lampOn;
        else if(action==='thermal'&&arsenal.selected===1&&!match.player.held){view.thermal.enabled=(Number(view.thermal.enabled)+1)%3;const b=document.querySelector('.thermal-button');b.setAttribute('aria-pressed',String(!!view.thermal.enabled));b.querySelector('small').textContent=['TÉRMICA','ÁMBAR','TEMPERATURA'][view.thermal.enabled];}
        else if(action==='inspect'){view.weaponFX.inspect();}
        else if(action==='atomic'){if(!match.nuclear.activate())toast(match.rays?(match.rays.active?'Espera a que terminen los rayos':'Requiere 41 bajas y usar rayos, meteoritos y R-12'):'Requiere 41 bajas y usar RC, apoyo aéreo y R-12');sample.fire=sample.fireStart=false;}
        else if(action==='airstrike'){if(!supportUI.open())toast(match.hepta?(match.hepta.active?'HEPTA-09 en curso':match.player.heptaCharges?'Enlace HEPTA-09 no disponible':'Consigue 10 bajas para desbloquear HEPTA-09'):match.orbit?(match.support.shower?'Lluvia de meteoritos en curso':'Consigue 10 bajas para desbloquear meteoritos'):match.support.flight?'Apoyo aéreo ya en curso':'Consigue 20 bajas para desbloquear apoyo aéreo');sample.fire=sample.fireStart=sample.aim=false;sample.x=sample.z=0;sample.fireRelease=null;if(supportUI.opened)break;}
        else if(action==='thor'&&match.thor){
         if(!supportUI.open(false,true)){
          toast(match.thor.active?'THOR-09 en curso':match.player.thorCharges?'Enlace orbital no disponible':'Consigue 20 bajas para desbloquear THOR-09');
          continue;
         }
         sample.fire=sample.fireStart=sample.aim=false;sample.fireRelease=null;break;
        }
        else if(action==='drone'&&match.drone){
         const drone=match.drone;
         if(drone.deploy(input.yaw,input.pitch)){
          input.clear();input.remoteMode=true;input.throwableMode=false;input.pitch=sample.pitch=drone.pitch;
          sample.x=sample.z=sample.lift=0;sample.fire=sample.fireStart=sample.aim=sample.jump=sample.slide=false;
          sample.fireRelease=null;break;
         }
         toast(!match.player.droneCharges?'Consigue 20 bajas para desbloquear el D-09':
          drone.available?'Busca espacio libre para despegar':'Enlace del dron no disponible');
        }
        else if(action==='rc'&&match.rays){
         if(!supportUI.open(true))toast(match.rays.active?'Rayos cósmicos en curso':match.player.rayCharges?'Espera a que el enlace esté disponible':'Consigue 20 bajas para desbloquear Rayos Cósmicos');
         sample.fire=sample.fireStart=sample.aim=false;sample.x=sample.z=0;sample.fireRelease=null;if(supportUI.opened)break;
        }
        else if(action==='rc'){if(match.remote.deploy(input.yaw,input.pitch)){gameUI.prepareRemote();input.clear();input.remoteMode=true;input.pitch=match.remote.pitch;sample.pitch=input.pitch;sample.fire=sample.fireStart=false;sample.jump=false;}else toast(match.player.rcCharges?'Busca espacio en el suelo para desplegar el RC':'Consigue 10 bajas para desbloquear un RC');}
        else if(action==='scope-zoom'){if(arsenal.selected===4&&sample.aim&&!match.player.held&&!arsenal.reload)view.scopeMark=nextOpticMark(view.scopeMark??1.2);}
        else if(action.startsWith('slot')){
          if(match.selectPlayerSlot(Number(action.slice(4)))){
            input.throwableMode=false;input.throwArmed=false;input.releaseQueued=null;
            if(match.player.held==='rocket')input.aimToggle=input.aim=false;
            audio.sound('switch');hudTime=.12;
          }
        }
        else if(action.startsWith('equip-')){if(match.ordnance.select(match.player,action.slice(6))){input.aimToggle=false;input.aim=false;input.throwableMode=match.player.held!=='rocket';input.throwArmed=false;input.releaseQueued=null;audio.sound('switch');}}
        else if(action==='antidote'){if(!match.ordnance.antidote(match.player))toast('Sin intoxicación o sin antídotos');}
        else if(action==='reload'){if(match.player.throwAction||match.player.held==='rocket')continue;match.player.held=null;input.throwableMode=false;match.supplies.cancel(match.player);if(arsenal.requestReload())audio.sound(arsenal.weapon.loadSound||'reload');}
        else if(action==='bandage'||action==='mini'){if(!match.supplies.request(match.player,action))toast(match.player.consuming?'Ya estás usando un consumible':arsenal.reload?'Termina la recarga primero':'No necesitas ese consumible o no tienes unidades');}
        else if(action==='autofire'){preferences.autoFire=!preferences.autoFire;aimSupport.fireId=null;savePreferences(preferences);interfaceAudio.play('tap');toast('Autodisparo ADS '+(preferences.autoFire?'activado':'desactivado'));}
        else if(action==='mode'&&match.player.held!=='rocket'){arsenal.toggleMode();interfaceAudio.play('tap');}
        else if(action==='assist'){preferences.assist=!preferences.assist;savePreferences(preferences);refreshV2();interfaceAudio.play('tap');}
        else if(action==='ping')events.push({type:'ping'});
      }
      const controller=match.remote,remote=controller.engaged;if(remote){
       if(match.drone?.active&&sample.actions.includes('thermal'))controller.thermal=!controller.thermal;
       controller.control(sample);
      }
      if(match.player.alive&&!match.nuclear.restricted){
        const manual=!remote&&(sample.fire||sample.fireStart);if(manual)match.supplies.cancel(match.player);
        if(!remote)combatUI.step(h,sample);
        aimOrigin.x=player.x;aimOrigin.y=player.y+view.eye;aimOrigin.z=player.z;
        const ray={x:-Math.sin(input.yaw)*Math.cos(input.pitch),y:Math.sin(input.pitch),z:-Math.cos(input.yaw)*Math.cos(input.pitch)};
        // The optical reticle represents the camera ray, including its small pose offsets.
        const throughScope=view.scoped&&arsenal.selected===4&&sample.aim;
        const autoOrigin=throughScope?view.camera.position:aimOrigin;
        const autoRay=throughScope?view.camera.getWorldDirection(view.dir):ray;
        const automatic=!remote&&!match.player.held&&!match.player.throwAction&&!manual&&(arsenal.selected!==8||match.gravity.available(arsenal))&&!!aimSupport.autoTarget(autoOrigin,autoRay,sample.aim&&view.aim>.65);
        if(automatic){sample.fire=true;if(arsenal.triggerMode==='semi'&&arsenal.time+h>=arsenal.slots[arsenal.selected].ready)sample.fireStart=true;}
        const throwing=!!match.player.held||!!match.player.throwAction;
        if(!remote&&match.player.held==='rocket'&&sample.fireStart){
          if(!match.player.equipment.rocket)toast('Recoge cohetes en las cajas');
          else match.ordnance.trigger(match.player,input.yaw,input.pitch);
        }
        if(!remote&&throwing&&match.player.held!=='rocket'&&sample.fireRelease)match.ordnance.trigger(match.player,sample.fireRelease.yaw,sample.fireRelease.pitch);
        match.player.throwPrevious=sample.fire;input.throwableMode=!!match.player.held&&match.player.held!=='rocket';
        if(remote||supportUI.opened||throwing||match.player.consuming||match.player.opening){sample.fire=false;sample.fireStart=false;}
        arsenal.step(h,sample,{busy:remote||supportUI.opened||throwing||!!match.player.consuming||!!match.player.opening,speed:player.speed,grounded:player.grounded,aim:sample.aim&&arsenal.selected!==0},e=>{
          if((match.gunGame||automatic||e.weapon==='flamer'||e.weapon==='crossbow'||e.weapon==='singularity')&&e.type==='shot'){const result=view.fire(e,autoOrigin,autoRay);shots++;registerHits(result);}
          else if(match.gunGame&&e.type==='melee')registerHits(match.weaponEvent(match.player,e));
          else events.push(e);
        });
      }
      match.step(h);
      if(match.drone?.active){
       // The input accumulator follows the assisted pose. Fresh deltas still win.
       input.yaw=controller.yaw;input.pitch=controller.pitch;
      }
      if(remote&&!controller.engaged){input.clear();input.yaw=controller.savedYaw;input.pitch=controller.savedPitch;input.remoteMode=false;}
      if(match.player.alive&&!remote){if(player.jumpEvent){view.onJump();audio.sound('jump');}if(player.landEvent){view.onLand(player.landImpact);if(player.landImpact>4){audio.sound('land');match.hear(match.player,15,'land');}}
      if(!wasSlide&&player.sliding)audio.sound('slide');if(wasSpeed>6&&player.speed<wasSpeed-2&&player.grounded)audio.sound('brake');
      if(player.grounded&&!player.sliding&&player.speed>1.5){footDistance+=player.speed*h;if(footDistance>2.6){footDistance=0;audio.sound(player.speed>9?'sprint':'step');if(player.speed>9)match.hear(match.player,13,'sprint');}}}
    });
    if(armamentPanel.draft?.timed)updateArmament(performance.now());
    metrics.physicsMS=performance.now()-physicsStart;metrics.physicsSteps=steps;
    audio.setListener(match.remote.engaged?match.remote.body:player,input.yaw);audio.gravity(match.gravity);updateWeather(audio,match.weather);
    // GALAXY has no RC body or command. Do not read either before the first view update.
    if(match.drone?.active)audio.motor(true,match.drone.body.speed,match.drone.command.sprint,true);
    else if(!match.level.orbital)audio.motor(match.car.ready,match.car.body.speed,match.car.command.sprint);
    else if(audio.engine)audio.motor(false);
    audio.aircraft(match.support.flight);audio.magnetic(match.running&&match.player.ride);const sampled=match.staging?{yaw:input.yaw,pitch:input.pitch,x:0,z:0,aim:false,fire:false}:input.sample(false);match.nuclear.filterInput(sampled);
    motion.step(dt,player,params,match.player.alive&&!match.staging&&!match.remote.engaged&&!match.nuclear.restricted&&!match.ended);
    view.breathBob=motion.bob;audio.breathe(motion.breath,motion.phase);
    const fringe=$('speed-fringe'),opacity=(motion.lines*.40).toFixed(2);
    if(fringe.dataset.level!==opacity){fringe.dataset.level=opacity;fringe.style.opacity=opacity;fringe.style.setProperty("--flight-time",(.76-.35*motion.lines).toFixed(2)+"s");}
    fringe.classList.toggle('rushing',motion.lines>0);
    view.update(dt,player,sampled,alpha,arsenal);
    $('prop-haze').style.opacity=match.player.alive&&match.reactive.blocksSight(view.camera.position)?'.985':'0';
    const scoped=view.scoped&&!supportUI.opened&&!editor.editing;
    $('optic-mask').hidden=$('optic-step').hidden=!scoped;
    $('hud').classList.toggle('scoped',scoped);
    if(scoped)$('optic-step').textContent=(view.scopeMark??1.2)+'×';
    input.opticSensitivity=scoped?1/view.camera.zoom:1;
    for(const event of events){
      if(event.type==='ping'){if(view.placePing()){const enemy=match.lineTarget(match.player,view.camera.position,view.dir,150).actor,p=enemy&&match.enemy(match.player,enemy)?{x:enemy.body.x,y:enemy.body.y+enemy.body.height+.15,z:enemy.body.z}:view.pingPosition;match.support.playerPing(p,performance.now()/1000);view.pingMesh.visible=false;}else toast('No hay una superficie válida en esa dirección');continue;}
      if(event.type==='gravity-busy'){toast('SNG-09 · Campo ocupado');continue;}
      if(event.type==='empty'){toast('Sin munición · Recarga');continue;}
      if(event.type==='loaded'||event.type==='shell'||event.type==='reload'||event.type==='pump'){audio.sound(event.type==='reload'&&event.weapon===arsenal.weapon.id?arsenal.weapon.loadSound||event.type:event.type);continue;}
      if(event.type==='swing'){audio.sound('swing');continue;}
      const result=event.type==='shot'?view.fire(event):event.type==='melee'?view.melee():[];
      if(event.type==='shot'){shots++;}
      registerHits(result);
    }events.length=0;
    processMatchEvents();
    view.impactView?.update(dt);
    if(presentation.active)return;

    if(match.config.quality==='adaptive')match.qualityScale=fps<46?1.5:1;
    assistTime+=dt;if(assistTime>=.08){assistTime=0;assistCache=preferences.assist?view.assistTarget(input.yaw,input.pitch,preferences):null;}
    reticle.update(match.player.held?0:arsenal.spread({speed:player.speed,grounded:player.grounded,aim:sampled.aim}),view.camera.fov,innerHeight,match.player.held?null:arsenal.weapon.id);
    $('reticle').classList.toggle('aim',sampled.aim);input.lookDX=0;input.lookDY=0;
    hitTimer=Math.max(0,hitTimer-dt);$('hitmarker').style.opacity=hitTimer>0?'1':'0';
    $('chain-hint').style.opacity=playTime>18?'0':'1';
  }else if(!started&&!editor?.editing){
    view.update(dt,player,{yaw:0,pitch:0.01,x:0},1);
  }
  combatUI.frame(dt,editor.editing);fieldHUD.frame(dt,editor.editing);gameUI.frame(dt,editor.editing,playing);supportUI.frame(dt,editor.editing,playing);operationUI.frame(dt,editor.editing,playing);audio.atomic(playing?(match.rays?.alarm?match.rays:match.nuclear):null);audio.orbitalBass(playing?match.rays:null);
  if(match.ended||match.nuclear.restricted)audio.thorBus?.stop();
  if(match.hepta)match.level.services.heptaAudio(audio,playing?match.hepta:null);
  minimap.updateRadar(match,player,input.yaw,preferences.mapRotate,dt);
  if(!input.touchMode&&(!match.player.alive||armamentPanel.locked))armamentPanel.trackPointer();
  // Preserve the last browser-composited image in place. No readback, new
  // WebGL context or retained drawing buffer. The simulation, audio and UI
  // above still advance normally, including the entire closing animation.
  if(armamentPanel.draft?.timed||supportUI.coversWorld)return;
  if(pendingOrbitResize)resizeGame(true);
  if(!editor.editing&&playing){const renderStart=performance.now();view.wraps.animate(now);view.render();metrics.renderMS=diagnostic?0:performance.now()-renderStart;}
  frameCount++;frameSum+=rawDt;hudTime+=dt;if(playing)autoTime+=dt;
  if(frameSum>=0.5){fps=frameCount/frameSum;frameCount=0;frameSum=0;}
  if(hudTime>=0.12){
    const hudStart=performance.now();hudTime=0;
    const zone=level.orbital?level.islandAt(player.x,player.z):level.zones.find(z=>Math.abs(player.x-z.x)<z.w/2&&Math.abs(player.z-z.z)<z.d/2);$('zone').textContent=match.player.ride?'ENLACE MAGNÉTICO':zone?.name||'ENLACE EXTERIOR';
    minimap.update(now/1000,player,input.yaw,null,preferences.mapRotate);metrics.minimapMS=minimap.ms;document.querySelector('#minimap>span').textContent=level.orbital?(match.orbit?.chaos?'GALAXY  /  CAOS':'GALAXY  /  07'):preferences.mapRotate?'RUMBO / 09':'N ↑ / 09';
    $('ammo').textContent=arsenal.selected===0?'—':arsenal.ammo;$('weapon-name').textContent=arsenal.weapon.name;
    const triggerLabel=arsenal.weapon.label||arsenal.triggerMode?.toUpperCase();
    $('fire-mode').textContent=triggerLabel||(arsenal.selected===2?(arsenal.shotgunMode==='pump'?'CORREDERA':'TÁCTICO'):arsenal.selected===4?'CERROJO':'CUCHILLO');
    $('ammo-status').textContent=arsenal.reload?'RECARGANDO':arsenal.selected===0?'AGARRE INVERTIDO':'/ '+arsenal.weapon.capacity+(arsenal.selected===7?' · COMBUSTIBLE ':' · RESERVA ')+(arsenal.reserve===Infinity?'∞':arsenal.reserve);
    $('reload-progress').style.width=(arsenal.reloadProgress*100)+'%';
    document.querySelector('.assist-button').classList.toggle('selected',preferences.assist);
    document.querySelector('.mode-button').classList.toggle('selected',match.player.held!=='rocket'&&arsenal.triggerMode==='semi');
    document.querySelector('.mode-button small').textContent=match.gunGame&&match.player.held==='grenade'?'GRANADA':match.player.held==='rocket'?'R-12':arsenal.weapon.short||triggerLabel||(arsenal.selected===2?(arsenal.shotgunMode==='pump'?'BOMBA':'TÁCTICO'):arsenal.selected===4?'CERROJO':'FILO');
    updateMatchHUD();fieldHUD.refresh();
    document.body.classList.toggle('rifle-equipped',arsenal.selected===1&&!match.player.held&&match.player.alive);
    if((match.level.indoor||match.weather?.storm))document.querySelector('.lamp-button').setAttribute('aria-pressed',String(match.player.lampOn));
    metrics.hudMS=performance.now()-hudStart;
    $('render-stats').textContent=`120 Hz · ${view.stats.calls} llamadas · ${Math.round(view.stats.triangles/1000)}k triángulos · ${Math.round(view.scale*100)}% píxel CSS · CPU física ${metrics.physicsMS.toFixed(2)} ms · envío render ${metrics.renderMS.toFixed(2)} ms · HUD ${metrics.hudMS.toFixed(2)} ms${diagnostic?' · QA SIN 3D':''}`;
  }
  if(autoTime>3&&playing&&params.autoResolution&&!diagnostic){autoTime=0;
    const next=fps<49?Math.max(0.62,view.dynamicScale-0.08):fps>58?Math.min(1,view.dynamicScale+0.035):view.dynamicScale;
    if(next!==view.dynamicScale){view.dynamicScale=next;resizeGame(true);}
  }
}
function updateMapIdentity(){document.querySelector('.location b').textContent=level.name;document.querySelector('.map-description h3').textContent=level.name;document.querySelector('.map-description>p').textContent=level.orbital?'Siete estaciones en órbita. Acércate a un anclaje para cruzar. Cambia de isla antes de dos minutos. En CAOS, evita los cables rojos y busca refugio durante las Perseidas.':level.indoor?'Archivo, control y oficinas alrededor de la sala circular.':'Un complejo compacto con rutas que se cruzan a distintas alturas.';document.querySelector('.map-description ol').hidden=!!level.id;}
function setupConfigTransfer(){
 const snapshot=()=>configurationSnapshot(params,preferences,editor.exportLayouts(),matchConfig),status=$('configuration-status');
 $('export-configuration').onclick=async()=>{
  const button=$('export-configuration');button.disabled=true;status.textContent='Preparando ajustes y envoltorios…';
  try{
   const {wraps}=await import('./wrap-library.js');const data=snapshot();
   if(!await wraps.ready){
    if(!confirm('No hay acceso a los envoltorios. ¿Exportar solo los ajustes y el HUD?')){status.textContent='Exportación cancelada.';return;}
    downloadConfiguration(data);status.textContent='Solo se exportaron los ajustes y el HUD.';
   }else{
    const file=await wraps.portable(data);downloadConfiguration(file);
    status.textContent='Configuración exportada con HUD y '+wraps.state.designs.length+' diseños de WRAP LAB.';
   }
  }catch(error){status.textContent='No se pudo exportar. '+error.message;}
  finally{button.disabled=false;}
 };
 $('import-configuration').onclick=()=>$('configuration-file').click();
 $('configuration-file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;status.textContent='Cargando configuración…';try{
  const {wraps,readConfigFile}=await import('./wrap-library.js');const raw=await readConfigFile(file),data=parseConfiguration(raw,snapshot(),controls);
  if(Object.prototype.hasOwnProperty.call(raw,'wrapLab')){
   status.textContent='Verificando imágenes y asignaciones…';await wraps.restore(raw.wrapLab);
  }
  Object.assign(params,data.settings);Object.assign(preferences,data.preferences);editor.store.layouts=data.hud;editor.store.draft=null;editor.store.save();editor.apply();matchConfig=data.match;climateMenu($('match-environment'),matchConfig.map,matchConfig.environment);saveSettings();savePreferences(preferences);localStorage.setItem('kinetic-match-v3',JSON.stringify(matchConfig));for(const [key,val]of Object.entries(matchConfig)){const el=$('match-'+key);if(el){if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(val))){const option=document.createElement('option');option.value=String(val);option.textContent=String(val);el.append(option);}el.value=String(val);}}$('map-select').value=matchConfig.map;$('match-mode').onchange();$('match-bots').oninput();arsenal.autoReload=preferences.autoReload;if(view)setGraphics(view,preferences.graphicsProfile);$('graphics-profile').value=preferences.graphicsProfile;refreshSettings();refreshV2();resizeGame(true);status.textContent='Configuración personalizada aplicada. El mapa elegido se usa en la siguiente partida.';toast('Configuración personalizada aplicada');}catch(error){status.textContent='No se pudo importar: '+error.message;}finally{e.target.value='';}};
}
// All new-round paths go through this gate. Resume never replaces a live kit.

function releaseRound(){
 playing=false;started=false;input.active=false;input.clear();clock.reset();audio.suspend?.();
 if(document.pointerLockElement)document.exitPointerLock();
 if(match){
  presentation?.close();supportUI?.reset();match.running=false;
  match.leaveGunGame();match.thor?.reset();match.hepta?.reset();match.support.reset();match.drone?.reset();match.car.reset();match.orbit?.reset();
  gunHUD.reset();fieldHUD?.reset();combatUI?.reset();operationUI?.reset();gameUI?.reset();gameUI?.releaseCapture();motion?.reset();
  for(const c of [gameUI?.screen,gameUI?.remoteUnderlay])if(c)c.width=c.height=1;
 }
 minimap?.releaseLevel();
 for(const ui of [combatUI,fieldHUD,gameUI,supportUI,operationUI])if(ui)Object.assign(ui,{match:null,view:null});
 audio.thorBus?.dispose();
 view?.dispose();level?.services?.releaseSurface?.();
 if(level)level.diskImage=null;
 match=view=player=level=aimSupport=assistCache=null;
 pendingOrbitResize=false;events.length=0;
 $('mag-shield').hidden=$('orbit-hazard').hidden=$('atomic-alert').hidden=true;
 $('resume').hidden=true;$('pause-map').replaceChildren();$('prop-haze').style.opacity='0';
 document.body.classList.remove('lab-round','storm-round');
}
function bindWorld(){
 aimSupport=new AimSupport(match,preferences);
 if(gameUI){
  for(const ui of [combatUI,fieldHUD,gameUI,supportUI,operationUI])Object.assign(ui,{match,view});
  minimap.setLevel(level);
 }else{
  combatUI=new CombatUI(match,view,input,preferences,()=>playing&&!editor.editing&&!match.staging&&!match.nuclear.restricted&&match.player.alive&&!match.remote.engaged&&!supportUI?.opened,toast);
  fieldHUD=new FieldHUD(match,view,input);gameUI=new GameInterface(view,match,input);operationUI=new OperationUI(match,input);
  minimap=new Minimap($('minimap-canvas'),level);supportUI=new SupportUI(match,view,input,minimap,()=>playing,()=>{audio.unlock();Promise.resolve(audio.ctx?.resume()).then(()=>match&&processMatchEvents());});
  armamentPanel=new ArmamentPanel(rackIcons,canvas,confirmArmament,changeArmament);
 const squad=new SquadPresentation($('squad-presentation'),()=>{
  showResult();$('result-restart').focus({preventScroll:true});
 });
 presentation=new MatchEnding($('match-verdict'),gameUI,squad,kind=>interfaceAudio.play(kind));

  armamentPanel.onBack=()=>{
   if(match?.prepared){releaseRound();if($('welcome').hidden)openMatchMenu()}
  };
 }
 minimap.shape=preferences.mapShape;
 updateMapIdentity();
}
async function systems(){
 const [api]=await Promise.all([import('./play-engine.js'),styles('arena')]);
 ({MovementFeedback,updateWeather,nextOpticMark,SquadPresentation,MatchEnding,OperationUI,medalIcon,SupportUI,V3World,AimSupport,CombatUI,FieldHUD,rackIcons,gunHUD,ArmamentPanel,Match,GameInterface,Navigation,wraps}=api);
 if(!(audio instanceof api.AudioFX)){
  const context=audio.ctx;
  audio=new api.AudioFX(params);
  audio.ctx=context||null;audio.preferences=preferences;interfaceAudio.engine=audio;
 }
 motion??=new MovementFeedback();
 await wraps.ready;
}
async function requestArmament(config=matchConfig){
 if(playing||loading||armamentPanel?.draft||presentation?.active||editor.editing)return;
 loading=true;
 const mode=MATCH_MODES.includes(config.mode)?config.mode:MATCH_DEFAULTS.mode,id=mapKey(config.map);
 config={...config,map:id,mode};indicate(id);
 let nav,world,prepared;
 try{
  releaseRound();dropRack();
  await prepareMap(id,{
   systems,install:l=>{level=l},
   nav(){
    world=new CollisionWorld(level.solids,level.gridSize);world.level=level;
    player=new Player(world,params,level.spawn);
    nav=new Navigation(world,level.navSpacing,true);
    return nav.build(world,level.navSpacing);
   },
   round(){
    match=new Match(world,player,arsenal,params,level,nav);
    match.prepareRound(config);
    level.services.prepareThorAudio?.(audio,!level.orbital);
   },
   world(){
    view=new V3World(canvas,level,params,{render:!diagnostic,renderer});renderer=view.renderer;
    view.preferences=preferences;resizeGame(true);view.beginMatch(match);
   },
   *surface(){prepared=yield* level.services.prepareSurface(view,id==='nodo09'?view.environment.lamps:undefined)},
   bind(){view.attachMatch(match,prepared);prepared=null},
   ui:bindWorld,
   async compile(){
    if(!renderer)return;
    for(const [scene,camera] of [[view.scene,view.camera],[view.gunScene,view.gunCamera]]){
     if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
     else renderer.compile(scene,camera);
    }
   },
   render(){
    if(!renderer)return;
    view.camera.position.set(player.x,player.y+1.67,player.z);view.camera.rotation.set(0,match.player.yaw,0);
    view.render();
    if(renderer.getContext().isContextLost())throw Error('Contexto gráfico interrumpido');
   }
  });
  loading=false;
  if(usesPersonalLoadout(mode)){
   const draft=new LoadoutDraft(config.loadout);draft.config=config;
   armamentPanel.open(draft,mode);hideLoader();
  }else{
   const deploy=()=>{beginSimulation(config);start()};
   if(!input.touchMode&&!diagnostic)continueOnClick(deploy);
   else{hideLoader();deploy()}
  }
 }catch(error){
  loading=false;
  try{prepared?.dispose?.();releaseRound()}catch(cleanup){console.error(cleanup)}
  loadError(error,home);
 }
}
function changeArmament(){
 if(!playing||armamentPanel.draft||editor.editing||!match.canEditLoadout)return;
 input.active=false;input.clear();
 const draft=match.beginLoadout(performance.now());
 armamentPanel.open(draft,match.config.mode);
}
function confirmArmament(draft){
 if(draft!==armamentPanel.draft)return;
 if(draft.timed){
  // A click only requests the commit. The frame resolves it once, after
  // scoring and all other events which can finish the round.
  if(draft===match.pendingLoadout)draft.requested=true;
  return;
 }
 const loadout=draft.result();if(!loadout)return;
 armamentPanel.close();
 beginSimulation({...draft.config,loadout});
 start();
}
function updateArmament(now){
 const draft=armamentPanel.draft;
 if(match.pendingLoadout!==draft||!match.running||match.ended){
  armamentPanel.close();return;
 }
 armamentPanel.updateTime(now);
 const loadout=match.resolveLoadout(draft,now);
 if(!loadout)return;
 armamentPanel.close();
 if(!input.touchMode&&!diagnostic&&!document.pointerLockElement)toast('Haz clic para recuperar el control del mouse');
 input.yaw=match.player.yaw;input.pitch=0;
 matchConfig.loadout=loadout;saveMatchConfig();
}
function saveMatchConfig(){
 try{localStorage.setItem('kinetic-match-v3',JSON.stringify(matchConfig));}catch{}
}
function beginSimulation(config=matchConfig){
 audio.stopOrbit();audio.magnetic(null);
 $('assist-toast').replaceChildren();$('prop-haze').style.opacity='0';presentation?.close();supportUI?.reset();matchConfig={...matchConfig,...config};saveMatchConfig();match.activateRound(matchConfig.loadout);gunHUD.start(match);document.body.classList.toggle('lab-round',match.config.mode==='lab');$('dummy-design').value='1';document.body.classList.toggle('storm-round',match.level.indoor||match.config.environment==='storm');aimSupport.reset();combatUI.reset();fieldHUD.reset();gameUI.reset();operationUI.reset();player.previous={x:player.x,y:player.y,z:player.z};input.yaw=match.player.yaw;input.pitch=0;input.clear();clock.reset();events.length=0;arsenal.autoReload=preferences.autoReload;view.eye=1.67;view.landing=0;playTime=0;hits=shots=0;$('hits').textContent='00';$('match-result').hidden=true;$('death-feedback').hidden=true;updateMatchHUD();
}
function registerHits(result){if(result.length){hits+=result.length;hitTimer=.12;audio.sound('hit');$('hits').textContent=String(hits).padStart(2,'0');}}
function processMatchEvents(){
 for(const e of match.events){
  if(e.type==='gun-stage'){
   if(e.actor===0&&match.gunGame){
    if(e.kind!=='risk'){
     input.throwArmed=false;input.releaseQueued=null;input.aimToggle=input.aim=false;
     input.throwableMode=match.player.held==='grenade';aimSupport.reset();
    }
    gunHUD.notify(match,e);audio.sound('gun-'+e.kind);hudTime=.12;
   }
   continue;
  }
  if(e.type==='kill-assist'){
   if(e.actor===0){const host=$('assist-toast'),line=document.createElement('div');
    line.className='assist-rise';const points=document.createElement('b');points.textContent='+'+e.points;
    const label=document.createElement('span');label.textContent='ASISTENCIA';
    const name=document.createElement('small');name.textContent=e.victim;line.append(points,label,name);
    host.append(line);while(host.children.length>3)host.firstChild.remove();
    line.addEventListener('animationend',()=>line.remove(),{once:true});
   }continue;
  }
  if(e.type.startsWith('caos-')){audio.sound(e.type,e.position);continue;}
  if(e.type==='thor-sound'){
   if(e.phase==='hit')view.impactView?.ignite(e.shot,'thor');
   match.level.services.thorSound(audio,e);continue;
  }
  if(e.type==='thor-earned')audio.sound('airstrike-earned');
  if(e.type==='drone-start'){audio.sound('rc-start');continue;}
  if(e.type==='drone-shot'){audio.sound('rocket-shot');continue;}
  if(e.type==='drone-end'){audio.motor(false);audio.sound('rc-lost');if(match.player.alive)toast(e.reason);continue;}
  if(e.type==='drone-earned')audio.sound('airstrike-earned');
  if(e.type==='ray-earned'||e.type==='hepta-earned')audio.sound('airstrike-earned');
  if(e.type==='meteor-impact'){audio.sound('airstrike-impact',e.position);continue;}
  if(e.type==='radiation-alert'){audio.sound('ping-danger');continue;}
  if(e.type==='mag-on'||e.type==='mag-off'){audio.sound(e.type==='mag-on'?'shield-hit':'rc-start',e.actor?e.position:null);continue;}
  if(e.type==='gravity-hit'){registerHits([e]);continue;}
  if(e.type==='lab-message'){toast(e.text);continue;}
  if(e.type==='actor-fall'){view.fallen.add(e);continue;}
  if(e.type==='prop-flame'||e.type==='prop-discharge'){audio.sound(e.type==='prop-flame'?'explosion':'shield-hit',e.position);continue;}
  if(e.type==='shot'||e.type==='rocket-shot')view.weaponFX.shot(e);
  match.awards.objective(e);operationUI.onEvent(e);combatUI.onEvent(e);fieldHUD.onEvent(e);gameUI.onEvent(e);
  if(e.type==='atomic-blackout'){supportUI.close(false);input.active=playing;input.clear();}
  if(e.type==='atomic-pulse')audio.atomicStage=e.index;
  const local=e.actor===0,pos=['ping','ping-danger'].includes(e.type)?null:local&&!['explosion','rocket-explosion','airstrike-impact','glass','gas','fire-loop'].includes(e.type)?null:e.position;
  if(e.type==='rocket-shot'&&local){view.recoil=Math.min(2,view.recoil+1.4*params.recoil);shots++;}
  if(e.type==='trace'){view.showTrace(e);if(Math.hypot(e.to.x-player.x,e.to.y-player.y,e.to.z-player.z)<12)audio.sound('hit',e.to);continue;}
  if(e.type==='shot'){
   if(e.weapon==='flamer'&&!e.audible)continue;
   view.flight.eject(view,e);audio.sound(e.weapon,pos,false,e.remaining<5&&!['crossbow','revolver','singularity'].includes(e.weapon)?(5-e.remaining)/5:0);continue;
  }
  if(e.type==='reload'&&e.weapon){audio.sound(WEAPONS.find(w=>w.id===e.weapon)?.loadSound||'reload',pos);continue;}
  if(e.type==='spawn'&&local){gunHUD.respawn();motion.reset();input.clear();hudTime=.12;input.yaw=match.player.yaw;input.pitch=0;input.active=playing;view.eye=1.67;view.landing=0;}
  if(e.type==='elimination'&&local){input.clear();if(match.remote.engaged){input.yaw=match.remote.savedYaw;input.pitch=match.remote.savedPitch;}input.active=false;player.jumpEvent=player.landEvent=false;if(e.weapon==='singularity')continue;}
  if(e.type==='finished'){showSquad();break;}

  if(view.impactView&&(e.type==='airstrike-impact'||e.droneMissile)){
   const hit=view.impactView.ignite(e.position,e.droneMissile?'d09':'airstrike');
   match.level.services.missileSound(audio,hit);
   continue;
  }
  if(['damage','melee','supply-full','consume'].includes(e.type))continue;audio.sound(e.type,pos);
 }match.events.length=0;
}
function updateMatchHUD(){
 if(!match)return;level.services.magnetHUD?.(match);
 if(match.gunGame)gunHUD.render(match);
 const a=match.player;$('health-value').textContent=Math.ceil(a.health);$('shield-value').textContent=Math.ceil(a.shield);$('health-fill').style.width=a.health+'%';$('shield-fill').style.width=a.shield+'%';$('score-blue').textContent=match.config.mode==='ffa'?a.kills:match.score?.blue||0;$('score-red').textContent=match.config.mode==='ffa'?a.deaths:match.score?.red||0;
 $('score-label-blue').textContent=match.config.mode==='ffa'?'BAJAS':'AZUL';$('score-label-red').textContent=match.config.mode==='ffa'?'CAÍDAS':'ROJO';
 const left=Math.max(0,match.config.minutes*60-match.time),time=match.config.minutes===0?'SIN LÍMITE':Math.floor(left/60)+':'+String(Math.floor(left%60)).padStart(2,'0');$('match-status').textContent=(match.config.mode==='lab'?'LABORATORIO':match.config.mode==='training'?'ENTRENAMIENTO':match.config.mode==='gun'?'JUEGO DE ARMAS · '+time:match.config.mode==='ffa'?'LIBRE · '+time:(match.config.mode==='confirmed'?'BAJA CONFIRMADA · ':match.config.mode==='ctf'?'BANDERAS · ':match.config.mode==='domination'?'DOMINACIÓN · ':'EQUIPOS · ')+time)+(a.alive&&match.time<a.spawnUntil?' · PROTEGIDO':'');
 $('auto-reload').textContent=arsenal.weapon.single?'RECARGA FIJA':'AUTO RECARGA: '+(preferences.autoReload?'ON':'OFF');$('auto-reload').setAttribute('aria-pressed',String(!!arsenal.weapon.single||preferences.autoReload));
}
function openMatchMenu(){if(match?.ended)releaseRound();supportUI?.close(false);playing=false;input.active=false;input.clear();clock.reset();if(document.pointerLockElement)document.exitPointerLock();$('welcome').hidden=true;$('hud').hidden=true;$('touch-controls').hidden=true;$('pause').hidden=false;$('match-result').hidden=true;$('resume').hidden=!started||match.ended;tab('match');}
function openOptions(){supportUI?.close(false);playing=false;input.active=false;input.clear();clock.reset();audio.suspend?.();if(document.pointerLockElement)document.exitPointerLock();$('welcome').hidden=true;$('hud').hidden=true;$('touch-controls').hidden=true;$('pause').hidden=false;$('resume').hidden=!started||match.ended;tab('controls');}
function home(){
 releaseRound();dropRack();
 $('pause').hidden=true;$('welcome').hidden=false;$('hud').hidden=true;$('touch-controls').hidden=true;$('match-result').hidden=true;
}
function showSquad(){
 view.environment.galaxy?.reset();
 gunHUD.reset();armamentPanel.close();
 $('prop-haze').style.opacity='0';
 playing=false;input.active=false;input.clear();clock.reset();audio.suspend?.();
 supportUI.reset();gameUI.reset();combatUI.reset();operationUI.reset();
 $('pause').hidden=true;$('hud').hidden=true;$('touch-controls').hidden=true;
 $('death-feedback').hidden=true;$('deployment-curtain').hidden=true;
 presentation.open(view,match.result);
 if(document.pointerLockElement)document.exitPointerLock();
}
function showResult(){const r=match.result;$('result-title').textContent=r.mode==='gun'&&r.winnerId===null?'EMPATE':(r.reason==='atomic'?'FIN ATÓMICO · ':'GANADOR · ')+r.winner;const medals=$('result-medals');medals.replaceChildren();for(const medal of r.medals||[]){const card=document.createElement('article');card.innerHTML=medalIcon(medal.icon);const title=document.createElement('b'),detail=document.createElement('small');title.textContent=medal.title;detail.textContent=medal.detail;card.append(title,detail);medals.append(card);}const table=document.createElement('table'),head=document.createElement('tr');for(const name of (r.mode==='gun'?['PARTICIPANTE','ETAPA','ARMA','PROGRESO','BAJAS','CAÍDAS']:['ctf','confirmed'].includes(r.mode)?['PARTICIPANTE','BAJAS','ASIST.','CAÍDAS',r.mode==='confirmed'?'CONFIRMADAS':'CAPTURAS']:['PARTICIPANTE','BAJAS','ASIST.','CAÍDAS'])){const th=document.createElement('th');th.textContent=name;head.append(th);}table.append(head);for(const a of r.ranked){const row=document.createElement('tr');for(const value of (r.mode==='gun'?[a.name,a.stage+'/'+STAGES.length,STAGES[a.stage-1].title,a.stageKills+'/'+r.gunKills,a.kills,a.deaths]:['ctf','confirmed'].includes(r.mode)?[a.name,a.kills,a.assists??0,a.deaths,a.captures]:[a.name,a.kills,a.assists??0,a.deaths])){const td=document.createElement('td');td.textContent=value;if(value===a.name)td.className='name-'+a.team;row.append(td);}table.append(row);}$('result-scores').replaceChildren(table);if(['ctf','domination','confirmed'].includes(r.mode)){const score=document.createElement('p');score.textContent=`AZUL ${r.score.blue} · ROJO ${r.score.red} / ${r.mode==='ctf'?'CAPTURAS':'PUNTOS'}`;$('result-scores').prepend(score);}$('match-result').hidden=false;}
function setupMatchUI(){
 $('match-result').addEventListener('keydown',e=>e.stopPropagation());
 const designs=$('dummy-design');
 for(let i=1;i<=20;i++)designs.add(new Option('Bot '+i,i));
 designs.onchange=()=>{if(match)match.dummyDesign=Number(designs.value);designs.blur();};
 climateMenu($('match-environment'),matchConfig.map,matchConfig.environment);
 const fields=['map','mode','bots','difficulty','team','minutes','limit','quality','crateSeconds','environment','captureLimit','dominationLimit','gunKills'];for(const key of fields){const el=$('match-'+key);el.value=String(matchConfig[key]);if(!el.value)el.value=String(MATCH_DEFAULTS[key]);}
 const refresh=()=>{climateMenu($('match-environment'),$('match-map').value);
  const mode=$('match-mode').value;$('elimination-limit-field').firstChild.textContent=mode==='confirmed'?'Límite de confirmaciones':'Límite de eliminaciones';$('capture-limit-field').hidden=mode!=='ctf';$('domination-limit-field').hidden=mode!=='domination';$('elimination-limit-field').hidden=['ctf','domination','lab','gun'].includes(mode);
  $('gun-goal-field').hidden=mode!=='gun';
  const goal=goalFor(+$('match-gunKills').value);
  $('gun-total').textContent=(goal*STAGES.length)+' bajas sin retrocesos · Retrocedes tras '+streakFor(goal)+' muertes seguidas sin baja';
  $('match-team').disabled=mode==='ffa'||mode==='lab'||mode==='gun';$('match-difficulty').disabled=mode==='lab';$('match-bots').disabled=mode==='lab';const n=mode==='lab'?0:+$('match-bots').value;$('bot-count-label').textContent=n;$('bot-warning').textContent=mode==='lab'?'Empiezas solo. Lanza la granada gris para crear un dummy.':n>=12?n+' bots · Mayor carga de CPU. Reduce la cantidad o usa IA adaptativa si baja la fluidez.':n+' bots · Perfiles y percepción activos.';};$('match-bots').oninput=refresh;$('match-mode').onchange=()=>{refresh();for(const b of document.querySelectorAll('[data-pick-mode]'))b.classList.toggle('selected',b.dataset.pickMode===$('match-mode').value);};refresh();
 $('match-gunKills').onchange=()=>{matchConfig.gunKills=goalFor(+$('match-gunKills').value);refresh();saveMatchConfig();};
 for(const b of document.querySelectorAll('[data-pick-mode]'))b.onclick=()=>{$('match-mode').value=b.dataset.pickMode;$('match-mode').onchange();$('match-config').hidden=false;};
 $('open-wrap').onclick=async()=>{
  const button=$('open-wrap');button.disabled=true;
  try{
   const v=await equipment();if(!v)return;
   if(!v.wraps)v.wraps=new (await import('./wrap-render.js')).WrapRender(v);
   if(!wrapEditor){const {WrapEditor}=await import('./wrap-editor.js');wrapEditor=new WrapEditor(()=>view||rack);}
   await wrapEditor.open();
  }catch(error){toast('No se pudo abrir WRAP LAB.');console.error(error);}
  finally{button.disabled=false;}
 };
 $('open-visor').onclick=async()=>{
  const button=$('open-visor');button.disabled=true;
  try{if(!visorEditor){const {VisorEditor}=await import('./visor-editor.js');visorEditor=new VisorEditor();}visorEditor.open(0);}
  catch(error){toast('No se pudo abrir el editor de visor.');console.error(error);}
  finally{button.disabled=false;}
 };
 const converter=$('pixel-page');
 $('open-converter').onclick=()=>{
  const frame=converter.querySelector('iframe');
  if(!frame.hasAttribute('src'))frame.src='./pixel-conversor.html?destino=llavero';
  converter.showModal();
 };
 $('close-converter').onclick=()=>converter.close();
 $('charm-rack').onclick=async e=>{
  const button=e.target.closest('[data-charm]');if(!button)return;button.disabled=true;
  try{await equipment();if(!charmEditor){const {CharmEditor}=await import('./charm-editor.js');charmEditor=new CharmEditor(()=>view||rack);}charmEditor.open(0,button.dataset.charm);}
  catch(error){toast('No se pudo abrir el editor de llaveros.');console.error(error);}
  finally{button.disabled=false;}
 };
 $('home-options').onclick=openOptions;$('options-home').onclick=()=>{if(!started||match.ended){home();return;}
  $('pause').hidden=true;$('welcome').hidden=false;};
 $('home-custom').onclick=()=>{openOptions();tab('personalization');};
 $('match-environment').onchange=()=>{matchConfig.environment=$('match-environment').value;saveMatchConfig();};
 const read=()=>{for(const key of fields){const val=$('match-'+key).value;matchConfig[key]=typeof MATCH_DEFAULTS[key]==='number'?+val:val;}try{localStorage.setItem('kinetic-match-v3',JSON.stringify(matchConfig));}catch{}return matchConfig;};
 $('map-select').value=matchConfig.map;const mapChoice=e=>{matchConfig.map=e.target.value;$('match-map').value=$('map-select').value=matchConfig.map;refresh();matchConfig.environment=$('match-environment').value;if(!$('tab-match').hidden)menuStudio?.syncMaps();try{localStorage.setItem('kinetic-match-v3',JSON.stringify(matchConfig));}catch{}};$('map-select').onchange=$('match-map').onchange=mapChoice;$('map-play').onclick=()=>requestArmament(read());
 $('configure-match').onclick=()=>{$('match-config').hidden=true;openMatchMenu();};$('begin-match').onclick=()=>requestArmament(read());$('restart-match').onclick=()=>requestArmament(read());$('result-restart').onclick=()=>requestArmament();$('result-menu').onclick=openMatchMenu;
 $('return-menu').onclick=home;
 $('auto-reload').onclick=e=>{if(editor.editing||arsenal.weapon.single)return;e.stopPropagation();preferences.autoReload=!preferences.autoReload;arsenal.autoReload=preferences.autoReload;savePreferences(preferences);updateMatchHUD();};
}
try{

  clock=new FixedClock();input=new Input(canvas,params,pause,reset);
  input.onLook=(dx,dy)=>aimSupport?.manual(dx,dy);
  input.preferences=preferences;input.onAssist=(yaw,pitch,dyaw,dpitch)=>!view||match.nuclear.restricted||view.scoped?[dyaw,dpitch]:assistDelta(yaw,pitch,dyaw,dpitch,view.confirmAssist(assistCache),preferences);
  const sampleHUD=[];
  function showSampleHUD(){
   for(const id of ['slot-rocket','slot-airstrike','slot-rc','slot-drone','slot-thor']){
    const el=$(id),shell=el.closest('.hud-shell');
    for(const node of [el,shell])if(node?.hidden){sampleHUD.push(node);node.hidden=false}
   }
  }
  editor=new HUDEditor({touch:input.touchMode,onClose:({save,persisted})=>{for(const item of sampleHUD.splice(0))item.hidden=true;gameUI?.releaseCapture();input.clear();clock.reset();$('pause').hidden=false;$('touch-controls').hidden=true;$('hud').hidden=true;tab('controls');if(save)toast(persisted?'Distribución guardada':'Aplicada en esta sesión; almacenamiento no disponible');}});
  reticle=new Reticle($('reticle'),preferences);refreshV2=setupV2Settings(preferences,()=>{
    const selector=$('graphics-profile');
    if(selector)selector.value=preferences.graphicsProfile;
    if(view)setGraphics(view,preferences.graphicsProfile);
    if(minimap){minimap.shape=preferences.mapShape;minimap.last=-Infinity}reticle.update(0,view?.camera.fov||70,innerHeight);});
  $('customize-hud').onclick=async()=>{
   try{
    await styles('arena');
    if(!view){
     await studio();
     const {rackIcons}=await import('./field-hud.js');
     if(loading||$('pause').hidden||$('tab-controls').hidden||editor.editing)return;
     for(const [key,src] of Object.entries(rackIcons)){
      const img=$('slot-'+key)?.querySelector('img');if(img)img.src=src;
     }
     showSampleHUD();
    }else gameUI?.capture();
    playing=false;input.active=false;input.clear();clock.reset();
    $('pause').hidden=true;$('hud').hidden=false;$('touch-controls').hidden=false;editor.begin();
   }catch(error){console.error(error);toast('No se pudo abrir el editor de HUD')}
  };
  // If Esc released pointer lock during the countdown, the next mouse
  // gesture restores it. Never fire a shot with the recapture click.
  if(!input.touchMode&&!diagnostic)canvas.addEventListener('mousedown',e=>{
    if(!playing||!input.active||!match.player.alive||document.pointerLockElement)return;
    e.preventDefault();e.stopImmediatePropagation();
    try{canvas.requestPointerLock()?.catch?.(()=>pause());}catch{pause();}
  },true);
  $('reset-targets').onclick=()=>requestArmament();
  setupMatchUI();
  if(diagnostic){const flag=document.createElement('div');flag.className='qa-flag';flag.textContent='QA · SIN RENDERIZADO 3D';document.body.append(flag);}

  setupSettings();setupConfigTransfer();

  resizeGame(true);
  window.addEventListener('resize',()=>{resizeGame();input.clear();clock.reset();});
  window.visualViewport?.addEventListener('resize',()=>resizeGame());
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>resizeGame()).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();
   if(level?.orbital){
    // Freeze the existing match, not a new one. A lost link never spends a charge.
    recoveringOrbit=true;supportUI?.close(false);input.clear();clock.reset();
    if(playing)pause();
    $('fatal').querySelector('h2').textContent='Recuperando gráficos…';
    $('fatal-text').textContent='La partida sigue en memoria. Espera a que vuelva la imagen. Recargar manualmente termina la partida.';
   }else{
    pause();$('fatal-text').textContent='El navegador liberó el contexto gráfico. Recarga para volver al punto inicial.';
   }
   $('fatal').hidden=false;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
   if(!recoveringOrbit){location.reload();return;}
   // Three has rebuilt its internals. Upload existing CPU-side texture data
   // on demand, including any layers that were waiting for a partial upload.
   view?.wraps?.layers.uniform.value?.clearLayerUpdates();
   recoveringOrbit=false;resizeGame(true);lastTime=performance.now();clock.reset();
   $('fatal').hidden=true;$('fatal').querySelector('h2').textContent='No se pudo iniciar WebGL.';
   if(playing)input.active=match.player.alive;
   toast('Gráficos recuperados · Partida conservada');
  });
  document.addEventListener('pointerlockerror',()=>{if(started)pause();else $('start-help').textContent='Vuelve a pulsar INICIAR para permitir la captura del mouse.';});
  $('start').disabled=false;$('load-status').hidden=true;
  $('start').addEventListener('click',()=>{matchConfig=quickConfig(matchConfig);for(const key in matchConfig){const el=$('match-'+key);if(el)el.value=String(matchConfig[key]);}$('match-mode').onchange();$('match-bots').oninput();$('match-config').hidden=false;requestArmament();});$('resume').addEventListener('click',start);
  $('settings-button').addEventListener('click',()=>pause(true));$('map-button').addEventListener('click',()=>{pause();tab('map');});
  $('reset-position').addEventListener('click',()=>{reset();drawMap($('pause-map'),true);});
  for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>tab(b.dataset.tab));
  lastTime=performance.now();requestAnimationFrame(tick);
  // Read-only diagnostics are useful for reproducible desktop QA and user reports.
  window.kinetic={snapshot:()=>!match?{playing:false,loading}:({playing,position:{x:player.x,y:player.y,z:player.z},velocity:{x:player.vx,y:player.vy,z:player.vz},speed:player.speed,state:player.state,grounded:player.grounded,height:player.height,version:'3-atomic-medals',match:match.snapshot(),health:match.player.health,shield:match.player.shield,reserve:arsenal.reserve,autoReload:arsenal.autoReload,diagnostic,editing:editor.editing,yaw:input.yaw,pitch:input.pitch,weapon:arsenal.weapon.id,ammo:arsenal.ammo,reloading:!!arsenal.reload,mode:arsenal.mode,preferences:{...preferences},metrics:{...metrics},horizontalFov:params.hFov,verticalFov:view.camera.fov,aspect:view.camera.aspect,fps,drawCalls:view.stats.calls,triangles:view.stats.triangles,shots,hits,params:{...params}})};
  if(diagnostic){
    const advance=(count=1)=>{cancelAnimationFrame(frame);for(let i=0;i<count;i++){const now=performance.now();lastTime=now-1000/60;tick(now);cancelAnimationFrame(frame);}frame=requestAnimationFrame(tick);};
    const qa={advance,get player(){return player},input,get view(){return view},arsenal,editor,preferences,get minimap(){return minimap},reticle,pause,start,tab,get match(){return match},beginSimulation,get combatUI(){return combatUI},get aimSupport(){return aimSupport}};window.kineticQA=qa;
    // Diagnostic state remains available; the old three-slot UI suite is not part of this patch.

  }
}catch(error){
  console.error(error);$('load-status').hidden=true;$('fatal-text').textContent=error.message+' — Abre el proyecto mediante GitHub Pages (HTTPS), con todos sus archivos en la misma carpeta.';$('fatal').hidden=false;
}
