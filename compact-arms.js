import * as T from './three.module.min.js';
import {PropParts} from './prop-geometry.js';

// Third-person silhouettes only. One non-textured vertex-colour mesh per type,
// instanced across the entire team. Shoulder origin is the standard gun joint.
export function compactArms(kind){
 const p=new PropParts(),dark=0x23343b,light=0x87969b,copper=0xc17a38;
 const box=(c,x,y,z,w,h,d,r)=>p.box(c,[x,y,z],[w,h,d],r);
 const tube=(c,x,y,z,r,h,vertical=false)=>p.add(new T.CylinderGeometry(r,r,h,8),c,[x,y,z],vertical?[0,0,0]:[Math.PI/2,0,0]);
 if(kind==='revolver'){
  box(0x83533b,0,-.07,.016,.064,.142,.07,[-.21,0,0]);
  box(dark,0,.014,-.044,.061,.092,.13);
  box(light,0,.031,-.171,.061,.059,.183);
  tube(dark,0,.031,-.253,.025,.051);
  tube(light,0,.011,-.061,.051,.079);
  box(copper,0,.023,-.175,.063,.011,.128);
  box(dark,0,.069,-.238,.01,.022,.018);
 }else if(kind==='crossbow'){
  box(dark,0,0,-.171,.093,.081,.54);
  box(0x48716b,0,-.011,.108,.078,.086,.163);
  box(light,0,.041,-.236,.044,.013,.336);
  box(dark,0,.069,-.033,.05,.074,.064);
  for(const s of [-1,1]){
   box(0x446b64,s*.124,0,-.329,.30,.042,.062,[0,-s*.48,0]);
   tube(dark,s*.244,0,-.27,.035,.043,true);
   box(0x94cdb3,s*.123,.025,-.167,.33,.007,.009,[0,s*.70,0]);
  }
  box(copper,0,.052,-.245,.012,.012,.406);
 }else{
  box(dark,0,0,-.063,.114,.124,.293);
  tube(light,0,.022,-.349,.044,.35);
  tube(dark,0,.022,-.519,.053,.093);
  tube(copper,0,.022,-.47,.054,.025);
  tube(0xb05230,0,-.145,-.132,.066,.189,true);
  tube(dark,0,-.192,-.132,.071,.028,true);
  box(0xbf7641,0,.044,-.184,.14,.022,.2);
  box(dark,.048,.02,-.343,.022,.04,.242);
 }
 return p.finish();
}
// Use the original blocks only when the result camera builds its static poses.
export function portraitArms(model,rest){
 if(model.moving)return compactArms(model.kind).scale(1.36,1.36,1.36);
 const parts=new PropParts(),nodeMatrix=new T.Matrix4();
 function visit(node,parent){
  if(!node.visible||node===model.flash||node===model.shell)return;
  node.updateMatrix();
  const matrix=new T.Matrix4().multiplyMatrices(parent,rest.get(node)||node.matrix);
  if(node.isMesh&&!node.material.transparent){
   const g=node.geometry,{position,color}=g.attributes,count=g.userData.stock;
   if(count!=null||color){
    const v=parts.point;
    for(let j=0,limit=count??g.index?.count??position.count;j<limit;j++){
     const i=g.index?g.index.getX(j):j;
     v.fromBufferAttribute(position,i).applyMatrix4(matrix);
     parts.positions.push(v.x,v.y,v.z);
     parts.colors.push(color.getX(i),color.getY(i),color.getZ(i));
    }
   }else parts.add(g.clone().applyMatrix4(matrix),node.material.color.getHex());
  }
  for(const child of node.children)visit(child,matrix);
 }
 if(model.item){model.item.updateMatrix();visit(model.item,model.item.matrix.clone().invert());}
 else for(const child of model.root.children)visit(child,nodeMatrix);
 return parts.finish();
}
