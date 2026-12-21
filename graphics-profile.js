// The display scale, adaptive scaler, AI quality and texture assets are
// independent. Counts refer only to secondary cosmetic emitters.
const modes=Object.freeze({
 performance:Object.freeze({stains:.40,particles:.50,detail:18}),
 medium:Object.freeze({stains:.70,particles:.75,detail:32}),
 high:Object.freeze({stains:1,particles:1,detail:0})
});
export function graphicsProfile(key){
 return Object.hasOwn(modes,key)?modes[key]:modes.high;
}
export function setGraphics(view,key){
 const profile=graphicsProfile(key);
 view.graphics=profile;
 view.wraps?.setProfile(profile.particles);
 view.environment.galaxy?.setProfile(profile);
 view.environment.cabin?.setProfile(profile);
 view.environment.interior?.setProfile(profile);
 view.environment.yard?.setProfile(profile);
 view.environment.terminal?.setProfile(profile);
}

// Stable per-emitter subsampling. Every four secondary particles keep two,
// three or four entries, independent of the frame rate and particle age.
const order=[0,3,1,2,3,0,2,1];
export function keepParticle(index,ratio){
 return ratio===1||order[index&7]<ratio*4;
}
export function detailScale(view,position){
 const end=view.graphics?.detail;
 if(!end)return 1;
 const d=view.camera.position.distanceToSquared(position);
 if(d>=end*end)return 0;
 const t=Math.max(0,(d/(end*end)-.5)*2);
 return 1-t*t*(3-2*t);
}
