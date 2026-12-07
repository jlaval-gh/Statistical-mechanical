import test from 'node:test';
import assert from 'node:assert/strict';
import {BranchingCascade, sampleBranching, sampleBranchingReach, MannaPile} from '../dist/cascade-models.mjs';
import {generator} from '../dist/simulation.mjs';

test('schematic cascades and population sampling produce the same seeded events', () => {
  for (const preset of ['bridge', 'drainage']) {
    for (const mean of [0, 1, 1.4]) {
      const depth = 4;
      const seed = 13;
      const diagram = new BranchingCascade({preset, mean, depth, seed});
      const rng = generator(seed);
      for (let event = 0; event < 40; event++) {
        const counts = [];
        while (!diagram.done) {
          counts.push(diagram.frontier.length);
          diagram.step();
        }
        const sample = sampleBranching({preset, mean, depth, rng});
        assert.deepEqual(sample.generations, counts);
        assert.equal(sample.duration, diagram.generation + 1);
        assert.equal(sample.size, diagram.nodes.filter(n => n.status === 'affected').length);
        assert.equal(sample.terminalCount, diagram.terminalCount);
        assert.equal(sample.censored, diagram.terminalCount > 0);
        diagram.reset();
      }
    }
  }
});

test('tree edge transmission probability spans complete isolation to complete propagation', () => {
  for (const [preset, children] of [['bridge', 2], ['drainage', 3]]) {
    const depth = 3;
    const full = sampleBranching({preset, mean: children, depth, rng: generator(135)});
    assert.deepEqual(full.generations, [1, children, children ** 2, children ** 3]);
    assert.equal(full.terminalCount, children ** depth);
    assert.equal(full.censored, true);
    const stopped = sampleBranching({preset, mean: 0, depth, rng: generator(26)});
    assert.deepEqual(stopped.generations, [1]);
    assert.equal(stopped.terminalCount, 0);
    assert.equal(stopped.censored, false);
  }
});

test('depth-first reach estimates agree with the binomial offspring generating function', () => {
  for (const [preset, b] of [['bridge', 2], ['drainage', 3]]) {
    for (const mean of [.8, 1, 1.2]) {
      const depth = 12;
      let q = 0;
      for (let d = 0; d < depth; d++) q = (1 - mean / b + mean / b * q) ** b;
      const rng = generator(257);
      let hits = 0;
      for (let i = 0; i < 8000; i++) {
        if (sampleBranchingReach({preset, mean, depth, rng})) hits++;
      }
      assert.ok(Math.abs(hits / 8000 - (1 - q)) < .015);
    }
  }
  assert.ok(sampleBranchingReach({depth: 128, mean: 2, rng: generator(22)}));
});

test('a single-site sandpile dissipates both grains in one wave and forbids active driving', () => {
  const pile = new MannaPile(1, 7);
  assert.equal(pile.sample().size, 0);
  pile.drive(0);
  assert.throws(() => pile.drive(0), /settles/);
  assert.deepEqual(pile.step(), {site: 0, size: 1, duration: 1, area: 1, extent: 0, dissipated: 2});
  assert.deepEqual(pile.active, []);
  assert.equal(pile.mass, 0);
  assert.equal(pile.added, 2);
  assert.equal(pile.lost, 2);
});

test('simultaneous sandpile waves defer new activity until the next round', () => {
  const pile = new MannaPile(3, 49);
  for (const site of [3, 5, 4, 4]) pile.drive(site);
  // Center sends left and right; both neighbors return both grains next round.
  const directions = [0, .25, .25, .25, 0, 0, .5, .75];
  pile.rng = () => directions.shift();
  pile.step();
  assert.deepEqual(pile.active, [3, 5]);
  assert.equal(pile.event.size, 1);
  pile.step();
  assert.deepEqual(pile.active, [4]);
  assert.equal(pile.cells[4], 4);
  assert.equal(pile.event.area, 3);
  assert.equal(pile.event.extent, 1);
  pile.step();
  assert.deepEqual(pile.active, [4]); // The center with four grains topples once per round.
  assert.equal(pile.event.duration, 3);
  assert.equal(pile.event.size, 4);
});

test('Manna sampling reproduces stepwise drives while preserving mass and active membership', () => {
  const fast = new MannaPile(8, 93);
  const slow = new MannaPile(8, 93);
  fast.warmup();
  for (let i = 0; i < 4 * 64; i++) slow.sample();
  assert.deepEqual(fast.cells, slow.cells);
  let nonzero = 0;
  for (let i = 0; i < 200; i++) {
    const before = slow.mass;
    const event = fast.sample();
    slow.drive();
    while (slow.active.length) {
      const scheduled = [...slow.active].sort((a, b) => a - b);
      const unstable = Array.from(slow.cells.keys()).filter(site => slow.cells[site] >= 2);
      assert.deepEqual(scheduled, unstable);
      slow.step();
    }
    assert.deepEqual(slow.event, event);
    assert.equal(slow.mass, before + 1 - event.dissipated);
    assert.equal(slow.mass, slow.added - slow.lost);
    assert.equal(slow.mass, slow.cells.reduce((a, b) => a + b, 0));
    assert.ok(slow.cells.every(h => h < 2));
    assert.ok(event.area <= event.size && event.duration <= event.size);
    if (event.size) nonzero++;
  }
  assert.ok(nonzero > 0 && nonzero < 200);
});
