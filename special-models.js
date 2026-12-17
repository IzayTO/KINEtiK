import * as T from './three.module.min.js';
import {Part,ink,gun,ti,lip,black,amber,ice,clay,brass,bone} from './arsenal-finish.js';
import {clamp} from './physics.js';
const tau=Math.PI*2,pi=Math.PI,sides=[-1,1];
const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const phase=(q,start,end)=>ease((q-start)/(end-start));
function group(parent,x,y,z){
 const child=new T.Group();child.position.set(x*.001,y*.001,z*.001);parent.add(child);return child;
}
function frame(kind,height,z0,z1,muzzleZ,y){
 const root=new T.Group(),rear=group(root,0,height,z0),front=group(root,0,height,z1),muzzle=group(root,0,y,muzzleZ);
 return {kind,root,rear,front,muzzle,flash:null,moving:[]};
}
function trigger(p,x,y,z){
 p.rod(ink,[x,y,z],[x,y-49,z-12],5).rod(ink,[x,y-49,z-12],[x,y-51,z+82],5);
 p.rod(ti,[x,y,z+41],[x,y-23,z+45],6).rod(ti,[x,y-23,z+45],[x,y-33,z+33],5);
}
function irons(p,y,z0,z1,glow){
 p.rail(black,0,y-28,z0,65,18,36);
 for(const s of sides){
  p.box(gun,s*23,y-12,z0,14,22,24).box(glow,s*23,y-7,z0+12.6,6,5,2);
 }
 p.box(ink,0,y-16,z1,11,26,19).box(glow,0,y-4,z1+10,6,7,3);
}
// R-01: cutaway cradle, single live chamber, satin top strap and warm grip scales.
function revolver(mat){
 const m=frame('revolver',112,40,-346,-381,46),p=new Part();
 p.rail(gun,0,-32,-50,77,42,226).rail(gun,0,67,-46,68,36,245);
 p.rail(ink,0,5,15,83,116,91).rail(ti,0,22,-140,82,117,46);
 p.rail(0x576770,0,31,-264,72,90,213,4).tube(ink,0,47,-268,30,219);
 p.tube(ti,0,46,-369,32,22).tube(black,0,46,-381,21,2).ring(lip,0,46,-382,20,2);
 p.rail(gun,0,81,-260,30,13,202,1);
 p.tube(ti,0,-3,-245,11,178).tube(black,0,-3,-323,13,25);
 p.rail(black,0,-112,57,79,174,101,1,[-.24,0,0]);
 p.rail(brass,0,-191,76,82,14,101,4,[-.24,0,0]);
 for(const s of sides){
  p.rail(0x884b33,40*s,-114,57,11,141,82,3,[-.24,0,0]);
  p.bolt(s*46,-134,61,6);p.bolt(s*42,14,26,6);p.bolt(s*42,-24,-103,4);
  p.box(ink,s*37,42,-251,4,33,181);
  for(let i=0;i<5;i++)p.box(ti,s*39.5,44,-330+i*18,3,27,7,4,[-.32,0,0]);
  p.box(brass,s*39,15,-247,4,5,188);
  p.tag(4,s*39.5,43,-211,85,s);
  p.tube(gun,s*40,27,4,12,11,'x',1);
 }
 trigger(p,0,-44,-94);irons(p,112,40,-346,amber);p.attach(m.root,mat);
 const hub=m.hub=group(m.root,0,11,-75),c=new Part();
 c.tube(0x697981,0,0,0,58,90,'z',4,24).tube(ink,0,0,45,54,4,'z',0,20);
 for(const s of sides)c.ring(brass,0,0,s*39,57,2.6);
 for(let i=0;i<6;i++){
  const t=i*tau/6,x=Math.sin(t),y=Math.cos(t);
  c.rail(ink,x*56,y*56,0,23,6,59,0,[0,0,-t]);
  c.tube(black,x*34,y*34,47,13,2,'z',0,10);
 }
 c.tube(brass,0,0,48,10,6).tube(black,0,0,51,4,2);c.attach(hub,mat);
 m.round=group(hub,0,34,37);
 const round=new Part();round.tube(brass,0,0,-18,11,56).tube(lip,0,0,11,13,5).tube(brass,0,0,14,6,2);round.attach(m.round,mat);
 m.hammer=group(m.root,0,50,55);
 const hammer=new Part();hammer.rail(ti,0,12,5,20,35,27).box(ink,0,28,14,27,12,35,1);hammer.attach(m.hammer,mat);
 m.moving=[hub,m.round,m.hammer];return m;
}
function crossbow(mat){
 const m=frame('crossbow',128,8,-522,-644,47),p=new Part();
 p.rail(gun,0,-4,-105,132,99,414,2).rail(black,0,-5,-435,93,71,421,2);
 p.rail(ink,0,-8,178,77,65,219).rail(0x415953,0,8,189,91,59,170,1);
 p.rail(ink,0,-22,276,108,137,32,1).rail(black,0,-116,39,68,140,88,1,[-.22,0,0]);
 p.rail(0x416963,0,-56,-397,124,52,188,1).rail(ink,0,62,-4,59,85,51);
 p.rail(ti,0,72,-520,40,54,22);trigger(p,0,-42,-94);
 for(const s of sides){
  p.rail(ti,s*27,39,-347,19,15,558).box(ice,s*27,47,-329,3,2,475);
  p.rail(gun,s*64,4,-212,14,44,189).tag(5,s*72,4,-208,114,s,ice);
  p.box(0x448c82,s*51,-16,-406,14,28,212,2);p.bolt(67*s,27,-101,6);
  p.rail(ti,s*55,10,-365,22,51,29,4);p.bolt(s*66,29,-365,5);
  // Two separated limbs meet the cams at the ends of the riser.
  p.rod(ti,[s*32,0,-574],[s*161,11,-533],24,4);
  p.rod(ink,[s*47,0,-462],[s*155,9,-531],16);
  for(const y of [-7,29]){
   p.rail(0x314549,233*s,y,-457,34,14,252,2,[0,s*.83,0]);
   p.rail(ice,230*s,y+8,-457,6,2,205,0,[0,s*.83,0]);
  }
  p.tube(ink,s*323,12,-374,52,25,'y',1,20);
  p.tube(ti,s*323,30,-374,39,9,'y',4,20).tube(black,s*323,35,-374,29,4,'y',0,18);
  p.tube(ice,s*323,39,-374,11,7,'y',0,8).ring(0x488479,s*323,43,-374,47,4,'y');
  p.rod(black,[323*s,-3,-370],[-110*s,0,-494],3);
  p.rod(ti,[s*36,0,-614],[s*51,-20,-720],6);
 }
 p.rod(ink,[-51,-20,-720],[51,-20,-720],9,1);
 irons(p,128,8,-522,ice);p.attach(m.root,mat);
 m.string=[];
 for(const s of sides){
  const line=group(m.root,s*162,50,-220);
  const thread=new Part();thread.box(0xcfa168,0,0,0,1000,4.2,4.2,1);thread.attach(line,mat);
  m.string.push(line);
 }
 m.draw=group(m.root,0,43,-93);
 const latch=new Part();latch.rail(ti,0,0,0,85,11,24).box(ice,0,6,0,31,3,10);latch.attach(m.draw,mat);
 m.arrow=group(m.root,0,56,-98);
 const bolt=new Part();
 bolt.tube(0x43565e,0,0,-255,6,510,'z',2).tube(amber,0,0,-514,1,55,'z',4,8,11);
 bolt.tube(amber,0,0,-28,7,51);
 for(const s of sides)bolt.box(ice,7*s,5,-45,3,17,63,0,[0,0,-.6*s]);
 bolt.attach(m.arrow,mat);
 m.moving=[m.arrow,m.draw,...m.string];bowTension(m,1);return m;
}
function bowTension(m,pull){
 const z=-.344+.251*pull;
 m.draw.position.z=z;
 for(let i=0;i<2;i++){
  const t=m.string[i],sign=i?1:-1;
  t.position.z=(z-.356)*.5;t.rotation.y=sign*Math.atan2(z+.356,.324);
  t.scale.x=Math.hypot(.324,z+.356);
 }
}
function flamer(mat){
 const m=frame('flamer',148,6,-659,-798,28),p=new Part(),red=0xad4f30;
 p.rail(0x4e5755,0,-2,-89,157,143,386,0);
 p.rail(ink,0,-115,43,74,139,95,1,[-.15,0,0]);
 p.tube(gun,0,28,-487,52,488).tube(black,0,28,-713,58,116);
 p.tube(ti,0,28,-779,60,28).ring(brass,0,28,-796,46,6);
 p.rail(black,0,85,6,58,77,36).rail(black,0,92,-659,37,57,20);
 p.rail(0x594738,0,-61,-425,129,85,198,1);
 p.rail(ink,0,-59,-219,179,68,126);
 p.tube(ti,0,-85,-215,82,44,'y').tube(ink,0,-105,-215,84,12,'y',1);
 for(const s of sides){
  p.tube(red,0,28,s<0?-328:-606,67,44);
  p.rod(brass,[s*57,47,-315],[s*57,47,-671],9);
  p.rail(0x715c49,s*78,20,-118,12,65,266);
  p.tag(6,s*85,29,-127,124,s);p.bolt(s*85,18,-25,5);p.bolt(s*85,18,-227,5);
  p.box(amber,s*85,-4,-131,3,12,183,6);
 }
 for(let i=0;i<6;i++)p.tube(i===5?brass:gun,0,28,-377-i*37,60,11);
 p.hose(black,[[65,-36,-207],[107,-66,-233],[121,-84,-412],[88,-25,-608],[53,-4,-702]],11);
 p.hose(brass,[[-56,57,-266],[-77,49,-358],[-78,42,-519],[-48,29,-626]],6,4);
 // A rimmed pressure dial faces the shooter, with calibrated ticks.
 p.tube(ink,-63,66,55,44,38).tube(bone,-63,66,75,37,4).ring(ti,-63,66,77,40,4);
 for(let i=-5;i<=5;i++){
  const a=.393*i;
  p.box(i>3?clay:ink,-63+Math.sin(a)*29,66+Math.cos(a)*29,78,3,8,2,0,[0,0,-a]);
 }
 m.needle=group(m.root,-63,66,80);
 const gauge=new Part();
 gauge.rod(clay,[0,-6,0],[0,24,0],1.8).tube(gun,0,0,1,5,3);
 gauge.attach(m.needle,mat);m.needle.rotation.z=-1.48;
 p.rail(ti,0,-34,-719,31,29,139).tube(amber,0,-33,-788,9,10);
 irons(p,148,6,-659,amber);p.attach(m.root,mat);
 m.tank=group(m.root,0,-102,-216);
 const t=new Part();t.tube(red,0,-124,0,76,198,'y',0,20);
 t.tube(ti,0,-17,0,74,24,'y',4,16,45);
 t.tube(ink,0,-222,0,76,14,'y',1,16);
 for(const y of [-52,-174])t.tube(gun,0,y,0,79,16,'y',4,16);
 t.tube(amber,0,-147,0,77,23,'y',6,20);
 for(const s of sides)t.tag(14,s*77,-103,0,98,s);
 t.attach(m.tank,mat);
 m.moving=[m.tank,m.needle];return m;
}
export function buildSpecial(mat){return [revolver(mat),crossbow(mat),flamer(mat),singularity(mat)];}


// All curves run from the current Arsenal clocks. Interrupting a reload
// or respawning returns every movable part to its rest transform in one update.
export function specialPose(v,m,a){
 const q=a?.reload?a.reloadProgress:0,s=Math.sin(pi*q),hand=v.arms[1],rig=v.rig;
 const elapsed=a?.lastUsed===m.kind?a.time-a.lastShot:10;
 const kick=clamp(1-elapsed/.16,0,1)**2,hip=1-v.aim;
 if(m.kind==='revolver'){
  const open=phase(q,.10,.3)-phase(q,.76,.94),feed=phase(q,.53,.74);
  rig.position.y+=.056*hip+.068*s;rig.position.z-=.047*hip+.092*s;
  rig.rotation.x+=kick*.235+s*.17;rig.rotation.z+=open*.49;
  rig.rotation.y+=open*.39;
  m.hammer.rotation.x=.75*kick-.47*s;
  m.hub.position.x=-.099*open;
  m.hub.rotation.z=phase(q,.36,.53)*tau;
  const eject=phase(q,.22,.36);
  m.round.visible=!!a?.ammo||q>0&&(q<.36||q>.53);
  m.round.position.z=.037+(q<.45?eject*.14:(1-feed)*.132);
  m.round.position.y=.034-(q<.45?eject**3*.1:(1-feed)*.105);
  hand.position.set(.046-open*.093,open*(.09-.13*(1-feed)),.37-.105*open);
 }else if(m.kind==='crossbow'){
  const pull=phase(q,.15,.59),place=phase(q,.62,.87),sweep=phase(q,.48,.7)-phase(q,.84,1);
  const armed=a?.ammo>0;
  bowTension(m,armed?1:pull);
  m.arrow.visible=armed||q>=.61;
  const inAir=m.arrow.visible&&!armed?1-place:0;
  m.arrow.position.set(-.153*inAir,.056+.104*inAir,-.098-.083*inAir);
  m.arrow.rotation.set(.14*inAir,.12*inAir,0);
  rig.position.z-=.077*s;rig.position.y+=.029*s;
  rig.rotation.x+=kick*.072-.115*s;rig.rotation.z-=.32*s;rig.rotation.y+=.18*s;
  const lift=phase(q,.03,.16)-phase(q,.84,.99);
  hand.position.set(.036*lift-.056*sweep,lift*.126+sweep*.04,(.049+.23*pull)*lift-.206*sweep);
 }else if(m.kind==='singularity'){
  const t=a?.time??0,unlock=phase(q,.04,.19)-phase(q,.78,.97);
  const lift=phase(q,.16,.39)-phase(q,.54,.76),charge=a?.ammo?1:phase(q,.67,.98);
  const returnStroke=clamp(1-elapsed/.43,0,1);
  // Carry the forward mass lower at speed. Align the cage as the sights settle.
  const carry=hip*(1-s)*v.params.cameraMotion;
  const run=v.poseSprint*carry,slide=v.poseSlide*carry;
  rig.position.x-=.031*run;rig.position.y-=.018*run;
  rig.rotation.y+=.081*run;rig.rotation.z+=.075*run-.094*slide;
  rig.position.z+=.058*kick-.107*s-.026*hip;
  rig.position.y+=.076*s+.009*hip;rig.rotation.x+=.132*kick-.066*s;
  rig.rotation.y+=.37*s;rig.rotation.z-=.63*unlock+.036*returnStroke;
  m.cell.position.set(-.128*lift,-.105-.25*lift,-.214+lift*(q<.47?.066:-.03));
  m.cell.rotation.set(0,pi*(phase(q,.17,.39)+phase(q,.54,.76)),.42*lift);
  m.cell.visible=q<.39||q>.54;
  hand.position.set(-.038*unlock-.128*lift,-.105*unlock-.25*lift,.178*unlock);
  m.rotor.rotation.z=.075*Math.sin(t*1.45)*hip+.39*v.aim-.12*run+tau*(phase(q,.06,.8)+phase(q,.71,1));
  m.rotor.position.z=-.435-.013*v.aim+.046*returnStroke-.018*unlock;
  m.plasma.scale.setScalar(.36+charge*.64+.036*Math.sin(4*t)+.22*kick);
  m.plasma.rotation.y=t*1.7;
  m.light.color.setScalar(.32+.68*charge+.32*kick);
 }else{
  const out=phase(q,.14,.42),put=phase(q,.51,.83),free=out-put;
  rig.rotation.z-=s*.93;rig.rotation.x+=s*.21;rig.rotation.y+=s*.32;
  rig.position.y+=s*.105;rig.position.z-=s*.17;
  const live=clamp(1-elapsed/.15,0,1);
  rig.rotation.z+=live*.012*Math.sin(68*a.time);
  m.tank.position.set(-free*.087,-.102-free*.34,-.216+(q<.48?.032:-.046)*free);
  m.tank.rotation.z=(q<.48?-.24:.18)*free;m.tank.rotation.y=(out+put)*pi;
  m.tank.visible=q<.41||q>.52;
  const load=a.ammo/a.weapon.capacity;
  const pressure=load*(1-out)+put*Math.min(1,load+a.reserve/a.weapon.capacity);
  m.needle.rotation.z=1.48-2.96*pressure+live*.048*Math.sin(54*a.time);
  const hold=phase(q,0,.145)-phase(q,.83,1);
  hand.position.set(-.021*hold-free*.087,-.109*hold-free*.34,.165*hold);
 }
}

// SNG-09. Open induction cradle, counterweight, insulated rails and
// a removable capacitor. Keep the optical channel above the moving cage.
function singularity(mat){
 const m=frame('singularity',146,9,-657,-747,24);
 const violet=0x9466ff,white=0xe8daff,ceramic=0xd4d8da,oxide=0x493c69;
 const p=new Part(),cage=new Part(),cell=new Part(),flux=new Part(),light=new Part();
 m.light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 p.rail(ink,0,10,-92,116,115,348,1).rail(gun,0,67,-104,91,43,298);
 p.rail(black,0,-95,24,65,161,74,1,[.19,0,0]);
 p.rail(oxide,0,-167,8,72,23,88,2).rail(black,0,-52,-352,76,40,466);
 p.rail(ti,0,-64,-452,57,25,293,4).rail(ink,0,-40,-213,117,45,136);
 trigger(p,0,-44,-99);
 p.rail(ti,0,100,9,49,25,45,4);
 irons(p,146,9,-657,white);
 for(const s of sides){
  p.rail(ceramic,s*56,23,-113,21,82,212,2);
  p.rail(ink,s*67,26,-112,3,35,131);
  p.tag(21,69*s,26,-102,78,s);p.tag(17,69*s,26,-161,34,s);
  p.bolt(s*67,50,-27,5);p.bolt(s*67,0,-202,5);
  for(let j=0;j<5;j++)p.box(black,48*s,72,-77-j*21,7,17,8,0,[.24,0,0]);
  p.hose(black,[[58*s,10,-220],[83*s,-19,-265],[84*s,-41,-346],[69*s,-42,-549],[47*s,-22,-616]],10);
  p.hose(oxide,[[58*s,30,-216],[79*s,6,-265],[87*s,-25,-344],[74*s,-27,-548],[43*s,-10,-624]],6,4);
  p.rail(ti,81*s,-29,-385,22,46,34,4);p.bolt(93*s,-26,-386,5);
  p.rail(ceramic,69*s,30,-625,30,102,112,2);
  for(let j=0;j<3;j++)p.box(ink,84*s,19,-604-j*20,4,47,8,0,[.22,0,0]);
  light.box(violet,67*s,0,-93,3,4,103).box(white,85*s,58,-629,3,5,59);
 }
 for(const z of [-274,-591]){
  p.tube(gun,0,24,z,86,69,'z',4,16).ring(ti,0,24,z,86,5);
  const sign=z===-274?-1:1;
  p.tube(black,0,24,z+42*sign,73,22).ring(oxide,0,24,z+49*sign,72,6);
  light.ring(violet,0,24,z+56*sign,60,4);
 }
 p.tube(ink,0,24,-667,65,99,'z',0,16,52).tube(ti,0,24,-724,64,34,'z',4,16);
 p.tube(black,0,24,-740,51,12).ring(oxide,0,24,-738,57,5);
 p.rail(gun,0,97,-657,31,56,36);
 light.ring(white,0,24,-746,35,3);
 // A fixed eyelet on the left service clamp clears the rotating coil.
 p.rod(ti,[-86,-14,-385],[-91,26,-387],6,4);
 p.tube(ink,-91,26,-387,10,14,'x',4,10);p.bolt(-98,26,-387,5);
 // Exposed laminated segments bridge the two pole pieces.
 m.rotor=group(m.root,0,24,-435);
 for(const z of [-65,65])cage.ring(ti,0,0,z,75,5);
 for(let i=0;i<6;i++){
  const t=i*tau/6,x=Math.sin(t),y=Math.cos(t),rot=[0,0,-t];
  cage.rail(i%2?oxide:gun,73*x,73*y,0,33,15,175,4,rot);
  cage.box(lip,81*x,81*y,0,9,3,95,4,rot);
  for(const z of [-56,56])cage.box(black,83*x,83*y,z,30,7,13,0,rot);
 }
 m.plasma=group(m.root,0,24,-435);
 flux.add(new T.SphereGeometry(.052,14,9),violet);
 for(const d of sides)flux.add(new T.TorusGeometry(.061,.003,5,24),white,0,0,0,[.44,d*.68,0]);
 m.cell=group(m.root,0,-105,-214);
 cell.tube(oxide,0,0,0,48,120,'y',4).tube(ti,0,-68,0,54,23,'y');
 for(const y of [-45,-23,0,23,45])cell.tube(y===0?ceramic:ink,0,y,0,51,12,'y',2);
 cell.tube(black,0,-83,0,31,12,'y');
 p.attach(m.root,mat);light.attach(m.root,m.light);cage.attach(m.rotor,mat);
 flux.attach(m.plasma,m.light);cell.attach(m.cell,mat);
 m.moving=[m.rotor,m.plasma,m.cell];return m;
}
