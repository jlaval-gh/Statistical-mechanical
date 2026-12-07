const sizeSeries = [{width:6,count:27}, {width:8,count:48}, {width:10,count:75}];

export function makeTrialPlan(settings, sizeMode, repeats) {
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 6) {
    throw new RangeError('Choose between one and six packings per size.');
  }
  const sizes = sizeMode === 'series' ? sizeSeries : [{width:settings.width, count:settings.count}];
  return sizes.flatMap(size => Array.from({length:repeats}, (_, i) => ({
    ...settings, ...size, seed:(settings.seed + i) >>> 0
  })));
}

// Break ties by bead ID to keep trials replayable, even for exact rattlers.
export function choosePair(beads) {
  if (beads.length < 2) throw new RangeError('A pair needs at least two beads.');
  const ranked = [...beads].sort((a,b) => a.load - b.load || a.id - b.id);
  return [{group:'low', bead:ranked[0]}, {group:'high', bead:ranked.at(-1)}];
}

export function summarizePulls(rows) {
  const sizes = new Map();
  for (const row of rows) {
    const key = row.width + '/' + row.count;
    if (!sizes.has(key)) sizes.set(key, {width:row.width, count:row.count, high:[], low:[]});
    sizes.get(key)[row.group].push(row);
  }
  return [...sizes.values()].map(({width,count,high,low}) => {
    const mean = values => values.reduce((sum,value) => sum + value.fraction, 0) / values.length;
    return {
      width, count, pairs:high.length, highMean:mean(high), lowMean:mean(low),
      highCollapses:high.filter(row => row.collapse).length,
      lowCollapses:low.filter(row => row.collapse).length
    };
  });
}

export function summarizeCensus(rows) {
  const groups=new Map();
  for(const row of rows) {
    const key=[row.count,row.width,row.onBackbone].join('/');
    const g=groups.get(key) ?? {count:row.count, width:row.width, onBackbone:row.onBackbone, pulls:0, movedFraction:0, collapses:0};
    g.pulls++;
    g.movedFraction+=row.fraction;
    if(row.collapse)g.collapses++;
    groups.set(key,g);
  }
  return [...groups.values()].sort((a,b)=>a.count-b.count || Number(a.onBackbone)-Number(b.onBackbone));
}

const columns = [
  ['seed','seed'], ['count','initial_beads'], ['width','tray_width_small_diameters'],
  ['pressure','pressure_model_units'], ['mix','requested_large_bead_fraction'], ['group','selection'],
  ['beadNumber','bead_number'], ['beadId','removed_bead_id'], ['x','initial_x'], ['y','initial_y'], ['r','bead_radius'],
  ['load','initial_bead_load'], ['onBackbone','initial_backbone'], ['moved','moved_beads'],
  ['total','remaining_beads'], ['fraction','moved_fraction'], ['collapse','collapse'],
  ['maxDisplacement','max_displacement_small_diameters'], ['meanDisplacement','mean_displacement_small_diameters'],
  ['pistonTravel','piston_travel_small_diameters'], ['displacementThreshold','movement_threshold_small_diameters'],
  ['collapseFraction','collapse_fraction_threshold'], ['beforeResidual','initial_force_residual'], ['afterResidual','settled_force_residual']
];

export function trialsCsv(rows) {
  return [columns.map(([,label]) => label).join(','),
    ...rows.map(row => columns.map(([key]) => row[key]).join(','))].join('\r\n')+'\r\n';
}
