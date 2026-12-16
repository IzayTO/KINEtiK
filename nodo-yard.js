import {K} from './nodo-geometry.js';
import {safety} from './nodo-fields.js';
import {randomStream} from './navigation.js';

const PI=Math.PI,H=PI/2,D=0x26343a,S=0x3c535d,R=0x99512f,Y=0xb49a45,B=0x141d22,M=0x727775,
 Z=0x555e5e,wood=0x866344,khaki=0x696a54,ivory=0xbdb596;

function gantry(frame){
 const {box,link,wire}=frame(0,-14);
 // Bottom flange, running rails, return conductor and cross bracing.
 box(-1.5,9.414,0,58,.125,1.36,R,K.rust);
 for(const side of [-1,1]){
  const f=frame(0,-14,side===1?0:PI);
  f.box(-1.5*side,9.51,.603,58,.084,.126,D,K.steel);
  f.box(-1.5*side,10.29,.595,58,.07,.058,M);
  for(let i=0;i<12;i++){
   const x=(-29.68+5.1*i)*side;
   f.box(x,9.84,.542,.116,.63,.132,R,K.rust);
   if(i%3===0){
    f.box(x,9.84,.61,.4,.66,.047,Z);
    for(const d of [-.125,.125])for(const y of [9.62,10.06])f.bolt(x+d,y,.65,.043);
   }
  }
  for(const x of [-30,27]){
   const u=x*side;
   f.box(u,4.93,.415,.54,8.62,.067,0x704532,K.rust);
   for(const d of [-.35,.35])f.box(u+d,4.95,.44,.09,8.7,.135,R,K.rust);
   f.box(u,1.16,.487,.81,.86,.048,D,K.steel);
   f.box(u,1.29,.517,.77,.33,.024,Y,K.warning);
   f.box(u,8.97,.49,.81,.78,.16,S,K.steel);
   for(const d of [-.27,.27])for(const y of [.9,1.49,8.72,9.24])f.bolt(u+d,y,y>2?.59:.556,.057);
   f.sign(u,2.17,.47,.56,.72,12,R);
   const dir=(x<0?1:-1)*side;
   f.link([u+dir*.28,7.1,.31],[u+dir*2.75,9.43,.31],.214,R,K.rust,0);
   f.box(u+dir*2.61,9.43,.36,.62,.23,.34,D);
  }
  f.sign(side*12,9.82,.533,2.74,.61,1,D);
  f.sign(side*-17.2,9.82,.535,3.25,.61,0,R);
 }
 for(let i=0;i<5;i++){
  const x=3.9+4.5*i;
  wire([[x,9.42,.42],[x+.7,9.04,.42],[x+2.25,8.68,.42],[x+3.8,9.04,.42],[x+4.5,9.42,.42]],.04,B);
 }
 wire([[27.44,.61,-.12],[27.44,8.21,-.12],[26.44,9.24,-.12],[24,9.24,-.12]],.061,D);
 for(const d of [-1,1]){
  box(2,9.06,d*.999,3.55,.19,.095,R,K.rust);
  for(const x of [.72,3.28]){
   link([x,9.29,d*.68],[x,9.29,d*1.04],.211,B,K.steel,12);
   link([x,9.29,d*1.05],[x,9.29,d*1.12],.128,M,K.enamel,10);
  }
  box(2,9.09,d*1.064,1.77,.31,.036,Y,K.warning);
 }
 link([1.11,8.77,0],[2.89,8.77,0],.30,D,K.enamel,12);
 for(let i=0;i<9;i++)link([1.25+i*.168,8.77,0],[1.31+i*.168,8.77,0],.322,Z,K.enamel,10,true);
 for(const s of [-1,1])link([2+s*.59,8.74,0],[2+s*.187,5.8,0],.029,B);
 box(2,5.82,0,.53,.51,.35,Y,K.warning);
 link([2,5.86,-.21],[2,5.86,.21],.118,D,K.enamel,10);
 // One continuous curved dark-steel hook, just below the original pulley.
 const curve=[[2,5.64,0],[2,5.4,0]];
 for(let i=0;i<=11;i++){const a=PI*.72+i*PI*1.36/11;curve.push([2.13+.226*Math.cos(a),5.22+.222*Math.sin(a),0]);}
 wire(curve,.068,0x3c3934,8);
 link([1.99,5.46,0],[2.337,5.26,0],.023,Y);
}

function transmitter(frame){
 const p=frame(8,3);
 for(const h of [3.54,5.96,9.78,11.28,12.94])p.link([0,h-.056,0],[0,h+.056,0],.708,D,K.steel,8);
 for(let j=0;j<8;j++){
  const f=frame(8,3,j*PI/4+PI/8);
  f.box(0,1.84,1.602,1.16,1.47,.074,j%2?S:D,K.steel);
  f.box(0,2.05,1.655,.91,.71,.055,j%3?0x596462:Z,K.grille);
  f.box(0,1.37,1.648,1.08,.133,.047,Y,K.warning);
  for(const s of [-.47,.47])f.bolt(s,2.448,1.66);
  f.box(0,5.56,.633,.114,4.2,.058,j%2?M:S);
 }
 for(const j of [0,1,2,3]){
  const f=frame(8,3,j*H);
  f.box(0,9.09,.663,.58,.94,.16,0x606862,K.steel);
  f.sign(0,9.17,.76,.48,.31,12);
  f.box(0,8.85,.772,.26,.046,.048,0x84afa6,K.lit);
  f.wire([[-.12,8.68,.7],[-.18,8.44,.7],[-.47,8.17,.56],[-.47,6.1,.56]],.024,B);
  const h=j%2?11.95:12.33;
  for(const y of [h-.53,h+.48])f.link([0,y,.48],[0,y,1.07],.057,D);
  f.box(0,h,1.02,.37,1.46,.157,0xa09f91,K.enamel);
  f.box(0,h,1.112,.25,1.33,.045,0xb6b6a9);
  f.wire([[-.09,h-.65,1.06],[-.085,h-1.04,.88],[0,10.43,.81]],.03,B);
  if(j%2)f.box(0,13.37,1.204,1.88,.16,.035,Y,K.warning);
 }
 for(const angle of [-1.09,1.97]){
  const f=frame(8,3,angle);
  f.link([0,8.04,.49],[0,8.04,1.09],.079,D);
  f.link([0,8.04,1.05],[0,8.04,1.24],.642,D,K.enamel,16);
  f.link([0,8.04,1.236],[0,8.04,1.277],.583,ivory,K.enamel,16);
  for(let j=0;j<3;j++){
   const a=j*PI*2/3;
   f.link([.52*Math.cos(a),8.04+.52*Math.sin(a),1.28],[0,8.04,1.69],.024,Z);
  }
  f.link([0,8.04,1.64],[0,8.04,1.84],.10,R);
 }
 for(const s of [-1,1]){
  p.link([s*.85,9.9,-.49],[s*.85,13.5,-.49],.034,M);
  p.link([s*.85,12.4,-.49],[s*.85,13.36,-.49],.057,R);
  p.box(s*1.08,13.47,1.199,.13,.11,.065,0xe1512e,K.backup);
 }
 p.sign(0,10.49,.767,1.44,.56,2);
 p.box(0,8,.652,2.78,.79,.055,D,K.steel);
}

function spool(f,u,y,z,r,wide){
 f.link([u,y,z-wide*.5],[u,y,z+wide*.5],r*.78,B,K.enamel,14);
 for(let k=1;k<6;k++){
  const v=z-wide*.5+k*wide/6;
  f.link([u,y,v-.017],[u,y,v+.017],r*.81,S,K.enamel,12);
 }
 for(const side of [-1,1]){
  const v=z+wide*.5*side;
  f.link([u,y,v-.03],[u,y,v+.03],r,wood,K.wood,16);
  f.link([u,y,v-.036],[u,y,v+.036],r*.26,D,K.enamel,10);
  for(let i=0;i<6;i++)f.bolt(u+r*.6*Math.sin(i*PI/3),y+r*.6*Math.cos(i*PI/3),v+.04,.022);
 }
}
function shop(frame){
 // Front components fit the existing 4 x 1.3 x 2 m workbench envelopes.
 for(const z of [-14,-5]){
  const f=frame(-24,z),long=z===-14;
  f.box(0,.65,-.43,4,1.3,1.14,0x515d5c,K.steel);
  f.box(-1.34,.66,.55,1.32,1.28,.84,long?R:S,K.enamel);
  for(let k=0;k<5;k++){
   const y=.183+k*.228;
   f.box(-1.34,y,.978,1.19,.205,.023,k===4?D:long?0x984d30:0x4e686d);
   f.box(-1.34,y+.045,1,.66,.035,.024,M);
  }
  f.box(.66,.09,.55,2.68,.16,.86,D);
  f.box(.66,.62,.16,2.68,1.13,.086,B);
  if(long){
   f.link([-.5,.551,.59],[1.84,.551,.59],.337,0x445e66,K.enamel,14);
   for(const x of [-.24,1.56]){
    f.link([x,.551,.59],[x+.07,.551,.59],.352,M,K.steel,12);
    f.box(x,.241,.59,.13,.18,.63,D);
   }
   f.box(.42,.906,.599,1.73,.07,.55,B);
   f.link([-.19,1.063,.56],[.64,1.063,.56],.145,M,K.enamel,10);
   f.box(1.008,1.084,.579,.47,.33,.453,S,K.grille);
   f.link([.944,1.1,.78],[.944,1.1,.906],.117,ivory,K.enamel,10);
   f.wire([[1.14,1.2,.57],[1.53,1.2,.57],[1.73,1.04,.57],[1.73,.71,.57]],.026,R);
   f.sign(.54,.55,.938,.51,.204,8);
  }else{
   spool(f,.037,.73,.583,.535,.67);
   spool(f,1.28,.651,.58,.455,.62);
   f.wire([[.14,.261,.928],[.421,.205,.962],[.933,.21,.962],[1.04,.26,.912]],.028,0x7b3f26);
  }
  for(const x of [-1.94,-.68,1.94])f.box(x,.68,.88,.077,1.2,.152,D);
 }
 // Palletized freight occupies the long arrival bench. Preserve its end
 // faces, height and the lower steel step on its south side.
 const f=frame(24,30);
 for(let i=0;i<4;i++){
  const x=-3+2*i,tone=[khaki,0x666a5e,S,0x765b44][i];
  for(const u of [-.83,0,.83])f.box(x+u,.099,0,.21,.188,1.45,wood,K.wood);
  for(const h of [.028,.187])for(const d of [-.54,0,.54])f.box(x,h,d,1.99,.04,.414,0x947452,K.wood);
  f.box(x,.566,0,1.96,.716,1.42,tone,K.enamel);f.box(x,.906,0,2,.098,1.5,tone,K.steel);
  for(const d of [-.63,.63]){
   f.box(x+d,.578,0,.067,.742,1.469,D);
   for(const side of [-1,1])f.box(x+d,.77,.745*side,.138,.144,.015,M,K.enamel,0,true);
  }
  f.sign(x,.562,.72,.806,.28,6+i);
 }
}

// Positive local Z always points out of the host wall. Near player height,
// wall equipment has less relief than the radius of the player cylinder.
function cabinets(f,x,y,style){
 const hue=style?0x6d736c:S;
 f.box(x,y,.046,2.64,1.46,.085,D,K.steel);
 for(let i=0;i<3;i++){
  const u=x-.84+i*.84;
  f.box(u,y,.106,.803,1.304,.064,i===2?0x505b59:hue,K.enamel);
  f.box(u,y+.422,.15,.596,.249,.024,D,K.grille);
  f.box(u+.275,y-.062,.159,.037,.244,.038,B);
  if(i===1)f.sign(u,y-.054,.151,.409,.197,13,0x926e29);
  else f.box(u-.133,y-.219,.143,.286,.046,.028,ivory,K.enamel,0,true);
  f.wire([[u,y-.64,.08],[u,y-.88,.08],[u+.21,y-1.054,.07],[x+2.12,y-1.054,.07]],.03,i===1?R:Z);
 }
 f.wire([[x+2.12,y-1.054,.075],[x+2.34,y-.67,.075],[x+2.34,y+1.4,.075]],.065,D);
 for(const a of [-1.2,1.2])for(const b of [-.63,.63])f.bolt(x+a,y+b,.133);
}
function fan(f,x,y,r){
 const d=2.28*r;
 f.box(x,y,.04,d,d,.085,Z,K.steel);
 f.link([x,y,.071],[x,y,.106],r,B,K.enamel,16);
 for(let i=0;i<7;i++){
  const a=i*PI*2/7;
  f.box(x+r*.51*Math.cos(a),y+r*.51*Math.sin(a),.136,.8*r,.275*r,.041,M,K.enamel,a+.23);
 }
 f.link([x,y,.12],[x,y,.188],r*.22,R,K.enamel,10);
 for(const a of [-1,1])for(const b of [-1,1])f.bolt(x+r*a,y+r*b,.12,.032);
 for(let i=-2;i<=2;i++)f.box(x+i*r*.37,y,.188,.021,r*2.04,.022,D);
}
function utilities(frame){
 const west=frame(-41.698,0,H);
 cabinets(west,-3,1.48,1);cabinets(west,11,1.4,0);
 fan(west,1,4.96,1.01);fan(west,-3,4.96,.86);
 for(let i=0;i<3;i++)west.wire([[-16.8,5.92+i*.16,.123],[4.1,5.92+i*.16,.123],[4.9,5.15+i*.16,.123],[18.7,5.15+i*.16,.123]],.057,[M,R,Z][i]);
 for(const x of [1.8,6.8,12.1])west.box(x,3.94,.057,2.74,.87,.095,0x465254,K.grille);
 west.sign(8.4,5.91,.044,3.26,.87,3,R);
 const westEnd=frame(-23.94,16.748,PI);
 cabinets(westEnd,.83,1.67,0);fan(westEnd,-2.72,3.61,.69);
 const north=frame(0,-41.695);
 cabinets(north,-10.1,1.53,1);cabinets(north,17.19,1.53,1);
 north.sign(-8.5,3.68,.047,3.24,1.07,9);
 north.wire([[5.13,4.77,.075],[20,4.77,.075],[20.42,4.42,.075],[20.42,.51,.075]],.052,Z);
 const ctrl=frame(5,-37.25);
 for(let i=0;i<5;i++){
  const x=(i-2)*1.52;
  ctrl.box(x,.627,.021,1.42,.92,.053,i%2?D:Z);
  ctrl.box(x,.657,.058,1.26,.458,.031,B,K.grille);
  if(i!==2)ctrl.box(x-.427,.975,.063,.23,.049,.024,i===1?0xdf9b35:0x92cab4,K.lit);
 }
 ctrl.sign(0,.65,.094,.844,.338,5);
 for(const x of [-12.75,-11.35,17.75,19.15])fan(frame(x,-23.698),0,3.39,.573);
 // Transformer bank built onto the east terrace service face. End the
 // cable runs before the open jump and the angled return.
 const tx=frame(21.997,0,-H);
 for(const u of [-9.2,-6.85,-4.5]){
  tx.box(u,1.43,.061,2.16,2.39,.093,S,K.steel);
  tx.box(u,1.5,.121,1.72,1.77,.055,D,K.grille);
  for(let i=-4;i<=4;i++)tx.box(u+i*.181,1.38,.163,.045,1.44,.069,M);
  tx.box(u,2.416,.134,2.04,.236,.077,Y,K.warning);
  for(const i of [-1,1])tx.wire([[u+i*.58,.62,.184],[u+i*.61,.33,.12],[u+i*.76,.21,.084]],.047,B);
 }
 tx.sign(-1.89,2.22,.046,1.72,.67,4,R);
 const vent=frame(0,-1.001,PI);
 fan(vent,-13,1.25,.81);fan(vent,-15.08,1.25,.81);
 vent.box(-17.69,1.38,.049,1.77,1.09,.089,0x4e605f,K.grille);
 const duct=frame(28,23.053);
 duct.box(0,1.29,.044,15.55,.162,.063,Y,K.warning);
 duct.sign(3.4,.78,.048,2.18,.57,11);
 for(const u of [-6.54,-4.26,-1.98])duct.box(u,.768,.066,1.95,.642,.12,S,K.grille);
 // Different service runs on each retaining wall. They stop at actual
 // mounting points, not at the edges of a repeating texture.
 const east=frame(47.996,0,-H),back=frame(0,-47.996),south=frame(0,47.996,PI);
 for(const [f,a,b,y] of [[east,-42,36,6.46],[back,-39,-3,4.12],[back,18,43,4.86],[south,-35,-10,3.42],[south,10,40,3.65]]){
  for(const h of [y,y+.36])f.link([a,h,.145],[b,h,.145],.109,h===y?S:Z);
  for(let x=a+.29;x<b;x+=4.7){
   f.box(x,y+.17,.135,.116,.91,.26,D);
   f.box(x,y+.17,.264,.099,.92,.035,0x7a7467);
  }
  f.wire([[a,y,.142],[a-.36,y-.3,.142],[a-.36,.26,.142]],.109,S);
 }
 east.sign(25,3.14,.08,4.47,1.67,6);east.sign(-23,3.14,.08,4.47,1.67,7,R);
 south.sign(-30,1.97,.06,5.3,1.6,15);back.sign(-30,2.02,.06,5.3,1.6,14);
 const border=frame(-47.99,0,H);
 for(const u of [-34,38]){fan(border,u,4.32,1.04);border.sign(u+2.56,4.34,.082,2.1,.84,u===38?6:7);}
}

function structure(frame,lamps){
 for(const x of [-40.5,-20.2])for(const z of [-17,-6,5,16]){
  const f=frame(x,z);
  f.box(0,.27,0,.766,.527,.747,D,K.steel);
  f.box(0,.649,0,.667,.243,.662,Y,K.warning);
  f.box(0,5.969,0,.76,.19,.736,Z);
  f.link([0,5.55,0],[x<-25?1.2:-1.2,6.58,0],.111,S,K.steel,0);
  for(const u of [-.231,.231])f.bolt(u,.38,.398,.04);
 }
 for(const z of [-14.5,-5.5,3.5,12.5]){
  const f=frame(-30.5,z);
  f.box(0,6.481,0,23,.063,.53,S,K.steel);
  const drop=z===-5.5?.79:.45;
  f.wire([[-11,6.48,.21],[-6,6.48,.21],[-4,6.51-drop,.21],[-1.9,6.37,.21],[5.34,6.36,.21],[7.44,6.51-drop,.21],[10.72,6.44,.21]],.033,B);
  for(const u of [-8.93,-6.06,1.8,8.89])f.box(u,6.535,0,.126,.33,.53,Z);
 }
 // Twin bridge box sections, rail brackets and column sleeves.
 for(const [cx,length] of [[-22.5,17],[-3.5,21],[15.5,17]]){
  const f=frame(cx,-8),d=length===21?2.808:1.81;
  for(const side of [-1,1]){
   f.box(0,2.799,d*side,length,.109,.23,D,K.steel);
   f.box(0,2.968,(d+.21)*side,length,.231,.039,S,K.steel);
   for(let j=-length/2+.6;j<length/2;j+=3.78){
    f.box(j,3.006,(d+.257)*side,.329,.381,.061,Z);
    if(side===1)for(const u of [-.103,.103])f.bolt(j+u,3.07,d+.299);
   }
  }
  f.wire([[-length/2,2.74,.73],[0,2.74,.73],[length/2,2.74,.73]],.036,B);
 }
 for(const [x,z,r] of [[-12,-8,.65],[5,-8,.65],[-7,-37,.42],[-7,-29,.42],[8,-37,.42],[8,-29,.42]]){
  const f=frame(x,z);
  for(const y of [.34,1.21])f.link([0,y-.07,0],[0,y+.07,0],r+.042,D,K.steel,8);
  f.link([0,.776,0],[0,.942,0],r+.024,Y,K.paint,8);
  for(const i of [-1,1])f.box(i*r,.799,0,.07,.89,.114,M,K.steel);
 }
 // Closed stringers along the outside of the stairs. Top edge stays below
 // the original nosing on every step.
 for(const side of [-1,1]){
  const f=frame(-35.5+side*2.312,0,side*H);
  f.link([-side*13.38,.078,0],[-side*3.1,3.006,0],.134,S,K.steel,0);
  for(let i=1;i<16;i+=3)f.bolt(-side*(14.2-(i+.5)*.7),.2*(i-.47),.094,.043);
 }
 for(const [x,y,z] of safety){
  const f=frame(x,z);
  f.box(0,y+.049,0,1.465,.085,.32,D);
  f.box(0,y-.014,0,1.233,.055,.233,0xa8cde0,K.backup);
  for(const u of [-.51,-.18,.18,.51])f.box(u,y-.033,0,.027,.052,.272,Z,K.enamel,0,true);
 }
 for(const l of lamps){
  if(l.y<2.5)continue;
  const f=frame(l.x,l.z,l.wall?Math.atan2(l.n[0],l.n[2]):0);
  if(l.wall)f.box(0,l.y+.18,.028,1.26,.079,.41,D,K.steel,-.025);
  else f.box(0,l.y+.055,0,1.22,.045,.421,Z);
  for(const u of [-.416,0,.416])f.box(u,l.y-(l.wall?0:.057),l.wall?.112:0,.029,l.wall?.324:.037,l.wall?.038:.304,D,K.enamel,0,true);
 }
}

function pavement(frame){
 const f=frame(),rng=randomStream(0x675da);
 // Shallow iron frames are flush with the finished road. Drain slots
 // are recesses in the face, never walkable holes or new supports.
 for(const [x,z,angle,base] of [[40.04,-11,H,.012],[46.05,23,H,.012],[14,41.4,0,.012],[-29.5,29,0,.012],
  [-27.2,-1.8,H,.016],[-37.94,-12,0,.016],[3.6,10.8,0,0],[17.8,-16,0,.012],[17,18,H,0]]){
  const drain=frame(x,z,angle);
  drain.box(0,base+.005,0,1.62,.01,.58,Z);
  drain.box(0,base+.011,0,1.52,.005,.48,B);
  for(let j=-8;j<=8;j++)drain.box(j*.087,base+.014,0,.032,.009,.5,0x555957);
 }
 for(const [x,z,w,d,r] of [[-19,40,3,1.58,.04],[15,33,1.8,4,.09],[30,39,2.93,2.14,-.1],
  [42.25,12.5,4.62,1.65,-.033],[44.93,-15,2.58,5.1,.02],[-17,-18,5,1.1,-.05],[4,-21,2.5,1.5,.02]]){
  frame(x,z,r).box(0,.014,0,w,.004,d,0x3f4343,K.patch);
 }
 for(const [x,z,count] of [[-26.14,18.8,10],[-28.4,-20.96,8],[4,-25.91,8],[-3,12.62,6],[30,25.41,7]]){
  for(let i=0;i<count;i++)frame(x+(i-(count-1)/2)*.69,z,.52).box(0,z<-24?.022:.005,0,.23,.009,1.06,Y,K.paint);
 }
 for(const u of [-27.02,-20.97]){
  f.box(u,.022,-8.92,.082,.01,14.4,Y,K.paint);
  f.box(u,.022,1.28,.082,.01,2.71,Y,K.paint);
 }
 for(const z of [-16.12,-10.67,-2.85])f.box(-24,.025,z,6,.01,.094,Y,K.paint);
 // Small tufts grow out of actual slab seams and peripheral expansion cracks.
 for(const [x,z] of [[-42.5,15.05],[-46.75,-.35],[-16.56,18.9],[-8.25,11.2],[3.3,16.95],
  [18.7,23.41],[34.1,24],[37.95,8.42],[30.25,-12.22],[-42.9,-27.3],[-19.8,-31.1],[6.8,-46.55],
  [25.5,47.7],[-24.6,47.7],[-7.09,16.11],[18.69,7.65]]){
  for(let j=0;j<7;j++){
   const h=.048+rng()*.139;
   frame(x+(rng()-.5)*.268,z+(rng()-.5)*.081,rng()*PI)
    .box(0,h*.402,0,.013+rng()*.013,h,.008,j%2?0x626339:0x807c4d,K.grass,(rng()-.5)*1.53,true);
  }
 }
}

// Real parallax from the roofs. Four opaque, coarse skyline batches sit
// outside the walls. Keep the farthest structures within the 200 m camera.
function skyline(frame){
 const random=randomStream(0x01521);
 for(let side=0;side<4;side++){
  const f=frame(0,0,H*side,true);
  f.box(0,-1.58,72,164,2.9,45,0x7a756b);
  for(let i=0;i<7;i++){
   const x=-63+21.1*i+random()*5,h=8+random()*13,z=73+random()*13;
   f.box(x,h*.5,z,14+random()*12,h,15,i%3?0x59656b:0x716e65);
   f.box(x,h+.17,z,22,.43,15.4,0x414f56);
   f.box(x,h*.78,z-7.54,16,1.2,.22,D);
   if(i%2)f.box(x+3,h+1.19,z,7,2.1,5,Z);
  }
  const shift=side%2?16:-21;
  for(let j=0;j<3;j++){
   const x=shift+(j-1)*10.2,h=side===2?19+j*1.6:12.2+j*1.12;
   f.link([x,-.1,61],[x,h,61],4.56,j===1?0x59636b:0x828580,K.enamel,12);
   f.link([x,h-.91,61],[x,h-.46,61],4.66,side%2?R:S,K.enamel,12);
   f.link([x,h,61],[x,h+.45,61],3.86,Z,K.enamel,12);
   f.box(x+1.8,h+1,61,1.52,1.1,1.7,M);
  }
  const at=side%2?-26:25;
  for(let j=0;j<(side===1?3:2);j++){
   const x=at+6*j,h=22.6+random()*10;
   f.link([x,0,67],[x,h,67],1.28,0x62686a,K.enamel,9);
   for(const k of [1,4.8,8.6])f.link([x,h-k-1.54,67],[x,h-k,67],1.308,R,K.enamel,9);
   f.link([x,h-.28,67],[x,h+.08,67],1.48,D,K.enamel,9);
  }
  const run=side%2?9.5:11.1;
  for(const z of [54,55.2])f.link([-54,run,z],[54,run,z],.54,z===54?S:0x866350,K.enamel,8);
  for(let i=-48;i<=48;i+=12){
   f.box(i,run/2,54.6,.478,run,1.03,D);
   f.box(i,run-.66,54.6,2.4,.36,3.1,Z);
   f.link([i,run-2.42,54.6],[i+1.53,run-.65,54.6],.18,D,K.steel,0);
  }
  if(side!==1){
   const x=side===2?3:side===0?-44:42,z=64;
   for(const s of [-1,1]){
    f.link([x+s*2.9,0,z],[x+s*.38,27.8,z],.234,D,K.steel,0);
    for(let i=0;i<7;i++)f.link([x+s*(2.92-.36*i),4*i,z],[x-s*(2.56-.36*i),4*i+4,z],.133,Z,K.steel,0);
   }
   for(const h of [18,22,26]){
    f.box(x,h,z,11,.37,.54,D);
    for(const s of [-1,1]){
     f.link([x,h+1.95,z],[x+s*5.42,h,z],.139,D,K.steel,0);
     f.wire([[x+s*5,h,z],[x+s*21,h-3.3,z+6],[x+s*38,h-4.8,z+14],[x+s*54,h-4,z+17]],.046,D,0);
    }
   }
  }
 }
}

export function dressYard(kit,lamps){
 const {frame}=kit;
 gantry(frame);transmitter(frame);shop(frame);utilities(frame);
 structure(frame,lamps);pavement(frame);skyline(frame);
}
