"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LineChart, type Series } from "./charts";

type Fermion = {
  key: string;
  name: string;
  symbol: string;
  type: "up" | "down" | "lepton" | "neutrino";
  generation: number;
  charge: string;
  massGeV: number;
  massErrGeV: number;
  scale: string;
  fnCharge: number;
  yukawa: number;
};

type Koide = { Q: number; target: number; deviation: number };
type BTau = { logMu: number; ratio: number; yb: number; ytau: number }[];
type RunPoint = { logMu: number; muGeV: number; yukawa: number; massGeV: number };

type FnResult = {
  key: string;
  symbol: string;
  name: string;
  type: string;
  fnCharge: number;
  measuredGeV: number;
  predictedGeV: number;
  coefficient: number;
  logResidual: number;
};

type Fit = {
  id: number;
  label: string;
  lambda: number;
  naturalness: number;
  chi2Log: number;
  koideQ: number;
  createdAt: string;
};

const TYPE_COLOR: Record<string, string> = {
  up: "#f472b6",
  down: "#38bdf8",
  lepton: "#34d399",
  neutrino: "#a78bfa",
};

export default function FermionPredictor() {
  const [fermions, setFermions] = useState<Fermion[]>([]);
  const [koide, setKoide] = useState<Koide | null>(null);
  const [bTau, setBTau] = useState<BTau>([]);

  const [selected, setSelected] = useState("b");
  const [runTraj, setRunTraj] = useState<RunPoint[]>([]);

  const [lambda, setLambda] = useState(0.225);
  const [charges, setCharges] = useState<Record<string, number>>({});
  const [fn, setFn] = useState<{
    results: FnResult[];
    naturalness: number;
    chi2Log: number;
  } | null>(null);
  const [label, setLabel] = useState("FN scenario v1");
  const [fits, setFits] = useState<Fit[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/fermions")
      .then((r) => r.json())
      .then((d) => {
        setFermions(d.fermions);
        setKoide(d.koide);
        setBTau(d.bTau);
        const init: Record<string, number> = {};
        for (const f of d.fermions as Fermion[]) {
          if (f.type !== "neutrino") init[f.key] = f.fnCharge;
        }
        setCharges(init);
      });
    loadFits();
  }, []);

  const loadFits = useCallback(async () => {
    const r = await fetch("/api/fermions/fit");
    const d = await r.json();
    setFits(d.fits);
  }, []);

  useEffect(() => {
    fetch(`/api/fermions?run=${selected}`)
      .then((r) => r.json())
      .then((d) => setRunTraj(d.trajectory));
  }, [selected]);

  const runFit = useCallback(
    async (persist: boolean) => {
      if (persist) setSaving(true);
      try {
        const r = await fetch("/api/fermions/fit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lambda, charges, label, persist }),
        });
        const d = await r.json();
        setFn({ results: d.results, naturalness: d.naturalness, chi2Log: d.chi2Log });
        if (persist) loadFits();
      } finally {
        if (persist) setSaving(false);
      }
    },
    [lambda, charges, label, loadFits]
  );

  useEffect(() => {
    if (Object.keys(charges).length === 0) return;
    const t = setTimeout(() => runFit(false), 150);
    return () => clearTimeout(t);
  }, [charges, lambda, runFit]);

  const runSeries: Series[] = useMemo(
    () =>
      runTraj.length
        ? [
            {
              label: "y_f",
              color: TYPE_COLOR[fermions.find((f) => f.key === selected)?.type ?? "up"],
              points: runTraj.map((p) => ({ x: p.logMu, y: Math.log10(p.yukawa) })),
            },
          ]
        : [],
    [runTraj, selected, fermions]
  );

  const bTauSeries: Series[] = useMemo(
    () =>
      bTau.length
        ? [{ label: "y_b / y_τ", color: "#fbbf24", points: bTau.map((p) => ({ x: p.logMu, y: p.ratio })) }]
        : [],
    [bTau]
  );

  const gutRatio = bTau.length ? bTau[bTau.length - 1].ratio : 0;

  // FN prediction chart: measured vs predicted across the spectrum (log mass).
  const fnSeries: Series[] = useMemo(() => {
    if (!fn) return [];
    const ordered = [...fn.results].sort((a, b) => a.predictedGeV - b.predictedGeV);
    return [
      {
        label: "measured",
        color: "#34d399",
        points: ordered.map((r, i) => ({ x: i, y: Math.log10(r.measuredGeV) })),
      },
      {
        label: "FN predicted (c=1)",
        color: "#f472b6",
        points: ordered.map((r, i) => ({ x: i, y: Math.log10(r.predictedGeV) })),
      },
    ];
  }, [fn]);

  const chargedFermions = fermions.filter((f) => f.type !== "neutrino");

  return (
    <main className="mx-auto max-w-7xl px-5 py-10">
      {/* HEADER */}
      <header className="mb-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-pink-300">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-pink-400" />
            standard-model flavour sector
          </div>
          <Link href="/" className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-400 hover:text-sky-300">
            ← MultiModalNet
          </Link>
        </div>
        <h1 className="mt-3 text-[clamp(2rem,5vw,3.5rem)] font-bold leading-[1.05] text-slate-50">
          Fermion Mass Predictor
          <span className="block bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent">
            v7.0 — Yukawa, RGE & mass relations
          </span>
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-400">
          Reconstruct the entire Standard-Model fermion spectrum from Yukawa couplings, run each Yukawa across 14 orders
          of magnitude in energy, and test the Koide relation, b–τ unification and a Froggatt–Nielsen texture that
          explains the mass hierarchy with O(1) coefficients.
        </p>
        <nav className="mt-6 flex flex-wrap gap-2 text-xs">
          {[
            ["#spectrum", "Spectrum"],
            ["#running", "RGE running"],
            ["#relations", "Mass relations"],
            ["#fn", "Froggatt–Nielsen"],
            ["#saved", "Saved fits"],
          ].map(([href, l]) => (
            <a key={href} href={href} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-slate-300 transition hover:border-pink-400 hover:text-pink-300">
              {l}
            </a>
          ))}
        </nav>
      </header>

      {/* SPECTRUM */}
      <Section id="spectrum" eyebrow="Observed" title="The fermion mass spectrum" blurb="Measured masses span twelve orders of magnitude — from the neutrinos to the top quark. Each mass fixes a Yukawa coupling y = √2·m/v with v = 246.22 GeV.">
        <SpectrumChart fermions={fermions} />
        <div className="panel mt-5 overflow-hidden rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">Fermion</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Gen</th>
                <th className="px-4 py-3">Q</th>
                <th className="px-4 py-3 text-right">Mass</th>
                <th className="px-4 py-3 text-right">Yukawa y_f</th>
                <th className="px-4 py-3">Scheme</th>
              </tr>
            </thead>
            <tbody>
              {fermions.map((f) => (
                <tr key={f.key} className="border-t border-white/5">
                  <td className="px-4 py-2.5">
                    <span className="font-mono text-base" style={{ color: TYPE_COLOR[f.type] }}>{f.symbol}</span>
                    <span className="ml-2 text-slate-300">{f.name}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-400">{f.type}</td>
                  <td className="px-4 py-2.5 text-slate-400">{f.generation}</td>
                  <td className="px-4 py-2.5 text-slate-400">{f.charge}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-100">{fmtMass(f.massGeV)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-sky-300">{f.yukawa.toExponential(2)}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{f.scale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* RGE RUNNING */}
      <Section id="running" eyebrow="Renormalisation group" title="Running Yukawa couplings" blurb="Integrating the 1-loop RGEs in the SM gauge + top background evolves each Yukawa from M_Z to the GUT scale. QCD drives quark Yukawas down at high energy; leptons barely run.">
        <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
          <div className="panel flex flex-col gap-1.5 rounded-2xl p-3">
            <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Select fermion</p>
            {chargedFermions.map((f) => (
              <button
                key={f.key}
                onClick={() => setSelected(f.key)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${selected === f.key ? "bg-white/10" : "hover:bg-white/5"}`}
              >
                <span>
                  <span className="font-mono" style={{ color: TYPE_COLOR[f.type] }}>{f.symbol}</span>
                  <span className="ml-2 text-slate-300">{f.name}</span>
                </span>
                {selected === f.key && <span className="text-pink-300">●</span>}
              </button>
            ))}
          </div>
          <div className="panel rounded-2xl p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-slate-300">
                log₁₀ y for <span className="font-mono text-pink-300">{fermions.find((f) => f.key === selected)?.symbol}</span> vs energy scale
              </p>
              {runTraj.length > 0 && (
                <p className="text-xs text-slate-400">
                  y(M_Z) = <b className="text-slate-200">{runTraj[0].yukawa.toExponential(2)}</b> → y(M_GUT) ={" "}
                  <b className="text-slate-200">{runTraj[runTraj.length - 1].yukawa.toExponential(2)}</b>
                </p>
              )}
            </div>
            <LineChart series={runSeries} xLabel="log₁₀(μ / GeV)   —   M_Z → M_GUT" yLabel="log₁₀ y" logX />
          </div>
        </div>
      </Section>

      {/* MASS RELATIONS */}
      <Section id="relations" eyebrow="Symmetry hints" title="Fermion mass relations" blurb="Two celebrated near-coincidences: the Koide formula for charged leptons sits astonishingly close to 2/3, and the bottom/tau Yukawa ratio approaches unity at the GUT scale — a hallmark of grand unification.">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="panel rounded-2xl p-5">
            <h3 className="text-base font-semibold text-slate-100">Koide relation</h3>
            <p className="mt-1 font-mono text-xs text-slate-400">Q = (mₑ + m_μ + m_τ) / (√mₑ + √m_μ + √m_τ)²</p>
            {koide && (
              <>
                <div className="mt-4 flex items-end gap-3">
                  <span className="text-4xl font-bold text-emerald-300">{koide.Q.toFixed(6)}</span>
                  <span className="pb-1 text-sm text-slate-400">target = 2/3 = {koide.target.toFixed(6)}</span>
                </div>
                <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-black/40">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" style={{ width: `${Math.max(2, 100 - Math.abs(koide.deviation) * 4000)}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Deviation from 2/3: <b className="text-slate-300">{(koide.deviation * 100).toFixed(4)}%</b>. This
                  ~10⁻⁴ agreement with pole masses has no accepted explanation in the Standard Model.
                </p>
              </>
            )}
          </div>
          <div className="panel rounded-2xl p-5">
            <h3 className="text-base font-semibold text-slate-100">b–τ Yukawa unification</h3>
            <p className="mt-1 text-xs text-slate-400">Ratio y_b / y_τ running up to the GUT scale</p>
            <div className="mt-2">
              <LineChart series={bTauSeries} height={170} xLabel="log₁₀(μ / GeV)" logX />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              At M_GUT the ratio is <b className="text-amber-300">{gutRatio.toFixed(2)}</b>. In the pure SM it lands
              near ~0.7–1; minimal SU(5) predicts exactly 1 — extra field content (SUSY) sharpens the unification.
            </p>
          </div>
        </div>
      </Section>

      {/* FROGGATT-NIELSEN */}
      <Section id="fn" eyebrow="Flavour model" title="Froggatt–Nielsen texture" blurb="A single small parameter λ and integer flavour charges reproduce the hierarchy: m_f = c_f · (v/√2) · λ^{n_f}. With every O(1) coefficient set to 1, the model predicts masses across the whole spectrum to within order-unity factors.">
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <div className="panel flex flex-col gap-3 rounded-2xl p-4">
            <Slider label="Expansion parameter λ" value={lambda} min={0.1} max={0.4} step={0.005} onChange={setLambda} />
            <p className="text-[11px] text-slate-500">Cabibbo-like value λ ≈ 0.225 is favoured by the CKM matrix.</p>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {chargedFermions.map((f) => (
                <label key={f.key} className="rounded-lg bg-black/30 p-2 text-center">
                  <span className="block font-mono text-sm" style={{ color: TYPE_COLOR[f.type] }}>{f.symbol}</span>
                  <input
                    type="number"
                    min={0}
                    max={16}
                    value={charges[f.key] ?? f.fnCharge}
                    onChange={(e) =>
                      setCharges((c) => ({ ...c, [f.key]: parseInt(e.target.value || "0", 10) }))
                    }
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-1 py-1 text-center text-sm text-slate-100 outline-none focus:border-pink-400"
                  />
                  <span className="mt-0.5 block text-[9px] text-slate-500">n_f</span>
                </label>
              ))}
            </div>
            {fn && (
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="rounded-lg bg-black/30 p-2">
                  <p className="text-slate-500">Naturalness</p>
                  <p className="font-bold text-emerald-300">{(fn.naturalness * 100).toFixed(1)}%</p>
                </div>
                <div className="rounded-lg bg-black/30 p-2">
                  <p className="text-slate-500">χ²(log)</p>
                  <p className="font-bold text-sky-300">{fn.chi2Log.toFixed(3)}</p>
                </div>
              </div>
            )}
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-pink-400"
              placeholder="Scenario label"
            />
            <button
              onClick={() => runFit(true)}
              disabled={saving}
              className="glow-ring rounded-xl bg-pink-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-pink-400 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save scenario"}
            </button>
          </div>

          <div className="flex flex-col gap-4">
            <div className="panel rounded-2xl p-4">
              <p className="mb-2 text-sm text-slate-300">Predicted vs measured masses (log₁₀ GeV)</p>
              <LineChart series={fnSeries} height={200} xLabel="fermions ordered by predicted mass" yLabel="log₁₀ m/GeV" />
              <div className="mt-1 flex gap-4 text-[11px] text-slate-400">
                <span><span className="text-emerald-400">━</span> measured</span>
                <span><span className="text-pink-400">━</span> FN prediction (c=1)</span>
              </div>
            </div>
            <div className="panel overflow-hidden rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">f</th>
                    <th className="px-4 py-2.5 text-center">n_f</th>
                    <th className="px-4 py-2.5 text-right">Predicted (c=1)</th>
                    <th className="px-4 py-2.5 text-right">Measured</th>
                    <th className="px-4 py-2.5 text-right">Coefficient c_f</th>
                  </tr>
                </thead>
                <tbody>
                  {fn?.results.map((r) => (
                    <tr key={r.key} className="border-t border-white/5">
                      <td className="px-4 py-2 font-mono" style={{ color: TYPE_COLOR[r.type] }}>{r.symbol}</td>
                      <td className="px-4 py-2 text-center text-slate-400">{r.fnCharge}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-300">{fmtMass(r.predictedGeV)}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-100">{fmtMass(r.measuredGeV)}</td>
                      <td className="px-4 py-2 text-right">
                        <CoeffBadge c={r.coefficient} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Section>

      {/* SAVED FITS */}
      <Section id="saved" eyebrow="Provenance" title="Saved scenarios" blurb="Every saved Froggatt–Nielsen scenario is persisted to PostgreSQL with its naturalness score, χ² and Koide value.">
        <div className="panel overflow-hidden rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3 text-right">λ</th>
                <th className="px-4 py-3 text-right">Naturalness</th>
                <th className="px-4 py-3 text-right">χ²(log)</th>
                <th className="px-4 py-3 text-right">Koide Q</th>
                <th className="px-4 py-3">When</th>
              </tr>
            </thead>
            <tbody>
              {fits.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">No scenarios saved yet.</td>
                </tr>
              )}
              {fits.map((f) => (
                <tr key={f.id} className="border-t border-white/5">
                  <td className="px-4 py-3 text-slate-500">{f.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-100">{f.label}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-300">{f.lambda.toFixed(3)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-300">{(f.naturalness * 100).toFixed(1)}%</td>
                  <td className="px-4 py-3 text-right tabular-nums text-sky-300">{f.chi2Log.toFixed(3)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-300">{f.koideQ.toFixed(5)}</td>
                  <td className="px-4 py-3 text-slate-400">{new Date(f.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <footer className="mt-16 border-t border-white/5 pt-6 text-center text-xs text-slate-500">
        Fermion Mass Predictor v7.0 · Yukawa reconstruction · 1-loop RGE running · Koide & b–τ tests · Froggatt–Nielsen texture
      </footer>
    </main>
  );
}

/* ---------- spectrum bar chart ---------- */
function SpectrumChart({ fermions }: { fermions: Fermion[] }) {
  if (!fermions.length) return null;
  const items = [...fermions].sort((a, b) => a.massGeV - b.massGeV);
  const logs = items.map((f) => Math.log10(f.massGeV));
  const min = Math.min(...logs);
  const max = Math.max(...logs);
  return (
    <div className="panel rounded-2xl p-5">
      <div className="flex items-end justify-between gap-1.5" style={{ height: 220 }}>
        {items.map((f) => {
          const h = ((Math.log10(f.massGeV) - min) / (max - min || 1)) * 100;
          return (
            <div key={f.key} className="flex flex-1 flex-col items-center justify-end">
              <span className="mb-1 font-mono text-[10px] text-slate-400">{fmtMass(f.massGeV)}</span>
              <div
                className="w-full rounded-t"
                style={{ height: `${Math.max(3, h)}%`, background: TYPE_COLOR[f.type], opacity: 0.85 }}
                title={`${f.name}: ${fmtMass(f.massGeV)}`}
              />
              <span className="mt-1.5 font-mono text-sm" style={{ color: TYPE_COLOR[f.type] }}>{f.symbol}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        {(["up", "down", "lepton", "neutrino"] as const).map((t) => (
          <span key={t} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 rounded" style={{ background: TYPE_COLOR[t] }} />
            <span className="capitalize text-slate-400">{t}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */
function Section({ id, eyebrow, title, blurb, children }: { id: string; eyebrow: string; title: string; blurb: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-16 scroll-mt-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-pink-300">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold text-slate-50">{title}</h2>
      <p className="mt-2 mb-6 max-w-3xl text-sm leading-relaxed text-slate-400">{blurb}</p>
      {children}
    </section>
  );
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-slate-100">{value.toFixed(3)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full" />
    </label>
  );
}

function CoeffBadge({ c }: { c: number }) {
  const dev = Math.abs(Math.log10(c));
  const color = dev < 0.3 ? "#34d399" : dev < 0.7 ? "#fbbf24" : "#f87171";
  return (
    <span className="rounded-md px-2 py-1 font-mono text-[11px] font-semibold tabular-nums" style={{ background: `${color}22`, color }}>
      {c.toFixed(2)}
    </span>
  );
}

function fmtMass(m: number): string {
  if (m >= 1) return `${m.toFixed(2)} GeV`;
  if (m >= 1e-3) return `${(m * 1e3).toFixed(m * 1e3 >= 10 ? 1 : 2)} MeV`;
  if (m >= 1e-6) return `${(m * 1e6).toFixed(1)} keV`;
  if (m >= 1e-9) return `${(m * 1e9).toFixed(2)} eV`;
  return `${(m * 1e12).toFixed(2)} meV`;
}
