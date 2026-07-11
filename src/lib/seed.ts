import { db } from "@/db";
import { dataStreams, observableHeads, federatedNodes } from "@/db/schema";
import { sql } from "drizzle-orm";

const STREAMS = [
  {
    key: "ska_21cm",
    name: "21 cm tomography",
    category: "cosmology",
    instrument: "SKA-Low",
    description: "Redshifted neutral-hydrogen brightness temperature from the Cosmic Dawn and Epoch of Reionization.",
    status: "online",
    snr: 12.4,
    samples: 184320,
  },
  {
    key: "nanograv_sgwb",
    name: "Stochastic GW background",
    category: "gw",
    instrument: "NANOGrav 15 yr PTA",
    description: "Nanohertz gravitational-wave background inferred from pulsar-timing residual cross-correlations (Hellings–Downs).",
    status: "online",
    snr: 4.1,
    samples: 67,
  },
  {
    key: "mm_events",
    name: "Multi-messenger alerts",
    category: "multimessenger",
    instrument: "IceCube · LVK · Fermi",
    description: "Time-coincident neutrino, gravitational-wave and gamma-ray transients streamed via the GCN/Kafka broker.",
    status: "online",
    snr: 6.8,
    samples: 2314,
  },
  {
    key: "collider",
    name: "Collider precision set",
    category: "particle",
    instrument: "LHC Run 3 · Belle II",
    description: "Electroweak precision observables, flavour ratios and Higgs signal strengths feeding the Particle Stream.",
    status: "online",
    snr: 28.9,
    samples: 990113,
  },
  {
    key: "dm_direct",
    name: "Direct detection",
    category: "particle",
    instrument: "LZ · XENONnT",
    description: "Nuclear-recoil spectra constraining spin-independent dark-matter–nucleon scattering.",
    status: "degraded",
    snr: 2.2,
    samples: 45012,
  },
];

const HEADS = [
  { key: "mbb", name: "0νββ effective Majorana mass", symbol: "m_ββ", unit: "meV", category: "particle", fiducial: 18.0, sigma: 6.0, description: "Effective neutrino mass probed by neutrinoless double-beta decay (KamLAND-Zen, LEGEND)." },
  { key: "clfv", name: "Charged lepton flavour violation", symbol: "BR(μ→eγ)", unit: "×10⁻¹³", category: "particle", fiducial: 4.2, sigma: 1.5, description: "Branching ratio for μ→eγ; a nonzero value is unambiguous new physics (MEG II)." },
  { key: "dm_sigma", name: "DM–nucleon cross section", symbol: "σ_SI", unit: "×10⁻⁴⁷ cm²", category: "particle", fiducial: 2.6, sigma: 1.1, description: "Spin-independent WIMP–nucleon cross section from direct-detection heads." },
  { key: "omega_dm", name: "Dark matter relic density", symbol: "Ωh²", unit: "", category: "cosmology", fiducial: 0.12, sigma: 0.01, description: "Cold dark matter density parameter reconstructed jointly from CMB and structure." },
  { key: "ngw", name: "SGWB amplitude", symbol: "Ω_GW", unit: "×10⁻⁹", category: "gw", fiducial: 2.4, sigma: 0.8, description: "Energy density of the stochastic gravitational-wave background at nanohertz frequencies." },
  { key: "t21", name: "21 cm absorption depth", symbol: "δT_b", unit: "mK", category: "cosmology", fiducial: -155, sigma: 30, description: "Global 21 cm signal depth at Cosmic Dawn, sensitive to exotic energy injection." },
];

const NODES = [
  { name: "SKA Science Data Centre", experiment: "SKA-Low", location: "Perth, AU", samples: 184320, status: "training", localLoss: 0.241, weightNorm: 3.12 },
  { name: "NANOGrav Consortium", experiment: "PTA", location: "Green Bank, US", samples: 67, status: "syncing", localLoss: 0.318, weightNorm: 2.87 },
  { name: "CERN Analysis Facility", experiment: "LHC", location: "Geneva, CH", samples: 990113, status: "training", localLoss: 0.176, weightNorm: 3.44 },
  { name: "LZ Underground Node", experiment: "Direct Detection", location: "Lead, SD, US", samples: 45012, status: "idle", localLoss: 0.297, weightNorm: 2.95 },
  { name: "IceCube Realtime", experiment: "Neutrino", location: "South Pole", samples: 2314, status: "training", localLoss: 0.283, weightNorm: 3.02 },
];

export async function ensureSeed() {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dataStreams);
  if (count > 0) return;

  await db.insert(dataStreams).values(STREAMS);
  await db.insert(observableHeads).values(HEADS);
  await db.insert(federatedNodes).values(NODES);
}
