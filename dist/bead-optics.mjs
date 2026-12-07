// Unit-radius disc under two opposite vertical line loads. The contact
// stress is radial. Its isotropic boundary correction cancels in σ1 − σ2.
export function discOptics(x, y) {
  let difference = 0, twiceShear = 0;
  for (const side of [-1, 1]) {
    const dy = y - side;
    const rr = Math.max(0.0004, x*x + dy*dy);
    const weight = (-side * dy) / (rr * rr);
    difference += weight * (dy*dy - x*x);
    twiceShear -= weight * 2*x*dy;
  }
  return {order: Math.hypot(difference, twiceShear)/2,
    axis: Math.atan2(twiceShear, difference)/2 - Math.PI/4};
}

// Linear polarizers with an ideal monochromatic retarder between them.
export function transmittedLight(order, axis, load, analyzerAngle) {
  const alpha = analyzerAngle * Math.PI/180;
  const shifted = Math.sin(Math.PI*load*order)**2;
  return Math.cos(alpha)**2*(1-shifted) + Math.cos(2*axis-alpha)**2*shifted;
}

export function mountDiscOptics(root) {
  root.innerHTML=`<div class="bb-apparatus"><section class="panel bb-instrument"><div class="bb-heading"><h2>Single-disc squeeze</h2></div>
    <canvas class="bb-optics-canvas" role="img" aria-label="Polarized image of a disc squeezed along its vertical diameter"></canvas>
    <p class="bb-caption">Two opposite contacts squeeze the disc. Watch one point at its center as the force rises.</p></section>
    <section class="panel bb-controls"><h2>Polariscope</h2>
    <label>Diametral load <output data-opt="load-out"></output><input data-opt="load" type="range" min="0" max="4" step=".025" value="1.25"></label>
    <label>Analyzer angle <output data-opt="angle-out"></output><input data-opt="angle" type="range" min="0" max="90" step="1" value="90"></label>
    <p>At 0° the filters are parallel. At 90° they are crossed. More compression adds fringes and can make the same spot alternate between bright and dark.</p>
    <p class="bb-reading">Center transmission <strong data-opt="light"></strong></p></section></div>`;
  const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d');
  const get=k=>root.querySelector('[data-opt="'+k+'"]');
  const size=260, raster=document.createElement('canvas');raster.width=raster.height=size;
  const gc=raster.getContext('2d'), pixels=gc.createImageData(size,size);
  const orders=new Float32Array(size*size), axes=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=(2*x+1)/size-1, py=(2*y+1)/size-1, i=x+size*y;
    if(px*px+py*py>1){orders[i]=-1;continue;}
    const opt=discOptics(px,py);orders[i]=opt.order;axes[i]=opt.axis;
  }
  function render(){
    const load=+get('load').value, angle=+get('angle').value;
    get('load-out').value=load.toFixed(2)+' relative units';get('angle-out').value=angle+'°';
    const center=discOptics(0,0);
    get('light').textContent=Math.round(100*transmittedLight(center.order,center.axis,load,angle))+'%';
    for(const input of root.querySelectorAll('input'))input.style.setProperty('--progress',(input.value/input.max*100)+'%');
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
    const light0=Math.cos(angle*Math.PI/180)**2;
    const gray=(v,base,scale)=>Math.round(base+v*scale);
    ctx.fillStyle='rgb('+gray(light0,17,192)+','+gray(light0,38,183)+','+gray(light0,44,177)+')';ctx.fillRect(0,0,w,h);
    const rgba=pixels.data;
    for(let i=0;i<orders.length;i++){
      if(orders[i]===-1)continue;
      const v=Math.sqrt(transmittedLight(orders[i],axes[i],load,angle));
      rgba[4*i]=gray(v,30,210);rgba[4*i+1]=gray(v,52,178);rgba[4*i+2]=gray(v,57,164);rgba[4*i+3]=255;
    }
    gc.putImageData(pixels,0,0);
    const R=Math.min(w*.32,h*.36), cx=w/2,cy=h/2;
    ctx.drawImage(raster,cx-R,cy-R,2*R,2*R);
    ctx.strokeStyle=light0>.5?'#5c7e7c':'#aecac2';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();
    const clamp=(y,dir)=>{
      ctx.fillStyle='#637678';ctx.fillRect(cx-7,dir===1?0:y,14,dir===1?y:h-y);
      ctx.fillStyle='#abc0bd';ctx.fillRect(cx-17,dir===1?y-7:y,34,7);
    };
    clamp(cy-R,1);clamp(cy+R,-1);
    canvas.setAttribute('aria-label','Single disc at load '+load.toFixed(2)+' and analyzer angle '+angle+' degrees. Center transmission '+get('light').textContent+'.');
  }
  for(const input of root.querySelectorAll('input'))input.oninput=render;
  const observer=new ResizeObserver(render);observer.observe(canvas);
  render();return {refresh:render,destroy(){observer.disconnect();}};
}
