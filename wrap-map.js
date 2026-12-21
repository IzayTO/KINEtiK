import * as T from './three.module.min.js';

// The original UV channel remains the machined finish. This chart is in metres
// in the weapon's rest pose. Only the chart and coverage vary between models.
export const vertical=new Set(['grenade','dummy','molotov','gas','antidote']);
const protectedInlay=new Set([0x66e0c6,0xe8daff,0x9466ff,0x997aff,0xb07bff,0x345b68,0xf2c988,0x94cdb3]);
const graphite=0x10181c;
function zone(kind,role,x,y,z,w,h,d,color,compact,mark){
 // 0 protected, 1 integral, 2 both. The mask never bisects a rigid part.
 if(mark||protectedInlay.has(color))return 0;
 if(color===0x61b8a8&&(kind==='sniper'||role==='barrel'||y>.074))return 0;
 if(kind==='sniper'&&y>.105&&d<.009&&w>.067)return 0;
 if(kind==='antidote'&&([0x3cb1a8,0x62c7bd].includes(color)||y<-.117||y>.18))return 0;
 if(kind==='molotov'&&y>.223)return 0;
 if(kind==='crossbow'&&compact&&color===0xc17a38)return 0;
 if(kind==='singularity'&&color===0x493265)return 0;
 if((color===0xed9d43||color===0xffbb66)&&Math.max(w,h,d)<.025)return 0;
 if(role!=='body'&&role!=='slide')return 1;
 if(kind==='knife')return (compact?z>.065:z<-.086)?2:1;
 if(kind==='grenade'||kind==='dummy'||kind==='gas')return y<.096&&w>.022?2:1;
 if(kind==='molotov')return y<.117?2:1;
 if(kind==='antidote')return y>=-.088&&y<.086&&w>.035?2:1;
 if(kind==='rocket')return y>-.09&&y<.12&&z>-.675&&z<.338&&Math.max(w,d)>.062?2:1;
 if(compact){
  switch(kind){
   case 'rifle':case 'shotgun':return w>.065&&y>-.048?2:1;
   case 'pistol':return w>.07&&y>=0?2:1;
   case 'sniper':return w>.07&&y<.038?2:1;
   case 'crossbow':return y<.039&&w>.062?2:1;
   case 'revolver':return z>-.14&&y>-.01&&h>.04&&w<.08?2:1;
   case 'flamer':return z>-.2&&y>=0&&w>.09?2:1;
   case 'singularity':return y>-.04&&d>.1?2:1;
  }
 }
 if(Math.max(w,h,d)<.036||color===graphite&&Math.max(w,h,d)<.078)return 1;
 switch(kind){
  case 'rifle':return z>-.61&&y<.072&&(y>-.062||z>.11)&&h>.016?2:1;
  case 'shotgun':return z>-.237&&y<.076&&(y>-.065||z>.119)&&h>.023?2:1;
  case 'sniper':return y<.059&&z>-.56&&(y>-.055||z>.11)&&h>.018?2:1;
  case 'pistol':return y>-.051&&y<.081&&z>-.237&&h>.015?2:1;
  case 'revolver':return y>=-.04&&y<.085&&z>-.16&&h>.02?2:1;
  case 'crossbow':return y<.036&&y>-.044&&(Math.abs(x)<.15||w>.09)&&h>.013?2:1;
  case 'flamer':return y>-.045&&y<.067&&z>-.272&&h>.03?2:1;
  case 'singularity':return y>-.038&&y<.088&&(z>-.24||Math.abs(x)>.057&&z<-.59)&&h>.032?2:1;
 }
 return 1;
}
function bounds(){return {minU:Infinity,minV:Infinity,maxU:-Infinity,maxV:-Infinity};}
function include(b,u,v){
 b.minU=Math.min(b.minU,u);b.minV=Math.min(b.minV,v);
 b.maxU=Math.max(b.maxU,u);b.maxV=Math.max(b.maxV,v);
}
function rect(b){
 const width=Math.max(.002,b.maxU-b.minU),height=Math.max(.002,b.maxV-b.minV);
 return {width,height,cx:(b.minU+b.maxU)/2,cy:(b.minV+b.maxV)/2};
}
export function charts(kind,items,compact=false,unit=1){
 const A=bounds(),B=bounds(),v=new T.Vector3(),colour=new T.Color();
 const upright=vertical.has(kind);
 for(const {geometry:g,matrix,role='body'} of items){
  const {position:p,color,uv}=g.attributes,points=new Float32Array(p.count*3);
  let first=0;
  const cuts=g.userData.wrapCuts;
  function mapPart(count){
   const last=first+count;
   let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
   for(let i=first;i<last;i++){
    v.fromBufferAttribute(p,i);if(matrix)v.applyMatrix4(matrix);
    const {x,y,z}=v;
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);z0=Math.min(z,z0);z1=Math.max(z,z1);
    // Slight oblique projection keeps rails, bevels and stock aligned across seams.
    // Bottles use the same continuous cylindrical chart around their vertical axis.
    const k=3*i;
    if(upright){
     const radius=(kind==='antidote'?.032:kind==='molotov'?.067:.086)*2*Math.PI;
     let u=Math.atan2(z,-x)/(2*Math.PI);
     if(i%3)u+=Math.round(points[3*(i-i%3)]/radius-u);
     points[k]=u*radius;points[k+1]=y+.12*x;
    }else{
     points[k]=(kind==='knife'&&compact?-z:z)+.18*x;
     points[k+1]=y+x*(kind==='crossbow'?.24:.57);
    }
   }
   const hex=color?colour.fromBufferAttribute(color,first).getHex():0;
   const mask=zone(kind,role,(x0+x1)*.5/unit,(y0+y1)*.5/unit,(z0+z1)*.5/unit,
    (x1-x0)/unit,(y1-y0)/unit,(z1-z0)/unit,hex,compact,!!cuts&&uv?.getY(first)>.5);
   for(let i=first;i<last;i++){
    const k=i*3;
    // Keep the front post and optical index visible even on a combined barrel.
    const m=role==='barrel'&&color&&colour.fromBufferAttribute(color,i).getHex()===0x61b8a8?0:mask;
    points[k+2]=m;
    if(!m)continue;
    include(B,points[k],points[k+1]);if(m===2)include(A,points[k],points[k+1]);
   }
   first=last;
  }
  if(cuts?.length)for(const n of cuts)mapPart(n);
  else if(!g.index&&(upright||kind==='knife'||role==='barrel'))while(first<p.count)mapPart(3);
  else mapPart(p.count);
  g.setAttribute('wrapPoint',new T.BufferAttribute(points,3));
 }
 return {classic:rect(A),full:rect(B)};
}
// Traverse only a weapon, never its rig, hand geometry, reticles or charms.
export function chartModel(model,kind,source,rest){
 const items=[],ignore=[model?.flash,model?.shell,model?.round,model?.needle,model?.arrow,...(model?.string||[])].filter(Boolean);
 const roles=new Map();
 for(const key of ['mag','barrel','bolt','pump','hammer','hub','slide','tank','cell','rotor','draw','circleSight','squareSight'])
  if(model?.[key])roles.set(model[key],key);
 function visit(node,matrix,role){
  if(ignore.includes(node))return;
  if(roles.has(node))role=roles.get(node);
  if(node.isMesh&&!node.material.transparent&&!node.material.isMeshBasicMaterial){
   items.push({geometry:node.geometry,node,matrix,role});
  }
  for(const child of node.children){
   child.updateMatrix();
   visit(child,new T.Matrix4().multiplyMatrices(matrix,rest.get(child)||child.matrix),role);
  }
 }
 visit(source,new T.Matrix4(),'body');
 return {items,frames:charts(kind,items)};
}
// Inverse image transform. The rotated bounds and legal pan interval are
// solved together, so every corner of the crop always remains on the image.
export function mapping(frame,params,aspect){
 const {width:w,height:h,cx,cy}=frame,p=params,angle=p.turn*Math.PI/180;
 const c=Math.cos(angle),s=Math.sin(angle);
 const rw=Math.abs(c)*w+Math.abs(s)*h,rh=Math.abs(s)*w+Math.abs(c)*h;
 const tile=p.fit==='repeat',stretch=p.fit==='stretch';
 const cover=Math.max(rw/aspect,rh);
 const width=(tile?w/p.repeatX:stretch?rw:cover*aspect)*p.zoom;
 const height=(tile?w/(aspect*p.repeatY):stretch?rh:cover)*p.zoom;
 const fx=(p.flipX?-1:1)/width,fy=(p.flipY?-1:1)/height;
 const sx=tile?width*.5:Math.max(0,width-rw)*.5,sy=tile?height*.5:Math.max(0,height-rh)*.5;
 const a=fx*c,b=-fx*s,d=fy*s,e=fy*c;
 return {a,b,c:.5-a*cx-b*cy-fx*p.x*sx,d,e,f:.5-d*cx-e*cy-fy*p.y*sy,sx,sy,width,height};
}
