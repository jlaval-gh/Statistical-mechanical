// Q is measured in Q_j, time in t_f, and throughput in Q_j/t_f.
const q0 = 0.08;
const q1 = 0.78;
const span = q1 - q0;
const halfBlocking = 0.45;
const phiMax = 0.55;

function equilibrium(q) {
  return phiMax * q * q / (halfBlocking ** 2 + q * q);
}

function equilibriumSlope(q) {
  return 2 * phiMax * halfBlocking ** 2 * q / (halfBlocking ** 2 + q * q) ** 2;
}

function readout(phase, ramp, q, phi) {
  const envelope = q * (1 - q);
  const phiEq = equilibrium(q);
  return {
    phase, t: phase * ramp, branch: phase <= 1 ? 'loading' : 'unloading',
    q, phiEq, phi, envelope, flow: (1 - phi) * envelope, eqFlow: (1 - phiEq) * envelope
  };
}

// Exact exponential response to a target interpolated linearly between two
// consecutive grid points. Both weights remain accurate as dt/tau tends to 0.
function relaxationWeights(k) {
  const gain = -Math.expm1(-k);
  const endWeight = k < 0.001
    ? k * (0.5 + k * (-1 / 6 + k * (1 / 24 - k / 120)))
    : 1 - gain / k;
  return {gain, endWeight};
}

// One loading ramp followed by one unloading ramp, starting in equilibrium.
// The end state retains memory; a second run starts from equilibrium again.
export function makeCityCycle({tau = 2, ramp = 4, steps = 600} = {}) {
  if (!Number.isFinite(tau) || tau < 0 || !Number.isFinite(ramp) || ramp <= 0) {
    throw new RangeError('Relaxation time must be nonnegative and ramp duration must be positive.');
  }
  if (!Number.isSafeInteger(steps) || steps < 2) {
    throw new RangeError('Use at least two steps per leg of the cycle.');
  }
  const de = tau / ramp;
  const {gain, endWeight} = relaxationWeights(ramp / steps / tau);
  const samples = [];
  let phi = equilibrium(q0), previousTarget = phi;
  for (let i = 0; i <= 2 * steps; i++) {
    const phase = i / steps;
    // Integer indices ensure equal-Q samples on opposite limbs coincide.
    const index = Math.min(i, 2 * steps - i);
    const q = q0 + span * (index / steps);
    const target = equilibrium(q);
    if (tau === 0) phi = target;
    else phi += gain * (previousTarget - phi) + endWeight * (target - previousTarget);
    samples.push(readout(phase, ramp, q, phi));
    previousTarget = target;
  }

  // Integrate the signed vertical separation on the same Q grid. A residual
  // gap at Q0 closes vertically and contributes zero to the integral.
  const dq = span / steps;
  let area = 0, i0 = 0;
  for (let i = 0; i <= steps; i++) {
    const up = samples[i], down = samples[2 * steps - i];
    const weight = dq * (i === 0 || i === steps ? 0.5 : 1);
    area += weight * (up.flow - down.flow);
    i0 += weight * span * up.envelope * equilibriumSlope(up.q);
  }
  return {tau, ramp, de, steps, samples, area, i0, normalizedArea: area / i0};
}

export function sampleCityCycle(cycle, phase) {
  if (!Number.isFinite(phase)) throw new RangeError('Phase must be finite.');
  const at = Math.max(0, Math.min(phase, 2));
  const index = at * cycle.steps;
  const left = cycle.samples[Math.floor(index)];
  if (Number.isInteger(index)) return left;
  const right = cycle.samples[Math.ceil(index)];
  const fraction = index - Math.floor(index);
  const q = left.q + fraction * (right.q - left.q);
  const phi = cycle.tau === 0 ? equilibrium(q) : left.phi + fraction * (right.phi - left.phi);
  return readout(at, cycle.ramp, q, phi);
}

let sweep;
export function cityLossSweep() {
  if (sweep) return sweep;
  // Sweep the driving rate at fixed tau=2, using the figure's range of r.
  const measure = de => ({de, normalizedArea: makeCityCycle({tau: 2, ramp: 2 / de}).normalizedArea});
  const low = 0.003 * 2 / span, high = 6 * 2 / span;
  const points = Array.from({length: 64}, (_, i) => measure(low * (high / low) ** (i / 63)));
  const best = points.reduce((a, b) => b.normalizedArea > a.normalizedArea ? b : a);
  const index = points.indexOf(best);
  // Refine the smooth, single peak bracketed by its two neighboring samples.
  let a = points[index - 1].de, b = points[index + 1].de;
  for (let i = 0; i < 24; i++) {
    const third = (b - a) / 3;
    if (measure(a + third).normalizedArea < measure(b - third).normalizedArea) a += third;
    else b -= third;
  }
  sweep = {points, peak: measure((a + b) / 2)};
  return sweep;
}
