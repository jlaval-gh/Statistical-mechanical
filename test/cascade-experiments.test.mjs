import test from 'node:test';
import assert from 'node:assert/strict';
import {conditions, collectBattery, observationsCsv} from '../dist/cascade-experiments-worker.mjs';
import {experimentMetrics, measureCurve, measureBattery, estimateExponent} from '../dist/cascade-statistics.mjs';

test('critical tails retain known censored crossings and keep completed conditional sizes separate', () => {
  const metrics = experimentMetrics.branching;
  const events = Array.from({length: 5}, () => ({size: 8, duration: 2, censored: false}));
  for (let i = 0; i < 5; i++) events.push({size: 4, duration: 3, censored: true});
  const groups = [{largest: true, events}];
  assert.deepEqual(measureCurve(groups, metrics.size), [[1, 1], [2, 1], [3, 1], [4, 1]]);
  assert.deepEqual(measureCurve(groups, metrics.massTime), [[2, 8]]);
});

test('quiet sandpile drives count in transport and moment ratios use all observed values', () => {
  const metrics = experimentMetrics.soc;
  const groups = [{series: 'size', x: 8, events: [{size: 0}, {size: 2}, {size: 4}]}];
  assert.deepEqual(measureCurve(groups, metrics.transport), [[8, 2]]);
  assert.deepEqual(measureCurve(groups, metrics.cutoffSize), [[8, 20 / 6]]);
});

test('an editable power-law window recovers density exponents and spread, including zero activity slope', () => {
  const xs = [1, 2, 4, 8, 16];
  const curve = slope => xs.map(x => [x, x ** slope]);
  const curves = {points: curve(-.5), replicates: [curve(-.4), curve(-.6)]};
  curves.points[4][1] = 1;
  const estimate = estimateExponent(curves, experimentMetrics.branching.size, 1, 8);
  assert.ok(Math.abs(estimate.value - 1.5) < 1e-12);
  assert.ok(Math.abs(estimate.sd - Math.sqrt(.02)) < 1e-12);
  assert.equal(estimate.line.n, 4);
  assert.equal(estimateExponent(curves, experimentMetrics.branching.size, 1, 2), null);
  assert.equal(estimateExponent({points: curve(0), replicates: []}, experimentMetrics.branching.activity, 1, 8).value, 0);
});

test('both sampling protocols support larger sizes, seeded replay, and one CSV row per drive or trial', async () => {
  for (const subject of ['soc', 'branching']) {
    const config = {subject, preset: 'drainage', scale: 2, warmup: 1, seed: 42, trials: 10, replicates: 2};
    const groups = collectBattery(config);
    assert.deepEqual(groups, collectBattery(config));
    const settings = conditions(subject, 2);
    assert.equal(groups.length, settings.length * 2);
    assert.equal(new Set(groups.map(g => g.seed)).size, groups.length);
    assert.equal(settings.find(g => g.largest).x, subject === 'soc' ? 64 : 128);
    const csv = await observationsCsv(config, groups).text();
    const [header, ...lines] = csv.trimEnd().split('\n');
    assert.equal(lines.length, groups.length * 10);
    assert.ok(lines.every(line => line.split(',').length === header.split(',').length));
    const summary = measureBattery(groups, subject, 2);
    assert.equal(Object.keys(summary).length, Object.keys(experimentMetrics[subject]).length);
    assert.ok(Object.values(summary).every(curve => curve.replicates.length === 2));
  }
});
