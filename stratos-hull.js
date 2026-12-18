import {DECK,HEAD,HALF,RUN,beam} from './stratos09.js';
import {TAU,pitch} from './stratos-kit.js';

const sides=[-1,1],PI=Math.PI;
const body='china';
const late=(b)=>b.mode==='blackout';
const emergency=0x95eae1;
function panels(b,z,s,i,up){
 const a=z-pitch/2,e=z+pitch/2,xa=beam(a),xe=beam(e),x=(xa+xe)/2;
 const length=Math.hypot(e-a,xe-xa);
 const face=b.at(s*x,0,z,-s*PI/2+Math.atan((xe-xa)*s/(e-a)));
 const oak=up&&(z< -19||z>15),window=Math.abs(z)<30&&!(Math.abs(z+5.5)<1.75&&up);
 const lower=oak?'walnut':'shell';
 // Matching station endpoints seal even the steepest nose and tail seams.
 // The liner sits just behind the recessed sky, never across a pane.
 b.face('edge',[[s*xa,0,a],[s*xe,0,e],[s*xe,2.32,e],[s*xa,2.32,a]]);

 face.front(lower,0,.48,.102,length+.006,.96);
 face.front('ink',0,.063,.12,length+.005,.126);
 face.front(oak?'gold':'nickel',0,.156,.121,length+.01,.023);
 face.front('edge',0,.949,.113,length+.007,.034);
 face.front('shell',0,2.201,.112,length+.01,.19);
 if(window)porthole(face,i,z,s,length);
 else face.front('shell',0,1.536,.115,length+.008,1.151);
 face.front('edge',-length/2+.004,1.19,.126,.009,2.05,{power:.77});
 // A warm return along the sill and the hand-finished walnut dado.
 face.box(oak?'oak':'china',0,.976,.14,length,.048,.108);
 face.led(0,.937,.155,length,.012,b.light.trim,b.light.lamp*.73);
 face.detail().front(null,0,.874,.148,length*1.35,.23,{pass:'aura',color:b.light.trim,power:b.light.spill});
 if(window){
  const light=b.mode==='dawn'?(s<0?.34:.045):b.mode==='day'?.115:b.mode==='storm'?.05:0;
  if(light)face.front(null,0,1.56,.166,1.35,1.58,{pass:'aura',color:b.mode==='dawn'?0xffb45c:0xbadaff,power:light});
 }
 // Upper shell and luggage bins follow the pressure section into both ends.
 const curve=[[.107,2.078],[.132,2.22],[.228,2.4],[.382,2.61],[.58,2.85],[.90,3.1],[1.28,3.31],[1.62,3.405]];
 for(let j=1;j<curve.length;j++){
  const [p,h]=curve[j-1],[q,k]=curve[j];
  b.face('shell',[[s*(xa-p),h,a],[s*(xe-p),h,e],[s*(xe-q),k,e],[s*(xa-q),k,a]]);
 }
 const bin=!oak&&Math.abs(z)<27&&!(up&&Math.abs(z+4)<4);
 // No central panel crosses a stair opening.
 const L=length/2,edge=(inset,h,u,dy=0)=>[u*L,h+dy,inset];
 const band=(t,u,v,o)=>face.face(t,[edge(...u,-1),edge(...u,1),edge(...v,1),edge(...v,-1)],o);
 if(bin){
  band('edge',[.18,2.35],[.96,2.35]);
  band('psu',[.23,2.344],[.92,2.344]);
  band('shell',[.96,2.35],[1.06,2.40]);
  band('shell',[1.06,2.4],[1.107,2.48]);
  // Cabin-side door includes its flush latch, a gasket and a row number.
  face.face('bin',[[-L,2.48,1.107],[L,2.48,1.107],[L,3.1,1.384],[-L,3.1,1.384]]);
  face.at(-L+.13,2.628,1.184,0,.42).front('n'+(i%16),0,0,0,.158,.083,{power:1.12});
  band('edge',[1.38,3.10],[1.48,3.145]);
  face.detail().front('edge',-L+.005,2.416,1.073,.018,.082);
  for(const dx of [-.393,0,.393]){
   face.flat('spark',dx,2.338,.625,.07,.071,{pass:'lit',power:late(b)?.012:b.mode==='night'?(i%3?.04:.66):.9,color:0xffeacd});
  }
 }else{
  band('shell',[.38,2.51],[.72,2.7]);band('stripe',[.72,2.7],[1.20,3.073]);
  band('gold',[1.20,3.073],[1.27,3.09]);band('shell',[1.27,3.09],[1.49,3.155]);
 }
 // Longitudinal cove: the diffuser and its two neighbouring lit surfaces.
 const strength=late(b)?(i%6===0?.14:.002):b.light.lamp;
 band('spark',[1.43,3.14],[1.60,3.225],{pass:'lit',color:b.light.trim,power:strength});
 band('china',[1.60,3.225],[1.89,3.36],{color:b.mode==='night'?0x96bafb:0xffefd7,power:late(b)?1:1.26});
 band('china',[1.89,3.36],[2.38,3.45]);
 face.front(null,0,3.155,1.632,length*1.61,.50,{pass:'aura',color:b.light.trim,power:b.light.spill});
 if(bin){
  face.flat('vent',0,2.805,1.37,length-.04,.222);
  face.flat('edge',0,2.82,1.184,length,.214);
  face.front('shell',0,2.984,1.48,length,.358);
  face.led(0,3.127,1.487,length,.034,b.light.trim,strength);
 }
}
function porthole(b,i,z,s,length){
 const rings=[[],[],[],[],[],[]],n=24,W=length/2+.005;
 for(let k=0;k<n;k++){
  const q=k*TAU/n,dx=Math.cos(q),dy=Math.sin(q);
  const mx=Math.sign(dx)*Math.pow(Math.abs(dx),.74),my=Math.sign(dy)*Math.pow(Math.abs(dy),.74);
  const square=Math.max(Math.abs(mx),Math.abs(my));
  const p=(u,v,d)=>[u,1.557+v,d,.5+u/(2*W),.5+v/1.116];
  rings[0].push(p(mx*W/square,my*.554/square,.117));
  rings[1].push(p(mx*.378,my*.515,.125));
  rings[2].push(p(mx*.351,my*.492,.161));
  rings[3].push(p(mx*.311,my*.459,.166));
  rings[4].push(p(mx*.266,my*.405,.051));
  rings[5].push(p(mx*.248,my*.388,.045));
 }
 const materials=['china','shell','china','mute','ink'];
 const pane=(v,film)=>{
  const u=v[0]/.5,t=(v[1]-1.557)/.78;
  // Continuous window centres with a single spot for the fixed rising sun.
  const col=i===24?.5:(.086+.828*((i*.131)%1));
  const skyU=s<0&&b.mode==='dawn'?(i===24?.5:i<24?.32-(i%7)*.031:.67+(i%7)*.033):col;
  return [v[0],v[1],film?.041:.038,film?u+i*.29:skyU+u*.112,film?t*1.25:.5+t*.92];
 };
 const wet=b.mode==='storm'||late(b);
 for(let k=0;k<n;k++){
  const j=(k+1)%n;
  for(let t=0;t<5;t++){
   const a=rings[t],e=rings[t+1];
   b.face(materials[t],[a[k],a[j],e[j],e[k]],{power:t===3?.77:1});
  }
  const m=[0,1.557,0],p=rings[5][k],q=rings[5][j];
  b.face(null,[pane(m),pane(p),pane(q)],{pass:s<0?'port':'starboard'});
  if(wet)b.face(null,[pane(m,true),pane(p,true),pane(q,true)],{pass:'rain'});
 }
 const height=.044+(i%7===0?.098:i%3===0?.048:0);
 b.front('shell',0,1.959-height/2,.071,.445,height);
 b.front('nickel',0,1.962-height,.076,.154,.017);
 b.detail().front('edge',0,1.945-height,.084,.083,.014);
}
// A real aperture in the principal ceiling is made with the same floor
// rectangles as the physics slab, including both edges of every landing.
function ceiling(b,z0,z1,left,right){
 const cut=[-4.25,-2.25,-1.71,-1.6,-1.42,-1.23,-.79,0,.79,1.23,1.42,1.6,1.71,2.25,4.25];
 const height=x=>HEAD-.018-.19*Math.pow(Math.min(1,Math.abs(x)/2.6),2);
 for(let j=1;j<cut.length;j++){
  const x=Math.max(cut[j-1],left),u=Math.min(cut[j],right);if(x>=u)continue;
  const y=height(x),v=height(u),d=Math.abs((cut[j-1]+cut[j])/2);
  const vent=d>1.6&&d<1.71,guide=d>1.42&&d<1.6;
  const h=(u-x),len=z1-z0,mid=(z0+z1)/2;
  b.face(vent?'vent':guide?'shell':'china',[[x,y,z0],[u,v,z0],[u,v,z1],[x,y,z1]],{power:vent?.84:1});
  if(guide)b.flat('spark',(x+u)/2,Math.min(y,v)-.009,mid,h*.52,len,{pass:'lit',color:b.light.trim,power:late(b)?.002:b.light.lamp});
  if(d<1.41){
   b.face('edge',[[x,y-.001,z0],[u,v-.001,z0],[u,v-.001,z0+.011],[x,y-.001,z0+.011]]);
   if(d<.8&&len>.8&&h>.4)b.detail().flat('edge',u-.012,Math.min(y,v)-.002,mid,.009,len);
  }
 }
}
function floor(b,z0,z1,left,right,y){
 const upper=y>0,mid=(z0+z1)/2,bar=upper&&mid< -18.5,dining=upper&&mid>15.2;
 const media=!upper&&mid<0&&mid> -12.4,foyer=!upper&&mid< -26;
 const service=upper&&mid>=-7.5&&mid<7.5||!upper&&mid>=0&&mid<7.5;
 const stone=service||foyer||mid>28;
 const finish=stone?'stone':media?'weave':bar||dining?'walnut':upper?'rug':'carpet';
 const cuts=[-4.25,-3.35,-2.51,-2.41,-1.72,-1.01,-.92,0,.92,1.01,1.72,2.41,2.51,3.35,4.25];
 for(let j=1;j<cuts.length;j++){
  const a=Math.max(left,cuts[j-1]),e=Math.min(right,cuts[j]);if(a>=e)continue;
  const x=(a+e)/2,w=e-a,d=z1-z0,p=Math.abs(x);
  const tile=w<.12&&p<2.55&&!stone&&!media&&!bar&&!dining?'satin':finish;
  const planks=tile==='walnut'?3:1;
  for(let k=0;k<planks;k++){
   const shade=.98-.04*((j+Math.floor(mid)+k+79)%3)-.096*Math.max(0,p-2.45);
   b.flat(tile,a+w*(k+.5)/planks,0,mid,w/planks+.001,d+.001,{power:shade});
   if(planks>1)b.flat('ink',a+w*k/planks,.0012,mid,.005,d,{power:.54});
  }
  if(stone){
   b.flat('edge',a,.0014,mid,.007,d);b.flat('edge',x,.0014,z0,w,.008);
  }
 }
 for(const s of sides){
  const x=s*1.72;if(x-.044<left||x+.044>right)continue;
  if(z1-z0>.29){
   b.flat('edge',x,.003,mid,.074,z1-z0);
   const power=late(b)?.85:b.mode==='night'?.58:.33;
   b.flat('spark',x,.004,mid,.024,z1-z0-.064,{pass:'lit',power,color:emergency});
   b.wash(x,.001,mid,.45,(z1-z0)*1.85,emergency,late(b)?.104:.036);
  }
 }
 if(b.mode==='dawn'){
  // Static oblique light pools with soft edges only where the floor exists.
  const offset=pitch/2+4.66*.27,origin=Math.round((mid-offset)/pitch)*pitch+offset;
  if(left<=-1.59&&right>=2.44&&origin>=z0&&origin<z1){
   const sun=b.at(.46,.012,origin,-.265);
   sun.wash(0,0,0,3.66,1.02,0xffaa4b,.51);
   sun.wash(.03,.001,0,2.92,.64,0xffc479,.41);
  }
 }
}
function ladder(b,{x,z,dir}){
 const f=b.at(x,0,z,dir>0?0:PI),n=22,rise=DECK/n,step=RUN/n;
 for(let i=0;i<n;i++){
  const dz=-RUN/2+(i+.5)*step,y=(i+.5)*rise;
  f.flat('tread',0,y,dz,HALF*2,step+.002);
  f.front('walnut',0,y-rise/2,dz-step/2,HALF*2,rise+.005);
  f.flat('nickel',0,y+.002,dz-step/2+.018,HALF*2,.036);
  for(const s of sides)f.led(s*.795,y-.046,dz-step/2-.003,.126,.018,0xffd197,late(f)?.31:.8);
 }
 for(const s of sides){
  const u=s*HALF;
  f.box('walnut',u,DECK/2,0,.097,DECK,RUN,{base:true});
  // Solid privacy panels keep the bullet silhouette equal to the path wall.
  for(let j=0;j<5;j++){
   const dz=(j-2)*RUN/5;
   f.box(j%2?'shell':'china',u,1.855,dz,.112,3.29,RUN/5-.019);
   f.box('navy',u,DECK+.479,dz,.087,.959,RUN/5-.013);
   f.box('gold',u,DECK+.47,dz-RUN/10,.105,.975,.026);
  }
  f.box('gold',u,1.1,0,.12,.036,RUN);
  f.box('nickel',u,DECK+.921,0,.125,.052,RUN);
  f.round('oak',u,DECK+.994,0,.141,.087,RUN+.035,.061);
  f.box('spark',u,DECK+.843,0,.094,.018,RUN,{pass:'lit',color:f.light.trim,power:late(f)?.21:.64});
  const incline=f.at(u*.861,.882+DECK/2,0,0,-Math.atan(DECK/RUN));
  incline.round('oak',0,0,0,.105,.092,Math.hypot(RUN,DECK),.046);
  incline.box('gold',0,-.058,0,.07,.026,Math.hypot(RUN,DECK));
  for(let i=0;i<8;i++){
   const t=(i+.35)/8;
   f.box('nickel',s*.899,t*DECK+.747,(t-.5)*RUN,.112,.17,.039);
  }
 }
 f.box('navy',0,DECK+.48,-RUN/2,HALF*2,.96,.103);
 f.round('oak',0,DECK+.978,-RUN/2,HALF*2+.09,.09,.145,.05);
 f.box('edge',0,DECK-.341,-RUN/2,HALF*2,.682,.105);
 f.front('walnut',0,DECK-rise*.25,RUN/2,HALF*2,rise*.5+.003);
 const sign=f.at(0,DECK+.54,-RUN/2-.056,PI);
 sign.front('zone',0,0,0,.74,.48,{pass:'lit',power:late(f)?.25:.76});
 f.at(0,DECK-.49,-RUN/2-.055,PI).front('zone',0,0,0,.77,.43,{pass:'lit',power:.68});
}
export function fuselage(l,get,preview){
 for(const y of [0,DECK]){
  if(preview&&!y)continue;
  for(let i=0;i<50;i++){
   const z=-34+(i+.5)*pitch;if(preview&&z> -17)break;
   const b=get(y,z);
   for(const s of sides)panels(b,z,s,i,!!y);
   if([6,17,31,39,46].includes(i)&&!l.flights.some(f=>Math.abs(f.z-z)<3.55)){
    const overhead=b.at(0,3.412,z);
    overhead.round('shell',0,0,0,1.294,.331,.193,.079);
    for(const s of sides){
     const sign=overhead.at(0,-.041,0,s<0?PI:0);
     sign.front(i===17||i===39?'exit':'call',0,0,.099,1.056,.188,{pass:'lit',power:(i===17||i===39)?.77:late(b)?.015:.56});
    }
   }
   if(y)ceiling(b,z-pitch/2,z+pitch/2,-4.25,4.25);
  }
  for(const s of sides){
   if(preview&&s>0)continue;
   const b=get(y,s*33.9).at(0,0,s*33.995,s>0?PI:0);
   b.front('stripe',0,1.75,0,5.7,3.52);
   b.front('ink',0,2.796,.026,2.46,.49);b.front('sign',0,2.8,.033,1.82,.457,{pass:'lit',power:late(b)?.04:.78});
   b.front('exit',0,3.17,.038,.76,.228,{pass:'lit',power:.88});
   b.detail().front(null,0,3.12,.042,1.7,.64,{pass:'aura',power:.105,color:emergency});
  }
 }
 for(const {x,y,z,w,d}of l.floors){
  const segments=Math.ceil(d/1.36);
  for(let j=0;j<segments;j++){
   const a=z-d/2+j*d/segments,e=a+d/segments;
   if(preview&&(!y||a> -17))continue;
   floor(get(y,(a+e)/2),a,e,x-w/2,x+w/2,y);
   if(y&&!preview)ceiling(get(0,(a+e)/2),a,e,x-w/2,x+w/2);
  }
 }
 for(const f of l.flights)if(!preview||f.z<0)ladder(get(-1,f.z),f);
}
