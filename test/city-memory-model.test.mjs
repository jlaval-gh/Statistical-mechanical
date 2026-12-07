import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCityCycle, sampleCityCycle, cityLossSweep} from '../dist/city-memory-model.mjs';

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}

test('triangular accumulation starts in equilibrium, retains memory on return and preserves capacity bounds', () => {
  const c = makeCityCycle();
  const at = phase => sampleCityCycle(c, phase);
  close(at(0).phi, at(0).phiEq);
  close(at(0).q, .08);
  close(at(1).q, .78);
  close(at(2).q, .08);
  close(at(2).t, 2 * c.ramp);
  assert.ok(at(2).phi > at(0).phi);
  assert.ok(at(1.01).phi > at(1).phi, 'clusters continue forming just past reversal');
  for (const s of c.samples) {
    assert.ok(s.phi >= 0 && s.phi < .55);
    assert.ok(s.flow >= 0 && s.flow <= s.envelope);
    close(s.flow, (1 - s.phi) * s.q * (1 - s.q));
  }
  const up = at(.66371), down = at(2 - .66371);
  close(up.q, down.q);
  assert.ok(up.phi < down.phi && up.flow > down.flow);
});

test('instantaneous relaxation retraces the equilibrium MFD even between samples', () => {
  const c = makeCityCycle({tau: 0, ramp: 2});
  assert.equal(c.normalizedArea, 0);
  for (const s of [...c.samples, sampleCityCycle(c, 1.4321)]) {
    assert.equal(s.phi, s.phiEq);
    assert.equal(s.flow, s.eqFlow);
  }
});

test('four figure driving rates reproduce the normalized areas and quasi-static normalization', () => {
  // Independent figure calculation uses RK4 and trapezoidal integration.
  const cases = [[.02,.109086061],[.08,.330510507],[.22,.413113622],[1,.196042822]];
  for (const [rate,expected] of cases) {
    const c = makeCityCycle({tau: 2, ramp: .7 / rate});
    close(c.i0, .05623090358887013);
    close(c.normalizedArea, expected, 3e-7);
    close(c.area / c.i0, expected, 3e-7);
  }
});

test('rescaling both times preserves dimensionless trajectories, with linear and inverse loss limits', () => {
  const slow = makeCityCycle({tau: 4, ramp: 8});
  const fast = makeCityCycle({tau: .4, ramp: .8});
  close(slow.de, fast.de);
  close(slow.area, fast.area);
  for (let i = 0; i < slow.samples.length; i += 17) {
    close(slow.samples[i].phi, fast.samples[i].phi);
    close(slow.samples[i].t, 10 * fast.samples[i].t);
  }
  const small = makeCityCycle({tau: .0001, ramp: 1});
  close(small.normalizedArea / (2 * small.de), 1, .001);
  const large = makeCityCycle({tau: 1000, ramp: 1});
  const larger = makeCityCycle({tau: 10000, ramp: 1});
  close(large.normalizedArea / larger.normalizedArea, 10, .02);
});

test('the refined finite-pulse loss peak lies inside the driving sweep near 0.53', () => {
  const {points, peak} = cityLossSweep();
  assert.equal(points.length, 64);
  close(peak.de, .53, .006);
  close(peak.normalizedArea, .41755, .00005);
  assert.ok(points.every((p, i) => p.normalizedArea <= peak.normalizedArea
    && (!i || p.de > points[i - 1].de)));
  for (const factor of [.98, 1.02]) {
    assert.ok(makeCityCycle({tau: 2, ramp: 2 / (factor * peak.de)}).normalizedArea < peak.normalizedArea);
  }
});
