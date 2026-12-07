import {cityLossSweep, sampleCityCycle} from './city-memory-model.mjs';

const loading = '#087c70', unloading = '#a55030', equilibrium = '#495d67';
const grid = '#dce6e5', envelope = '#849398';
const fmt = (v, digits = 3) => Number(v).toFixed(digits);
const percent = n => fmt(n * 100, 1) + '%';
const scale = (a, b, c, d) => n => c + (n - a) / (b - a) * (d - c);

function pathFrom(points, x, y) {
  return points.map((p, i) => (i ? 'L' : 'M') + x(p).toFixed(2) + ' ' + y(p).toFixed(2)).join(' ');
}

function stroke(d, color, width = 2, dash = '') {
  return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
    '" stroke-dasharray="' + dash + '" stroke-linejoin="round" stroke-linecap="round"/>';
}

function chartFrame(svg, xDomain, yDomain, xTicks, yTicks, xLabel, yLabel, logX = false) {
  const width = Math.max(220, Math.round(svg.clientWidth || 480)), height = 235;
  const left = 36, right = width - 13, top = 30, bottom = height - 43;
  const scaledX = logX ? v => Math.log10(v) : v => v;
  const xLinear = scale(scaledX(xDomain[0]), scaledX(xDomain[1]), left, right);
  const x = v => xLinear(scaledX(v)), y = scale(...yDomain, bottom, top);
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  let axes = '';
  for (const t of yTicks) {
    axes += '<path d="M' + left + ' ' + y(t) + 'H' + right + '" stroke="' + grid + '"/>' +
      '<text x="' + (left - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + t + '</text>';
  }
  for (const t of xTicks) {
    axes += '<path d="M' + x(t) + ' ' + bottom + 'v4" stroke="' + envelope + '"/>' +
      '<text x="' + x(t) + '" y="' + (bottom + 19) + '" text-anchor="middle">' + t + '</text>';
  }
  axes += '<text x="' + left + '" y="16">' + yLabel + '</text><text x="' + ((left + right) / 2) +
    '" y="' + (height - 4) + '" text-anchor="middle">' + xLabel + '</text>';
  return {x, y, axes, left, right, top, bottom};
}

function arrow(samples, x, y, fraction, color) {
  const i = Math.floor((samples.length - 1) * fraction);
  const p = samples[i], n = samples[i+1], xx = x(p.q), yy = y(p.flow);
  const angle = Math.atan2(y(n.flow) - yy, x(n.q) - xx) * 180 / Math.PI;
  return '<path d="M-4 -3 2 0 -4 3" fill="none" stroke="' + color + '" stroke-width="2" transform="translate(' +
    xx + ' ' + yy + ') rotate(' + angle + ')"/>';
}

function saveCsv(name, rows) {
  const blob = new Blob([rows.map(r => r.join(',')).join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function legend(color, title, dash = '') {
  return '<span><i style="--line:' + color + ';border-top-style:' + (dash || 'solid') + '"></i>' + title + '</span>';
}

export function mountCityAnalysis(root, {onPhase, onDe} = {}) {
  const panel = document.createElement('div');
  panel.className = 'city-analysis';
  panel.innerHTML = `<section class="panel cma-panel">
    <h2>Throughput around the rush-hour cycle</h2>
    <p class="cma-intro">Follow the solid dot. The two branches compare how many trips finish per unit time at the same accumulation.</p>
    <div class="cma-layout">
      <div><svg data-cma="mfd" class="cma-plot" role="img" aria-label="Completion rate versus accumulation on loading and unloading"></svg>
      <div class="cma-legend">${legend(loading,'Loading →')}${legend(unloading,'← Unloading')}${legend(equilibrium,'Equilibrium','dashed')}${legend(envelope,'Unblocked capacity','dotted')}</div></div>
      <aside class="cma-read"><h3>At the same accumulation</h3>
        <p>Q/Qⱼ = <b data-cma="q"></b></p>
        <table><thead><tr><th scope="col">Pass</th><th scope="col">Blocked</th><th scope="col">Completion rate</th></tr></thead>
        <tbody><tr><th scope="row">Loading</th><td data-cma="loadPhi"></td><td data-cma="loadFlow"></td></tr>
        <tr><th scope="row">Unloading</th><td data-cma="unloadPhi"></td><td data-cma="unloadFlow"></td></tr></tbody></table>
        <p class="cma-gap">Throughput gap <b data-cma="gap"></b></p>
      </aside>
    </div>
    <details class="cma-notes"><summary>How to read the loop</summary><p>Loading goes from left to right and unloading returns to the left. The hollow dot shows the other pass at the current accumulation. The colored area integrates the difference between the two completion rates over Q. Both passes begin or end at Q/Qⱼ = 0.08, where blocked capacity can take time to recover after the return.</p><p>Qⱼ is jam accumulation and t<sub>f</sub> is free-flow travel time. Completion rates are in units of Qⱼ/t<sub>f</sub>. The area measures hysteretic throughput dissipation in the completion-rate diagram.</p></details>
    <div class="cma-export" data-cma="cycleExportWrap"><button type="button" class="secondary" data-cma="exportCycle">Download cycle CSV</button></div>
  </section>
  <section class="panel cma-panel" data-cma="loss"><h2>Where does the loop open widest?</h2>
    <p class="cma-intro">Keep the memory time fixed and vary the rush-hour ramp. Each point measures the throughput loop for one complete loading and unloading cycle.</p>
    <div class="cma-layout"><div><svg data-cma="sweep" class="cma-plot" role="img" aria-label="Normalized loop area versus Deborah number on a logarithmic horizontal scale"></svg>
    <div class="cma-legend">${legend(loading,'Model sweep')}${legend(unloading,'Slow-ramp limit 2 De','dashed')}<span>◆ Peak</span><span>● Current cycle</span><span>○ Sample</span></div></div>
    <aside class="cma-read"><h3>Inspect a ramp</h3>
      <label class="cma-probe">Sweep sample <output data-cma="sampleNumber"></output><input data-cma="sample" type="range" min="0" step="1"></label>
      <dl class="cma-sample-readings"><div><dt>Deborah number</dt><dd data-cma="probeDe"></dd></div><div><dt>One ramp, t<sub>ramp</sub>/t<sub>f</sub></dt><dd data-cma="probeRamp"></dd></div><div><dt>Loop area, A/I₀</dt><dd data-cma="probeArea"></dd></div></dl>
      <p class="cma-gap">Current cycle <b data-cma="currentArea"></b></p><button type="button" class="secondary cma-use" data-cma="apply">Use this rate</button></aside></div>
      <p class="cma-result" data-cma="peakNote"></p>
      <details class="cma-notes"><summary>Ramp protocol and limits</summary><p>Start each cycle in equilibrium at Q/Qⱼ = 0.08, ramp to 0.78, then return at the same speed. The sweep uses τ<sub>c</sub> = 2 t<sub>f</sub>. Its horizontal axis is logarithmic. The memoryless control, De = 0, has zero area.</p><p>At small De, blocked capacity follows equilibrium and A/I₀ approaches 2 De. At large De, little microstructure can develop during the pulse and area falls as 1/De. I₀ = ΔQ ∫ ℱ(Q) φ′<sub>eq</sub>(Q) dQ sets the area scale.</p></details>
      <div class="cma-export"><button type="button" class="secondary" data-cma="exportSweep">Download sweep CSV</button></div>
  </section>`;
  root.append(panel);
  const el = Object.fromEntries(Array.from(panel.querySelectorAll('[data-cma]'), n => [n.dataset.cma, n]));
  let cycle, state, mfdFrame, sweep, sweepFrame, page = 'studio', probe = 0;

  function drawMfd() {
    if (!cycle || !el.mfd.clientWidth) return;
    mfdFrame = chartFrame(el.mfd, [.04,.82], [0,.27], [.1,.3,.5,.7], [0,.05,.1,.15,.2,.25],
      'Accumulation  Q/Qⱼ', 'Completion rate  μt<tspan baseline-shift="sub" font-size="9">f</tspan>/Qⱼ');
    const {x,y,axes} = mfdFrame, {samples} = cycle;
    const turn = Math.floor((samples.length - 1) / 2);
    const up = samples.slice(0, turn + 1), down = samples.slice(turn);
    const q = p => x(p.q), flow = p => y(p.flow);
    const path = pathFrom(samples, q, flow);
    el.mfd.innerHTML = axes + '<path d="' + path + 'Z" fill="#e4f1ed"/>' +
      stroke(pathFrom(up, q, p => y(p.envelope)), envelope, 1.6, '2 4') +
      stroke(pathFrom(up, q, p => y(p.eqFlow)), equilibrium, 1.6, '6 4') +
      stroke(pathFrom(up,q,flow),loading,2.5) + stroke(pathFrom(down,q,flow),unloading,2.5) +
      arrow(up,x,y,.42,loading) + arrow(down,x,y,.4,unloading) +
      '<line data-join stroke="#536d73" stroke-dasharray="3 3"/><circle data-peer r="4.5" fill="white" stroke="#263a40" stroke-width="1.8"/><circle data-now r="5" fill="#20373a" stroke="white" stroke-width="1.6"/>';
    updateProbe();
  }

  function updateProbe() {
    if (!state || !cycle || !mfdFrame) return;
    const peer = sampleCityCycle(cycle, 2 - state.phase);
    const up = state.branch === 'loading' ? state : peer, down = state.branch === 'unloading' ? state : peer;
    const {x,y} = mfdFrame, xx = x(state.q);
    for (const [attr, point] of [['data-now',state],['data-peer',peer]]) {
      const marker = el.mfd.querySelector('[' + attr + ']');
      marker.setAttribute('cx',xx); marker.setAttribute('cy',y(point.flow));
    }
    const join = el.mfd.querySelector('[data-join]');
    join.setAttribute('x1',xx); join.setAttribute('x2',xx);
    join.setAttribute('y1',y(up.flow)); join.setAttribute('y2',y(down.flow));
    el.q.textContent = fmt(state.q); el.loadPhi.textContent = percent(up.phi); el.unloadPhi.textContent = percent(down.phi);
    el.loadFlow.textContent = fmt(up.flow); el.unloadFlow.textContent = fmt(down.flow);
    el.gap.textContent = fmt(up.flow - down.flow,4);
  }

  function initSweep() {
    if (sweep) return;
    sweep = cityLossSweep();
    probe = sweep.points.reduce((best,p,i) => p.normalizedArea > sweep.points[best].normalizedArea ? i : best, 0);
    el.sample.max = sweep.points.length - 1;
    el.sample.value = probe;
    el.peakNote.textContent = 'For this ramp and blocking law, the modeled loss peaks near De = ' + fmt(sweep.peak.de,2) +
      ', with A/I₀ ≈ ' + fmt(sweep.peak.normalizedArea,3) + '. Both faster and slower ramps enclose less area.';
  }

  function updateSweepProbe() {
    const p = sweep.points[probe];
    el.sampleNumber.textContent = (probe + 1) + ' of ' + sweep.points.length;
    el.sample.style.setProperty('--progress', (100 * probe / (sweep.points.length-1)) + '%');
    el.probeDe.textContent = fmt(p.de); el.probeRamp.textContent = fmt(2/p.de,2); el.probeArea.textContent = fmt(p.normalizedArea,4);
    if (!sweepFrame) return;
    const m = el.sweep.querySelector('[data-sweep-probe]');
    m.setAttribute('cx',sweepFrame.x(p.de)); m.setAttribute('cy',sweepFrame.y(p.normalizedArea));
  }

  function drawSweep() {
    if (!cycle || page !== 'analysis' || !el.sweep.clientWidth) return;
    initSweep();
    const points = sweep.points, peak = sweep.peak;
    const lo = Math.min(.01, points[0].de, cycle.de || Infinity), hi = Math.max(20, points.at(-1).de, cycle.de);
    const ticks = [];
    for (let power = Math.ceil(Math.log10(lo)); power <= Math.floor(Math.log10(hi)); power++) ticks.push(10**power);
    sweepFrame = chartFrame(el.sweep,[lo,hi],[0,.48],ticks,[0,.1,.2,.3,.4],
      'Deborah number  De = τ<tspan baseline-shift="sub" font-size="9">c</tspan>/t<tspan baseline-shift="sub" font-size="9">ramp</tspan>', 'Normalized loop area  A/I₀', true);
    const {x,y,axes} = sweepFrame;
    const xp = x(peak.de), yp = y(peak.normalizedArea);
    el.sweep.innerHTML = axes + stroke(pathFrom(points,p=>x(p.de),p=>y(p.normalizedArea)),loading,2.5) +
      stroke(pathFrom(points.filter(p=>p.de<=.1),p=>x(p.de),p=>y(2*p.de)),unloading,1.7,'4 4') +
      '<path d="M'+xp+' '+(yp-5)+'l5 5 -5 5 -5 -5z" fill="'+unloading+'" stroke="white"/>' +
      (cycle.de > 0 ? '<circle cx="'+x(cycle.de)+'" cy="'+y(cycle.normalizedArea)+'" r="4" fill="#20373a" stroke="white" stroke-width="1"/>' : '') +
      '<circle data-sweep-probe r="7" stroke="#213b42" stroke-width="1.4" fill="none"/>';
    el.currentArea.textContent = 'De = ' + fmt(cycle.de) + ' · A/I₀ = ' + fmt(cycle.normalizedArea,4);
    updateSweepProbe();
  }

  el.apply.hidden = typeof onDe !== 'function';
  el.apply.onclick = () => { if (sweep && onDe) onDe(sweep.points[probe].de); };
  el.sample.oninput = () => { probe = Number(el.sample.value); updateSweepProbe(); };
  if (typeof onPhase === 'function') {
    el.mfd.setAttribute('tabindex','0');
    el.mfd.setAttribute('aria-label','Completion rate versus accumulation. Click a branch to inspect. Use the left and right arrow keys to step through the cycle.');
    el.mfd.classList.add('cma-scrubbable');
    el.mfd.onclick = e => {
      if (!mfdFrame || !cycle) return;
      const {left,right,y} = mfdFrame, rect = el.mfd.getBoundingClientRect();
      const q = .04 + (e.clientX-rect.left-left) / (right-left) * .78;
      const upPhase = Math.max(0,Math.min(1,(q - cycle.samples[0].q) /
        (cycle.samples[cycle.steps].q - cycle.samples[0].q)));
      const up = sampleCityCycle(cycle,upPhase), down = sampleCityCycle(cycle,2-upPhase);
      const yy = e.clientY - rect.top;
      onPhase(Math.abs(yy-y(up.flow)) <= Math.abs(yy-y(down.flow)) ? upPhase : 2-upPhase);
    };
    el.mfd.onkeydown = e => {
      if (!state || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault(); onPhase(Math.max(0,Math.min(2,state.phase + (e.key === 'ArrowLeft' ? -.025 : .025))));
    };
  }
  el.exportCycle.onclick = () => {
    if (!cycle) return;
    const rows = [['tau_c_over_tf','one_ramp_over_tf','De','time_over_tf','phase','branch','Q_over_Qj','phi_eq','phi','unblocked_rate_tf_over_Qj','equilibrium_rate_tf_over_Qj','completion_rate_tf_over_Qj','loop_area_normalized_coordinates','I0','area_over_I0']];
    for (const p of cycle.samples) rows.push([cycle.tau,cycle.ramp,cycle.de,p.t,p.phase,p.branch,p.q,p.phiEq,p.phi,p.envelope,p.eqFlow,p.flow,cycle.area,cycle.i0,cycle.normalizedArea]);
    saveCsv('city-memory-cycle.csv',rows);
  };
  el.exportSweep.onclick = () => {
    initSweep();
    const rows = [['tau_c_over_tf','one_ramp_over_tf','De','loop_area_normalized_coordinates','I0','area_over_I0']];
    for (const p of sweep.points) rows.push([2,2/p.de,p.de,p.normalizedArea*cycle.i0,cycle.i0,p.normalizedArea]);
    saveCsv('city-memory-loss-sweep.csv',rows);
  };

  const observer = new ResizeObserver(() => { drawMfd(); drawSweep(); });
  observer.observe(el.mfd); observer.observe(el.sweep);
  function view(id) {
    page=id; panel.hidden=id==='guide'; el.loss.hidden=el.cycleExportWrap.hidden=id!=='analysis';
    if (id !== 'guide') { drawMfd(); drawSweep(); }
  }
  view('studio');
  return {
    update(nextCycle,nextState) {
      const changed = nextCycle !== cycle; cycle = nextCycle; state = nextState;
      if (page === 'guide') return;
      if (changed) { drawMfd(); drawSweep(); } else updateProbe();
    },
    view,
    destroy() { observer.disconnect(); panel.remove(); }
  };
}
