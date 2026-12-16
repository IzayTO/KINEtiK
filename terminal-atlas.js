// A single bilingual wayfinding atlas shared by the apron, concourse and fleet.
// The first four cells are printed directly onto the aircraft's curved skin.
import * as T from './three.module.min.js';
export const A=Object.freeze({air:0,reg1:1,reg2:2,fin:3,terminal:4,out:5,in:6,gate:7,
 check:8,bags:11,desk:12,snack:13,info:14,exit:15,hangar:16,tower:17,cargo:18,
 stand1:19,stand2:20,uld:21,service:27,lounge:28,apron:29,towerID:30,office:31});
const navy='#102435',white='#f3f5f0',gold='#ffd24a',orange='#ef7132',ice='#bfe4f1';
export function wayfinding(){
 const width=1536,height=1024;
 if(typeof document==='undefined'){
  const map=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);map.needsUpdate=true;return map;
 }
 const page=document.createElement('canvas');page.width=width;page.height=height;
 const g=page.getContext('2d',{alpha:true});
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
 function row(id,color=navy){
  g.setTransform(1,0,0,1,(id%4)*384,Math.floor(id/4)*128);
  if(color)rect(0,0,384,128,color);
 }
 function text(str,x,y,px,color=white,w=368,font='bold',family='Arial, sans-serif'){
  g.fillStyle=color;g.font=font+' '+px+'px '+family;g.fillText(str,x,y,w);
 }
 function mark(x,y,h,color){
  g.fillStyle=color;
  for(let i=0;i<3;i++){
   const u=x+i*h*.29;
   g.beginPath();g.moveTo(u,y+h);g.lineTo(u+h*.49,y+h*i*.16);g.lineTo(u+h*.73,y+h*i*.16);
   g.lineTo(u+h*.24,y+h);g.closePath();g.fill();
  }
 }
 row(0,null);mark(14,24,77,orange);text('Kínea',113,94,89,navy,248,'italic 800');
 for(let i=0;i<2;i++){row(1+i,null);text(i?'KN–072':'KN–109',14,92,76,navy,345);}
 row(3,null);mark(58,10,107,white);text('K',190,104,116,white,124,'italic 800');
 function direction(id,tag,es,en,color=gold){
  row(id);rect(10,9,5,110,color);rect(25,20,85,88,color);
  text(tag,34,85,57,navy,69);text(es,126,60,37,white,242);text(en,127,94,22,ice,243,'500');
 }
 direction(4,'09','TERMINAL','AERÓDROMO 12');
 direction(7,'12','EMBARQUE','BOARDING   /   GATE');
 for(let i=0;i<3;i++)direction(8+i,'0'+(i+1),'Kínea   /   AIR','DOCUMENTACIÓN   •   CHECK-IN',ice);
 direction(11,'01','EQUIPAJE','BAGGAGE CLAIM');
 direction(15,'↑','SALIDA','EXIT   /   TRANSPORT','#80d9b5');
 direction(16,'02','HANGAR','MANTENIMIENTO   /   SERVICE',orange);
 direction(17,'04','CONTROL','TOWER   /   STAFF ONLY',ice);
 direction(18,'03','CARGA','AIR CARGO   /   RAMP');
 direction(27,'↗','SERVICIO','SERVICE ROAD   •   15');
 direction(28,'→','SALIDAS','DEPARTURES   /   GATES');
 direction(29,'05','PLATAFORMA','APRON   /   RESTRICTED',orange);
 direction(31,'i','INFORMACIÓN','INFORMATION',ice);
 for(let i=0;i<2;i++){
  row(5+i,'#091b29');rect(7,6,370,27,'#20445c');
  text(i?'LLEGADAS  /  Arrivals':'SALIDAS  /  Departures',14,26,19,gold,284);
  text('16:25',314,26,18,white,55,'700','monospace');
  const flights=i?['15:35  KN 441   PUERTO AZUL','15:50  KN 318   RÍO NORTE','16:10  KN 027   COSTA SUR','16:25  KN 095   BAHÍA SOL']:
   ['16:30  KN 109   ISLA BRISA','16:50  KN 072   BAHÍA SOL','17:05  KN 288   LAS PALMAS','17:20  KN 131   VALLE ALTO'];
  for(let j=0;j<4;j++){
   if(j%2===0)rect(7,35+j*21,370,21,'#152d40');
   text(flights[j],12,51+j*21,15,white,264,'bold','monospace');
   text(i?(j===3?'EN HORA':'EN TIERRA'):(j<2?'EN ESPERA':'A TIEMPO'),280,51+j*21,14,!i&&j<2?gold:'#83daba',88);
  }
 }
 row(12,'#163345');mark(23,17,50,orange);text('Kínea   /   09',105,58,42,white,251);
 rect(19,79,343,2,ice);text('DOCUMENTACIÓN     •     CHECK-IN',22,108,18,ice,335);
 row(13,'#163341');rect(8,8,368,28,orange);text('CAFÉ     /     SNACKS',24,29,19,white,332);
 for(let y=0;y<3;y++){
  for(let x=0;x<8;x++)rect(20+x*39,45+y*25,25,17,[gold,ice,'#dd6940','#85c098','#efe8df'][(x*7+y)%5]);
  rect(13,64+y*25,320,3,'#7f97a0');
 }
 rect(342,45,23,33,ice);rect(342,85,23,9,orange);
 row(14);text('i',30,97,94,ice,58);text('09   /   CONEXIONES',97,41,23,gold,266);
 for(let j=0;j<4;j++)rect(96,57+j*15,242-j*23,5,j===2?orange:ice);
 for(const [i,t] of [[19,'C 11'],[20,'C 12'],[30,'T 09']]){
  row(i,i===30?navy:gold);rect(8,8,368,112,navy);text(t,44,103,106,i===30?white:gold,295);
 }
 for(let i=0;i<6;i++){
  row(21+i,'#e6e8df');rect(8,8,368,31,navy);text('KÍNEA  /  CARGO      •      T09',18,31,21,white,344);
  text('AKE  '+(6201+137*i)+'  KN',17,78,36,navy,346,'bold','monospace');
  let x=18;while(x<266){const w=1+(x*3%7);rect(x,88,w,27,navy);x+=w+2+(x%3);}
  text('↑  ↑',289,113,33,navy,73);
 }
 const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=2;map.needsUpdate=true;return map;
}
