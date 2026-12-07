// Two-dimensional, frictionless soft discs between a force-controlled piston
// and three rigid walls. Length is measured in small-disc diameters.
import {generator} from './simulation.mjs';

const STIFFNESS = 240;
const MOVE_THRESHOLD = 0.2;
const COLLAPSE_FRACTION = 0.35;
export const pullCriteria = {displacement: MOVE_THRESHOLD, fraction: COLLAPSE_FRACTION};
const defaults = {count:48, width:8, pressure:1, mix:.45, seed:11};

function checkConfig(options) {
  const config = {...defaults,...options};
  for (const [key, low, high] of [['count',12,112],['width',5,12],['pressure',0,2.5],['mix',0,1],['seed',0,4294967295]]) {
    const value = config[key];
    if (!Number.isFinite(value) || value < low || value > high) throw new RangeError('Invalid packing parameter: '+key);
  }
  if (!Number.isInteger(config.count) || !Number.isInteger(config.seed)) throw new RangeError('Count and seed must be integers.');
  return config;
}

// Minimize elastic contact energy plus the potential of the prescribed
// downward piston load. FIRE (Bitzek et al., PRL 97, 170201) dissipates
// kinetic energy between quasi-static states; its iterations are not seconds.
function system(source) {
  const {width,height,config,probe}=source;
  const n=source.beads.length, top=2*n, size=top+1;
  const p=new Float64Array(size), f=new Float64Array(size), v=new Float64Array(size), invMass=new Float64Array(size);
  const radii=source.beads.map(b=>b.r);
  for(let i=0;i<n;i++){
    const b=source.beads[i];
    p[2*i]=b.x;p[2*i+1]=b.y;
    invMass[2*i]=invMass[2*i+1]=.25/(b.r*b.r);
  }
  p[top]=source.piston;invMass[top]=1/width;
  const pistonLoad=width*config.pressure;
  const cutoff=1.35;
  const nx=Math.ceil(width/cutoff)+2,ny=Math.ceil(height/cutoff)+4;
  const heads=new Int16Array(nx*ny),next=new Int16Array(n);
  function forces(record=false) {
    f.fill(0);f[top]=pistonLoad;
    heads.fill(-1);
    const contacts=record?[]:null;
    for(let i=0;i<n;i++){
      const ix=2*i,x=p[ix],y=p[ix+1],r=radii[i],id=source.beads[i].id;
      const col=Math.max(1,Math.min(nx-2,1+Math.floor(x/cutoff)));
      const row=Math.max(1,Math.min(ny-2,1+Math.floor(y/cutoff)));
      const bucket=col+row*nx;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        for(let j=heads[bucket+dy*nx+dx];j>=0;j=next[j]){
          const jx=2*j,rx=x-p[jx],ry=y-p[jx+1],rs=r+radii[j];
          const squared=rx*rx+ry*ry;
          if(squared>=rs*rs)continue;
          const dist=Math.sqrt(squared)||1e-10;
          const force=STIFFNESS*(rs-dist),k=force/dist;
          f[ix]+=rx*k;f[ix+1]+=ry*k;f[jx]-=rx*k;f[jx+1]-=ry*k;
          if(record&&force>1e-6)contacts.push({a:id,b:source.beads[j].id,force});
        }
      }
      next[i]=heads[bucket];heads[bucket]=i;
      const left=STIFFNESS*(r-x),right=STIFFNESS*(x+r-width);
      const floor=STIFFNESS*(y+r-height),piston=STIFFNESS*(p[top]+r-y);
      if(left>0){f[ix]+=left;if(record)contacts.push({a:id,b:'left',force:left});}
      if(right>0){f[ix]-=right;if(record)contacts.push({a:id,b:'right',force:right});}
      if(floor>0){f[ix+1]-=floor;if(record)contacts.push({a:id,b:'floor',force:floor});}
      if(piston>0){f[ix+1]+=piston;f[top]-=piston;if(record)contacts.push({a:id,b:'piston',force:piston});}
      if(probe){
        const dx=x-probe.x,dy=y-probe.y,dist=Math.hypot(dx,dy),force=STIFFNESS*(r+probe.r-dist);
        if(force>0){f[ix]+=force*dx/dist;f[ix+1]+=force*dy/dist;if(record)contacts.push({a:id,b:'probe',force});}
      }
    }
    return contacts;
  }
  function snapshot(residual){
    const contacts=forces(true),beads=source.beads.map((b,i)=>({id:b.id,r:b.r,x:p[i*2],y:p[i*2+1],load:0,backbone:false}));
    const backboneThreshold=markBackbone(beads,contacts);
    return {width,height,piston:p[top],config:{...config},probe:probe?{...probe}:null,beads,contacts,residual,backboneThreshold};
  }
  return {p,v,f,invMass,forces,snapshot};
}

// Find load paths that descend from piston to floor. A path's capacity is
// its weakest contact. Keep paths sustaining at least 70% of the strongest
// such bottleneck. Edge membership uses both directions, pruning dead ends.
function markBackbone(beads,contacts) {
  const byId=new Map(beads.map(b=>[b.id,b]));
  const order=[...beads].sort((a,b)=>a.y-b.y);
  const up=new Map(),down=new Map(),out=new Map(beads.map(b=>[b.id,[]]));
  for(const c of contacts) {
    const a=byId.get(c.a);a.load+=c.force;c.backbone=false;
    if(typeof c.b==='number'){
      const b=byId.get(c.b);b.load+=c.force;
      const upper=a.y<=b.y?a:b,lower=upper===a?b:a;
      out.get(upper.id).push({lower:lower.id,contact:c});
    }else if(c.b==='piston')up.set(a.id,c.force);
    else if(c.b==='floor')down.set(a.id,c.force);
  }
  for(const b of order)for(const {lower,contact} of out.get(b.id)){
    const score=Math.min(up.get(b.id)||0,contact.force);
    if(score>(up.get(lower)||0))up.set(lower,score);
  }
  let best=0;
  for(const [id,floorForce] of down)best=Math.max(best,Math.min(up.get(id)||0,floorForce));
  if(best<1e-5)return 0;
  const cutoff=.7*best;
  for(let i=order.length-1;i>=0;i--){
    const id=order[i].id;
    for(const {lower,contact} of out.get(id)){
      const score=Math.min(contact.force,down.get(lower)||0);
      if(score>(down.get(id)||0))down.set(id,score);
      if(Math.min(up.get(id)||0,score)>=cutoff)contact.backbone=true;
    }
  }
  for(const b of beads)b.backbone=Math.min(up.get(b.id)||0,down.get(b.id)||0)>=cutoff;
  for(const c of contacts)if(c.b==='floor'||c.b==='piston')c.backbone=byId.get(c.a).backbone&&c.force>=cutoff;
  return cutoff;
}

function relax(source,frames=0) {
  if(!Number.isInteger(frames)||frames<0||frames>120)throw new RangeError('Invalid frame count.');
  const {p,v,f,invMass,forces,snapshot}=system(source);
  const maxIterations=30000, frameList=[];
  // Log spacing captures the initial release as well as the slow restabilization.
  const sampleTimes=new Set(Array.from({length:Math.max(0,frames-1)},(_,i)=>Math.round(Math.expm1(i/Math.max(1,frames-2)*Math.log(3201)))));
  let dt=.014,alpha=.1,positive=0,residual=0;
  const tolerance=2e-5*Math.max(.4,source.config.pressure);
  for(let step=0;step<maxIterations;step++){
    // Reset accumulated momentum in long, nearly floppy contact networks.
    if(step && step%2400===0){v.fill(0);dt=.014;alpha=.1;positive=0;}
    forces();
    let vf=0,vv=0,ff=0;residual=0;
    for(let k=0;k<p.length;k++){
      const a=f[k]*invMass[k];
      residual=Math.max(residual,Math.abs(a));
      v[k]+=dt*a;vf+=v[k]*f[k];vv+=v[k]*v[k]/invMass[k];ff+=f[k]*a;
    }
    if(sampleTimes.has(step))frameList.push(snapshot(residual));
    if(residual<tolerance)break;
    if(vf>0){
      const scale=Math.sqrt(vv/ff);
      for(let k=0;k<p.length;k++)v[k]=(1-alpha)*v[k]+alpha*scale*f[k]*invMass[k];
      if(++positive>5){dt=Math.min(.029,dt*1.08);alpha*=.99;}
    }else{
      v.fill(0);dt=Math.max(.0003,dt*.5);alpha=.1;positive=0;
    }
    for(let k=0;k<p.length;k++)p[k]+=dt*v[k];
  }
  const packing=snapshot(residual);
  if(frames)frameList.push(packing);
  return {packing,frames:frameList};
}

export function createPacking(options={}) {
  const config=checkConfig(options),{count,width,mix,seed}=config;
  const rng=generator(seed),large=Math.round(count*mix);
  const radii=Array.from({length:count},(_,i)=>i<large?.665:.5);
  for(let i=count-1;i>0;i--){const j=Math.floor(rng()*(i+1));[radii[i],radii[j]]=[radii[j],radii[i]];}
  const area=radii.reduce((a,r)=>a+Math.PI*r*r,0);
  const height=Math.max(3,area/(width*.68)+1.2),beads=[];
  for(let i=0;i<count;i++){
    const r=radii[i];
    let x,y;
    for(let trial=0;trial<100;trial++){
      x=r+(width-2*r)*rng();y=r+(height-2*r)*rng();
      if(beads.every(b=>(b.x-x)**2+(b.y-y)**2>(b.r+r)**2*.58))break;
    }
    beads.push({id:i,x,y,r});
  }
  return relax({config,width,height,piston:0,beads,probe:null}).packing;
}

export function changePressure(packing,pressure,{frames=16}={}) {
  const config=checkConfig({...packing.config,pressure});
  return relax({...packing,config},frames);
}

export function pokePacking(packing,depth,{frames=16,position=.5}={}) {
  if(!Number.isFinite(depth)||depth<0||depth>1||!Number.isFinite(position)||position<0||position>1)throw new RangeError('Invalid probe position.');
  const r=.72;
  const probe=depth===0?null:{x:depth-r,y:packing.piston+(packing.height-packing.piston)*position,r};
  return relax({...packing,probe},frames);
}

export function pullBead(packing,id,{frames=16}={}) {
  const removed=packing.beads.find(b=>b.id===id);
  if(!removed||packing.beads.length<2)throw new RangeError('Choose an existing bead in a packing of two or more.');
  const source={...packing,beads:packing.beads.filter(b=>b!==removed)};
  const next=relax(source,frames);
  const distances=next.packing.beads.map((b,i)=>Math.hypot(b.x-source.beads[i].x,b.y-source.beads[i].y));
  const total=distances.length,moved=distances.filter(d=>d>=MOVE_THRESHOLD).length;
  const fraction=moved/total;
  const result={beadId:id,onBackbone:removed.backbone,load:removed.load,moved,total,fraction,
    collapse:fraction>=COLLAPSE_FRACTION,maxDisplacement:Math.max(...distances),
    meanDisplacement:distances.reduce((s,d)=>s+d,0)/total,pistonTravel:next.packing.piston-packing.piston};
  return {...next,result};
}
