import {pullCriteria} from './bead-packing.mjs';

// The optical display is a qualitative two-dimensional stress sketch.
// Its gain is fixed across packings so changing the imposed pressure is visible.
const TAU = 2 * Math.PI;
const textureSize = 46;
const opticalPixels = [];
for (let y = 0; y < textureSize; y++) {
  for (let x = 0; x < textureSize; x++) {
    const u = 2 * (x + .5) / textureSize - 1;
    const v = 2 * (y + .5) / textureSize - 1;
    if (u*u + v*v < 1) opticalPixels.push({u,v,offset:4*(y*textureSize+x)});
  }
}

function line(c, x1, y1, x2, y2, color, width = 1) {
  c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}

function circle(c, x, y, r, fill, stroke, width=1) {
  c.beginPath(); c.arc(x,y,r,0,TAU);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}

function rounded(c,x,y,w,h,r,fill,stroke) {
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
  if (stroke) {c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
}

function screw(c,x,y) {
  circle(c,x,y,3.25,'#52686a','#b1c0bb',.7);
  line(c,x-1.5,y+1.4,x+1.5,y-1.4,'#293b3c',1.2);
}

function contactNormal(a,b,byId,snapshot) {
  const target=byId.get(b);
  if(target || (b==='probe' && snapshot.probe)) {
    const p=target || snapshot.probe,dx=p.x-a.x,dy=p.y-a.y;
    const length=Math.hypot(dx,dy);
    return length ? [dx/length,dy/length] : null;
  }
  return {left:[-1,0],right:[1,0],floor:[0,1],piston:[0,-1]}[b] || null;
}

function contactDirections(snap,byId) {
  const forces=new Map(snap.beads.map(b=>[b.id,[]]));
  for(const ct of snap.contacts) {
    const a=byId.get(ct.a);
    if(!a || !(ct.force>0))continue;
    const n=contactNormal(a,ct.b,byId,snap);
    if(!n)continue;
    forces.get(ct.a).push({x:n[0],y:n[1],f:ct.force});
    if(byId.has(ct.b))forces.get(ct.b).push({x:-n[0],y:-n[1],f:ct.force});
  }
  return forces;
}

function fringeTexture(c,grain,contacts) {
  const image=c.createImageData(textureSize,textureSize),pixels=image.data;
  const gain=.80/grain.r;
  for (const {u,v,offset} of opticalPixels) {
    let normalDiff=0,shear=0;
    for (const {x,y,f} of contacts) {
      const dx=x-u,dy=y-v,squared=dx*dx+dy*dy;
      // A broadened compressive point load produces a radial stress field.
      // Superpose its deviatoric components before forming the retardation.
      const stress=f*Math.max(0,dx*x+dy*y)/((squared+.055)*(squared+.015));
      normalDiff+=stress*(dx*dx-dy*dy);
      shear+=stress*2*dx*dy;
    }
    const retardation=gain*Math.hypot(normalDiff,shear);
    // Three wavelengths give schematic white-light isochromatic fringes.
    const red=Math.sin(.86*retardation),green=Math.sin(retardation),blue=Math.sin(1.15*retardation);
    pixels[offset]=19+219*red*red;
    pixels[offset+1]=36+200*green*green;
    pixels[offset+2]=44+175*blue*blue;
    pixels[offset+3]=255;
  }
  c.putImageData(image,0,0);
}

function glassDisc(c,x,y,r) {
  circle(c,x+1,y+1.6,r+.5,'#31484647');
  const body=c.createRadialGradient(x-r*.28,y-r*.36,r*.06,x,y,r);
  body.addColorStop(0,'#e4ece6');body.addColorStop(.65,'#c9d7d1');
  body.addColorStop(.86,'#adbfba');body.addColorStop(.94,'#d2ded7');body.addColorStop(1,'#829793');
  circle(c,x,y,r,body,'#738a85',Math.max(.65,r*.045));
  c.beginPath(); c.arc(x,y,r*.83,3.48,4.97);
  c.strokeStyle='#fbfff3b3';c.lineWidth=Math.max(.65,r*.087);c.stroke();
}

function layout(snap,w,h,top) {
  const padX=w<420?21:34,padY=28;
  const scale=Math.min((w-2*padX)/snap.width,(h-2*padY)/(snap.height-top));
  const left=(w-snap.width*scale)/2;
  const floor=(h+(snap.height-top)*scale)/2;
  return {scale,left,right:left+snap.width*scale,floor,
    x:x=>left+x*scale, y:y=>floor-(snap.height-y)*scale};
}

function instrument(c,w,h,box,snap,glasses) {
  const {left,right,floor,scale}=box;
  const top=box.y(snap.piston),chamberWidth=right-left;
  const rail=Math.min(9,Math.max(5,w*.014));
  const grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,glasses?'#14262c':'#d1dad3');grad.addColorStop(1,glasses?'#20343a':'#e0e6dd');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  const face=c.createLinearGradient(left,0,right,h);
  face.addColorStop(0,glasses?'#08171e':'#ebeee4');face.addColorStop(1,glasses?'#12262d':'#d5e0d8');
  c.fillStyle=face;c.fillRect(left,Math.min(5,top),chamberWidth,floor-Math.min(5,top));
  // Engraved ticks are spaced at the small bead diameter in material units.
  const ruler=right+rail+4;
  for(let i=0;i<=Math.ceil(snap.height)*2;i++) {
    const y=floor-scale*i/2;
    if(y<8)break;
    line(c,ruler,y,ruler+(i%2?3:6),y,glasses?'#638083':'#90a39b',.8);
  }
  const metal=c.createLinearGradient(0,top-8,0,top+1);
  metal.addColorStop(0,'#5b7170');metal.addColorStop(.25,'#a0b0a8');metal.addColorStop(1,'#476264');
  const shaftWidth=Math.min(23,chamberWidth*.16),cx=(left+right)/2;
  rounded(c,cx-shaftWidth/2,-8,shaftWidth,Math.max(7,top+5),2,'#9aaba5','#6e8480');
  line(c,cx-shaftWidth*.3,0,cx-shaftWidth*.3,top-8,'#dae3d8',1.2);
  rounded(c,left,top-9,chamberWidth,9,2,metal,'#4b6364');
  line(c,left+2,top,right-2,top,glasses?'#c3d2bd':'#3b5655',1.4);
  for(const x of [left-rail,right]) {
    rounded(c,x,5,rail,Math.max(8,floor-2),2,'#708683','#4e6869');
    line(c,x+1.4,6,x+1.4,floor,'#c3cfc4',1);
  }
  rounded(c,left-rail-4,floor,chamberWidth+rail*2+8,10,3,'#65807e','#435e60');
  line(c,left-rail,floor+1,right+rail,floor+1,'#c7d0c4',1);
  // The arrow belongs to the moving plate; its length responds to load.
  if(top>20 && snap.config.pressure>0) {
    const tip=top-13,tail=Math.max(3,tip-7-6*snap.config.pressure);
    const fg=glasses?'#ecdfb7':'#254d4a';
    line(c,cx,tail,cx,tip,fg,1.8);
    line(c,cx-3.2,tip-4,cx,tip,fg,1.6);line(c,cx+3.2,tip-4,cx,tip,fg,1.6);
  }
  // Use the dead space beside a tall packing for instrument annotations.
  if(left>112 && right+112<w && top>20) {
    c.save();c.font='12px "Instrument Sans", sans-serif';c.textBaseline='middle';
    const lettering=glasses?'#b5cdc7':'#465e57',guide=glasses?'#728c87':'#92a19a';
    c.textAlign='right';c.fillStyle=lettering;c.fillText(snap.config.pressure===0?'Released plate':'Pressure plate',left-24,top-14);
    line(c,left-20,top-14,left-7,top-14,guide);line(c,left-7,top-14,left+1,top-6,guide);
    const at=Math.min(floor-8,h*.83),rx=right+rail+17;
    line(c,rx,at,rx+scale,at,guide,1.5);
    line(c,rx,at-3,rx,at+3,guide,1.5);line(c,rx+scale,at-3,rx+scale,at+3,guide,1.5);
    c.textAlign='left';c.fillText('1 small diameter',rx,at+14);c.restore();
  }
  if(chamberWidth>90) {
    screw(c,left+7,top-4.9);screw(c,right-7,top-4.9);
    screw(c,left-rail/2,floor+5);screw(c,right+rail/2,floor+5);
  }
}

function backbonePaths(c,snap,byId,box) {
  c.save();c.lineCap='round';
  for(const ct of snap.contacts) {
    if(!ct.backbone)continue;
    const a=byId.get(ct.a),b=byId.get(ct.b);
    if(!a)continue;
    const n=contactNormal(a,ct.b,byId,snap);
    if(!n)continue;
    const ex=b?.x??a.x+n[0]*a.r,ey=b?.y??a.y+n[1]*a.r;
    const x=box.x(a.x),y=box.y(a.y),tx=box.x(ex),ty=box.y(ey);
    const width=Math.min(4.4,1.2+Math.log1p(ct.force)*1.3);
    line(c,x,y,tx,ty,'#102322cc',width+2.4);
    line(c,x,y,tx,ty,'#ffcf65',width);
  }
  c.restore();
}

function motionTraces(c,from,to,box,glasses) {
  const halo=glasses?'#101a1b':'#fffaf3';
  const ink=glasses?'#b1eef5':'#174b62';
  const removal=glasses?'#ff9cc6':'#94355f';
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const old of from.beads) {
    const now=to.get(old.id);
    const x0=box.x(old.x),y0=box.y(old.y);
    if(!now) {
      const r=old.r*box.scale;
      c.setLineDash([4,3]);
      circle(c,x0,y0,r,null,halo,4);circle(c,x0,y0,r,null,removal,2);
      c.setLineDash([]);
      const e=Math.min(7,.55*r);
      for(const [color,w] of [[halo,4],[removal,2]]) {
        line(c,x0-e,y0-e,x0+e,y0+e,color,w);line(c,x0-e,y0+e,x0+e,y0-e,color,w);
      }
      continue;
    }
    const dx=now.x-old.x,dy=now.y-old.y,d=Math.hypot(dx,dy);
    if(d<pullCriteria.displacement)continue;
    const x=box.x(now.x),y=box.y(now.y),nx=dx/d,ny=dy/d;
    const head=Math.min(5,box.scale*d*.44);
    for(const [color,w] of [[halo,3.4],[ink,1.65]]) {
      line(c,x0,y0,x,y,color,w);
      line(c,x-head*nx-head*.55*ny,y-head*ny+head*.55*nx,x,y,color,w);
      line(c,x-head*nx+head*.55*ny,y-head*ny-head*.55*nx,x,y,color,w);
    }
  }
  c.restore();
}

function closestInDirection(grains,current,dx,dy) {
  let best,score=Infinity;
  for(const p of grains) {
    const x=p.x-current.x,y=p.y-current.y,forward=x*dx+y*dy;
    if(forward<=.01)continue;
    const side=Math.abs(x*dy-y*dx),distance=Math.hypot(x,y);
    const candidate=distance+side*side/forward*2;
    if(candidate<score){best=p;score=candidate;}
  }
  return best;
}

const viewDefaults={glasses:false,backbone:false,selectedId:null,locked:false,previousPacking:null};
export function mountBeadView(host,{onSelect=()=>{}}={}) {
  const panel=document.createElement('figure');
  panel.className='bpv';
  panel.innerHTML='<div class="bpv-stage"><canvas class="bpv-canvas" tabindex="0" role="group" aria-label="Bead tray. Use arrow keys to select a bead."></canvas></div>'+
    '<figcaption><span class="bpv-light"><i aria-hidden="true"></i><span></span></span><button type="button" class="bpv-zoom" aria-pressed="false" hidden>Enlarge beads</button><span class="bpv-advice">Tap a bead or use arrow keys.</span></figcaption>';
  host.replaceChildren(panel);
  const canvas=panel.querySelector('canvas'),mode=panel.querySelector('.bpv-light span');
  const advice=panel.querySelector('.bpv-advice'),stage=panel.querySelector('.bpv-stage'),zoomButton=panel.querySelector('.bpv-zoom');
  const c=canvas.getContext('2d');
  const base=document.createElement('canvas'),ctx=base.getContext('2d');
  const texture=document.createElement('canvas'); texture.width=texture.height=textureSize;
  const tex=texture.getContext('2d');
  let snap,options={...viewDefaults},byId=new Map(),box,ceiling,previousConfig;
  let cssWidth=0,cssHeight=0,dpr=1,hover=null,dirty=true,animation=0,destroyed=false,zoomed=false;

  function updateCamera(next) {
    const {width,count,seed,mix}=next.config;
    const configKey=[width,count,seed,mix].join('/');
    if(!snap || configKey!==previousConfig || next.height!==snap.height) {
      // Include the initial plate position. Applying and releasing a load
      // should move the plate against a fixed ruler in the same experiment.
      ceiling=Math.min(0,next.piston)-Math.min(1,next.height*.11);
      previousConfig=configKey;
      zoomed=false;
    } else ceiling=Math.min(ceiling,next.piston-.22);
  }
  function sizeViewport(){
    const width=stage.clientWidth;
    if(!width)return;
    const padX=width<420?21:34;
    const chamber=snap.height-ceiling;
    const full=Math.min(window.innerWidth<650?480:560,Math.max(310,window.innerHeight*.55));
    const fitHeight=Math.round(Math.max(170,Math.min(full,(width-2*padX)*chamber/snap.width+56)));
    const whole=layout(snap,width,fitHeight,ceiling);
    const canZoom=whole.scale<30;
    if(!canZoom)zoomed=false;
    zoomButton.hidden=!canZoom;
    zoomButton.textContent=zoomed?'Show whole tray':'Enlarge beads';
    zoomButton.setAttribute('aria-pressed',String(zoomed));
    zoomButton.disabled=!!options.locked;
    const cw=zoomed?Math.max(width,Math.ceil(snap.width*38+2*padX)):width;
    const ch=zoomed?Math.max(fitHeight,Math.ceil(chamber*38+56)):fitHeight;
    const heightStyle=fitHeight+'px',cwStyle=cw+'px',chStyle=ch+'px';
    if(stage.style.height!==heightStyle)stage.style.height=heightStyle;
    if(canvas.style.width!==cwStyle)canvas.style.width=cwStyle;
    if(canvas.style.height!==chStyle)canvas.style.height=chStyle;
    stage.classList.toggle('bpv-enlarged',zoomed);
    return {width:cw,height:ch};
  }
  function scrollToBead(id) {
    const p=byId.get(id);
    if(!p || !zoomed || !box)return;
    const x=box.x(p.x),y=box.y(p.y),margin=p.r*box.scale+8;
    if(x-margin<stage.scrollLeft || x+margin>stage.scrollLeft+stage.clientWidth)stage.scrollLeft=x-stage.clientWidth/2;
    if(y-margin<stage.scrollTop || y+margin>stage.scrollTop+stage.clientHeight)stage.scrollTop=y-stage.clientHeight/2;
  }
  function drawBase() {
    if(!snap || !cssWidth || !cssHeight)return;
    box=layout(snap,cssWidth,cssHeight,ceiling);
    byId=new Map(snap.beads.map(p=>[p.id,p]));
    const polarized=options.glasses;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    instrument(ctx,cssWidth,cssHeight,box,snap,polarized);
    const forces=polarized?contactDirections(snap,byId):null;
    for(const p of snap.beads) {
      const x=box.x(p.x),y=box.y(p.y),r=p.r*box.scale;
      if(polarized) {
        const local=forces.get(p.id);
        circle(ctx,x,y,r,'#152930','#435959',.8);
        if(local.length) {
          fringeTexture(tex,p,local);
          ctx.drawImage(texture,x-r,y-r,r*2,r*2);
          ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.strokeStyle='#71908a';ctx.lineWidth=.7;ctx.stroke();
        }
      } else glassDisc(ctx,x,y,r);
    }
    if(polarized && options.backbone)backbonePaths(ctx,snap,byId,box);
    if(snap.probe) {
      const p=snap.probe;
      circle(ctx,box.x(p.x),box.y(p.y),p.r*box.scale,'#698083','#e1e7d9',1.6);
    }
    dirty=false;
  }
  function draw() {
    if(!snap||destroyed)return;
    const size=sizeViewport();
    if(!size)return;
    const {width:w,height:h}=size;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    if(cssWidth!==w || cssHeight!==h || dpr!==ratio) {
      cssWidth=w;cssHeight=h;dpr=ratio;dirty=true;
      canvas.width=base.width=Math.round(w*dpr);canvas.height=base.height=Math.round(h*dpr);
    }
    if(dirty)drawBase();
    c.setTransform(dpr,0,0,dpr,0,0);
    c.drawImage(base,0,0,w,h);
    if(options.previousPacking)motionTraces(c,options.previousPacking,byId,box,options.glasses);
    function ring(id,active) {
      const p=byId.get(id);if(!p)return;
      const x=box.x(p.x),y=box.y(p.y),r=p.r*box.scale;
      circle(c,x,y,r+1,null,options.glasses?'#101f24':'#fafbf5',active?4:3);
      circle(c,x,y,r+1,null,active?(options.glasses?'#ffcb61':'#97531a'):'#548982',active?2.15:1.4);
      if(active) {
        const label=String(p.id+1);
        c.save();c.font='600 '+Math.max(10,Math.min(15,r*.77))+'px "Instrument Sans", sans-serif';
        c.textAlign='center';c.textBaseline='middle';
        const tw=Math.max(c.measureText(label).width+7,15);
        rounded(c,x-tw/2,y-8,tw,16,3,'#283b3cef');
        c.fillStyle='#fff9e5';c.fillText(label,x,y+.4);c.restore();
      }
    }
    if(hover!==null && hover!==options.selectedId && !options.locked)ring(hover,false);
    if(options.selectedId!==null)ring(options.selectedId,true);
  }
  function show(next,view) {
    const changed=next!==snap || options.glasses!==view.glasses || options.backbone!==view.backbone;
    const changedSelection=options.selectedId!==view.selectedId;
    updateCamera(next);snap=next;options=view;
    dirty=dirty||changed;
    panel.classList.toggle('bpv-polarized',!!options.glasses);
    const loaded=snap.contacts.some(c=>c.force>.0001);
    let light='Ordinary light';
    if(options.glasses)light=!loaded?'Polarized · no contact load':options.backbone?'Polarized · backbone highlighted':'Polarized · stress fringes';
    mode.textContent=light;
    const selected=snap.beads.some(p=>p.id===options.selectedId);
    const label=selected?'Selected bead '+(options.selectedId+1)+'. ':'';
    advice.textContent=options.locked?'Beads settling…':label+'Tap a bead or use arrow keys.';
    canvas.setAttribute('aria-label','Bead tray, '+snap.beads.length+' beads. '+mode.textContent+'. '+label+'Use arrow keys to select a bead.');
    canvas.setAttribute('aria-disabled',String(!!options.locked));
    draw();
    if(changedSelection)scrollToBead(options.selectedId);
  }
  zoomButton.onclick=()=>{
    zoomed=!zoomed;hover=null;draw();
    if(zoomed) {
      if(byId.has(options.selectedId))scrollToBead(options.selectedId);
      else stage.scrollTop=Math.max(0,box.y(snap.piston)-40);
    }
  };
  function pickPoint(e) {
    if(!box || options.locked || !snap)return null;
    const rect=canvas.getBoundingClientRect();
    const px=(e.clientX-rect.left)*cssWidth/rect.width,py=(e.clientY-rect.top)*cssHeight/rect.height;
    const x=(px-box.left)/box.scale,y=snap.height-(box.floor-py)/box.scale;
    let best=null,bestDistance=Infinity;
    for(const grain of snap.beads) {
      const d=Math.hypot(x-grain.x,y-grain.y)/grain.r;
      if(d<=1.08 && d<bestDistance){best=grain.id;bestDistance=d;}
    }
    return best;
  }
  canvas.onpointermove=e=>{const id=pickPoint(e);if(hover!==id){hover=id;draw();}canvas.style.cursor=id===null?'default':'pointer';};
  canvas.onpointerleave=()=>{hover=null;draw();};
  canvas.onclick=e=>{const id=pickPoint(e);if(id!==null)onSelect(id);};
  canvas.onkeydown=e=>{
    if(!snap?.beads.length || options.locked)return;
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const dir=directions[e.key];if(!dir && e.key!=='Home' && e.key!=='End')return;
    e.preventDefault();
    const current=byId.get(options.selectedId);
    const p=e.key==='End'?snap.beads.at(-1):!current || e.key==='Home'?snap.beads[0]:closestInDirection(snap.beads,current,...dir);
    if(p)onSelect(p.id);
  };
  function cancel() {if(animation)cancelAnimationFrame(animation);animation=0;}
  const observer=new ResizeObserver(draw);observer.observe(stage);observer.observe(canvas);
  return {
    render(next,view={}) {cancel();show(next,{...viewDefaults,...view});},
    animate(frames,view={}) {
      cancel();
      if(!frames?.length){view.onComplete?.();return;}
      const first=performance.now(), duration=view.duration??1100;
      const {onComplete,...display}=view;
      const moving={...viewDefaults,...display,locked:true};
      const final={...viewDefaults,...display};
      let last=-1;
      function play(now) {
        const part=duration>0?Math.min(1,Math.max(0,(now-first)/duration)):1;
        const i=Math.min(frames.length-1,Math.floor(part*frames.length));
        if(i!==last){show(frames[i],moving);last=i;}
        if(part<1)animation=requestAnimationFrame(play);
        else {animation=0;show(frames.at(-1),final);onComplete?.();}
      }
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){show(frames.at(-1),final);onComplete?.();}
      else play(first);
    },
    destroy(){cancel();destroyed=true;observer.disconnect();panel.remove();}
  };
}
