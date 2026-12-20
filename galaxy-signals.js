// One small dynamic RGB attribute per island. The positions, UVs, hull, pylons
// and physical steel cable never move. Normal colours come from immutable copies.
export class RailLights{
 constructor(){this.groups=[];this.last=null;this.stamp=-1;}
 add(attribute,ranges){
  this.groups.push({attribute,ranges,base:attribute.array.slice()});
 }
 update(chaos,time){
  const phase=chaos?.phase||'live';
  const stamp=phase==='warning'||phase==='restoring'?Math.floor(time*40):-1;
  if(phase===this.last&&stamp===this.stamp&&this.owner===chaos)return;
  this.last=phase;this.stamp=stamp;this.owner=chaos;
  const elapsed=time-(chaos?.edge||0);
  // Seven red swells in five seconds with a true black hold between them.
  const pulse=Math.max(0,Math.cos((elapsed+5)*2*Math.PI*1.4))**1.35;
  const u=Math.max(0,Math.min(1,(elapsed-5)/.32)),gain=u*u*(3-2*u);
  for(const {attribute,ranges,base} of this.groups){
   const rgb=attribute.array;let dirty=false;
   for(const range of ranges){
    const {line,start,end}=range,active=phase!=='live'&&chaos.selected.has(line);
    const value=!active?1:phase==='restoring'?gain:phase==='warning'?-pulse:0;
    if(value===(range.value??1))continue;
    range.value=value;dirty=true;
    if(value===1)rgb.set(base.subarray(start,end),start);
    else if(value===0)rgb.fill(0,start,end);
    else if(value<0){
     for(let i=start;i<end;i+=3){rgb[i]=-value*3.6;rgb[i+1]=rgb[i+2]=0;}
    }else for(let i=start;i<end;i++)rgb[i]=value*base[i];
   }
   if(dirty)attribute.needsUpdate=true;
  }
 }
 reset(){this.update(null,0);}
}
