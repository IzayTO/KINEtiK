import {makeCollider,rectPoly} from './physics.js';
import {mapProps} from './reactive-props.js';

// Centre lines traced in the coordinate system of the supplied floor plan.
// Each break between strokes is an open passage.
const walls=[
 [[39,49],[1200,49],[1200,1165],[39,1165],[39,49]],
 [[174,49],[174,86]],[[174,132],[174,166],[121,166]],[[39,166],[74,166]],
 [[151,166],[151,486]],[[39,254],[74,254]],[[121,254],[151,254]],
 [[39,486],[74,486]],[[123,486],[174,486],[174,518]],[[174,566],[174,594]],
 [[39,594],[270,594]],[[320,594],[495,594]],[[576,594],[898,594]],[[941,594],[1200,594]],
 [[246,246],[217,215],[318,115],[403,201]],[[366,243],[494,115],[529,149],[560,120],[655,216],[625,246]],
 [[274,274],[302,302]],[[337,274],[246,365],[414,538],[477,477]],
 [[506,214],[624,331],[509,449]],[[581,289],[599,271]],[[624,331],[639,344],[657,351]],
 [[703,361],[720,361],[746,357],[768,350],[786,340]],
 [[854,305],[815,262],[910,165],[974,229]],[[1004,250],[904,351]],[[882,332],[984,437],[963,458]],
 [[840,288],[728,402],[878,546],[936,485]],[[878,546],[878,594]],
 [[1069,526],[1069,257],[1123,257]],[[1109,257],[1109,163],[1127,163]],[[1162,162],[1200,162]],
 [[1169,256],[1200,256]],[[1069,568],[1069,594]],
 [[624,49],[624,117],[671,165],[769,165],[769,132]],[[769,49],[769,86]],
 [[243,594],[243,861],[408,861],[408,829]],[[408,594],[408,771]],[[408,735],[491,735],[530,771]],
 [[849,594],[849,668],[818,668],[767,732]],[[839,797],[912,725],[1200,725]],
 [[39,1066],[80,1066]],[[124,1066],[244,1066]],[[244,1094],[244,925],[445,925],[445,985]],
 [[244,1134],[244,1165]],[[445,1034],[445,1165]],
 [[932,799],[932,766],[1158,766],[1158,1088],[962,1088],[937,1063]],[[962,1088],[962,1165]],
 [[918,1035],[918,969],[932,969],[932,858]],[[932,918],[1083,918]],[[1130,918],[1158,918]]
];
const rooms=[
 ['01 · Archivo',116,814,150,320],['02 · Operaciones',434,371,190,160],
 ['03 · Control',908,271,110,100],['04 · Sala de juntas',676,895,285,265],
 ['05 · Sistemas',1042,839,150,95],['06 · Recepción',731,484,190,145]
];
// Mounts stay in plan coordinates. Throw, gain, edge power and rotation are
// authored separately: the emergency passages need a much tighter pool.
const H=4;
const fixtures=[
 [116,83,'white',6.7,2.94,1.72,0],
 [98,211,'red',5.95,5.05,1.52,90],
 [91,370,'white',8.4,3.35,1.72,90],
 [272,470,'white',7.95,3.28,1.9,45],
 [439,320,'warm',9.45,4.22,1.65,-45],
 [567,190,'white',6.9,3.74,1.76,45],
 [731,225,'white',8.3,3.55,1.66,0],
 [1044,97,'white',8.95,3.16,1.72,0],
 [910,235,'red',7.65,5.54,1.58,45],
 [991,335,'white',7.25,3.02,1.89,-45],
 [1155,396,'warm',7.9,4.55,1.59,90],
 [639,467,'white',10.2,3.72,1.84,0],
 [1111,632,'white',7.6,3.41,1.76,0],
 [303,718,'white',7.45,3.18,1.74,90],
 [135,809,'white',9.35,3.82,1.73,90],
 [670,835,'white',10.65,3.55,1.86,0],
 [1038,831,'warm',7.25,4.27,1.82,0],
 [1042,973,'white',8,3.66,1.66,0],
 [340,971,'white',8.15,3.45,1.61,0],
 [127,1110,'red',6.45,5.25,1.72,0],
 [1076,1122,'red',6.2,5.72,1.69,0]
];
const scale=.084, X=x=>(x-620)*scale,Z=y=>(y-607)*scale;
export function createComplex(){
 // Keep the high-contrast plan swatches used by the HUD independent of the
 // dark surface finishes in the level.
 const solids=[],visuals=[],labels=[],targets=[],palette={cement:0x8c8d83,sage:0x899b92,slate:0x8898a4,clay:0xa09187,
  plaster:0x9c9ba6,deck:0x656770,soffit:0x727570,graphite:0x434953,oak:0x978473,cloth:0x596e72,display:0x88b3ae};
 function box(id,x,y,z,w,h,d,mat,solid=true,angle=0){
  visuals.push({id,type:'box',x,y,z,w,h,d,mat,angle});
  if(solid)solids.push(makeCollider(rectPoly(x,z,w,d,angle),y-h/2,y+h/2,id));
 }
 box('ground',0,-.2,0,99,.4,95,'deck');
 // The underside is both the rendered soffit and the collision plane.
 // Keep the old upper bound outside the playable navigation volume.
 const roofTop=7.2;
 box('roof',0,H+.25,0,99,.5,95,'soffit',false);
 solids.push(makeCollider(rectPoly(0,0,99,95),H,roofTop,'roof'));
 const wallColor=(x,z)=>z>917?'slate':z>745?(x>900?'clay':'sage'):z>595?'plaster':x<176?'slate':x<620?'sage':x>1050?'clay':'cement';
 function stroke(points,mat){
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[c,d]=points[i],angle=Math.atan2(d-b,c-a),length=Math.hypot(d-b,c-a)*scale+.18;
   const x=X((a+c)/2),z=Z((b+d)/2);
   box('partition',x,H/2,z,length,H,1.12,mat,true,angle);
   box('trim · plinth',x,.23,z,length,.46,1.16,'graphite',false,angle);
   box('trim · service rail',x,H-.84,z,length,.105,1.15,'soffit',false,angle);
  }
 }
 for(const line of walls)stroke(line,wallColor(...line[0]));
 for(const [a,b] of [[-84,-52],[-39,38],[49,82],[96,128],[143,262]]){
  // The north-west quadrant is continuous to its radial office divider.

  const line=[],start=a,end=b;
  for(let i=0,n=Math.ceil((end-start)/8);i<=n;i++){const t=(start+(end-start)*i/n)*Math.PI/180;line.push([676+193*Math.cos(t),896+189*Math.sin(t)]);}
  stroke(line,'cement');
 }
 // Cluster furniture against the perimeter of occupied rooms, with clear circulation in front.
 function workstation(px,pz,angle){
  const x=X(px),z=Z(pz),c=Math.cos(angle),s=Math.sin(angle);
  const part=(id,u,y,v,w,h,d,mat,solid=false)=>box(id,x+u*c-v*s,y,z+u*s+v*c,w,h,d,mat,solid,angle);
  part('desk',0,.79,0,2.15,.12,.87,'oak',true);
  for(const u of [-.88,.88])part('desk support',u,.38,0,.12,.76,.73,'graphite',true);
  part('computer',.74,.35,-.03,.31,.68,.58,'graphite',true);
  part('monitor stand',0,.99,-.18,.12,.29,.12,'graphite');
  part('monitor',0,1.35,-.18,.96,.53,.07,'graphite');part('screen',0,1.35,-.135,.87,.43,.02,'display');
  part('keyboard',0,.869,.16,.63,.038,.20,'graphite');part('chair',0,.48,1,.64,.17,.63,'cloth',true);
  part('chair back',0,.85,1.27,.64,.64,.12,'cloth',true);part('chair base',0,.23,1,.27,.45,.27,'graphite');
 }
 for(const [x,z,a] of [[104,69,0],[289,105,0],[489,78,0],[693,82,0],[1020,70,0],[1135,316,90],[316,348,-45],[450,456,135],[911,208,45],[820,421,-45],[76,685,-90],[75,842,-90],[319,825,180],[298,1130,180],[1015,789,0],[1128,995,90],[931,694,180]])workstation(x,z,a*Math.PI/180);
 for(const [x,z] of [[665,901],[350,1015],[748,521]]){
  box('sofa',X(x),.37,Z(z),3,.73,1.02,'cloth');box('sofa back',X(x),.91,Z(z)-.46,3,.74,.18,'cloth');
  for(const side of [-1,1])box('armrest',X(x)+side*1.43,.73,Z(z),.18,.38,.99,'graphite');
  box('coffee table',X(x),.38,Z(z)+1.85,1.4,.75,.6,'oak');
 }
 for(const [px,pz] of [[72,340],[261,699],[1119,849],[469,561],[1011,103]])for(let i=0;i<2;i++){
  box('archive cabinet',X(px)+i*.86,.92,Z(pz),.82,1.84,.63,'slate');
  for(const y of [.42,.95,1.49])box('drawer pull',X(px)+i*.86,y,Z(pz)+.32,.25,.045,.05,'graphite',false);
 }
 // Recessed floor grilles and wall-mounted room identifiers.
 for(const [px,pz] of [[975,157],[545,550],[92,882],[672,992],[998,515]]){
  box('vent recess',X(px),.009,Z(pz),.95,.018,1.28,'graphite',false);
  for(let i=0;i<6;i++)box('vent rib',X(px),.022,Z(pz)+(i-2.5)*.18,.84,.02,.045,'slate',false);
 }
 for(const [px,pz,text,sub,angle] of [
  [1031,57,'B–03','CONTROL DE ACCESOS',0],[136,602,'C–17','ARCHIVO GENERAL',0],
  [1018,774,'A–12','SISTEMAS',0],[304,933,'B–11','ADMINISTRACIÓN',0],
  [690,157,'09','PLANTA TÉCNICA',Math.PI],[477,585,'OPERACIONES','COMPLEJO 09',Math.PI]
 ])labels.push({x:X(px),y:2.05,z:Z(pz),text,sub,w:2.65,angle,color:'white'});
 const lamps=fixtures.map(([x,z,type,r,gain,edge,angle])=>({
  x:X(x),z:Z(z),y:H-(type==='warm'?.32:type==='red'?.23:.17),
  r,gain,edge,type,angle:angle*Math.PI/180,color:type==='red'?0xff3135:type==='warm'?0xffbd78:0xd5e6f5,n:[0,-1,0],wall:false}));
 const zones=rooms.map(([name,x,z,w,d])=>({name,x:X(x),z:Z(z),w:w*scale,d:d*scale}));
 const anchors=a=>a.map(([x,z])=>[X(x),Z(z)]);
 const spawnAnchors={blue:anchors([[660,1060],[350,1090],[596,905]]),red:anchors([[786,100],[418,83],[1010,165]])};
 const sites=anchors([[103,300],[205,488],[269,150],[413,408],[550,184],[684,106],[751,312],[925,274],[1152,446],[986,528],[808,523],[256,550],[110,750],[326,757],[335,1015],[538,1120],[637,835],[986,856],[1071,1004],[1083,1119],[1115,654],[574,646],[501,851],[72,1122]]);
 const pool=sites.map(pos=>({pos,order:Math.random()})).sort((a,b)=>a.order-b.order);
 const props=[];
 for(const {pos:[x,z]} of pool){
  if(props.some(([,a,,b])=>Math.hypot(x-a,z-b)<8)||solids.some(c=>c.bottom<1.6&&c.top>.05&&x>c.minX-.6&&x<c.maxX+.6&&z>c.minZ-.6&&z<c.maxZ+.6))continue;
  const drum=props.length%2===0;props.push([drum?'drum':'tank',x,drum?.52:.68,z]);if(props.length===10)break;
 }
 for(const [px,pz] of [[148,604],[1047,776],[319,935]])props.push(['panel',X(px),1.35,Z(pz),0]);
 return {id:'complejo09',name:'Complejo 09',indoor:true,ceilingHeight:H,palette,width:99,depth:95,bounds:{minX:-48,maxX:48,minZ:-46,maxZ:46},
 solids,visuals,labels,targets,zones,lamps,shadows:[],navLinks:[],spawn:{x:X(660),y:0,z:Z(1060),yaw:0},spawnAnchors,
 bases:{blue:spawnAnchors.blue[0],red:spawnAnchors.red[0]},objectiveZones:anchors([[411,365],[90,815],[677,855],[1060,651]]),
 reactiveSites:mapProps('complejo09',solids,props)};
}
