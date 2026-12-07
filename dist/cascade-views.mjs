const ink = { ready:'#a1c6c7', affected:'#f89a5b', active:'#ffe076' };

export function drawNetwork(svg, network) {
  const width = 760, left = 40, right = width-left;
  const isBridge = network.preset === 'bridge';
  const levelY = level => 215 - 154 * level / network.depth;
  const coords = network.nodes.map(({level,slot}) => ({
    x: left + (right-left)*(slot+0.5)/network.children**level, y: levelY(level)
  }));
  const parts = ['<defs><pattern id="survey-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24V0H24" fill="none" stroke="#5f9399" stroke-width=".5" opacity=".35"/></pattern></defs><rect width="760" height="265" fill="#173e49"/><rect width="760" height="265" fill="url(#survey-grid)"/>'];
  if (isBridge) {
    parts.push('<g stroke="#8cabb1" fill="none"><path d="M21 43H739M21 50H739" stroke-width="2"/><path d="M25 42V35H735V42" stroke-dasharray="5 6" opacity=".55"/><path d="M372 218L365 242H395L388 218" fill="#43616a"/><path d="M320 244H440" stroke-width="2"/></g>');
  } else {
    parts.push('<path d="M380 216V245m-6-7 6 8 6-8" fill="none" stroke="#8fd6de" stroke-width="3"/><path d="M22 46Q77 21 132 46T242 46T352 46T462 46T572 46T682 46T738 46" fill="none" stroke="#819f9a" stroke-dasharray="3 5"/>');
  }
  for (const node of network.nodes) {
    if (node.parent === null) continue;
    const a=coords[node.parent], b=coords[node.id], reached=node.status!=='ready';
    parts.push('<path d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" fill="none" stroke="'+ink[node.status]+'" stroke-opacity="'+(reached?1:0.55)+'" stroke-width="'+(reached?3:1.4)+'"/>');
  }
  const pitch = (right-left) / network.leafCount;
  for (const node of network.nodes) {
    const {x,y}=coords[node.id], color=ink[node.status];
    if (node.level === network.depth) {
      if (isBridge) {
        parts.push('<rect x="'+(x-pitch*.43)+'" y="50" width="'+(pitch*.86)+'" height="9" rx="1.5" fill="'+color+'"/>');
      } else {
        const radius = Math.min(9,pitch*.43);
        parts.push('<path d="M'+(x-radius)+' '+(y-3)+'l'+radius+' -9 '+radius+' 9z" fill="'+color+'"/>');
      }
    }
    const r = Math.min(node.level===0?7:4.4, (right-left)/network.children**node.level*.37);
    parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+color+'" stroke-width="2" fill="'+(node.status==='ready'?'#173e49':color)+'"/>');
    if (node.status === 'active') parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+(r+3.3)+'" fill="none" stroke="'+color+'" stroke-width="1.4"/>');
  }
  svg.setAttribute('viewBox','0 0 760 265');
  svg.setAttribute('aria-label', (isBridge?'Bridge support':'Drainage service')+' tree. Generation '+network.generation+', '+network.size+' affected nodes and '+network.terminalCount+' affected terminals.');
  svg.innerHTML=parts.join('');
}

export function drawPile(canvas, pile) {
  const rect=canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(rect.width*ratio); canvas.height=Math.round(rect.height*ratio);
  const ctx=canvas.getContext('2d'); ctx.scale(ratio,ratio);
  ctx.fillStyle='#173e49'; ctx.fillRect(0,0,rect.width,rect.height);
  const n=Math.sqrt(pile.cells.length), cell=Math.min((rect.width-32)/n,(rect.height-28)/n);
  const x=(rect.width-cell*n)/2, y=(rect.height-cell*n)/2;
  ctx.strokeStyle='#8aabad'; ctx.setLineDash([3,3]); ctx.strokeRect(x-3,y-3,cell*n+6,cell*n+6); ctx.setLineDash([]);
  const gap=Math.max(.4,Math.min(1.4,cell*.09));
  for (let i=0;i<pile.cells.length;i++) {
    const v=pile.cells[i];
    ctx.fillStyle=v===0?'#28515a':v===1?'#79c2b4':v===2?'#ffd16a':'#fb9161';
    ctx.fillRect(x+(i%n)*cell,y+Math.floor(i/n)*cell,cell-gap,cell-gap);
  }
  const site=pile.event?.site;
  if (Number.isInteger(site)&&site>=0) {
    ctx.strokeStyle='#fff';ctx.lineWidth=1.6;
    ctx.strokeRect(x+(site%n)*cell-1,y+Math.floor(site/n)*cell-1,cell+1,cell+1);
  }
  canvas.setAttribute('aria-label',n+' by '+n+' sandpile. '+pile.mass+' grains on the lattice, '+pile.active.length+' unstable sites.');
}
