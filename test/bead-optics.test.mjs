import test from 'node:test';
import assert from 'node:assert/strict';
import {discOptics,transmittedLight} from '../dist/bead-optics.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
test('single-disc analyzer obeys Malus’ law without load and the opposite filter settings are complementary',()=>{
  const p=discOptics(.21,.57);
  for(const angle of [0,30,45,90])close(transmittedLight(p.order,p.axis,0,angle),Math.cos(angle*Math.PI/180)**2);
  for(const force of [.1,1,3])close(transmittedLight(p.order,p.axis,force,0)+transmittedLight(p.order,p.axis,force,90),1);
});
test('diametral field is symmetric and increasing load produces repeated center fringes',()=>{
  const center=discOptics(0,0);
  close(center.order,1);
  close(discOptics(.24,.63).order,discOptics(-.24,-.63).order);
  for(const load of [.5,1.5,2.5])close(transmittedLight(center.order,center.axis,load,90),1);
  for(const load of [0,1,2])close(transmittedLight(center.order,center.axis,load,90),0);
});
