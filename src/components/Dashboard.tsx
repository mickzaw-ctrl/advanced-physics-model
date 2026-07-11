"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LineChart, PosteriorBar, type Series } from "./charts";

type Stream = {
  id: number;
  key: string;
  name: string;
  category: string;
  instrument: string;
  description: string;
  status: string;
  snr: number;
  samples: number;
};

type Head = {
  key: string;
  name: string;
  symbol: string;
  unit: string;
  mean: number;
  std: number;
  lower: number;
  upper: number;
  fiducial: number;
  pull: number;
  samples: number[];
};

type RgePoint = {
  logMu: number;
  g1: number;
  g2: number;
  g3: number;
  yt: number;
  neural: number;
};

type FedNode = {
  id: number;
  name: string;
  experiment: string;
  location: string;
  samples: number;
  status: string;
  localLoss: number;
  weightNorm: number;
};

type Aggregate = {
  globalWeightNorm: number;
  globalLoss: number;
  totalSamples: number;
  divergence: number;
};

type Run = {
  id: number;
  label: string;
  method: string;
  elbo: number | null;
  meanKl: number | null;
  createdAt: string;
};

const CAT_COLORS: Record<string, string> = {
  cosmology: "#38bdf8",
  gw: "#a78bfa",
  multimessenger: "#34d399",
  particle: "#f472b6",
};

const HEAD_COLORS: Record<string, string> = {
  mbb: "#f472b6",
  clfv: "#fb7185",
  dm_sigma: "#c084fc",
  omega_dm: "#38bdf8",
  ngw: "#a78bfa",
  t21: "#34d399",
};

export default function Dashboard() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [nodes, setNodes] = useState<FedNode[]>([]);
  const [aggregate, setAggregate] = useState<Aggregate | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);

  // Neural RGE controls
  const [ytGut, setYtGut] = useState(0.48);
  const [neuralGain, setNeuralGain] = useState(1.0);
  const [rge, setRge] = useState<RgePoint[]>([]);
  const [labYt, setLabYt] = useState(0);

  // Inference controls
  const [weights, setWeights] = useState({
    cosmology: 0.7,
    gw: 0.5,
    multimessenger: 0.6,
    particle: 0.9,
  });
  const [bayesian, setBayesian] = useState(true);
  const [posteriorScale, setPosteriorScale] = useState(0.15);
  const [label, setLabel] = useState("Joint fit v1");
  const [heads, setHeads] = useState<Head[]>([]);
  const [elbo, setElbo] = useState<number | null>(null);
  const [meanKl, setMeanKl] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [fedRunning, setFedRunning] = useState(false);

  const loadRge = useCallback(async () => {
    const r = await fetch(`/api/rge?ytGut=${ytGut}&neuralGain=${neuralGain}`);
    const d = await r.json();
    setRge(d.trajectory);
    setLabYt(d.lab.yt);
  }, [ytGut, neuralGain]);

  const loadFederated = useCallback(async () => {
    const r = await fetch("/api/federated");
    const d = await r.json();
    setNodes(d.nodes);
    setAggregate(d.aggregate);
  }, []);

  const loadRuns = useCallback(async () => {
    const r = await fetch("/api/runs");
    const d = await r.json();
    setRuns(d.runs);
  }, []);

  useEffect(() => {
    fetch("/api/streams")
      .then((r) => r.json())
      .then((d) => setStreams(d.streams));
    loadFederated();
    loadRuns();
  }, [loadFederated, loadRuns]);

  useEffect(() => {
    const t = setTimeout(loadRge, 120);
    return () => clearTimeout(t);
  }, [loadRge]);

  const runInference = async (persist = true) => {
    setRunning(true);
    try {
      const r = await fetch("/api/inference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weights,
          bayesian,
          ytGut,
          neuralGain,
          posteriorScale,
          label,
          persist,
        }),
      });
      const d = await r.json();
      setHeads(d.heads);
      setElbo(d.elbo);
      setMeanKl(d.meanKl);
      if (persist) loadRuns();
    } finally {
      setRunning(false);
    }
  };

  const runFedRound = async () => {
    setFedRunning(true);
    try {
      const r = await fetch("/api/federated", { method: "POST" });
      const d = await r.json();
      setNodes(d.nodes);
      setAggregate(d.aggregate);
    } finally {
      setFedRunning(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    runInference(false);
    // run initial deterministic-of-current inference once RGE ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rgeSeries: Series[] = useMemo(() => {
    if (!rge.length) return [];
    return [
      { label: "y_t", color: "#f472b6", points: rge.map((p) => ({ x: p.logMu, y: p.yt })) },
      { label: "g₃", color: "#34d399", points: rge.map((p) => ({ x: p.logMu, y: p.g3 })) },
      { label: "g₂", color: "#a78bfa", points: rge.map((p) => ({ x: p.logMu, y: p.g2 })) },
      { label: "g₁", color: "#38bdf8", points: rge.map((p) => ({ x: p.logMu, y: p.g1 })) },
    ];
  }, [rge]);

  const neuralSeries: Series[] = useMemo(
    () =>
      rge.length
        ? [{ label: "Δy_t (neural)", color: "#fbbf24", points: rge.map((p) => ({ x: p.logMu, y: p.neural })) }]
        : [],
    [rge]
  );

  return (
    <main className="mx-auto max-w-7xl px-5 py-10">
      <Header />

      <Architecture streams={streams} />

      {/* DATA STREAMS */}
      <Section
        id="streams"
        eyebrow="Ingestion"
        title="Multi-messenger data streams"
        blurb="Heterogeneous observatories feed the encoder banks. New in this release: 21 cm tomography (SKA-Low), the nanohertz stochastic GW background (NANOGrav PTA) and time-coincident multi-messenger alerts."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {streams.map((s) => (
            <div key={s.id} className="panel rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                  style={{ background: `${CAT_COLORS[s.category]}22`, color: CAT_COLORS[s.category] }}
                >
                  {s.category}
                </span>
                <StatusDot status={s.status} />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-100">{s.name}</h3>
              <p className="text-xs font-medium text-sky-300/80">{s.instrument}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{s.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2 text-xs text-slate-400">
                <span>SNR <b className="text-slate-200">{s.snr.toFixed(1)}</b></span>
                <span>{s.samples.toLocaleString()} samples</span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* NEURAL RGE LAYER */}
      <Section
        id="rge"
        eyebrow="Particle Stream"
        title="Neural RGE Layer"
        blurb="A differentiable renormalisation-group layer evolves the Yukawa and gauge sector from the GUT scale (2×10¹⁶ GeV) down to the laboratory scale via 1-loop RK4 integration, plus a learned residual that absorbs threshold and higher-order effects."
      >
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="panel rounded-2xl p-4">
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {rgeSeries.map((s) => (
                <span key={s.label} className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-3 rounded" style={{ background: s.color }} />
                  <span className="text-slate-300">{s.label}</span>
                </span>
              ))}
            </div>
            <LineChart series={rgeSeries} xLabel="log₁₀(μ / GeV)   —   GUT → lab (running downward)" logX />
            <div className="mt-3 border-t border-white/5 pt-3">
              <p className="mb-1 text-xs text-slate-400">Learned residual Δy_t applied along the flow</p>
              <LineChart series={neuralSeries} height={120} logX />
            </div>
          </div>
          <div className="panel flex flex-col gap-4 rounded-2xl p-4">
            <Slider label="y_t boundary @ GUT" value={ytGut} min={0.2} max={0.9} step={0.01} onChange={setYtGut} />
            <Slider label="Neural residual gain" value={neuralGain} min={0} max={2} step={0.05} onChange={setNeuralGain} />
            <div className="mt-1 rounded-xl bg-black/30 p-3">
              <p className="text-xs text-slate-400">Reconstructed lab-scale top Yukawa</p>
              <p className="mt-1 text-3xl font-bold text-pink-300">{labYt.toFixed(4)}</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Feeds every observable head below. m_t ≈ {(labYt * 174).toFixed(1)} GeV at v = 246 GeV.
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              The layer is fully autodiff-compatible, so gradients from the observable heads propagate back through the
              entire GUT→lab trajectory during training.
            </p>
          </div>
        </div>
      </Section>

      {/* BAYESIAN INFERENCE */}
      <Section
        id="bayes"
        eyebrow="MultiModalNet · Variational"
        title="Bayesian observable heads"
        blurb="A mean-field variational posterior over the fusion weights yields full predictive uncertainty. New heads: neutrinoless double-beta decay m_ββ, charged-lepton-flavour violation and dark-matter signals — jointly constrained with cosmological probes."
      >
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          <div className="panel flex flex-col gap-3 rounded-2xl p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Stream fusion weights</p>
            {(["cosmology", "gw", "multimessenger", "particle"] as const).map((k) => (
              <Slider
                key={k}
                label={k}
                value={weights[k]}
                min={0}
                max={1}
                step={0.01}
                color={CAT_COLORS[k]}
                onChange={(v) => setWeights((w) => ({ ...w, [k]: v }))}
              />
            ))}
            <label className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2 text-sm">
              <span className="text-slate-300">Variational inference</span>
              <button
                onClick={() => setBayesian((b) => !b)}
                className={`relative h-6 w-11 rounded-full transition ${bayesian ? "bg-sky-500" : "bg-slate-600"}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${bayesian ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </label>
            {bayesian && (
              <Slider label="Posterior scale σ_q" value={posteriorScale} min={0.02} max={0.5} step={0.01} onChange={setPosteriorScale} />
            )}
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
              placeholder="Run label"
            />
            <button
              onClick={() => runInference(true)}
              disabled={running}
              className="glow-ring rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {running ? "Sampling posterior…" : "Run inference & save"}
            </button>
            {elbo !== null && (
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="rounded-lg bg-black/30 p-2">
                  <p className="text-slate-500">ELBO</p>
                  <p className="font-bold text-emerald-300">{elbo.toFixed(3)}</p>
                </div>
                <div className="rounded-lg bg-black/30 p-2">
                  <p className="text-slate-500">mean KL</p>
                  <p className="font-bold text-violet-300">{meanKl?.toFixed(3)}</p>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {heads.map((h) => (
              <div key={h.key} className="panel rounded-2xl p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-lg font-bold" style={{ color: HEAD_COLORS[h.key] }}>
                      {h.symbol}
                    </p>
                    <p className="text-[11px] text-slate-400">{h.name}</p>
                  </div>
                  <PullBadge pull={h.pull} />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-100">{fmtVal(h.mean)}</span>
                  {bayesian && <span className="text-sm text-slate-400">± {fmtVal(h.std)}</span>}
                  <span className="text-xs text-slate-500">{h.unit}</span>
                </div>
                {bayesian && (
                  <p className="text-[11px] text-slate-500">
                    95% CI [{fmtVal(h.lower)}, {fmtVal(h.upper)}]
                  </p>
                )}
                <div className="mt-2">
                  <PosteriorBar
                    samples={h.samples}
                    mean={h.mean}
                    lower={h.lower}
                    upper={h.upper}
                    fiducial={h.fiducial}
                    color={HEAD_COLORS[h.key]}
                  />
                </div>
                <div className="mt-1 flex gap-3 text-[10px] text-slate-500">
                  <span><span className="text-slate-200">▏</span> posterior mean</span>
                  <span><span className="text-amber-400">▏</span> fiducial</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* FEDERATED */}
      <Section
        id="federated"
        eyebrow="Privacy-preserving"
        title="Federated training across experiments"
        blurb="Each collaboration trains locally on its proprietary data and shares only model updates. The coordinator applies FedAvg — combining evidence from every experiment without ever centralising raw data."
      >
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="panel overflow-hidden rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3">Node</th>
                  <th className="px-4 py-3">Experiment</th>
                  <th className="px-4 py-3 text-right">Samples</th>
                  <th className="px-4 py-3 text-right">Local loss</th>
                  <th className="px-4 py-3 text-right">‖w‖</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {nodes.map((n) => (
                  <tr key={n.id} className="border-t border-white/5">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{n.name}</p>
                      <p className="text-[11px] text-slate-500">{n.location}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{n.experiment}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-300">{n.samples.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-amber-300">{n.localLoss.toFixed(3)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-300">{n.weightNorm.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <StatusDot status={n.status} label />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel flex flex-col gap-3 rounded-2xl p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Global model (FedAvg)</p>
            {aggregate && (
              <>
                <Metric label="Aggregated loss" value={aggregate.globalLoss.toFixed(4)} accent="text-emerald-300" />
                <Metric label="Global ‖w‖" value={aggregate.globalWeightNorm.toFixed(3)} accent="text-sky-300" />
                <Metric label="Client drift" value={aggregate.divergence.toFixed(4)} accent="text-violet-300" />
                <Metric label="Total samples" value={aggregate.totalSamples.toLocaleString()} accent="text-slate-100" />
              </>
            )}
            <button
              onClick={runFedRound}
              disabled={fedRunning}
              className="glow-ring mt-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {fedRunning ? "Aggregating round…" : "Run federated round"}
            </button>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Only gradient/weight tensors traverse the network — raw event data never leaves each site, preserving
              collaboration data-access policies.
            </p>
          </div>
        </div>
      </Section>

      {/* RUN HISTORY */}
      <Section id="runs" eyebrow="Provenance" title="Stored inference runs" blurb="Every saved run persists its configuration and head predictions to PostgreSQL for reproducibility.">
        <div className="panel overflow-hidden rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">ELBO</th>
                <th className="px-4 py-3 text-right">mean KL</th>
                <th className="px-4 py-3">When</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No runs saved yet — run an inference above.</td>
                </tr>
              )}
              {runs.map((r) => (
                <tr key={r.id} className="border-t border-white/5">
                  <td className="px-4 py-3 text-slate-500">{r.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-100">{r.label}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${r.method === "bayesian" ? "bg-sky-500/20 text-sky-300" : "bg-slate-500/20 text-slate-300"}`}>
                      {r.method}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-300">{r.elbo?.toFixed(3) ?? "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-violet-300">{r.meanKl?.toFixed(3) ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{new Date(r.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <footer className="mt-16 border-t border-white/5 pt-6 text-center text-xs text-slate-500">
        MultiModalNet · Neural RGE Layer + Bayesian variational inference + federated training · Next.js · Drizzle · PostgreSQL
      </footer>
    </main>
  );
}

/* ---------- small presentational helpers ---------- */

function Header() {
  return (
    <header className="mb-12">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-sky-400" />
        live · multi-messenger inference
      </div>
      <h1 className="mt-3 text-[clamp(2rem,5vw,3.5rem)] font-bold leading-[1.05] text-slate-50">
        MultiModalNet
        <span className="block bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 bg-clip-text text-transparent">
          beyond-Standard-Model inference engine
        </span>
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-400">
        A federated, Bayesian neural network that fuses 21 cm tomography, the NANOGrav stochastic gravitational-wave
        background, multi-messenger transients and collider data — evolving the Yukawa sector from the GUT scale to the
        lab with a differentiable Neural RGE Layer, and predicting m_ββ, cLFV and dark-matter observables with full
        uncertainty quantification.
      </p>
      <nav className="mt-6 flex flex-wrap gap-2 text-xs">
        {[
          ["#streams", "Data streams"],
          ["#rge", "Neural RGE"],
          ["#bayes", "Bayesian heads"],
          ["#federated", "Federated"],
          ["#runs", "Runs"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-slate-300 transition hover:border-sky-400 hover:text-sky-300">
            {label}
          </a>
        ))}
        <a href="/fermions" className="glow-ring rounded-full border border-pink-400/40 bg-pink-500/10 px-3 py-1.5 font-semibold text-pink-200 transition hover:bg-pink-500/20">
          Fermion Mass Predictor v7.0 →
        </a>
      </nav>
    </header>
  );
}

function Architecture({ streams }: { streams: Stream[] }) {
  const cats = ["cosmology", "gw", "multimessenger", "particle"];
  const heads = ["m_ββ", "BR(μ→eγ)", "σ_SI", "Ωh²", "Ω_GW", "δT_b"];
  return (
    <div className="panel mb-14 grid items-center gap-6 rounded-3xl p-6 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Encoders</p>
        <div className="flex flex-col gap-2">
          {cats.map((c) => (
            <div key={c} className="flex items-center gap-2 rounded-lg bg-black/30 px-3 py-2 text-xs">
              <span className="h-2 w-2 rounded-full" style={{ background: CAT_COLORS[c] }} />
              <span className="capitalize text-slate-200">{c}</span>
              <span className="ml-auto text-slate-500">
                {streams.filter((s) => s.category === c).length} src
              </span>
            </div>
          ))}
        </div>
      </div>
      <Arrow />
      <div className="rounded-2xl border border-sky-400/30 bg-sky-400/5 p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-sky-300">Cross-modal fusion</p>
        <p className="mt-1 text-sm font-semibold text-slate-100">Transformer core</p>
        <p className="mt-2 text-[11px] text-slate-400">+ Neural RGE Layer</p>
        <p className="text-[11px] text-slate-400">+ variational posterior</p>
      </div>
      <Arrow />
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Observable heads</p>
        <div className="flex flex-wrap gap-1.5">
          {heads.map((h) => (
            <span key={h} className="rounded-md bg-black/30 px-2 py-1 font-mono text-[11px] text-pink-200">
              {h}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Arrow() {
  return <div className="hidden text-2xl text-slate-600 lg:block">→</div>;
}

function Section({
  id,
  eyebrow,
  title,
  blurb,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  blurb: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mb-16 scroll-mt-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold text-slate-50">{title}</h2>
      <p className="mt-2 mb-6 max-w-3xl text-sm leading-relaxed text-slate-400">{blurb}</p>
      {children}
    </section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  color,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  color?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="capitalize text-slate-300">{label}</span>
        <span className="font-mono text-slate-100">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
        style={color ? { accentColor: color } : undefined}
      />
    </label>
  );
}

function StatusDot({ status, label }: { status: string; label?: boolean }) {
  const map: Record<string, string> = {
    online: "#34d399",
    training: "#38bdf8",
    syncing: "#a78bfa",
    degraded: "#fbbf24",
    idle: "#64748b",
    offline: "#f87171",
  };
  const c = map[status] ?? "#64748b";
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
      <span className="h-2 w-2 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />
      {label && <span className="capitalize">{status}</span>}
    </span>
  );
}

function PullBadge({ pull }: { pull: number }) {
  const a = Math.abs(pull);
  const color = a < 1 ? "#34d399" : a < 2 ? "#fbbf24" : "#f87171";
  return (
    <span className="rounded-md px-2 py-1 text-[11px] font-semibold" style={{ background: `${color}22`, color }}>
      {pull >= 0 ? "+" : ""}
      {pull.toFixed(2)}σ
    </span>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-black/30 px-3 py-2 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className={`font-bold tabular-nums ${accent}`}>{value}</span>
    </div>
  );
}

function fmtVal(v: number): string {
  const a = Math.abs(v);
  if (a !== 0 && (a < 0.01 || a >= 10000)) return v.toExponential(2);
  if (a >= 100) return v.toFixed(1);
  if (a >= 1) return v.toFixed(2);
  return v.toFixed(3);
}
