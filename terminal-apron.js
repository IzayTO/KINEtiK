import {M,C} from './terminal-kit.js';
import {A} from './terminal-atlas.js';
import {stands} from './terminal-aircraft.js';

const PI=Math.PI;
function controlTower(kit){
 const f=kit.frame(-20,41);
 const {box,rod,panel}=f;
 // Envelope remains 6.80 x 5.80 with its highest point at y=16.04.
 box(0,13.5,0,6,.45,5,C.steel,M.clad);
 box(0,13.29,0,5.9,.069,4.97,C.navy);
 box(0,13.712,0,5.94,.04,4.92,C.al);
 for(const side of [-1,1]){
  rod([side*.92,12.5,0],[side*2.45,13.32,0],.18,C.steel,M.metal,0);
  rod([0,12.37,side*.94],[0,13.31,side*2.22],.19,C.cloud,M.metal,0);
  for(const y of [4.18,8.52,12.38])box(side*.957,y,0,.135,.074,2.067,C.steel);
  box(0,8.61,side*1.011,1.88,.182,.043,C.bright);
  for(const i of [-.76,-.61])rod([i,3.15,side*1.035],[i,13.28,side*1.035],.035,C.steel);
 }
 for(const [angle,w,d] of [[0,5.6,4.6],[PI,5.6,4.6],[PI*.5,4.6,5.6],[-PI*.5,4.6,5.6]]){
  const g=kit.frame(-20,41,angle),count=w>5?6:5;
  for(let i=0;i<=count;i++){
   const x=i/count-.5,a=[x*(w-.69),13.71,d/2-.345],b=[x*w,15.7,d/2];
   if(i<count){
    const t=(i+1)/count-.5;
    g.panel(a,[t*(w-.69),13.71,d/2-.345],[t*w,15.7,d/2],b,i%3===0?0x416171:0x3a5764,M.glass,.83);
   }
   g.rod(a,b,.061,C.al,M.metal,0);
  }
  // Narrow servicing rail, recessed below the sloped windows.
  g.box(0,13.992,d/2+.096,w+.26,.04,.049,C.al);
  for(const x of [-.5,-.25,0,.25,.5])g.box(x*(w+.26),13.86,d/2+.096,.044,.28,.045,C.steel);
  g.box(0,15.741,d/2,w+.23,.083,.16,C.navy);
  g.sign(.13,10.6,1.035,1.46,.64,A.towerID,1,false);
 }
 box(0,15.856,0,6.8,.192,5.8,C.navy,M.clad);
 box(0,15.988,0,6.48,.07,5.5,C.al,M.flute);
 for(const x of [-3.12,3.12])for(const z of [-2.615,2.615]){
  rod([x,15.43,z],[x,15.821,z],.043,C.steel);
  rod([x,15.905,z],[x,16.04,z],.113,0xff3421,M.beacon,9);
 }
 // Staggered radio arrays running along the edges, below the existing cap.
 for(const x of [-3.07,3.07]){
  rod([x,13.49,1.2],[x,16.02,1.2],.042,C.navy);
  for(const y of [13.57,14.19,15.29])box(x,y,1.2,.076,.057,.76,C.al);
  box(x,14.84,1.51,.13,1.19,.18,C.white);
  rod([x,13.5,1.2],[0,13.5,1.2],.057,C.steel);
 }
 // Cabinet fitted flush to the stem at the service entrance.
 box(0,1.16,1.07,1.29,1.96,.14,C.steel,M.clad);
 box(0,1.3,1.157,1.16,1.3,.043,C.cloud,M.vent);
 box(0,.46,1.159,1.16,.32,.021,C.al);
 for(let j=0;j<3;j++)box(-.39+j*.135,.47,1.18,.053,.052,.016,j===0?0x94ffc1:C.sun,M.lamp,0,true);
 f.sign(4.02,2.69,.207,3.57,.425,A.tower);
 box(1,.55,-5.5,2,1.1,2,C.al,M.clad);
 box(1,1.119,-5.5,2,.05,2,C.navy);
 box(1,1.35,-6,.8,.5,.10,C.black);
 f.sign(1,1.35,-5.944,.728,.405,A.desk);
 f.sign(4,1.8,-7.81,3.84,1.24,A.office);
}
function hangar(kit){
 const f=kit.frame();
 for(const x of [4,24]){
  f.box(x,.726,-42,5,1.451,2,C.steel,M.clad);
  f.box(x,1.474,-42,5,.052,2,C.al);
  for(let i=-2;i<=2;i++){
   f.box(x+i,.83,-40.99,.947,1.125,.043,C.cloud,M.shutter);
   f.box(x+i,1.14,-40.957,.32,.05,.028,C.dark,M.metal,0,true);
  }
 }
 for(const x of [7,20]){
  f.box(x,1,-45.6,2,2,1,C.orange,M.clad);
  f.box(x,1.192,-45.083,1.827,1.33,.049,C.cloud,M.vent);
  f.box(x,.33,-45.08,1.84,.22,.074,C.dark);
  f.box(x,1,-45.02,1.6,.08,.04,C.al);
 }
 for(const z of [-45.7,-39,-33,-26]){
  f.box(14,6.728,z,31.56,.14,.139,C.steel);
  for(const x of [-1.64,29.64]){
   if(x>0&&z===-39)continue;
   f.box(x,3.39,z,.116,6.72,.142,C.steel);
   f.box(x,.56,z,.142,1.11,.176,C.sun,M.paint);
   f.rod([x,5.35,z],[x+(x<0?1.49:-1.49),6.73,z],.12,C.steel,M.metal,0);
  }
 }
 for(const x of [1,27]){
  f.box(x,2.45,-22.74,5.65,4.74,.045,C.steel,M.shutter);
  f.box(x,2.75,-22.701,4,1.83,.053,C.navy);
  f.sign(x,2.75,-22.669,3.91,1.78,A.hangar,1,false);
  f.box(x,4.946,-22.702,5.7,.178,.047,C.bright,M.paint);
 }
 f.sign(14,5.977,-22.676,7.98,1.095,A.hangar);
 f.sign(14,4.32,-46.686,8.45,2.5,A.hangar,1,false);
 for(const x of [4.12,23.88]){
  f.box(x,6.03,-22.663,.142,.641,.068,C.sun,M.lamp);
  f.box(x,5.53,-22.67,.32,.063,.09,C.al);
 }
}
function cargo(kit,level){
 let index=0;
 for(const v of level.visuals.filter(o=>o.id==='cargo container')){
  const {x,z,w,d,h}=v,f=kit.frame(x,z),tint=[0xb9c5c6,0x6e8b95,0xb9ac91,0xc87a47,0x527183,0xbac7c9][index];
  f.box(0,h/2,0,w,h,d,tint,M.flute);
  f.box(0,h+.045,0,w+.10,.09,d+.1,C.al,M.clad);
  for(const dir of [-1,1]){
   const end=kit.frame(x+dir*w*.5,z,dir*PI*.5);
   for(const side of [-1,1]){
    f.box(dir*(w*.5-.04),h*.5,side*d*.5,.116,h,.087,C.al);
    end.box(side*d*.25,h*.507,.017,d*.484,h*.915,.036,tint,M.clad);
    for(const n of [.093,.393]){
     const u=side*d*n;
     end.box(u,h*.5,.061,.061,h*.89,.047,C.steel);
     for(const y of [.16,.8])end.box(u,y*h,.091,.142,.078,.043,C.al,M.metal,0,true);
     end.box(u+side*.077,h*.414,.096,.22,.048,.053,C.navy,M.metal,0,true);
    }
   }
   for(const y of [.082,h-.072]){
    f.box(0,y,dir*(d/2+.018),w,.117,.065,C.steel);
    end.box(0,y,.026,d,.102,.084,C.al);
   }
   f.sign(-w*.29*dir,h*.59,dir*(d/2+.025),1.644,Math.min(.56,h*.42),A.uld+index,dir,false);
   for(let j=0;j<3;j++)f.box((w/2-.43-j*.182)*dir,h*.63,dir*(d*.5+.029),.108,.37,.027,C.sun,M.paint,-dir*.365,true);
   end.sign(d*.225,h*.657,.043,Math.min(1.32,d*.22),.347,A.uld+index,1,false);
  }
  index++;
 }
 const g=kit.frame(46,-14);
 g.sign(0,2.055,3.069,5.51,1.025,A.cargo,1,false);
}
function tractor(kit){
 const f=kit.frame(-9,14);
 f.box(0,.514,0,2,1.028,3.8,0xe0aa31,M.clad);
 f.box(0,.982,-.677,1.93,.23,2.31,C.white);
 f.box(0,1.433,1,1.698,.849,1.49,C.blue,M.glass);
 f.box(0,1.859,1,1.7,.08,1.5,C.al);
 for(const side of [-1,1]){
  for(const z of [.279,1.722])f.box(side*.827,1.435,z,.063,.87,.067,C.al);
  for(const z of [-1.2,1.2]){
   f.rod([side*.91,.35,z],[side*1.19,.35,z],.35,C.black,M.rubber,12);
   f.rod([side*1.18,.35,z],[side*1.201,.35,z],.192,C.cloud,M.metal,10,true);
  }
  f.box(side*.735,.713,-1.912,.272,.157,.045,C.white,M.lamp);
  f.box(side*.74,.653,1.909,.232,.103,.031,C.red,M.lamp);
  f.box(side*.99,.704,-.053,.044,.323,1.21,C.steel,M.vent);
 }
 f.box(0,.316,-1.904,1.89,.2,.047,C.dark);
 f.box(0,.75,-1.91,.95,.352,.032,C.navy,M.vent);
 f.sign(0,.79,1.913,1.022,.323,A.service,1,false);
}
function carts(kit){
 for(const [j,z] of [21,25].entries()){
  const f=kit.frame(-24,z);
  f.box(0,.60,0,2.7,.3,3,C.steel,M.metal);
  f.box(0,1.235,0,2.4,.98,2.6,j?C.cloud:0x67838b,j?M.vent:M.clad);
  for(const side of [-1,1]){
   for(const s of [-1,1]){
    f.rod([side*.98,.28,s*.52],[side*1.22,.28,s*.52],.28,C.black,M.rubber,10);
    f.rod([side*1.22,.28,s*.52],[side*1.237,.28,s*.52],.128,C.al,M.metal,8,true);
    f.box(side*1.16,1.228,s*1.27,.099,1.018,.09,C.al);
   }
   f.box(side*1.1,.421,0,.233,.123,1.6,C.dark);
   f.box(0,1.709,side*1.268,2.397,.08,.104,C.sun);
   f.sign(0,1.268,side*1.31,1.084,.374,j?A.service:A.uld+j+2,side,false);
   if(!j)for(let i=0;i<3;i++){
    const tone=[0x994f46,0x2b525b,0x5c6882,0xcf9163][i+(side+1)/2];
    f.box(side*1.207,1.23,(i-1)*.806,.047,.82,.76,tone,M.seat);
    f.box(side*1.236,1.24,(i-1)*.806,.027,.826,.093,C.dark);
   }
  }
  if(j){
   // Ground power unit: cooling slots, breaker bank and stowed output cable.
   for(const side of [-1,1]){
    f.box(side*1.217,1.21,0,.047,.635,1.58,C.navy,M.vent);
    f.box(side*1.224,1.198,-.889,.063,.652,.266,C.white);
    for(let k=0;k<3;k++)f.box(side*1.267,1.04+k*.133,-.886,.025,.071,.084,k===2?C.sun:C.steel,M.metal,0,true);
   }
   for(let k=0;k<12;k++){
    const a=k*PI/6,b=(k+1)*PI/6;
    f.rod([.813+.25*Math.cos(a),1.24+.25*Math.sin(a),1.342],[.813+.25*Math.cos(b),1.24+.25*Math.sin(b),1.342],.036,C.black,M.rubber,6,true);
   }
  }
  f.box(0,1.735,0,2.385,.033,2.58,C.al);
 }
 // Riveted side skirts and matching trolley wheels inside the original
 // stair flight. The top surface of each individual step remains unchanged.
 const f=kit.frame();
 for(const side of [-1,1]){
  const z=-6.4+side*.958;
  f.rod([-1.36,.194,z],[3.165,2.16,z],.082,C.bright,M.paint,0);
  f.box(1.35,.176,z,3.641,.222,.046,C.steel);
  for(const x of [.1,2.46]){
   f.rod([x,.21,z-.046],[x,.21,z+.046],.21,C.black,M.rubber,10);
   f.rod([x,.21,z-.055],[x,.21,z+.055],.097,C.al,M.metal,8,true);
  }
  for(let n=2;n<11;n+=3){
   const x=-1.8+n*.43,y=.69+n*.19;
   f.box(x,y,-6.4+side*1.03,.042,1.01,.042,C.al);
  }
  f.sign(2.215,.913,z+side*.006,1.469,.472,A.gate,side,false);
  f.box(3.45,2.945,-6.4+side*1.03,.85,.109,.085,C.bright,M.paint);
 }
 f.box(3.563,2.677,-6.4,.026,1.24,.772,C.steel);
 f.box(3.543,2.675,-6.4,.023,1.181,.697,C.white);
 f.box(3.526,2.968,-6.4,.017,.244,.25,C.blue,M.glass);
}

function markings(kit){
 const f=kit.frame();
 // Paint follows the two actual nose gear axes. Flat ribbons with a
 // few smooth bends occupy less texture storage than a runway bitmap.
 function stripe(x,z,u,v,w,y,color){
  const l=Math.hypot(u-x,v-z),a=(v-z)*w/(l*2),b=(x-u)*w/(l*2);
  f.panel([x+a,y,z+b],[x-a,y,z-b],[u-a,y,v-b],[u+a,y,v+b],color,M.paint,0,2);
 }
 function path(points,w,y,tone){
  for(let i=1;i<points.length;i++)stripe(...points[i-1],...points[i],w,y,tone);
 }
 function guidance(points){
  path(points,.31,.031,C.ink);path(points,.155,.039,C.sun);
 }
 for(const [j,[x,z,s]] of stands.entries()){
  const stop=z-9*s,end=j?44:19,X=x+12.18*s;
  const curve=[[x,stop-1.45],[x,end-3.6]];
  for(let n=1;n<=9;n++){
   const a=n/9*PI*.5;
   curve.push([x+3.6*(1-Math.cos(a)),end-3.6+3.6*Math.sin(a)]);
  }
  curve.push([j?54.4:42,end]);
  guidance(curve);
  f.floor(x,.047,stop,4.2,.162,C.sun);
  for(let q=1;q<=2;q++)f.floor(x,.047,stop+q*.93,2.21,.105,C.sun);
  const v=stop-2.39;
  f.floor(x,.033,v,3.39,1.56,C.ink);
  f.panel([x-1.57,.044,v+.689],[x+1.57,.044,v+.689],[x+1.57,.044,v-.689],[x-1.57,.044,v-.689],C.sun,M.label,A.stand1+j);
  const ring=[[x-12.18*s,z+6.65*s],[x-12.18*s,z-2*s],[x-4.15*s,z-6.55*s],[x-4.15*s,z-12*s],
    [x-2.32*s,z-14.78*s],[x+2.32*s,z-14.78*s],[x+4.15*s,z-12*s],[x+4.15*s,z-6.55*s],[X,z-2*s],[X,z+6.65*s]];
  path(ring,.244,.016,C.white);path(ring,.132,.023,C.red);
  for(const side of [-1,1]){
   f.floor(x+side*9.05*s,.019,z+6.65*s,6.36*s,.113,C.red);
   for(let n=-2;n<=2;n++)f.inset(x+side*12.64*s,.019,z+(n+1)*1.75*s);
  }
 }
 for(const x of [-23,59]){
  for(let i=-45;i<=45;i+=6)f.floor(x,.019,i,.156,2.72,C.white);
  for(const side of [-1,1])f.floor(x+side*3.25,.019,1,.116,92,C.white,M.paint,0,2.5);
  for(const z of [-39,2,34]){
   const g=kit.frame(x+1.58,z);
   g.floor(0,.024,0,.201,1.869,C.white);
   stripe(x+.961,z-.24,x+1.58,z-1.1,.174,.026,C.white);
   stripe(x+2.199,z-.24,x+1.58,z-1.1,.174,.026,C.white);
  }
 }
 for(let n=0;n<7;n++){
  f.floor(-42+n*1.6,.016,40,.847,5,C.white);
  f.floor(-23,.034,8.81+n*.827,8.1,.455,C.white);
 }
 for(const [x,z] of [[-23,-32],[-23,36],[59,-20],[59,32],[59,8]]){
  f.floor(x-2.41,.024,z,1.193,.674,C.dark);
  f.floor(x-2.41,.033,z,1.09,.586,C.steel,M.vent);
 }
 const boxMark=(x,z,w,d,top)=>{
  for(const side of [-1,1]){
   f.floor(x+side*w/2,top,z,.116,d,C.sun,M.paint,.41,1.8);
   f.floor(x,top+.001,z+side*d/2,w+.115,.118,C.sun,M.paint,.21,1.8);
  }
 };
 boxMark(14,-35,17,11,.035);
 boxMark(47,-31,13.9,8.6,.023);boxMark(-24,23,3.72,9.38,.028);
 for(let i=0;i<7;i++)stripe(5.63+2.36*i,-28.9,6.96+i*2.36,-27.65,.145,.039,C.sun);
 for(const x of [-26.41,55.63])for(let j=-45;j<=45;j+=7.5)f.inset(x,.019,j);
 for(const x of [3.08,6.92])f.floor(x,.019,.67,.078,4.26,C.sun);
}
function cones(kit){
 // Tucked against hard cargo faces or just outside the playable bounds.
 const f=kit.frame();
 for(const [x,z]of [[41.69,-27.33],[43.08,-27.33],[52.31,-27.33],[49.63,34.83],[43.8,34.83],
  [-25.515,21.87],[-25.515,24.38],[1.76,-7.51],[2.77,-7.51],[25.8,-22.58],[28.4,-22.58]]){
  const y=x>0?.008:0;
  f.box(x,y+.024,z,.305,.048,.305,C.black,M.rubber);
  f.rod([x,y+.048,z],[x,y+.531,z],.134,C.bright,M.metal,8,false,.031);
  f.rod([x,y+.20,z],[x,y+.276,z],.104,C.white,M.metal,8,true,.089);
  f.rod([x,y+.345,z],[x,y+.413,z],.074,C.white,M.metal,8,true,.061);
 }
}
function lights(kit,level){
 const f=kit.frame();
 for(const v of level.visuals){
  if(v.id!=='lamp post')continue;
  const {x,z}=v;
  f.box(x,.331,z,.26,.646,.26,C.steel);
  f.box(x,.708,z,.191,.144,.191,C.sun,M.paint);
  f.rod([x,7.08,z],[x+1.037,7.95,z],.052,C.cloud,M.metal,0);
  for(const d of [-1,1]){
   f.box(x+1.19,7.926,z+d*.315,.89,.135,.268,C.steel);
   f.box(x+1.19,7.859,z+d*.315,.761,.032,.225,C.ice,M.lamp);
  }
 }
}
// A single vertex uniform animates the cloth. The mast sits in the verge.
function windsock(kit){
 const f=kit.frame(66.77,12,0);
 f.rod([0,0,0],[0,9.35,0],.083,C.cloud,M.metal,9,false,.043);
 f.rod([0,9.29,0],[0,9.46,0],.073,0xff3522,M.beacon);
 for(const k of [-1,1])f.rod([0,8.63,0],[.44,8.53+.417*k,0],.017,C.white,M.metal,5);
 const sock=(j,i)=>{
  const a=i*PI*.2,t=j/10,r=.417-t*.236;
  return [.44+t*3.31,8.53-.838*t*t+Math.sin(a)*r,Math.cos(a)*r];
 };
 for(let j=0;j<10;j++)for(let i=0;i<10;i++){
  f.panel(sock(j,i),sock(j+1,i),sock(j+1,i+1),sock(j,i+1),Math.floor(j/2)%2?C.white:C.bright,M.wind);
 }
}
export function apron(kit,level){
 controlTower(kit);hangar(kit);cargo(kit,level);tractor(kit);carts(kit);
 markings(kit);cones(kit);lights(kit,level);windsock(kit);
}
