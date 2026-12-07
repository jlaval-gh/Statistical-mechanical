// All artwork is a deterministic rendering of one model sample, including car
// positions. Scrubbing or switching analogue never integrates a second clock.
const ink = {
  road:'#405b61', signal:'#96e5d2', jam:'#d77430',
  metal:'#61777a', dark:'#244d54', target:'#264c53', amber:'#b7541d'
};
const TAU = 2 * Math.PI;
const bound = n => Math.max(0, Math.min(1,n));
const noise = (i, salt = 0) => {
  const x = Math.sin((i + 1) * 103.387 + salt * 59.73) * 43758.545;
  return x - Math.floor(x);
};

function line(c, x1, y1, x2, y2, color, width = 1) {
  c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}

function dot(c, x, y, r, color) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle=color; c.fill();
}

function arrow(c, x1, y1, x2, y2, color, width, tip) {
  const angle = Math.atan2(y2-y1,x2-x1);
  line(c,x1,y1,x2,y2,color,width);
  c.beginPath(); c.moveTo(x2,y2);
  c.lineTo(x2-tip*Math.cos(angle-.56),y2-tip*Math.sin(angle-.56));
  c.lineTo(x2-tip*Math.cos(angle+.56),y2-tip*Math.sin(angle+.56));
  c.closePath(); c.fillStyle=color; c.fill();
}

function polygon(c, points, fill, stroke) {
  c.beginPath(); c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.closePath(); c.fillStyle=fill; c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
}

// A connected growth order lets small changes in the aggregate blocked
// fraction spread a jam into adjacent streets rather than blink random links.
const blockSpacing = {short:[34,30,6], long:[80,59,3], custom:[55,47,5]};

function makeStreetMap(w,h,geometry) {
  const [blockWidth,blockHeight,minColumns]=blockSpacing[geometry];
  const nx=Math.max(minColumns,Math.round(w/blockWidth)+1), ny=Math.max(3,Math.round(h/blockHeight)+1);
  const dx=w/(nx-1), dy=h/(ny-1);
  const xs=Array.from({length:nx},(_,i)=>(i-.18)*dx);
  const ys=Array.from({length:ny},(_,i)=>(i+.12)*dy);
  const edges=[];
  const edge=(col,row,col2,row2)=>{
    edges.push({a:row*nx+col,b:row2*nx+col2,x:xs[col],y:ys[row],u:xs[col2],v:ys[row2],col,row});
  };
  for(let row=0;row<ny;row++)for(let col=0;col<nx;col++){
    if(col+1<nx)edge(col,row,col+1,row);
    if(row+1<ny)edge(col,row,col,row+1);
  }
  const cx=Math.floor(nx*.49), cy=Math.floor(ny*.48);
  const connected=new Set([cy*nx+cx]);
  const pending=edges.map((e,i)=>({e,priority:Math.hypot(e.col-cx,(e.row-cy)*1.25)+noise(i,2)*1.9}));
  pending.sort((a,b)=>a.priority-b.priority);
  for(let i=0;pending.length;i++){
    const j=pending.findIndex(({e})=>connected.has(e.a)||connected.has(e.b));
    const [{e}]=pending.splice(j,1);
    e.rank=i; connected.add(e.a);connected.add(e.b);
  }

  // Paint parcels and roofs once per viewport size.
  const base=document.createElement('canvas');
  const dpr=Math.min(window.devicePixelRatio||1,2);
  base.width=Math.ceil(w*dpr); base.height=Math.ceil(h*dpr);
  const c=base.getContext('2d');c.scale(dpr,dpr);
  c.fillStyle='#c7d6cb';c.fillRect(0,0,w,h);
  const roadWidth=Math.max(5.8,Math.min(11,dx*.21));
  for(let row=-1;row<ny;row++)for(let col=-1;col<nx;col++){
    const id=100+(row+1)*(nx+2)+col,x=(col-.18)*dx,y=(row+.12)*dy;
    const pad=roadWidth/2+2, x0=x+pad, y0=y+pad, bw=dx-2*pad,bh=dy-2*pad;
    if(noise(id,6)<.18){
      c.fillStyle='#9cbba1';c.fillRect(x0,y0,bw,bh);
      line(c,x0+2,y0+bh*.75,x0+bw-2,y0+bh*.25,'#dce1c9',1.7);
      for(let t=0;t<5;t++)dot(c,x0+3+noise(id,t+10)*(bw-6),y0+3+noise(id,t+20)*(bh-6),2+noise(id,t),'#729778');
    }else {
      const roofs=['#a5b4b0','#b3bdb7','#acb6ad','#bec4b7'];
      for(let b=0;b<4;b++){
        const rx=x0+b%2*bw*.5+1,ry=y0+Math.floor(b/2)*bh*.5+1;
        const rw=bw*.5-3,rh=bh*.5-3;
        c.fillStyle='#899e98';c.fillRect(rx+1.2,ry+1.4,rw,rh);
        c.fillStyle=roofs[Math.floor(noise(id,b)*roofs.length)];c.fillRect(rx,ry,rw,rh);
        c.fillStyle='#d4dcd2';c.fillRect(rx+1,ry+1,rw-2,1);
        if(rw>12&&rh>8)c.fillRect(rx+rw*.44,ry+rh*.35,rw*.23,2.1);
      }
    }
  }
  for(const x of xs)line(c,x,0,x,h,ink.road,roadWidth);
  for(const y of ys)line(c,0,y,w,y,ink.road,roadWidth);
  c.setLineDash([3,6]);
  for(const x of xs)line(c,x,0,x,h,'#879a97',.7);
  for(const y of ys)line(c,0,y,w,y,'#879a97',.7);
  c.setLineDash([]);
  return {base,edges,roadWidth};
}

function drawCity(c,w,h,map,state) {
  c.drawImage(map.base,0,0,w,h);
  const {edges,roadWidth} = map;
  const blocked=state.phi*edges.length;
  const cruise=state.phase*9;
  for(const [i,e] of edges.entries()){
    const horizontal=e.y===e.v, length=horizontal?e.u-e.x:e.v-e.y;
    const coverage=bound(blocked-e.rank);
    c.globalAlpha=1;
    if(coverage>0){
      // A partly blocked link fills from its downstream queue.
      line(c,e.u-(e.u-e.x)*coverage,e.v-(e.v-e.y)*coverage,e.u,e.v,ink.jam,roadWidth*.74);
    }
    const occupancy=(.12+.88*state.q)*3.4;
    for(let j=0;j<Math.ceil(occupancy);j++){
      const alpha=bound(occupancy-j+.45-noise(i,j));
      if(alpha===0)continue;
      const reverse=(e.col+e.row)%2===0;
      const lane=(reverse?-1:1)*roadWidth*.20;
      const moving=(cruise + noise(i,j+32)+j*.31)%1;
      const loc=reverse?1-moving:moving;
      const jamSlot=1-(j+.65)/5;
      const offset=loc*(1-coverage)+jamSlot*coverage;
      const px=e.x+(horizontal?offset*length:lane),py=e.y+(horizontal?lane:offset*length);
      c.globalAlpha=alpha;c.fillStyle=coverage>.5?'#ffe3a7':ink.signal;
      const dw=roadWidth*.57, dh=Math.max(1.55,roadWidth*.25);
      c.fillRect(px-(horizontal?dw:dh)/2,py-(horizontal?dh:dw)/2,horizontal?dw:dh,horizontal?dh:dw);
    }
  }
  c.globalAlpha=1;
}

function instrumentBackground(c,w,h) {
  c.fillStyle='#e4eeea';c.fillRect(0,0,w,h);
  c.fillStyle='#bfd2ca';
  for(let x=8;x<w;x+=14) for(let y=8;y<h;y+=14)c.fillRect(x,y,1,1);
}

function clampPlate(c,x,y,width,height) {
  c.fillStyle=ink.dark;c.fillRect(x,y+2,width,height);
  c.fillStyle=ink.metal;c.fillRect(x,y,width,height-2);
  line(c,x+1,y+1,x+width-1,y+1,'#a6bcb6',1.4);
  for(const s of [x+6,x+width-6]){
    dot(c,s,y+height*.42,2.25,'#c2d2cb');
    line(c,s-1.2,y+height*.42+1,s+1.2,y+height*.42-1,'#607b7a',.7);
  }
}

function drawSpecimen(c,w,h,s) {
  instrumentBackground(c,w,h);
  const x=w*.34, y1=h*.27, y0=h*.78, length=Math.min(w*.31,145), half=Math.min(w*.215,100);
  const drive=s.q*length, plate=Math.max(7,Math.min(h*.075,15));
  const left=x-half,right=x+half;
  const unit=(t,f)=>[left+f*half*2+t*drive,y0-t*(y0-y1)];
  // The grips impose the deformation; the interior probe separately encodes
  // the relaxing state. Its tips lie inside the sample, clear of both grips.
  polygon(c,[unit(0,0),unit(0,1),unit(1,1),unit(1,0)],'#a7d4c6','#799e94');
  for(let i=1;i<8;i++){
    const t=i/8;
    line(c,...unit(t,0),...unit(t,1),'#8abbb0',.8);
  }
  for(let i=1;i<9;i++){
    const f=i/9;
    line(c,...unit(0,f),...unit(1,f),'#cde7da',1.2);
  }
  clampPlate(c,left-5,y0,half*2+10,plate);
  clampPlate(c,left+drive-5,y1-plate,half*2+10,plate);
  const tx=x+drive, guideY=y1-plate-9;
  c.setLineDash([2,3]);
  line(c,x,guideY-6,x,y1,ink.metal,.9);c.setLineDash([]);
  arrow(c,x,guideY,tx,guideY,ink.dark,1.8,5);
  const lowerY=y0-6,upperY=y1+7;
  const stroke=Math.max(1.8,Math.min(w*.008,3.6));
  const probeGain=length*1.4;
  c.setLineDash([3,4]);
  line(c,x,lowerY,x+s.phiEq*probeGain,upperY,ink.target,stroke);
  c.setLineDash([]);
  line(c,x,lowerY,x+s.phi*probeGain,upperY,ink.amber,stroke);
  dot(c,x+s.phi*probeGain,upperY,stroke+1,ink.amber);
  dot(c,x,lowerY,2.5,ink.dark);
  // Fixed support hatching distinguishes the base from the driven grip.
  line(c,left-6,y0+plate+4,right+6,y0+plate+4,ink.metal,1);
  for(let px=left-2;px<right+4;px+=7)line(c,px,y0+plate+4,px-4,y0+plate+8,ink.metal,1);
}

function magnetCells(w,h) {
  const cols=Math.max(6,Math.min(15,Math.round(w/29)));
  const pairs=Math.max(2,Math.min(4,Math.floor(h/52)));
  const cells=[];
  for(let row=0;row<pairs;row++)for(let col=0;col<cols;col++){
    const u=(col+.5)/cols, v=(row+.5)/pairs;
    const score=Math.cos(5.1*u+2*v)+.54*Math.sin(8.3*u-5.4*v)+.07*noise(col+row*cols);
    cells.push({col,row,score});
  }
  cells.sort((a,b)=>b.score-a.score);
  return {cols,pairs,cells};
}

function drawMagnet(c,w,h,geometry,s) {
  instrumentBackground(c,w,h);
  const {cols,pairs,cells}=geometry;
  const left=w*.06,top=h*.21,right=w*.94,bottom=h*.88;
  const dx=(right-left)/cols,dy=(bottom-top)/(2*pairs);
  c.fillStyle='#bfd9cf';c.fillRect(left,top,right-left,bottom-top);
  c.strokeStyle='#95b4a9';c.lineWidth=1;c.strokeRect(left,top,right-left,bottom-top);
  const half=Math.min(dx,dy)*.31, aligned=s.phi*cells.length;
  // Opposite transverse components cancel pairwise. The mean projection
  // onto the field is exactly phi, including the partially rotated pair.
  for(const [i,{col,row}] of cells.entries()){
    const projection=bound(aligned-i), side=Math.sqrt(1-projection**2);
    const x=left+(col+.5)*dx;
    for(const sign of [-1,1]){
      const y=top+(row*2+(sign===-1?.5:1.5))*dy;
      if(projection>0) {
        c.fillStyle='rgba(236,185,113,'+(.7*projection)+')';
        c.fillRect(x-dx*.5,y-dy*.5,dx,dy);
      }
      const parity=(row+Math.floor(col/3))%2===0?1:-1;
      const ax=half*projection, ay=half*sign*side*parity;
      arrow(c,x-ax,y-ay,x+ax,y+ay,projection>.25?ink.amber:'#48726e',Math.max(1.2,half*.25),half*.72);
    }
  }
  const y=top-13,start=left;
  line(c,start,y,right,y,'#aec7bc',1);
  arrow(c,start,y,start+(right-left)*s.q,y,ink.dark,2.2,6);
}

const percent = n => (100*n).toFixed(1)+'%';

function panel(titleControl,city) {
  const type=city?'Street grid':'Physical specimen';
  return '<figure class="cm-scene"><figcaption>'+titleControl+'</figcaption>'+
    '<canvas role="img" aria-label="'+type+'"></canvas>'+
    '<div class="cm-scene-readouts"><div><span data-drive-label></span><strong data-drive></strong></div>'+
    '<div><span data-response-label></span><strong data-response></strong></div>'+
    '<div class="cm-response-meter" aria-hidden="true"><i data-fill></i><b data-marker></b></div>'+
    '<div class="cm-scene-target"><span>Equilibrium</span><strong data-equilibrium></strong></div></div>'+
    '<p class="cm-scene-key" data-key></p></figure>';
}

export function mountCityScenes(host) {
  host.innerHTML='<div class="cm-scenes">'+
    panel('<h2>City streets</h2>',true)+
    panel('<select aria-label="Physical analogue"><option value="shear">Shear specimen</option><option value="magnet">Relaxing magnet</option></select>',false)+
    '</div><p class="cm-scenes-note">Both patterns are schematic. Normalized accumulation Q/Qⱼ sets the strain or field. Blocked capacity φ gives the normalized internal strain or magnetization.</p>';
  const panels=[...host.querySelectorAll('.cm-scene')].map(el=>({
    canvas:el.querySelector('canvas'), driveLabel:el.querySelector('[data-drive-label]'), drive:el.querySelector('[data-drive]'),
    responseLabel:el.querySelector('[data-response-label]'), response:el.querySelector('[data-response]'),
    fill:el.querySelector('[data-fill]'),marker:el.querySelector('[data-marker]'), target:el.querySelector('[data-equilibrium]'),
    key:el.querySelector('[data-key]')
  }));
  const [city,material]=panels, select=host.querySelector('select');
  const streetMaps=new Map();
  let state=null,magnet,mode;
  function labels(){
    mode=select.value;
    city.driveLabel.textContent='Accumulation Q/Qⱼ'; city.responseLabel.textContent='Blocked capacity φ';
    city.key.textContent='Teal cars move along open streets. Amber links carry queues.';
    material.driveLabel.textContent=mode==='shear'?'Applied strain ε':'Applied field H';
    material.responseLabel.textContent=mode==='shear'?'Internal strain':'Alignment m';
    material.key.textContent=mode==='shear'?'The top grip drives the sample. The amber probe follows the dashed equilibrium target.':'The field points right. Amber moments turn toward it as the magnetic order increases.';
  }
  function render(s,phaseInfo) {
    state=phaseInfo?.phase===undefined?s:{...s,phase:phaseInfo.phase};
    for(const [index,p] of panels.entries()){
      const {canvas}=p,w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)continue;
      const dpr=Math.min(window.devicePixelRatio||1,2),width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height;
        if(index===0)streetMaps.clear();
        else magnet=null;
      }
      const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
      if(index===0){
        const geometry=Object.hasOwn(blockSpacing,state.geometry)?state.geometry:'custom';
        if(!streetMaps.has(geometry))streetMaps.set(geometry,makeStreetMap(w,h,geometry));
        drawCity(c,w,h,streetMaps.get(geometry),state);
      }else if(mode==='magnet'){
        magnet??=magnetCells(w,h);
        drawMagnet(c,w,h,magnet,state);
      }else drawSpecimen(c,w,h,state);
      p.drive.textContent=state.q.toFixed(3);
      p.response.textContent=percent(state.phi);p.target.textContent=percent(state.phiEq);
      p.fill.style.width=percent(state.phi);
      p.marker.style.left=percent(state.phiEq);
      canvas.setAttribute('aria-label',p.driveLabel.textContent+' '+p.drive.textContent+', '+p.responseLabel.textContent+' '+p.response.textContent+', equilibrium '+p.target.textContent+'.');
    }
  }
  labels();
  select.onchange=()=>{labels();if(state)render(state);};
  const observer=new ResizeObserver(()=>{if(state)render(state);});
  for(const p of panels)observer.observe(p.canvas);
  return {render,destroy(){observer.disconnect();host.replaceChildren();}};
}
