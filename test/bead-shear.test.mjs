import test from 'node:test';
import assert from 'node:assert/strict';
import {shearGeometry} from '../dist/bead-shear.mjs';

test('sliding hard discs conserve contact, open pore space and re-seat after one pitch', () => {
  const seated=shearGeometry(0), crest=shearGeometry(.5);
  assert.equal(seated.dilation,0);
  assert.deepEqual(shearGeometry(1),seated);
  assert.equal(crest.spacing,1);
  assert.ok(crest.poreFraction>seated.poreFraction);
  for(const slip of [.1,.25,.5,.75,.9]) {
    const {spacing}=shearGeometry(slip);
    assert.ok(Math.abs((slip-.5)**2+spacing**2-1)<1e-12);
    assert.ok(Math.abs(spacing-shearGeometry(1-slip).spacing)<1e-12);
  }
});
