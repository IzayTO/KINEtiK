// Indexed batches in cabin coordinates. A Pose only exists during construction.
// Most decoration is single-sided geometry with a shared opaque atlas.
import * as T from './three.module.min.js';
import {uv} from './stratos-atlas.js';
import {DECK} from './stratos09.js';

export const pitch=1.36;
export const TAU=Math.PI*2;
export const levels={
 day:      {hemi:2.24,key:1.5,sky:0xf4f7ff,ground:0xbeb4a7,sun:0xfff1d6,trim:0xffe9c2,lamp:.84,screen:.92,spill:.11},
 dawn:     {hemi:1.04,key:1.17,sky:0xf1e1df,ground:0xbba49f,sun:0xffb567,trim:0xffca92,lamp:.34,screen:.75,spill:.065},
 night:    {hemi:.49,key:.24,sky:0x8aa9e7,ground:0x786c83,sun:0x648ce0,trim:0x659eff,lamp:.94,screen:.46,spill:.32},
 storm:    {hemi:2.22,key:1.04,sky:0xfff2e0,ground:0xcbbcac,sun:0xffedcf,trim:0xffe1ab,lamp:1,screen:.93,spill:.20},
 blackout: {hemi:.069,key:.032,sky:0x8aa3c5,ground:0x6c6981,sun:0x8097bc,trim:0x6b95bb,lamp:.018,screen:.005,spill:0}
};
const palette=new Map();
const tint=c=>{if(!palette.has(c))palette.set(c,new T.Color(c));return palette.get(c);};
const full=[0,0,1,1],corners=[[0,0],[1,0],[1,1],[0,1]],white=0xffffff;
const origin=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3();
// Baked vertex exposure, below the luggage bins, near the emergency strips,
// and in the path of shafts through the port windows. Never evaluated per frame.
export function lightAt(mode,x,y,z,deck=0){
 const h=y-deck,side=Math.abs(x),low=Math.max(0,1-h*1.75);
 let a=(.91+.10*Math.min(1,h*.75))*(1-.18*low)*(1-.09*Math.max(0,side-3));
 const cove=Math.max(0,1-Math.abs(side-1.58)*1.3)*Math.max(0,1-Math.abs(h-3.1)*1.7);
 const bar=deck>0&&z< -19||deck>0&&z>15;
 const ambience=bar?.14:.03;
 if(mode==='night')return [a*(1+ambience*3)+cove*.7,a*1.03+cove*1.6,a+cove*2.9];
 if(mode==='blackout'){
  const foot=Math.max(0,1-Math.abs(side-1.71)*2)*low;
  return [a+foot*1.4,a+foot*2,a+foot*2.6];
 }
 if(mode==='dawn'){
  const fromWindow=x+4.2;
  const lateral=Math.cos((z-pitch*.5-fromWindow*.27)/pitch*TAU);
  const ray=Math.max(0,Math.min(1,(lateral+.22)*1.3))*Math.max(0,1-Math.abs(h+fromWindow*.28-1.64)*1.85);
  a*=.86-.047*x;
  return [a*1.17+ray*2.05+cove*.43,a+ray*.72+cove*.19,a*.96+ray*.14+cove*.07];
 }
 return [a*(1+ambience)+cove*.28,a+cove*.18,a*(1-ambience*.55)+cove*.08];
}
class Batch {
 constructor(){this.p=[];this.u=[];this.n=[];this.c=[];this.i=[];}
 make(){
  const g=new T.BufferGeometry();
  for(const [name,key,d] of [['position','p',3],['uv','u',2],['normal','n',3],['color','c',3]]){
   g.setAttribute(name,new T.Float32BufferAttribute(this[key],d));this[key]=null;
  }
  g.setIndex(this.i);this.i=null;g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
}
export function library(mode,deck,template=false){
 const batches=new Map(),light=levels[mode];
 const root={mode,deck,batches,light,template,
  outputs(){const list=[];for(const [id,b]of batches){
   if(!b.i.length)continue;
   const [pass,tier]=id.split(':');list.push({pass,tier:+tier,g:b.make()});
  }batches.clear();return list;}
 };
 return new Pose(root,new T.Matrix4(),0);
}
export class Pose{
 constructor(lib,m,tier){this.lib=lib;this.m=m;this.tier=tier;this.mode=lib.mode;this.light=lib.light;}
 at(x,y,z,yaw=0,tilt=0,roll=0){
  const n=new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,yaw,roll,'YXZ'));
  n.setPosition(x,y,z);return new Pose(this.lib,n.premultiply(this.m),this.tier);
 }
 detail(tier=1){return new Pose(this.lib,this.m,tier);}
 // Vertex order is bottom left, bottom right, top right, top left as seen
 // from the +Z side. Back-facing cabin skins use Three's normal reversal.
 face(tex,points,opt={}){
  const pass=opt.pass||'body',key=pass+':'+this.tier,lib=this.lib;
  let batch=lib.batches.get(key);if(!batch){batch=new Batch();lib.batches.set(key,batch);}
  const off=batch.p.length/3,base=tint(opt.color??white),pow=opt.power??1;
  const rect=tex?uv[tex]:full;if(!rect)throw Error('Cabin atlas: '+tex);
  const a=points[0],b=points[1],d=points[2];
  v1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);v2.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);
  v3.crossVectors(v1,v2).normalize().transformDirection(this.m);
  for(let j=0;j<points.length;j++){
   const p=points[j];origin.set(p[0],p[1],p[2]).applyMatrix4(this.m);
   const {x,y,z}=origin;
   batch.p.push(x,y,z);
   if(p.length===8){
    v1.set(p[5],p[6],p[7]).transformDirection(this.m);batch.n.push(v1.x,v1.y,v1.z);
   }else batch.n.push(v3.x,v3.y,v3.z);
   const u=p[3]??corners[j][0],v=p[4]??corners[j][1];
   batch.u.push(rect[0]+u*rect[2],rect[1]+v*rect[3]);
   if(pass==='body'&&!lib.template){
    const l=lightAt(lib.mode,x,y,z,lib.deck);
    batch.c.push(base.r*pow*l[0],base.g*pow*l[1],base.b*pow*l[2]);
   }else batch.c.push(base.r*pow,base.g*pow,base.b*pow);
  }
  batch.i.push(off,off+1,off+2);
  if(points.length===4)batch.i.push(off,off+2,off+3);
 }
 front(t,x,y,z,w,h,o){
  const l=x-w/2,r=x+w/2,b=y-h/2,a=y+h/2;
  this.face(t,[[l,b,z],[r,b,z],[r,a,z],[l,a,z]],o);
 }
 flat(t,x,y,z,w,d,o){
  const l=x-w/2,r=x+w/2,b=z+d/2,a=z-d/2;
  this.face(t,[[l,y,b],[r,y,b],[r,y,a],[l,y,a]],o);
 }
 box(t,x,y,z,w,h,d,o={}){
  const l=x-w/2,r=x+w/2,b=y-h/2,a=y+h/2,f=z+d/2,k=z-d/2;
  this.face(t,[[l,b,f],[r,b,f],[r,a,f],[l,a,f]],o);
  if(!o.openBack)this.face(t,[[r,b,k],[l,b,k],[l,a,k],[r,a,k]],o);
  this.face(t,[[r,b,f],[r,b,k],[r,a,k],[r,a,f]],o);
  this.face(t,[[l,b,k],[l,b,f],[l,a,f],[l,a,k]],o);
  this.flat(t,x,a,z,w,d,o);
  if(!o.base)this.face(t,[[l,b,k],[r,b,k],[r,b,f],[l,b,f]],o);
 }
 // Rounded horizontal sections with shared corner normals. Three rings form
 // the small rolled lip at the top of seats, worktops and tables.
 round(t,x,y,z,w,h,d,R=.05,o={}){
  const r=Math.min(R,w*.495,d*.495),k=o.steps||2,lip=Math.min(r*.58,h*.24,.035),ring=[];
  for(let j=0;j<4;j++){
   const a=j===0||j===3?w/2-r:r-w/2,b=j<2?d/2-r:r-d/2;
   for(let i=0;i<=k;i++){
    const q=TAU/4*(j+i/k),nx=Math.cos(q),nz=Math.sin(q);
    ring.push([a,b,nx,nz]);
   }
  }
  const v=(i,dh,shrink,ny,u,v)=>{
   const [a,b,nx,nz]=ring[i%ring.length],dx=a+(r-shrink)*nx,dz=b+(r-shrink)*nz;
   return [x+dx,y+dh,z+dz,u??(.5+dx/w),v??(.5-dz/d),nx*(1-ny),ny,nz*(1-ny)];
  };
  // Each straight run uses a full-width fabric pattern.
  for(let i=0;i<ring.length;i++){
   const j=i+1,U=i%(k+1)===k?1:.1;
   this.face(t,[v(j,-h/2,0,0,0,0),v(i,-h/2,0,0,U,0),v(i,h/2-lip,0,.09,U,.96),v(j,h/2-lip,0,.09,0,.96)],o);
   this.face(t,[v(j,h/2-lip,0,.09,0,.96),v(i,h/2-lip,0,.09,U,.96),v(i,h/2,lip,.77,U,1),v(j,h/2,lip,.77,0,1)],o);
   this.face(t,[[x,y+h/2,z,.5,.5],v(j,h/2,lip,1),v(i,h/2,lip,1)],o);
   if(!o.base)this.face(t,[[x,y-h/2,z,.5,.5],[...v(i,-h/2,0,0).slice(0,5)],[...v(j,-h/2,0,0).slice(0,5)]],o);
  }
 }
 tube(t,x,y,z,r,h,o={},r2=r,n=10){
  const b=y-h/2,a=y+h/2;
  for(let j=0;j<n;j++){
   const q=j*TAU/n,p=(j+1)*TAU/n,dx=Math.cos(q),dz=Math.sin(q),ex=Math.cos(p),ez=Math.sin(p);
   const A=[x+r*dx,b,z+r*dz,j/n,0,dx,(r-r2)/h,dz],B=[x+r*ex,b,z+r*ez,(j+1)/n,0,ex,(r-r2)/h,ez],
    C=[x+r2*ex,a,z+r2*ez,(j+1)/n,1,ex,(r-r2)/h,ez],D=[x+r2*dx,a,z+r2*dz,j/n,1,dx,(r-r2)/h,dz];
   this.face(t,[B,A,D,C],o);
   if(!o.open)this.face(t,[[x,a,z,.5,.5],[C[0],a,C[2],.5+ex*.5,.5-ez*.5],[D[0],a,D[2],.5+dx*.5,.5-dz*.5]],o);
   if(!o.base&&!o.open)this.face(t,[[x,b,z,.5,.5],A.slice(0,5),B.slice(0,5)],o);
  }
 }
 led(x,y,z,w,h,color=this.light.trim,power=this.light.lamp){
  this.front('spark',x,y,z,w,h,{pass:'lit',color,power});
 }
 shade(x,y,z,w,d,power=.56){this.flat(null,x,y+.006,z,w,d,{pass:'shadow',power});}
 wash(x,y,z,w,d,color=this.light.trim,power=this.light.spill){
  if(power>0)this.flat(null,x,y+.009,z,w,d,{pass:'aura',color,power});
 }
}
