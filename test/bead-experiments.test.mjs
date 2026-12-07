import test from 'node:test';
import assert from 'node:assert/strict';
import {choosePair, makeTrialPlan, summarizePulls, summarizeCensus, trialsCsv} from '../dist/bead-experiments-data.mjs';

import {runTrial} from '../dist/bead-experiments-worker.mjs';

const recipe={width:8,count:48,mix:.45,pressure:1.1,seed:4294967295};

test('size comparisons keep nominal aspect and forcing fixed and replay the same independent seeds',()=>{
  const plan=makeTrialPlan(recipe,'series',3);
  assert.equal(plan.length,9);
  for(const [index,config] of plan.entries()) {
    assert.equal(config.count/config.width**2,.75);
    assert.equal(config.pressure,recipe.pressure);
    assert.equal(config.mix,recipe.mix);
    assert.equal(config.seed,[4294967295,0,1][index%3]);
  }
  assert.deepEqual(makeTrialPlan(recipe,'current',1),[recipe]);
  assert.throws(()=>makeTrialPlan(recipe,'current',0));
});

test('rank extremes are distinct, deterministic under ties, and leave the original bead array intact',()=>{
  const beads=[{id:7,load:0},{id:2,load:1},{id:4,load:0},{id:3,load:5}];
  assert.deepEqual(choosePair(beads).map(x=>x.bead.id),[4,3]);
  assert.deepEqual(beads.map(x=>x.id),[7,2,4,3]);
  assert.deepEqual(choosePair(beads.map(b=>({...b,load:0}))).map(x=>x.bead.id),[2,7]);
});

test('observed mean displacement fractions and collapse counts group by geometry and pre-pull load',()=>{
  const low={...recipe,group:'low',beadId:2,x:.3,y:1,r:.5,load:.04,onBackbone:false,moved:0,total:47,
    fraction:0,collapse:false,maxDisplacement:0,meanDisplacement:0,pistonTravel:0};
  const high={...low,group:'high',beadId:8,load:2,onBackbone:true,moved:10,fraction:10/47,collapse:true};
  const row2={...high,fraction:2/47,moved:2,collapse:false,seed:0};
  const rows=[low,high,{...low,seed:0},row2];
  const [g]=summarizePulls(rows);
  assert.equal(g.pairs,2);assert.equal(g.highMean,6/47);assert.equal(g.lowMean,0);
  assert.equal(g.highCollapses,1);assert.equal(g.lowCollapses,0);
  const lines=trialsCsv(rows).trim().split('\r\n').map(line=>line.split(','));
  assert.equal(lines.length,5);
  for(const record of lines.slice(1))assert.equal(record.length,lines[0].length);
  assert.equal(lines[2][lines[0].indexOf('removed_bead_id')],'8');
  assert.equal(lines[2][lines[0].indexOf('pressure_model_units')],'1.1');
});


test('a removal census restores the same packing for each bead and includes both collapse outcomes',()=>{
  const cfg={count:48,width:8,mix:.45,pressure:1,seed:11};
  const all=runTrial(cfg,'census'), pair=runTrial(cfg,'pair');
  assert.equal(all.length,cfg.count);
  assert.equal(new Set(all.map(row=>row.beadId)).size,cfg.count);
  assert.ok(all.every(row=>row.total===cfg.count-1 && row.beadNumber===row.beadId+1));
  for(const row of pair){
    const match=all.find(r=>r.beadId===row.beadId);
    assert.deepEqual({...row,group:'all'},match);
  }
  const groups=summarizeCensus(all);
  assert.deepEqual(groups.map(g=>g.onBackbone),[false,true]);
  assert.equal(groups.reduce((sum,g)=>sum+g.pulls,0),48);
  assert.ok(groups.some(g=>g.collapses>0));
  assert.ok(all.some(row=>row.load===0 && row.moved===0));
});
