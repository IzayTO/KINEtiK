// Visual layer, in metres. Only the authored desks, seats and cabinets in
// complex09.js define solid footprints. Nothing here participates in queries.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';

const X=x=>(x-620)*.084,Z=y=>(y-607)*.084;
const pi=Math.PI, up=new T.Vector3(0,1,0),unit=[1,1,1];
const iron=0x393d3c,rim=0x686c66,steel=0x535c5b,black=0x191e20,rust=0x705040;
const ochre=0xae8442,ivory=0xb8b19b,olive=0x4c5044,cord=0x242624;
const materials={
 'desk support':0x494c46,computer:0x353c3c,'monitor stand':iron,keyboard:0x383936,
 'drawer pull':0x777870,'chair base':iron,armrest:0x353a36,'vent recess':0x181b1d,'vent rib':steel
};
let cachedBatches;

// Cut corners with a small bevel on the lips. Unlike a rounded box, the
// radius stays constant on shallow parts and does not require curve segments.
function bevel(w,h,d,r){
 const points=[],indices=[],a=w/2,b=d/2,e=Math.min(.018,r*.56,h*.21);
 function ring(y,f){
  const x=a-f,z=b-f,c=r-f*.5;
  return [[-x+c,y,-z],[x-c,y,-z],[x,y,-z+c],[x,y,z-c],[x-c,y,z],[-x+c,y,z],[-x,y,z-c],[-x,y,-z+c]];
 }
 const bottom=ring(-h/2,0),edge=ring(h/2-e,0),top=ring(h/2,e);
 for(const [lo,hi] of [[bottom,edge],[edge,top]]){
  for(let i=0;i<8;i++){
   const j=(i+1)%8,k=points.length/3;
   points.push(...lo[i],...hi[i],...hi[j],...lo[j]);
   indices.push(k,k+1,k+2,k,k+2,k+3);
  }
 }
 for(const ring of [top,bottom]){
  const k=points.length/3;
  for(const v of ring)points.push(...v);
  for(let i=1;i<7;i++)if(ring===top)indices.push(k,k+i+1,k+i);else indices.push(k,k+i,k+i+1);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

// Merge by sector, sharing one finish and one light field. A room off-camera
// can be culled as a unit. No object transforms or per-frame instance uploads.
function workshop(){
 const groups=new Map(),geometries=new Map(),color=new T.Color(),matrix=new T.Matrix4();
 const normals=new T.Matrix3(),p=new T.Vector3(),n=new T.Vector3(),scale=new T.Vector3();
 const orient=new T.Quaternion(),rotate=new T.Quaternion(),euler=new T.Euler();
 function geometry(key,create){
  if(!geometries.has(key))geometries.set(key,create());
  return geometries.get(key);
 }
 const cube=geometry('box',()=>new T.BoxGeometry(1,1,1));
 function frame(x,z,angle=0){
  const cs=Math.cos(angle),sn=Math.sin(angle),q=new T.Quaternion().setFromAxisAngle(up,-angle);
  function place(g,u,y,v,size,col,rotation,emit){
   const wx=x+cs*u-sn*v,wz=z+sn*u+cs*v;
   const sector=Math.floor((wx+50)/25)+Math.floor((wz+50)/25)*4;
   if(!groups.has(sector))groups.set(sector,{pos:[],norm:[],color:[],emission:[],offset:[],cells:new Map()});
   const group=groups.get(sector),base=group.pos.length/3;
   // Only surface-sized accents (key rows, small fittings, paper print).
   // No light source, furniture body or duct is eligible for distance LOD.
   const micro=g===cube && !emit && Math.max(...size)<.32 && Math.min(...size)<.04;
   const key=(Math.floor(wx/4)*256+Math.floor(wz/4))*2+Number(micro);
   let packet=group.cells.get(key);
   if(!packet){
    packet={micro,minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity,indices:[]};
    group.cells.set(key,packet);
   }
   color.setHex(col);orient.copy(q);
   if(rotation)orient.multiply(rotation.isQuaternion?rotation:rotate.setFromEuler(euler.set(...rotation)));
   matrix.compose(p.set(wx,y,wz),orient,scale.fromArray(size));normals.getNormalMatrix(matrix);
   const src=g.attributes.position,ns=g.attributes.normal;
   const r=Math.round(color.r*65535),green=Math.round(color.g*65535),b=Math.round(color.b*65535);
   for(let i=0;i<src.count;i++){
    p.fromBufferAttribute(src,i).applyMatrix4(matrix);
    n.fromBufferAttribute(ns,i).applyNormalMatrix(normals);
    packet.minX=Math.min(packet.minX,p.x);packet.maxX=Math.max(packet.maxX,p.x);
    packet.minZ=Math.min(packet.minZ,p.z);packet.maxZ=Math.max(packet.maxZ,p.z);
    if(micro)group.offset.push(Math.round((p.x-wx)*480),Math.round((p.y-y)*480),Math.round((p.z-wz)*480));
    else group.offset.push(0,0,0);
    group.pos.push(p.x,p.y,p.z);group.norm.push(Math.round(n.x*127),Math.round(n.y*127),Math.round(n.z*127));
    group.color.push(r,green,b);group.emission.push(emit);
   }
   const faces=g.index.array;
   for(let i=0;i<faces.length;i++)packet.indices.push(base+faces[i]);
  }
  function box(u,y,v,w,h,d,col,rotation=null,emit=0){
   place(cube,u,y,v,[w,h,d],col,rotation,emit);
  }
  function slab(u,y,v,w,h,d,r,col,rotation=null){
   const geom=geometry([w,h,d,r].join('/'),()=>bevel(w,h,d,r));
   place(geom,u,y,v,unit,col,rotation,0);
  }
  function tube(a,b,r,col,sides=8,cap=true,emit=0,top=1){
   const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),length=axis.length();
   if(length<.0001)return;
   const rot=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
   const geom=geometry('c'+sides+'/'+cap+'/'+top,()=>new T.CylinderGeometry(top,1,1,sides,1,!cap));
   place(geom,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,[r,length,r],col,rot,emit);
  }
  function wire(path,r=.014,col=cord){
   for(let i=1;i<path.length;i++)tube(path[i-1],path[i],r,col,5,false);
  }
  return {box,slab,tube,wire};
 }
 function finish(){
  const batches=[];
  for(const g of groups.values()){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
   geo.setAttribute('normal',new T.Int8BufferAttribute(g.norm,3,true));
   geo.setAttribute('color',new T.Uint16BufferAttribute(g.color,3,true));
   geo.setAttribute('cxEmit',new T.Float32BufferAttribute(g.emission,1));
   geo.setAttribute('cxOffset',new T.Int8BufferAttribute(g.offset,3));
   const index=[],packets=[];
   for(const p of g.cells.values()){
    const start=index.length;
    for(const n of p.indices)index.push(n);
    packets.push({x:(p.minX+p.maxX)/2,z:(p.minZ+p.maxZ)/2,
     rx:(p.maxX-p.minX)/2+.004,rz:(p.maxZ-p.minZ)/2+.004,
     micro:p.micro,start,end:index.length});
   }
   geo.setIndex(index);
   for(const p of packets)p.src=geo.index.array.subarray(p.start,p.end);
   geo.userData.packets=packets;
   geo.computeBoundingSphere();batches.push(geo);
  }
  for(const g of geometries.values())g.dispose();
  return batches;
 }
 return {frame,finish};
}

function papers(rig,u,y,v,count,random){
 for(let n=0;n<count;n++){
  const a=(random()-.5)*1.8,px=u+(random()-.5)*.44,pz=v+(random()-.5)*.22;
  const py=y+.0025+n*.0027;
  rig.box(px,py,pz,.211,.002,.296,n%3?0xbfb9a4:0xa8a79a,[0,a,0]);
  if(n===count-1||n===0){
   const f=(x,z)=>[px+x*Math.cos(a)+z*Math.sin(a),pz+z*Math.cos(a)-x*Math.sin(a)];
   for(const [j,w] of [[-.094,.081],[-.038,.158],[-.014,.121]]){
    const [x,z]=f(-.079+w/2,j);
    rig.box(x,py+.0018,z,w,.0009,j===-.094?.012:.004,0x625f57,[0,a,0]);
   }
  }
 }
}
function deskDetails(rig,i,random){
 const {box,slab,wire,tube}=rig;
 const seat=[0x394646,0x46473d,0x434340,0x364146][i%4];
 const top=[0x736353,0x545953,0x62594b,0x575d5c,0x665846][i%5];
 slab(0,.79,0,2.15,.12,.87,.036,top);
 box(0,.733,.43,2.07,.032,.021,iron);
 box(0,.578,-.346,1.72,.30,.028,0x464942);
 // A few deep CRT housings survive in the archive and access booths.
 const crt=[0,3,10,11,13].includes(i);
 slab(0,.871,-.18,.44,.038,.29,.043,iron);
 slab(0,1.35,-.18,.96,.085,.53,.04,0x303535,[pi/2,0,0]);
 if(crt)slab(0,1.346,-.291,.716,.17,.396,.053,0x4a4b43,[pi/2,0,0]);
 box(0,1.356,-.132,.866,.426,.017,crt?0x172422:0x121b20);
 box(.356,1.117,-.133,.031,.008,.01,i%4?0x69645a:0xd78145,null,i%4?0:1.15);
 for(let k=0;k<4;k++)box(-.044,.891,.091+k*.045,.45,.014,.029,0x565854);
 box(.226,.89,.155,.092,.016,.165,0x565854);
 box(.422,.883,.193,.087,.054,.135,0x353736,[0,-.21,0]);
 for(let k=0;k<4;k++)box(.74,.21+k*.04,.265,.198,.014,.012,black);
 box(.74,.566,.265,.218,.038,.016,0x181e20);
 box(.827,.493,.265,.027,.027,.017,i%5?rim:0xb99843,null,i%5?0:.8);
 slab(0,.48,1,.64,.17,.63,.066,seat);
 slab(0,.85,1.27,.64,.12,.64,.062,seat,[pi/2,0,0]);
 box(0,.852,1.334,.086,.48,.034,iron);
 tube([0,.038,1],[0,.426,1],.071,iron,8);
 for(const a of [-.66,.91])box(0,.044,1,.67,.068,.065,black,[0,a,0]);
 if(i%3!==1){
  const tilt=(random()-.5)*.56;
  box(-.648,.867,.016,.39,.03,.39,[0x71553b,olive,0x5f6055][i%3],[0,tilt,0]);
  papers(rig,-.643,.883,.043,1+i%3,random);
 }else{
  box(-.67,.88,-.18,.478,.055,.283,black);
  for(let k=0;k<3;k++)box(-.68,.919,-.255+k*.067,.375,.036,.045,k?steel:olive);
 }
 if(i%4===2){
  tube([.752,.852,.145],[.752,.999,.145],.064,0x7e7e70,10);
  tube([.752,.999,.145],[.752,1.001,.145],.055,black,10);
 }
 if(i%3===0){
  wire([[.38,.876,.17],[.57,.855,.057],[.65,.853,-.32],[.51,.795,-.47],[.34,.31,-.5],[.49,.03,-.56],[.86,.02,-.68],[1.3,.02,-.46],[1.29,.02,-.16]]);
  box(1.294,.028,-.139,.06,.041,.092,black);
 }else if(i%3===1)papers(rig,-.62,.003,1.05,2,random);
}
function storage(rig,i){
 const {box,slab}=rig;
 const colour=[0x505653,0x56554a,0x434a49,0x514a42,0x3d4848][i>>1];
 slab(0,.92,0,.82,1.84,.63,.032,colour);
 box(0,.065,0,.825,.12,.635,iron);
 if(i===3||i===6||i===8){
  // Recessed bays of boxed documents. The slot silhouette remains unchanged.
  box(0,.976,.319,.732,1.584,.017,0x1c2120);
  for(let j=0;j<4;j++){
   const y=.193+j*.397;
   box(0,y,.326,.744,.034,.074,rim);
   for(let k=0;k<4;k++){
    if((k+j+i)%6===0)continue;
    const h=.246+.034*((j*5+k+i)%4),u=-.265+k*.16;
    box(u,y+h/2+.02,.336,.128,h,.023,[olive,0x806747,rim,0x6c6759][(k+j)%4]);
    box(u,y+.175,.35,.091,.042,.01,ivory);
   }
  }
 }else if(i===1||i===4||i===9){
  box(0,.946,.319,.73,1.613,.018,iron);
  box(0,.95,.333,.69,1.567,.023,colour);
  for(const y of [.29,1.52])for(let n=0;n<3;n++)box(0,y+n*.045,.352,.353,.018,.023,black);
  box(.254,.881,.363,.057,.18,.049,rim);
  box(-.164,1.317,.35,.167,.083,.016,ivory);
 }else{
  for(let j=0;j<3;j++){
   const y=.414+j*.536;
   box(0,y,.321,.734,.505,.022,iron);
   box(0,y,.335,.694,.468,.02,colour);
   box(0,y+.033,.36,.257,.043,.048,rim);
   box(0,y+.153,.351,.179,.06,.018,ivory);
  }
 }
}

function furnish(level,frame,random){
 let desks=0,cabinets=0,seats=0;
 for(const item of level.visuals){
  const {id,x,y,z,w,h,d,angle}=item;
  if(id==='ground'||id==='roof'||id==='partition'||id.startsWith('trim'))continue;
  const rig=frame(x,z,angle),{box,slab}=rig;
  if(id==='desk')deskDetails(rig,desks++,random);
  else if(id==='archive cabinet')storage(rig,cabinets++);
  else if(id==='sofa'){
   const col=[0x404641,0x4c4237,0x384547][seats++];
   slab(0,.25,0,3,.475,1.02,.09,0x333532);
   for(const u of [-.948,0,.948]){
    slab(u,.59,.037,.92,.286,.884,.077,col);
    slab(u,.947,-.46,.935,.18,.655,.067,col,[pi/2,0,0]);
   }
   box(0,.52,-.46,2.99,.32,.18,col);
  }else if(id==='coffee table'){
   slab(0,.706,0,w,.098,d,.04,0x766654);
   for(const u of [-.59,.59])box(u,.331,0,.072,.662,.487,iron);
   box(0,.167,0,1.205,.046,.481,0x4e473d);
   box(0,.395,0,1.134,.427,.444,0x49463c);
   for(const u of [-.285,.285]){
    box(u,.404,.227,.527,.381,.037,0x625744);
    box(u,.508,.258,.169,.024,.024,rim);
   }
   if(seats!==2)papers(rig,-.207,.758,-.015,4,random);
   else slab(.33,.829,0,.44,.15,.341,.019,olive);
  }else if(id in materials&&!['drawer pull','chair base'].includes(id)){
   box(0,y,0,w,h,d,materials[id]);
  }
 }
}

// Place wall services flush with the nearest actual face, including diagonal
// and curved runs. The 23 cm depth budget fits inside the body clearance.
function serviceWalls(level,frame,random){
 const walls=level.visuals.filter(v=>v.id==='partition');
 function wall(px,pz,span){
  const x=X(px),z=Z(pz);
  let nearest=Infinity,anchor;
  for(const v of walls){
   if(v.w<span+.16)continue;
   const dx=x-v.x,dz=z-v.z,c=Math.cos(v.angle),s=Math.sin(v.angle);
   const run=v.w/2-span/2-.08;
   const u=Math.max(-run,Math.min(run,dx*c+dz*s)),side=dz*c-dx*s>=0?1:-1;
   const xx=v.x+c*u-s*side*v.d/2,zz=v.z+s*u+c*side*v.d/2;
   const score=(x-xx)**2+(z-zz)**2;
   if(score<nearest){nearest=score;anchor=[xx,zz,v.angle+(side>0?0:pi)];}
  }
  return frame(...anchor);
 }
 // Large stamped sector codes are part of the finish, not emissive UI.
 const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
 const stroke={a:[0,.51,0],b:[.284,.255,1],c:[.284,-.255,1],d:[0,-.51,0],e:[-.284,-.255,1],f:[-.284,.255,1],g:[0,0,0]};
 for(const [x,z,number,colour] of [
  [56,776,'01',ivory],[404,492,'02',ochre],[910,199,'03',ivory],
  [664,616,'04',ivory],[1138,835,'05',ochre],[725,570,'06',ochre],
  [453,68,'09',ivory],[119,1046,'17',ivory],[332,1145,'11',ochre],[1180,405,'12',ivory]
 ]){
  const {box}=wall(x,z,2.09);
  for(let i=0;i<2;i++)for(const k of digits[+number[i]]){
   const [u,y,vertical]=stroke[k];
   box(u+(i-.5)*.829,2.23+y,.009,vertical?.093:.518,vertical?.426:.096,.012,colour);
  }
  box(-.934,2.22,.009,.045,1.14,.012,ochre);
  box(.86,1.701,.009,.167,.047,.012,ochre);
 }
 for(const [x,z,units] of [
  [192,68,2],[133,304,1],[741,146,1],[1022,274,1],[1086,359,2],
  [533,398,1],[766,567,1],[390,698,2],[56,978,1],[344,877,1],
  [1030,1070,2],[885,614,1],[1180,159,1],[178,1145,1],[1057,1147,1]
 ]){
  const {box,slab,wire}=wall(x,z,units*.65);
  for(let i=0;i<units;i++){
   const u=(i-(units-1)/2)*.65,y=1.66+random()*.17;
   slab(u,y,.073,.612,.153,.94,.025,iron,[pi/2,0,0]);
   box(u,y,.155,.557,.871,.036,i%2?olive:steel);
   for(let j=0;j<3;j++)box(u-.024,y+.207+j*.052,.177,.331,.021,.016,black);
   box(u+.201,y-.036,.197,.037,.211,.043,rim);
   box(u-.081,y-.141,.177,.173,.14,.015,ochre);
   box(u-.081,y-.145,.19,.027,.104,.013,black,[0,0,-.46]);
   for(let j=0;j<2;j++)box(u-.204+.078*j,y+.078,.185,.043,.033,.025,
    j?0x291f1d:0xc98145,null,j||i?.012:.54);
   wire([[u-.067,y+.415,.068],[u-.067,2.63,.068],[u+.1,2.8,.068],[u+.1,3.984,.068]],.028,rim);
   wire([[u+.119,y-.39,.047],[u+.119,.879,.053],[u+.24,.52,.098],[u+.193,.387,.137]],.015);
  }
 }
 // Ventilation plants, louvred returns and guarded extraction fans.
 for(const [x,z,fan] of [
  [54,397,1],[384,70,0],[609,198,0],[856,68,1],[1049,403,1],[1166,575,0],
  [290,326,0],[363,571,1],[58,643,0],[782,618,0],[384,776,0],
  [119,1146,1],[263,987,0],[503,949,0],[778,1017,0],[1140,1003,1],[1001,708,0]
 ]){
  const {box,tube}=wall(x,z,fan?1.57:1.97),y=fan?2.36:2.749;
  if(fan){
   box(0,y,.045,1.53,1.56,.085,steel);
   tube([0,y,.087],[0,y,.131],.711,black,16);
   for(let j=0;j<6;j++){
    const a=j*pi/3;
    box(.366*Math.cos(a),y+.366*Math.sin(a),.154,.52,.211,.027,0x515652,[0,0,a-.34]);
   }
   tube([0,y,.138],[0,y,.187],.153,rust,10);
   for(let j=-3;j<=3;j++){
    const h=2*Math.sqrt(.718*.718-(j*.179)**2);
    box(j*.179,y,.201,.022,h,.028,rim);
   }
   box(0,y,.211,1.435,.027,.027,rim);
  }else{
   box(0,y,.03,1.938,.744,.066,steel);
   box(0,y,.073,1.835,.647,.024,black);
   for(let i=-3;i<=3;i++)box(0,y+i*.086,.101,1.801,.031,.089,rim,[.49,0,0]);
   box(.244,y,.138,.035,.642,.024,iron);
  }
 }
 for(const [x,z] of [[134,457],[801,68],[1178,299],[257,572],[596,572],[258,744],[431,654],[984,782],[623,1148],[1178,898]]){
  const {box,tube,wire}=wall(x,z,.53);
  const red=0x853e30;
  box(0,1.18,.027,.322,.79,.052,iron);
  tube([0,.839,.126],[0,1.437,.126],.104,red,10);
  tube([0,1.437,.126],[0,1.526,.126],.104,red,10,true,0,.39);
  tube([0,1.108,.126],[0,1.239,.126],.106,ivory,10,false);
  box(.036,1.554,.134,.233,.052,.058,steel);
  wire([[-.05,1.51,.132],[-.145,1.46,.154],[-.173,1.214,.123],[-.16,.984,.14]],.017,black);
  box(0,1.938,.02,.328,.316,.033,red);
  box(0,1.954,.046,.031,.189,.022,ivory);
  for(const sign of [-1,1])box(.033*sign,1.901,.046,.028,.121,.022,ivory,[0,0,-sign*.74]);
 }
 // Lengths of surface-mounted steam and return line. Gaps are intentional.
 for(const [x,z,len] of [[54,332,7.4],[1183,498,8.5],[711,65,6.8],[767,388,5.7],[55,859,10.5],
  [367,611,6.5],[569,1147,8.6],[1183,779,11.3],[1001,613,7.3],[831,519,4.35],[875,1146,7.86]]){
  const {tube,box}=wall(x,z,len);
  for(const y of [.384,.61]){
   const col=y>.4?rust:steel;
   tube([-len/2,y,.105],[len/2,y,.105],.075,col,8);
   for(let j=-len/2+.125;j<len/2;j+=2.64){
    tube([j-.045,y,.105],[j+.045,y,.105],.092,rim,8,false);
    if(y<.5)box(j,.48,.043,.097,.529,.082,iron);
   }
  }
 }
}

function markings(frame,random){
 // Short, broken inspection boundaries. Leave the walkable surface at y=0.
 for(const [x,z,a,len] of [[91,356,90,15],[1144,403,90,14],[437,357,-45,10.2],
    [660,501,0,11.5],[1032,662,0,10.8],[155,824,90,16],[1048,984,0,8.15]]){
  const {box}=frame(X(x),Z(z),a*pi/180);
  for(const side of [-1,1]){
   for(let u=-len*.5;u<len*.5-1;u+=1.9+random()*.51){
    const w=.73+random()*1.38;
    if(random()>.18)box(u+w/2,.004,side*1.67,w,.005,.043+random()*.027,random()>.3?0x846533:0x715833);
   }
  }
 }
 // A former briefing circle, not a new objective or trigger.
 for(let i=0;i<64;i++){
  if(i%16===0||i%16===15||random()<.14)continue;
  const a=i*pi/32;
  const {box}=frame(X(676)+10.2*Math.cos(a),Z(896)+10.2*Math.sin(a),a+pi/2);
  box(0,.003,0,.975,.005,.092,0x86704a);
  if(i%4===0)box(0,.003,.21,.068,.005,.24,0x86704a);
 }
 for(const [x,z,a] of [[96,273,0],[207,531,90],[675,363,0],[530,606,0],[916,610,0],
  [1091,548,90],[318,891,90],[661,724,0],[944,831,90],[676,1107,0],[892,115,0]]){
  const {box}=frame(X(x),Z(z),a*pi/180);
  for(let j=-4;j<=4;j++){
   if(random()>.13)box(j*.296,.005,0,.141,.006,.336,0x8d703c,[0,.54,0]);
  }
 }
 for(const [x,z,n] of [[111,118,3],[943,117,3],[359,382,4],[517,218,2],[199,773,4],[331,688,2],
  [357,1097,3],[739,928,3],[604,823,2],[1092,871,3],[1020,1026,3],[826,491,2]]){
  papers(frame(X(x),Z(z),random()*pi),0,.003,0,n,random);
 }
}

function utilities(level,frame,random){
 const h=level.ceilingHeight;
 const routes=[
  // start, finish in plan coordinates, plant type
  [63,254,63,486,'duct'],[174,85,623,85,'tray'],[769,126,1108,126,'pipe'],
  [652,190,769,190,'tray'],[192,294,192,516,'pipe'],[270,341,437,508,'duct'],
  [512,440,621,331,'tray'],[516,159,616,260,'pipe'],[756,430,865,321,'pipe'],
  [883,516,963,436,'tray'],[1099,258,1099,593,'duct'],[1069,206,1198,206,'pipe'],
  [173,564,877,564,'pipe'],[545,442,545,593,'tray'],
  [68,594,68,1066,'pipe'],[211,594,211,1066,'duct'],
  [363,595,363,861,'tray'],[409,692,782,692,'pipe'],[878,691,1199,691,'duct'],
  [545,791,802,791,'tray'],[485,921,865,921,'pipe'],
  [414,925,414,1165,'duct'],[444,1134,961,1134,'tray'],
  [956,766,956,918,'tray'],[973,1056,1158,1056,'pipe'],[1180,725,1180,1163,'tray']
 ];
 for(const [ax,az,bx,bz,kind] of routes){
  const len=Math.hypot(X(bx)-X(ax),Z(bz)-Z(az));
  const {box,tube,wire}=frame(X((ax+bx)/2),Z((az+bz)/2),Math.atan2(bz-az,bx-ax));
  const a=-len/2,b=len/2;
  if(kind==='duct'){
   const y=h-.19,w=.57+random()*.22;
   box(0,y,0,len,.293,w,steel);
   for(let u=a+.41;u<b;u+=2.65){
    box(u,y,0,.052,.323,w+.046,rim);
    box(u,h-.184,-w*.5-.027,.036,.362,.031,iron);
    box(u,h-.184,w*.5+.027,.036,.362,.031,iron);
   }
   const count=1+Math.floor(len/12);
   for(let i=0;i<count;i++){
    const u=a+len*(i+.53)/count;
    box(u,y-.158,0,1.148,.041,w*.76,black);
    for(let j=-3;j<=3;j++)box(u+j*.147,y-.182,0,.065,.033,w*.71,rim,[0,0,.29]);
   }
  }else if(kind==='pipe'){
   const y=h-.227,col=random()>.45?rust:0x665244;
   for(const [v,r,c] of [[-.137,.099,col],[.129,.067,steel]]){
    tube([a,y,v],[b,y,v],r,c,9);
    for(let u=a+.222;u<b;u+=4.18){
     tube([u-.051,y,v],[u+.051,y,v],r+.019,iron,9,false);
     if(v>0){
      box(u,y-.122,0,.074,.046,.622,rim);
      for(const side of [-1,1])box(u,h-.17,side*.288,.042,.34,.041,rim);
     }
    }
    for(let i=0;i<len/9;i++){
     const u=a+(i+.27)*Math.min(9,len);
     if(u+.26<b)tube([u,y,v],[u+.179,y,v],r+.004,v>0?olive:ochre,9,false);
    }
   }
  }else{
   for(const side of [-1,1])box(0,h-.264,side*.233,len,.139,.046,iron);
   for(const [side,c] of [[-.113,black],[.026,cord],[.133,rust]])box(0,h-.25,side,len,.068,.066,c);
   for(let u=a+.17,j=0;u<b;u+=.92,j++){
    box(u,h-.312,0,.07,.043,.461,rim);
    if(j%4===0)for(const side of [-1,1])box(u,h-.151,side*.236,.037,.302,.046,rim);
   }
   // Slack pairs remain above 3.4 m, and only on selected trays.
   const start=a+len*(.14+random()*.32),fall=.139+random()*.109;
   const span=Math.min(4,len*.43);
   for(let n=0;n<2;n++){
    const path=[];
    for(let i=0;i<=8;i++){
     const t=i/8;
     path.push([start+t*span,h-.249-(fall+n*.045)*4*t*(1-t),-.08+.086*n+.119*Math.sin(2*pi*t)]);
    }
    wire(path,.021,n?0x352c22:cord);
   }
   const u=b-.49;
   box(u,h-.174,.436,.406,.281,.369,steel);
   wire([[u,h-.163,.421],[u,h-.229,.821],[u+.34,h-.048,1.018],[u+.34,h-.014,1.018]],.029);
  }
 }
}

function luminaires(level,frame){
 const h=level.ceilingHeight;
 for(const l of level.lamps){
  const {box,tube}=frame(l.x,l.z,l.angle);
  const y=l.y;
  if(l.type==='white'){
   box(0,h-.057,0,.769,.114,.233,black);
   box(0,y+.058,0,1.364,.111,.396,iron);
   box(0,y-.012,0,1.19,.052,.319,0x949687);
   for(const side of [-1,1]){
    const z=.08*side;
    tube([-.566,y-.061,z],[.566,y-.061,z],.047,l.color,8,true,2.37);
    box(0,y-.096,.183*side,1.299,.039,.03,rim);
    box(.629*side,y-.054,0,.078,.143,.389,rim);
   }
   for(let i=-2;i<=2;i++)box(i*.248,y-.125,0,.022,.023,.382,iron);
  }else if(l.type==='red'){
   tube([0,y+.047,0],[0,h,0],.149,iron,12);
   tube([0,y+.019,0],[0,y+.086,0],.224,rim,12);
   tube([0,y-.199,0],[0,y+.019,0],.159,l.color,12,true,2.37);
   for(const dy of [-.206,-.071])tube([0,y+dy-.013,0],[0,y+dy+.013,0],.187,iron,12,false);
   for(let i=0;i<7;i++){
    const a=2*pi*i/7;
    box(.177*Math.cos(a),y-.085,.177*Math.sin(a),.021,.264,.021,iron);
   }
  }else{
   tube([0,y+.105,0],[0,h,0],.039,steel);
   tube([0,y+.118,0],[0,h-.028,0],.089,iron);
   tube([0,y-.055,0],[0,y+.137,0],.343,iron,16,true,0,.28);
   tube([0,y-.073,0],[0,y-.038,0],.351,rust,16);
   tube([0,y-.082,0],[0,y-.069,0],.304,l.color,16,true,1.38);
   tube([0,y-.185,0],[0,y-.08,0],.099,l.color,12,true,2.55);
   for(let j=0;j<3;j++)box(0,y-.198,0,.037,.027,.362,iron,[0,j*pi/3,0]);
  }
 }
}

export function complexDressing(level){
 if(cachedBatches)return cachedBatches;
 const {frame,finish}=workshop(),random=randomStream(90187);
 furnish(level,frame,random);
 serviceWalls(level,frame,random);
 markings(frame,random);
 utilities(level,frame,random);
 luminaires(level,frame);
 cachedBatches=finish();
 return cachedBatches;
}

export function clearDressing(){cachedBatches=null;}
