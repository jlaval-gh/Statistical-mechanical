import {generator} from './simulation.mjs';

export const cascadeSources = {
  branching: {
    title: 'Classes of critical avalanche dynamics in complex networks',
    url: 'https://doi.org/10.1103/PhysRevResearch.2.033171'
  },
  manna: {
    title: 'Abelian Manna model on various lattices in one and two dimensions',
    url: 'https://arxiv.org/abs/1106.0406'
  }
};

export const branchingPresets = {
  bridge: {name: 'Bridge supports', children: 2},
  drainage: {name: 'Drainage branches', children: 3}
};

function checkTree(preset, mean, depth) {
  const children = branchingPresets[preset]?.children;
  if (!children) throw new RangeError('Choose a known tree geometry.');
  if (!Number.isFinite(mean) || mean < 0 || mean > children) {
    throw new RangeError('The mean offspring number must lie between zero and the branching capacity.');
  }
  if (!Number.isSafeInteger(depth) || depth < 0) throw new RangeError('Depth counts whole edges.');
  return children;
}

// The tree is a service-dependency diagram. An affected parent transmits its
// interruption to each potential child independently, with probability mean/b.
export class BranchingCascade {
  constructor({preset = 'bridge', mean = 1, depth = 4, seed = 42} = {}) {
    this.preset = preset;
    this.children = checkTree(preset, mean, depth);
    this.depth = depth;
    this.mean = mean;
    this.rng = generator(seed);
    this.leafCount = this.children ** depth;
    if (this.leafCount > 4096) throw new RangeError('Use the population sampler for deeper trees.');
    this.nodes = [];
    for (let level = 0; level <= depth; level++) {
      for (let slot = 0; slot < this.children ** level; slot++) {
        const id = this.nodes.length;
        const parent = id === 0 ? null : Math.floor((id - 1) / this.children);
        this.nodes.push({id, parent, level, slot, status: 'ready'});
      }
    }
    this.reset();
  }
  reset() {
    for (const node of this.nodes) node.status = 'ready';
    this.nodes[0].status = 'active';
    this.frontier = [0];
    this.generation = 0;
    this.size = 1;
    this.done = false;
    this.terminalCount = this.depth === 0 ? 1 : 0;
  }
  step() {
    if (this.done) return;
    const next = [];
    for (const id of this.frontier) {
      this.nodes[id].status = 'affected';
      if (this.generation === this.depth) continue;
      for (let offset = 1; offset <= this.children; offset++) {
        if (this.rng() >= this.mean / this.children) continue;
        const child = id * this.children + offset;
        this.nodes[child].status = 'active';
        next.push(child);
      }
    }
    this.frontier = next;
    this.done = next.length === 0;
    if (this.done) return;
    this.generation++;
    this.size += next.length;
    if (this.generation === this.depth) this.terminalCount = next.length;
  }
}

// The sampler uses the same level and edge order as the illustrated process,
// but allocates only the generation counts, so critical trees can be deeper.
export function sampleBranching({preset = 'bridge', mean = 1, depth = 32, rng}) {
  const children = checkTree(preset, mean, depth);
  const p = mean / children;
  const generations = [1];
  let current = 1;
  let size = 1;
  for (let level = 0; level < depth; level++) {
    if (size > 2_000_000) throw new RangeError('Population too large for individual-edge sampling.');
    let next = 0;
    for (let edge = 0; edge < current * children; edge++) {
      if (rng() < p) next++;
    }
    if (!next) break;
    generations.push(next);
    size += next;
    current = next;
  }
  const duration = generations.length;
  const censored = duration === depth + 1;
  return {size, duration, area: size, extent: duration - 1, censored, generations,
    terminalCount: censored ? current : 0};
}

// Reach needs only one surviving lineage. Depth-first traversal avoids
// enumerating a potentially exponential population in the supercritical case.
export function sampleBranchingReach({preset = 'bridge', mean = 1, depth = 32, rng}) {
  const children = checkTree(preset, mean, depth);
  const p = mean / children;
  const remaining = [depth];
  while (remaining.length) {
    const levels = remaining.pop();
    if (levels === 0) return true;
    for (let child = 0; child < children; child++) {
      if (rng() < p) remaining.push(levels - 1);
    }
  }
  return false;
}

// Uniform slow drive on an open square. Each site active at the start of a
// parallel round topples once; its two grains take independent directions.
export class MannaPile {
  constructor(length = 16, seed = 42) {
    if (!Number.isSafeInteger(length) || length < 1 || length > 512) {
      throw new RangeError('Use a square side length between 1 and 512.');
    }
    this.length = length;
    this.rng = generator(seed);
    this.cells = new Uint32Array(length * length);
    this.toppledOn = new Float64Array(this.cells.length);
    this.active = [];
    this.added = 0;
    this.lost = 0;
    this.mass = 0;
    this.event = null;
  }
  drive(site) {
    if (this.active.length) throw new Error('Wait until the current avalanche settles before driving.');
    if (site === undefined) site = Math.floor(this.rng() * this.cells.length);
    if (!Number.isSafeInteger(site) || site < 0 || site >= this.cells.length) {
      throw new RangeError('Choose a site on the grid.');
    }
    this.added++;
    this.mass++;
    if (++this.cells[site] === 2) this.active.push(site);
    this.event = {site, size: 0, duration: 0, area: 0, extent: 0, dissipated: 0};
    return this.event;
  }
  step() {
    if (!this.active.length) return this.event;
    const {length, cells, event} = this;
    const wave = this.active;
    this.active = [];
    event.duration++;
    event.size += wave.length;
    // Remove all outgoing grains before building the next round's active list.
    for (const site of wave) {
      cells[site] -= 2;
      if (cells[site] >= 2) this.active.push(site);
    }
    const originX = event.site % length;
    const originY = Math.floor(event.site / length);
    for (const site of wave) {
      const x = site % length;
      const y = Math.floor(site / length);
      if (this.toppledOn[site] !== this.added) {
        this.toppledOn[site] = this.added;
        event.area++;
        event.extent = Math.max(event.extent, Math.hypot(x - originX, y - originY));
      }
      for (let grain = 0; grain < 2; grain++) {
        let target;
        switch (Math.floor(this.rng() * 4)) {
          case 0: target = x > 0 ? site - 1 : -1; break;
          case 1: target = x + 1 < length ? site + 1 : -1; break;
          case 2: target = site - length; break;
          default: target = site + length;
        }
        if (target < 0 || target >= cells.length) {
          this.lost++;
          this.mass--;
          event.dissipated++;
        } else if (++cells[target] === 2) {
          this.active.push(target);
        }
      }
    }
    return event;
  }
  sample() {
    this.drive();
    while (this.active.length) this.step();
    return this.event;
  }
  warmup(drives = 4 * this.cells.length) {
    if (!Number.isSafeInteger(drives) || drives < 0) throw new RangeError('Choose a whole number of drives.');
    for (let i = 0; i < drives; i++) this.sample();
  }
}
