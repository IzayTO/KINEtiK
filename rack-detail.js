import * as T from './three.module.min.js';
import {Part,ink,gun,ti,lip,black,amber,ice,clay,brass,bone} from './arsenal-finish.js';
const both=[-1,1],ox=0x526873,walnut=0x84543a;

// Held equipment gets a separate, richer silhouette. Flying and carried
// instances still reference the inexpensive world geometry.
export function heldEquipment(kind,mat,launcher){
 const p=new Part();
 if(kind==='rocket'){
  p.ingest(launcher,null,0,true);
  p.tube(ink,0,0,-594,119,101,'z',2,22);
  p.tube(ox,0,0,21,118,146,'z',2,22);
  for(const z of [-771,-708,-547,-91,97,356]){
   p.ring(z===-708?amber:ti,0,0,z,z< -690?138:122,5,'z',24);
  }
  p.tube(amber,0,0,-746,139,34,'z',6,24);
  p.tube(ink,0,0,-820,115,7,'z',1,24);
  for(const s of both){
   p.rail(ink,s*121,-22,-286,25,87,323,2);
   p.rail(ti,s*133,-5,-260,7,54,226,4).tag(7,s*137,-5,-260,173,s);
   for(const z of [-388,-147])p.bolt(s*137,-6,z,8);
   p.rod(ti,[s*78,93,-101],[s*77,89,-528],6);
   p.box(ink,s*55,197,149,24,64,49,1);
   p.box(amber,s*55,217,176,12,5,5);
   p.rod(gun,[s*59,181,134],[s*64,110,48],7);
  }
  p.hose(black,[[-84,62,-448],[-148,30,-306],[-149,24,-58],[-102,72,113]],9);
  p.rail(gun,0,133,146,163,72,104).tag(29,0,133,199,111,0,bone);
 }else if(kind==='grenade'||kind==='dummy'){
  const gray=kind==='dummy',coat=gray?0xa5b3b9:0x657054;
  p.tube(ink,0,-3,0,89,142,'y',1,16);
  p.tube(coat,0,-96,0,49,46,'y',0,16,88);
  p.tube(coat,0,86,0,89,46,'y',0,16,48);
  // Cast segments sit around the shell, leaving a recessed grid.
  for(let i=0;i<12;i++){
   const t=i*Math.PI/6;
   for(let j=0;j<4;j++){
    const r=j===1||j===2?91:86;
    p.box(i%4===1?(gray?0x94a1aa:0x5d694b):coat,Math.sin(t)*r,j*37-59,Math.cos(t)*r,44,32,13,7,[0,t,0]);
   }
  }
  p.tube(ink,0,114,0,49,19,'y',1).tube(ti,0,140,0,36,38,'y',4,16);
  p.tube(gray?0xf0f4f1:amber,0,100,0,70,9,'y',0,16,61);
  p.rail(gun,22,168,0,94,15,44);
  p.box(ox,76,119,0,14,106,43,4,[0,0,.38]);
  p.box(gun,99,13,0,12,122,43,1);
  p.tube(brass,-20,149,0,9,83,'z');p.ring(lip,-38,165,36,38,4.5,'z',22);
  p.tag(gray?9:10,0,15,99,66,0,gray?ice:bone);
 }else if(kind==='molotov'){
  const glass=0x506640;
  p.tube(glass,0,-32,0,72,194,'y',5,22,69);
  p.tube(0x354833,0,-129,0,64,14,'y',5,20,72);
  p.tube(glass,0,83,0,69,36,'y',5,22,57).tube(glass,0,119,0,57,36,'y',5,22,27);
  p.tube(0x758953,0,184,0,27,96,'y',5,18,24);
  p.tube(glass,0,229,0,31,16,'y',0,16);
  p.tube(0xb7a484,0,-15,0,73,100,'y',7,22);
  p.tube(clay,0,19,0,74,12,'y',0,22);
  p.tube(0x514539,0,-53,0,74,6,'y',0,22);
  p.tag(13,0,-14,74,93,0,bone);
  for(const s of both)p.rod(0x96ae75,[s*17,152,18],[s*17,208,17],2.7);
  p.hose(0xbeb696,[[0,224,0],[-7,271,2],[12,307,4],[47,303,5],[73,270,0],[74,235,-3]],16,1);
  p.hose(bone,[[-14,224,5],[-13,273,8],[16,300,11],[47,290,11],[60,244,4]],8,7);
  for(let i=0;i<3;i++)p.ring(0x5d4934,0,232+i*8,0,29-i*3,4,'y');
  p.tube(0x3d3029,73,230,-3,17,19,'y',1).tube(0xd76a2c,73,218,-3,11,5,'y');
 }else if(kind==='gas'){
  p.tube(0x77854d,0,-4,0,81,185,'y',0,20,78);
  p.tube(ox,0,103,0,80,27,'y',4,20,53);
  p.tube(ink,0,134,0,43,38,'y',1,14);
  p.tube(ti,0,154,0,46,9,'y',4,14);
  for(const y of [-92,68,91])p.ring(ink,0,y,0,80,5,'y');
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7;
   p.box(black,Math.sin(a)*79,79,Math.cos(a)*79,17,10,6,0,[0,a,0]);
  }
  p.tube(0xcfbf63,0,-6,0,82,77,'y',7,20);
  p.tube(amber,0,-54,0,82,14,'y',6,20);
  p.tag(11,0,6,83,91,0);p.tag(23,-82,-15,0,71);
  p.box(gun,16,164,0,110,14,48).box(ink,75,132,0,12,72,40,1,[0,0,.33]);
  p.ring(ti,-32,147,41,30,4);p.tube(brass,-15,142,5,7,77);
 }else{
  p.tube(0xbbdddd,0,0,0,31,171,'y',5,16,33);
  p.tube(0x3cb1a8,0,-23,0,32,101,'y',5,18,34);
  for(const s of both)p.rod(lip,[s*32,-67,5],[s*33,73,5],4);
  for(let i=0;i<=12;i++)p.box(ink,-4,-56+i*10,34,i%3?11:24,1.9,2);
  p.tag(12,-33,10,0,44);
  for(const y of [-76,79])p.tube(ink,0,y,0,35,17,'y',1,16);
  p.tube(ti,0,-96,0,11,26,'y',4,12,29).tube(0x8ea3ab,0,-118,0,5,20,'y',4,10,12);
  p.tube(lip,0,-154,0,.6,63,'y',4,8,4);
  p.rail(bone,0,94,0,109,19,44);
  p.tube(ti,0,138,0,12,85,'y').tube(ink,0,179,0,32,16,'y');
  p.tube(ice,0,192,0,39,13,'y',1,16);
  p.box(lip,0,200,0,44,3,12).box(lip,0,200,0,12,3,44);
 }
 return new T.Mesh(p.geometry(),mat);
}

// Same wrist pivot as the throw guide. The curved grasp scales with the
// casing, leaving the spoon, pin and chain outside the fingers.
export function throwGrip(mat){
 const p=new Part(),pad=0x435763;
 p.rail(ink,55,-2,78,93,96,52,1,[.12,.51,.04]);
 p.rail(pad,63,3,94,78,75,30,2,[.12,.51,.04]);
 for(let i=0;i<4;i++){
  const y=31-i*21;
  p.rod(ink,[80,y,64],[96,y,12],13,1);
  p.rod(pad,[96,y,15],[88,y,-29],12,1);
  p.rod(ink,[89,y,-27],[57+i*6,y+3,-63+i*5],11,1);
  p.rail(gun,93,y,25,21,17,31,2,[0,-.2,0]);
 }
 p.rod(pad,[34,18,83],[-19,31,91],16,1);
 p.rod(ink,[-16,30,90],[-58,40,68],14,1);
 p.rod(0x967c52,[44,-30,122],[95,-26,96],2.2);
 return new T.Mesh(p.geometry(),mat);
}

function magDetail(m,mat){
 const p=new Part().absorb(m.mag);
 if(m.kind==='rifle'){
  for(const s of both){
   p.box(black,s*44,-42,19,4,99,14,1,[.08,0,0]);
   for(let j=0;j<5;j++)p.box(j<3?brass:ti,s*46,-78+j*16,16+j,1,7,10);
  }
  p.box(0x449c8e,0,-105,6,88,9,122,2,[.08,0,0]);
 }else if(m.kind==='pistol'){
  p.box(ink,0,-43,0,88,21,92,1).box(ti,0,-32,0,82,5,89);
  p.tag(16,0,-42,46.5,54,0);
 }else{
  p.box(black,0,-16,0,82,81,109,2);
  for(const s of both)for(let i=0;i<3;i++)p.box(ox,42*s,-17,-30+30*i,5,75,10);
  p.box(amber,0,-58,0,84,8,126);
 }
 p.attach(m.mag,mat);
}
function carbine(m,mat){
 const p=new Part().absorb(m.root,[m.barrel]);
 // Separate skeleton rails over the triangular vented heat shield.
 p.rail(ink,0,6,-545,115,96,151,2);
 p.box(ink,0,89,-278,50,7,371,2);
 for(let j=0;j<15;j++)p.box(ox,0,94,-451+j*24,57,6,14,4);
 p.tube(ink,0,25,-631,42,39,'z',1,18);
 p.ring(lip,0,25,-645,39,3);
 for(const s of both){
  p.rail(gun,s*62,8,-438,13,80,291,2);
  for(let j=0;j<6;j++){
   const z=-547+j*42;
   p.box(black,s*69,14,z,4,26,27,1,[-.2,0,0]);
   p.box(ti,s*70,29,z-3,3,3,24);
  }
  p.rod(ti,[s*53,53,-574],[s*60,56,-275],4);
  p.rod(ink,[s*57,-34,-544],[s*64,-36,-261],7);
  p.rail(ox,s*67,-24,-186,18,53,162);
  p.tag(0,s*77,-22,-186,119,s);
  for(const [y,z]of [[41,-239],[-30,-255],[38,22],[-32,14]])p.bolt(s*71,y,z,5);
  p.tube(black,s*71,-12,-52,13,11,'x',1);
  p.box(ice,s*78,-10,-39,5,8,29,0,[.18,0,0]);
  p.rail(black,s*64,31,32,20,29,68,1);
  p.box(ti,s*73,32,37,6,9,51);
  p.rail(0x415e64,s*49,41,195,18,51,132,1);
 }
 p.rail(ink,0,32,124,106,34,31,1).tag(13,0,32,140,77,0,ice);
 p.rail(gun,0,0,-247,148,145,30);
 p.rail(black,0,-111,51,79,121,64,1,[-.22,0,0]);
 p.attach(m.root,mat);magDetail(m,mat);
 for(const sight of [m.circleSight,m.squareSight]){
  const trim=new Part();
  if(sight===m.circleSight){
   trim.ring(ox,0,140,30,47,4,'z',28).ring(ti,0,140,40,45,1.5,'z',28);
  }else{
   for(const s of both)trim.box(ox,44*s,140,34,5,79,27,1);
   trim.box(ox,0,186,34,91,6,27);
  }
  for(const s of both){
   trim.tube(gun,s*46,140,34,12,13,'x',1);
   trim.box(ice,s*39,113,47,6,4,3);
  }
  trim.attach(sight,mat);
 }
}
function pumpGun(m,mat){
 const p=new Part().absorb(m.root);
 p.rail(0x46555e,0,32,-397,82,69,343,4);
 for(let i=0;i<8;i++){
  p.box(gun,0,69,-787+i*76,19,24,16);
  for(const s of both)p.box(black,s*41,39,-527+i*39,4,19,27,1,[-.24,0,0]);
 }
 p.box(ink,0,81,-514,22,7,667,1);
 p.box(brass,0,91,-817,7,17,15).tube(ti,0,28,-826,35,18);
 p.rail(black,0,0,-203,145,135,41,1);
 p.rail(gun,0,-67,-83,91,26,143).box(ti,0,-82,-93,52,6,102,4);
 p.rail(walnut,0,-26,157,96,78,104,3,[-.15,0,0]);
 p.box(ink,0,80,-19,52,6,113,1);
 for(const s of both){
  p.box(gun,s*71,42,-65,6,24,165).tag(1,s*75,42,-65,96,s,bone);
  p.bolt(s*76,-35,-134,6);p.bolt(s*76,-35,-9,6);
  p.box(black,s*27,92,-4,11,26,32);
  p.box(amber,s*27,98,13,6,6,2);
 }
 p.tube(ink,87,10,-111,12,32,'x',1);
 p.tube(ti,102,10,-111,13,8,'x');
 p.attach(m.root,mat);
 const pump=new Part().absorb(m.pump);
 for(const s of both){
  pump.rail(walnut,s*67,-34,-6,17,79,183,3);
  for(let k=0;k<8;k++)pump.box(ink,s*76,-37,-80+k*21,5,63,7,1,[-.2,0,0]);
  pump.rod(ti,[s*50,-29,88],[s*52,-29,227],6);
 }
 pump.rail(gun,0,-35,-117,135,105,25).rail(ink,0,-40,107,136,106,23,1);
 pump.attach(m.pump,mat);
 const shell=new Part().absorb(m.shell);
 shell.tube(0xb6432d,0,0,-3,22,54,'z',1).tube(brass,0,0,29,23,22).tube(ti,0,0,41,8,4);
 shell.attach(m.shell,mat);
}
function compact(m,mat){
 const p=new Part().absorb(m.root),slide=new Part().absorb(m.slide);
 p.rail(0x303f4a,0,-102,33,86,129,96,1,[-.18,0,0]);
 p.rail(ink,0,-42,-155,62,22,114,2);
 for(let j=0;j<4;j++)p.box(ti,0,-54,-194+j*22,57,4,11);
 p.rod(ti,[0,-30,-46],[0,-65,-37],6);
 for(const s of both){
  p.rail(black,s*42,-102,37,9,116,75,2,[-.18,0,0]);
  p.tube(ox,46*s,-86,39,13,5,'x',4,10);p.bolt(49*s,-86,39,6);
  p.rail(gun,s*44,-5,-21,9,18,67,1);
  slide.box(ink,44*s,40,-110,3,37,96).tag(2,46*s,39,-110,87,s);
  for(let i=0;i<6;i++)slide.box(ink,44*s,45,54-i*11,5,46,5,4,[-.31,0,0]);
  for(let i=0;i<3;i++)slide.box(0x4d6266,s*43,44,-202+i*11,5,47,6,0,[-.34,0,0]);
  slide.tube(ice,s*25,102,62,3.1,2,'z',0,8);
 }
 slide.box(ink,0,85,-62,44,6,75).box(ti,0,89,-63,35,3,55,4);
 slide.rail(black,0,45,94,56,54,9,1).tag(16,0,49,99,37,0,ice);
 slide.tube(black,0,-7,-230,12,36).tube(ti,0,-7,-249,8,4);
 p.ring(ti,0,43,-265,23,2.4).tube(black,0,43,-268,17,3);
 p.attach(m.root,mat);slide.attach(m.slide,mat);magDetail(m,mat);
}
function precision(m,mat){
 const p=new Part().absorb(m.root);
 p.tube(0x33474c,0,141,-111,43,245,'z',2,22);
 for(const [z,r]of [[-374,61],[-304,61],[-54,45],[13,54],[64,54],[91,55]]){
  p.tube(ink,0,141,z,r,14,'z',1,24).ring(ox,0,141,z+6,r,2,'z',24);
 }
 p.tube(gun,0,191,-134,31,42,'y',1,18).tube(lip,0,206,-134,32,5,'y');
 p.tube(ink,0,215,-134,33,12,'y',1,20);
 p.tube(0x345b68,0,141,98,45,3,'z',5,28).ring(lip,0,141,99,45,1.4,'z',24);
 p.ring(0x253744,0,141,107,47,7,'z',28);
 for(let j=0;j<13;j++){
  const t=j*.24-1.4;
  p.box(j===6?amber:lip,48*Math.sin(t),141+48*Math.cos(t),108,2,j%3?4:8,3,4,[0,0,-t]);
 }
 for(const s of both){
  p.tube(ink,47*s,141,-134,25,32,'x',1,16);
  p.tube(ti,64*s,141,-134,19,5,'x');
  p.rail(0x43545a,54*s,6,-366,18,56,248,2);
  for(let i=0;i<5;i++)p.box(black,s*64,9,-456+i*43,3,21,29);
  p.box(ink,s*61,4,-99,6,38,153).tag(3,s*65,5,-99,125,s,bone);
  p.rod(gun,[s*45,-17,-496],[s*44,-25,-728],8);
  p.tube(black,s*44,-25,-727,15,25,'z',1);
  p.bolt(s*63,0,-212,6);
 }
 p.tube(ink,0,28,-830,32,212,'z',2,16);
 p.tube(gun,0,28,-1092,43,99,'z',4,16);
 for(let i=0;i<4;i++)p.tube(black,0,28,-1126+i*23,44,10,'z',1,16);
 p.rail(0x495c60,0,31,237,113,54,167,1);
 p.attach(m.root,mat);magDetail(m,mat);
 const bolt=new Part().absorb(m.bolt);
 bolt.tube(ti,0,0,-40,19,102).tube(ink,73,-20,0,23,43,'y',1,12);
 bolt.tube(brass,73,-37,0,24,6,'y');bolt.attach(m.bolt,mat);
}
function talon(m,mat){
 const p=new Part().ingest(m.item.geometry,null,4,true);
 p.base=p.p.length/3;
 for(const s of both){
  for(let j=0;j<6;j++)p.box(ink,25*s,11,43-j*13,3,17,5,1,[.4,0,0]);
  for(const [z,y]of [[57,30],[-4,11],[-64,9]])p.bolt(s*28,y,z,4);
  p.tag(8,s*25.5,15,-23,39,s,bone);
  // Follow the actual sweep of the blade. A dark channel and a fine
  // polished lip stop before the point and clear the three machined holes.
  const fuller=[[-169,-17],[-185,-18],[-214,-14],[-242,-3],[-268,15],[-288,36],[-304,62]];
  for(let i=1;i<fuller.length;i++){
   const [a,b]=fuller[i-1],[c,d]=fuller[i];
   p.rod(gun,[s*6,b,a],[s*6,d,c],1.9);
   p.rod(lip,[s*6.2,b+2,a],[s*6.2,d+2,c],.65);
  }
  for(const [y,z,r]of [[-12,-126,6],[-15,-144,5.5],[-17,-160,4.4]]){
   p.ring(ti,s*6,y,z,r,.7,'x',12);
  }
  p.rail(ink,s*27,14,-53,4,28,45,1);
  p.rod(brass,[s*28,29,-62],[s*28,28,-31],1.4);
 }
 p.ring(0x9c7350,0,39,97,28,2.3,'x',26);
 for(let i=0;i<5;i++){
  const a=i*.34-.68;
  p.box(ink,0,39+Math.sin(a)*42,97+Math.cos(a)*42,12,6,6,1,[-a,0,0]);
 }
 m.item.geometry=p.geometry();m.item.material=mat;
}
export function upgradeRack(models,mat){
 [talon,carbine,pumpGun,compact,precision].forEach((fn,i)=>fn(models[i],mat));
}
