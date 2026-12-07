import {drawPlot, fmt} from './charts.mjs';
import {ensembleDefaults, measureEnsemble} from './ensemble-fits.mjs';

const colors = ['#117d71', '#416cad', '#b5663d'];
const views = {raw: 'Original axes', scaled: 'Scaled axes', beta: 'Growth fit β', alpha: 'Roughness fit α', z: 'Crossover fit z'};

function numberInput(key, label, value, min, max, step = 'any') {
  return '<label>' + label + '<input type="number" required data-setting="' + key + '" value="' + value +
    '" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
}

function fitResult(label, fit, status) {
  return '<div><strong>' + label + '</strong> <b>' + (fit ? fmt(fit.slope) : '—') + '</b><small>' +
    (fit ? fit.n + ' points · R² ' + fit.r2.toFixed(3) + '<br>' : '') + status + '</small></div>';
}

export function renderEnsemble(host, comparison, model) {
  const random = model === 'random';
  const s = comparison.settings ??= ensembleDefaults(comparison, model);
  const maxTime = comparison.curves.at(-1).points.at(-1)[0];
  const curveView = s.mode === 'raw' || s.mode === 'scaled';
  if (!host.querySelector('[data-ensemble-view]')) {
    const modes = Object.entries(views).filter(([mode]) => !random || ['raw', 'beta'].includes(mode));
    host.innerHTML = '<section class="panel ensemble-card" data-ensemble-view><div><h3>Finite-size comparison</h3>' +
      '<select aria-label="Comparison axes or fit" id="scaling-mode">' + modes.map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('') +
      '</select></div><p data-plot-note></p><div class="ensemble-inputs" data-collapse>' +
      numberInput('alpha', 'Collapse α', s.alpha, 0, 3) + numberInput('z', 'Collapse z', s.z, .01, 6) +
      '</div><svg id="ensemble-plot" class="plot" role="img"></svg><div class="compare-legend"></div>' +
      '<h3 class="ensemble-subhead">Measured exponents</h3><div class="ensemble-readings"></div>' +
      '<details class="ensemble-settings"><summary>Fit windows and measurements</summary>' +
      '<div class="ensemble-inputs"><label>Growth curve<select data-setting="length">' +
      comparison.curves.map(c => '<option value="' + c.length + '"' + (c.length === s.length ? ' selected' : '') + '>L = ' + c.length + '</option>').join('') +
      '</select></label>' + numberInput('growthFrom', 'Growth from t', s.growthFrom, 1, maxTime) +
      numberInput('growthTo', 'Growth to t', s.growthTo, 1, maxTime) + '</div>' +
      (random ? '<p>Independent columns keep roughening. Estimate β from the time series.</p>' :
        '<div class="ensemble-inputs">' + numberInput('tailFrom', 'Plateau from t', s.tailFrom, 1, maxTime) +
        numberInput('tailTo', 'Plateau to t', s.tailTo, 1, maxTime) +
        numberInput('fraction', 'Crossover fraction', s.fraction, .1, .95, '.01') +
        '</div><p>Estimate Wₛ from the RMS of widths in the late window. The plateau screen needs four samples spanning a doubling of time, with |log–log slope| ≤ 0.12. The crossover time is the first interpolated crossing of the chosen fraction of Wₛ sustained for two samples before the late window.</p>' +
        '<div class="ensemble-table"><table><thead><tr><th>Length</th><th>Late W</th><th>Late slope</th><th>Crossover t</th><th>Window check</th></tr></thead><tbody></tbody></table></div>') +
      '<p>Repeat with a different seed and move the fit windows to check sensitivity. Points along one time series are correlated.</p>' +
      '</details></section>';
    host.querySelector('#scaling-mode').onchange = e => {
      s.mode = e.target.value;
      renderEnsemble(host, comparison, model);
    };
    for (const input of host.querySelectorAll('[data-setting]')) {
      input.onchange = () => {
        if (!input.reportValidity()) return;
        s[input.dataset.setting] = Number(input.value);
        renderEnsemble(host, comparison, model);
      };
    }
  }
  const m = measureEnsemble(comparison, model, s);
  const q = selector => host.querySelector(selector);
  q('[data-collapse]').hidden = s.mode !== 'scaled';
  q('#scaling-mode').value = s.mode;
  const correlationStatus = pairs => pairs.length < 3 ? 'Need three resolved lengths' : 'Three finite system sizes';
  q('.ensemble-readings').innerHTML = fitResult('Growth β', m.beta, m.growthStatus) +
    (random ? '' : fitResult('Roughness α', m.alpha, correlationStatus(m.widths)) +
      fitResult('Dynamic z', m.z, correlationStatus(m.times)));
  if (!random) q('tbody').innerHTML = m.tails.map(t =>
    '<tr><td>' + t.length + '</td><td>' + fmt(t.width) + '</td><td>' + fmt(t.slope) + '</td><td>' + fmt(t.cross) +
    '</td><td>' + t.status + '</td></tr>').join('');
  let lines, axes, regression = null, note;
  if (curveView) {
    const scaled = s.mode === 'scaled';
    note = 'RMS width across ' + comparison.runs + ' independent runs per length, from the initial profile to ' +
      maxTime.toLocaleString('en-US') + ' steps.' + (scaled ? ' Adjust α and z to compare curve collapse.' : '');
    axes = {x: scaled ? 'Scaled time, t / Lᶻ' : 'Elapsed time, t (steps)', y: scaled ? 'Scaled width, W / Lᵅ' : 'Ensemble width, W'};
    lines = comparison.curves.map((c, i) => ({color: colors[i], points: scaled ? c.points.map(([t, w]) => [t / c.length ** s.z, w / c.length ** s.alpha]) : c.points}));
  } else if (s.mode === 'beta') {
    note = 'Fit the growth of W(t) before saturation for L = ' + s.length + '. Adjust the interval under Fit windows and measurements.';
    axes = {x: 'Elapsed time, t (steps)', y: 'Ensemble width, W'};
    lines = [{color: colors[0], points: m.growth.points}];
    regression = m.beta;
  } else {
    const roughness = s.mode === 'alpha';
    axes = {x: 'System length, L', y: roughness ? 'Plateau width, Wₛ' : 'Crossover time, tₓ'};
    lines = [{color: colors[0], points: roughness ? m.widths : m.times}];
    regression = roughness ? m.alpha : m.z;
    note = roughness ? 'Fit the plateau width against system length to estimate α.' : 'Fit the measured crossover time against system length to estimate z.';
    if (!regression) note += ' Inspect the late-window checks or run a longer comparison.';
  }
  q('[data-plot-note]').textContent = note;
  q('.compare-legend').innerHTML = curveView ? comparison.curves.map((c, i) => '<span style="--line:' + colors[i] + '">L = ' + c.length + '</span>').join('') : '';
  const plot = q('#ensemble-plot');
  plot.hidden = lines.every(l => !l.points.length);
  if (!plot.hidden) drawPlot(plot, lines, axes, regression);
}
