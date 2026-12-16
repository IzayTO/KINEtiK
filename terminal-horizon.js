import {C,M} from './terminal-kit.js';
import {A} from './terminal-atlas.js';
import {jet} from './terminal-aircraft.js';

const PI=Math.PI;
// The same four perimeter volumes, including their original top planes.
// The apron-facing infill above a continuous plinth reads as a reinforced
// airport screen, leaving sightlines to the runway beyond the play boundary.
function boundary(kit,level){
 for(const v of level.visuals.filter(v=>v.id==='perimeter')){
  const angle=v.x?-Math.sign(v.x)*PI*.5:v.z>0?PI:0;
  const g=kit.frame(v.x,v.z,angle),len=Math.max(v.w,v.d),n=len/6;
  for(let j=0;j<n;j++){
   const u=-len*.5+3+j*6;
   const solid=j===0||j===n-1||j%6===2||(v.x<0&&Math.abs(u)<28);
   if(solid){
    g.box(u,2.3,0,6,4.6,2,C.wall,M.wall);
    g.box(u,1.042,1.006,5.98,.153,.018,C.sun,M.paint);
    if(j%6===2)g.sign(u,2.83,1.021,3.3,1.023,v.x>0?A.apron:A.service,1,false);
   }else{
    g.box(u,.452,0,6,.904,2,C.wall,M.wall);
    g.box(u,.93,0,6,.062,2,C.steel);
    g.box(u,4.557,0,6,.086,2,C.cloud);
    g.box(u,4.447,.914,6,.135,.16,C.steel);
    // Narrow steel crossbars, no transparency or alpha blending.
    for(let row=0;row<8;row++)g.box(u,1.042+row*.458,.929,6,.017,.024,C.steel);
    for(const side of [-1,1]){
     g.box(u+side*1.52,2.695,.934,.022,3.45,.023,C.steel);
     g.box(u+side*2.91,2.697,.859,.137,3.66,.257,C.steel);
    }
    g.box(u,2.685,.936,.066,3.47,.091,C.steel);
   }
  }
 }
 const f=kit.frame();
 f.sign(-42,3.13,51.947,5.79,1.62,A.terminal,-1);
 f.box(-42,3.13,51.974,5.92,1.74,.042,C.navy);
 f.sign(-42,3.13,52.001,5.79,1.62,A.terminal);
}
// The horizon uses only vertex tints, no texture lookups or live reflections.
function numerals(f,digits,x,y,z,k){
 const code=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
 for(const [i,d] of [...digits].entries()){
  for(const ch of code[+d]){
   const [u,v,w,h]=({a:[0,1,1,.17],b:[.5,.5,.17,.9],c:[.5,-.5,.17,.9],d:[0,-1,1,.17],
    e:[-.5,-.5,.17,.9],f:[-.5,.5,.17,.9],g:[0,0,1,.17]})[ch];
   f.box(x+(u+1.65*i)*k,y+v*k,z,w*k,h*k,.06,C.white);
  }
 }
}
function shed(kit,x,z,angle,w,h,d,num){
 const f=kit.frame(x,z,angle,1,true);
 f.box(0,h*.5,0,w,h,d,0x9daeb3);
 for(const s of [-1,1]){
  f.box(s*w*.25,h+.79,0,w*.51,.39,d+1.07,C.al,M.metal,-s*Math.atan(3.1/w));
  f.box(s*w*.279,(h+.37)*.5,d*.5,w*.38,h*.85,.28,C.steel);
  f.box(s*w*.279,h*.64,d*.5+.17,w*.365,h*.22,.09,0x314b59);
  for(let n=-2;n<=2;n++)f.box(s*w*.279+n*w*.068,h*.64,d*.5+.227,.145,h*.226,.074,C.al);
 }
 f.box(0,h*.898,d*.5+.07,w,.58,.23,C.orange);
 f.box(0,h+.46,0,w*.53,.96,d+.067,C.cloud);
 f.box(0,h+1.025,0,w*.262,.85,d+.066,C.cloud);
 f.box(0,h*.593,d*.5+.1,w*.153,h*.395,.264,C.navy);
 numerals(f,num,-w*.037,h*.594,d*.5+.258,Math.min(w*.041,h*.138));
 for(let j=-1;j<=1;j++)f.box(j*w*.335,h*.837,d*.5+.263,2.5,.132,.11,C.ice,M.lamp);
}
function outbuildings(kit){
 shed(kit,-46,-97,0,42,13.2,25,'03');
 shed(kit,4,-101,0,48,15,27,'04');
 shed(kit,59,-96,0,45,11.4,31,'05');
 shed(kit,126,-42,-PI/2,38,12,20,'06');
 shed(kit,-111,20,PI/2,48,14,23,'07');
 for(const [x,z,w,h,d] of [[-87,-47,26,8.3,27],[-87,-23,25,7.2,17],[91,-82,23,9,21],
  [-72,98,27,9.4,19],[-41,103,31,7.58,18],[118,39,18,9,33]]){
  const f=kit.frame(x,z,0,1,true);
  f.box(0,h/2,0,w,h,d,C.wall);
  f.box(0,h-.83,0,w+.11,1.13,d+.111,C.blue);
  f.box(0,h+.16,0,w+.51,.322,d+.52,C.white);
  f.box(w*.24,h+.74,0,w*.27,1.18,d*.35,C.steel);
  f.box(0,h-1.54,0,w+.125,.22,d+.125,C.bright);
 }
 for(const [x,z]of [[87,68], [99,68],[93,81],[-90,66],[-103,68]]){
  const f=kit.frame(x,z,0,1,true);
  f.rod([0,-.2,0],[0,9.4,0],5.38,C.al,M.metal,14);
  f.rod([0,9.4,0],[0,10.28,0],5.45,C.cloud,M.metal,14,false,1.77);
  f.rod([0,7.5,0],[0,8.2,0],5.417,C.orange,M.metal,14);
  f.box(0,5.2,-5.35,.71,10.4,.17,C.steel);
 }
 for(const [x,z,h]of [[78,-73,18],[-111,-21,28],[-49,93,17],[40,111,16]]){
  const f=kit.frame(x,z,0,1,true);
  for(let j=0;j<5;j++)f.rod([0,h*j/5,0],[0,h*(j+1)/5,0],.32-j*.04,j%2?C.al:C.orange,M.metal,6);
  f.box(0,h-2.2,0,2.98,.19,.22,C.steel);
  f.box(0,h,0,.35,.4,.35,0xff2d19,M.beacon);
 }
}
// Ground strips never cross the original 132 x 108 slab.
function runway(kit){
 const g=kit.frame(0,0,0,1,true);
 for(const s of [-1,1]){
  g.floor(s*106,-.11,0,80,108,0x808d63);
  g.floor(0,-.11,s*99,292,90,0x7a865c);
  g.floor(s*70,-.055,0,8,108,0x727c7b);
  g.floor(0,-.055,s*62,146,16,0x899594);
  g.floor(s*89,-.034,0,21.7,110,0x42494d);
  g.floor(s*89,-.018,0,.202,110,C.sun);
 }
 g.floor(0,-.046,-75,169,14,C.asphalt);
 g.floor(37,-.066,108,79,33,0x959c9c);
 for(const x of [18,54]){
  g.floor(x,-.038,102,.178,23,C.sun);g.floor(x,-.034,113,8,.16,C.sun);
  for(const s of [-1,1])g.floor(x+s*13,-.032,107,.185,23,C.white);
 }
 g.floor(0,-.026,82,284,18,0x454c50);
 g.floor(0,-.007,74,280,.22,C.white);g.floor(0,-.007,90,280,.22,C.white);
 for(let j=-12;j<=12;j++)g.floor(j*10,-.006,82,5.56,.32,C.white);
 for(let j=-14;j<=14;j++)for(const z of [73,91])
  g.box(j*8,.088,z,.235,.218,.235,j%5===0?C.sun:0x649cfb,M.lamp);
 for(let j=-7;j<=7;j++){
  g.floor(j*10,-.025,-75,6,.165,C.sun);
  g.box(j*10,.124,-67.07,.26,.25,.26,C.ice,M.lamp);
 }
 for(const x of [81,97,-81,-97])for(let z=-49;z<50;z+=10)g.box(x,.082,z,.275,.219,.275,0x408af6,M.lamp);
 // Recessed centreline and parallel service edge continue beyond the tower.
 g.floor(0,-.013,60,143,.215,C.sun);
 for(const x of [-64,-33,23,49,68])g.floor(x,-.007,63,.184,6.26,C.sun);
}
function service(kit){
 // Non-playable fleet and ground-support silhouettes with true parallax.
 for(const [x,z,a,s]of [[-42,-68,-.75,.91],[47,-68,1.13,.85],[91,-24,-.06,1.09],
  [91,21,PI*.97,.83],[-86,36,-.376,.86],[18,107,PI,.96],[54,103,2.71,.93]]){
  const f=kit.frame(x,z,a,s,true);
  f.floor(0,-.002,1,2.92,19,0x333d40);
  f.floor(0,-.001,2.22,16.5,1.9,0x3a4144);
  jet(f,0,true);
 }
 for(const [x,z,a]of [[-26,-63,.6],[73,-19,-1.4],[72,14,-1.37],[-27,64,.25],[25,63,-.4],[54,64,-.69]]){
  const f=kit.frame(x,z,a,1,true);
  f.box(0,.683,0,2.31,.97,3.8,C.al);
  f.box(0,1.44,1.06,2.11,1.23,1.56,C.blue);
  f.box(0,2.072,1.06,2.19,.132,1.71,C.white);
  f.box(0,.818,-1.91,1.77,.452,.065,C.steel);
  f.box(0,.526,-1.92,2.08,.11,.066,C.bright);
  for(const j of [-1,1])for(const r of [-1,1])f.rod([j*.895,.421,1.18*r],[j*1.26,.421,1.18*r],.44,C.black,M.rubber,7);
  f.box(0,.55,-4.71,1.9,.632,4.37,C.steel);
  f.box(0,1.15,-4.71,1.86,.93,6.62,C.orange,M.metal,[.266,0,0]);
  f.box(0,1.63,-4.58,1.76,.081,6.57,C.black,M.rubber,[.266,0,0]);
 }
}
export function horizon(kit,level){
 boundary(kit,level);runway(kit);outbuildings(kit);service(kit);
}
