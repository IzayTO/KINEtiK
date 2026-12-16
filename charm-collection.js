import {ledRGB,ledAlpha} from './led-opacity.js';

// One preview bitmap, no separators. A legacy design upscaled by the editor
// is exactly reversible at the centres of its original 24 x 10 cells.
export function thumbnail(pixels,cols,rows){
 const legacy=new Uint32Array(240);
 const nearest=(i,from,to)=>Math.floor((i+.5)*to/from);
 for(let y=0;y<10;y++)for(let x=0;x<24;x++)
  legacy[y*24+x]=pixels[nearest(y,10,rows)*cols+nearest(x,24,cols)];
 if(pixels.every((p,i)=>p===legacy[nearest(Math.floor(i/cols),rows,10)*24+nearest(i%cols,cols,24)])){
  pixels=legacy;cols=24;rows=10;
 }
 const rgba=new Uint8ClampedArray(pixels.length*4);
 for(let i=0;i<pixels.length;i++){
  const v=pixels[i],rgb=ledRGB(v,0x12191e);
  rgba[i*4]=rgb>>>16;rgba[i*4+1]=(rgb>>>8)&255;rgba[i*4+2]=rgb&255;rgba[i*4+3]=ledAlpha(v);
 }
 return {rgba,cols,rows};
}

// Tiles in the library are immutable. A compact key represents the exact LED
// codes (including partial opacity and active black), not just the visible RGB.
const codes=new WeakMap();
export function tileCode(pixels){
 let code=codes.get(pixels);
 if(!code){
  let raw='';
  for(const v of pixels)raw+=String.fromCharCode(v&255,(v>>>8)&255,(v>>>16)&255,v>>>24);
  code=btoa(raw);codes.set(pixels,code);
 }
 return code;
}
export function unpack(code,count){
 if(typeof code!=='string'||code.length!==4*Math.ceil(count*4/3))throw Error('Diseño guardado inválido.');
 const raw=atob(code);
 if(raw.length!==count*4)throw Error('Tamaño de llavero inválido.');
 const pixels=new Uint32Array(count);
 for(let i=0,j=0;i<count;i++,j+=4)
  pixels[i]=raw.charCodeAt(j)|(raw.charCodeAt(j+1)<<8)|(raw.charCodeAt(j+2)<<16)|(raw.charCodeAt(j+3)<<24);
 return pixels;
}

function mix(items,rng){
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1));[items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
// Replacement deals a single shuffled circular deck to consecutive bot
// hands. Every full pass contains every name exactly once. Shuffling the
// weapon order independently prevents matching loadouts on adjacent bots.
export function deal(presets,hands,rng=Math.random){
 if(!presets.size)throw Error('Guarda un diseño antes de aleatorizar.');
 const deck=mix(Array.from(presets,([name,pixels])=>({name,pixels,code:tileCode(pixels),uses:0})),rng);
 const result=new Map(),groups=new Map();
 for(const item of deck){
  if(!groups.has(item.code))groups.set(item.code,[]);
  groups.get(item.code).push(item);
 }
 // The same artwork may be saved under more than one name. Count the
 // names separately for fairness, but avoid visually repeating the image.
 const aliases=groups.size!==deck.length;
 const load=(hand,d)=>hand.counts.get(d.code)||0;
 let fixed=false;
 for(const hand of hands){
  hand.counts=new Map();
  for(const {pixels,name} of hand.locked){
   const code=tileCode(pixels),group=groups.get(code);
   if(!group)continue;
   fixed=true;
   hand.counts.set(code,(hand.counts.get(code)||0)+1);
   const item=group.find(d=>d.name===name)||group.reduce((a,b)=>a.uses<=b.uses?a:b);
   item.uses++;
  }
 }
 for(const hand of mix(hands,rng)){
  for(const key of mix(hand.slots,rng)){
   let choice;
   if(!fixed&&!aliases)choice=deck[result.size%deck.length];
   else{
    for(const d of deck){
     if(!choice){choice=d;continue;}
     const local=load(hand,d)-load(hand,choice),total=d.uses-choice.uses;
     // With locked slots, avoid a duplicate on this bot first. For a new
     // deal, finish the current round of names before starting another.
     const rank=fixed?(local||total):(total||local);
     if(rank<0||(rank===0&&groups.get(d.code).length>groups.get(choice.code).length))choice=d;
    }
   }
   choice.uses++;hand.counts.set(choice.code,load(hand,choice)+1);
   result.set(key,choice);
  }
 }
 // The last few free slots can force a particular choice. Rebalance only
 // the newly dealt slots, keeping the per-bot variety at least as good.
 if(fixed){
  let changed;
  do{
   changed=false;
   for(const hand of hands)for(const key of hand.slots){
    const from=result.get(key);let to=from;
    for(const d of deck){
     if(d.uses>=to.uses||from.uses-d.uses<2)continue;
     if(from.code===d.code||load(hand,d)<load(hand,from))to=d;
    }
    if(to===from)continue;
    from.uses--;to.uses++;
    hand.counts.set(from.code,load(hand,from)-1);
    hand.counts.set(to.code,load(hand,to)+1);
    result.set(key,to);changed=true;
   }
   // Every transfer strictly decreases the sum of squared usage counts.
  }while(changed);
 }
 for(const [key,{name,pixels}]of result)result.set(key,{name,pixels});
 return result;
}
