import test from 'node:test';
import assert from 'node:assert/strict';
import {createPacking,changePressure,pullBead,pokePacking,pullCriteria} from '../dist/bead-packing.mjs';

const byId=(p,id)=>p.beads.find(b=>b.id===id);
const reaction=(p,wall)=>p.contacts.filter(c=>c.b===wall).reduce((s,c)=>s+c.force,0);
const fixture=createPacking();

test('seeded tray preparation, independent controls and genuine elastic contact equilibrium',()=>{
  assert.deepEqual(createPacking(),fixture);
  assert.equal(fixture.beads.length,48);
  assert.equal(fixture.beads.filter(b=>b.r>.5).length,Math.round(48*.45));
  for(const config of [{count:12,width:12,mix:0},{count:112,width:5,mix:1},{count:112,width:8,pressure:.15,seed:7,mix:0}]){
    const p=createPacking(config);
    assert.equal(p.beads.length,config.count);
    assert.equal(p.width,config.width);
    assert.ok(p.residual<1e-4);
    assert.ok(Math.abs(reaction(p,'piston')-p.config.pressure*p.width)<.002);
    assert.ok(Math.abs(reaction(p,'floor')-p.config.pressure*p.width)<.004);
    for(const c of p.contacts.filter(c=>typeof c.b==='number')){
      const a=byId(p,c.a),b=byId(p,c.b);
      assert.ok(Math.abs(c.force-240*(a.r+b.r-Math.hypot(a.x-b.x,a.y-b.y)))<1e-9);
    }
  }
});

test('the illuminated backbone is made of compressive contacts on spanning monotone paths',()=>{
  const p=fixture, marked=p.contacts.filter(c=>c.backbone);
  const reached=boundary=>new Set(marked.filter(c=>c.b===boundary).map(c=>c.a));
  function traverse(boundary){
    const seen=reached(boundary),goingDown=boundary==='piston';
    for(const b of [...p.beads].sort((a,b)=>goingDown?a.y-b.y:b.y-a.y)){
      if(!seen.has(b.id))continue;
      for(const c of marked.filter(c=>typeof c.b==='number'&&(c.a===b.id||c.b===b.id))){
        const other=byId(p,c.a===b.id?c.b:c.a);
        if(goingDown?other.y>=b.y:other.y<=b.y)seen.add(other.id);
      }
    }
    return seen;
  }
  const top=traverse('piston'),bottom=traverse('floor');
  assert.ok(p.backboneThreshold>0&&marked.every(c=>c.force>=p.backboneThreshold));
  assert.ok(p.beads.some(b=>b.backbone)&&p.beads.some(b=>!b.backbone));
  for(const b of p.beads)assert.equal(b.backbone,top.has(b.id)&&bottom.has(b.id));
});

test('matched removals yield an undisturbed rattler pull and a large backbone-induced rearrangement',()=>{
  const start=structuredClone(fixture);
  const unchanged=changePressure(start,start.config.pressure,{frames:0}).packing;
  assert.deepEqual(unchanged.beads,start.beads);
  const weak=pullBead(start,38),strong=pullBead(start,2);
  assert.equal(weak.result.load,0);assert.equal(weak.result.maxDisplacement,0);
  assert.equal(weak.result.collapse,false);assert.equal(strong.result.onBackbone,true);
  assert.ok(strong.result.collapse&&strong.result.fraction>.85);
  assert.ok(strong.result.pistonTravel>0&&strong.frames.length>=3);
  assert.deepEqual(strong.frames.at(-1),strong.packing);
  assert.ok(strong.frames.every(s=>s.beads.length===47&&byId(s,2)===undefined));
  const distances=strong.packing.beads.map(b=>Math.hypot(b.x-byId(start,b.id).x,b.y-byId(start,b.id).y));
  assert.equal(strong.result.moved,distances.filter(d=>d>=pullCriteria.displacement).length);
  assert.equal(strong.result.collapse,strong.result.fraction>=pullCriteria.fraction);
  assert.deepEqual(pullBead(start,2,{frames:0}).packing,strong.packing);
  assert.deepEqual(start,fixture);
});

test('altering optical classifications alone cannot alter removal mechanics',()=>{
  const p=structuredClone(fixture);
  for(const b of p.beads){b.backbone=!b.backbone;b.load=0;}
  for(const c of p.contacts){c.backbone=!c.backbone;c.force=0;}
  const baseline=pullBead(fixture,2,{frames:0}),altered=pullBead(p,2,{frames:0});
  assert.deepEqual(altered.packing,baseline.packing);
  assert.equal(altered.result.fraction,baseline.result.fraction);
});

test('compression, zero preload and a local probe change a single preparation through contact mechanics',()=>{
  const loose=createPacking({pressure:0});
  assert.ok(loose.beads.every(b=>b.load<.001));
  const loaded=changePressure(loose,2,{frames:8}).packing;
  assert.ok(loaded.piston>loose.piston);
  assert.ok(Math.abs(reaction(loaded,'piston')-loaded.width*2)<.002);
  const poked=pokePacking(fixture,.7,{frames:10});
  assert.ok(poked.packing.probe&&reaction(poked.packing,'probe')>1);
  assert.ok(poked.packing.residual<1e-4);
  const retract=pokePacking(poked.packing,0,{frames:0}).packing;
  assert.equal(retract.probe,null);assert.equal(reaction(retract,'probe'),0);
  assert.deepEqual(fixture,createPacking());
});
