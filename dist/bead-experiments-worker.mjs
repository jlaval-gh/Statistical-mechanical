import {createPacking, pullBead, pullCriteria} from './bead-packing.mjs';
import {choosePair} from './bead-experiments-data.mjs';

export function runTrial(settings,protocol='pair') {
  const initial = createPacking(settings);
  const targets=protocol==='census' ? initial.beads.map(bead=>({group:'all',bead})) : choosePair(initial.beads);
  return targets.map(({group,bead}) => {
    // Each pull starts from the same untouched, equilibrated configuration.
    const {result,packing} = pullBead(initial,bead.id,{frames:0});
    return {...initial.config, group, beadNumber:bead.id+1, x:bead.x, y:bead.y, r:bead.r,
      displacementThreshold:pullCriteria.displacement, collapseFraction:pullCriteria.fraction,
      beforeResidual:initial.residual, afterResidual:packing.residual, ...result};

  });
}

if (typeof self !== 'undefined' && typeof document === 'undefined') {
  self.onmessage = ({data}) => {
    try {
      for (const config of data.plan) self.postMessage({type:'packing',rows:runTrial(config,data.protocol)});
      self.postMessage({type:'done'});
    } catch (error) {
      self.postMessage({type:'error',message:error.message});
    }
  };
}
