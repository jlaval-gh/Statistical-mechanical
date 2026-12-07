import {generator} from './simulation.mjs';
import {MannaPile, sampleBranching, sampleBranchingReach} from './cascade-models.mjs';
import {measureBattery} from './cascade-statistics.mjs';

export function conditions(subject, scale = 1) {
  if (subject === 'soc') return [8, 12, 16, 24, 32].map(base => ({
    series: 'size', length: base * scale, x: base * scale, largest: base === 32
  }));
  return [
    ...[8, 16, 32, 64].map(base => ({series: 'depth', x: base * scale, depth: base * scale, mean: 1, largest: base === 64})),
    ...[.05, .08, .12, .18, .25, .35].map(x => ({series: 'below', x, mean: 1 - x, depth: 128})),
    ...[.04, .06, .09, .13, .18, .25].map(x => ({series: 'above', x, mean: 1 + x, depth: 128}))
  ];
}

export function collectBattery(config, onProgress = () => {}) {
  const settings = conditions(config.subject, config.scale), groups = [];
  for (let r = 1; r <= config.replicates; r++) {
    for (const [index, setting] of settings.entries()) {
      const seed = (config.seed + Math.imul(r - 1, 0x9e3779b1) + Math.imul(index, 0x85ebca6b)) >>> 0;
      const events = [];
      if (config.subject === 'soc') {
        const pile = new MannaPile(setting.length, seed);
        pile.warmup(config.warmup * setting.length ** 2);
        for (let i = 0; i < config.trials; i++) events.push(pile.sample());
      } else {
        const options = {preset: config.preset, depth: setting.depth, mean: setting.mean, rng: generator(seed)};
        for (let i = 0; i < config.trials; i++) {
          if (setting.series === 'above') events.push({reached: Number(sampleBranchingReach(options))});
          else events.push(sampleBranching(options));
        }
      }
      groups.push({...setting, seed, replicate: r, events});
      onProgress(groups.length, settings.length * config.replicates);
    }
  }
  return groups;
}

export function observationsCsv(config, groups) {
  const parts = ['subject,preset,battery_seed,replicate,stream_seed,condition,mean_offspring,max_generation,lattice_width,warmup_drives,trial,size,duration,area,extent,censored,terminal_count,generations,reached_final_generation,grains_lost,drive_site\n'];
  for (const g of groups) {
    const prefix = [config.subject, config.subject === 'soc' ? 'manna' : config.preset, config.seed, g.replicate, g.seed, g.series,
      g.mean ?? '', g.depth ?? '', g.length ?? '', g.length ? config.warmup * g.length ** 2 : ''];
    parts.push(g.events.map((e, i) => [...prefix, i + 1, e.size, e.duration, e.area, e.extent, e.censored,
      e.terminalCount, e.generations?.join('|'), e.reached ?? (e.censored === undefined ? '' : Number(e.censored)), e.dissipated, e.site].join(',') + '\n').join(''));
  }
  return new Blob(parts, {type: 'text/csv;charset=utf-8'});
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let groups, config;
  self.onmessage = ({data}) => {
    try {
      if (data.type === 'export') {
        self.postMessage({type: 'export', blob: observationsCsv(config, groups)});
        return;
      }
      config = data.config;
      groups = collectBattery(config, (done, total) => self.postMessage({type: 'progress', done, total}));
      const summary = measureBattery(groups, config.subject, config.replicates);
      const selected = groups.filter(g => g.largest).flatMap(g => g.events);
      const active = selected.filter(e => e.size > 0).length;
      const censored = selected.filter(e => e.censored).length;
      self.postMessage({type: 'complete', summary, count: groups.length * config.trials, selected: selected.length, active, censored});
    } catch (error) {
      self.postMessage({type: 'error', message: error.message});
    }
  };
}
