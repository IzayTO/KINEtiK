import {makeCollider,rectPoly} from './physics.js';
import {distance} from './navigation.js';
// All fixtures that can provide cover share exactly the same pose as the collision solid.
export function installations(r,at,rng){
 function box(type,x,z,w,d,h,y=0,a=0,walk=false,rise=0){
  const p=at(x,z,y),angle=r.a+a,poly=rectPoly(p.x,p.z,w,d,angle);
  const c=makeCollider(poly,p.y,p.y+h+rise/2,type,-Math.sin(angle)*rise/d,Math.cos(angle)*rise/d,p.x,p.z);
  c.walk=walk;c.island=r.id;r.solids.push(c);
  r.shapes.push({type,x,z,w,d,h,y,a,rise,walk});return c;
 }
 const trim=(type,x,z,y=0,a=0,k=1)=>r.details.push({type,x,z,y,a,k});
 const deck=(x,z,w,d,y,walk=true)=>box('deck',x,z,w,d,.32,y-.32,0,walk);
 const stair=(x,z,w,d,h,a=0,y=0,kind='stairs')=>box(kind,x,z,w,d,.035,y,a,true,h-.035);
 const crate=(x,z,w=1.5,d=1.5,h=1.35,y=0,a=0)=>box('crate',x,z,w,d,h,y,a);
 const equipment=(x,z,w,d,y=0,a=0)=>box('console',x,z,w,d,1.31,y,a);
 const tank=(x,z,w,h,y=0)=>box('tank',x,z,w,w,h,y);
 // A portal spans the middle of a wall. Windows are solid laminated glazing.
 function wall(x,z,w,y,h,a,gate=0,window=false){
  function part(u,len){
   if(len<.08)return;
   const X=x+u*Math.cos(a),Z=z+u*Math.sin(a);
   if(window&&len>1.7){
    box('sill',X,Z,len,.34,.86,y,a);
    box('glass',X,Z,len,.19,h-1.45,y+.86,a);
    box('lintel',X,Z,len,.36,.59,y+h-.59,a);
   }else box('wall',X,Z,len,.36,h,y,a);
  }
  if(!gate){part(0,w);return;}
  for(const s of [-1,1])part(s*(gate+w)/4,(w-gate)/2);
  box('portal',x,z,gate,.43,h-2.74,y+2.74,a);
 }
 function room(x,z,w,d,y,h,doors,glass,roof=true){
  r.rooms.push({x,z,w,d,y,h});
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2;
   wall(x-Math.sin(a)*w*.5,z+Math.cos(a)*d*.5,i%2?d:w,y,h,a,doors[i],glass.includes(i));
  }
  deck(x,z,w+.54,d+.54,y+h+.32,roof);
  trim('room',x,z,y+h,0,Math.min(w,d));
 }
 function rail(x,z,w,y,a=0){box('rail',x,z,w,.105,.96,y,a);}
 function dome(x,z,rad,y,h,upper){
  const n=16;
  r.rooms.push({x,z,w:rad*1.8,d:rad*1.8,y,h});
  for(let i=0;i<n;i++){
   const a=i*Math.PI/8,gate=i%4===0?(upper?2.6:3.8):0;
   wall(x-Math.sin(a)*rad,z+Math.cos(a)*rad,2*rad*Math.tan(Math.PI/n)+.04,y,h,a,gate,i%2===1||upper);
  }
  const p=at(x,z,y+h),poly=Array.from({length:n},(_,i)=>{
   const a=(i+.5)*Math.PI/8+r.a,R=(rad+.38)/Math.cos(Math.PI/n);return [p.x+R*Math.cos(a),p.z+R*Math.sin(a)];
  });
  const c=makeCollider(poly,p.y,p.y+.32,'crown');c.island=r.id;c.walk=!upper;r.solids.push(c);
  r.shapes.push({type:'crown',x,z,w:rad+.38,d:n,h:.32,y:y+h,a:0,walk:!upper});
  trim('halo',x,z,y+h,0,rad);
 }
 function cargo(x,z,w,d,y=0,a=0){box('cargo',x,z,w,d,2.65,y,a);}
 switch(r.id){
 case 1:{
  // Concentric research gallery and an open observation promenade.
  dome(0,-2,13.25,0,3.88,false);dome(0,-2,7.32,4.2,3.43,true);
  box('core',0,-2,4,4,3.88);trim('gyro',0,-2,4.2);
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.7854;
   equipment(6.4*Math.cos(a),-2+6.4*Math.sin(a),4,1.1,0,a-1.57);
   box('lab',10*Math.cos(a),-2+10*Math.sin(a),2.4,1.55,1.15,0,a);
   equipment(4.9*Math.cos(a),-2+4.9*Math.sin(a),2.4,.8,4.2,a-1.57);
  }
  for(const s of [-1,1]){
   deck(15.35*s,-2,4.7,7,4.2);
   stair(15.8*s,5.5,3.35,8,4.2,Math.PI);
   rail(17.58*s,-2,6.8,4.2,Math.PI/2);rail(15.45*s,-5.39,4.2,4.2);
   box('pier',16*s,-4.6,1,.8,3.9);crate(19.6*s,5,2.5,1.6,1.4,0,s*.15);
   box('bench',s*7,14,5,1.25,1.03,0,s*.18);
  }
  for(let i=0;i<16;i++)if(i!==4&&i!==12){
   const a=i*Math.PI/8;rail(-Math.sin(a)*13.42,-2+Math.cos(a)*13.42,5.28,4.2,a);
  }
  trim('mast',0,-2,7.95,0,1.4);break;
 }
 case 2:
  room(-4,-4,23,15,0,3.68,[4.3,3.2,3.6,3.4],[0,1,3]);
  room(-7,-5,12,10,4,3.38,[3,0,0,3],[0,1,3],false);
  deck(12.1,-4,9,15,4);deck(-4,6.3,25,5.4,4);
  stair(11,7.5,3.65,8,4,Math.PI);
  stair(-19.65,-4,3.25,7.6,4,-Math.PI/2);
  for(const s of [-1,1]){
   box('pier',s*15.35,3.9,.8,.86,3.8);box('pier',s*12,8,.55,.65,3.85);
   equipment(-4+s*6,1,4,1);equipment(-7+s*3,-6,2.7,1,4);
   crate(16*s,10,2,2);trim('scope',s*8,7.5,4,s*.29);
  }
  rail(-4,8.85,24.5,4);rail(16.4,-4,14.8,4,Math.PI/2);
  box('mount',10.1,-5,4,4,1.55,4);trim('dish',10.1,-5,5.55,-.5,1.06);
  box('lab',1,-7,4,2,1.27);equipment(-11,-8,4,1);
  trim('mast',-9,-5,7.7);break;
 case 3:
  room(-12,-4,20,16,0,6.28,[8,4,5,5],[2],false);
  room(12,-6,15,11,0,3.68,[5,4,0,3],[3]);
  deck(-12,-8,19.7,7.5,3.25);stair(-14.1,-.4,2.75,7.7,3.25,Math.PI,0,'ramp');
  rail(-8.8,-4.4,8.8,3.25);crate(-6,-8,3,2,1.25,3.25);
  crate(-8,0,3,1.6);crate(-13,-7,2,2);crate(-10,-7);
  deck(11.96,2.13,14.9,4.72,4);deck(21.77,-5.5,4,3,4);stair(21.5,0,3.5,8,4,Math.PI,0,'ramp');
  box('pier',19,3.9,.68,.68,3.72);rail(11.9,4.25,14.7,4);
  cargo(-11,10,9,2.8,0,.12);cargo(10,10,8,3,0,-.14);cargo(10,10,8,3,2.65,-.14);
  cargo(0,-10,7,2.7,0,Math.PI/2);cargo(-24,-3,7,3,0,Math.PI/2);
  crate(12,-8,4,1.65);crate(15,-5,1.7,1.7);crate(4,5,2,2);
  trim('gantry',-12,-4,6.6);break;
 case 4:
  room(-3,-2,15,12,0,3.68,[4,3,3,3],[0,3]);
  box('power',-3,-2,3.6,3.6,3.68);equipment(-8,-5,2.7,1);
  deck(8.15,-2,7.25,11,4);stair(8.5,7.25,3.2,7.5,4,Math.PI);
  for(let i=0;i<2;i++){
   tank(7.8+i*3,-4,2.5,3.6);tank(-6+i*5,-3,3.3,3.7,4);trim('pipe',-6+i*5,-3,4);
  }
  rail(11.55,-2,10.4,4,Math.PI/2);rail(-2.8,4,14,4);
  box('power',-6.5,7,3.5,2,1.8);trim('mast',4,-6,4);break;
 case 5:
  room(0,-1,11,9,0,3.13,[3,3,0,3],[0,2],false);
  equipment(0,-4,4,1);box('rack',-4,-3,1.2,2.7,2.5);
  deck(0,-6.85,9.6,2.55,3.45,false);
  for(const s of [-1,1])box('pier',s*4.1,-7.4,.38,.38,3.14);
  trim('mast',0,-1,3.45,0,2.15);trim('dish',3.55,-1,3.45,.72,.4);
  box('rack',-4.35,5,2,1.6,1.7);crate(4.4,5,1.7,1.6);break;
 case 6:
  room(0,-1.5,9.2,7.3,0,2.97,[3.2,2.7,0,2.7],[2],false);
  box('bench',-1,-3.8,5,1.35,1);equipment(3.5,-3,1.3,1);
  deck(0,3.14,7.6,2.12,3.29,false);for(const s of [-1,1])box('pier',3.35*s,3.9,.38,.38,2.97);
  trim('rescue',0,-1,3.29);
  box('rock',-6.25,-6,3.4,2.32,3.68,-1.1,-.47);
  box('rock',4.45,-6.8,3.27,1.95,2.87,-1,.36);break;
 case 7:
  room(-3,-1.8,10.5,9,0,3.28,[3.4,3,0,3],[0],false);
  equipment(-4,-5,3.4,.9);tank(4,-4,2.5,4.45);tank(7.2,-4,2.5,4);
  box('power',6,2,4,4,1.56);trim('drill',6,2,1.56);
  crate(-6,5,2.5,2);crate(-3.5,5);trim('vein',9,5,0);
  deck(-3,4.1,9.5,2.23,3.6,false);
  for(const s of [-1,1])box('pier',-3+4*s,4.72,.37,.37,3.28);break;
 }
 // Mineral ridges off the aprons, away from the docking lanes.
 for(let i=0;i<(r.w>40?12:6);i++){
  const a=i*2.4+r.id*.6,x=Math.cos(a)*r.w*.401,z=Math.sin(a)*r.d*.41;
  const p=at(x,z),w=1.65+rng()*2,d=1.6+rng()*1.3;
  if(r.ports.some(q=>distance(q,p)<5||distance(q.land,p)<5)||r.shapes.some(b=>Math.hypot(x-b.x,z-b.z)<Math.max(b.w,b.d)*.51+2.8))continue;
  if(Math.abs(x)<3&&z>0)continue;
  box('rock',x,z,w,d,2.15+rng()*1.6,-1.22,a);
 }
}
