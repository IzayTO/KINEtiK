// Cielo cinematográfico de IzayTO/RoomCosmos. Orientación inicial fija.
import * as T from './three.module.min.js';
import {catalog} from './galaxy-catalog.js';
const eq=(ra,de)=>{ra*=Math.PI/180;de*=Math.PI/180;return new T.Vector3(Math.cos(de)*Math.cos(ra),Math.sin(de),Math.cos(de)*Math.sin(ra));};
export class Cosmos{
 constructor(scene){
  this.root=new T.Group();this.root.name='Cosmos';scene.add(this.root);this.field=new T.Matrix4();this.q=new T.Quaternion();
  this.base=new T.Quaternion().setFromEuler(new T.Euler(-.92,.42,-.08));
  this.u={field:{value:this.field},night:{value:1},pixelRatio:{value:1},starLimit:{value:8.24}};
  const positions=[],magnitudes=[],colors=[];
  for(let i=0;i<catalog.length;i+=4){const v=eq(catalog[i],catalog[i+1]);positions.push(v.x,v.y,v.z);magnitudes.push(catalog[i+2]);const bv=T.MathUtils.clamp(catalog[i+3],-.4,2),warm=T.MathUtils.clamp((bv-.25)/1.5,0,1),cool=T.MathUtils.clamp((.3-bv)/.7,0,1);colors.push(1-cool*.24,1-warm*.18-cool*.08,1-warm*.4);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('magnitude',new T.Float32BufferAttribute(magnitudes,1));g.setAttribute('starColor',new T.Float32BufferAttribute(colors,3));
  this.stars=new T.Points(g,new T.ShaderMaterial({uniforms:this.u,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:`attribute float magnitude;attribute vec3 starColor;uniform mat4 field;uniform float night,pixelRatio,starLimit;varying vec3 vColor;varying float vAlpha;
    void main(){vec3 dir=mat3(field)*position;vec3 vd=mat3(viewMatrix)*dir;vec4 p=projectionMatrix*vec4(vd,1.);float visible=1.-smoothstep(starLimit-.5,starLimit+.22,magnitude);gl_Position=p.w>0.?vec4(p.xy,p.w,p.w):vec4(2.,2.,2.,1.);
    float rank=clamp((8.1-magnitude)/7.2,0.,1.);
    float strength=clamp(pow(10.,-.127*(magnitude-1.)),.136,1.35)*2.18;
    float original=(1.35+clamp(5.4-magnitude,0.,6.)*.47)*pixelRatio;
    float expanded=(2.05+rank*1.8+rank*rank*4.45)*clamp(pixelRatio,1.,1.8);
    gl_PointSize=.5*(original+expanded);
    vAlpha=visible*strength*night*(p.w>0.?1.:0.);vColor=mix(vec3(.89,.93,1.),starColor,.76);}`,
   fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float core=exp(-5.7*r);float haze=.14*exp(-2.3*r);
    gl_FragColor=vec4(vColor*vAlpha*(core+haze)*(1.-smoothstep(.55,1.,r))*1.32,1.);}`
  }));this.stars.frustumCulled=false;this.stars.renderOrder=10001;this.root.add(this.stars);this.count=catalog.length/4;
  this.q.copy(this.base);this.field.makeRotationFromQuaternion(this.q);
  this.stars.onBeforeRender=r=>this.u.pixelRatio.value=r.getPixelRatio();
 }
 dispose(){this.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.root.removeFromParent();}
}
