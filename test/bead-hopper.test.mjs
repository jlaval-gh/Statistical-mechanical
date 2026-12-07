import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHopper, setHopperGap, stepHopper} from '../dist/bead-hopper.mjs';

function runUntilRestOrEmpty(h) {
  const deadline=h.time+40;
  while(h.beads.length && h.rest<1.2 && h.time<deadline){
    const before=h.passed;
    stepHopper(h);
    assert.equal(h.beads.length+h.passed,h.count);
    assert.ok(h.passed>=before);
  }
  assert.ok(h.time<deadline,'The apparatus settles or finishes discharging.');
}

function distanceToSlope(h,b,right) {
  const x=right?h.width-b.x:b.x;
  const dx=(h.width-h.gap)/2,dy=h.outlet-h.shoulder;
  const t=Math.max(0,Math.min(1,(x*dx+(b.y-h.shoulder)*dy)/(dx**2+dy**2)));
  return Math.hypot(x-t*dx,b.y-h.shoulder-t*dy);
}

test('the default opening passes a bead and arrests on a loaded arch linking both walls',()=>{
  const h=makeHopper();
  assert.ok(h.gap>Math.max(...h.beads.map(b=>2*b.r)));
  runUntilRestOrEmpty(h);
  assert.ok(h.passed>0&&h.passed<h.count);
  const arch=h.arch.map(id=>h.beads.find(b=>b.id===id));
  assert.ok(arch.length>=2);
  assert.ok(distanceToSlope(h,arch[0],false)<arch[0].r+.015);
  assert.ok(distanceToSlope(h,arch.at(-1),true)<arch.at(-1).r+.015);
  for(let i=1;i<arch.length;i++){
    const a=arch[i-1],b=arch[i];
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r+.015);
    assert.ok(h.contacts.some(c=>c.impulse>0&&((c.a===a&&c.b===b)||(c.a===b&&c.b===a))));
  }
});

test('widening a clogged opening releases the surviving packing and conserves all bead identities',()=>{
  const h=makeHopper();
  runUntilRestOrEmpty(h);
  const retained=[...h.beads],passed=h.passed,atRest=h.time;
  assert.equal(setHopperGap(h,6.8),true);
  assert.deepEqual(h.beads,retained);
  assert.equal(h.passed,passed);assert.equal(h.time,atRest);
  assert.equal(h.rest,0);assert.deepEqual(h.arch,[]);
  runUntilRestOrEmpty(h);
  assert.equal(h.passed,h.count);assert.equal(h.beads.length,0);
});

test('repouring the same seed reproduces contacts and trajectories; adjusting an unstarted outlet holds the release',()=>{
  const a=makeHopper({seed:14,count:21,width:6}),b=makeHopper({seed:14,count:21,width:6});
  assert.equal(setHopperGap(a,3.7),false);setHopperGap(b,3.7);
  for(let i=0;i<250;i++){stepHopper(a);stepHopper(b);}
  assert.deepEqual(a,b);
  assert.notDeepEqual(makeHopper({seed:14}).beads,makeHopper({seed:15}).beads);
});
