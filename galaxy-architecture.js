import {tile as U} from './galaxy-atlas.js';
import {tau,ink,silver,snow,black,brass} from './galaxy-mesh.js';

export function buildCampus(r,b){
 const {frame,pt,box,face,beam,tube,panel,flat,rock,accent,rng}=b;
 const number=U.number+r.id-1,sign=U.sign+r.id-1;
 const both=[-1,1],monitor=U.research+r.id-1;
 function shoe(x,z,side,width){
  // Tapered foot, dark seal, compression plate and gusset.
  const u=Math.min(width,.62);
  box(x,.055,z,u,.108,.39,U.steel,ink,0,'detail');
  box(x,.145,z,u*.87,.084,.31,U.alloy,silver,0,'detail');
  for(const sign of both){
   const xx=x+sign*u*.31;
   beam([xx,.17,z+side*.13],[xx,.44,z-side*.04],.04,U.alloy,silver,0,'trim',4);
   tube(xx,.105,z+side*.152,.032,.033,U.steel,brass,6,.032,0,'trim');
  }
 }
 function distribution(x,z,side,w,thermal){
  box(x,1.84,z,w,1.1,.076,U.alloy,ink,0,'detail');
  panel(x,1.84,z+side*.041,w-.045,1.045,thermal?U.fan:U.fuse,silver,.095,side,'detail');
  for(const dir of both){
   const xx=x+dir*w*.31,Z=z+.036*side;
   beam([xx,1.33,Z],[xx,1.11,Z],.031,1,brass,0,'trim');
   beam([xx,1.11,Z],[xx+dir*.096,.97,Z],.031,1,silver,0,'trim');
   beam([xx+dir*.096,.97,Z],[xx+dir*.096,.29,Z],.031,1,ink,0,'trim');
   box(xx+dir*.096,.72,Z,.103,.06,.09,U.alloy,silver,0,'trim');
  }
 }
 // Pressure doors, reveal frames, covers and recessed light strips.
 for(const {type,x,z,w,d,h,y,a,rise} of r.shapes){
  frame(x,y,z,a);
  const X=w/2,Z=d/2,Y=h/2;
  switch(type){
   case 'wall':case 'sill':case 'lintel':case 'portal':{
    const gate=type==='portal',full=type==='wall',n=Math.max(1,Math.round(w/2.9));
    box(0,Y,0,w,h,d-.028,0,ink);
    for(const side of both){
     for(let i=0;i<n;i++)panel(-X+(i+.5)*w/n,Y,side*(Z-.011),w/n-.025,h-.04,full?U.wall:U.slab,gate?accent:snow,0,side);
     if(full){
      box(0,.175,Z*side,w,.35,.095,U.vent,ink);
      if(w>1.2){
       const offset=X-Math.min(.31,w*.22);
       shoe(offset,(Z+.014)*side,side,w*.36);
       box(offset,Y,(Z+.016)*side,.125,h-.21,.105,U.steel,silver,0,'detail');
       box(offset,h-.32,(Z+.027)*side,.224,.4,.128,U.slab,silver,0,'detail');
      }
      // Retain the end bays for live electrical cabinets and the central ID.
      const thermal=(r.id+Math.round(x+z)+side)%3!==0;
      if(w>5.1)distribution(-X*.49,(Z+.038)*side,side,.89,thermal);
      else if(w>=2.52&&w<=3.2)distribution(0,(Z+.038)*side,side,.74,thermal);
      if(w>2.1)box(0,h-.17,Z*side,w-.09,.08,.1,U.steel,brass,0,'trim');
      if(w>3.2){
       box(0,1.86,Z*side,1.56,1.62,.11,U.alloy,ink,0,'detail');
       panel(0,1.86,(Z+.06)*side,1.45,1.51,sign,snow,.54,side,'detail');
      }
     }
     if(gate){
      for(const s of both){
       const u=s*(X-.15);
       box(u,-.09,side*(Z+.028),.21,.32,.073,U.alloy,ink,0,'detail');
       panel(u,-.11,side*(Z+.069),.16,.18,U.hub,silver,.08,side,'detail');
      }
      box(0,.04,Z*side,w*.85,.095,.13,U.warm,snow,1.3);
      panel(0,h*.54,(Z+.016)*side,Math.min(w*.61,1.04),Math.min(.64,h*.73),number,snow,.35,side);
      box(0,-2.72,side*.35,w,.024,.65,U.tread,ink);
      flat(0,-2.70,side*.61,w,.14,U.edge,brass);
     }
    }
    if(gate){
     for(const s of both){
      box(s*(X-.035),-1.37,0,.2,2.74,d+.23,U.alloy,ink);
      box(s*(X-.045),-1.22,0,.06,1.8,d+.25,U.guide,snow,.8,'detail');
      box(s*X,-2.43,0,.26,.56,d+.32,U.shutter,ink);
     }
    }else{
     box(X,Y,0,.16,h,d+.17,U.alloy,ink);
     if(type==='lintel')box(0,.02,0,w,.06,d+.15,U.warm,snow,1.08);
     if(type==='sill')box(0,h-.05,0,w,.11,d+.12,1,ink);
    }
    break;
   }
   case 'glass':{
    const panes=Math.ceil(w/3.22);
    for(let j=0;j<panes;j++)panel((j+.5)*w/panes-X,Y,0,w/panes,h,U.glass,0xb4c6c6,.46,1,'glass');
    for(const k of both){
     box(0,Y+k*(Y-.054),0,w,.105,d+.028,U.steel,silver,0,'detail');
     box(0,Y+k*(Y-.119),0,w,.032,.068,0,black,0,'detail');
    }
    const n=panes;
    for(let j=0;j<=n;j++){
     const u=j*w/n-X;
     box(u,Y,0,.1,h,d+.2,U.alloy,ink);
     for(const s of both){
      box(u,Y,s*(d*.5+.102),.042,h-.26,.016,U.steel,silver,0,'trim');
      box(u,.18,s*(d*.5+.108),.17,.22,.044,U.slab,silver,0,'detail');
     }
    }
    for(const s of both)panel(0,.22,s*.04,w,.031,0,silver,.42,s,'detail');
    break;
   }
   case 'deck':{
    box(0,Y,0,w,h-.012,d,U.slab,ink);
    const nx=Math.ceil(w/3.9),nz=Math.ceil(d/3.9);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
     flat(-X+(i+.5)*w/nx,h,-Z+(j+.5)*d/nz,w/nx,d/nz,U.deck,snow);
    for(const s of both){
     box(0,h*.64,Z*s,w,.075,.095,U.strip,snow,.86);
     box(X*s,h*.64,0,.095,.075,d,U.alloy,silver);
    }
    break;
   }
   case 'crown':{
    const R=w/Math.cos(Math.PI/d);
    tube(0,0,0,R,h,U.vent,ink,d,R,0,'base',Math.PI/d);
    for(let i=0;i<d;i++){
     const a=tau*i/d,da=Math.PI/d;
     const P=(t,k)=>pt(R*k*Math.cos(t),h+.009,R*k*Math.sin(t));
     face([P(a-da,.28),P(a+da,.28),P(a+da,1),P(a-da,1)],U.deck,snow);
    }
    tube(0,h,0,R*.29,.016,U.alloy,accent,16);
    break;
   }
   case 'stairs':case 'ramp':{
    const N=Math.ceil(rise/.177);
    if(type==='stairs'){
     for(let j=0;j<N;j++){
      const H=h+rise*(j+1)/N,z=-Z+(j+.5)*d/N;
      box(0,H/2,z,w,H,d/N+.003,U.tread,ink);
      box(0,H-.024,z-d/N*.5,w,.046,.045,U.alloy,silver);
      if(j%3===0)for(const s of both)box(s*(X-.3),H-.057,z-d/N*.5-.03,.38,.045,.045,U.warm,snow,1.25);
     }
    }else{
     const P=(x,z,y)=>pt(x*w,h+rise*z+y,-Z+d*z);
     for(let i=0;i<4;i++)face([P(-.5,(i+1)/4,0),P(.5,(i+1)/4,0),P(.5,i/4,0),P(-.5,i/4,0)],U.tread,silver);
     for(const s of both)face([pt(s*X,0,-Z),pt(s*X,0,Z),P(s*.5,1,0)],U.wall,ink);
    }
    for(const s of both){
     beam([s*X,.02,-Z],[s*X,rise+.02,Z],.094,U.steel,silver,0,'detail',4);
     for(let j=0;j<=5;j++){
      const z=-Z+d*j/5,height=rise*j/5;
      box(s*X,height+.06,z,.155,.2,.197,U.slab,silver,0,'detail');
      box(s*X,height+.93,z,.122,.115,.151,U.alloy,brass,0,'trim');
     }
     beam([s*X,1,-Z],[s*X,1+rise,Z],.052,U.alloy,silver);
     beam([s*X,.55,-Z],[s*X,.55+rise,Z],.024,0,silver,0,'detail');
     for(let i=0;i<=5;i++)box(s*X,.48+rise*i/5,-Z+d*i/5,.082,1,.082,U.alloy,ink);
    }
    break;
   }
   case 'rail':{
    const n=Math.ceil(w/1.9);
    for(let i=0;i<=n;i++){
     const u=-X+i*w/n;
     box(u,Y,0,.1,h,.11,1,ink);
     box(u,.081,0,.225,.155,.22,U.slab,silver,0,'detail');
     box(u,h,0,.129,.106,.135,U.steel,brass,0,'trim');
    }
    box(0,h,0,w,.083,.12,1,silver);
    box(0,.13,0,w,.18,.1,U.slab,ink);
    box(0,.55,0,w,.059,.053,1,ink);
    box(0,.24,0,w,.029,.095,U.warm,snow,.93,'detail');
    break;
   }
   case 'pier':
    box(0,Y,0,w,h,d,1,ink);
    for(const Y of [.24,h-.25])box(0,Y,0,w+.21,.47,d+.21,U.slab,silver);
    for(const s of both){
     shoe(0,s*(Z+.096),s,w+.2);
     box(0,Y,s*Z,w*.46,h-.87,.064,U.vent,black,0,'detail');
     box(X*s,Y,0,.091,h-.71,d*.47,U.steel,silver,0,'detail');
     beam([X*s,h-.77,0],[(X+.42)*s,h-.05,0],.088,U.steel,ink,0,'detail',4);
    }
    break;
   case 'console':case 'lab':{
    box(0,Y-.1,0,w*.94,h-.2,d*.87,U.cabinet,ink);
    box(0,h-.2,0,w,.19,d,1,silver);
    for(const s of both){
     const nx=w>2.2?2:1;
     for(let j=0;j<nx;j++){
      const xx=w*.81*((j+.5)/nx-.5),width=w*.79/nx;
      panel(xx,h*.57,s*Z*.879,width,h*.43,j?U.lcd:monitor,snow,.84,s);
      box(xx,h*.326,s*Z*.883,width,.025,.06,1,brass,0,'trim');
     }
     panel(0,.12,s*Z*.88,w*.85,.058,U.guide,snow,.96,s);
    }
    flat(0,h-.096,0,w*.91,d*.86,type==='lab'?U.science:monitor,snow,.76);
    if(type==='lab'){
     tube(0,h-.08,0,.45,.12,U.alloy,brass);tube(0,h+.04,0,.28,.025,U.guide,snow,1*12,.28,1);
    }else for(let j=0;j<7;j++)box(.18*j-.54,h-.08,Z*.71,.09,.034,.08,0,j===0?brass:silver,.4,'trim');
    break;
   }
   case 'crate':case 'cargo':{
    const big=type==='cargo';
    box(0,Y,0,w,h,d,big?U.cargo:U.case,big?(rng()<.55?accent:silver):0xb2bdc6);
    for(const s of both){
     box(0,h-.072,s*Z,w,.144,.13,1,ink);
     for(const k of both)box(s*X,Y,k*Z,.14,h,.14,U.alloy,ink);
     box(0,.064,s*Z,w-.055,.125,.11,U.steel,ink,0,'detail');
     for(const k of both){
      const u=k*(X-.18);
      box(u,h*.71,s*(Z+.014),.102,h*.28,.077,U.steel,silver,0,'detail');
      box(u,h*.73,s*(Z+.051),.131,.102,.034,1,brass,0,'trim');
      box(u,.169,s*(Z+.018),.209,.155,.099,U.steel,ink,0,'trim');
     }
     if(big){
      panel(X*.58*s,Y,s*(Z+.016),1.42,1.38,sign,snow,.21,s,'detail');
      box(s*(X+.014),Y,0,.067,h,d-.3,U.shutter,silver);
     }
    }
    break;
   }
   case 'core':case 'power':case 'mount':case 'tank':{
    const reactor=type==='core'||type==='power';
    tube(0,0,0,X,h*.14,U.grille,ink,16,X);
    tube(0,h*.14,0,X*.92,h*.78,reactor?U.reactor:U.alloy,reactor?accent:silver,16,X*.92);
    tube(0,h*.92,0,X,.08*h,U.alloy,ink,16,X*.83);
    for(const v of [.18,.79])tube(0,h*v,0,X*.96,.08,reactor?U.guide:U.warm,snow,16,X*.96,1.14);
    if(type==='tank'){
     // Pressure manifold on the jacket. Its tap terminates below the upper flange.
     const z=X*.947;
     box(0,h*.56,z,.51,.68,.104,U.steel,ink,0,'detail');
     panel(0,h*.56,z+.056,.44,.56,U.fuse,snow,.19,1,'detail');
     for(const s of both){
      const u=s*.38;
      beam([u,h*.155,z],[u,h*.854,z],.052,1,s>0?brass:silver,0,'detail');
      beam([u,h*.854,z],[u,h*.854,z-.18],.055,1,silver,0,'detail');
      for(const v of [.28,.64,.79])tube(u,h*v,z,.086,.083,U.steel,silver,8,.086,0,'trim');
      const y=h*.41;
      beam([u,y,z],[u,y,z+.13],.065,U.alloy,brass,0,'detail');
      for(let j=0;j<8;j++){
       const ring=t=>[u+.136*Math.cos(t*tau/8),y+.136*Math.sin(t*tau/8),z+.13];
       beam(ring(j),ring(j+1),.021,0,0xc9343c,0,'trim',4);
       if(j%2===0)beam([u,y,z+.13],ring(j),.013,0,0xc9343c,0,'trim',4);
      }
     }
    }else if(reactor){
     for(const k of both)panel(0,h*.5,k*X*.968,.7,Math.min(.83,h*.46),U.fan,silver,.18,k,'detail');
    }
    for(let j=0;j<8;j++){
     const t=j*tau/8;box(Math.cos(t)*X*.94,Y,Math.sin(t)*X*.94,.18,h*.88,.13,U.alloy,ink,0,'detail',t);
    }
    break;
   }
   case 'rack':
    box(0,Y,0,w,h,d,U.cabinet,silver,.19);
    for(const s of both)panel(0,Y,s*(Z+.007),w*.8,Math.min(h*.85,w),U.fuse,snow,.18,s,'detail');
    break;
   case 'rock':rock(0,0,0,X,h,Z);rock(X*.83,.29,Z*.37,X*.6,h*.65,Z*.56,5);break;
   default:
    box(0,Y,0,w,h,d,U.vent,ink);
    box(0,h-.065,0,w,.13,d,U.slab,silver);
  }
 }
 // Interior flooring, acoustic panels and the amber light reflected under the coves.
 for(const room of r.rooms){
  frame(room.x,room.y,room.z);
  const {w,d,h}=room,nx=Math.ceil(w/3.5),nz=Math.ceil(d/3.5);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const x=(i+.5)*w/nx-w/2,z=(j+.5)*d/nz-d/2;
   if(r.id===1&&Math.hypot(x,z)>.49*w)continue;
   flat(x,.014,z,w/nx,d/nz,U.deck,snow);
   flat(x,h-.015,z,w/nx,d/nz,(j+i*2)%5?U.ceiling:U.vent,silver,.12,'detail');
   if(j%2===1){
    box(x,h-.055,z-d/nz*.49,w/nx,.079,.086,U.alloy,silver,0,'detail');
    box(x,h-.061,z-d/nz*.44,w/nx,.041,.045,U.steel,brass,0,'trim');
   }
   if(j%2===0){
    box(x,h-.065,z,w/nx*.67,.075,.25,U.warm,snow,1.35);
    flat(x,h-.051,z,w/nx*.79,.68,U.warm,0xdab893,.48,'detail');
   }
  }
  for(const v of both){
   flat(v*(w*.5-.5),.021,0,.082,d*.77,U.guide,snow,.75,'detail');
   flat(0,.024,v*d*.32,Math.min(3.2,w*.5),.22,U.edge,silver);
  }
 }
 for(const q of r.details)ornament(q,b);
}
function ornament(q,b){
 const {frame,pt,face,box,panel,beam,tube,rock,accent}=b;
 frame(q.x,q.y,q.z,q.a,q.k);
 switch(q.type){
  case 'room':
   for(const s of [-1,1]){
    box(s*.27,-.011,0,.026,.01,.65,U.guide,snow,.72,'detail');
    box(s*.21,.011,-.25,.11,.05,.21,U.vent,ink,0,'detail');
   }
   break;
  case 'halo':
   for(let i=0;i<32;i++){
    const P=t=>[Math.sin(t)*1.04,.014,Math.cos(t)*1.04];
    beam(P(i*tau/32),P((i+1)*tau/32),.0053,U.warm,snow,1.08);
   }break;
  case 'gyro':
   tube(0,0,0,1.48,.36,U.shutter,ink,24,1.25);
   for(let k=0;k<3;k++){
    const P=t=>[Math.cos(t)*(1.34-k*.19),1.71+Math.sin(t+k*.2)*(1.32-.24*k),Math.sin(t)*(.61-k*.62)];
    for(let i=0;i<30;i++)beam(P(i*tau/30),P((i+1)*tau/30),.039,k===1?U.guide:1,k===1?snow:brass,k===1?.84:0);
   }
   tube(0,1.45,0,.26,.49,U.guide,snow,12,.24,1.1);break;
  case 'mast':
   tube(0,0,0,.87,.84,U.vent,ink);tube(0,.84,0,.25,5,U.alloy,silver,8,.09);
   for(let j=0;j<3;j++){
    const a=j*tau/3;
    beam([.7*Math.cos(a),.54,.7*Math.sin(a)],[0,4.5,0],.062,1,ink);
    box(.46*Math.cos(a),2.54,.46*Math.sin(a),.42,1.52,.16,U.slab,silver,0,'base',a);
   }
   tube(0,5.84,0,.11,.17,0,0xff4737,8,.11,1.7);break;
  case 'scope':
   tube(0,0,0,.095,1.23,U.alloy,ink);
   beam([0,1.1,-.43],[0,1.48,.7],.22,U.alloy,silver);
   beam([0,1.42,.56],[0,1.49,.72],.23,0,black);break;
  case 'dish':{
   tube(0,0,0,1,2.6,U.alloy,ink,16,.58);tube(0,2.4,0,.9,.4,U.vent,silver);
   // Parabolic reflector, segmented ribs, feed support and a sealed hub.
   const P=(t,u)=>[Math.cos(t)*u,3+Math.sin(t)*u*.62+.053*u*u,-Math.sin(t)*u*.785+.042*u*u];
   for(let i=0;i<36;i++){
    const a=tau*i/36,z=tau*(i+1)/36;
    for(let j=0;j<5;j++){
     const u=.33+j*.98;
     face([pt(...P(a,u)),pt(...P(a,u+.98)),pt(...P(z,u+.98)),pt(...P(z,u))],1,i%3?snow:silver,.12);
     if(i%3===0)beam(P(a,u),P(a,u+.98),.05,1,ink);
    }
    beam(P(a,5.23),P(z,5.23),.09,1,ink);
    if(i%12===0)beam(P(a,4.72),[0,7.24,3.36],.071,1,ink);
   }
   beam([0,6.83,3.04],[0,7.46,3.55],.33,U.vent,brass);break;
  }
  case 'pipe':
   for(let j=0;j<3;j++){
    const x=(j-1)*.69;
    beam([x,2.6,1.34],[x,2.6,3.84],.21,1,silver);
    beam([x,2.6,3.84],[x,0,3.84],.21,1,silver);
    tube(x,1.6,3.84,.25,.1,U.edge,brass);
   }break;
  case 'gantry':
   for(const s of [-1,1])box(8*s,1,0,.56,2,.7,1,ink);
   box(0,2.15,0,17,.7,.73,U.edge,brass);box(0,1.83,0,3,.88,.95,U.vent,ink);
   for(let j=-1;j<=1;j++)box(3*j,.35,-4,2.55,.74,2,U.vent,silver);break;
  case 'drill':
   for(let i=0;i<4;i++){
    const x=i%2?1.5:-1.5,z=i<2?-1.5:1.5;
    beam([x,0,z],[x*.44,6,z*.44],.17,1,brass);
    beam([x,0,z],[-x*.44,6,z*.44],.08,1,ink);
   }
   box(0,6,0,2.4,.7,2.4,U.vent,ink);tube(0,0,0,.48,6,U.grille,ink);
   for(let i=0;i<7;i++)tube(0,.65*i,0,.54,.2,U.edge,brass);
   break;
  case 'rescue':
   box(0,.32,0,4,.65,3,U.vent,ink);panel(0,.33,1.51,.94,.59,U.med,snow,.49);
   for(const s of [-1,1])beam([s*1.6,.43,1.5],[s*1.6,.43,-1.5],.42,1,silver);break;
  case 'vein':
   for(let j=0;j<4;j++)rock(j*.55,-.32,-j*.45,.57,1.24+j*.25,.75,6);break;
 }
}
export function terminals(r,l,b){
 const {frame,local,box,beam,flat,panel}=b;
 for(const p of r.ports){
  const start=b.buckets.signal.rgb.length;
  const v=local(p),line=l.lines[p.line],a=Math.atan2(-line.dx,line.dz)-r.a,s=p.line%2?-1:1,q=p.sign;
  frame(v.x,0,v.z,a);
  // Offset the cantilever so an arrival never passes through a support.
  box(s*1.36,1.42,0,.42,2.9,.61,U.alloy,ink);
  box(s*1.36,.44,0,.79,.9,.96,U.vent,silver);
  box(s*1.36,1.7,0,.48,1.64,.74,U.gate,ink);
  // Split yoke, two bearings, copper feed and non-emitting ceramic insulators.
  // Deliberately outside the signal attribute ranges controlled by CAOS.
  box(s*1.36,.094,0,.92,.18,1.06,U.steel,ink,0,'detail');
  for(const side of [-1,1]){
   const z=side*.37;
   box(.69*s,2.91,z,.54,.38,.08,U.steel,silver,0,'detail');
   panel(.69*s,2.91,z+side*.044,.29,.29,U.hub,snow,0,side,'detail');
   box(0,2.7,.43*side,.69,.35,.056,U.alloy,ink,0,'detail');
   panel(0,2.7,.464*side,.52,.31,U.hub,snow,0,side,'detail');
   beam([1.652*s,.88,side*.18],[1.652*s,2.64,side*.18],.045,U.steel,brass,0,'detail');
   beam([1.652*s,2.64,side*.18],[1.39*s,2.88,side*.18],.044,1,brass,0,'detail');
   for(let i=0;i<4;i++)box(s*1.652,1.18+i*.31,side*.18,.112,.07,.129,U.alloy,silver,0,'trim');
  }
  for(const side of [-1,1]){
   panel(s*1.36,1.8,side*.38,.42,1.1,U.number+p.to-1,snow,1,side,'signal');
   box(s*1.36,1.1,side*.42,.36,.077,.065,U.guide,snow,1.32,'signal');
   beam([s*1.34,2.1,side*.26],[s*.68,2.84,side*.26],.085,1,silver);
  }
  box(s*.62,2.91,0,2.18,.32,.72,U.vent,ink);
  box(0,2.68,0,.62,.35,.84,U.alloy,brass);
  box(0,2.95,0,.49,.18,.77,U.guide,snow,1.35,'signal');
  box(s*.7,3.42,0,1.78,.71,.24,U.slab,black);
  panel(s*.7,3.42,-q*.13,1.65,.64,U.sign+p.to-1,snow,1,-q,'signal');
  flat(0,.019,-.56*q,1.87,2.38,U.tread,silver);
  for(const side of [-1,1]){
   flat(side*.86,.03,-.57*q,.071,2.28,U.warm,snow,1.2,'signal');
   for(let j=0;j<3;j++)beam([side*.53,.049,-q*(1.5-j*.52)],[0,.049,-q*(1.24-j*.52)],.035,U.guide,snow,1.1,'signal');
  }
  const range={line:p.line,start,end:b.buckets.signal.rgb.length};
  b.signals.push(range);
  if(q<0)continue;
  const P=(i,k)=>[k,2.51+(line.b.y-line.a.y)*i/12+.62*Math.sin(Math.PI*i/12),line.len*i/12];
  for(let i=0;i<12;i++){
   beam(P(i,0),P(i+1,0),.064,0,ink);
   for(const side of [-1,1])beam(P(i,.057*side),P(i+1,.057*side),.027,U.wire,snow,1.52,'signal');
   if(i%3===1)beam(P(i,0),P(i+.13,0),.092,U.warm,snow,1.32,'signal');
  }
  range.end=b.buckets.signal.rgb.length;
 }
}

// Recessed inlays follow the exact triangular terrain, with breaks at building entrances.
export function aprons(r,b){
 const {frame,local,pt,face,panel,box,flat,accent}=b;
 frame();
 const facets=r.floors.map(t=>t.map(local));
 function elevation(x,z){
  for(const [p,q,s] of facets){
   const ax=q.x-p.x,az=q.z-p.z,bx=s.x-p.x,bz=s.z-p.z,u=x-p.x,v=z-p.z,den=ax*bz-az*bx;
   const a=(u*bz-v*bx)/den,c=(v*ax-u*az)/den;
   if(a>=-1e-6&&c>=-1e-6&&a+c<=1.000001)return p.y+a*(q.y-p.y)+c*(s.y-p.y);
  }
  return null;
 }
 function path(a,c,width,rail=false){
  const D=Math.hypot(c.x-a.x,c.z-a.z);
  if(D<.5)return;
  const dx=(c.x-a.x)/D,dz=(c.z-a.z)/D,count=Math.ceil(D/1.64);
  const Q=(j,k,h)=>{
   const x=a.x+j*dx*D/count+k*dz,z=a.z+j*dz*D/count-k*dx,y=elevation(x,z);
   return y===null?null:pt(x,y+h,z);
  };
  for(let i=0;i<count;i++){
   const tile=[Q(i,-width,.023),Q(i,width,.023),Q(i+1,width,.023),Q(i+1,-width,.023)];
   if(tile.some(p=>!p))continue;
   tile.reverse();face(tile,U.deck,0x9dafc1,0,.97);
   for(const s of [-1,1]){
    const k=width*s;
    face([Q(i+.05,k*.8,.037),Q(i+.05,k*.89,.037),Q(i+.95,k*.89,.037),Q(i+.95,k*.8,.037)],
     i%4?0:U.warm,i%4?silver:snow,i%4?0:.85,.83,rail&&i%4===0?'signal':'detail');
   }
  }
 }
 for(const port of r.ports){
  const a=local(port.land),v=local(port),start=b.buckets.signal.rgb.length;
  path({x:v.x+(a.x-v.x)*.59,z:v.z+(a.z-v.z)*.59},
    {x:a.x+(a.x-v.x)*(r.w>36?1.18:.21),z:a.z+(a.z-v.z)*(r.w>36?1.18:.21)},.83,true);
  b.signals.push({line:port.line,start,end:b.buckets.signal.rgb.length});
 }
 // Different approach axes keep the wayfinding legible from the opposite island.
 if(r.id===1){
  path({x:0,z:11.43},{x:0,z:18.32},1.88);
  for(const s of [-1,1]){
   path({x:2.02*s,z:16.3},{x:18*s,z:12.4},1.05);
   path({x:14*s,z:-2},{x:21*s,z:-2},1.38);
  }
 }else if(r.id===2){
  path({x:-4,z:3.6},{x:-4,z:16.2},1.7);
  path({x:-2,z:13.4},{x:12,z:13.4},1.05);
 }else if(r.id===3){
  path({x:.51,z:-5},{x:.51,z:16},1.69);
  path({x:-21,z:6.5},{x:-1.36,z:6.5},1.46);
  path({x:2.42,z:6.5},{x:19,z:6.5},1.26);
 }else if(r.id===4)path({x:-3,z:4.1},{x:-3,z:11.4},1.26);
 else path({x:r.id===7?-3:0,z:3.5},{x:r.id===7?-3:0,z:7.6},.95);
 frame();
}
