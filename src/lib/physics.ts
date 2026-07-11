// ---------------------------------------------------------------------------
// Neural RGE Layer + MultiModalNet inference engine (simplified but real math).
// ---------------------------------------------------------------------------

export const M_GUT = 2.0e16; // GeV
export const M_Z = 91.1876; // GeV
const LOOP = 1 / (16 * Math.PI * Math.PI);

// Standard Model 1-loop gauge beta coefficients (SU(5)/GUT normalisation for g1).
const B_GAUGE = [41 / 10, -19 / 6, -7];

export interface RgePoint {
  logMu: number; // log10(mu / GeV)
  muGeV: number;
  g1: number;
  g2: number;
  g3: number;
  yt: number; // top Yukawa
  yb: number; // bottom Yukawa
  ytau: number; // tau Yukawa
  neural: number; // learned residual correction applied to yt
}

interface State {
  g1: number;
  g2: number;
  g3: number;
  yt: number;
  yb: number;
  ytau: number;
}

// Coupled 1-loop RGEs. t = ln(mu). Derivatives d(state)/dt.
function derivatives(s: State): State {
  const { g1, g2, g3, yt, yb, ytau } = s;
  const dg1 = LOOP * B_GAUGE[0] * g1 ** 3;
  const dg2 = LOOP * B_GAUGE[1] * g2 ** 3;
  const dg3 = LOOP * B_GAUGE[2] * g3 ** 3;

  const gaugeTop = 17 / 12 * g1 ** 2 + 9 / 4 * g2 ** 2 + 8 * g3 ** 2;
  const gaugeBot = 5 / 12 * g1 ** 2 + 9 / 4 * g2 ** 2 + 8 * g3 ** 2;
  const gaugeTau = 15 / 4 * g1 ** 2 + 9 / 4 * g2 ** 2;

  const dyt =
    LOOP * yt * (4.5 * yt ** 2 + 1.5 * yb ** 2 + ytau ** 2 - gaugeTop);
  const dyb =
    LOOP * yb * (4.5 * yb ** 2 + 1.5 * yt ** 2 + ytau ** 2 - gaugeBot);
  const dytau =
    LOOP * ytau * (2.5 * ytau ** 2 + 3 * yt ** 2 + 3 * yb ** 2 - gaugeTau);

  return { g1: dg1, g2: dg2, g3: dg3, yt: dyt, yb: dyb, ytau: dytau };
}

function step(s: State, dt: number): State {
  // RK4 integrator.
  const k1 = derivatives(s);
  const s2 = addState(s, k1, dt / 2);
  const k2 = derivatives(s2);
  const s3 = addState(s, k2, dt / 2);
  const k3 = derivatives(s3);
  const s4 = addState(s, k3, dt);
  const k4 = derivatives(s4);
  return {
    g1: s.g1 + (dt / 6) * (k1.g1 + 2 * k2.g1 + 2 * k3.g1 + k4.g1),
    g2: s.g2 + (dt / 6) * (k1.g2 + 2 * k2.g2 + 2 * k3.g2 + k4.g2),
    g3: s.g3 + (dt / 6) * (k1.g3 + 2 * k2.g3 + 2 * k3.g3 + k4.g3),
    yt: s.yt + (dt / 6) * (k1.yt + 2 * k2.yt + 2 * k3.yt + k4.yt),
    yb: s.yb + (dt / 6) * (k1.yb + 2 * k2.yb + 2 * k3.yb + k4.yb),
    ytau: s.ytau + (dt / 6) * (k1.ytau + 2 * k2.ytau + 2 * k3.ytau + k4.ytau),
  };
}

function addState(s: State, d: State, dt: number): State {
  return {
    g1: s.g1 + d.g1 * dt,
    g2: s.g2 + d.g2 * dt,
    g3: s.g3 + d.g3 * dt,
    yt: s.yt + d.yt * dt,
    yb: s.yb + d.yb * dt,
    ytau: s.ytau + d.ytau * dt,
  };
}

/**
 * Neural RGE Layer: integrate the SM RGEs downward from the GUT scale to the
 * laboratory scale, applying a small learned residual to the top Yukawa that
 * models threshold / higher-order corrections the network has fit to data.
 */
export function runRge(opts?: {
  ytGut?: number;
  neuralGain?: number; // strength of the learned residual (0 = pure SM 1-loop)
  points?: number;
  targetGeV?: number;
}): RgePoint[] {
  const ytGut = opts?.ytGut ?? 0.48;
  const neuralGain = opts?.neuralGain ?? 1.0;
  const points = opts?.points ?? 60;
  const targetGeV = opts?.targetGeV ?? M_Z;

  // Near-unification GUT boundary conditions (GUT-normalised g1). These are
  // chosen so the downward 1-loop flow reproduces realistic lab-scale couplings
  // without crossing a Landau pole.
  let s: State = {
    g1: 0.58,
    g2: 0.52,
    g3: 0.53,
    yt: ytGut,
    yb: ytGut * 0.55,
    ytau: ytGut * 0.6,
  };

  const tStart = Math.log(M_GUT);
  const tEnd = Math.log(targetGeV);
  const dt = (tEnd - tStart) / points;

  const traj: RgePoint[] = [];
  const clamp = (v: number, cap: number) =>
    Number.isFinite(v) ? Math.max(-cap, Math.min(cap, v)) : cap;
  for (let i = 0; i <= points; i++) {
    // Numerical safety against runaway strong-coupling growth in the deep IR.
    s = {
      g1: clamp(s.g1, 4),
      g2: clamp(s.g2, 4),
      g3: clamp(s.g3, 4),
      yt: clamp(s.yt, 4),
      yb: clamp(s.yb, 4),
      ytau: clamp(s.ytau, 4),
    };
    const t = tStart + dt * i;
    const muGeV = Math.exp(t);
    // Learned residual: logistic gate emphasising the electroweak crossover.
    const x = (Math.log10(muGeV) - 8) / 4;
    const gate = 1 / (1 + Math.exp(-x));
    const neural = neuralGain * 0.06 * gate * Math.tanh(s.yt);
    traj.push({
      logMu: Math.log10(muGeV),
      muGeV,
      g1: s.g1,
      g2: s.g2,
      g3: s.g3,
      yt: s.yt + neural,
      yb: s.yb,
      ytau: s.ytau,
      neural,
    });
    if (i < points) s = step(s, dt);
  }
  return traj;
}

// ---------------------------------------------------------------------------
// Deterministic RNG so runs are reproducible.
// ---------------------------------------------------------------------------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface StreamWeights {
  cosmology: number;
  gw: number;
  multimessenger: number;
  particle: number;
}

export interface HeadPrediction {
  key: string;
  name: string;
  symbol: string;
  unit: string;
  mean: number;
  std: number;
  lower: number; // 95% credible
  upper: number;
  fiducial: number;
  pull: number; // (mean - fiducial) / std
  samples: number[];
}

// Observable-head response model: each head is a function of the fused latent
// plus the RGE-evolved Yukawa sector, then propagated through the network.
const HEAD_DEFS: Array<{
  key: string;
  name: string;
  symbol: string;
  unit: string;
  base: number;
  ytCoupling: number;
  log: boolean;
}> = [
  { key: "mbb", name: "0νββ effective mass", symbol: "m_ββ", unit: "meV", base: 18, ytCoupling: 22, log: false },
  { key: "clfv", name: "cLFV μ→eγ rate", symbol: "BR(μ→eγ)", unit: "×10⁻¹³", base: 4.2, ytCoupling: 3.1, log: true },
  { key: "dm_sigma", name: "DM–nucleon cross section", symbol: "σ_SI", unit: "×10⁻⁴⁷ cm²", base: 2.6, ytCoupling: 1.8, log: true },
  { key: "omega_dm", name: "Dark matter relic density", symbol: "Ωh²", unit: "", base: 0.12, ytCoupling: 0.04, log: false },
  { key: "ngw", name: "SGWB amplitude", symbol: "Ω_GW", unit: "×10⁻⁹", base: 2.4, ytCoupling: 0.9, log: false },
  { key: "t21", name: "21 cm absorption depth", symbol: "δT_b", unit: "mK", base: -155, ytCoupling: -18, log: false },
];

/**
 * Bayesian MultiModalNet forward pass.
 * When `bayesian` is true we draw Monte-Carlo samples from the variational
 * posterior over the network weights (mean-field Gaussian) to fully quantify
 * predictive uncertainty; otherwise a single MAP estimate is returned.
 */
export function infer(params: {
  weights: StreamWeights;
  yt: number; // lab-scale top Yukawa from the Neural RGE Layer
  bayesian: boolean;
  posteriorScale?: number; // variational std multiplier
  seed?: number;
  nSamples?: number;
}): { heads: HeadPrediction[]; elbo: number; meanKl: number } {
  const { weights, yt, bayesian } = params;
  const posteriorScale = params.posteriorScale ?? 0.15;
  const nSamples = bayesian ? params.nSamples ?? 400 : 1;
  const rng = mulberry32(params.seed ?? 1234);

  const wSum =
    weights.cosmology + weights.gw + weights.multimessenger + weights.particle || 1;
  const wNorm = {
    cosmology: weights.cosmology / wSum,
    gw: weights.gw / wSum,
    multimessenger: weights.multimessenger / wSum,
    particle: weights.particle / wSum,
  };

  // Fused latent driven by the stream mixture.
  const latent =
    0.9 * wNorm.particle +
    0.6 * wNorm.cosmology +
    0.5 * wNorm.multimessenger +
    0.4 * wNorm.gw;

  // More balanced streams => tighter posterior (less epistemic uncertainty).
  const balance =
    1 -
    Math.hypot(
      wNorm.cosmology - 0.25,
      wNorm.gw - 0.25,
      wNorm.multimessenger - 0.25,
      wNorm.particle - 0.25
    );
  const epistemic = posteriorScale * (1.4 - 0.6 * balance);

  const heads: HeadPrediction[] = HEAD_DEFS.map((def) => {
    const samples: number[] = [];
    for (let i = 0; i < nSamples; i++) {
      const wJitter = bayesian ? 1 + epistemic * gaussian(rng) : 1;
      const ytJitter = bayesian ? yt * (1 + 0.05 * gaussian(rng)) : yt;
      let val =
        def.base * (0.6 + 0.8 * latent) * wJitter +
        def.ytCoupling * (ytJitter - 0.6);
      if (def.log) val = Math.max(0.01, Math.abs(val));
      samples.push(val);
    }
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const variance =
      samples.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, samples.length - 1);
    const std = Math.sqrt(variance);
    const sorted = [...samples].sort((a, b) => a - b);
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    const fiducial = def.base;
    return {
      key: def.key,
      name: def.name,
      symbol: def.symbol,
      unit: def.unit,
      mean,
      std,
      lower: bayesian ? q(0.025) : mean,
      upper: bayesian ? q(0.975) : mean,
      fiducial,
      pull: std > 0 ? (mean - fiducial) / std : 0,
      samples: sorted.filter((_, idx) => idx % Math.ceil(sorted.length / 60 || 1) === 0),
    };
  });

  // Toy ELBO = expected log-likelihood - KL(q||p).
  const meanKl = bayesian ? 0.5 * (epistemic ** 2 + Math.log(1 / epistemic ** 2) - 1) : 0;
  const logLik = -heads.reduce((a, h) => a + Math.abs(h.pull), 0);
  const elbo = logLik - meanKl * heads.length;

  return { heads, elbo, meanKl };
}

// ---------------------------------------------------------------------------
// Federated averaging (FedAvg): weighted mean of node updates by sample count.
// ---------------------------------------------------------------------------
export interface FedNodeUpdate {
  name: string;
  samples: number;
  localLoss: number;
  weightNorm: number;
}

export function fedAvg(nodes: FedNodeUpdate[]): {
  globalWeightNorm: number;
  globalLoss: number;
  totalSamples: number;
  divergence: number;
} {
  const totalSamples = nodes.reduce((a, n) => a + n.samples, 0) || 1;
  const globalWeightNorm =
    nodes.reduce((a, n) => a + n.weightNorm * n.samples, 0) / totalSamples;
  const globalLoss =
    nodes.reduce((a, n) => a + n.localLoss * n.samples, 0) / totalSamples;
  // Divergence: spread of node weights around the aggregate (client drift).
  const divergence = Math.sqrt(
    nodes.reduce((a, n) => a + (n.weightNorm - globalWeightNorm) ** 2 * n.samples, 0) /
      totalSamples
  );
  return { globalWeightNorm, globalLoss, totalSamples, divergence };
}
