import {M,C} from './terminal-kit.js';
import {A} from './terminal-atlas.js';
import {panels} from './terminal-fields.js';
import {rectPoly} from './physics.js';

// The terminal, hangar, mezzanine and their exact angled prisms come from
// airport.js. Finish top and underside independently, including sloping eaves.
const surfaces={
 'terminal west wall':[C.wall,M.wall],'terminal end':[C.wall,M.wall],'terminal sill':[C.cloud,M.clad],
 'terminal lintel':[C.al,M.clad],'terminal glazing':[C.blue,M.glass],'window header':[C.cloud,M.clad],
 'window mullion':[C.steel,M.metal],'terminal roof':[C.cloud,M.flute,M.flute,M.ceiling],
 'terminal column':[C.al,M.clad],'bridge column':[C.cloud,M.clad],
 'mezzanine deck':[C.wall,M.clad,M.tile,M.ceiling],'gate bridge':[C.wall,M.clad,M.tile,M.clad],
 'gate canopy':[C.white,M.clad,M.flute,M.ceiling],'canopy side frame':[C.navy,M.metal],
 'gate access ramp':[C.wall,M.wall,M.tread],'cargo ramp':[C.wall,M.wall,M.tread],
 'cargo platform':[C.steel,M.metal,M.tread],'terminal stair':[C.cloud,M.clad,M.tread],
 'stair landing':[C.wall,M.wall,M.tile],'rail':[C.steel,M.clad],'rail cap':[C.al,M.metal],
 'hangar rear':[C.wall,M.flute],'hangar east':[C.cloud,M.flute],'hangar west':[C.cloud,M.flute],
 'hangar roof':[C.al,M.flute,M.flute,M.clad],'hangar header':[C.steel,M.clad],'hangar front':[C.cloud,M.flute],
 'office roof':[C.wall,M.clad,M.service,M.ceiling],'office ramp':[C.wall,M.wall,M.tread],
 'office rear':[C.wall,M.wall],'office side sill':[C.wall,M.wall],'office front':[C.al,M.clad],
 'office window':[C.blue,M.glass],'office fascia':[C.steel,M.metal],'office mullion':[C.al,M.metal],
 'office door lintel':[C.cloud,M.clad],'tower stem':[C.wall,M.wall],
 'boarding step':[C.white,M.clad,M.tread],'boarding platform':[C.al,M.metal,M.tread],
 'boarding top rail':[C.navy,M.clad],'boarding handrail':[C.al,M.metal],'boarding rail post':[C.steel,M.metal],
 'lamp arm':[C.steel,M.metal],'lamp post':[C.steel,M.metal],'wheel chock':[C.sun,M.paint]
};
export function architecture(kit,level){
 const f=kit.frame();
 for(const v of level.visuals){
  const def=surfaces[v.id];if(!def)continue;
  const [color,side,top=side,beneath=side]=def;
  if(v.tiltZ||(!v.poly&&Math.max(v.w,v.h,v.d)<2.1&&side===top)){
   f.box(v.x,v.y,v.z,v.w,v.h,v.d,color,side,v.tiltZ);continue;
  }
  const p=v.poly||rectPoly(v.x,v.z,v.w,v.d,v.angle),base=v.poly?v.bottom:v.y-v.h*.5;
  const lo=p.map(([x,z])=>[x,base,z]),hi=p.map(([x,z])=>[x,v.poly?v.top+v.sx*(x-v.ox)+v.sz*(z-v.oz):v.y+v.h*.5,z]);
  const k=v.id==='boarding step'?2:v.id==='terminal stair'?1:0;
  f.panel(hi[3],hi[2],hi[1],hi[0],color,top,k,1.63);
  if(base>.03)f.panel(...lo,color,beneath,0,1.85);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   f.panel(lo[j],lo[i],hi[i],hi[j],color,side,0,1.78);
  }
 }
}

function floorPlan(kit){
 const f=kit.frame();
 // Only one floor receiver per patch. Retain the original render offsets
 // (0, 8 and 24 mm) and continuous UV coordinates across batch boundaries.
 const X=[-66,-54,-48,-32,-30,-26.5,-21,-19.5,-16.5,-11,-2,0,30,32,55,62.5,66];
 const Z=[-54,-47,-44.5,-32.5,-26,-23,0,26,32.5,33,41,50.5,54];
 for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
  const l=X[i-1],r=X[i],a=Z[j-1],b=Z[j],x=(l+r)/2,z=(a+b)/2;
  const inside=x>-54&&x< -30&&Math.abs(z)<32.5,office=x>-21&&x< -11&&z>33&&z<41;
  const shed=x>-2&&x<30&&z>-47&&z< -23;
  const apron=x>-16.5&&x<62.5&&z> -44.5&&z<50.5;
  const road=(x>55||x< -54||Math.abs(x+23)<3.5||z< -47||z>50.5);
  const kind=inside||office?M.tile:shed?M.service:road?M.road:M.apron;
  const tint=inside||office?0xc9c9c1:shed?0x929da0:road?C.asphalt:apron?0xa8abaa:0x989fa0;
  f.floor(x,inside||shed?.024:apron?.008:0,z,r-l,b-a,tint,kind,0,1.75);
 }
}
function bag(f,x,y,z,w,h,d,tone){
 f.box(x,y+h*.48,z,w*.98,h*.94,d*.94,tone,M.seat);
 f.box(x,y+h*.48,z,w*1.005,h*.97,d*.11,C.dark,M.rubber);
 for(const side of [-1,1]){
  f.box(x+side*w*.3,y+h*.47,z,w*.043,h*.87,d*.975,C.cloud,M.metal,0,true);
  f.box(x+side*w*.32,y+h*.975,z,.026,.052,.042,C.black,M.rubber,0,true);
 }
 f.box(x,y+h+ .008,z,w*.65,.034,.049,C.dark,M.rubber,0,true);
 f.box(x+w*.19,y+h*.87,z+d*.48,w*.14,h*.16,.014,C.white,M.metal,.16,true);
}
function seating(kit){
 for(const z of [-4,4,13])for(const x of [-46,-38]){
  const f=kit.frame(x,z),tone=z===4?0x3a5660:0x30485d;
  const cut=x===-46&&z===13;
  // The stairs already occupy the western part of the final bank.
  const left=cut?-.59:-1.8,span=1.8-left,mid=(1.8+left)*.5,n=cut?3:5;
  f.box(mid,.421,0,span,.082,.675,C.steel);
  f.box(mid,.338,.008,span-.1,.082,.116,C.dark);
  f.box(mid,.855,.384,span,.64,.030,C.steel);
  for(const leg of (cut?[-.36,1.30]:[-1.3,1.3])){
   f.box(leg,.23,0,.117,.332,.37,C.al);
   f.box(leg,.061,0,.12,.074,.5,C.dark);
  }
  for(let i=0;i<n;i++){
   const u=left+span*(i+.5)/n,w=span/n-.044;
   f.box(u,.496,-.009,w,.087,.665,tone,M.seat);
   f.box(u,.863,.332,w,.632,.082,tone,M.seat,-.038*Math.PI);
   f.box(u,1.165,.352,w-.02,.043,.088,C.cloud);
   f.box(u,.506,-.338,w,.056,.026,C.cloud);
  }
  for(let i=0;i<=n;i++){
   const u=left+.022+(span-.044)*i/n;
   f.box(u,.622,.147,.035,.26,.042,C.al,M.metal,0,true);
   f.box(u,.75,-.012,.046,.044,.394,C.al,M.metal,0,true);
  }
  if(x===-38&&z!==4)bag(f,z===13?.72:-1.42,.545,-.076,.43,.44,.36,z===13?0xa65536:0x175c65);
 }
}
function counters(kit){
 for(const [i,z] of [-22,-18,-14].entries()){
  const f=kit.frame(-50,z);
  f.box(0,.64,0,3,1.28,1.5,C.al,M.clad);
  f.box(0,.135,0,3.018,.214,1.51,C.steel);
  f.box(0,1.316,0,3.2,.09,1.65,C.navy);
  for(const side of [-1,1]){
   f.box(0,.71,side*.758,2.66,.79,.024,C.white);
   f.box(-.96,.71,side*.777,.47,.785,.018,0x987a5d,M.wood);
   f.sign(.19,.714,side*.777,1.53,.5,A.check+i,side);
  }
  f.box(0,1.48,0,.072,.26,.066,C.steel);
  f.box(0,1.65,0,.55,.48,.10,C.black);
  f.sign(0,1.66,.054,.514,.328,A.desk);
  f.box(.8,1.43,.11,.39,.13,.48,C.cloud);
  f.box(.8,1.499,.226,.29,.016,.113,C.ink,M.metal,0,true);
  f.box(-.16,1.383,.29,.45,.04,.172,C.black,M.vent,0,true);
  const head=kit.frame(-48.482,z,Math.PI/2);
  head.sign(0,.75,0,1.32,.49,A.check+i);
 }
 // Closed conveyor core preserves the six by five metre solid cover.
 const f=kit.frame(-49,21);
 f.box(0,.52,0,5.99,1.04,4.99,C.steel,M.clad);
 f.box(0,.18,0,6,.19,5,C.black,M.rubber);
 f.box(0,1.067,0,6,.062,5,C.al);
 f.box(0,1.096,0,5.84,.021,4.84,0x283136,M.rubber);
 f.box(0,1.119,0,4,.037,3,C.al,M.clad);
 for(const s of [-1,1]){
  f.box(0,.811,s*2.498,5.96,.19,.014,C.dark,M.vent);
  f.box(s*2.997,.811,0,.014,.19,4.98,C.dark,M.vent);
 }
 bag(f,-1.63,1.11,-1.93,.72,.31,.49,0x95504a);
 bag(f,1.6,1.11,1.97,.59,.34,.51,0x246b72);
 bag(f,2.41,1.11,-.76,.57,.26,.72,0xa99761);
 bag(f,-2.45,1.11,.06,.63,.35,.76,0x3b506b);
}
function conveniences(kit){
 // Recessed machines and wall installations stay inside the player's wall
 // clearance. Never create new island obstacles in the main corridor.
 const wall=kit.frame(-53.7,0,Math.PI/2);
 for(const [z,id] of [[1,A.snack],[2.31,A.info],[-3.5,A.snack]]){
  wall.box(-z,1.012,.099,1.14,1.982,.206,C.dark,M.clad);
  wall.box(-z,.24,.207,1.11,.24,.036,C.steel,M.vent);
  wall.sign(-z,1.44,.211,1.04,.964,id);
  wall.box(-z,.716,.213,.81,.181,.036,C.ink);
  wall.box(-z,.792,.233,.56,.035,.024,C.al);
  wall.box(-z+.353,.565,.229,.078,.069,.022,C.sun,M.lamp,0,true);
 }
 for(const z of [-25.8,7,24.7]){
  wall.rod([-z,.032,.106],[-z,.795,.106],.13,C.al,M.metal,10);
  wall.rod([-z,.777,.106],[-z,.821,.106],.137,C.dark,M.rubber,10);
  wall.rod([-z,.815,.106],[-z,.839,.106],.104,C.ink,M.rubber,10);
 }
 for(const z of [-30.7,-10.3,13.8,29.7]){
  wall.box(-z,.31,.108,1.05,.57,.215,C.white,M.clad);
  wall.box(-z,.599,.11,1.012,.014,.194,0x584735,M.rubber);
  for(let i=0;i<12;i++){
   const x=-z+(i%4-1.5)*.19,y=.84+(i*7%11)*.056,d=.24*Math.sin(2.4*i),p=.1+.056*Math.sin(i*5);
   const tone=[0x356245,0x49744f,0x739055][i%3];
   wall.panel([x-.018,.6,p],[x+.018,.6,p],[x+d+.052,y,p+.031],[x+d-.028,y+.08,p-.012],tone,M.seat);
  }
 }
 // Nested luggage trolleys in the shallow alcove at the end wall.
 const t=kit.frame(-50,32.69,Math.PI);
 for(let j=0;j<3;j++){
  const x=j*.71;
  t.box(x,.19,.133,.625,.053,.26,C.cloud);
  for(const side of [-1,1]){
   const u=x+side*.285;
   t.rod([u,.19,.096],[u,.94,.175],.019,C.al,M.metal,6);
   t.rod([u-.023,.111,.127],[u+.023,.111,.127],.084,C.black,M.rubber,8);
  }
  t.box(x,.943,.178,.61,.044,.048,C.orange);
  t.box(x,.69,.153,.54,.21,.089,C.steel,M.vent);
 }
}
function hung(f,x,y,z,width,h,ceiling,front,back=front){
 f.box(x,y,z,width+.09,h+.1,.096,C.ink);
 for(const side of [-1,1]){
  const u=x+side*width*.39;
  f.rod([u,y+h/2,z],[u,ceiling,z],.023,C.dark,M.metal,6);
  f.sign(x,y,z+side*.052,width,h,side===1?front:back,side);
 }
}
function interior(kit){
 const f=kit.frame();
 for(const [x,h,z,r] of panels){
  const shed=x>0;
  if(shed)f.box(x,(h+6.8)/2,z,.12,6.8-h,.099,C.steel);
  const w=shed?2.34:r===6?1.22:1.75;
  f.box(x,h,z,w,.073,.548,C.steel);
  f.box(x,h-.042,z,w-.119,.018,.448,C.ice,M.lamp);
 }
 for(const z of [-29,-14,14,29]){
  f.box(-45,7.075,z,.535,.216,.535,C.steel);
  for(const y of [.245,2.04,6.85])f.box(-45,y,z,.47,.12,.47,y===2.04?C.sun:C.steel);
 }
 for(const z of [-26,0,26]){
  for(const y of [1.121,3.98,4.879])f.box(-30,y,z,.28,.073,14,C.al);
  for(let i=0;i<=4;i++)f.box(-30.101,3,z-7+i*3.5,.111,3.87,.107,C.steel);
 }
 for(const x of [-51.8,-46.3,-38,-32.2]){
  f.box(x,7.157,0,.16,.082,65.92,C.steel);
  for(const z of [-28,-11,1,11,28])f.box(x,7.096,z,.478,.051,1.65,C.steel,M.vent);
 }
 // Suspended signs clear both the lower floor and occupied mezzanine.
 for(const dir of [-1,1]){
  // Separate flush signs on either face of the lintel keep the portals clear.
  f.sign(-42,6.6,dir*33.319,5.43,1.12,A.terminal,dir);
  f.sign(-42,6.6,dir*32.681,4.63,1.105,A.exit,-dir);
  for(const x of [-50,-33.5]){
   const arrivals=x===-50;
   f.sign(x,1.782,dir*33.327,3.24,.864,arrivals?A.bags:A.lounge,dir);
   f.box(x,3.76,dir*33.324,7.52,.092,.051,C.orange);
   f.box(x,3.02,dir*33.324,6.98,1.16,.045,C.blue,M.glass);
   for(const dx of [-2,0,2])f.box(x+dx,3.02,dir*33.364,.076,1.178,.034,C.al);
  }
 }
 hung(f,-37.6,5.37,-19,4.58,1.58,7.2,A.out,A.in);
 hung(f,-38.1,4.92,17.5,4.57,1.57,7.2,A.in,A.out);
 hung(f,-49,5.94,17,4.18,1.08,7.2,A.bags);
 hung(f,-39.2,6.39,-9.99,3.46,.98,7.2,A.gate,A.lounge);
 const gate=kit.frame(-29.78,-12,Math.PI/2);
 gate.box(0,6.638,0,3.84,.955,.091,C.ink);
 gate.sign(0,6.638,.05,3.73,.862,A.gate);
 gate.sign(0,6.638,-.05,3.73,.862,A.gate,-1);
 // High west wall above the mezzanine and the lower arrivals hall.
 const wall=kit.frame(-53.69,0,Math.PI/2);
 for(const [z,y,id]of [[-19,5.16,A.out],[20,3.7,A.bags],[7,3.59,A.in]]){
  wall.box(-z,y,.05,5.9,2.08,.1,C.ink);wall.sign(-z,y,.106,5.74,1.93,id);
 }
 for(let i=0;i<16;i++){
  const z=15-i*.65,y=(i+1)*.2;
  f.box(-48.7,y-.042,z+.327,4.17,.04,.009,i===0||i===15?C.sun:C.steel,M.paint);
 }
 for(const z of [-14,-10]){
  f.box(-33,3.792,z,21.99,.056,.128,C.sun,M.paint);
  for(let i=0;i<9;i++)f.box(-43.8+i*2.68,3.627,z,.065,.859,.14,C.al);
 }
}
export function hall(kit,level){
 floorPlan(kit);architecture(kit,level);
 seating(kit);counters(kit);conveniences(kit);interior(kit);
}
