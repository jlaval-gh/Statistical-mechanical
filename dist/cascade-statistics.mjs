import {fit} from './simulation.mjs';

// Points are [x, y]. Each curve uses one population of runs; replicate curves
// use exactly the same estimator as the pooled curve.
const identity = x => x;
const negate = x => -x;
const densityExponent = x => 1 - x;

function tail(key, name, symbol, x, reference, range) {
  return {kind: 'tail', key, name, symbol, x, y: 'Fraction at or above x', reference, range, transform: densityExponent,
    help: 'Among events with activity, count the fraction reaching each threshold. The density exponent equals one minus the log–log slope of the cumulative tail. Thresholds require five surviving events.'};
}

function moment(key, name, symbol, y, reference, power = 1) {
  return {kind: 'moment', series: 'size', key, power, name, symbol, x: 'Lattice width, L (sites)', y, reference, transform: identity,
    help: 'At each lattice width, divide the second moment by the first. This characteristic cutoff grows as a power of L under simple finite-size scaling. Large avalanches carry considerable weight.'};
}

const sizeDuration = {kind: 'conditional', xKey: 'duration', yKey: 'size', symbol: 'χ', name: 'Size at fixed duration', x: 'Duration, T', y: 'Mean size, ⟨S | T⟩', transform: identity,
  help: 'Group completed avalanches into logarithmic duration bins. Each point gives the mean duration and mean size of a bin with at least five events.'};

export const experimentMetrics = {
  branching: {
    size: tail('size', 'Cascade size distribution', 'τₛ', 'Affected units, S', 'Critical branching predicts τₛ = 1.5.', [4, 128]),
    duration: tail('duration', 'Cascade duration distribution', 'τₜ', 'Occupied generations, T', 'Critical branching predicts τₜ = 2.', [10, 54]),
    survival: {kind: 'survival', name: 'Survival by generation', symbol: 'δ', x: 'Generation, g', y: 'Survival probability, P(Zg > 0)', range: [10, 54], transform: negate,
      help: 'Divide the number of trials reaching generation g by all seeded trials. The root occupies generation zero. The survival exponent is the negative log–log slope.', reference: 'Finite-variance critical branching predicts δ = 1.'},
    activity: {kind: 'activity', name: 'Activity by generation', symbol: 'θ', x: 'Generation, g', y: 'Mean active units, ⟨Zg⟩', range: [3, 24], transform: identity,
      help: 'Average the active generation across all trials, with zeros after extinction. A flat mean has slope zero even as the fraction of surviving trials falls.', reference: 'At criticality, ⟨Zg⟩ = 1 and θ = 0.'},
    massTime: {...sizeDuration, range: [8, 52], reference: 'Critical branching predicts χ = 2.'},
    cutoffDepth: {...moment('size', 'Size cutoff by tree depth', 'Dg', 'Size cutoff, ⟨S²⟩/⟨S⟩', 'The generation-depth cutoff exponent approaches 2.'), series: 'depth', x: 'Maximum generation, H', help: 'At criticality, compare the size moment ratio across four maximum depths. Count the full observed size through the final generation, including boundary-reaching cascades.'},
    susceptibility: {kind: 'mean', series: 'below', key: 'size', name: 'Subcritical susceptibility', symbol: 'γ', x: 'Distance to threshold, 1 − m', y: 'Mean cascade size, ⟨S⟩', transform: negate,
      help: 'Average total progeny at each subcritical offspring mean m. The negative slope measures the divergence on approach to criticality.', reference: 'On an unbounded tree, ⟨S⟩ = 1/(1 − m), giving γ = 1.'},
    sizeScale: {...moment('size', 'Subcritical size cutoff', '1/σ', 'Size cutoff, ⟨S²⟩/⟨S⟩', 'Finite-variance branching predicts 1/σ = 2.'), series: 'below', x: 'Distance to threshold, 1 − m', transform: negate, help: 'Track the size moment ratio below threshold. Its negative slope estimates how the cutoff diverges as m approaches one.'},
    correlation: {...moment('duration', 'Subcritical duration cutoff', 'ν∥', 'Duration cutoff, ⟨T³⟩/⟨T²⟩', 'The asymptotic correlation-time exponent is ν∥ = 1.', 2), series: 'below', x: 'Distance to threshold, 1 − m', transform: negate, help: 'Use the third-to-second duration moment ratio to emphasize the long-duration cutoff. Rare, long-lived trials and the finite generation limit affect this slope.'},
    order: {kind: 'mean', series: 'above', key: 'reached', name: 'Supercritical survival', symbol: 'β', x: 'Distance to threshold, m − 1', y: 'Probability of reaching generation 128', transform: identity,
      help: 'Measure the fraction reaching generation 128 above threshold. This finite-depth estimate of eventual survival rounds off closest to the transition.', reference: 'Infinite-depth finite-variance branching predicts β = 1.'}
  },
  soc: {
    size: tail('size', 'Avalanche size distribution', 'τₛ', 'Topplings, S', 'In two-dimensional Manna simulations, τₛ is about 1.27.', [4, 96]),
    duration: tail('duration', 'Avalanche duration distribution', 'τₜ', 'Parallel rounds, T', 'Two-dimensional studies find a duration exponent near 1.5. Compare the time convention.', [3, 24]),
    area: tail('area', 'Avalanche area distribution', 'τₐ', 'Distinct toppled sites, A', 'In two-dimensional Manna simulations, τₐ is about 1.38.', [3, 64]),
    massTime: {...sizeDuration, range: [3, 32], reference: 'Simple scaling predicts χ = D/z. Compare the two cutoff estimates from this ensemble.'},
    massRadius: {kind: 'conditional', xKey: 'extent', yKey: 'size', symbol: 'Dᵣ', name: 'Size at fixed radius', x: 'Farthest toppled site, r (cells)', y: 'Mean topplings, ⟨S | r⟩', range: [2, 12], transform: identity,
      help: 'Measure Euclidean distance from the drive site to the farthest toppled site. Average size within logarithmic radius bins containing five or more events.', reference: 'Compare this spatial slope with the independently estimated size cutoff exponent D.'},
    cutoffSize: moment('size', 'Finite-size cutoff', 'D', 'Size cutoff, ⟨S²⟩/⟨S⟩', 'Large two-dimensional Manna systems give D near 2.75.'),
    cutoffTime: moment('duration', 'Dynamic exponent', 'z', 'Duration cutoff, ⟨T²⟩/⟨T⟩', 'Compare z with D/χ under the same parallel time convention.'),
    cutoffArea: moment('area', 'Area cutoff', 'Dₐ', 'Area cutoff, ⟨A²⟩/⟨A⟩', 'A compact avalanche in two dimensions has Dₐ near 2.'),
    transport: {kind: 'mean', series: 'size', key: 'size', name: 'Mean topplings per drive', symbol: 'μ₁', x: 'Lattice width, L (sites)', y: 'Mean topplings per drive, ⟨S⟩', transform: identity,
      help: 'Include quiet drives when averaging topplings at each width. Boundary loss and diffusive transport predict ⟨S⟩ growing as L² at large L.', reference: 'Simple scaling gives μ₁ = D(2 − τₛ).'}
  }
};

function thresholds(max) {
  const values = [];
  for (let x = 1; x <= max; x = Math.max(x + 1, Math.round(1.28 * x))) values.push(x);
  return values;
}

function tailCurve(events, key, ceiling) {
  const sorted = events.map(e => e[key]).filter(x => x > 0).sort((a, b) => a - b);
  let index = 0;
  const points = [];
  for (const x of thresholds(Math.min(sorted.at(-1) ?? 0, ceiling))) {
    while (sorted[index] < x) index++;
    const count = sorted.length - index;
    if (count >= 5) points.push([x, count / sorted.length]);
  }
  return points;
}

function conditionalCurve(events, metric) {
  const bins = new Map();
  for (const event of events) {
    const x = event[metric.xKey], y = event[metric.yKey];
    if (x <= 0 || event.censored) continue;
    const key = Math.floor(Math.log(x) / Math.log(1.45));
    const bin = bins.get(key) ?? {n: 0, x: 0, y: 0};
    bin.n++; bin.x += x; bin.y += y;
    bins.set(key, bin);
  }
  return [...bins.values()].filter(b => b.n >= 5).map(b => [b.x / b.n, b.y / b.n]).sort((a, b) => a[0] - b[0]);
}

function sweepCurve(groups, metric) {
  const bins = new Map();
  for (const group of groups.filter(g => g.series === metric.series)) {
    const x = group.x;
    const bin = bins.get(x) ?? {numerator: 0, denominator: 0};
    for (const event of group.events) {
      const value = Number(event[metric.key]);
      if (metric.kind === 'moment') {
        bin.numerator += value ** (metric.power + 1);
        bin.denominator += value ** metric.power;
      } else {
        bin.numerator += value;
        bin.denominator++;
      }
    }
    bins.set(x, bin);
  }
  return [...bins].filter(([, b]) => b.numerator > 0 && b.denominator > 0)
    .map(([x, b]) => [x, b.numerator / b.denominator]).sort((a, b) => a[0] - b[0]);
}

export function measureCurve(groups, metric) {
  if (metric.series) return sweepCurve(groups, metric);
  const events = groups.filter(g => g.largest).flatMap(g => g.events);
  if (metric.kind === 'conditional') return conditionalCurve(events, metric);
  if (metric.kind === 'tail') {
    // Up to the smallest observed censored size, all threshold crossings
    // are known even if the cascade would have continued past the boundary.
    const ceiling = events.reduce((cap, event) => event.censored ? Math.min(cap, event[metric.key]) : cap, Infinity);
    return tailCurve(events, metric.key, ceiling);
  }
  const depth = groups.find(g => g.largest)?.depth ?? 0;
  const points = [];
  for (const g of thresholds(depth)) {
    let survivors = 0, total = 0;
    for (const event of events) {
      if (event.duration > g) survivors++;
      total += event.generations?.[g] ?? 0;
    }
    if (survivors >= 5) points.push([g, (metric.kind === 'survival' ? survivors : total) / events.length]);
  }
  return points;
}

export function measureBattery(groups, subject, replicates) {
  const batches = Array.from({length: replicates}, (_, i) => groups.filter(g => g.replicate === i + 1));
  return Object.fromEntries(Object.entries(experimentMetrics[subject]).map(([id, metric]) => [id, {
    points: measureCurve(groups, metric), replicates: batches.map(batch => measureCurve(batch, metric))
  }]));
}

function fitCurve(points, lo, hi) {
  const line = fit(points, lo, hi);
  if (line) return line;
  const selected = points.filter(([x, y]) => x > 0 && x >= lo && x <= hi && y > 0);
  if (new Set(selected.map(p => p[0])).size < 3 || !selected.every(p => p[1] === selected[0][1])) return null;
  return {slope: 0, intercept: Math.log(selected[0][1]), n: selected.length, lo: selected[0][0], hi: selected.at(-1)[0]};
}

export function estimateExponent(curves, metric, lo, hi) {
  const pooled = fitCurve(curves.points, lo, hi);
  if (!pooled) return null;
  const values = curves.replicates.map(points => fitCurve(points, lo, hi)).filter(Boolean).map(line => metric.transform(line.slope));
  const mean = values.reduce((s, a) => s + a, 0) / values.length;
  const sd = values.length < 2 ? null : Math.sqrt(values.reduce((sum, a) => sum + (a - mean) ** 2, 0) / (values.length - 1));
  return {value: metric.transform(pooled.slope), line: pooled, sd, count: values.length};
}
