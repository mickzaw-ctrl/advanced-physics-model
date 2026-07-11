# Advanced Physics Model

A Next.js 16 application implementing a **Neural RGE Layer** coupled to a **Bayesian MultiModalNet** inference engine, a **Fermion Mass Predictor**, and a **Federated Averaging** framework — all grounded in Standard Model physics.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Physics Modules](#physics-modules)
  - [Neural RGE Layer](#1-neural-rge-layer)
  - [Bayesian MultiModalNet](#2-bayesian-multimodalnet)
  - [Fermion Mass Predictor](#3-fermion-mass-predictor)
  - [Federated Averaging](#4-federated-averaging-fedavg)
- [API Reference](#api-reference)
- [Database Schema](#database-schema)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Tech Stack](#tech-stack)
- [References](#references)

---

## Overview

This project simulates a multi-modal physics inference pipeline that:

1. **Runs Standard Model RGEs** from the GUT scale (2×10¹⁶ GeV) down to the electroweak scale (M_Z ≈ 91.2 GeV) via RK4, with a learned neural residual on the top Yukawa.
2. **Fuses multi-modal streams** (cosmology, gravitational waves, multi-messenger, particle physics) through a variational Bayesian network producing posterior predictions for six BSM-sensitive observables.
3. **Predicts the full SM fermion spectrum** via individual Yukawa RGE running, Froggatt–Nielsen texture, and real mass-relation tests (Koide, b–τ unification).
4. **Simulates federated learning** across distributed experiment nodes (ATLAS, CMS, DUNE, IceCube…) using FedAvg with local SGD updates.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Next.js 16 Frontend                       │
│  Dashboard ── RGE Chart ── Posterior Bars ── FedAvg Panel    │
└───────────────────────────┬─────────────────────────────────┘
                            │ REST API (App Router)
┌───────────────────────────▼─────────────────────────────────┐
│  /api/rge  /api/inference  /api/federated  /api/fermions     │
│  /api/heads  /api/runs  /api/streams  /api/health            │
└────────────┬──────────────────────────┬─────────────────────┘
             │                          │
┌────────────▼──────────┐   ┌──────────▼───────────────────┐
│  src/lib/physics.ts   │   │  src/lib/fermions.ts          │
│  ─ Neural RGE Layer   │   │  ─ Yukawa spectrum (PDG 2024) │
│  ─ Bayesian Net       │   │  ─ Froggatt–Nielsen texture   │
│  ─ FedAvg             │   │  ─ Koide relation test        │
└───────────────────────┘   │  ─ b–τ unification test       │
                            └──────────────────────────────┘
                                        │
             ┌──────────────────────────▼──────────────────┐
             │            PostgreSQL (Drizzle ORM)          │
             │  data_streams · observable_heads             │
             │  federated_nodes · model_runs · fermion_fits │
             └─────────────────────────────────────────────┘
```

---

## Physics Modules

### 1. Neural RGE Layer

**File:** `src/lib/physics.ts` → `runRge()`

Integrates the coupled 1-loop Standard Model RGEs downward from the GUT scale to a target laboratory scale using **Runge-Kutta 4**. Evolves three gauge couplings and three Yukawa couplings:

| Symbol | Coupling | Description |
|--------|----------|-------------|
| `g1` | U(1)_Y | Hypercharge (GUT-normalised) |
| `g2` | SU(2)_L | Weak isospin |
| `g3` | SU(3)_c | Strong force |
| `yt` | — | Top quark Yukawa |
| `yb` | — | Bottom quark Yukawa |
| `ytau` | — | Tau lepton Yukawa |

**1-loop gauge beta coefficients:**
```
b₁ = 41/10,  b₂ = −19/6,  b₃ = −7
```

**GUT boundary conditions** at M_GUT = 2×10¹⁶ GeV:
```
g1 = 0.58,  g2 = 0.52,  g3 = 0.53,  yt = ytGut (default 0.48)
```

**Neural residual** on `yt` — models threshold and higher-order corrections:
```
gate(μ) = σ( (log₁₀μ − 8) / 4 )
δyt = neuralGain × 0.06 × gate × tanh(yt)
```

**Parameters:**

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `ytGut` | `0.48` | 0.2 – 0.9 | Top Yukawa at GUT scale |
| `neuralGain` | `1.0` | 0 – 2 | Strength of neural residual |
| `targetGeV` | `91.2` | any | Target scale in GeV |
| `points` | `60` | — | RGE integration steps |

---

### 2. Bayesian MultiModalNet

**File:** `src/lib/physics.ts` → `infer()`

Variational Bayesian network fusing four observational streams into six observable predictions with full posterior uncertainty.

**Input streams:**

| Key | Category | Instruments |
|-----|----------|-------------|
| `cosmology` | CMB / LSS | Planck, SDSS, DESI |
| `gw` | Gravitational waves | LIGO, LISA, PTA |
| `multimessenger` | Multi-messenger | Fermi + IceCube + LIGO |
| `particle` | Collider physics | LHC, HL-LHC |

**Observable prediction heads:**

| Key | Observable | Symbol | Unit |
|-----|------------|--------|------|
| `mbb` | Neutrinoless double-β decay mass | m_ββ | meV |
| `clfv` | Charged LFV branching ratio μ→eγ | BR(μ→eγ) | ×10⁻¹³ |
| `dm_sigma` | DM–nucleon cross section | σ_SI | ×10⁻⁴⁷ cm² |
| `omega_dm` | Dark matter relic density | Ωh² | — |
| `ngw` | Stochastic GW background | Ω_GW | ×10⁻⁹ |
| `t21` | 21 cm absorption depth | δT_b | mK |

**Uncertainty quantification:**  
When `bayesian: true`, draws `N=400` Monte Carlo samples from a mean-field Gaussian variational posterior. Epistemic uncertainty scales with stream imbalance:

```
balance   = 1 − ‖w_norm − (¼,¼,¼,¼)‖₂
epistemic = posteriorScale × (1.4 − 0.6 × balance)
```

Returns per-head: `mean`, `std`, 95% credible interval, and pull `(mean − fiducial) / std`.

**ELBO:**
```
ELBO = Σ log-likelihood − KL(q‖p) × n_heads
```

---

### 3. Fermion Mass Predictor

**File:** `src/lib/fermions.ts`

Full SM fermion mass spectrum analysis using **PDG 2024** values.

**12-fermion table:**

| Fermion | Symbol | Mass | Reference scale |
|---------|--------|------|-----------------|
| Electron | e | 0.511 MeV | pole |
| Muon | μ | 105.66 MeV | pole |
| Tau | τ | 1776.86 MeV | pole |
| Up | u | 2.16 MeV | MS̄ (2 GeV) |
| Charm | c | 1.27 GeV | MS̄ (m_c) |
| Top | t | 172.69 GeV | pole |
| Down | d | 4.67 MeV | MS̄ (2 GeV) |
| Strange | s | 93.4 MeV | MS̄ (2 GeV) |
| Bottom | b | 4.18 GeV | MS̄ (m_b) |
| ν₁ | ν₁ | ~1 meV | cosmo |
| ν₂ | ν₂ | ~8.6 meV | Δm²₂₁ |
| ν₃ | ν₃ | ~50.5 meV | Δm²₃₁ |

**Features:**

- **Individual Yukawa RGE running** from M_Z → M_GUT (per fermion)
- **Froggatt–Nielsen texture** — single-parameter hierarchy:
  ```
  m_f = c_f × (v/√2) × λ^{n_f}
  ```
- **Koide relation** for charged leptons:
  ```
  Q_K = (m_e + m_μ + m_τ) / (√m_e + √m_μ + √m_τ)² ≈ 2/3
  ```
- **b–τ Yukawa unification** at M_GUT: `y_b(M_GUT) ≈ y_τ(M_GUT)`

---

### 4. Federated Averaging (FedAvg)

**File:** `src/lib/physics.ts` → `fedAvg()`

Privacy-preserving distributed training across geographically separated experiment nodes — only weight norms are shared, never raw data.

**Sample-weighted global model:**
```
w_global = Σᵢ (nᵢ / N_total) × wᵢ
```

Returns: global weight norm, global loss, total samples, and divergence (std of node losses).

**Example nodes:** ATLAS (CERN), CMS (CERN), DUNE (Fermilab/SURF), IceCube (South Pole), Virgo (Cascina).

---

## API Reference

### `GET /api/rge`

Run the Neural RGE Layer.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `ytGut` | float | `0.48` | Top Yukawa at GUT scale |
| `neuralGain` | float | `1.0` | Neural residual gain |
| `targetGeV` | float | `91.2` | Target energy (GeV) |

**Response:** `{ trajectory: RgePoint[], lab: RgePoint }`

---

### `POST /api/inference`

Full inference run (RGE → MultiModalNet). Persists to DB by default.

```json
{
  "weights": { "cosmology": 0.4, "gw": 0.2, "multimessenger": 0.2, "particle": 0.2 },
  "ytGut": 0.48,
  "neuralGain": 1.0,
  "posteriorScale": 0.15,
  "bayesian": true,
  "label": "Run label",
  "persist": true
}
```

**Response:** `{ runId, labYukawa, elbo, meanKl, heads[] }`

---

### `GET /api/fermions`

Full fermion spectrum + Koide + b–τ test.  
Optional: `?run=<key>` returns single-fermion Yukawa RGE trajectory.

---

### `GET /api/federated`

Current node statuses + FedAvg aggregate.

### `POST /api/federated`

Run one federated training round (local SGD + FedAvg recompute).

---

### Other endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/fermions/fit` | GET | Saved Froggatt–Nielsen fit scenarios |
| `/api/heads` | GET | Observable head definitions |
| `/api/runs` | GET | All persisted inference runs |
| `/api/streams` | GET | Data stream statuses |
| `/api/health` | GET | `{ status: "ok" }` |

---

## Database Schema

```
data_streams       — id, key, name, category, instrument, status, snr, samples
observable_heads   — id, key, name, symbol, unit, category, fiducial, sigma
federated_nodes    — id, name, experiment, location, samples, status, localLoss, weightNorm
model_runs         — id, label, method, scaleGeV, config(jsonb), results(jsonb), elbo, meanKl
fermion_fits       — id, label, lambda, charges(jsonb), naturalness, chi2Log, koideQ
```

---

## Project Structure

```
advanced-physics-model/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Home (seeds DB, renders Dashboard)
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── fermions/page.tsx           # Fermion Predictor page
│   │   └── api/
│   │       ├── rge/route.ts            # GET  RGE trajectory
│   │       ├── inference/route.ts      # POST Bayesian inference
│   │       ├── federated/route.ts      # GET/POST FedAvg
│   │       ├── fermions/route.ts       # GET  fermion spectrum
│   │       ├── fermions/fit/route.ts   # GET  FN fits
│   │       ├── heads/route.ts          # GET  observable heads
│   │       ├── runs/route.ts           # GET  inference runs
│   │       ├── streams/route.ts        # GET  data streams
│   │       └── health/route.ts         # GET  health check
│   ├── components/
│   │   ├── Dashboard.tsx               # Main dashboard
│   │   ├── FermionPredictor.tsx        # Fermion mass UI
│   │   └── charts.tsx                  # LineChart, PosteriorBar
│   ├── lib/
│   │   ├── physics.ts                  # Neural RGE + MultiModalNet + FedAvg
│   │   ├── fermions.ts                 # Fermion spectrum + Koide + FN
│   │   └── seed.ts                     # DB seed (auto on first load)
│   └── db/
│       ├── index.ts                    # Drizzle client
│       └── schema.ts                   # Table definitions
├── drizzle.config.json
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- PostgreSQL ≥ 14

### Install

```bash
git clone https://github.com/mickzaw-ctrl/advanced-physics-model.git
cd advanced-physics-model
npm install
```

### Environment

```bash
cp .env.example .env.local
# edit .env.local:
DATABASE_URL=postgresql://user:password@localhost:5432/physics_model
```

### Database

```bash
npx drizzle-kit push
# DB is seeded automatically on first page load
```

### Run

```bash
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve production build
npm run typecheck  # TypeScript check
npm run lint       # ESLint
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5.9 |
| ORM | Drizzle ORM 0.45 |
| Database | PostgreSQL 14+ |
| Styling | Tailwind CSS 4 |
| Physics engine | Pure TypeScript (no external physics deps) |
| Integrator | Runge-Kutta 4 (custom) |
| Inference | Mean-field variational Bayes (custom) |

---

## References

- PDG 2024 — fermion masses and SM couplings: https://pdg.lbl.gov
- Froggatt & Nielsen (1979) — fermion texture model, Nucl. Phys. B147
- Koide (1983) — charged lepton mass relation, Phys. Lett. B120
- McMahan et al. (2017) — FedAvg, arXiv:1602.05629
- Martin & Moroi — SM 1-loop RGEs, hep-ph/9707289
