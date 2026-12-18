// Furnishings are authored in local metres. Seat, suite and bottle templates
// become instanced batches. Only non-obstructing trim uses a detail tier.
import {DECK} from './stratos09.js';
import {TAU} from './stratos-kit.js';
const PI=Math.PI,sides=[-1,1];
const lit=(power=1,color=0xffffff)=>({pass:'lit',power,color});
const accent=b=>b.mode==='blackout'?.028:b.mode==='night'?.53:.98;
function pad(b,t,x,y,z,w,h,d,r=.055){
 b.round(t,x,y,z,w,h,d,r,{steps:2,base:true});
}
function belt(b,w){
 const trim=b.detail();
 for(const s of sides){
  const f=trim.at(s*w*.216,0,s*.014,-s*.38);
  f.box('black',0,0,0,w*.49,.009,.052);
  f.box('nickel',-s*w*.20,.008,0,.076,.018,.063);
  f.flat('edge',-s*w*.20,.018,0,.042,.038);
 }
}
// Seat rows face forward (-Z). The tray, pouch and monitor face the next row.
function coach(b,variant){
 const backing=variant===2?'mute':'shell',seat=variant===1?'navy':'weave';
 const B=b.at(0,.46,.155,0,.124);
 b.box('ink',0,.323,-.013,.594,.097,.64);
 b.box('edge',0,.187,.065,.104,.345,.35,{base:true});
 b.box('ink',0,.07,.061,.14,.084,.58);
 pad(b,seat,0,.445,-.089,.576,.152,.562,.082);
 B.round(backing,0,.407,.041,.563,.869,.142,.06);
 B.round(seat,0,.431,-.048,.524,.85,.134,.064);
 pad(B,variant===0?'navy':'weave',0,.815,-.088,.493,.246,.171,.079);
 B.front('seat',0,.811,.115,.18,.096);
 for(const s of sides){
  b.box('ink',s*.302,.501,.014,.052,.266,.345);
  b.round('navy',s*.302,.636,-.047,.066,.075,.501,.03,{steps:1});
  b.detail().box('nickel',s*.303,.589,-.044,.066,.018,.472);
 }
 B.box('black',0,.588,.128,.446,.277,.042);
 B.front('monitor',0,.589,.151,.405,.226,lit(b.light.screen));
 B.box('mute',0,.275,.124,.459,.248,.037);
 B.front('tray',0,.275,.145,.446,.237);
 B.front('pocket',0,.026,.122,.441,.197);
 B.detail().front('safety',.047,.126,.12,.243,.069);
 B.detail().led(.178,.458,.15,.015,.006,0x79eed6,.55);
 belt(b.at(0,.528,-.118),.495);
 b.shade(0,0,.02,.93,1.24,.59);
}
function suite(b,variant,side,center){
 const leather=variant?'caramel':'bone',frame=variant?'walnut':'navy';
 const chair=b.at(-side*.138,0,-.05,side*(variant?.044:.079));
 chair.round(frame,0,.261,0,.91,.50,1.02,.138,{base:true,steps:3});
 pad(chair,leather,0,.51,-.069,.788,.233,.767,.136);
 const back=chair.at(0,.56,.28,0,.158);
 back.round(frame,0,.409,.07,.907,.944,.241,.118);
 back.round(leather,0,.399,-.051,.763,.877,.208,.101);
 pad(back,variant?'cocoa':'navy',0,.745,-.12,.63,.294,.187,.093);
 back.at(0,.746,-.217,PI).front('seat',0,0,0,.17,.095);
 for(const s of sides){
  const arm=chair.at(s*.427,0,0);
  arm.round(frame,0,.58,-.019,.119,.398,.839,.049);
  pad(arm,'oak',0,.786,-.028,.147,.059,.798,.061);
  pad(arm,leather,0,.811,-.015,.133,.052,.704,.048);
  back.round(leather,s*.36,.657,-.115,.122,.436,.264,.061);
  arm.detail().flat('panel',0,.843,-.255,.106,.18);
 }
 belt(chair.at(0,.636,-.105),.672);
 back.round('walnut',0,.448,.2,.85,.639,.071,.035);
 back.box('black',0,.446,.249,.725,.416,.058);
 back.front('monitor',0,.446,.282,.69,.377,lit(b.light.screen));
 back.front('pocket',0,.041,.216,.613,.246);
 back.detail().front('book',.076,.18,.215,.295,.113);
 const pod=b.at(side*.487,0,.02);
 pod.round(variant?'shell':'walnut',0,.431,0,.366,.851,1.37,.119,{base:true,steps:3});
 pod.round('gold',0,.863,0,.381,.036,1.38,.116);
 pod.round(variant?'marble':'stone',0,.899,0,.39,.054,1.382,.115);
 pod.round(center?'mute':'navy',side*.134,1.105,.31,.073,.468,.798,.032);
 pod.detail().flat('panel',.003,.929,.053,.238,.289);
 pod.detail().tube('nickel',0,.937,-.359,.108,.017,{base:true},.111,14);
 pod.detail().tube('black',0,.948,-.359,.088,.009,{base:true},.088,14);
 pod.led(0,.823,.687,.205,.014,b.light.trim,accent(b)*.7);
 chair.detail(2).at(-.13,.685,.059,.25).round(variant?'pillow':'fabric',0,0,0,.414,.109,.34,.052,{base:true});
 chair.detail().flat(variant?'mag':'book',.041,.633,-.347,.225,.16);
 b.shade(0,0,0,2.02,2.06,.68);
}
function bottle(b,key){
 const c=['bottle','glass','walnut'][key];
 b.tube(c,0,.101,0,.045,.195,{base:true},.045,8);
 b.tube('label',0,.112,0,.046,.084,{open:true},.046,8);
 b.tube(c,0,.218,0,.045,.045,{open:true},.018,8);
 b.tube(c,0,.277,0,.018,.081,{open:true},.017,7);
 b.tube(key?'gold':'nickel',0,.32,0,.019,.03,{base:true},.019,7);
}
function goblet(b){
 b.tube('nickel',0,.006,0,.038,.012,{base:true},.038,8);
 b.tube('glass',0,.044,0,.007,.064,{open:true},.008,6);
 b.tube('glass',0,.112,0,.016,.084,{base:true},.047,9);
 b.tube('nickel',0,.155,0,.048,.005,{open:true},.048,9);
}
function plant(b){
 b.tube('stone',0,.231,0,.159,.455,{base:true},.23,14);
 b.tube('gold',0,.443,0,.234,.037,{open:true},.237,14);
 b.tube('marble',0,.463,0,.211,.014,{base:true},.211,14);
 for(let j=0;j<13;j++){
  const f=(j>7?b.detail():b).at(0,.464,0,j*2.4),p=.15+j%5*.034,h=.37+j%4*.14;
  const o={color:[0x426c4a,0x568363,0x87a261,0x294c3f][j%4]};
  f.face('china',[[0,0,0,.5,0],[.068,h*.72,p*.42,1,.6],[0,h,p,.5,1],[-.074,h*.76,p*.42,0,.6]],o);
  f.face('china',[[0,.014,.004,.5,0],[.012,h*.69,p*.46,1,.5],[0,h,p,.5,1]],{color:0x92a974});
 }
 b.shade(0,0,0,.74,.74);
}
function armchair(b,dine){
 const t=dine?'bone':'leather',w=dine?.535:.784;
 for(const s of sides)for(const k of sides)b.at(s*w*.332,.23,k*w*.333,0,-k*.074,s*.071).box('walnut',0,0,0,.054,.444,.056,{base:true});
 b.round(t,0,.47,0,w,.172,w,.103);
 b.at(0,.708,-w*.45,0,-.133).round(t,0,0,0,w,.554,.158,.076);
 if(!dine)for(const s of sides){
  b.round('walnut',s*.359,.55,-.061,.115,.31,.712,.054);
  pad(b,'cocoa',s*.359,.714,-.063,.123,.054,.713);
 }
 b.shade(0,0,0,w*1.48,w*1.51);
}
function table(b,n){
 const w=n?1.13:.77,d=n?2.15:.77,h=n?.81:.73;
 for(const z of n?[-.64,.64]:[0]){
  b.tube('nickel',0,.032,z,.253,.064,{base:true},.235,14);
  b.tube('edge',0,h*.47,z,.077,h-.09,{open:true},.064,10);
 }
 if(n){
  b.round('gold',0,h-.072,0,w,.046,d,.102);
  b.round('stone',0,h-.029,0,w+.008,.057,d+.008,.102);
  b.flat('walnut',0,h+.003,0,.26,d-.033);
  for(let i=0;i<n;i++){
   const q=i===2?b.at(-.323,h+.008,0,-PI/2):b.at(0,h+.008,i?.76:-.76,i?0:PI);
   q.flat('rug',0,0,0,.563,.416);
   q.tube('china',0,.019,0,.144,.029,{base:true},.169,18);
   q.flat('plate',0,.035,0,.331,.33);
   for(const s of sides)q.detail().box('nickel',s*.204,.017,0,.018,.012,.241);
   goblet(q.detail().at(.236,0,-.181));
   q.detail().at(0,.052,0,.24).box('pillow',0,0,0,.098,.028,.221);
  }
  b.detail().tube('gold',.14,h+.105,.08,.093,.21,{base:true},.05);
  for(let i=0;i<4;i++)b.detail().at(.14,h+.21,.08,1.56*i).face('china',[[-.04,0,0],[.04,0,.01],[.039,.156,.071],[-.038,.161,.073]],{color:i%2?0xce9167:0x779559});
 }else{
  b.tube('gold',0,.683,0,.382,.049,{},.382,20);b.tube('marble',0,.721,0,.385,.036,{},.38,20);
  b.detail().at(.02,.744,.076,.3).flat('mag',0,0,0,.246,.305);
  goblet(b.detail().at(-.167,.741,-.126));
 }
 b.shade(0,0,0,w*1.4,d*1.28);
}
function bar(b,repeat){
 // Elliptic continuous top with eased ends, inset fluting and a curved brass rail.
 const point=(i,r,h,u,v)=>{const a=-1.54+i*3.08/36;return [(2.18+r)*Math.sin(a),h,(1.64+r)*Math.cos(a),u,v];};
 for(let i=0;i<36;i++){
  const strip=(t,r1,h1,r2,h2,opt)=>{
   const u=(i%3)/3;
   b.face(t,[point(i,r1,h1,u,0),point(i+1,r1,h1,u+1/3,0),point(i+1,r2,h2,u+1/3,1),point(i,r2,h2,u,1)],opt);
  };
  strip('ink',.206,0,.206,.162);
  strip('spark',.239,.162,.239,.191,lit(accent(b),0xffbd64));
  strip('stripe',.251,.19,.251,.939);
  strip('gold',.268,.941,.268,.981);
  strip('walnut',.27,.981,.29,1.045);
  strip('spark',.307,1.043,.307,1.068,lit(accent(b),0xffc478));
  strip('gold',.343,1.067,.351,1.098);
  strip('marble',.352,1.1,.352,1.146);
  strip('marble',.352,1.146,.34,1.158);
  strip('marble',.34,1.158,-.329,1.158);
  strip('gold',-.329,1.158,-.34,1.077);
  strip('walnut',-.298,1.077,-.298,0);
  strip('gold',.4,.249,.4,.285);
  if(i%3===1){
   const angle=i*3.08/36-1.54,p=point(i,.405,0);
   const seg=b.at(p[0],0,p[2],angle);
   seg.box('gold',0,.267,-.09,.032,.032,.212);
   seg.wash(0,0,.081,1.52,1.26,0xffb667,accent(b)*.28);
   seg.front(null,0,.912,-.11,1.24,.48,{pass:'aura',color:0xffa854,power:accent(b)*.22});
  }
 }
 for(const i of [0,36])b.face('walnut',[point(i,-.31,0),point(i,.29,0),point(i,.34,1.153),point(i,-.34,1.153)]);
 for(const s of sides){
  const q=b.at(s*1.87,1.161,.797,s*1.04);
  q.flat('rug',0,0,0,.612,.37);
  repeat('bottle0',q.at(-.166,.003,0),p=>bottle(p,0));
  for(const x of [.02,.168])goblet(q.detail().at(x,0,.01));
 }
 b.detail().at(.27,1.163,1.62,-.26).flat('book',0,0,0,.231,.329);
}
function shelves(b,repeat){
 b.box('walnut',0,1.223,0,4.81,2.446,.59,{base:true});
 for(const s of sides){
  const q=b.at(s*1.479,0,.33);
  q.box('stripe',0,1.61,0,1.624,1.67,.118);
  q.front('beverage',0,.48,.074,1.35,.763);
  for(const x of [-.79,.79])q.box('gold',x,1.623,.04,.035,1.63,.226);
  for(let j=0;j<3;j++){
   const y=.925+j*.486;
   q.box('oak',0,y,.125,1.56,.059,.315);
   q.led(0,y+.037,.209,1.54,.018,0xffd597,accent(q));
   q.front(null,0,y+.227,.09,2.39,.73,{pass:'aura',color:0xffad50,power:accent(b)*.44});
   for(let i=0;i<9;i++){
    const key=(i+2*j+(s<0?1:0))%3;
    const f=q.at((i-4)*.172,y+.031,.184);
    if(i===4&&j===0)goblet(f.detail());else repeat('bottle'+key,f,p=>bottle(p,key));
   }
  }
 }
 b.round('gold',0,1.627,.345,1.34,1.49,.195,.079);
 b.front('bar',0,1.627,.451,1.267,1.391,lit(accent(b)));
 b.front('galley',0,.45,.312,1.294,.846);
 b.box('marble',0,.879,.4,4.644,.046,.363);
 b.box('gold',0,2.446,.246,4.76,.062,.487);
 b.led(0,2.405,.508,4.71,.03,0xffbc70,accent(b));
}
function sofa(b){
 b.round('walnut',0,.246,0,5.28,.388,1.183,.207,{base:true,steps:4});
 b.round('bone',0,.689,-.42,5.335,.796,.311,.148,{steps:4});
 for(const s of sides)b.round('bone',s*2.5,.592,.04,.307,.536,1.169,.146,{steps:4});
 for(let i=-2;i<=2;i++){
  pad(b,'bone',i*.935,.496,.167,.927,.208,.814,.111);
  pad(b.at(i*.935,.819,-.192,0,-.14),'bone',0,0,0,.93,.476,.236,.116);
  if(i)b.at(i*.969,.802,.077,i*.082,-.2,i*.162).round(i%2?'weave':'caramel',0,0,0,.451,.431,.193,.093);
 }
 b.led(0,.158,.599,4.78,.015);
 b.wash(0,0,.72,5.71,1.15);
 b.detail().at(1.412,.621,.24,.19).round('fabric',0,0,0,.644,.044,.591,.055);
}
function tv(b){
 b.box('stripe',0,1.31,0,4.506,2.62,.335,{base:true});
 b.round('black',0,1.539,.181,3.123,1.612,.095,.046);
 b.front('screen',0,1.543,.236,3.032,1.518,lit(b.light.screen));
 for(const s of sides){
  b.front('vent',s*1.804,1.513,.175,.196,1.63);
  b.led(s*2.11,1.334,.186,.023,2.37);
  b.front(null,s*2.11,1.334,.202,.59,3.91,{pass:'aura',color:b.light.trim,power:b.light.spill});
 }
 b.box('walnut',0,.427,.192,3.715,.334,.178);
 b.box('marble',0,.613,.201,3.753,.043,.207);
 b.led(0,.273,.286,3.687,.018);
 b.front('vent',0,.431,.283,1.651,.183);
 b.wash(0,0,.49,4.6,1.282);
}
function cart(b,w=.59){
 for(const s of sides)for(const dir of sides){
  b.at(s*w*.34,.091,dir*.228,0,0,PI*.5).tube('black',0,0,0,.087,.067,{},.087,8);
 }
 b.box('steel',0,.588,0,w,.866,.673);
 b.front('galley',0,.598,.34,w-.046,.764);
 b.box('ink',0,1.01,0,w+.02,.041,.687);
 b.box('nickel',0,1.051,-.277,w,.04,.039);
 for(const s of sides)b.box('edge',s*(w/2-.017),.602,.329,.037,.846,.042);
}
function galley(b){
 b.box('steel',0,1.177,-.059,4.934,2.353,.847,{base:true});
 for(let i=-3;i<=3;i++){
  const g=b.at(i*.698,0,.368);
  g.front('galley',0,2.016,0,.688,.632);
  if(Math.abs(i)===2){
   g.front('coffee',0,1.364,.002,.619,.602);
   cart(g.at(0,0,-.218),.591);
  }else{
   for(let j=0;j<2;j++){
    g.front(i%2?'oven':'galley',0,.516+j*.779,.021,.671,.749);
    g.box('nickel',0,.764+j*.779,.062,.43,.046,.074);
   }
   g.front('panel',0,1.622,.012,.598,.122);
  }
  g.led(-.206,1.643,.049,.066,.02,i%2?0x64f6cb:0xffbb60,.68);
 }
 b.box('stone',0,1.046,.39,1.373,.07,.42);
 b.led(0,2.24,.386,4.82,.027);
 b.box('vent',0,2.393,.133,4.86,.134,.539);
}
function basin(b){
 b.round('walnut',0,.45,0,1.019,.872,.545,.057,{base:true});
 b.round('stone',0,.917,0,1.062,.111,.593,.069);
 b.round('china',0,.99,.041,.627,.078,.366,.111);
 b.flat('sink',0,1.031,.043,.546,.304);
 b.tube('nickel',0,1.091,-.177,.029,.252,{base:true},.028,8);
 b.round('nickel',0,1.212,-.083,.055,.046,.216,.026);
 b.tube('nickel',0,1.174,.015,.023,.058,{},.022,8);
 b.round('china',.368,1.087,-.121,.087,.227,.116,.043);
 b.box('gold',.355,1.22,-.12,.118,.036,.035);
}
function fixture(b,v,repeat){
 const {kind:k,d,h,side:s}=v;
 switch(k){
  case 'door':
   b.box('shell',0,1.218,0,1.44,2.43,.247,{base:true});
   b.front('door',0,1.162,.131,1.366,2.27);
   b.box('nickel',0,.812,.165,.608,.083,.081);
   b.front('exit',0,2.351,.15,.761,.164,lit(.92));break;
  case 'flightdeck':
   b.box('navy',0,1.593,0,4.92,3.18,.284,{base:true});
   b.round('nickel',0,1.181,.14,1.321,2.36,.09,.044);
   b.box('ink',0,1.156,.184,1.239,2.311,.036,{base:true});
   b.front('flight',0,1.597,.21,.615,.343,lit(.68));
   b.box('nickel',-.464,1.091,.24,.054,.281,.057);
   b.front('panel',.801,1.412,.156,.195,.349);
   for(const q of sides){b.front('stripe',q*1.664,1.31,.15,.917,2.61);b.led(q*1.183,1.36,.165,.034,2.671);}break;
  case 'cases':
   for(let j=0;j<2;j++){
    const q=b.at(j?.288:-.288,0,0,j?-.22:.11);
    q.round(j?'navy':'leather',0,.424,0,.493,.723,.69,.095);
    q.box('edge',0,.804,0,.18,.049,.064);
    for(const a of sides){q.box('gold',a*.146,.424,.351,.029,.672,.015);q.tube('ink',a*.165,.05,.196,.049,.088);}
   }break;
  case 'screen':
   b.round('walnut',0,h/2,0,v.w,h,.16,.072,{base:true});
   for(const a of [b,b.at(0,0,0,PI)]){
    a.front('stripe',0,h/2,.084,v.w-.091,h-.146);
    a.front('emblem',0,h*.644,.091,.509,.521,{power:1.49});
    a.led(0,.224,.089,v.w-.126,.018);
   }break;
  case 'trolley':cart(b);break;
  case 'fridge':case 'locker':case 'service':case 'beverages':case 'info':{
   const t=k==='locker'?'shell':'walnut',coffee=k==='beverages',depth=v.w/2;
   b.round(t,0,h/2,0,d,h,v.w,.077,{base:true});
   const g=b.at(0,0,depth+.004);
   g.front('ink',0,.121,0,d-.088,.126);
   if(k==='info'){
    g.front('directory',0,h*.571,.004,d*.68,h*.637,lit(b.light.screen));
    g.front('safety',d*.331,.301,.006,.177,.215);
    g.led(0,h*.933,0,d*.773,.018);
   }else if(k==='locker'){
    for(const a of sides){
     g.front('galley',a*d*.232,h*.558,0,d*.448,h*.823);
     g.box('nickel',a*.094,h*.571,.037,.047,.276,.051);
    }
   }else{
    g.front('galley',0,.583,.003,d-.142,.77);
    b.round('stone',0,.995,0,d+.018,.052,v.w+.041,.04);
    if(k==='fridge')g.front('beverage',0,.58,.012,d*.827,.737);
    else{
     g.front(coffee?'coffee':'panel',-d*.222,1.4,0,d*.411,.695);
     g.front('beverage',d*.212,1.397,.006,d*.397,.71);
     g.front('vent',0,1.812,.003,d-.12,.086);
     for(let j=0;j<3;j++)g.led(-.23+j*.11,1.887,.004,.051,.017,j===1?0xffb063:0x8dddd9,.66);
     g.led(0,1.021,.021,d-.155,.025);
    }
   }
   break;
  }
  case 'washroom':{
   // Inward-folded door leaf lives inside the jamb, leaving a .99m passage.
   b.front('bath',0,1.243,-.927,2.705,2.487);
   b.box('shell',0,2.812,1.006,2.748,.29,.123);
   b.front('wc',0,2.799,1.078,.263,.26,lit(.87));
   b.led(.526,2.746,1.08,.112,.036,0x7dfabc,.7);
   const door=b.at(-s*.308,0,.601,-s*1.55);
   door.box('shell',0,1.306,0,.791,2.601,.057,{base:true});
   door.front('latch',0,1.198,.034,.176,.131);
   break;
  }
  case 'wc-wall':case 'wc-jamb':
   b.box(k==='wc-wall'?'shell':'walnut',0,h*.5,0,v.w,h,d,{base:true});
   if(k==='wc-jamb'){
    const q=b.at(0,0,0,-s*PI/2);q.led(0,2.346,.067,d*.767,.019);
    if(d>1)q.front('wc',0,1.61,.067,.302,.39);
   }break;
  case 'wc-pan':
   b.round('china',0,.261,.056,.554,.499,.637,.216,{base:true,steps:4});
   b.round('shell',0,.52,.077,.621,.091,.636,.252,{steps:4});
   b.round('china',0,.629,-.239,.638,.786,.186,.089);
   b.front('latch',0,.84,-.142,.159,.098);
   b.front('safety',0,1.478,-.345,.312,.394);break;
  case 'wc-sink':basin(b);b.front('mirror',0,1.652,-.251,.937,.895);b.led(0,2.132,-.236,.963,.036);break;
  case 'vanity':
   b.round('walnut',0,1.069,-.242,2.296,2.133,.304,.036,{base:true});
   for(const q of sides){
    basin(b.at(q*.541,0,.082));
    b.front('mirror',q*.54,1.654,-.079,.991,.894);
    b.led(q*1.057,1.665,-.068,.031,.819);
   }
   b.led(0,2.113,-.075,2.189,.027);
   b.wash(0,0,.468,2.563,.612);break;
  case 'galley':galley(b);break;
  case 'plant':repeat('plant',b,plant);break;
  case 'sofa':sofa(b);break;
  case 'tv':tv(b);break;
  case 'counter':break;
  case 'bar':bar(b,repeat);break;
  case 'shelves':shelves(b,repeat);break;
  case 'stool':
   repeat('stool',b,q=>{
    q.tube('nickel',0,.039,0,.225,.077,{base:true},.177,16);
    q.tube('edge',0,.365,0,.048,.608,{open:true},.048,10);
    q.tube('gold',0,.272,0,.154,.031,{},.164,16);
    q.tube('gold',0,.651,0,.236,.066,{},.242,18);
    q.tube('navy',0,.725,0,.249,.114,{},.239,20);
    q.tube('weave',0,.795,0,.235,.027,{base:true},.206,20);
   });break;
  case 'cafe':case 'dinner':table(b,v.count);break;
  case 'club':case 'diner':armchair(b,k==='diner');break;
  default:throw Error('Unknown cabin module '+k);
 }
}
export function furnish(l,get,repeat,preview){
 for(const v of l.cabin){
  if(preview&&(!v.y||v.z> -18))continue;
  const root=get(v.y,v.z),s=v.side,k=v.kind;
  if(k==='coach'){
   for(let j=0;j<v.count;j++){
    const q=root.at(v.x+(j-(v.count-1)/2)*.681,0,v.z);
    repeat('coach'+v.variant,q,p=>coach(p,v.variant),p=>{
     const t=v.variant===1?'navy':'weave';
     p.box('ink',0,.249,.045,.396,.489,.438,{base:true});
     p.box(t,0,.448,-.067,.628,.164,.568);
     const back=p.at(0,.46,.155,0,.124);
     back.box(v.variant===2?'mute':'shell',0,.407,.041,.563,.869,.142);
     back.box(t,0,.431,-.048,.524,.85,.134);
     back.box('navy',0,.803,-.073,.49,.226,.158);
     back.front('tray',0,.275,.143,.446,.237);back.front('pocket',0,.026,.122,.441,.197);
     back.front('black',0,.588,.146,.446,.277);
     for(const s of sides)p.box('navy',s*.302,.598,-.047,.066,.156,.477);
    });
    if((j+Math.round(v.z*7))%4===0)q.detail(2).at(.083,.551,-.087,.19).round('pillow',0,0,0,.362,.069,.258,.034,{base:true});
   }
   continue;
  }
  if(k==='suite'){
   repeat('suite'+v.variant+':'+s+':'+!!v.center,root.at(v.x,0,v.z),p=>suite(p,v.variant,s,v.center),p=>{
    const q=p.at(-s*.138,0,-.05,s*(v.variant?.044:.079)),t=v.variant?'caramel':'bone';
    q.box('navy',0,.26,0,.91,.5,1.02,{base:true});q.box(t,0,.51,-.069,.788,.232,.767);
    for(const u of sides)q.box('navy',u*.427,.599,-.019,.12,.461,.84);
    const back=q.at(0,.56,.28,0,.158);
    back.box('walnut',0,.409,.089,.907,.963,.281);back.box(t,0,.412,-.07,.762,.876,.213);
    back.box('navy',0,.74,-.133,.632,.291,.189);back.front('black',0,.446,.28,.725,.416);
    const pod=p.at(s*.487,0,.02);
    pod.box(v.variant?'shell':'walnut',0,.455,0,.366,.913,1.37,{base:true});
    pod.box('stone',0,.899,0,.39,.054,1.38);
    pod.box(v.center?'mute':'navy',s*.134,1.105,.31,.073,.468,.798);
   });
   continue;
  }
  const lateral=['info','door','tv','sofa','fridge','locker','beverages','service','trolley','washroom','wc-pan','wc-sink','vanity'].includes(k);
  let yaw=lateral?-s*PI/2:k==='galley'?PI:v.turn?PI/2:v.facing===1?PI:0;
  if(k==='door')yaw-=(v.angle||0);
  if(k==='stool')yaw=Math.atan2(-v.x,-31.32-v.z);
  const q=root.at(v.x,0,v.z,yaw);
  if(v.h>0&&k!=='counter'&&k!=='plant'){
   const swap=lateral||v.turn;
   q.shade(0,0,0,(swap?v.d:v.w)*1.39+.22,(swap?v.w:v.d)*1.32+.22,.61);
  }
  fixture(q,v,repeat);
 }
}
