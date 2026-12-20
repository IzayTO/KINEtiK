import * as T from './three.module.min.js';
import {finishing} from './galaxy-finish.js';
import {randomStream} from './navigation.js';
// One clamped industrial atlas with gutters. Basalt has its own seamless world-space UVs.
export const tile={white:0,alloy:1,slab:2,wall:3,vent:4,glass:5,tread:6,edge:7,
 cargo:8,case:9,cabinet:10,lcd:11,reactor:12,grille:13,warm:14,guide:15,
 sign:16,number:24,deck:32,gate:33,shutter:34,strip:35,seal:36,science:37,med:38,warning:39,
 wire:40,board:41,drill:42,light:43,foil:44,steel:45,ceiling:53,fan:54,fuse:55,hub:56,research:57};
const codes=['GRAVITY LAB','DEEP FIELD','LOGISTICS','ENERGY','UPLINK','HAVEN','MINING'];
export function surfaceAtlas(level){
 const A=document.createElement('canvas');A.width=A.height=2048;
 const c=A.getContext('2d'),rng=randomStream(922),pi=Math.PI;
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
 function grad(colors,v=true){
  const g=c.createLinearGradient(0,0,v?0:256,v?256:0);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
 }
 function text(s,x,y,size,color='#eaf7ff',w=222){
  c.font='800 '+size+'px Arial, sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y,w);
 }
 function path(d,color,w=2){
  c.beginPath();for(const [x,y] of d)c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=w;c.stroke();
 }
 function circle(x,y,r,color,w=0){
  c.beginPath();c.arc(x,y,r,0,2*pi);if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke();}
  else{c.fillStyle=color;c.fill();}
 }
 function rivets(k=16){
  for(const x of [k,256-k])for(const y of [k,256-k]){circle(x,y+1,4,'#ffffff65');circle(x,y,4,'#192330');circle(x,y,2.5,'#85939c');rect(x-2,y,4,1,'#141b23');}
 }
 function stroke(x,y,w,h,color,l=2){c.lineWidth=l;c.strokeStyle=color;c.strokeRect(x,y,w,h);}
 const metal=grad(['#6c727c','#cbd3d8','#919da9','#7b8590','#ced4df','#8795a3'],false);
 const enamel=grad(['#50595d','#919a9b','#a0a6a5','#818889','#565e62']);
 const draw=finishing({c,rect,grad,circle,path,text,stroke,rivets});
 for(let id=0;id<64;id++){
  c.save();c.translate(id%8*256,Math.floor(id/8)*256);c.beginPath();c.rect(0,0,256,256);c.clip();
  if(draw(id)){c.restore();continue;}
  rect(0,0,256,256,id===0?'#ffffff':enamel);
  if([2,6,10,34,44].includes(id)){
   for(let j=0;j<480;j++)rect(0,rng()*256,256,.75,rng()<.5?'#ffffff0d':'#11202d12');
   for(let j=0;j<4100;j++)rect(rng()*256,rng()*256,1.1,1.1,rng()<.5?'#ffffff20':'#1e2a3a20');
   stroke(8,8,240,240,'#202a38',5);stroke(12,12,232,232,'#ffffffac',2);
  }
  if(id===2){
   for(let j=0;j<12;j++)rect(25+j*18,22,10,3,'#1721318c');
   for(const y of [16,232])rect(96,y,64,6,'#283447');
   for(const k of [0,1])path([[15,60+118*k],[42,38+118*k],[78,38+118*k]],'#121e3244',2);
   rivets(22);
  }
  if(id===44){
   path([[7,55],[61,55],[75,39],[185,39],[204,55],[250,55]],'#465567',4);
   path([[7,58],[61,58],[75,42],[185,42],[204,58],[250,58]],'#e0edf5');
   rect(16,197,225,33,'#273443');rect(21,201,215,4,'#5e6f7d');
   for(let j=0;j<11;j++)rect(25+j*7,211,4,12,'#071322');
   for(let j=0;j<9;j++){rect(15+25*j,74,22,98,metal);stroke(15+25*j,74,22,98,'#203041');}
   rivets(21);
  }
  if(id===4||id===13){
   rect(8,8,240,240,'#121a23');
   for(let j=0;j<16;j++){
    rect(13,13+j*14.5,230,7,'#566273');rect(13,13+j*14.5,230,2,'#b1bac1');
    if(id===13)rect(16+j*14,13,3,229,'#939fad');
   }
   rivets(14);
  }
  if(id===6||id===42){
   rect(4,4,248,248,'#31405399');
   for(let y=15;y<240;y+=12)for(let x=16;x<244;x+=12){
    const d=(x+y-31)%24?4:-4;path([[x-4,y+d],[x+4,y-d]],'#26313e',4);path([[x-4,y+d-2],[x+4,y-d-2]],'#c5cdd9',2);
   }
   for(const y of [16,224]){
    rect(11,y,234,15,'#383e40');rect(11,y,234,3,'#a5a8a3');
    for(let j=0;j<18;j++)rect(24+j*12,y+6,6,5,j%6===0?'#dab06d':'#171c20');
   }
   rivets();
  }
  if(id===7||id===39){
   rect(0,0,256,256,'#f6b45f');for(let x=-300;x<300;x+=64)path([[x,0],[x+220,256]],'#1b2634',24);
   for(const y of [10,242])rect(0,y,256,4,'#364457');
  }
  if(id===36||id===38){
   rect(24,30,208,194,'#36465a');stroke(24,30,208,194,'#182332',8);
   for(const y of [49,194]){rect(65,y,126,14,'#111924');rect(74,y+2,108,4,'#8698a9');}
   if(id===38){rect(109,79,38,98,'#e07b51');rect(79,109,98,38,'#e07b51');}
   else {text('K / 09',128,139,42);for(let j=0;j<5;j++)rect(81+j*20,157,13,6,'#e7aa64');}
   rivets();
  }
  if(id===10||id===12||id===41){
   rect(9,9,238,238,'#202e3e');
   for(let j=0;j<6;j++){
    const y=16+j*38;rect(13,y,230,34,'#485364');rect(21,y+3,142,27,'#101c29');
    for(let i=0;i<16;i++)rect(26+8*i,y+6,2.5,20,'#3d4f60');
    for(let i=0;i<4;i++)circle(178+i*16,y+16,3,(i+2*j)%3?'#88cdc9':'#ffd188');
   }
   if(id===12){rect(84,5,88,246,'#161e2a');for(let j=0;j<9;j++)rect(97,16+j*26,62,15,'#cdeafc');}
  }
  if(id===11||id===37){
   rect(0,0,256,256,'#0d192a');
   for(let j=0;j<12;j++){rect(0,j*23,256,1,'#3d5872');rect(j*23,0,1,256,'#3d5872');}
   for(let j=0;j<5;j++)circle(102,116,14+j*15,'#659cc3',1);
   for(let j=0;j<72;j++)circle(32+142*rng(),45+148*rng(),rng()*2,'#c7f5ff');
   text(id===11?'VECTOR / 07':'M 31    +41°',91,32,17,'#acebff');
   for(let j=0;j<22;j++)rect(189,33+8*j,8+rng()*50,3,j%6?'#82b4d3':'#ffd38c');
   for(let j=0;j<43;j++)rect(20+j*5,230,3,-rng()*24,'#6ac0cd');
   path([[40,174],[151,91],[83,64],[100,164]],'#ffd796',2);
  }
  if(id===14||id===15||id===35||id===43){
   const hot=id===14||id===35;
   rect(0,0,256,256,grad(hot?['#a45224','#ffbd63','#ffefd4','#ffbf71','#b05a32']:['#396789','#84bfee','#effeff','#94ccff','#4875a0']));
   if(id===35)for(let i=0;i<8;i++)rect(i*32,0,4,256,'#25181390');
  }
  if(id>=16&&id<30){
   const k=(id-16)%8,r=level.islands[k];
   rect(0,0,256,256,'#1b293b');stroke(9,9,238,238,'#617488',2);
   rect(17,18,222,8,'#ffc16d');rect(16,29,38,3,'#fff4dc');
   if(id<24&&r){
    text('0'+r.id,126,123,104);text(r.name,128,173,35);text(codes[k],128,210,16,'#9fbed6');
   }else text('0'+(k+1),128,183,157);
   for(let j=0;j<14;j++)rect(18+j*16,226,11,4,'#8dabc4');
  }
  if(id===30){rect(0,0,256,256,'#1b293b');text('07',128,183,157);}
  if(id===33||id===34){
   for(let i=0;i<12;i++){rect(9,i*20+10,238,14,'#253445');rect(9,i*20+10,238,4,'#52657a');}
   if(id===33){rect(22,35,212,182,'#1b2738');text('MAG',128,111,72);text('TRANSIT',128,162,39,'#efba80');}
  }
  if(id===40)rect(0,0,256,256,grad(['#55463f','#fff0c2','#ffbe78','#ce8650','#3c322b']));
  c.restore();
 }
 const atlas=new T.CanvasTexture(A);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=2;
 const rockCanvas=document.createElement('canvas');rockCanvas.width=rockCanvas.height=512;
 const ctx=rockCanvas.getContext('2d'),img=ctx.createImageData(512,512),data=img.data;
 const field=Float32Array.from({length:65536},rng);
 function noise(x,y,n){
  x*=n;y*=n;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
  const sample=(u,v)=>field[((u&n-1)<<8)+(v&n-1)];
  return (1-b)*((1-a)*sample(i,j)+a*sample(i+1,j))+b*((1-a)*sample(i,j+1)+a*sample(i+1,j+1))-.5;
 }
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
  const x=i/512,y=j/512,k=(i+j*512)*4,m=noise(x,y,8)*.54+noise(x,y,32)*.25+noise(x,y,128)*.12;
  // Seamless, folded bedding distorted by two scales of faulting. Light and
  // dark lips on adjacent sides of each split give it relief at grazing angles.
  const a=noise(x+.08*m,y+.13*m,4),b=noise(x+.04*m,y+.08*m,16);
  const grain=noise(x,y,64),chips=noise(x,y,256),salt=rng();
  const cut=b-.28*a+.046*grain+.018*chips;
  const seam=Math.max(0,1-Math.abs(cut)*31),lip=Math.max(0,1-Math.abs(cut-.044)*34);
  const bed=2*pi*(2*x+9*y+.89*a+1.21*m+.16*grain),band=Math.sin(bed);
  const quartz=Math.max(0,1-Math.abs(a+.27*m-.065+grain*.03)*51);
  const strata=band*9+Math.cos(3*bed)*4+Math.min(0,band+.69)*33;
  const v=136+63*m+46*a+24*b+grain*35+chips*41+(salt-.5)*24+strata-54*seam+31*lip+42*quartz+(salt>.995?65:0);
  data[k]=v*.93+21*a+18*quartz;data[k+1]=v*.96+4*b;data[k+2]=v+12*m-19*quartz;data[k+3]=255;
 }
 ctx.putImageData(img,0,0);
 const stone=new T.CanvasTexture(rockCanvas);stone.wrapS=stone.wrapT=T.RepeatWrapping;stone.colorSpace=T.SRGBColorSpace;stone.anisotropy=2;
 return {atlas,stone};
}
