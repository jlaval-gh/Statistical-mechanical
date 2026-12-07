import {makeCityCycle, sampleCityCycle} from './city-memory-model.mjs';
import {mountCityScenes} from './city-memory-scenes.mjs';
import {mountCityAnalysis} from './city-memory-analysis.mjs';
import {icon} from './icons.mjs';
import {sourceLink} from './guide.mjs';

const protocols = {
  long: {name:'Long-block city', tau:2, ramp:4},
  short: {name:'Short-block limit', tau:0, ramp:4},
  fast: {name:'Fast rush hour, long blocks', tau:2, ramp:0.3}
};
const display = n => Number(n.toPrecision(3)).toString();

const fieldGuide = `
  <div class="intro"><div><h1>The viscoelastic city</h1><p>Field guide</p></div></div>
  <div class="panel city-guide">
    <h2>What remembers the rush hour?</h2>
    <p>Two snapshots can contain the same number of vehicles. In the first, queues are still forming. In the second, queues left over from peak traffic can block streets that have yet to clear. The second city completes fewer trips per unit time.</p>
    <table><thead><tr><th scope="col">City</th><th scope="col">Material analogue</th></tr></thead>
    <tbody><tr><td>Accumulation Q, the number of vehicles present</td><td>Imposed shear strain, or applied magnetic field</td></tr>
    <tr><td>Fraction φ of capacity blocked by jam clusters</td><td>Internal deformation, or magnetization</td></tr>
    <tr><td>Cluster relaxation time τ<sub>c</sub></td><td>Time for internal order to respond to a change in the drive</td></tr></tbody></table>
    <h3>Try the same vehicle count twice</h3>
    <p>In the studio, select <strong>Long-block city</strong> and set the cursor midway through loading. Use <strong>Compare at same Q</strong> to jump to unloading. The material clamp returns to the same position. Compare the internal marker and the fraction of city capacity blocked. Repeat with <strong>Short-block limit</strong>, where φ follows its equilibrium value instantly.</p>
    <h3>Vary the two clocks</h3>
    <p>One ramp lasts t<sub>ramp</sub>, so the full pulse takes 2t<sub>ramp</sub>. The Deborah number De = τ<sub>c</sub>/t<sub>ramp</sub> compares cluster memory with the duration of one ramp. Double both times and compare the completion-rate loops. At a given fraction of the cycle, equal De gives the same response.</p>
    <h3>Find the loss peak</h3>
    <p>At small De the clusters keep up, and the loop shrinks. At very large De the rush hour finishes before much blocking can develop, and the loop shrinks again. Between those limits, the gap between loading and unloading is largest when integrated over accumulation. The loss peak near De ≈ 0.53 is specific to this pulse and equilibrium curve.</p>
    <details><summary>Equations and units</summary>
    <p>The two scenes share a dimensionless drive q = Q/Q<sub>j</sub>. It rises from 0.08 to 0.78 and returns at the same rate. The initial state is in equilibrium. The final state can retain memory even though accumulation has returned to its starting value.</p>
    <p class="city-equation">τ<sub>c</sub> dφ/dt = φ<sub>eq</sub>(q) − φ<br>φ<sub>eq</sub>(q) = 0.55q²/(0.45² + q²)<br>μt<sub>f</sub>/Q<sub>j</sub> = (1 − φ)q(1 − q)</p>
    <p>Q<sub>j</sub> is the jam accumulation and t<sub>f</sub> is free-flow trip time. The throughput μ counts completed trips per unit time. Integrating the loading-minus-unloading throughput gap over Q gives the clockwise loop area. Dividing by the model’s area scale I₀ lets students compare cycles across driving rates.</p></details>
    <details><summary>Research behind the lab</summary><p>Jorge A. Laval, <cite>Critical slowing down and dynamic hysteresis in finite-rate traffic transitions</cite>, manuscript in preparation, Section IV.B. The lab implements the density-controlled cluster-blocking model and its illustrative parameters. Its street patterns and material diagrams visualize the aggregate state.</p>
    <p>For a related example of a driven magnetic system, see ${sourceLink('magnetic')}.</p></details>
  </div>`;

function controlPanel() {
  const choices=Object.entries(protocols).map(([id,p])=>'<option value="'+id+'">'+p.name+'</option>').join('');
  return `<section class="panel city-controls" aria-label="Rush-hour controls">
    <div class="city-transport"><button class="primary" data-city="play" type="button"></button>
    <button class="secondary" data-city="restart" type="button" aria-label="Restart at initial equilibrium" title="Restart at initial equilibrium">${icon('reset',16)}</button>
    <div class="city-scrub"><label for="city-phase">Rush-hour cycle <output data-city="clock" for="city-phase"></output></label>
    <input id="city-phase" type="range" min="0" max="2" step=".001" value=".5">
    <div class="city-stops" aria-hidden="true"><span>Start</span><span>Peak</span><span>End</span></div></div>
    <button class="secondary city-compare" data-city="compare" type="button">${icon('compare',16)}Compare at same Q</button></div>
    <div class="city-parameters"><label>Experiment<select data-city="protocol">${choices}<option value="custom" disabled>Custom times</option></select></label>
    <label>Cluster memory, τ<sub>c</sub><span><input data-city="tau" type="number" required step="any" min="0" max="1000" value="2" aria-label="Cluster relaxation time"><span>t<sub>f</sub></span></span></label>
    <label>One ramp, t<sub>ramp</sub><span><input data-city="ramp" type="number" required step="any" min=".01" max="1000" value="4" aria-label="One-way ramp duration"><span>t<sub>f</sub></span></span></label>
    <div class="city-ratio"><span>Deborah number</span><strong data-city="de"></strong><a href="#analysis/city" data-city="peak-link">Find the loss peak</a></div></div>
    </section>`;
}

export function createCityMemoryLab(root) {
  root.innerHTML=`<div class="city-lab">
    <div data-city="title" class="intro"><div><h1>The viscoelastic city</h1><p data-city="intro"></p></div></div>
    <div data-city="scenes"></div>${controlPanel()}
    <section data-city="analysis"></section><section data-city="guide" hidden>${fieldGuide}</section></div>`;
  const el=key=>root.querySelector('[data-city="'+key+'"]');
  const slider=root.querySelector('#city-phase');
  const scenes=mountCityScenes(el('scenes'));
  const analysis=mountCityAnalysis(el('analysis'),{onPhase:seek,onDe(de){setTimes(2,2/de);}});
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let cycle=makeCityCycle(), phase=.5, page, playing=false, frame=0, previous=0;
  let geometry='long',focusPeak=false;
  const controls=root.querySelector('.city-controls');
  function paint() {
    const state=sampleCityCycle(cycle,phase);
    if(page==='studio')scenes.render({...state,geometry});
    if(page!=='guide')analysis.update(cycle,state);
    slider.value=String(phase);
    slider.style.setProperty('--progress',phase*50+'%');
    const direction=phase===2?'End':phase===1?'Peak':phase>1?'Unloading':'Loading';
    el('clock').innerHTML=direction+' · '+state.t.toFixed(2)+' t<sub>f</sub>';
    slider.setAttribute('aria-valuetext',direction+' at '+display(state.t)+' free-flow trip times');
    el('compare').disabled=Math.abs(1-phase)<1e-9;
  }
  function transport() {
    const b=el('play');
    const label=playing?'Pause':phase===2?'Replay':'Play';
    b.innerHTML=icon(playing?'pause':'play',15)+label;
    b.setAttribute('aria-label',label+' rush hour');
  }
  function stop() {
    playing=false;cancelAnimationFrame(frame);previous=0;transport();
  }
  function advance(now) {
    if(!playing) return;
    if(previous && !document.hidden && !document.querySelector('dialog[open]')){
      phase=Math.min(2,phase+Math.min(.1,(now-previous)/1000)/(2*cycle.ramp));
      paint();
    }
    previous=now;
    if(phase===2)stop();
    else frame=requestAnimationFrame(advance);
  }
  function play() {
    if(playing)return;
    if(phase===2)phase=0;
    playing=true;previous=0;transport();paint();
    frame=requestAnimationFrame(advance);
  }
  function seek(position) {
    phase=Math.max(0,Math.min(2,position));stop();paint();
  }
  function setTimes(tau,ramp) {
    stop();cycle=makeCityCycle({tau,ramp});
    el('tau').value=String(tau);el('ramp').value=String(ramp);
    el('protocol').value=Object.keys(protocols).find(id=>protocols[id].tau===tau&&protocols[id].ramp===ramp)??'custom';
    geometry=el('protocol').value==='short'?'short':el('protocol').value==='custom'?'custom':'long';
    el('de').textContent='De = '+display(cycle.de);
    paint();
  }
  el('play').onclick=()=>playing?stop():play();
  el('restart').onclick=()=>seek(0);
  el('compare').onclick=()=>seek(2-phase);
  el('peak-link').onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)focusPeak=true;};
  slider.oninput=()=>seek(slider.valueAsNumber);
  el('protocol').onchange=e=>{const {tau,ramp}=protocols[e.target.value];setTimes(tau,ramp);};
  for(const input of [el('tau'),el('ramp')])input.onchange=()=>{
    if(el('tau').reportValidity()&&el('ramp').reportValidity())setTimes(el('tau').valueAsNumber,el('ramp').valueAsNumber);
  };
  el('de').textContent='De = '+display(cycle.de);
  function motionChanged(){if(reduced.matches)stop();}
  reduced.addEventListener('change',motionChanged);
  return {
    view(id) {
      const first=page===undefined;page=id;
      el('scenes').hidden=el('peak-link').hidden=page!=='studio';
      el('intro').textContent=page==='analysis'?'Compare throughput during loading and unloading, then vary the ramp duration to find the largest loop.':'Watch a street grid and a material respond to the same rush hour. How much congestion survives when the vehicle count falls again?';
      controls.hidden=el('title').hidden=el('analysis').hidden=page==='guide';
      el('guide').hidden=page!=='guide';
      analysis.view(page);
      stop();
      if(page!=='guide')paint();
      if(focusPeak&&page==='analysis')requestAnimationFrame(()=>el('analysis')?.querySelector('[data-cma=loss]')?.scrollIntoView({block:'start'}));
      focusPeak=false;
      if(first&&page==='studio'&&!reduced.matches)play();
    },
    destroy() {
      stop();reduced.removeEventListener('change',motionChanged);
      analysis.destroy();scenes.destroy();root.replaceChildren();
    }
  };
}
