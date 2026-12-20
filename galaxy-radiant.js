// Perseidas. Both layers use the built-in unlit, additive material and the same
// unit quad. The halo lives in the texture, not in a light or a post-process.
import * as T from './three.module.min.js';
import {randomStream} from './navigation.js';

const COUNT=1104, CAP=COUNT+256;
const soft=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const colours=[0xff4623,0xff6523,0xff8c33,0xffac39,0xffcc58,0xffdf95,0xffeed1,0xfffbef];
function luminousMap(head){
 const w=head?64:256,h=64,out=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=(i+.5)/w,v=(j+.5)/h*2-1,k=(i+w*j)*4;
  let alpha,warm;
  if(head){
   const x=u*2-1,r=x*x+v*v;
   // White photosphere, amber inner ring, wide low-energy aureole.
   alpha=(1.4*Math.exp(-105*r)+.61*Math.exp(-25*r)+.23*Math.exp(-5.6*r))*soft(1-r);
   warm=soft(r*16);
  }else{
   // u=0 is the nucleus. Two soft envelopes surround the hot inner filament.
   const a=1-u,s=v/(.11+.89*Math.sqrt(a)),r=s*s;
   alpha=(1.12*Math.exp(-54*r)+.43*Math.exp(-14*r)+.18*Math.exp(-4.8*r))*
    a**1.25*soft(a*9)*soft((1-Math.abs(v))*5);
   warm=soft(u*.93+Math.abs(v)*.48);
  }
  out[k]=255;out[k+1]=255-76*warm;out[k+2]=255-164*warm;out[k+3]=255*Math.min(1,alpha);
 }
 const tex=new T.DataTexture(out,w,h);tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

export function radiant(root){
 const plane=new T.PlaneGeometry(1,1),matrix=new T.Matrix4(),col=new T.Color();
 const eye=new T.Vector3(),ray=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3();
 const front=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
 function batch(head){
  const mat=new T.MeshBasicMaterial({map:luminousMap(head),blending:T.AdditiveBlending,
   transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false});
  mat.forceSinglePass=true;
  const mesh=new T.InstancedMesh(plane,mat,CAP);
  mesh.setColorAt(0,col);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;
  mesh.frustumCulled=false;root.add(mesh);return mesh;
 }
 const tails=batch(false),heads=batch(true);
 const stream=randomStream(92873),sky=[];
 // Equal solid angles around the whole arena. The outer shell and the luminous
 // path stay beyond the playing area. All flights share one radiant in world space.
 for(let i=0;i<COUNT;i++){
  const az=stream()*Math.PI*2,alt=2*stream()-1,rad=161+stream()*22;
  const ring=rad*Math.sqrt(1-alt*alt),a=.66+(stream()-.5)*.43,tilt=.71+(stream()-.5)*.41;
  const hero=stream()<.065,life=.86+stream()*.78,speed=(43+stream()*39)*(hero?1.13:1);
  sky.push({x:ring*Math.cos(az),y:alt*rad,z:ring*Math.sin(az),
   dx:-Math.cos(a)*Math.sin(tilt),dy:-Math.cos(tilt),dz:-Math.sin(a)*Math.sin(tilt),
   speed,life,period:life+.15+stream()*.65,phase:stream(),length:hero?46+stream()*24:15+stream()*29,
   width:hero?13+stream()*6:6.5+stream()**1.6*5.6,tint:stream(),gain:hero?2.7+stream():.88+stream()*.92});
 }
 let px=0,fx=0,fy=0,fade=0;
 function emit(x,y,z,dx,dy,dz,length,width,tint,power,local){
  if(power<=.001||heads.count===CAP)return;
  eye.set(x,y,z).sub(cameraPos);
  const depth=eye.dot(front);
  if(depth< -length||Math.abs(eye.dot(right))>depth*fx+length+5||
    Math.abs(eye.dot(up))>depth*fy+length+5)return;
  const pixel=Math.max(.001,depth*px),d=local?Math.min(.57,Math.max(.09,width*pixel)):width*pixel;
  const index=Math.min(7,Math.floor(tint*8));
  const gain=power*fade;
  if(length>.015){
   ray.set(-dx,-dy,-dz);
   // Long axis follows the physical ray. The short one faces the viewer from
   // every island, including at glancing angles where a tube was subpixel.
   side.crossVectors(ray,eye);
   if(side.lengthSq()>1e-9){
    side.normalize();normal.crossVectors(ray,side);
    matrix.makeBasis(ray.multiplyScalar(length),side.multiplyScalar(d),normal);
    matrix.setPosition(x+ray.x*.5,y+ray.y*.5,z+ray.z*.5);
    tails.setMatrixAt(tails.count,matrix);
    tails.setColorAt(tails.count++,col.setHex(colours[index]).multiplyScalar(gain*gain));
   }
  }
  const size=d*(width>12?2.36:1.86);
  matrix.makeBasis(ray.copy(right).multiplyScalar(size),side.copy(up).multiplyScalar(size),normal.copy(front).negate());
  matrix.setPosition(x,y,z);heads.setMatrixAt(heads.count,matrix);
  heads.setColorAt(heads.count++,col.setHex(index<3?0xffd69c:0xfff7df).multiplyScalar(2.65*gain*gain));
 }
 const cameraPos=new T.Vector3();
 function update(m,camera,quality){
  const rain=m.orbit?.chaos?.rain;
  tails.count=heads.count=0;
  if(!rain){heads.visible=tails.visible=false;return;}
  const time=m.time,elapsed=time-rain.start;
  fade=soft(elapsed/.24)*soft((rain.end+.55-time)/.55);
  cameraPos.copy(camera.position);
  front.set(0,0,-1).applyQuaternion(camera.quaternion);
  right.set(1,0,0).applyQuaternion(camera.quaternion);
  up.set(0,1,0).applyQuaternion(camera.quaternion);
  fx=1/camera.projectionMatrix.elements[0];fy=1/camera.projectionMatrix.elements[5];
  px=2*fy/600;
  // Real particles get first use of the batch at all quality levels.
  for(const p of rain.list){
   const age=time-p.born,unit=p.span;
   if(age<=0||unit<=0)continue;
   const u=Math.min(p.until,age/p.life),tail=p.stop?soft(1-(time-p.stop)/.145):1;
   const w=6.6+(p.width-.019)*160;
   emit(p.x+p.vx*u,p.y+p.vy*u,p.z+p.vz*u,p.vx/unit,p.vy/unit,p.vz/unit,
    Math.min(unit*u,p.length*1.38)*tail,w,p.tint,p.power*tail*soft(age/.045),true);
  }
  const count=Math.round(COUNT*quality);
  for(let i=0;i<count;i++){
   const p=sky[i],age=(time+p.phase*p.period)%p.period;
   if(age>=p.life||time-age>=rain.end)continue;
   const u=age/p.life,fall=Math.min(96,p.speed*p.life);
   const t=(u-.5)*fall,glow=soft(u*6)*soft((1-u)*4.2);
   emit(p.x+t*p.dx,p.y+t*p.dy,p.z+t*p.dz,p.dx,p.dy,p.dz,
    Math.min(fall*u,p.length)*(.64+.36*glow),p.width,p.tint,p.gain*glow,false);
  }
  flush(tails);flush(heads);
 }
 function flush(mesh){
  mesh.visible=mesh.count>0;
  if(!mesh.visible)return;
  for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
   a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true;
  }
 }
 function dispose(){
  for(const mesh of [tails,heads]){
   mesh.removeFromParent();mesh.dispose();mesh.material.map.dispose();mesh.material.dispose();
  }
  plane.dispose();
 }
 return {update,dispose};
}
