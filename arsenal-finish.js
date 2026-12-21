import * as T from './three.module.min.js';
import {paneledBody} from './prop-geometry.js';

// One opaque atlas for the entire first-person rack. Coordinates in the art
// descriptions are in millimetres in each part's own animated coordinate frame.
export const ink=0x15212a,gun=0x34454e,ti=0x889da3,lip=0xc1cbca,black=0x10181c,
 amber=0xed9d43,ice=0x66e0c6,clay=0x97452c,brass=0xc69856,bone=0xe1d7ba;
const plates=['K-09  314','S-07  12G','P-12  084','L-04  472','R-01  001','B-09  092','F-06  670','R-12  541',
 'FILO','T-09','M-26','N-09','RX-2','K-09','FUEL 06','SAFE','12','09','01','08','04','KINE','JET','GAS',
 'TALON','AIR','MAX','III','032','R-12','UP','K'];
const type={
 A:'25755',B:'65656',C:'34443',D:'65556',E:'74747',F:'74744',G:'34553',I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'57775',O:'25552',P:'65644',R:'65655',S:'34316',T:'72222',U:'55557',X:'55255',
 0:'75557',1:'26227',2:'71647',3:'71317',4:'55711',5:'74717',6:'74757',7:'71122',8:'75757',9:'75717','-':'00700',' ':'00000'
};
function mill(){
 const N=512,bytes=new Uint8Array(N*N*4);
 let seed=7919;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const put=(x,y,r,g=r,b=r)=>{
  const p=(y*N+x)*4;bytes[p]=Math.min(255,Math.max(0,r));bytes[p+1]=Math.min(255,Math.max(0,g));bytes[p+2]=Math.min(255,Math.max(0,b));bytes[p+3]=255;
 };
 for(let i=0;i<8;i++){
  const X=(i%4)*128,Y=(i>>2)*128;
  for(let y=0;y<128;y++){
   const streak=random()-.5;
   for(let x=0;x<128;x++){
    const u=x/128,v=y/128,n=random()-.5,grain=Math.sin(y*.69+Math.sin(x*.048)*1.4+Math.sin(x*.13+y*.1));
    const a=(x+y)%10,b=(x-y+130)%10;
    let k=226+n*16;
    switch(i){
     case 0:k+=streak*18+10*Math.sin(5*v)+4*Math.sin(x*.1+y*.4);break; // bead blasted
     case 1:k+=(a<2||b<2?-79:a===2||b===2?23:-10);break; // crosshatch
     case 2:k+=((x+y>>3)&1?Math.sin(x*1.7):Math.sin(y*1.7))*17+((x+y)%8<2?-44:-14);break;
     case 3:k+=grain*18+Math.sin(1.6*y+grain*2)*7+streak*10;break;
     case 4:k+=streak*29+24*Math.sin(10*v)+8*Math.cos(22*v);break;
     case 5:k=145+75*v+58*Math.exp(-((u+v*.48-.76)**2)*104)+n*6;break;
     case 6:k=(x+y>>4)&1?235+n*20:35+n*14;break;
     case 7:k+=n*24+Math.sin(y*.21)*4;break;
    }
    put(X+x,Y+y,k);
   }
  }
  if(i===0||i===4||i===7)for(let j=0;j<43;j++){
   const x=random()*122|0,y=random()*125|0,len=2+random()*12;
   for(let k=0;k<len&&x+k<128;k++)put(X+x+k,Y+y+(k>>3),random()*38+211);
  }
 }
 for(let i=0;i<plates.length;i++){
  const x0=i%4*128,y0=256+(i>>2)*32,word=plates[i],scale=Math.min(4,Math.floor(108/(4*word.length)));
  for(let y=0;y<32;y++)for(let x=0;x<128;x++){
   const line=(y===3||y===28)&&x>5&&x<122;
   put(x0+x,y0+y,line?115:22,line?125:31,line?128:37);
  }
  let start=64-((word.length*4-1)*scale>>1);
  for(const c of word){
   const glyph=type[c];
   for(let row=0;row<5;row++)for(let bit=0;bit<3;bit++)if(+glyph[row]&(4>>bit))
    for(let px=0;px<scale;px++)for(let py=0;py<4;py++)
     put(x0+start+bit*scale+px,y0+22-row*4+py,225,231,218);
   start+=4*scale;
  }
 }
 const atlas=new T.DataTexture(bytes,N,N);atlas.generateMipmaps=true;atlas.magFilter=T.LinearFilter;
 atlas.minFilter=T.LinearMipmapLinearFilter;atlas.needsUpdate=true;atlas.name='KINEtiK • Acabados';
 return new T.MeshPhongMaterial({map:atlas,vertexColors:true,specular:0x35444a,shininess:32});
}
export function armFinish(){return mill();}
const rotX=[Math.PI/2,0,0],rotZ=[0,0,-Math.PI/2],identity=[0,0,0];
export class Part{
 constructor(){
  this.wrapCuts=[];this.p=[];this.n=[];this.c=[];this.u=[];this.color=new T.Color();this.tf=new T.Object3D();this.base=0;
 }
 // Imported, already-batched parts often have no UVs. Planar charting
 // follows the dominant normal so a long receiver keeps a brushed grain.
 ingest(g,col,surface=0,project=false){
  const {position:p,normal:n,uv,color}=g.attributes,idx=g.index;
  // Preserve original primitive boundaries through batching, without splitting draws.
  this.wrapCuts.push(...(g.userData.wrapCuts||[idx?.count??p.count]));
  const tile=surface<8?surface:surface-8,dx=(tile%4)*128,dy=surface<8?(tile>>2)*128:256+(tile>>2)*32;
  if(col!=null)this.color.setHex(col);
  for(let j=0,N=idx?idx.count:p.count;j<N;j++){
   const i=idx?idx.getX(j):j,x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=n.getX(i),b=n.getY(i),c=n.getZ(i);
   this.p.push(x,y,z);this.n.push(a,b,c);
   if(col==null&&color)this.c.push(color.getX(i),color.getY(i),color.getZ(i));
   else this.c.push(this.color.r,this.color.g,this.color.b);
   let u,v;
   if(uv&&!project){u=uv.getX(i);v=uv.getY(i);}
   else{
    const front=Math.abs(c)>.71,top=Math.abs(b)>.71;
    u=.5+(front?x:z)*.40;v=.5+(top?x:y)*1.35;
   }
   this.u.push((dx+3+122*Math.max(0,Math.min(1,u)))/512,(dy+3+(surface<8?122:26)*Math.max(0,Math.min(1,v)))/512);
  }
  return this;
 }
 add(g,c,x=0,y=0,z=0,rot=identity,s=0){
  const t=this.tf;t.position.set(x*.001,y*.001,z*.001);t.rotation.set(...rot);t.updateMatrix();
  this.ingest(g.applyMatrix4(t.matrix),c,s);g.dispose();return this;
 }
 box(c,x,y,z,w,h,d,s=0,rot=identity){return this.add(new T.BoxGeometry(w*.001,h*.001,d*.001),c,x,y,z,rot,s);}
 tube(c,x,y,z,r,len,axis='z',s=4,sides=12,r2=r){
  return this.add(new T.CylinderGeometry(r2*.001,r*.001,len*.001,sides),c,x,y,z,axis==='z'?rotX:axis==='x'?rotZ:identity,s);
 }
 ring(c,x,y,z,r,thick,axis='z',count=18){
  return this.add(new T.TorusGeometry(r*.001,thick*.001,5,count),c,x,y,z,axis==='z'?identity:axis==='x'?[0,Math.PI/2,0]:rotX,4);
 }
 rail(c,x,y,z,w,h,d,s=0,rot=identity){
  const b=Math.min(.014,d*.00017),l=d*.0005;
  return this.add(paneledBody([[-l,w*.0008,h*.0008],[-l+b,w*.001,h*.001],[l-b,w*.001,h*.001],[l,w*.0008,h*.0008]]),c,x,y,z,rot,s);
 }
 rod(c,a,b,r,s=0,sides=7){
  const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),len=dir.length();
  const g=new T.CylinderGeometry(r*.001,r*.001,len*.001,sides);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
  return this.add(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,identity,s);
 }
 hose(c,pts,r,s=1){
  return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p).multiplyScalar(.001))),pts.length*3,r*.001,7,false),c,0,0,0,identity,s);
 }
 bolt(x,y,z,r=4){
  const d=Math.sign(x)||1;
  this.tube(ti,x,y,z,r,2,'x',4,6);
  this.tube(black,x+d*1.15,y,z,r*.48,.6,'x',0,6);
 }
 tag(id,x,y,z,width,side=-1,tint=0xffffff){
  this.add(new T.PlaneGeometry(width*.001,width*.00025),tint,x,y,z,[0,side*Math.PI/2,0],8+id);
 }
 geometry(){
  const g=new T.BufferGeometry();
  for(const [k,t,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.u,2]])g.setAttribute(k,new T.Float32BufferAttribute(t,n));
  g.computeBoundingSphere();g.userData.stock=this.base;g.userData.wrapCuts=this.wrapCuts;return g;
 }
 attach(parent,mat){
  const m=new T.Mesh(this.geometry(),mat);m.name='Carcasa';parent.add(m);return m;
 }
 // Collapse legacy rigid meshes into the same draw as their new cladding.
 absorb(root,skip){
  for(const mesh of [...root.children]){
   if(!mesh.isMesh||mesh.material.transparent||skip?.includes(mesh))continue;
   mesh.updateMatrix();
   const hex=mesh.material.color.getHex();
   const s=hex===0x9b8062?3:hex===0x1d2930?1:hex===0x687b81?4:0;
   this.ingest(mesh.geometry.applyMatrix4(mesh.matrix),hex,s,true);
   mesh.removeFromParent();mesh.geometry.dispose();
  }
  this.base=this.p.length/3;return this;
 }
}
