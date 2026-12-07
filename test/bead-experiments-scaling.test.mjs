import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSizes} from '../dist/bead-experiments-scaling.mjs';
import {runTrial} from '../dist/bead-experiments-worker.mjs';

function record(seed,moved,patch={}) {
  return {count:48,group:'all',seed,moved,...patch};
}

test('finite discrete likelihood recovers a known exponent and accounts for every packing in its error',()=>{
  const rows=[], target=1.5;
  for(let seed=1;seed<=6;seed++) {
    for(let s=2; s<=18;s++) {
      const n=Math.round(600*s**-target)+(seed===6 && s===18 ? 10:0);
      for(let i=0;i<n;i++) rows.push(record(seed,s));
    }
    rows.push(record(seed,0),record(seed,1),record(seed,20));
  }
  const data=analyzeSizes(rows,48,2,18);
  assert.ok(Math.abs(data.fit.tau-target)<.02);
  assert.ok(data.fit.ks<.008);
  assert.ok(data.fit.se>0);
  assert.equal(data.fit.mass.length,17);
  assert.ok(Math.abs(data.fit.mass.reduce((a,b)=>a+b,0)-1)<1e-12);
  assert.equal(data.positive,rows.length-6);assert.equal(data.events,rows.length-18);
  const omitted=Array.from({length:6},(_,i)=>analyzeSizes(rows.filter(r=>r.seed!==i+1),48,2,18).fit.tau);
  const mean=omitted.reduce((a,b)=>a+b,0)/6;
  assert.ok(Math.abs(data.fit.se-Math.sqrt(5/6*omitted.reduce((sum,t)=>sum+(t-mean)**2,0)))<1e-9);
});

test('empty bins enter normalization, while zero pulls, extreme selections and other tray sizes stay outside the fit',()=>{
  const rows=Array.from({length:120},(_,i)=>record(i%6,[0,1,2,3,4,7,9][Math.floor(i/6)%7]));
  const base=analyzeSizes(rows,48,1,10);
  assert.ok(base.fit);assert.ok(base.fit.mass[4]>0);assert.equal(base.bins[5],0);
  const extras=[record(1,0,{group:'high'}),record(2,4,{count:27})];
  assert.deepEqual(analyzeSizes([...rows,...extras],48,1,10),base);
  for(const [a,b] of [[1,1],[2,48],[2.5,5],[0,12],[NaN,12]]) assert.equal(analyzeSizes(rows,48,a,b).fit,null);
  assert.equal(analyzeSizes(rows.slice(0,25),48,1,10).fit,null);
  assert.equal(analyzeSizes(rows,48,7,10).fit,null);
  assert.equal(analyzeSizes(rows.filter(r=>r.seed<3),48,1,10).fit,null);
});

test('six actual all-bead censuses expose zero pulls and a finite, window-dependent exploratory slope',()=>{
  const rows=Array.from({length:6},(_,i)=>runTrial({count:48,width:8,mix:.45,pressure:1,seed:11+i},'census')).flat();
  const broad=analyzeSizes(rows,48,2,47);
  assert.equal(broad.total,288);assert.equal(broad.packings,6);
  assert.equal(broad.bins[0],rows.filter(r=>r.moved===0).length);
  assert.equal(broad.events,rows.filter(r=>r.moved>=2).length);
  for(const property of ['tau','ks','se']) assert.ok(Number.isFinite(broad.fit[property]));
  assert.ok(broad.fit.se>0);
  const narrow=analyzeSizes(rows,48,3,25);
  assert.ok(Math.abs(narrow.fit.tau-broad.fit.tau)>.01);
});
