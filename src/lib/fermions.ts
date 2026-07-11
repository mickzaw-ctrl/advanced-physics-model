// ---------------------------------------------------------------------------
// Fermion Mass Predictor v7.0
// Full Standard-Model fermion spectrum from Yukawa couplings, RGE running of
// individual Yukawas, and tests of real mass relations:
//   • Koide relation for charged leptons
//   • b–τ Yukawa unification at the GUT scale
//   • Froggatt–Nielsen (FN) texture: m_f = c_f · (v/√2) · λ^{n_f}
// ---------------------------------------------------------------------------

export const M_GUT = 2.0e16; // GeV
export const M_Z = 91.1876; // GeV
export const V_EW = 246.22; // GeV Higgs vacuum expectation value
export const V_OVER_SQRT2 = V_EW / Math.SQRT2; // ≈ 174.10 GeV
const LOOP = 1 / (16 * Math.PI * Math.PI);

export type FermionType = "up" | "down" | "lepton" | "neutrino";

export interface FermionDef {
  key: string;
  name: string;
  symbol: string;
  type: FermionType;
  generation: 1 | 2 | 3;
  charge: string; // electric charge label
  massGeV: number; // best-fit measured mass
  massErrGeV: number; // 1σ uncertainty
  scale: string; // scheme / reference scale of the quoted mass
  fnCharge: number; // default Froggatt–Nielsen power n_f
}

// Measured masses (PDG 2024): quarks in MS-bar at their natural scale,
// leptons as pole masses, neutrinos from oscillation + cosmology (normal order).
export const FERMIONS: FermionDef[] = [
  { key: "e", name: "Electron", symbol: "e", type: "lepton", generation: 1, charge: "−1", massGeV: 0.00051099895, massErrGeV: 1e-11, scale: "pole", fnCharge: 8 },
  { key: "mu", name: "Muon", symbol: "μ", type: "lepton", generation: 2, charge: "−1", massGeV: 0.1056583755, massErrGeV: 2.3e-9, scale: "pole", fnCharge: 5 },
  { key: "tau", name: "Tau", symbol: "τ", type: "lepton", generation: 3, charge: "−1", massGeV: 1.77686, massErrGeV: 0.00012, scale: "pole", fnCharge: 3 },
  { key: "u", name: "Up", symbol: "u", type: "up", generation: 1, charge: "+2/3", massGeV: 0.00216, massErrGeV: 0.0005, scale: "MS̄ 2 GeV", fnCharge: 8 },
  { key: "c", name: "Charm", symbol: "c", type: "up", generation: 2, charge: "+2/3", massGeV: 1.27, massErrGeV: 0.02, scale: "MS̄ m_c", fnCharge: 3 },
  { key: "t", name: "Top", symbol: "t", type: "up", generation: 3, charge: "+2/3", massGeV: 172.69, massErrGeV: 0.3, scale: "pole", fnCharge: 0 },
  { key: "d", name: "Down", symbol: "d", type: "down", generation: 1, charge: "−1/3", massGeV: 0.00467, massErrGeV: 0.0005, scale: "MS̄ 2 GeV", fnCharge: 7 },
  { key: "s", name: "Strange", symbol: "s", type: "down", generation: 2, charge: "−1/3", massGeV: 0.0934, massErrGeV: 0.0086, scale: "MS̄ 2 GeV", fnCharge: 5 },
  { key: "b", name: "Bottom", symbol: "b", type: "down", generation: 3, charge: "−1/3", massGeV: 4.18, massErrGeV: 0.03, scale: "MS̄ m_b", fnCharge: 3 },
  { key: "nu1", name: "Neutrino ν₁", symbol: "ν₁", type: "neutrino", generation: 1, charge: "0", massGeV: 1.0e-12, massErrGeV: 1e-12, scale: "cosmo", fnCharge: 12 },
  { key: "nu2", name: "Neutrino ν₂", symbol: "ν₂", type: "neutrino", generation: 2, charge: "0", massGeV: 8.6e-12, massErrGeV: 2e-12, scale: "Δm²₂₁", fnCharge: 11 },
  { key: "nu3", name: "Neutrino ν₃", symbol: "ν₃", type: "neutrino", generation: 3, charge: "0", massGeV: 5.05e-11, massErrGeV: 5e-12, scale: "Δm²₃₁", fnCharge: 11 },
];

export const TYPE_LABELS: Record<FermionType, string> = {
  up: "Up-type quark",
  down: "Down-type quark",
  lepton: "Charged lepton",
  neutrino: "Neutrino",
};

export function yukawaFromMass(massGeV: number): number {
  return (Math.SQRT2 * massGeV) / V_EW;
}
export function massFromYukawa(y: number): number {
  return (y * V_EW) / Math.SQRT2;
}

// ---------------------------------------------------------------------------
// Standard-Model background: run g1,g2,g3 and y_t upward from M_Z to M_GUT.
// ---------------------------------------------------------------------------
interface Bg {
  logMu: number; // log10(mu/GeV)
  t: number; // ln(mu)
  g1: number;
  g2: number;
  g3: number;
  yt: number;
}

const B_GAUGE = [41 / 10, -19 / 6, -7];

function smBackground(points = 120): Bg[] {
  // Measured couplings near M_Z (GUT-normalised g1).
  let g1 = 0.4626;
  let g2 = 0.6478;
  let g3 = 1.1666;
  let yt = 0.9369;
  const tStart = Math.log(M_Z);
  const tEnd = Math.log(M_GUT);
  const dt = (tEnd - tStart) / points;

  const out: Bg[] = [];
  for (let i = 0; i <= points; i++) {
    const t = tStart + dt * i;
    out.push({ logMu: t / Math.LN10, t, g1, g2, g3, yt });
    if (i < points) {
      // RK2 step for the background.
      const d1 = bgDeriv(g1, g2, g3, yt);
      const g1m = g1 + d1.g1 * dt * 0.5;
      const g2m = g2 + d1.g2 * dt * 0.5;
      const g3m = g3 + d1.g3 * dt * 0.5;
      const ytm = yt + d1.yt * dt * 0.5;
      const d2 = bgDeriv(g1m, g2m, g3m, ytm);
      g1 += d2.g1 * dt;
      g2 += d2.g2 * dt;
      g3 += d2.g3 * dt;
      yt += d2.yt * dt;
    }
  }
  return out;
}

function bgDeriv(g1: number, g2: number, g3: number, yt: number) {
  return {
    g1: LOOP * B_GAUGE[0] * g1 ** 3,
    g2: LOOP * B_GAUGE[1] * g2 ** 3,
    g3: LOOP * B_GAUGE[2] * g3 ** 3,
    yt:
      LOOP *
      yt *
      (4.5 * yt ** 2 - (17 / 12) * g1 ** 2 - (9 / 4) * g2 ** 2 - 8 * g3 ** 2),
  };
}

// Gauge anomalous-dimension coefficients per fermion type (1-loop).
function gaugeCoeffs(type: FermionType) {
  switch (type) {
    case "up":
      return { g1: 17 / 12, g2: 9 / 4, g3: 8, self: 4.5, topMix: 1.5 };
    case "down":
      return { g1: 5 / 12, g2: 9 / 4, g3: 8, self: 4.5, topMix: 1.5 };
    case "lepton":
      return { g1: 15 / 4, g2: 9 / 4, g3: 0, self: 2.5, topMix: 3 };
    case "neutrino":
      return { g1: 3 / 4, g2: 9 / 4, g3: 0, self: 2.5, topMix: 3 };
  }
}

export interface RunPoint {
  logMu: number;
  muGeV: number;
  yukawa: number;
  massGeV: number;
}

/**
 * Run a single fermion's Yukawa from M_Z up to M_GUT in the SM gauge/top
 * background. Returns the running Yukawa and the corresponding running mass.
 */
export function runFermionYukawa(fermionKey: string): RunPoint[] {
  const def = FERMIONS.find((f) => f.key === fermionKey);
  if (!def) return [];
  const bg = smBackground();
  const c = gaugeCoeffs(def.type);
  let y = yukawaFromMass(def.massGeV);
  const out: RunPoint[] = [];
  for (let i = 0; i < bg.length; i++) {
    const p = bg[i];
    out.push({
      logMu: p.logMu,
      muGeV: Math.exp(p.t),
      yukawa: y,
      massGeV: massFromYukawa(y),
    });
    if (i < bg.length - 1) {
      const dt = bg[i + 1].t - p.t;
      const gaugePart =
        c.g3 * p.g3 ** 2 + c.g2 * p.g2 ** 2 + c.g1 * p.g1 ** 2;
      const selfPart =
        (def.generation === 3 ? c.self * y ** 2 + c.topMix * p.yt ** 2 : 0);
      const gamma = LOOP * (selfPart - gaugePart);
      // RK2
      const k1 = y * gamma;
      const yMid = y + k1 * dt * 0.5;
      const gamma2 = LOOP * (selfPart - gaugePart);
      const k2 = yMid * gamma2;
      y = Math.max(1e-18, y + k2 * dt);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Koide relation:  Q = (Σ m) / (Σ √m)²  →  exactly 2/3 for charged leptons.
// ---------------------------------------------------------------------------
export function koide(masses: number[]): { Q: number; target: number; deviation: number } {
  const sum = masses.reduce((a, m) => a + m, 0);
  const sqrtSum = masses.reduce((a, m) => a + Math.sqrt(m), 0);
  const Q = sum / sqrtSum ** 2;
  const target = 2 / 3;
  return { Q, target, deviation: (Q - target) / target };
}

// ---------------------------------------------------------------------------
// b–τ unification: run y_b and y_τ up and report their ratio at M_GUT.
// ---------------------------------------------------------------------------
export function bTauUnification(): {
  logMu: number;
  ratio: number;
  yb: number;
  ytau: number;
}[] {
  const b = runFermionYukawa("b");
  const tau = runFermionYukawa("tau");
  return b.map((p, i) => ({
    logMu: p.logMu,
    yb: p.yukawa,
    ytau: tau[i].yukawa,
    ratio: p.yukawa / tau[i].yukawa,
  }));
}

// ---------------------------------------------------------------------------
// Froggatt–Nielsen texture prediction.
// Zeroth-order prediction sets every O(1) coefficient c_f = 1.
// The fitted coefficient c_f = m_measured / (v/√2 · λ^{n_f}) measures naturalness.
// ---------------------------------------------------------------------------
export interface FnResult {
  key: string;
  symbol: string;
  name: string;
  type: FermionType;
  fnCharge: number;
  measuredGeV: number;
  predictedGeV: number; // c=1 prediction
  coefficient: number; // fitted O(1) coefficient
  logResidual: number; // log10(measured/predicted)
}

export function froggattNielsen(
  lambda: number,
  charges?: Record<string, number>
): { results: FnResult[]; naturalness: number; chi2Log: number } {
  const results: FnResult[] = FERMIONS.filter((f) => f.type !== "neutrino").map(
    (f) => {
      const n = charges?.[f.key] ?? f.fnCharge;
      const predicted = V_OVER_SQRT2 * lambda ** n;
      const coefficient = f.massGeV / predicted;
      return {
        key: f.key,
        symbol: f.symbol,
        name: f.name,
        type: f.type,
        fnCharge: n,
        measuredGeV: f.massGeV,
        predictedGeV: predicted,
        coefficient,
        logResidual: Math.log10(f.massGeV / predicted),
      };
    }
  );
  // Naturalness: geometric closeness of coefficients to 1 (1 = perfect).
  const logs = results.map((r) => Math.abs(Math.log(r.coefficient)));
  const meanAbsLog = logs.reduce((a, b) => a + b, 0) / logs.length;
  const naturalness = Math.exp(-meanAbsLog);
  const chi2Log = results.reduce((a, r) => a + r.logResidual ** 2, 0);
  return { results, naturalness, chi2Log };
}

// ---------------------------------------------------------------------------
// Full spectrum snapshot for the dashboard.
// ---------------------------------------------------------------------------
export function spectrum() {
  const rows = FERMIONS.map((f) => ({
    ...f,
    yukawa: yukawaFromMass(f.massGeV),
  }));
  const leptonMasses = ["e", "mu", "tau"].map(
    (k) => FERMIONS.find((f) => f.key === k)!.massGeV
  );
  return {
    fermions: rows,
    koide: koide(leptonMasses),
  };
}
