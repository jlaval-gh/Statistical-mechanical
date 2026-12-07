import test from 'node:test';
import assert from 'node:assert/strict';
import {appendEnsembleExport, ensembleDefaults, measureEnsemble} from '../dist/ensemble-fits.mjs';

const lengths = [16, 32, 64];
const comparison = {
  runs: 12,
  curves: lengths.map(length => ({length, points: Array.from({length: 2048}, (_, i) =>
    [i + 1, Math.min((i + 1) ** (1 / 3), length ** .5)])}))
};

test('measured exponents recover known finite-size scaling without reference exponent inputs', () => {
  const settings = ensembleDefaults(comparison, 'snow');
  settings.growthFrom = 4;
  settings.growthTo = 32;
  settings.tailFrom = 700;
  const m = measureEnsemble(comparison, 'snow', settings);
  assert.ok(Math.abs(m.alpha.slope - .5) < 1e-10);
  assert.ok(Math.abs(m.beta.slope - 1/3) < 1e-10);
  assert.ok(Math.abs(m.z.slope - 1.5) < 1e-10);
  assert.ok(m.tails.every(t => t.status === 'Usable'));
  settings.alpha = 1.1; settings.z = 3.2;
  assert.deepEqual(measureEnsemble(comparison, 'snow', settings), m);
});

test('drifting or insufficient late windows block saturation fits and growth overlap is identified', () => {
  const s = ensembleDefaults(comparison, 'snow');
  s.tailFrom = 1; s.tailTo = 16;
  const early = measureEnsemble(comparison, 'snow', s);
  assert.equal(early.alpha, null);
  assert.equal(early.z, null);
  assert.ok(early.tails.every(t => t.status.includes('drifting')));
  s.tailFrom = 1000; s.tailTo = 1002;
  assert.ok(measureEnsemble(comparison, 'snow', s).tails.every(t => t.status.includes('Insufficient')));
  s.tailFrom = 700; s.tailTo = 2048; s.growthTo = 1000;
  assert.ok(measureEnsemble(comparison, 'snow', s).growthStatus.includes('overlaps'));
});

test('random deposition has a growth estimate and no finite-size plateau or crossover fits', () => {
  const independent = {curves: comparison.curves.map(({length, points}) =>
    ({length, points: points.map(([t]) => [t, Math.sqrt(t * (1 - 1 / length))])}))};
  const m = measureEnsemble(independent, 'random', ensembleDefaults(independent, 'random'));
  assert.ok(Math.abs(m.beta.slope - .5) < 1e-10);
  assert.equal(m.alpha, null); assert.equal(m.z, null); assert.deepEqual(m.tails, []);
});

test('ensemble CSV preserves original series and records the fit data with reproducible windows', () => {
  const rows = [['series', 'x', 'y', 'slope'], ['height', 0, 0, '']];
  const add = (series, points, fit) => points.forEach(([x, y]) => rows.push([series, x, y, fit?.slope ?? '']));
  appendEnsembleExport(rows, add, comparison, 'traffic');
  assert.ok(rows.every(row => row.length === rows[0].length));
  assert.ok(rows.some(row => row[0] === 'ensemble_rms_width_L16'));
  assert.equal(rows.filter(row => row[0] === 'ensemble_plateau_width_vs_L').length, 3);
  assert.equal(rows.filter(row => row[0] === 'ensemble_crossover_time_vs_L').length, 3);
  assert.equal(rows.filter(row => row[0] === 'ensemble_plateau_diagnostic' && row.at(-1) === 'Usable').length, 3);
  assert.equal(rows[2][rows[0].indexOf('runs_per_length')], 12);
});
