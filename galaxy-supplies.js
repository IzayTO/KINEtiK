// GALAXY uses the existing damage, rearm, smoke, casing and ammo systems.
// A fixed electrical cabinet is part of each installation's collision model.
import {CollisionWorld,circleContact,surfaceY} from './physics.js';
import {assembleProps} from './reactive-props.js';
import {distance} from './navigation.js';

export function mountPanels(level,point){
 const world=new CollisionWorld(level.solids,level.gridSize),sites=[];
 for(const r of level.islands){
  let best=-Infinity,slot;
  for(const wall of r.shapes){
   if(wall.type!=='wall'||wall.y!==0||wall.w<1.4)continue;
   const a=r.a+wall.a,origin=point(r,wall.x,wall.z);
   for(const side of [1,-1])for(const end of [-1,1]){
    const u=end*(wall.w/2-.67),nx=-Math.sin(a)*side,nz=Math.cos(a)*side;
    const x=origin.x+u*Math.cos(a)+nx*.398,z=origin.z+u*Math.sin(a)+nz*.398;
    const front={x:x+nx*1.05,y:r.y,z:z+nz*1.05};
    if(!world.clear(front.x,r.y+.16,front.z,1.78,.84)||!world.support(front.x,r.y,front.z,.12,.15))continue;
    if(world.query(x,z,.47).some(c=>c.id!=='wall'&&c.bottom<r.y+1.9&&c.top>r.y+.83&&circleContact(c,x,z,.45)))continue;
    const grade=side*1.4+Math.min(2,wall.w*.21)+
     Math.min(...r.ports.map(q=>distance(q,front)))*.09+(nz*r.c-nx*r.s)*.75;
    if(grade>best){best=grade;slot=['panel',x,r.y+1.41,z,(a+(side<0?Math.PI:0))*180/Math.PI];}
   }
  }
  if(!slot)continue;
  const [p]=assembleProps(level.solids,[slot],sites.length);
  // rectPoly uses positive XZ rotation, Three's +Z front uses the opposite yaw.
  p.yaw=-p.yaw;p.island=p.collider.island=r.id;r.solids.push(p.collider);sites.push(p);
 }
 return sites;
}

const counts=[4,4,5,3,2,2,2];
const across=(a,b)=>a?.edges.some(e=>e.to===b?.id)&&b.edges.some(e=>e.to===a.id);
function candidates(m,r){
 const {world,level,nav}=m,step=nav.spacing;
 const entrances=r.shapes.filter(s=>['portal','stairs','ramp'].includes(s.type)&&s.y===0).map(s=>{
  const a=r.a+s.a;
  return {x:r.x+r.c*s.x-r.s*s.z,z:r.z+r.s*s.x+r.c*s.z,c:Math.cos(a),s:Math.sin(a),
   w:s.w*.5+.46,d:s.d*.5+(s.type==='portal'?1.38:1.58)};
 });
 function usable(p,margin){
  if(r.ports.some(v=>distance(p,v)<4.25||distance(p,v.land)<2.95))return false;
  if(level.objectiveZones.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<4.1))return false;
  if(entrances.some(e=>Math.abs((p.x-e.x)*e.c+(p.z-e.z)*e.s)<e.w&&
     Math.abs((p.z-e.z)*e.c-(p.x-e.x)*e.s)<e.d))return false;
  return world.clear(p.x,p.y+.025,p.z,1.84,margin);
 }
 // A valid walk node can still be on the very lip of a deck. Test the
 // footprint, with a small margin, against actual planes instead of the body radius.
 function supported(n){
  const pads=world.query(n.x,n.z,.65).filter(c=>c.walk&&c.bottom<n.y+.04);
  for(const dx of [-.49,.49])for(const dz of [-.39,.39]){
   const x=n.x+dx,z=n.z+dz;
   if(!pads.some(c=>Math.abs(surfaceY(c,x,z)-n.y)<.045&&circleContact(c,x,z,.0001)?.inside))return false;
  }
  return true;
 }
 const crates=m.orbit.nodes[r.id-1].filter(n=>n.edges.length>=5&&usable(n,.89)&&supported(n));
 const cells=[],flat=new Map();
 for(const n of nav.nodes)if(n.island===r.id&&n.line==null&&!n.low&&Math.abs(n.y-r.y)<.005)flat.set(n.ix+','+n.iz,n);
 for(const n of flat.values()){
  const get=(i,j)=>flat.get((n.ix+i)+','+(n.iz+j));
  const corners=[n,get(1,0),get(1,1),get(0,1)];
  if(corners.some(v=>!v))continue;
  const p={x:n.x+step*.5,z:n.z+step*.5,y:r.y,corners};
  if(!usable(p,.98))continue;
  const pad=world.support(p.x,p.y,p.z,.02,.02);
  if(!pad?.c.terrain||Math.abs(pad.y-p.y)>.01)continue;
  // A prop sits BETWEEN four walk nodes. Check the detours on all four sides.
  // Three clear detours keep every corner connected even after cutting diagonals.
  const routes=[[get(0,-1),get(1,-1)],[get(2,0),get(2,1)],[get(1,2),get(0,2)],[get(-1,1),get(-1,0)]];
  const safe=routes.filter(([u,v],i)=>across(corners[i],u)&&across(u,v)&&across(v,corners[(i+1)%4])).length;
  if(safe>=3)cells.push(p);
 }
 return {crates,cells};
}

function release(m,layout){
 for(const [n,edges] of layout.saved)n.edges=edges;
 layout.saved.clear();
 for(const [key,old] of layout.keys){
  if(old)m.world.grid.set(key,old);else m.world.grid.delete(key);
 }
 layout.keys.clear();
 for(const p of layout.movable){
  const group=m.level.islands[p.island-1].solids;
  const region=group.indexOf(p.collider);
  if(region>=0)group.splice(region,1);
  const all=m.world.colliders,index=all.indexOf(p.collider);
  if(index>=0)all.splice(index,1);
 }
 layout.movable=[];
}
function pick(pool,placed,prior,minGap){
 let pick,score=-Infinity;
 for(const q of pool){
  let gap=Infinity;
  for(const p of placed)gap=Math.min(gap,distance(q,p));
  if(gap<minGap)continue;
  // Prioritise fresh locations but leave many near-equivalent choices.
  const s=Math.random()*8+Math.min(gap,10)*.55-(prior.has(q)?16:0);
  if(s>score){score=s;pick=q;}
 }
 return pick;
}
export function distribute(m){
 const {level,orbit,world}=m;
 if(!orbit.layout){
  const fixed=level.reactiveSites.slice();
  orbit.layout={fixed,saved:new Map(),keys:new Map(),prior:new Set(),movable:[],
   zones:level.islands.map(r=>candidates(m,r)),
   ids:m.crates.map(c=>level.islandAt(c.x,c.z).id)};
 }
 const layout=orbit.layout;
 release(m,layout);
 const rows=[],chosen=[],later=new Set();
 for(const r of level.islands){
  const i=r.id-1,{cells,crates}=layout.zones[i];
  const placed=layout.fixed.filter(p=>p.island===r.id);
  for(let j=0;j<counts[i];j++){
   const cell=pick(cells,placed,layout.prior,3.7)||pick(cells,placed,layout.prior,2.95);
   if(!cell)break;
   const drum=(i+j)%2===0;
   rows.push([drum?'drum':'tank',cell.x,cell.y+(drum?.52:.68),cell.z]);
   chosen.push({cell,r});placed.push(cell);later.add(cell);
  }
  for(const c of m.crates)if(layout.ids[c.id]===r.id){
   const q=pick(crates,placed,layout.prior,3.2)||pick(crates,placed,layout.prior,1.85);
   if(!q)continue;
   c.x=q.x;c.y=q.y;c.z=q.z;c.visual?.root.position.set(c.x,c.y,c.z);
   placed.push(q);later.add(q);
  }
 }
 layout.prior=later;
 const batch=[];
 layout.movable=assembleProps(batch,rows,layout.fixed.length);
 for(let i=0;i<chosen.length;i++){
  const {cell,r}=chosen[i],p=layout.movable[i];
  p.island=p.collider.island=r.id;
  r.solids.push(p.collider);world.colliders.push(p.collider);
  for(const n of cell.corners){
   if(!layout.saved.has(n))layout.saved.set(n,n.edges);
   n.edges=n.edges.filter(e=>!cell.corners.some(v=>v.id===e.to));
  }
 }
 // Update only the affected spatial bins once per match. LOS also uses r.solids.
 for(const [k,items] of new CollisionWorld(batch,world.cell).grid){
  const prior=world.grid.get(k);layout.keys.set(k,prior);world.grid.set(k,(prior||[]).concat(items));
 }
 level.reactiveSites=layout.fixed.concat(layout.movable);
}
