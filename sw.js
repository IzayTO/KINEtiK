// Increment the version for the next deployment. Installation only requests
// the home screen. The previous worker stays in charge of its existing tabs.
const VERSION='v43-impact-refinement-v2',scope=new URL(self.registration.scope);
const PREFIX='nodo09-'+scope.href+'-',CACHE=PREFIX+VERSION;
const CORE=["interface.css","airfield.css","icon.svg", "index.html", "interface-audio.js", "kinetik.webmanifest", "launch.js", "led-opacity.js", "map-info.js", "map-loader.js", "menu-industrial.css", "menu-studio.js", "physics.js", "preferences.js", "standalone.html", "style.css", "three.module.min.js", "visor-designs.js", "visor-mesh.js", "visor-preview.js"];
const FILES=["impact-fx.js","thor-audio.js","thor-fx.js","thor-panel.js","thor09.js","drone-view.js", "drone.js", "accolades.js", "aim-support.js", "airfield.css", "arena-cards.js", "armament-ui.js", "armament.css", "armament.js", "arsenal-finish.js", "arsenal-layout.js", "atomic-cloud.js", "audio-bank.js", "audio.js", "blood.js", "bot-roster.js", "charm-collection.js", "charm-designs.js", "charm-editor.js", "charm-mesh.js", "charm-preview.js", "combat-feedback.js", "combat-ui.js", "combat.js", "combustion.js", "compact-arms.js", "complex-dressing.js", "complex-finish.js", "complex-light.js", "complex-visibility.js", "complex09.js", "config-io.js", "environment.js", "fallen-soldiers.js", "field-effects.js", "field-hud.js", "field-models.js", "field-view.js", "flight-fx.js", "galaxy-architecture.js", "galaxy-atlas.js", "galaxy-catalog.js", "galaxy-chaos.js", "galaxy-core.js", "galaxy-effects.js", "galaxy-events.js", "galaxy-finish.js", "galaxy-lighting.js", "galaxy-m31.webp", "galaxy-mesh.js", "galaxy-meteors.js", "galaxy-perseids.js", "galaxy-radiant.js", "galaxy-rayfield.js", "galaxy-rays.js", "galaxy-signals.js", "galaxy-sites.js", "galaxy-sky.js", "galaxy-skyfx.js", "galaxy-supplies.js", "galaxy-transit.js", "galaxy-ui.js", "galaxy-view.js", "galaxy.js", "game.js", "graphics-profile.js", "gravity-view.js", "gravity.js", "gun-game.css", "gun-game.js", "gun-hud.js", "headlamp.js", "hepta-fx.js", "hepta-panel.js", "hepta-route.js", "hepta-sound.js", "hepta09.js", "hud.js", "icon.svg", "index.html", "input.js", "interface-audio.js", "interface.css", "interface.js", "kinetik.webmanifest", "launch.js", "led-opacity.js", "level.js", "loadout.css", "loot-visuals.js", "map-info.js", "map-loader.js", "match-verdict.js", "match.js", "menu-industrial.css", "menu-studio.js", "movement-feedback.js", "muzzle-flare.js", "navigation.js", "nodo-fields.js", "nodo-finish.js", "nodo-geometry.js", "nodo-material.js", "nodo-yard.js", "nuclear-view.js", "nuclear.js", "objectives.js", "operation-ui.js", "operation.css", "ordnance.js", "physics.js", "pixel-conversor.html", "play-engine.js", "preferences.js", "prop-geometry.js", "rack-detail.js", "rc-view.js", "rc.js", "reactive-props.js", "reactive-view.js", "refinements.js", "render.js", "rocket-model.js", "settings-v2.js", "sniper-optic.js", "soldier.js", "special-combat.js", "special-models.js", "squad-presentation.js", "squad-scene.js", "squad.css", "standalone.html", "stars.js", "studio-rack.js", "style.css", "supplies.js", "support-ui.js", "support-view.js", "support.js", "surface-colors.js", "talon-model.js", "thermal-sight.js", "three.module.min.js", "throw-guide.js", "visor-board.js", "visor-designs.js", "visor-editor.js", "visor-mesh.js", "visor-preview.js", "visor.css", "weapon-feedback.js", "weapon-models.js", "weather-audio.js", "weather-view.js", "weather.js", "world-v2.js", "world-v3.js", "wrap-editor.js", "wrap-gif.js", "wrap-images.js", "wrap-lab.css", "wrap-library.js", "wrap-map.js", "wrap-motion.js", "wrap-paint.js", "wrap-preview.js", "wrap-render.js", "wrap-state.js"];
// Only unchanged files can cross a version boundary. Never serve an old script
// as a fallback for a changed one, even if the connection drops mid-update.
const reusable=new Set(["accolades.js", "aim-support.js", "airfield.css", "armament.css", "armament.js", "arsenal-finish.js", "arsenal-layout.js", "atomic-cloud.js", "audio-bank.js", "blood.js", "bot-roster.js", "charm-collection.js", "charm-designs.js", "charm-editor.js", "charm-mesh.js", "charm-preview.js", "combat-feedback.js", "combat.js", "combustion.js", "compact-arms.js", "complex-visibility.js", "complex09.js", "fallen-soldiers.js", "field-effects.js", "field-models.js", "field-view.js", "flight-fx.js", "galaxy-architecture.js", "galaxy-atlas.js", "galaxy-catalog.js", "galaxy-chaos.js", "galaxy-core.js", "galaxy-effects.js", "galaxy-events.js", "galaxy-finish.js", "galaxy-lighting.js", "galaxy-m31.webp", "galaxy-perseids.js", "galaxy-radiant.js", "galaxy-signals.js", "galaxy-sites.js", "galaxy-sky.js", "galaxy-skyfx.js", "galaxy-supplies.js", "galaxy-transit.js", "galaxy.js", "gravity-view.js", "gravity.js", "gun-game.css", "gun-game.js", "gun-hud.js", "headlamp.js", "interface.css", "loadout.css", "loot-visuals.js", "match-verdict.js", "movement-feedback.js", "muzzle-flare.js", "nodo-geometry.js", "nodo-yard.js", "nuclear-view.js", "operation.css", "ordnance.js", "pixel-conversor.html", "prop-geometry.js", "rack-detail.js", "rc-view.js", "reactive-view.js", "refinements.js", "rocket-model.js", "settings-v2.js", "sniper-optic.js", "soldier.js", "special-combat.js", "special-models.js", "squad-presentation.js", "squad.css", "stars.js", "supplies.js", "support-view.js", "talon-model.js", "thermal-sight.js", "throw-guide.js", "visor-board.js", "visor-editor.js", "visor.css", "weapon-feedback.js", "weapon-models.js", "weather-view.js", "weather.js", "world-v2.js", "wrap-gif.js", "wrap-lab.css", "wrap-map.js", "wrap-motion.js", "wrap-paint.js", "wrap-preview.js", "wrap-render.js", "wrap-state.js"]);
const updated=new Set(["audio.js", "combat-ui.js", "complex-finish.js", "galaxy-rays.js", "game.js", "interface.js", "map-loader.js", "match.js", "support-ui.js", "world-v3.js", "hepta-fx.js", "hepta-panel.js", "hepta-route.js", "hepta-sound.js", "hepta09.js"]);
const impactUpdates=new Set(["drone.js", "field-effects.js", "galaxy-view.js", "game.js", "impact-fx.js", "map-loader.js", "thor-audio.js", "thor-fx.js", "thor09.js", "world-v3.js"]);
const dominance=new Set(["accolades.js", "audio.js", "combat-ui.js", "drone-view.js", "drone.js", "galaxy-rays.js", "game.js", "hud.js", "input.js", "interface.js", "match.js", "nodo-finish.js", "nodo-material.js", "render.js", "support-ui.js", "thermal-sight.js", "thor-audio.js", "thor-fx.js", "thor-panel.js", "thor09.js", "world-v3.js"]);
const droneUpdates=new Set(['drone-view.js','drone.js','accolades.js','audio.js','combat-ui.js',
 'game.js','input.js','interface.js','hud.js','match.js','ordnance.js','rc-view.js','special-combat.js','world-v3.js']);
const motion=new Set(['hepta09.js','hepta-fx.js','hepta-route.js','hepta-panel.js',
 'wrap-gif.js','wrap-motion.js','wrap-render.js','wrap-preview.js','wrap-paint.js','wrap-editor.js']);
const paths=new Map(FILES.map(name=>[new URL(name,scope).pathname,name]));
const pathOf=url=>url.origin===scope.origin&&!url.searchParams.has('qa')&&
 (url.pathname===scope.pathname?'index.html':paths.get(url.pathname));
const urlOf=name=>new URL(name,scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(CORE.map(n=>new Request(urlOf(n),{cache:'reload'})));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(const key of await caches.keys()){
  if(!key.startsWith(PREFIX)||key===CACHE)continue;
  const orbital=key===PREFIX+'v41-orbital-dominance'||key===PREFIX+'v42-impact-refinement';
  const drone=orbital||key===PREFIX+'v40-drone-d09',refined=drone||key===PREFIX+'v39-motion-refinement',hepta=refined||key===PREFIX+'v38-hepta09',restored=hepta||key===PREFIX+'v37-interface-restoration';
  const hotfix=restored||key===PREFIX+'v36-streamline-hotfix',streamline=hotfix||key===PREFIX+'v35-streamline';
  if(streamline||key===PREFIX+'v34-refinement'){
   const old=await caches.open(key);
   for(const req of await old.keys()){
    const name=pathOf(new URL(req.url));
    if(!name||CORE.includes(name)||impactUpdates.has(name)||(!orbital&&dominance.has(name))||(!drone&&droneUpdates.has(name))||(!refined&&motion.has(name))||(!hepta&&updated.has(name)))continue;
    if(!restored&&['operation-ui.js','galaxy-view.js','galaxy-rayfield.js'].includes(name))continue;
    if(!hotfix&&name==='input.js')continue;
    if(!streamline&&!reusable.has(name))continue;
    try{const hit=await old.match(req);if(hit?.ok)await cache.put(urlOf(name),hit)}catch{}
   }
  }
  await caches.delete(key);
 }
 await self.clients.claim();
})()));
async function asset(name,firstVisit=false){
 const cache=await caches.open(CACHE),url=urlOf(name);
 const hit=await cache.match(url);if(hit)return hit;
 const response=await fetch(url,{cache:firstVisit?'force-cache':'no-cache'});
 if(response.ok&&!response.redirected&&(!name.endsWith('.js')||/javascript|ecmascript/i.test(response.headers.get('content-type')||''))){
  try{await cache.put(url,response.clone())}catch{}
 }
 return response;
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const name=pathOf(new URL(event.request.url));
 if(name)event.respondWith(asset(name));
});
self.addEventListener('message',e=>{
 if(!Array.isArray(e.data?.seen))return;
 e.waitUntil((async()=>{
  const names=new Set();
  for(const src of e.data.seen)try{const name=pathOf(new URL(src));if(name&&!CORE.includes(name))names.add(name)}catch{}
  for(const name of names)try{await asset(name,true)}catch{}
 })());
});
