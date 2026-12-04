import test from 'node:test';
import assert from 'node:assert/strict';
import {Surface,localWidth,statistics,measurement,survival,persistence,fit,generator} from '../dist/simulation.mjs';
import {autoRange} from '../dist/charts.mjs';

test('snow and ballistic deposition share the exact profile and clock across animation batches',()=>{
 const snow=new Surface('snow',128,73),blocks=new Surface('ballistic',128,73);
 snow.advanceDrops(17);snow.advanceDrops(128*45-17);blocks.step(45);
 assert.deepEqual(snow.h,blocks.h);assert.equal(snow.time,45);assert.equal(snow.partial,0);assert.deepEqual(snow.history,blocks.history);
});
test('flakes land against the first neighbor they can touch, including across the boundary',()=>{
 const s=new Surface('snow',8);s.h[7]=7;s.drop(0);assert.equal(s.h[0],7);s.drop(0);assert.equal(s.h[0],8);
});
test('peeking at incoming flakes leaves the measured sequence unchanged',()=>{
 const r=generator(19),clone=r.copy();for(let i=0;i<1000;i++)assert.equal(clone(),r());
});
test('traffic preserves the number of vehicles and maps each occupied cell to a downward half-step',()=>{
 const s=new Surface('traffic',64,211);s.step(100);
 assert.equal(s.sites.reduce((a,b)=>a+b),32);
 s.h.forEach((v,i)=>assert.equal(v-s.h[(i+63)%64],.5-s.sites[i]));
});
test('restricted growth preserves a one-layer neighbor bound',()=>{
 const s=new Surface('rsos',64,891);s.step(500);s.h.forEach((v,i)=>assert.ok(Math.abs(v-s.h[(i+1)%64])<=1));assert.ok(statistics(s.h).mean>0);
});
test('crystal islands spread exactly one site per simultaneous update',()=>{
 const s=new Surface('terrace',8);s.h[0]=4;s.rng=()=>.99;s.step();assert.deepEqual([...s.h],[4,4,0,0,0,0,0,4]);
});
test('independent deposition and relaxation conserve deposited material',()=>{
 for(const model of ['random','relaxation']){const s=new Surface(model,128,51);s.step(21);assert.equal(statistics(s.h).mean.toFixed(5),'21.00000');}
});
test('periodic sliding widths equal a direct variance calculation at each length',()=>{
 const h=[21,22,28,26,21,29,24,23];
 for(let n=2;n<=h.length;n++){
   const direct=h.map((_,i)=>statistics(Array.from({length:n},(_,k)=>h[(i+k)%h.length])).width**2);
   assert.ok(Math.abs(localWidth(h,n)-Math.sqrt(direct.reduce((a,b)=>a+b)/h.length))<1e-12);
 }
});
test('survival counts ties and zeros in the denominator, with positive plotting thresholds',()=>{
 assert.deepEqual(survival([0,2,2,4]),[[2,.75],[4,.25]]);assert.deepEqual(survival([0,0]),[]);
});
test('first return uses strict survival and retains right-censored origins',()=>{
 assert.deepEqual(persistence([0,1,2,3,4,5,6,7]),[[1,1],[2,7/8]]);
 assert.deepEqual(persistence([0,0,0,0,0,0,0,0]),[[1,0],[2,0]]);
});
test('regression estimates known log slopes and rejects empty or constant intervals',()=>{
 const a=Array.from({length:64},(_,i)=>[i+1,3*Math.sqrt(i+1)]);const f=fit(a,4,40);
 assert.ok(Math.abs(f.slope-.5)<1e-12);assert.ok(Math.abs(f.r2-1)<1e-12);assert.equal(f.n,37);
 assert.equal(fit(a,3,4),null);assert.equal(fit([[1,2],[2,2],[3,2]],1,3),null);
 assert.equal(autoRange(a,'width',256).line.n,30);assert.equal(autoRange([[1,1],[2,2],[3,3]],'growth',8).line,null);
});
test('seeded random deposition approaches its analytic expected squared width',()=>{
 let w2=0;const L=64,t=64;for(let k=0;k<120;k++){const s=new Surface('random',L,k,false);s.step(t);w2+=statistics(s.h).width**2;}
 assert.ok(Math.abs(w2/120/(t*(1-1/L))-1)<.07);
});
test('all six measured series use finite values from the active profile',()=>{
 const s=new Surface('snow',64,19);s.step(300);
 for(const key of ['growth','increment','width','persistence','deviation','difference']){
   const series=measurement(s,key,8);assert.ok(series.length>2);assert.ok(series.every(a=>a.every(Number.isFinite)));
 }
});
