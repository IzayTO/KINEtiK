// DEEP SPACE · one set of surface plates, engraved hardware and instrumentation.
// All dimensions here are atlas pixels. The outer six pixels form a mip gutter.
import {randomStream} from './navigation.js';
export function finishing({c,rect,grad,circle,path,text,stroke,rivets}){
 const rnd=randomStream(62419),cold='#9ec0d1',gold='#e5b675',coal='#171d24';
 const satin=grad(['#444e56','#9ba5a8','#c7cbc6','#838d92','#6c7378','#929c9e','#555f66'],false);
 const rail=grad(['#333d44','#737e87','#a6aead','#717b81','#52595e','#939c9f','#485259']);
 function screw(x,y,r=4){
  circle(x,y+1.5,r+.9,'#ffffff84');circle(x,y,r+.8,'#25282b');
  circle(x,y-.3,r*.72,'#899293');
  path([[x-r*.48,y+r*.33],[x+r*.48,y-r*.33]],'#20252a',1.2);
 }
 function bevel(x,y,w,h,k=2){
  stroke(x+1,y+1.4,w,h,'#f6f5df88',k+1);
  stroke(x,y,w,h,'#131b22e0',k);
  path([[x+k,y+h-k],[x+k,y+k],[x+w-k,y+k]],'#0007134d',k);
 }
 function serial(x,y,w,h,label){
  rect(x,y,w,h,'#d5d4c9');rect(x,y,w,3,'#bc8743');
  for(let i=4;i<w-5;i+=2+rnd()*2)rect(x+i,y+5,1+rnd()*1.4,h*.38,coal);
  text(label,x+w*.5,y+h-3,h*.3,coal,w-6);
 }
 function finish(count,grain=1){
  // Brushed inclusions, rubbed perimeters, short hairline scores and dust blooms.
  for(let i=0;i<36;i++){
   const x=256*rnd(),y=256*rnd(),r=4+rnd()*54;
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,i%3?'#2c221b11':'#fff4ce10');g.addColorStop(1,'#594a3400');
   rect(x-r,y-r,2*r,2*r,g);
  }
  for(let i=0;i<count;i++){
   const x=rnd()*256,y=rnd()*256,l=1+grain*rnd()**5*13;
   rect(x,y,l,.7+rnd(),rnd()<.52?'#ffffff23':'#14171b36');
   if(i%48===0){
    const a=rnd()*5;path([[x,y],[x+13*Math.cos(a),y+8*Math.sin(a)]],'#f5faf869',.64);
    const t=rnd()*236+9;rect(t,i%96?10:244,rnd()*9,1.5,'#e4ded1ac');
   }
  }
 }
 function ceramic(v){
  const tone=['#abb0ae','#a0a6a5','#a0a4a1','#b0b4b2'][v];
  rect(0,0,256,256,grad(['#626866',tone,tone,'#919696','#737977']));
  bevel(8,8,240,240,4);
  const k=46+v*6;
  const joint=[[9,k],[47,k],[61,k-14],[195,k-14],[209,k],[247,k]];
  path(joint.map(([x,y])=>[x,y+2.1]),'#ebebe6',2.4);path(joint,'#404344',2.8);
  for(const x of [20,236])for(const y of [21,186,235])screw(x,y,3.1);
  rect(9,202,238,3,'#2b3238');rect(10,206,236,2,'#d7dbd6');
  rect(24,214,96,14,'#434a4d');
  for(let i=0;i<15;i++)rect(26+i*6,215,3,12,'#13181e');
  if(v===1){
   bevel(52,79,152,99);rect(61,88,134,81,'#656c6c');
   for(let j=0;j<7;j++){rect(66,95+10*j,124,6,'#292f34');rect(66,96+10*j,124,1.6,'#a4afae');}
   for(const x of [43,213])screw(x,126);
  }else if(v===2){
   bevel(133,82,86,89);rect(151,96,48,11,'#343c45');rect(163,98,30,5,'#a9afae');
   serial(158,137,45,23,'E-24');text('ACCESS',69,166,11,'#3c4449');
   for(const x of [26,32])rect(x,132,3,46,x===26?'#986439':'#434746');
  }else{
   if(!v){rect(27,159,8,27,'#b48550');rect(38,159,3,27,'#454d54');text('DS   /   09',193,179,13,'#40474b');}
   else {rect(11,73,234,7,'#646e72');rect(11,83,234,2,'#cacdc5');}
  }
  finish(1950,.22);
 }
 function deck(v){
  rect(0,0,256,256,grad(['#525b61','#747b7b','#889092','#656e73','#4c545b'],false));
  bevel(8,8,240,240,5);
  for(const x of [20,236])for(const y of [20,127,236])screw(x,y,3.3);
  for(const y of [18,228]){
   rect(88,y,80,10,'#212b31');rect(99,y+2,58,3,'#878f91');rect(91,y+9,76,1,'#cad0c9');
  }
  for(const x of [31,133]){
   bevel(x,40,92,174,1.8);
   for(let j=0;j<20;j++)for(let i=0;i<7;i++){
    const a=x+i*11.8+7,b=49+8.1*j,d=((j+i)%2?1:-1)*3.2;
    path([[a,b+d],[a+7,b]],'#262e3388',2.4);path([[a,b+d-1],[a+7,b-1]],'#cbd1c99a',1.3);
   }
  }
  if(v===1||v===2){
   rect(17,0,8,256,v===1?'#c9a16d':'#b6babb');
   for(let i=0;i<5;i++)rect(29,14+i*50,3,30,'#dedac8');
   for(let k=0;k<95;k++)rect(16+10*rnd(),256*rnd(),4*rnd(),1+2*rnd(),'#525960');
  }
  if(v===3){
   rect(146,146,67,57,'#383d42');text('LIFT',179,191,13,'#bcbcac');
   for(let i=0;i<4;i++)path([[150+i*14,169],[158+i*14,154]],gold,5);
  }
  for(let i=0;i<36;i++){
   const x=20+210*rnd(),y=25+210*rnd();
   path([[x,y],[x+5+rnd()*14,y-7-rnd()*28]],i%3?'#231f1c4a':'#f3e6d968',.5+rnd());
  }
  finish(3900,.4);
 }
 function cargo(big){
  rect(0,0,256,256,rail);bevel(8,8,240,240,5);
  rect(18,19,220,218,'#343c45');
  if(big){
   for(let i=0;i<9;i++){
    const x=23+i*24;rect(x,22,17,212,'#788387');rect(x,22,3,212,'#a7aeac');rect(x+14,22,4,212,'#525d61');
   }
   rect(23,46,99,42,'#242a35');text('KX   731',72,67,18);text('LOW TEMP   /   06',72,81,9,gold);
  }else{
   rect(28,30,200,192,grad(['#4f595e','#66747a','#434a4c']));
   bevel(39,45,178,136,4);rect(77,58,102,27,'#212529');rect(88,62,80,10,rail);
   text('DS   /   09',129,135,24,'#c3c8c1');
   for(let i=0;i<4;i++)rect(82+i*24,151,14,5,gold);
  }
  for(const x of [11,211])for(const y of [12,210]){
   rect(x,y,34,35,rail);bevel(x,y,34,35);screw(x+17,y+17,5);
  }
  for(const x of [17,221]){
   rect(x,91,18,74,'#202529');rect(x+2,96,14,55,satin);rect(x,102,19,6,'#ac8044');
   rect(x,138,18,6,'#41494d');screw(x+9,157,3);
  }
  serial(134,185,69,31,'DSK • 0728');
  finish(2700);
 }
 function telemetry(k){
  rect(0,0,256,256,grad(['#10212b','#08131d','#122026']));
  rect(12,12,232,27,'#29404a');
  text(['G / TENSOR','M31   SPEC','FREIGHT','CORE   04','RF   432','LIFE   SYS','ASSAY'][k],90,32,18,'#d1edee',144);
  text('0'+(k+1),219,33,20,gold);
  for(let j=0;j<=8;j++){rect(14,50+j*16,163,1,'#304350');rect(14+j*20,50,1,129,'#304350');}
  if(k===0||k===1){
   for(let n=0;n<5;n++){
    c.beginPath();c.ellipse(93,113,17+13*n,9+6*n,-.45+.18*n*(1-k),0,Math.PI*2);
    c.lineWidth=n===1?2:1;c.strokeStyle=n===1?gold:cold;c.stroke();
   }
   circle(93,113,5,'#feeed1');
   for(let j=0;j<55;j++)circle(21+rnd()*145,57+rnd()*107,rnd()*1.6,cold);
  }else if(k===2||k===6){
   for(let i=0;i<7;i++){
    const y=i*18+54;text('0'+(i+1),30,y+10,10,cold);
    rect(49,y,116,10,'#273642');rect(49,y,17+97*rnd(),10,i===k?gold:cold);
   }
  }else{
   for(let i=0;i<3;i++){
    const line=[];
    for(let j=0;j<=80;j++)line.push([15+2*j,74+41*i+(7+6*Math.sin(j*.26))*Math.cos((.2+k*.14)*j+i)]);
    path(line,i===1?gold:cold,2.2);
   }
  }
  for(let j=0;j<14;j++)rect(184,51+j*9,9+49*rnd(),4,j%5?cold:gold);
  rect(15,190,226,2,cold);
  for(let j=0;j<50;j++)rect(17+j*4.5,232,3,-6-31*rnd(),j%11?'#78b0b4':gold);
 }
 function hardware(id){
  rect(0,0,256,256,satin);bevel(9,9,238,238,5);rect(16,16,224,224,'#31383e');
  if(id===53){
   for(let j=0;j<16;j++)for(let i=0;i<16;i++)circle(29+13.2*i,29+13.2*j,3.1,'#151c21');
   for(const y of [37,207])rect(16,y,224,7,rail);
   rect(109,14,38,228,satin);rect(111,107,34,42,'#242a35');screw(128,127,7);
  }else if(id===54||id===56){
   for(let j=0;j<18;j++)rect(19,19+12*j,218,5,'#161a1d');
   circle(128,128,102,'#0f151a');circle(128,128,105,'#868f92',6);
   for(let i=0;i<12;i++){
    c.save();c.translate(128,128);c.rotate(i*Math.PI/6);
    c.beginPath();c.moveTo(0,-14);c.quadraticCurveTo(-35,-53,-16,-94);
    c.lineTo(19,-91);c.quadraticCurveTo(-11,-64,7,-21);c.fillStyle=id===56?'#96724a':'#70797d';c.fill();
    c.restore();
   }
   for(let j=0;j<6;j++)circle(128,128,33+j*12,'#161a1cd0',2);
   for(let j=0;j<4;j++){const t=Math.PI*j/4;path([[128-104*Math.cos(t),128-104*Math.sin(t)],[128+104*Math.cos(t),128+104*Math.sin(t)]],coal,6);}
   circle(128,128,30,'#151a22');circle(128,128,25,'#596168');screw(128,128,11);
  }else{
   for(const y of [30,133]){
    rect(23,y,152,84,'#12181b');
    for(let i=0;i<7;i++){
     rect(29+i*20,y+5,16,58,rail);rect(32+i*20,y+26,10,14,coal);
     rect(32+i*20,y+50,10,5,i%3?cold:gold);
     path([[36+i*20,y+62],[36+i*20,y+82],[60+i*20,y+97]],i%3?'#141819':'#ad7043',4);
    }
   }
   rect(183,31,46,185,'#242b30');
   for(let i=0;i<4;i++)rect(187+i*11,31,6,185,['#975d48','#aaa596','#60717a','#181a1f'][i]);
   for(let i=0;i<3;i++)rect(182,37+75*i,49,10,satin);
   serial(40,96,78,26,'PWR   24V');
  }
  rivets(19);finish(990);
 }
 return function draw(id){
  if(id===1||id===45){
   rect(0,0,256,256,id===1?satin:rail);
   for(let j=0;j<540;j++)rect(0,rnd()*256,256,.57,rnd()<.5?'#ffffff14':'#12172023');
   for(const x of [6,247]){rect(x,0,3,256,'#edf0e799');rect(x+3,0,1,256,'#161a22');}
   finish(1500,2);
  }else if(id===3||id>=47&&id<=49)ceramic(id===3?0:id-46);
  else if(id===32||id>=50&&id<=52)deck(id===32?0:id-49);
  else if(id===5){
   rect(0,0,256,256,grad(['#132029','#304a59','#456274','#1a2b38','#345061']));
   for(let j=0;j<160;j++){
    const x=rnd()*256,y=171-x*.43+(rnd()-.5)*(rnd()*170);
    circle(x,y,.4+rnd()**3*1.5,j%9?'#b3d3de9a':'#fff2c8dc');
   }
   for(const x of [67,104,235])path([[x,-2],[x-110,258]],'#e4f3f620',x===67?44:6);
   for(let j=0;j<45;j++){const x=rnd()*256,y=rnd()*256;path([[x,y],[x-3,y+7]],'#95b2be42',.6);}
   stroke(9,9,238,238,'#0e1a20',7);stroke(14,14,228,228,'#adc5cb6e');
   for(let i=0;i<32;i++)rect(i*8,220,4,2,'#d3dbdc');
  }else if(id===8||id===9)cargo(id===8);
  else if(id>=53&&id<=56)hardware(id);
  else if(id>=57)telemetry(id-57);
  else return false;
  return true;
 };
}
