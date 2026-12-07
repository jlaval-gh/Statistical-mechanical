import {fit} from './simulation.mjs';

export function ensembleDefaults(comparison, model) {
  const largest = comparison.curves.at(-1);
  const end = largest.points.at(-1)[0];
  return {
    mode: 'raw', length: largest.length,
    growthFrom: 4, growthTo: Math.max(12, Math.min(64, largest.length / 4)),
    tailFrom: Math.floor(end / 4), tailTo: end, fraction: .8,
    alpha: .5, z: model === 'relaxation' ? 2 : 1.5
  };
}

function lateWidth(curve, settings) {
  const {tailFrom, tailTo, fraction} = settings;
  const points = curve.points;
  const tail = points.filter(([t, w]) => t >= tailFrom && t <= tailTo && w > 0);
  const result = {length: curve.length, width: null, slope: null, cross: null, status: 'Insufficient late window'};
  if (tail.length < 4 || tail.at(-1)[0] / tail[0][0] < 2) return result;
  result.width = Math.sqrt(tail.reduce((total, [, w]) => total + w ** 2, 0) / tail.length);
  result.slope = fit(tail, tailFrom, tailTo)?.slope ?? 0;
  if (Math.abs(result.slope) > .12) {
    result.status = 'Late window still drifting';
    return result;
  }
  const target = result.width * fraction;
  result.status = 'Crossing unresolved';
  // Interpolate a sustained crossing in log time and log width. Require the
  // preceding value below target and a second successive value above it.
  for (let i = 1; i < points.length - 1; i++) {
    const [before, low] = points[i - 1], [after, high] = points[i];
    if (after >= tail[0][0]) break;
    if (!(low > 0 && low < target && high >= target && points[i + 1][1] >= target)) continue;
    result.cross = before * (after / before) ** (Math.log(target / low) / Math.log(high / low));
    result.status = 'Usable';
    break;
  }
  return result;
}

export function measureEnsemble(comparison, model, settings) {
  const {curves} = comparison;
  const random = model === 'random';
  const tails = random ? [] : curves.map(curve => lateWidth(curve, settings));
  const growth = curves.find(curve => curve.length === settings.length);
  const beta = fit(growth.points, settings.growthFrom, settings.growthTo);
  const usable = tails.filter(t => t.slope !== null && Math.abs(t.slope) <= .12);
  const widths = usable.map(t => [t.length, t.width]);
  const times = usable.filter(t => t.cross !== null).map(t => [t.length, t.cross]);
  const alpha = fit(widths, 0, Infinity);
  const z = fit(times, 0, Infinity);
  let growthStatus = 'Pre-saturation window';
  if (!beta) growthStatus = 'Need three positive changing data points';
  else if (beta.slope <= 0 || beta.hi / beta.lo < 2 || beta.r2 < .85) growthStatus = 'Weak growth interval';
  else if (!random) {
    const crossover = tails.find(t => t.length === growth.length)?.cross;
    if (!crossover) growthStatus = 'Crossover unresolved for this length';
    else if (settings.growthTo >= crossover) growthStatus = 'Growth window overlaps crossover';
  } else growthStatus = 'Independent-column growth';
  return {tails, growth, beta, growthStatus, alpha, z, widths, times};
}

export function appendEnsembleExport(rows, add, comparison, model) {
  const s = comparison.settings ?? ensembleDefaults(comparison, model);
  const m = measureEnsemble(comparison, model, s);
  const oldCount = rows.length;
  const header = ['runs_per_length', 'growth_L', 'growth_from', 'growth_to', 'plateau_from', 'plateau_to',
    'crossover_fraction', 'collapse_alpha', 'collapse_z', 'growth_window_status', 'plateau_status'];
  rows[0].push(...header);
  for (const row of rows.slice(1)) row.push(...header.map(() => ''));
  for (const curve of comparison.curves) {
    add('ensemble_rms_width_L' + curve.length, curve.points, curve === m.growth ? m.beta : null);
  }
  add('ensemble_plateau_width_vs_L', m.widths, m.alpha);
  add('ensemble_crossover_time_vs_L', m.times, m.z);
  const perLength = new Map();
  for (const tail of m.tails) {
    const index = rows.length;
    add('ensemble_plateau_diagnostic', [[tail.length, tail.slope ?? '']]);
    perLength.set(index, tail.status);
  }
  const correlated = model !== 'random';
  for (let i = oldCount; i < rows.length; i++) {
    rows[i].push(comparison.runs, s.length, s.growthFrom, s.growthTo,
      correlated ? s.tailFrom : '', correlated ? s.tailTo : '', correlated ? s.fraction : '',
      correlated ? s.alpha : '', correlated ? s.z : '', m.growthStatus, perLength.get(i) ?? '');
  }
}
