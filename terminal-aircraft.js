import {M,C} from './terminal-kit.js';
import {A} from './terminal-atlas.js';

export const stands=[[5,1,1],[34,29,.72]];
const tau=Math.PI*2;
// Stations retain the nose, belly clearance, crown and tail of the airport hull.
// Additional rings round the silhouette without changing the movement hull.
const body=[[-14,.045,1.9],[-13.84,.29,1.91],[-13.42,.525,1.93],[-12.75,.72,1.96],
 [-12,.85,2],[-11.4,1.02,2.13],[-10.35,1.28,2.29],[-9,1.42,2.35],
 [-6,1.409,2.36],[-2,1.385,2.37],[2,1.37,2.38],[6,1.35,2.4],[7.5,1.23,2.44],
 [9,.94,2.53],[10,.70,2.6],[11,.41,2.69],[11.82,.175,2.74],[12,.1,2.75]];
const skin=0xf3f4f2;
// Rings sweep along local Z. An inward radial change also makes a proper
// end cap and gives the intake lip its continuous reflected highlight.
function sweep(f,x,y,z,stations,N,ratio,tone,kind,key=0,smooth=true){
 function ring(j,i){
  const [at,r,cy=0]=stations[j],a=tau*i/N;
  return [x+r*Math.cos(a),y+cy+r*ratio*Math.sin(a),z+at];
 }
 function normal(i,j,k){
  const a=i*tau/N,p=stations[j],q=stations[k];
  const dz=q[0]-p[0],dr=q[1]-p[1],dy=(q[2]||0)-(p[2]||0);
  return [dz*Math.cos(a),dz*Math.sin(a)/ratio,-(dr+Math.sin(a)*dy/ratio)];
 }
 for(let j=1;j<stations.length;j++){
  const lo=smooth?Math.max(0,j-2):j-1,hi=smooth?Math.min(j+1,stations.length-1):j;
  for(let i=0;i<N;i++){
   const ns=[normal(i,lo,j),normal(i+1,lo,j),normal(i+1,j-1,hi),normal(i,j-1,hi)];
   f.panel(ring(j-1,i),ring(j-1,i+1),ring(j,i+1),ring(j,i),
    Array.isArray(tone)?tone[j-1]:tone,kind,key,0,ns);
  }
 }
}
function engine(f,x,lite){
 const y=1.65,z=1.1;
 if(lite){
  f.rod([x,y,-.55],[x,y,2.75],.69,C.bright,M.metal,9,false,.5);
  f.rod([x,y,-.57],[x,y,-.54],.56,C.black,M.rubber,9);return;
 }
 sweep(f,x,y,z,[[-1.42,.51],[-1.594,.535],[-1.65,.60],[-1.626,.659],[-1.45,.696],
  [-.9,.7],[.41,.677],[.95,.61],[1.14,.543]],20,1,
  [C.steel,C.al,skin,0xd3d7d8,C.bright,C.bright,0xd5632b,0xb55b32],M.hold);
 sweep(f,x,y,z,[[1.06,.524],[1.36,.468],[1.52,.438],[1.52,.39],[1.27,.365]],16,1,
  [C.steel,0x555e61,C.cloud,C.black],M.metal,.5,false);
 f.rod([x,y,2.33],[x,y,2.41],.40,0x141b21,M.rubber,16);
 f.rod([x,y,2.41],[x,y,2.75],.25,0x586066,M.metal,12,false,.068);
 f.rod([x,y,-.305],[x,y,-.185],.519,0x0b151e,M.rubber,18);
 const blade=(r,a,d)=>[x+r*Math.cos(a),y+r*Math.sin(a),d];
 for(let i=0;i<16;i++){
  const a=i*tau/16;
  f.panel(blade(.113,a,-.391),blade(.12,a+.39,-.35),blade(.516,a+.75,-.34),
    blade(.52,a+.4,-.412),i%2?0x54636e:0x435461,M.metal);
  f.panel(blade(.129,a,-.393),blade(.13,a+.058,-.389),blade(.51,a+.46,-.404),
   blade(.519,a+.4,-.414),0xa2aeb0,M.metal);
 }
 f.rod([x,y,-.51],[x,y,-.338],.051,0x303e49,M.metal,14,false,.15);
 f.rod([x,y,-.52],[x,y,-.5],.05,C.al,M.metal,12);
 f.box(x,2.15,1.1,.15,.6,1.7,C.al);
 f.box(x,2.335,1.2,.16,.035,1.22,C.steel);
}
function airfoil(f,poly,y,h,tone,kind,side,index){
 const low=poly.map(([x,z])=>[x*side,y,z]),high=poly.map(([x,z])=>[x*side,y+h,z]);
 if(side<0){low.reverse();high.reverse();}
 f.panel(...high.slice().reverse(),tone,kind,index,2);
 f.panel(...low,0xadb9bd,kind,index,2);
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  f.panel(low[j],low[i],high[i],high[j],i%2?C.cloud:C.al,M.metal);
 }
}
function gear(f,x,z,nose){
 const r=nose?.34:.42,w=nose?.4:.32,top=nose?1.6:1.675;
 for(const side of [-1,1]){
  const a=x+side*w*.09,b=x+side*w*.46;
  f.rod([a,r,z],[b,r,z],r,C.black,M.rubber,14);
  f.rod([b,r,z],[x+side*w*.495,r,z],r*.90,0x263039,M.rubber,14,false,r*.824);
  f.rod([x+side*w*.49,r,z],[x+side*w*.50,r,z],r*.55,C.cloud,M.metal,12);
  f.rod([x+side*w*.5,r,z],[x+side*w*.53,r,z],r*.26,C.steel,M.metal,9,true);
 }
 f.rod([x,r,z],[x,top,z],.062,C.al,M.metal,8);
 f.rod([x,.86,z],[x,1.25,z],.094,C.steel,M.metal,8);
 f.rod([x,.81,z],[x,.88,z],.103,C.bright,M.metal,10,true);
 f.rod([x,.65,z],[x*.92,1.39,z+.25],.038,C.steel,M.metal,6);
 if(!nose)f.rod([x,1.17,z],[x,2.09,z],.084,0x929ea1,M.metal);
}
export function jet(f,index=0,lite=false){
 const stations=lite?body.filter((_,i)=>[0,4,7,11,15,17].includes(i)):body;
 sweep(f,0,0,0,stations,lite?9:24,.82,skin,M.jet,index);
 f.rod([0,1.9,-14],[0,1.9,-13.97],.046,skin,M.metal,8);
 f.rod([0,2.75,11.96],[0,2.75,12],.099,C.steel,M.metal,9);
 for(const side of [-1,1]){
  airfoil(f,[[.8,-2],[11,3],[11,5],[1,2]],2.05,.22,0xdce1e0,M.wing,side,index);
  airfoil(f,[[.5,8],[4.4,10.5],[4.4,11.4],[.5,10.5]],2.9,.15,0x8c9ea5,M.metal,side,index);
  engine(f,side*4,lite);
  if(!lite){
   gear(f,side*1.4,2,false);
   for(const span of [3.2,6.1,8.8]){
    const end=2+(span-1)*.30;
    f.rod([side*span,2.025,end-.66],[side*span,2.02,end+.025],.07,0x91a0a8,M.metal,6,false,.032);
   }
   f.box(side*10.855,2.161,4,.291,.226,1.986,C.bright,M.metal);
   f.box(side*10.905,2.21,3.16,.195,.128,.21,side<0?0xff3022:0x39efaa,M.lamp);
   f.box(side*10.946,2.2,4.87,.118,.11,.22,C.white,M.beacon,0,false,index*.41+.22);
  }else f.box(side*10.96,2.17,4,.12,.2,1.87,C.bright);
 }
 if(lite){
  for(const x of [-1.4,1.4])f.box(x,.7,2,.28,1.4,.56,C.black);
  f.box(0,.65,-9,.28,1.3,.52,C.black);
  f.box(0,2.63,-10.6,1.39,.38,1.7,C.navy);
  for(const side of [-1,1])f.box(side*1.38,2.48,-1,.026,.28,13,C.blue);
 }else{
  gear(f,0,-9,true);
  f.rod([0,3.49,-1],[0,3.565,-1],.083,0xff352b,M.beacon,9);
  f.box(0,1.27,3,.12,.112,.18,0xff3c30,M.beacon,0,false,.05);
 }
 // Tail envelope matches the original sloping prism, including its 6.30 m tip.
 for(const side of [-1,1]){
  const x=.14*side,aa=side>0?11:7,bb=18-aa;
  const top=z=>5+.65*(z-9);
  f.panel([x,2.6,aa],[x,2.6,bb],[x,top(bb),bb],[x,top(aa),aa],C.bright,M.metal);
  if(!lite){
   const p=(u,y)=>[side*.142,y,9.32-side*u];
   f.panel(p(-1.37,3.43),p(1.37,3.43),p(1.37,4.26),p(-1.37,4.26),C.bright,M.label,A.fin);
   f.rod([x,3.2,10.57],[x,5.99,10.57],.014,0xa84723,M.metal,5);
   f.rod([x,3.65,7.3],[x,5.92,10.78],.038,0xffae53,M.metal,5);
  }
 }
 f.panel([-.14,3.7,7],[-.14,6.30,11],[.14,6.30,11],[.14,3.7,7],C.orange);
 f.box(0,4.45,10.99,.279,3.70,.02,C.orange);
 f.box(0,3.15,7.01,.279,1.1,.02,C.orange);
 f.box(0,6.24,10.92,.24,.12,.15,0xff392a,M.beacon,0,false,.01);
}
export function fleet(kit){
 stands.forEach(([x,z,s],i)=>jet(kit.frame(x,z,0,s),i));
}
