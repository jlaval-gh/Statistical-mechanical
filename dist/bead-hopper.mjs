import {generator} from './simulation.mjs';

// Gravity-driven discs with inelastic contact and tangential damping. The
// hopper is a separate, open geometry; escaped grains leave the force balance.
export function makeHopper({count=48,seed=11,gap=1.6,mix=.45,width=8}={}) {
  const rng=generator(seed),cols=Math.max(2,Math.floor(width/1.38)),rows=Math.ceil(count/cols);
  const shoulder=rows*1.40+.75, outlet=shoulder+3.2;
  const beads=Array.from({length:count},(_,i)=>({
    id:i,x:width/2+(i%cols-(cols-1)/2)*1.38+(rng()-.5)*.09,
    y:shoulder-.8-Math.floor(i/cols)*1.38+(rng()-.5)*.08,
    r:rng()<mix?.665:.5,vx:0,vy:0
  }));
  return {width,shoulder,outlet,height:outlet+1.65,gap,beads,count,passed:0,time:0,rest:0,contacts:[],arch:[]};
}

const dt=1/90;
const restTime=1.2;

// Identify the lowest connected path of loaded grains touching both sloping
// walls. Restrict the search to the throat so a remote network in the bulk
// cannot be displayed as an arch across the outlet.
function archAtOutlet(h) {
  const candidates=h.beads.filter(b=>b.y>=h.shoulder-b.r && b.y<=h.outlet+b.r).sort((a,b)=>b.y-a.y);
  const neighbors=new Map(candidates.map(b=>[b.id,[]]));
  for(const {a,b,impulse} of h.contacts){
    if(impulse<=1e-8||!neighbors.has(a.id)||!neighbors.has(b.id))continue;
    if(Math.hypot(b.x-a.x,b.y-a.y)>a.r+b.r+.015)continue;
    neighbors.get(a.id).push(b.id);neighbors.get(b.id).push(a.id);
  }
  const slopeX=(h.width-h.gap)/2,slopeY=h.outlet-h.shoulder;
  function touchesWall(b, right) {
    const x=right?h.width-b.x:b.x,y=b.y-h.shoulder;
    const t=Math.max(0,Math.min(1,(x*slopeX+y*slopeY)/(slopeX**2+slopeY**2)));
    return Math.hypot(x-t*slopeX,y-t*slopeY)<=b.r+.015;
  }
  const allowed=new Set(),left=[],right=new Set();
  for(const bead of candidates){
    allowed.add(bead.id);
    if(touchesWall(bead,false))left.push(bead.id);
    if(touchesWall(bead,true))right.add(bead.id);
    if(!left.length||!right.size)continue;
    const prev=new Map(left.map(id=>[id,null])),queue=[...left];
    for(let i=0;i<queue.length;i++){
      const id=queue[i];
      if(right.has(id)){
        const arch=[];
        for(let j=id;j!==null;j=prev.get(j))arch.unshift(j);
        return arch;
      }
      for(const next of neighbors.get(id))if(allowed.has(next)&&!prev.has(next)){
        prev.set(next,id);queue.push(next);
      }
    }
  }
  return [];
}

export function setHopperGap(h,gap) {
  if(!Number.isFinite(gap)||gap<=0||gap>h.width)throw new RangeError('Opening must fit inside the hopper.');
  const release=h.rest>=restTime&&gap>h.gap;
  h.gap=gap;h.rest=0;h.arch=[];
  return release;
}
export function stepHopper(h) {
  if(!h.beads.length)return;
  const {width,shoulder,outlet,gap,beads}=h;
  const half=width/2;
  const wallSegments=[[0,-1,0,shoulder],[width,-1,width,shoulder],[0,shoulder,half-gap/2,outlet],[width,shoulder,half+gap/2,outlet]];
  const pairs=new Map();
  function touch(a,b,dx,dy,d,overlap){
    if(overlap<=0||d<1e-8)return;
    const nx=dx/d,ny=dy/d,ratio=b?b.r*b.r/(a.r*a.r+b.r*b.r):1;
    a.x+=nx*overlap*ratio; a.y+=ny*overlap*ratio;
    if(b){b.x-=nx*overlap*(1-ratio);b.y-=ny*overlap*(1-ratio);}
    // Damp tangential slip at contacts, bounded by normal correction.
    const slip=((a.x-a.ox)-(b?b.x-b.ox:0))*(-ny)+((a.y-a.oy)-(b?b.y-b.oy:0))*nx;
    const friction=Math.sign(slip)*Math.min(Math.abs(slip),.48*overlap);
    a.x+=ny*friction*ratio;a.y-=nx*friction*ratio;
    if(b){
      b.x-=ny*friction*(1-ratio);b.y+=nx*friction*(1-ratio);
      const key=a.id*h.count+b.id;
      if(!pairs.has(key))pairs.set(key,{a,b,impulse:0});
      pairs.get(key).impulse+=overlap/(1/a.r**2+1/b.r**2);
    }
  }
  for(const b of beads){
    b.ox=b.x;b.oy=b.y;b.vx*=.996;b.vy=.996*b.vy+16*dt;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
  }
  // One spatial grid per step; skin covers displacements within the solve.
  const bins=new Map(),near=[];
  for(const a of beads){
    const bx=Math.floor(a.x/1.8),by=Math.floor(a.y/1.8);
    for(let ix=bx-1;ix<=bx+1;ix++)for(let iy=by-1;iy<=by+1;iy++){
      for(const b of bins.get(ix+','+iy)??[])near.push([a,b]);
    }
    const key=bx+','+by; if(!bins.has(key))bins.set(key,[]);bins.get(key).push(a);
  }
  for(let pass=0;pass<7;pass++){
    for(const [a,b] of near){
      const dx=a.x-b.x,dy=a.y-b.y,r=a.r+b.r,d2=dx*dx+dy*dy;
      if(d2<r*r){const d=Math.sqrt(d2);touch(a,b,dx,dy,d,r-d);}
    }
    for(const b of beads)for(const [x1,y1,x2,y2] of wallSegments){
      const sx=x2-x1,sy=y2-y1;
      const u=Math.max(0,Math.min(1,((b.x-x1)*sx+(b.y-y1)*sy)/(sx*sx+sy*sy)));
      const dx=b.x-x1-u*sx,dy=b.y-y1-u*sy,d=Math.hypot(dx,dy);
      touch(b,null,dx,dy,d,b.r-d);
    }
  }
  let fastest=0;
  for(const b of beads){
    b.vx=(b.x-b.ox)/dt;b.vy=(b.y-b.oy)/dt;
    fastest=Math.max(fastest,Math.hypot(b.vx,b.vy));
  }
  h.beads=beads.filter(b=>b.y<h.height+b.r);
  h.passed=h.count-h.beads.length;h.contacts=[...pairs.values()];
  const previousRest=h.rest;
  h.time+=dt;h.rest=fastest<.065?h.rest+dt:0;
  if(h.rest>=restTime&&previousRest<restTime)h.arch=archAtOutlet(h);
  else if(h.rest===0)h.arch=[];
}

export function mountHopper(root,settings) {
  root.innerHTML=`<div class="bb-apparatus"><section class="panel bb-instrument"><div class="bb-heading"><h2>Funnel arch</h2><span data-hp="status"></span></div>
    <canvas class="bb-hopper-canvas" role="img" aria-label="Grains falling toward an adjustable funnel opening"></canvas>
    <p class="bb-caption">Watch for a chain of touching beads bridging the outlet. Widen a clogged opening to release the same packing.</p></section>
    <section class="panel bb-controls"><h2>Funnel controls</h2><label>Opening <output data-hp="gap-out"></output><input data-hp="gap" type="range" min="1.25" max="7" value="1.6" step=".05"></label>
    <label class="bb-check"><input data-hp="chains" type="checkbox" checked>Show loaded contacts</label><label class="bb-check"><input data-hp="zoom" type="checkbox">Magnify outlet</label>
    <div class="bb-actions"><button type="button" class="primary" data-hp="play">Release beads</button><button type="button" class="secondary" data-hp="reset">Refill</button></div>
    <p class="bb-reading">Beads collected below the outlet <strong data-hp="passed"></strong></p>
    <p>The opening is measured in small-bead diameters. Gold links mark above-average contact corrections. A blue outline identifies a resting contact path between the funnel walls.</p></section></div>`;
  const el=k=>root.querySelector('[data-hp="'+k+'"]'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  let h,playing=false,raf=0,last=0,carry=0;
  function render(){
    el('passed').textContent=h.passed+' / '+h.count;
    el('play').textContent=playing?'Pause':h.passed===h.count?'Pour again':h.time?'Resume':'Release beads';
    el('status').textContent=h.passed===h.count?'Empty':h.rest>=restTime?(h.arch.length>1?h.arch.length+'-bead arch':h.arch.length===1?'Single bead lodged':'At rest'):playing?'Flowing':h.time?'Paused':'Ready';
    const w=canvas.clientWidth,k=canvas.clientHeight;if(!w||!k)return;
    const dpr=Math.min(2,devicePixelRatio||1),cw=Math.round(w*dpr),ch=Math.round(k*dpr);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#122e38';ctx.fillRect(0,0,w,k);
    const upper=el('zoom').checked?Math.max(0,h.shoulder-1):0;
    const scale=Math.min((w-24)/(h.width+1),(k-20)/(h.height-upper));
    const xx=(w-scale*h.width)/2,yy=7-upper*scale;
    ctx.translate(xx,yy);ctx.scale(scale,scale);
    ctx.strokeStyle='#91a7aa';ctx.lineWidth=.18;ctx.lineJoin='round';
    for(const side of [-1,1]){const x=side===-1?0:h.width;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h.shoulder);ctx.lineTo(h.width/2+side*h.gap/2,h.outlet);ctx.stroke();}
    for(const b of h.beads){ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fillStyle=b.r>.5?'#81a5a7':'#acc6bc';ctx.fill();ctx.strokeStyle='#233d43';ctx.lineWidth=.045;ctx.stroke();}
    if(el('chains').checked&&h.contacts.length){
      const avg=h.contacts.reduce((s,c)=>s+c.impulse,0)/h.contacts.length;
      ctx.lineCap='round';
      for(const {a,b,impulse} of h.contacts)if(impulse>avg){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#ffcc77';ctx.lineWidth=Math.min(.17,.052*impulse/avg);ctx.stroke();}
    }
    if(h.arch.length){
      ctx.strokeStyle='#85e9ff';ctx.lineWidth=.105;
      for(const b of h.beads)if(h.arch.includes(b.id)){ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.stroke();}
    }
    canvas.setAttribute('aria-label',el('status').textContent+' hopper, '+h.passed+' of '+h.count+' discs have passed.');
  }
  function stop(){playing=false;cancelAnimationFrame(raf);last=0;carry=0;}
  function update(now){
    if(!playing)return;
    if(last&&!document.hidden){carry+=Math.min(.06,(now-last)/1000);while(carry>=dt&&h.beads.length){stepHopper(h);carry-=dt;}}
    last=now;
    if(!h.beads.length||h.rest>=restTime)stop();
    render();if(playing)raf=requestAnimationFrame(update);
  }
  function reset(){
    stop();const config=settings();el('gap').max=Math.min(7,config.width-.5);h=makeHopper({...config,gap:+el('gap').value});
    el('gap-out').value=(+el('gap').value).toFixed(2)+' diameters';render();
  }
  el('gap').oninput=()=>{
    const gap=+el('gap').value;
    if(gap===h.gap)return;
    const release=setHopperGap(h,gap);
    if(release&&!playing){playing=true;last=0;raf=requestAnimationFrame(update);}
    el('gap-out').value=gap.toFixed(2)+' diameters';render();
  };
  el('chains').onchange=el('zoom').onchange=render;
  el('play').onclick=()=>{
    if(playing)stop();
    else{if(!h.beads.length)reset();h.rest=0;playing=true;raf=requestAnimationFrame(update);}
    render();
  };
  el('reset').onclick=reset;
  const ro=new ResizeObserver(()=>{if(h)render();});ro.observe(canvas);reset();
  return {reset,refresh:render,pause(){stop();render();},destroy(){stop();ro.disconnect();}};
}
