// Small, orthographic selection plates. Never instantiate the level to draw a tile.
export function card(id){
 const orbital=id==='galaxy',inside=id==='complejo09';
 const c=document.createElement('canvas');c.width=720;c.height=300;
 const g=c.getContext('2d'),glow=g.createLinearGradient(0,0,0,300);
 glow.addColorStop(0,orbital?'#070e1a':inside?'#272832':'#8a9dac');
 glow.addColorStop(1,'#11151e');g.fillStyle=glow;g.fillRect(0,0,720,300);
 function path(pts,fill,stroke){
  g.beginPath();pts.forEach(([x,y])=>g.lineTo(x,y));g.closePath();
  if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.stroke()}
 }
 const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const amber='#ffc75c',ice='#c8edff';
 function block(x,y,w,h,d=35){
  const v=w*.28;
  path([[x,y],[x+w,y+v],[x+w,y+v-h],[x,y-h]],'#49515c','#828b92');
  path([[x+w,y+v],[x+w+d,y+v-d*.38],[x+w+d,y+v-h-d*.38],[x+w,y+v-h]],'#171e28','#414a57');
  path([[x,y-h],[x+w,y+v-h],[x+w+d,y+v-h-d*.38],[x+d,y-h-d*.38]],'#818e97','#adb3b7');
  for(let k=6;k<w-6;k+=10)rect(x+k,y+k*.28-h+6,7,3,k%3?ice:amber);
  rect(x+3,y-h+4,2,h-5,'#242a34');
 }
 if(orbital){
  for(let i=1;i<520;i++)rect((i*109.17)%720,(i*i*.975)%300,i%4?.9:2,1.3,i%2?ice:'#8897b7');
  g.save();g.translate(350,142);g.rotate(-.21);g.scale(1,.35);
  const f=g.createRadialGradient(0,0,0,0,0,180);
  for(const [k,v] of [[0,'#fffdec'],[.15,'#fbe4b3'],[.36,'#b48677'],[.64,'#565e93aa'],[1,'#476d9800']])f.addColorStop(k,v);
  g.fillStyle=f;g.fillRect(-180,-180,360,360);
  for(let i=1;i<2450;i++){const r=i/14,a=i%3*2.094+r*.028+.29*Math.cos(i*7);rect(r*Math.cos(a),r*Math.sin(a),1.5,3,'#e5ebff77')}
  g.restore();const islands=[[110,104,1],[283,54,.55],[500,62,.85],[640,130,.68],[507,233,1.34],[282,251,.62],[86,211,.69]];
  path(islands,null,amber);path(islands.map(([x,y])=>[x,y+4]),null,'#eac487');
  for(const [x,y,s] of islands){
   g.save();g.translate(x,y);g.scale(s,s);path([[-72,0],[-58,17],[-34,19],[-24,29],[0,36],[15,19],[46,17],[70,-1]],'#111725','#53586c');
   path([[-72,0],[-32,-15],[45,-13],[70,0],[40,11],[-19,14]],'#424859','#7b899a');
   block(-42,-2,54,28);rect(-8,-55,2,22,ice);rect(-9,-55,4,3,amber);g.restore();
  }
 }else if(inside){
  for(const v of [0,1]){g.save();if(v){g.translate(720,0);g.scale(-1,1)}
   for(let i=0;i<6;i++){const d=.68**i,x=360-410*d;
    path([[x,150-210*d],[x+132*d,150-143*d],[x+132*d,150+145*d],[x,150+213*d]],i%2?'#2c3942':'#485059','#141922');
    rect(x,150-200*d,22*d,400*d,'#171c26');rect(x+23*d,150-140*d,6*d,260*d,amber);
    path([[x,150-211*d],[x+135*d,150-143*d],[359,150-143*d],[359,150-211*d]],'#262e36','#070b11');
    rect(x+100*d,150-189*d,180*d,8*d,ice);
    path([[x,150+211*d],[x+135*d,150+143*d],[361,150+143*d],[361,150+211*d]],'#353d43','#151822');
    rect(x+85*d,150+154*d,98*d,3*d,amber)
   }g.restore()
  }
  block(124,217,104,67);block(492,198,65,38);
 }else{
  for(let i=0;i<30;i++)rect(i*26,67+(i*73)%60,24,100,'#4f5f6b');
  rect(0,147,720,160,'#353941');
  for(let i=0;i<8;i++){block(40+i*98,161,90,55+i*9%64,45)}
  block(-70,207,220,96,100);block(483,213,189,136,98);block(306,215,80,49);block(394,228,65,55);
  path([[223,300],[313,180],[319,180],[236,300]],amber);
  for(let j=0;j<6;j++)rect(510+j*22,80+j*6,9,97,'#272e35');
  g.fillStyle='#e0d9c3';g.font='bold 44px sans-serif';g.fillText('09',535,170)
 }
 for(let y=0;y<300;y+=4)rect(0,y,720,1,'#10131d28');
 return c.toDataURL('image/jpeg',.89);
}
