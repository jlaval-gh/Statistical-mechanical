import test from 'node:test';
import assert from 'node:assert/strict';
import {Surface} from '../dist/simulation.mjs';
import {trafficWindow, advanceOneHop} from '../dist/traffic-mapping.mjs';

test('the road and interface share detector boundaries throughout a window crossing cell zero', () => {
  const sim = new Surface('traffic', 64, 19);
  sim.advanceDrops(1027);
  const cells = trafficWindow(sim, 62, 4);
  assert.deepEqual(cells.map(cell => cell.site), [62, 63, 0, 1]);
  for (const [j, cell] of cells.entries()) {
    assert.equal(cell.car, sim.carIds[cell.site]);
    assert.equal(cell.right, sim.h[cell.site]);
    assert.equal(cell.right - cell.left, cell.car ? -.5 : .5);
    if (j) assert.equal(cell.left, cells[j - 1].right);
  }
});

test('next hop shows the exact detector increment across the seam and counts rejected attempts', () => {
  const sim = new Surface('traffic', 8);
  sim.hop(6, 7, 0);
  sim.hop(0, 1, 0);
  const before = [...sim.h];
  const sequence = [0, 7];
  sim.rng = () => sequence.shift() / 8;
  assert.deepEqual(advanceOneHop(sim), {site: 7, next: 0, car: 4, before: .5, after: 1.5});
  assert.deepEqual(sim.h.slice(0, 7), new Float64Array(before.slice(0, 7)));
  assert.equal(sim.partial, 2);
  const [a,b] = trafficWindow(sim, 7, 2);
  assert.equal(a.car, 0);
  assert.equal(b.car, 4);
  assert.equal(a.crossed, 1 / 8);
  assert.equal(a.right, b.left);
});

test('single-hop stepping and ordinary playback use the same seeded trajectory', () => {
  const stepped = new Surface('traffic', 64, 93);
  const batched = new Surface('traffic', 64, 93);
  for (let i = 0; i < 300; i++) advanceOneHop(stepped);
  batched.advanceDrops(stepped.time * stepped.length + stepped.partial);
  assert.deepEqual(stepped.h, batched.h);
  assert.deepEqual(stepped.carIds, batched.carIds);
  assert.deepEqual(stepped.history, batched.history);
});
