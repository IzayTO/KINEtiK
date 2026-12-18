// Original mono sample synthesis, once per AudioContext. No downloads or convolution.
// Short impulses, resonant body, mechanical transients and a restrained diffuse tail.
export const BANK_SECONDS={'gun-up':.47,'gun-down':.53,'gun-risk':.28,singularity:.74,'sng-lock':1.08,'sng-open':.59,'sng-swallow':.84,'sng-field':1,revolver:.62,crossbow:.44,flamer:.43,cylinder:.38,tension:.72,valve:.56,'bolt-impact':.21,'atomic-impact':2,'atomic-roar':8.4,'atomic-pulse':.48,medal:.32,chain:.20,rifle:.32,shotgun:.52,pistol:.21,sniper:.69,explosion:1.15,'airstrike-impact':1.9,step:.16,sprint:.18,land:.28,jump:.20,pump:.26,reload:.40,shell:.18,loaded:.22,switch:.15,casing:.28,glass:.52,gas:.72,throw:.24,'fire-loop':.62,antidote:.27};
export function createAudioBank(ctx){const bank={};for(const [kind,duration]of Object.entries(BANK_SECONDS)){const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),data=buffer.getChannelData(0);let low=0,rumble=0,previous=0,crackle=0,seed=kind.split('').reduce((s,c)=>s+c.charCodeAt(0),197),peak=0;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
 for(let i=0;i<data.length;i++){const t=i/ctx.sampleRate,n=rnd();low+=.14*(n-low);rumble+=.016*(n-rumble);const high=n-previous;previous=n;let v=0;
  if(kind==='gun-up'||kind==='gun-down'||kind==='gun-risk'){
   const up=kind==='gun-up',risk=kind==='gun-risk';
   for(let j=0;j<(risk?2:3);j++){
    const x=t-j*(up?.072:.105);
    if(x<0)continue;
    const f=risk?486:up?(j===0?587:j===1?880:1175):(j===0?466:j===1?349:233);
    const phase=2*Math.PI*f*x;
    v+=(Math.sin(phase)+.19*Math.sin(2*phase)+high*.05)*Math.min(1,x*400)*Math.exp(-(risk?32:17)*x);
   }
  }else if(kind==='sng-field'){
   // Periodic partials meet at a zero crossing. Only the noise needs a window.
   const a=2*Math.PI*t;
   v=.58*Math.sin(54*a+.36*Math.sin(2*a))+.33*Math.sin(109*a)+.16*Math.sin(164*a)+
    .08*Math.sin(325*a+.7*Math.sin(a))+rumble*.87*Math.sin(Math.PI*t)**2;
  }else if(kind==='singularity'){
   const a=2*Math.PI*(65*t+9*(1-Math.exp(-41*t)));
   v=(Math.sin(a)+Math.sin(a*1.99)*.28+rumble*1.54)*Math.exp(-8*t)
     +Math.sin(2*Math.PI*(570*t-333*t*t))*.29*Math.exp(-5*t)+high*.36*Math.exp(-t/.008);
  }else if(kind==='sng-lock'){
   v=.18*Math.sin(2*Math.PI*(123*t+92*t*t))*Math.sin(t*Math.PI/duration)**2;
   for(const delay of [0,.18,.73,.79])if(t>delay){
    const x=t-delay;v+=(n*.72+Math.sin(2*Math.PI*341*x)*.47)*Math.exp(-45*x);
   }
  }else if(kind==='sng-swallow'||kind==='sng-open'){
   const q=t/duration,k=kind==='sng-swallow'?237:145;
   const a=Math.PI*2*(k*t-(k-28)*t*q*.5);
   v=(Math.sin(a)*.64+Math.sin(2.01*a)*.26+rumble*1.9+low*.21)*Math.sin(Math.PI*q)**1.4;
  }else if(kind==='atomic-impact'){v=n*Math.exp(-t/.027)*.7+Math.sin(2*Math.PI*(43*t-5*t*t))*Math.exp(-t/.40)*.50+low*Math.exp(-t/.55)*3+rumble*Math.exp(-t/.72)*2;}
  else if(kind==='atomic-roar'){const rise=Math.min(1,t/.45),tail=Math.min(1,(duration-t)/2.1),swell=.72+.16*Math.sin(t*2.1)+.12*Math.sin(t*5.7);crackle*=Math.exp(-1/(ctx.sampleRate*.014));if(n>.9987)crackle=.4+rnd()*.2;const bass=Math.sin(2*Math.PI*(47*t+.35*Math.sin(t*.7)))*.13+Math.sin(2*Math.PI*71*t)*.055;v=(rumble*4.1+low*.65+bass+high*crackle*.48)*rise*tail*swell;}
  else if(kind==='atomic-pulse'){v=Math.sin(2*Math.PI*(92*t-42*t*t))*Math.exp(-t/.13)*.7+rumble*Math.exp(-t/.16)*1.8;}
  else if(kind==='medal'||kind==='chain'){v=Math.sin(t*2*Math.PI*(kind==='medal'?740:580))*Math.exp(-t/.075)*.40;if(t>.07)v+=Math.sin((t-.07)*2*Math.PI*(kind==='medal'?1110:870))*Math.exp(-(t-.07)/.09)*.3;}
  else if(kind==='revolver'){
   const kick=2*Math.PI*(62*t+2.15*(1-Math.exp(-55*t)));
   v=(n*.9+high*.32)*Math.exp(-t/.008)+Math.sin(kick)*Math.exp(-t/.078)*.86+rumble*2.5*Math.exp(-t/.17);
   if(t>.043)v+=low*.96*Math.exp(-(t-.043)/.079);
   if(t>.107)v+=low*.38*Math.exp(-(t-.107)/.105);
  }else if(kind==='crossbow'){
   const f=2*Math.PI*(141*t+.87*(1-Math.exp(-43*t)));
   v=(Math.sin(f)+.35*Math.sin(f*2.04)+.21*Math.sin(3.13*f))*.55*Math.exp(-t/.087)+n*.47*Math.exp(-t/.018)+low*Math.exp(-Math.abs(t-.05)/.04);
  }else if(kind==='flamer'){
   crackle*=.96;if(n>.991)crackle=.8;
   v=(rumble*4.2+low*.72+high*.095*crackle+Math.sin(340*t+low)*.052)*Math.sin(Math.PI*t/duration)**.55;
  }else if(kind==='bolt-impact'){
   v=(high*.3+low*1.9+Math.sin(1120*t)*.54)*Math.exp(-t/.03)+Math.sin(9410*t)*.09*Math.exp(-t/.08);
  }else if(kind==='cylinder'||kind==='valve'||kind==='tension'){
   const draw=kind==='tension',valve=kind==='valve',q=t/duration;
   const click=draw?(.11+q)*Math.pow(Math.max(0,Math.cos(94*t-24*t*t)),12):
    Math.exp(-Math.abs(q-.12)*58)+.8*Math.exp(-Math.abs(q-.78)*38);
   v=click*(high*.23+Math.sin((valve?2290:5450)*t)*.19+low)+(valve?n*.23:draw?(Math.sin(880*t+430*t*t)*.08+low*.23):.023*n)*Math.sin(q*Math.PI);
  }
  else if(kind==='pistol'){v=high*.43*Math.exp(-t/.006)+Math.sin(2*Math.PI*185*t)*.30*Math.exp(-t/.029)+low*.95*Math.exp(-t/.054);}
  else if(kind==='sniper'){v=n*.83*Math.exp(-t/.013)+Math.sin(2*Math.PI*(71*t-12*t*t))*.49*Math.exp(-t/.10)+rumble*2.1*Math.exp(-t/.23);if(t>.09)v+=low*.44*Math.exp(-(t-.09)/.14);if(t>.19)v+=high*.13*Math.exp(-(t-.19)/.02);if(t>.52)v+=n*.16*Math.exp(-(t-.52)/.012);}
  else if(kind==='rifle'||kind==='shotgun'||kind==='explosion'||kind==='airstrike-impact'){const heavy=kind!=='rifle',boom=kind==='explosion'||kind==='airstrike-impact',body=kind==='airstrike-impact'?32:boom?42:heavy?73:127;
   v=n*Math.exp(-t/(boom?.045:heavy?.016:.008))*.65+Math.sin(2*Math.PI*body*t*(1-.24*t))*Math.exp(-t/(boom?.21:heavy?.075:.042))*.38+low*Math.exp(-t/(boom?.38:heavy?.16:.085))*(boom?3.5:heavy?1.8:1.1)+rumble*Math.exp(-t/(boom?.55:.15))*.8;
   // Two very quiet early reflections add body without a long, busy reverb.
   for(const delay of [heavy?.037:.019,heavy?.069:.043])if(t>delay)v+=low*.21*Math.exp(-(t-delay)/.07);
  }else if(['step','sprint','land','jump'].includes(kind)){const heavy=kind==='land',run=kind==='sprint',freq=heavy?64:run?91:120;v=Math.sin(2*Math.PI*freq*t)*Math.exp(-t/(heavy?.058:.022))*.6+low*Math.exp(-t/.045)*1.2+high*.13*Math.exp(-Math.abs(t-.03)/.012);if(kind==='jump')v=low*Math.sin(Math.PI*t/duration)*.55;}
  else if(kind==='glass'){for(const [delay,hz,amp]of [[0,3800,.28],[.025,2400,.32],[.061,4700,.22],[.12,1800,.16],[.20,3100,.10],[.31,5100,.07]])if(t>delay){const d=t-delay;v+=(Math.sin(d*hz*Math.PI*2)+n*.8)*Math.exp(-d/.035)*amp;}}
  else if(kind==='gas'){v=(n*.16+low*.45)*Math.min(1,t/.045)*Math.exp(-t/.34);}
  else if(kind==='fire-loop'){v=low*.42*(.65+.35*Math.sin(t*37))+high*.17*Math.exp(-Math.abs(t-.09)/.006)+high*.12*Math.exp(-Math.abs(t-.32)/.009);v*=Math.sin(Math.PI*t/duration);}
  else if(kind==='throw'){v=low*Math.sin(Math.PI*t/duration)*(.5+.5*t/duration);}
  else{const metallic=['pump','loaded','casing','shell'].includes(kind),delays=kind==='reload'?[0,.11,.28]:kind==='pump'?[0,.10,.19]:kind==='casing'?[0,.08,.14]:[0,.04];for(const delay of delays)if(t>delay){const d=t-delay;v+=(n*.50+Math.sin(d*(metallic?2300:750)*Math.PI*2)*.25+Math.sin(d*163*Math.PI*2)*.25)*Math.exp(-d/(kind==='casing'?.021:.013));}if(kind==='pump')v+=high*.07*Math.sin(Math.PI*t/duration);}
  if(kind!=='sng-field')v*=Math.min(1,t/.0008)*Math.min(1,(duration-t)/.018);data[i]=v;peak=Math.max(peak,Math.abs(v));
 }const scale=.88/Math.max(.01,peak);for(let i=0;i<data.length;i++)data[i]*=scale;bank[kind]=buffer;}return bank;}
