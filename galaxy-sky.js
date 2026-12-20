// Cielo cinematográfico de IzayTO/RoomCosmos. Orientación inicial fija.
import * as T from './three.module.min.js';
import {catalog} from './galaxy-catalog.js';
// Adapted from Sky-Explorer-VR sky.js and lunar-sky.js (IzayTO).
// Same seam-free galactic dust/arm structure; horizon, Sun and Earth removed.
export const milkyWayFragment=`
      varying vec3 vRay;uniform vec3 galacticNormal,galacticCenter,galacticTangent;uniform float night,moonlight,milkyOn,skyGain;
      
uniform float skyDetail;
float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.37,.71));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float clouds=.52*noise3(p)+.27*noise3(p*2.07+4.3);if(skyDetail>.5)clouds+=.14*noise3(p*4.13+12.7)+.07*noise3(p*8.19);return clouds;}

      void main(){vec3 d=normalize(vRay);float lat=dot(d,galacticNormal);vec3 g=vec3(dot(d,galacticCenter),lat,dot(d,galacticTangent));
        // Cartesian galactic coordinates avoid a longitude seam. Unequal arms,
        // an extended central bulge and local dust lanes replace a uniform band.
        float clouds=fbm(g*vec3(8.,17.,10.)+vec3(3.1,7.4,1.2));
        float knots=.5,fine=.5;if(skyDetail>.5){knots=noise3(g*32.+vec3(9.2,1.8,4.));fine=noise3(g*83.+vec3(4.7,12.,6.));}
        float central=pow(max(0.,g.x),6.);
        float arm=.40+.36*noise3(vec3(g.x*4.,g.z*4.,2.8))+.38*central;
        float bend=.022*sin(g.z*5.+g.x*2.)+(clouds-.5)*.065;
        float width=.052+.040*clouds+.083*central;
        float band=exp(-pow(abs((lat+bend)/width),2.));
        float bulge=exp(-pow(abs((lat+.025)/(.12+.055*central)),2.))*central;
        float ridge=.021+.033*sin(g.z*4.-g.x*2.)+(clouds-.5)*.05;
        float rift=exp(-pow(abs((lat+ridge)/(.011+.023*knots)),2.));
        float riftMask=smoothstep(-.5,.6,g.x)*(.35+.65*knots);
        float branch=exp(-pow(abs((lat-.055+g.z*.047+(knots-.5)*.027)/.018),2.))*central;
        float structure=.22+.95*smoothstep(.24,.79,clouds)+.16*knots+.07*fine;
        float dust=(band*arm*structure+bulge*.30)*(1.-rift*riftMask*.89)*(1.-branch*.60);
        float veil=night*milkyOn;
        vec3 color=mix(vec3(.053,.065,.078),vec3(.104,.089,.069),central*.82);
        // A faint outer disc leaves the original dark rift intact.
        float skirt=exp(-abs(lat+bend)*6.4)*(.34+.66*clouds);
        gl_FragColor=vec4(vec3(.004,.006,.012)+color*(dust+.14*skirt)*veil*skyGain,1.);
      }`;


const eq=(ra,de)=>{ra*=Math.PI/180;de*=Math.PI/180;return new T.Vector3(Math.cos(de)*Math.cos(ra),Math.sin(de),Math.cos(de)*Math.sin(ra));};
const GN=eq(192.8595,27.1283),GC=eq(266.4051,-28.9362),GT=new T.Vector3().crossVectors(GN,GC).normalize();
const vertex=`varying vec3 vRay;void main(){vec3 eyeRay=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);vRay=vec3(dot(viewMatrix[0].xyz,eyeRay),dot(viewMatrix[1].xyz,eyeRay),dot(viewMatrix[2].xyz,eyeRay));gl_Position=vec4(position.xy,1.,1.);}`;
export class Cosmos{
 constructor(scene){
  this.root=new T.Group();this.root.name='Cosmos';scene.add(this.root);this.field=new T.Matrix4();this.q=new T.Quaternion();
  this.base=new T.Quaternion().setFromEuler(new T.Euler(-.92,.42,-.08));
  this.u={field:{value:this.field},night:{value:.2},moonlight:{value:0},milkyOn:{value:1},skyDetail:{value:1},skyGain:{value:2},galacticNormal:{value:GN.clone()},galacticCenter:{value:GC.clone()},galacticTangent:{value:GT.clone()},pixelRatio:{value:1},mode:{value:0},starLimit:{value:7.7}};
  const bgGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  this.milky=new T.Mesh(bgGeo,new T.ShaderMaterial({uniforms:this.u,vertexShader:vertex,fragmentShader:milkyWayFragment,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false}));this.milky.frustumCulled=false;this.milky.renderOrder=10000;this.root.add(this.milky);
  const positions=[],magnitudes=[],colors=[];
  for(let i=0;i<catalog.length;i+=4){const v=eq(catalog[i],catalog[i+1]);positions.push(v.x,v.y,v.z);magnitudes.push(catalog[i+2]);const bv=T.MathUtils.clamp(catalog[i+3],-.4,2),warm=T.MathUtils.clamp((bv-.25)/1.5,0,1),cool=T.MathUtils.clamp((.3-bv)/.7,0,1);colors.push(1-cool*.24,1-warm*.18-cool*.08,1-warm*.4);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('magnitude',new T.Float32BufferAttribute(magnitudes,1));g.setAttribute('starColor',new T.Float32BufferAttribute(colors,3));
  this.stars=new T.Points(g,new T.ShaderMaterial({uniforms:this.u,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:`attribute float magnitude;attribute vec3 starColor;uniform mat4 field;uniform float night,pixelRatio,mode,starLimit;varying vec3 vColor;varying float vAlpha;
    void main(){vec3 dir=mat3(field)*position;vec3 vd=mat3(viewMatrix)*dir;vec4 p=projectionMatrix*vec4(vd,1.);float visible=1.-smoothstep(starLimit-.5,starLimit+.22,magnitude);gl_Position=p.w>0.?vec4(p.xy,p.w,p.w):vec4(2.,2.,2.,1.);
    float rank=clamp((8.1-magnitude)/7.2,0.,1.);
    float strength=clamp(pow(10.,-.127*(magnitude-1.)),.136,1.35)*2.18;
    gl_PointSize=(2.05+rank*1.8+rank*rank*4.45)*clamp(pixelRatio,1.,1.8);
    vAlpha=visible*strength*night*(p.w>0.?1.:0.);vColor=mix(vec3(.89,.93,1.),starColor,.76);}`,
   fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float core=exp(-5.7*r);float haze=.14*exp(-2.3*r);
    gl_FragColor=vec4(vColor*vAlpha*(core+haze)*(1.-smoothstep(.55,1.,r))*1.32,1.);}`
  }));this.stars.frustumCulled=false;this.stars.renderOrder=10001;this.root.add(this.stars);this.count=catalog.length/4;
  this.q.copy(this.base);this.field.makeRotationFromQuaternion(this.q);
  this.u.galacticNormal.value.copy(GN).applyQuaternion(this.q);this.u.galacticCenter.value.copy(GC).applyQuaternion(this.q);this.u.galacticTangent.value.copy(GT).applyQuaternion(this.q);
  this.u.skyGain.value=3.45;this.u.night.value=1;this.u.starLimit.value=8.24;
  this.stars.onBeforeRender=r=>this.u.pixelRatio.value=r.getPixelRatio();
 }
 dispose(){this.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.root.removeFromParent();}
}
