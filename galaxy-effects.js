import * as T from './three.module.min.js';
import {radial} from './galaxy-core.js';
import {randomStream} from './navigation.js';
// Small shared instance pools. No scene nodes allocated on impact.
export function fieldFX(root){
 const t=new T.Object3D(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),color=new T.Color();
 const pools=[],rng=randomStream(86);
 function pool(g,m,n){
  const mesh=new T.InstancedMesh(g,m,n);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.count=0;mesh.visible=false;root.add(mesh);pools.push(mesh);return mesh;
 }
 const basic=(c,add=false)=>new T.MeshBasicMaterial({color:c,transparent:add,depthWrite:!add,blending:add?T.AdditiveBlending:T.NormalBlending,fog:false});
 const rocks=[];
 for(let j=0;j<3;j++){
  const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=.85+.18*Math.cos(7*x+2*y+j)*Math.sin(z*4+1);
   p.setXYZ(i,x*r,y*r*(.89+j*.17),z*r*(.98-j*.09));
   if(i%3===0)color.setHex(rng()<.27?0xffad39:rng()<.51?0x752812:0x38262b);
   c.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));rocks.push(pool(g,new T.MeshBasicMaterial({vertexColors:true}),52));
 }
 const trail=pool(new T.CylinderGeometry(.015,1,1,7,1,true),basic(0xff7738,true),92);
 const tail=pool(new T.CylinderGeometry(.03,.43,1,6,1,true),basic(0xffecc6,true),92);
 const flashes=pool(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:radial([[0,'#ffffdf'],[.2,'#ffc36ea0'],[1,'#fa792000']]),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),140);
 const sparks=pool(new T.OctahedronGeometry(.15),basic(0xffb260,true),320);
 const clamp=pool(new T.BoxGeometry(),basic(0x5b6574),84),led=pool(new T.BoxGeometry(),basic(0xffda83),84);
 function put(mesh,x,y,z,w,h,d,rot=0){
  if(mesh.count>=mesh.instanceMatrix.count)return;
  t.position.set(x,y,z);t.scale.set(w,h,d);
  if(typeof rot==='number')t.rotation.set(0,rot,0);else t.quaternion.copy(rot);
  t.updateMatrix();mesh.setMatrixAt(mesh.count++,t.matrix);
 }
 const rot=new T.Quaternion(),angles=new T.Euler();
 function update(m,camera,f){
  for(const pool of pools)pool.count=0;
  for(const a of m.actors){
   if(!a.alive||!a.ride||a.ride.land)continue;
   const p=a.body,l=m.level.lines[a.ride.line],yaw=Math.atan2(l.dx,l.dz);
   put(clamp,p.x,p.y+2.32,p.z,.43,.23,.56,yaw);
   put(clamp,p.x,p.y+2.09,p.z,.19,.28,.19,yaw);
   put(led,p.x,p.y+2.2,p.z,.45,.055,.51,yaw);
   for(const k of [-1,1]){
    const x=p.x+k*l.dz*.16,z=p.z-k*l.dx*.16;
    put(clamp,x,p.y+2.5,z,.088,.24,.56,yaw);
    put(led,x,p.y+2.626,z,.09,.024,.44,yaw);
   }
  }
  const shower=m.support.shower||m.support.afterglow;
  if(shower)for(const p of shower.list){
   const age=m.time-p.at,s=p.size,k=p.seed;
   if(age< -p.travel||age>.68)continue;
   if(age<0){
    axis.set(p.origin.x-p.x,p.origin.y-p.y,p.origin.z-p.z);
    const u=-age/p.travel,x=p.x+axis.x*u,y=p.y+axis.y*u,z=p.z+axis.z*u;
    rot.setFromEuler(angles.set(k+age*3.4,k*.27,k-age*2.7));
    put(rocks[Math.floor(k)%3],x,y,z,s,s,s,rot);
    axis.normalize();rot.setFromUnitVectors(up,axis);
    for(const [mesh,len] of [[trail,s*10],[tail,s*5.4]]){
     put(mesh,x+axis.x*len*.5,y+axis.y*len*.5,z+axis.z*len*.5,s,len,s,rot);
    }
    put(flashes,x,y,z,4*s,4*s,1,camera.quaternion);
   }else{
    const w=(1-age/.68)**2*(7+5*s);
    put(flashes,p.x,p.y+.3,p.z,w,w,1,camera.quaternion);
    for(let j=0;j<Math.ceil(8*f);j++){
     const a=k+j*2.4,d=(1-age/.68)*(.42+s),q=age*(2+4*Math.sin(a*2));
     put(sparks,p.x+q*Math.sin(a),p.y+.06+age*(5.8+Math.cos(a)*2-9*age),p.z+q*Math.cos(a),d,d,d,a);
    }
   }
  }
  for(const pool of pools){pool.visible=pool.count>0;if(pool.visible)pool.instanceMatrix.needsUpdate=true;}
 }
 return {update};
}
