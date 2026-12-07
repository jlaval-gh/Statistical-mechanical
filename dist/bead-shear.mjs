// Two close-packed blocks of equal discs, periodic along x. During slip the
// nearest lower center is at horizontal distance dx from each upper center.
export function shearGeometry(slip) {
  const dx = Math.abs((slip - Math.floor(slip)) - .5);
  const spacing = Math.sqrt(1 - dx*dx);
  const dilation = spacing - Math.sqrt(3)/2;
  return {spacing, dilation, poreFraction:1 - Math.PI/(4*spacing)};
}

export function mountBeadShear(root) {
  root.innerHTML = `<div class="bb-apparatus"><section class="panel bb-instrument">
    <div class="bb-heading"><h2>Shear between two layers</h2></div>
    <svg class="bb-shear-figure" viewBox="0 0 600 315" role="img"></svg>
    <p class="bb-caption">The lower block stays fixed. Watch the three marked grains as the upper block slides over it.</p></section>
    <section class="panel bb-controls"><h2>Slide the upper block</h2>
    <label>Horizontal slip <output data-shear="slip-out"></output><input type="range" data-shear="slip" min="0" max="1" step=".01" value="0"></label>
    <p>Move half a bead diameter to bring one row directly above the other. Keep going until the grains settle into the next set of gaps.</p>
    <p class="bb-reading">Rise of upper block <strong data-shear="rise"></strong></p>
    <p class="bb-reading">Pore space in the sliding layer <strong data-shear="pores"></strong></p>
    <p>These equal discs stay in contact and keep their shape. Extra space between the rows can take up water in wet sand.</p></section></div>`;
  const element = key => root.querySelector('[data-shear="'+key+'"]');
  const svg = root.querySelector('svg');
  function render() {
    const slip = +element('slip').value;
    const {spacing,dilation,poreFraction} = shearGeometry(slip);
    element('slip-out').value = slip.toFixed(2)+' diameters';
    element('slip').style.setProperty('--progress',slip*100+'%');
    element('rise').textContent = dilation.toFixed(3)+' diameters';
    element('pores').textContent = (100*poreFraction).toFixed(1)+'%';
    const pitch = 55, bottom = 184, top = bottom - spacing*pitch, center = 270;
    const upperX = center + (slip-.5)*pitch;
    const grain = (x,y,upper,marked) => '<circle cx="'+x+'" cy="'+y+'" r="'+(pitch/2)+'" fill="'+
      (marked?(upper?'#f2d08d':'#8cc9ba'):(upper?'#aa9879':'#719695'))+'" stroke="#243f43" stroke-width="1.7"/>';
    let discs = '';
    for (let i=-7;i<=7;i++) {
      const x = center + i*pitch;
      discs += grain(x-pitch/2,bottom+pitch*Math.sqrt(3)/2,false,false);
      discs += grain(x,bottom,false,i===0||i===(slip<=.5?-1:1));
      discs += grain(x+slip*pitch,top-pitch*Math.sqrt(3)/2,true,false);
      discs += grain(x+(slip-.5)*pitch,top,true,i===0);
    }
    const lowerIds = slip===0?[-1,0]:slip===1?[0,1]:[0];
    const contacts = lowerIds.map(i=>'<path d="M'+upperX+' '+top+' L'+(center+i*pitch)+' '+bottom+'" stroke="#ffe4a1" stroke-width="3"/>').join('');
    svg.innerHTML = '<rect width="600" height="315" fill="#173137"/><g>'+discs+'</g>'+contacts+
      '<circle cx="'+upperX+'" cy="'+top+'" r="4" fill="#193237"/><circle cx="'+center+'" cy="'+bottom+'" r="4" fill="#193237"/>'+
      '<g fill="#d7e8dd" font-family="sans-serif" font-size="14"><text x="16" y="24">Sliding block →</text><text x="16" y="294">Fixed block</text></g>';
    svg.setAttribute('aria-label','Two close-packed granular layers at slip '+slip.toFixed(2)+
      ' diameters. Upper layer has risen '+dilation.toFixed(3)+' diameters.');
  }
  element('slip').oninput = render;
  render();
}
