// One sRGB sheet shared by the whole cabin. All lettering is rasterised once.
// The small inset leaves a gutter around each finish for trilinear filtering.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';

const grid=[
 'china','shell','edge','nickel','gold','walnut','oak','stone',
 'rug','carpet','weave','leather','bone','cocoa','ink','tread',
 'pillow','navy','seam','tray','pocket','bin','psu','vent',
 'monitor','galley','oven','panel','beverage','safety','mirror','seat',
 'exit','wc','sign','emblem','bar','zone','door','directory',
 'mag','book','fabric','steel','glass','bottle','mute','satin',
 'screen',null,'plate','coffee','sink','marble','stripe','black',
 'numbers','call','flight','latch','label','bath','caramel','spark'
];
export const uv={};
grid.forEach((k,i)=>{
 if(k)uv[k]=[(i%8*256+5)/2048,1-(Math.floor(i/8)*256+251)/2048,(k==='screen'?502:246)/2048,246/2048];
});
for(let i=0;i<16;i++){
 const [u,v,w,h]=uv.numbers;
 uv['n'+i]=[u+w*(i%4)/4,v+h*(3-Math.floor(i/4))/4,w/4,h/4];
}
function sheet(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true});
}
function wrap(c){
 const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;t.minFilter=T.LinearMipMapLinearFilter;return t;
}
const tau=Math.PI*2;
export function cabinAtlas(){
 const c=sheet(2048,2048),r=randomStream(73491);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const line=(x,y,u,v,color='#242836',w=1)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
 const circle=(x,y,a,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,a,0,tau);c.fill();};
 const fade=(stops,vertical=true,w=256,h=256)=>{
  const g=c.createLinearGradient(0,0,vertical?0:w,vertical?h:0);
  stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
  rect(0,0,w,h,g);
 };
 const label=(s,y=135,size=26,color='#fbedd0',x=128,max=222,font='700')=>{
  c.fillStyle=color;c.textAlign='center';c.font=font+' '+size+'px Arial,sans-serif';c.fillText(s,x,y,max);
 };
 function inset(x,y,w,h,a,b){rect(x,y,w,h,a);rect(x+3,y+3,w-6,h-6,b);}
 function badge(x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);
  for(let i=0;i<3;i++){
   c.fillStyle=['#ffe4b3','#e0ab71','#a4714d'][i];c.beginPath();
   c.moveTo(-55+i*17,18);c.lineTo(-16+i*17,-22);c.lineTo(-2+i*17,-22);c.lineTo(-32+i*17,18);c.fill();
  }c.restore();
 }
 function tile(name,colors,noise=0,style=''){
  const i=grid.indexOf(name);
  c.setTransform(1,0,0,1,(i%8)*256,Math.floor(i/8)*256);
  const w=name==='screen'?512:256;
  fade(colors,true,w);
  if(noise){
   const x=i%8*256,y=Math.floor(i/8)*256,im=c.getImageData(x,y,256,256),a=im.data;
   for(let v=0;v<256;v++){
    const streak=(r()-.5)*noise;
    for(let u=0;u<256;u++){
     const index=4*(v*256+u);
     let n=noise*(r()-.5);
     if(style==='brushed')n=n*.45+streak*.57;
     if(style==='cloth')n+=((u+v*2)%5<2?4:-3)+(v%3-1)*2+((u+Math.floor(v/8)*4)%16<3?3:-1);
     if(style==='wood'){
      const q=v+Math.sin(u*.022+v*.044)*3+Math.sin(u*.052+v*.15)*.65;
      n+=streak*.4+Math.sin(q*.8)*4+Math.sin(q*1.88)*2+Math.cos(q*.135)*6;
     }
     if(style==='stone'){const k=Math.sin((u+v*.53+4*Math.sin(v*.14))*.061+Math.sin(.028*v)*2.3);n-=Math.pow(Math.abs(k),40)*(r()*11+4);}
     for(let j=0;j<3;j++)a[index+j]+=n;
    }
   }
   c.putImageData(im,x,y);
  }
 }
 const seam=(x,color)=>{
  rect(x-3,0,4,256,'#160a0638');rect(x+1,0,2,256,'#ffffed2d');
  for(let y=1;y<256;y+=8){rect(x-6,y,1.6,5,color);rect(x+5,y,1.6,5,color);}
 };
 tile('china',['#f8f6ef','#e7e4dd','#ebe9df','#d9d7cf'],6);
 tile('shell',['#b8bbc0','#e6e2da','#f7f4ea','#dddcd7','#bcbfc2'],6);
 tile('edge',['#3f484e','#8c9193','#b0aeab','#7d8184','#454f5a'],10,'brushed');
 tile('nickel',['#626f7c','#f3f3ef','#acb4bc','#788595','#e8e9e6','#88919a'],16,'brushed');
 tile('steel',['#a5afb7','#c9ced0','#dcdcdc','#a0acb3','#85919f'],12,'brushed');
 tile('gold',['#925633','#eac08b','#ffe1a7','#b88051','#dba666','#9b6b41'],12,'brushed');
 tile('walnut',['#493026','#744e37','#604331','#80553b','#472e25'],14,'wood');
 tile('oak',['#946548','#b48660','#956443','#8b5942'],14,'wood');
 tile('stone',['#cabfb3','#f0e8de','#e4ddd1','#d8cec4'],10,'stone');
 tile('marble',['#242832','#41404a','#282536'],11,'stone');
 tile('tread',['#363639','#494844','#353538'],19,'cloth');
 for(let y=0;y<256;y+=14){rect(0,y,256,3,'#13171b');rect(0,y+4,256,2,'#817d74');}
 for(const [key,col] of [['rug','#675449'],['carpet','#283950'],['weave','#354b6a'],['pillow','#d3c7b6'],['fabric','#655e60']]){
  tile(key,[col,col],key==='pillow'?16:24,'cloth');
  if(key==='weave'||key==='pillow'){seam(22,'#ffecca8c');seam(234,'#ffecca8c');}
  if(key==='carpet'||key==='rug'){
   for(let j=-3;j<17;j++)for(let i=-1;i<9;i++){
    const x=i*32,y=j*16;line(x,y,x+16,y+9,'#ffeab124',1.2);line(x+16,y+9,x+32,y,'#ffeab124',1.2);
   }
  }
 }
 for(const [name,a,b] of [['leather','#976a50','#ca9067'],['bone','#b09c86','#e1cfb9'],['cocoa','#362420','#604639'],['navy','#152436','#344963'],['caramel','#8c4e2f','#b9794e']]){
  tile(name,[a,b,b,b,a],12);
  seam(17,'#fbe6c796');seam(239,'#fbe6c796');
  if(name==='bone'||name==='leather')for(let i=-7;i<9;i++)for(const s of [-1,1])line(i*32,0,i*32+s*256,256,'#44200d27',1.5);
 }
 tile('seam',['#505864','#828895','#535863'],10);seam(128,'#ffffff6c');
 tile('ink',['#16202a','#233043','#101926'],9);
 tile('black',['#111b24','#28323b','#10141a'],8);
 tile('satin',['#a68c76','#ebd5b6','#ab9277'],9,'brushed');
 tile('glass',['#405261','#a2bfca','#c4dce4','#748fa2','#324459'],4);
 tile('bottle',['#152426','#2e544a','#6c865d','#273e35','#122e2b'],6);
 tile('mute',['#6d727d','#aab1b7','#818790'],6);
 tile('spark',['#eaf3f7','#fffef4']);
 tile('stripe',['#6d4c38','#a67752','#976444'],11,'wood');
 for(let x=5;x<256;x+=14){rect(x,0,3,256,'#35231c');rect(x+3,0,2,256,'#d7ad793f');}
 tile('tray',['#b8bec3','#e4e3dc','#c1c2c2'],6);
 inset(96,8,64,27,'#7a838a','#a8afb3');rect(102,13,52,10,'#43464d');
 label('STOW FOR TAKEOFF',204,12,'#626873');label('AND LANDING',220,11,'#626873');
 tile('pocket',['#1a293a','#344659','#152134'],17,'cloth');rect(0,16,256,6,'#9b8461');
 for(let x=0;x<256;x+=12)line(x,4,x+6,4,'#fff8d5',2);
 tile('bin',['#bababa','#eae6de','#f5f1e7','#d4d2cd','#aaaeb0'],6);
 inset(89,181,78,32,'#92979a','#515963');rect(94,184,68,15,'#cacccd');rect(99,186,55,4,'#fefef4');
 label('LIFT',172,12,'#70787e');rect(6,6,2,244,'#5a606955');rect(249,6,2,244,'#ffffff89');
 tile('psu',['#b2b6b8','#ece9df','#c3c6c8'],6);
 for(const x of [52,128,204]){
  for(const [a,t] of [[31,'#8d9193'],[28,'#e0ddda'],[23,'#50565e'],[17,'#2f373b'],[11,'#b3b6b6']])circle(x,69,a,t);
  for(let j=-2;j<=2;j++)line(x-9,69+j*3,x+9,69+j*3,'#222b36',1.6);
  circle(x,151,23,'#909090');circle(x,151,19,'#fffcdf');
  circle(x-11,207,8,'#657c91');circle(x+11,207,8,'#db995d');
 }
 tile('vent',['#7f8c96','#a8b0b9','#707986'],6);
 for(let i=12;i<246;i+=14){rect(12,i,232,8,'#252f3d');rect(12,i+8,232,2,'#ccd3d6');}
 tile('oven',['#a7b0b7','#c3cbd0','#959ea7'],8,'brushed');
 inset(15,17,226,63,'#d8dfe4','#23303c');rect(28,34,73,26,'#4e6d72');label('180°',55,21,'#c5f5e9',65);
 for(const x of [156,203]){circle(x,48,17,'#929aa0');circle(x,48,12,'#5c6264');line(x,48,x+3,38,'#f9f4d7',3);}
 inset(14,90,228,144,'#646d76','#24313c');for(let j=129;j<220;j+=25)rect(26,j,204,3,'#9caab0');
 rect(28,96,200,14,'#bfc8cb');
 tile('galley',['#929da9','#d2d8da','#c7ccce','#99a4ac'],10,'brushed');
 inset(19,22,218,213,'#677481','#abb5bf');inset(36,44,62,28,'#59626e','#343c43');label('G 09',63,14,'#d7e4ed',67);
 for(const x of [42,193])inset(x,188,25,26,'#68727c','#dadedc');
 inset(95,94,66,60,'#5b6168','#c1c5c3');rect(109,116,39,11,'#475462');
 tile('panel',['#132231','#344555','#131e27'],6);
 for(let y=30;y<220;y+=38)for(let x=20;x<238;x+=30)inset(x,y,20,24,'#0d181b',r()<.2?'#97c3c5':'#687681');
 label('CABIN   /   SYS 09',242,12);
 tile('beverage',['#0d1417','#39515d','#182430']);
 for(let y=18;y<234;y+=55){
  for(let x=16;x<235;x+=25){const col=['#b9cbb4','#d99c60','#9e4651','#73a0af'][Math.floor(4*r())];
   rect(x,y+12,19,36,col);rect(x+4,y+5,11,13,col);rect(x+5,y,9,6,'#e7dcc7');rect(x+1,y+25,17,10,'#ffeed6');}
  rect(10,y+48,235,4,'#bbc7cb');
 }
 tile('safety',['#ede5d7','#e0e1df']);rect(4,6,248,50,'#b95130');label('SAFETY   /   09',39,24,'#fff');
 for(let i=0;i<4;i++){const x=20+i%2*115,y=70+85*Math.floor(i/2);inset(x,y,104,76,'#4d6886','#ebf0f1');circle(x+46,y+17,8,'#3b5374');line(x+46,y+27,x+51,y+51,'#345574',12);line(x+48,y+51,x+77,y+52,'#345574',10);line(x+33,y+11,x+35,y+60,'#c67b42',6);}
 tile('mirror',['#647788','#b2c8d1','#d2dce0','#8b98a4','#8998a1'],3);
 for(const x of [36,62,117,188])line(x,0,x-102,256,'#ffffff31',x===62?9:22);
 rect(10,33,236,5,'#fffbebaa');rect(0,209,256,21,'#d9c8b688');
 tile('seat',['#1a2937','#293e53']);badge(149,127,1.8);label('S T R A T O S',202,22);
 tile('exit',['#064a42','#218a72','#0b5146']);label('←   EXIT   →',133,61,'#edfff4');label('S A L I D A',190,27,'#eafffc');
 tile('wc',['#202738','#38465a']);circle(128,72,26,'#f9e6bf');rect(100,107,56,61,'#fae3ba');rect(108,166,15,32,'#fae3ba');rect(133,166,15,32,'#fae3ba');label('LAVATORY',230,21);
 tile('sign',['#172632','#2b3a4c']);label('S T R A T O S',137,37);label('09     /     CABIN',181,17,'#bcd2e9');
 tile('bar',['#3b2824','#180f11']);badge(139,72,.98);label('A L T I T U D',157,36);label('L O U N G E    •    0 9',201,14,'#dec6a3');
 tile('emblem',['#183145','#101827']);badge(154,106,1.78);label('S T R A T O S',200,22);
 tile('zone',['#141c2d','#39475b']);label('02   ↑   SUITES',110,32);label('01   ↓   CABIN',181,32);
 tile('door',['#adb4bd','#e6e4da','#c5cac7']);inset(28,12,200,230,'#80878c','#e8e7dd');
 rect(52,175,152,32,'#cbced2');line(61,190,165,190,'#943e37',4);label('OPEN    →',168,17,'#9d3838');label('EXIT',49,25,'#9b3b33');label('ARMED',223,11,'#4c515b');
 tile('directory',['#162d49','#244463','#111f2d']);label('S T R A T O S   / 09',35,19);rect(18,48,219,2,'#cc9954');
 ['02    ALTITUD BAR','02    BUSINESS','02    DINING','01    MEDIA','01    CABIN'].forEach((s,i)=>label(s,85+i*34,19,i<3?'#e3bf91':'#deefff'));
 tile('mag',['#e1bc86','#b27655','#21434a']);label('VIA',77,52);badge(136,162,1.45);label('JOURNAL   /   9',230,15);
 tile('book',['#1c3449','#607897']);label('FLIGHT',62,36);label('09',171,100);label('HIGH ABOVE',220,14);
 tile('plate',['#ded8cc','#fbf8f0']);circle(128,128,118,'#d5ab74');circle(128,128,115,'#fffbef');circle(128,128,88,'#d4cec4');circle(128,128,85,'#f9f8f5');
 tile('coffee',['#303e4a','#09121a']);label('CAFFÈ',45,22);for(const x of [68,129,190])circle(x,92,14,'#bad8d8');inset(44,124,168,105,'#82888b','#161d24');
 tile('sink',['#e7e3dc','#acb4bc','#fafaf8']);circle(128,128,38,'#a8b1b4');circle(128,128,28,'#6d7d88');
 tile('numbers',['#1b2b41','#1d334a']);for(let n=0;n<16;n++)label(String(n+1).padStart(2,'0'),49+Math.floor(n/4)*61,31,'#fcdfb3',36+n%4*61,50);
 tile('call',['#293340','#0f1620']);label('FASTEN   BELT',109,25);label('NO   SMOKING',175,24,'#ffae75');
 tile('flight',['#31485e','#1e2b39']);label('FLIGHT DECK',121,30);label('CREW ONLY',170,20,'#fabda1');
 tile('latch',['#565a5f','#353e45']);inset(42,64,172,128,'#323f46','#adb1b8');rect(69,94,117,44,'#444b50');
 tile('label',['#eee4c9','#e1cb9d']);badge(146,116,1.35);label('ALTITUD',198,25,'#573324');
 tile('bath',['#d4d1c9','#ece6de'],7,'stone');for(let x=0;x<256;x+=32)rect(x,0,1,256,'#b4aea3');
 // Original panoramic still: sunset above a layered alpine ridge and lake.
 for(const [name,w] of [['monitor',256],['screen',512]]){
  tile(name,['#16285c','#685287','#ff9b75','#ffeab4','#684665']);
  const g=c.createRadialGradient(w*.65,129,4,w*.65,129,113);g.addColorStop(0,'#fff5c8');g.addColorStop(1,'#ffa05b00');rect(0,0,w,242,g);
  circle(w*.65,119,14,'#fffbdc');
  for(let i=0;i<4;i++){
   let y=0;for(let x=0;x<w;x++){
    y=.95*y+(r()-.52)*6;
    const top=150+i*13+Math.sin(x*.038+i*1.8)*9-45*Math.pow(Math.cos(x*.006+1.15+i*.24),6)+y;
    rect(x,top,1,256-top,['#945879','#493c63','#2c3157','#191d3a'][i]);
    if(top<128)rect(x,top,1,r()*6,'#f5c6c186');
   }
  }
  for(let y=184;y<256;y++){
   rect(0,y,w,1,y<206?'#49527e':'#233155');
   for(let i=0;i<10;i++)rect(w*.65+(r()-.5)*(y-160)*2.2,y,r()*28,1,'#ffc38758');
  }
  if(name==='monitor'){rect(0,0,256,256,'#08183060');badge(135,61,.73);label('S T R A T O S',118,23);label('09   /   EN ROUTE',145,12);line(22,213,233,213,'#ffffffa8',2);circle(161,213,4,'#ffbd79');}
 }
 return wrap(c);
}

// Long, shallow views cropped to the oval panes. The horizon never moves.
export function horizon(mode,sunSide){
 const w=1024,h=256,c=sheet(w,h),r=randomStream(sunSide?308:731),im=c.createImageData(w,h),a=im.data;
 const seed=Float32Array.from({length:65536},()=>r());
 const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>Math.min(1,Math.max(0,x));
 const noise=(x,y)=>{
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const id=(j*256+i)&65535,dx=u*u*(3-2*u),dy=v*v*(3-2*v);
  return mix(mix(seed[id],seed[(id+1)&65535],dx),mix(seed[(id+256)&65535],seed[(id+257)&65535],dx),dy);
 };
 const night=mode==='night',dawn=mode==='dawn',wet=mode==='storm'||mode==='blackout';
 const [top,rim,floor,cloud]=night?[[3,8,24],[28,44,72],[9,18,38],[27,39,63]]:
  wet?[[14,20,37],[94,109,134],[26,35,53],[39,48,72]]:
  dawn?(sunSide?[[52,95,152],[255,172,83],[109,84,116],[255,208,152]]:
   [[49,83,131],[234,161,146],[67,67,95],[204,164,170]]):
  [[32,107,185],[204,234,250],[95,151,202],[255,254,250]];
 for(let y=0;y<h;y++){
  const t=y/h;
  for(let x=0;x<w;x++){
   const b=(y*w+x)*4,px=x/(wet?81:58),py=y/(wet?52:34);
   let n=0,k=.51;
   for(let f=1;f<=32;f*=2){n+=k*noise(px*f,py*f);k*=.5;}
   const edge=clamp((n-.62+(wet?.24:(t-.46)*.91))*4);
   const glint=dawn&&sunSide?Math.exp(-Math.abs(t-.495)*7)*(.51+.49*Math.cos(x*.006-3)):0;
   const shade=Math.max(0,.79-n)*(wet?48:78);
   for(let j=0;j<3;j++){
    let v=t<.5?mix(top[j],rim[j],t*2):mix(rim[j],floor[j],2*t-1);
    v=mix(v,cloud[j]+(wet?(.55-n)*86:-shade),edge);
    a[b+j]=v+glint*[68,56,24][j]+r()*3;
   }
   a[b+3]=255;
  }
 }
 c.putImageData(im,0,0);
 if(night)for(let i=0;i<176;i++){c.fillStyle='rgba(217,232,255,'+(.3+r()*.63)+')';c.fillRect(r()*w,r()*h*.6,1+r(),1+r());}
 if(dawn&&sunSide){
  const g=c.createRadialGradient(512,124,5,512,124,88);g.addColorStop(0,'#fffada');g.addColorStop(.21,'#ffe493c4');g.addColorStop(1,'#ffac5500');c.fillStyle=g;c.fillRect(410,24,204,200);
  c.fillStyle='#ffffef';c.beginPath();c.arc(512,124,10,0,tau);c.fill();
 }
 return wrap(c);
}
export function rainFilm(){
 const c=sheet(256,256),r=randomStream(239);
 for(let i=0;i<280;i++){
  const x=r()*256,y=r()*256,len=2+Math.pow(r(),4)*38;
  c.strokeStyle='rgba(183,212,239,'+(.16+r()*.35)+')';c.lineWidth=.55+r();
  for(const ox of [0,-256])for(const oy of [0,-256]){
   c.beginPath();c.moveTo(x+ox,y+oy);c.lineTo(x+ox+len*.82,y+oy+len);c.stroke();
  }
 }
 const t=wrap(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
export function falloff(){
 const c=sheet(96,96),g=c.createRadialGradient(48,48,2,48,48,48);
 g.addColorStop(0,'#ffffff');g.addColorStop(.5,'#ffffff9e');g.addColorStop(1,'#ffffff00');
 c.fillStyle=g;c.fillRect(0,0,96,96);return wrap(c);
}
