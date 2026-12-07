import {drawPlot, fmt} from './charts.mjs';
import {branchingPresets} from './cascade-models.mjs';
import {experimentMetrics, estimateExponent} from './cascade-statistics.mjs';

const styleUrl = new URL('./cascade-experiments.css', import.meta.url).href;
function loadStyles() {
  if ([...document.styleSheets].some(sheet => sheet.href === styleUrl)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = styleUrl;
  document.head.append(link);
}

const options = (values, selected) => values.map(n => '<option' + (n === selected ? ' selected' : '') + '>' + n + '</option>').join('');
const integer = n => n.toLocaleString('en-US');

export function mountCascadeExperiments(container, {subject, preset = 'bridge'}) {
  if (!experimentMetrics[subject]) throw new Error('Unknown experiment subject.');
  loadStyles();
  const soc = subject === 'soc', metrics = experimentMetrics[subject];
  const source = soc
    ? '<a href="https://arxiv.org/abs/1106.0406" target="_blank" rel="noopener">Huynh, Pruessner &amp; Chew on Manna scaling ↗</a>'
    : '<a href="https://doi.org/10.1103/PhysRevE.91.042122" target="_blank" rel="noopener">Garcia-Millan, Font-Clos &amp; Corral on branching survival ↗</a>';
  const protocol = soc
    ? 'Compare five open square lattices. Each replicate starts empty and discards the selected number of warm-up drives before measurement. Each new grain lands after the previous avalanche has settled.'
    : 'At mean offspring m = 1, compare trees at four depths. At depth 128, sweep six means on each side of m = 1 to measure subcritical growth scales and supercritical survival.';
  const section = document.createElement('section');
  section.className = 'panel cascade-experiments';
  section.innerHTML = '<h2>Critical exponent experiments</h2><p class="ce-protocol">' + protocol + '</p>' +
    '<form class="ce-setup"><label>' + (soc ? 'Drives' : 'Trials') + ' per setting<select name="trials">' + options([256, 1024, 2048], 1024) + '</select></label>' +
    '<label>Independent replicates<select name="replicates">' + options([2, 4, 8], 4) + '</select></label>' +
    '<label>' + (soc ? 'Lattice widths' : 'Critical tree depths') + '<select name="scale"><option value="1">' + (soc ? '8, 12, 16, 24, 32' : '8, 16, 32, 64') + '</option><option value="2">' + (soc ? '16, 24, 32, 48, 64' : '16, 32, 64, 128') + '</option></select></label>' +
    '<label>Seed<input name="seed" type="number" min="0" max="4294967295" step="1" value="42" required></label>' +
    (soc ? '<label>Warm-up drives per site<select name="warmup">' + options([2, 4, 8], 4) + '</select></label>' : '') +
    '<button class="primary" type="submit">Run experiments</button></form>' +
    '<p class="ce-status" role="status">Choose a measurement below, then run the ensemble.</p>' +
    '<div class="ce-analysis"><div class="ce-measure"><label>Measurement<select name="metric">' +
    Object.entries(metrics).map(([id, m]) => '<option value="' + id + '">' + m.name + ' · ' + m.symbol + '</option>').join('') +
    '</select></label><p class="ce-help"></p></div><div class="ce-estimate" hidden><span>Measured exponent</span><strong></strong><small></small></div></div>' +
    '<div class="ce-chart" hidden><svg class="plot" role="img"></svg>' +
    '<div class="ce-fit"><label>Fit from<input name="lo" type="number" step="any" min="0"></label><label>Fit to<input name="hi" type="number" step="any" min="0"></label>' +
    '<label class="ce-check"><input name="showReps" type="checkbox">Show replicates</label><button class="secondary ce-export" type="button">Download observations</button></div></div>' +
    '<details class="ce-notes"><summary>Fit method and reference</summary><p class="ce-reference"></p><p>Fit a straight line in log coordinates over at least three plotted points. The pooled estimate uses all replicates. The reported spread is the sample standard deviation of the separate replicate estimates. Moving the fit window reveals sensitivity to small events and finite-size cutoffs.</p>' +
    '<p>' + (soc ? 'Distribution and conditional curves use the largest pile. Compare burn-in settings for transient effects. Consecutive drives in a pile can be correlated.' : 'Distribution, activity and conditional curves use the deepest critical trees. The size tail stops at the smallest censored size when a tree reaches the boundary. Only completed trees contribute to size at fixed duration.') + '</p><p>' + source + '</p></details>';
  container.append(section);
  const $ = selector => section.querySelector(selector);
  const form = $('form'), status = $('.ce-status'), submit = form.querySelector('button');
  const metricSelect = $('[name=metric]'), low = $('[name=lo]'), high = $('[name=hi]');
  let worker, running = false, result, config;

  function description() {
    const metric = metrics[metricSelect.value];
    $('.ce-help').textContent = metric.help;
    $('.ce-reference').textContent = metric.reference;
  }
  function resetRange() {
    const id = metricSelect.value, points = result?.summary[id].points;
    if (!points?.length) return;
    const [min, max] = metrics[id].range ?? [points[0][0], points.at(-1)[0]];
    low.value = String(Math.max(points[0][0], min));
    high.value = String(Math.min(points.at(-1)[0], max));
  }
  function render() {
    if (!result) return;
    const id = metricSelect.value, metric = metrics[id], curves = result.summary[id];
    const estimate = estimateExponent(curves, metric, low.valueAsNumber, high.valueAsNumber);
    const chart = $('.ce-chart');
    chart.hidden = false;
    const series = $('[name=showReps]').checked ? curves.replicates.map(points => ({points, color: '#99aeb6'})) : [];
    series.push({points: curves.points, color: '#137663'});
    drawPlot(chart.querySelector('svg'), series, metric, estimate?.line);
    if (!curves.points.length) chart.querySelector('svg').innerHTML = '<text x="50%" y="50%" text-anchor="middle">More samples are needed for this curve.</text>';
    const readout = $('.ce-estimate');
    readout.hidden = false;
    readout.querySelector('strong').textContent = metric.symbol + ' = ' + (estimate ? fmt(estimate.value) : '—');
    readout.querySelector('small').textContent = estimate
      ? estimate.line.n + ' fit points · replicate SD ' + fmt(estimate.sd ?? NaN) + ' (' + estimate.count + '/' + config.replicates + ' fits)'
      : 'Select at least three distinct positive points.';
  }
  function stop() {
    if (worker) worker.terminate();
    worker = null; running = false; submit.textContent = 'Run experiments';
  }
  function fail(message) {
    stop();
    status.textContent = 'Experiment stopped. ' + message;
  }
  function receive({data}) {
    if (data.type === 'error') return fail(data.message);
    if (data.type === 'progress') {
      status.textContent = 'Sampling condition ' + data.done + ' of ' + data.total + '…';
    } else if (data.type === 'complete') {
      result = data;
      running = false; submit.textContent = 'Run experiments';
      const details = soc
        ? integer(data.active) + ' of ' + integer(data.selected) + ' drives toppled at L = ' + (32 * config.scale) + '.'
        : integer(data.censored) + ' of ' + integer(data.selected) + ' critical trials reached generation ' + (64 * config.scale) + '.';
      status.textContent = integer(data.count) + (soc ? ' recorded drives' : ' trials for ' + branchingPresets[preset].name.toLowerCase()) +
        ' · ' + config.replicates + ' replicates · seed ' + config.seed + '. ' + details;
      resetRange(); render();
    } else if (data.type === 'export') {
      const url = URL.createObjectURL(data.blob), a = document.createElement('a');
      a.href = url; a.download = subject + '-' + (soc ? 'manna' : preset) + '-seed-' + config.seed + '.csv';
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('.ce-export').disabled = false;
    }
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (running) {
      stop(); status.textContent = 'Sampling cancelled.'; return;
    }
    stop(); result = null;
    $('.ce-chart').hidden = true; $('.ce-estimate').hidden = true; $('.ce-export').disabled = false;
    config = {subject, preset, scale: +form.elements.scale.value, seed: +form.elements.seed.value, trials: +form.elements.trials.value,
      replicates: +form.elements.replicates.value, warmup: soc ? +form.elements.warmup.value : 0};
    try {
      worker = new Worker(new URL('./cascade-experiments-worker.mjs', import.meta.url), {type: 'module'});
      worker.onmessage = receive;
      worker.onerror = e => fail(e.message || 'The worker could not start.');
      running = true; submit.textContent = 'Cancel experiments';
      status.textContent = soc ? 'Warming up the first sandpile…' : 'Sampling branching trees…';
      worker.postMessage({type: 'run', config});
    } catch (e) { fail(e.message); }
  });
  metricSelect.addEventListener('change', () => { description(); resetRange(); render(); });
  for (const el of [low, high, $('[name=showReps]')]) el.addEventListener('input', render);
  $('.ce-export').addEventListener('click', () => {
    if (!result || !worker) return;
    $('.ce-export').disabled = true;
    worker.postMessage({type: 'export'});
  });
  const observer = new ResizeObserver(render);
  observer.observe(section); description();
  return () => { observer.disconnect(); stop(); section.remove(); };
}
