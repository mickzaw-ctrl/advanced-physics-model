import {
  pgTable,
  serial,
  text,
  doublePrecision,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// Incoming data streams fused by MultiModalNet.
export const dataStreams = pgTable("data_streams", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // cosmology | gw | multimessenger | particle
  instrument: text("instrument").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("online"), // online | degraded | offline
  snr: doublePrecision("snr").notNull().default(0),
  samples: integer("samples").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Prediction heads for the observables produced by the network.
export const observableHeads = pgTable("observable_heads", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  unit: text("unit").notNull(),
  category: text("category").notNull(),
  fiducial: doublePrecision("fiducial").notNull(),
  sigma: doublePrecision("sigma").notNull(),
  description: text("description").notNull(),
});

// Federated experiment nodes that train locally and share only weights.
export const federatedNodes = pgTable("federated_nodes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  experiment: text("experiment").notNull(),
  location: text("location").notNull(),
  samples: integer("samples").notNull().default(0),
  status: text("status").notNull().default("idle"), // idle | training | syncing
  localLoss: doublePrecision("local_loss").notNull().default(0),
  weightNorm: doublePrecision("weight_norm").notNull().default(0),
  lastSync: timestamp("last_sync", { withTimezone: true }).notNull().defaultNow(),
});

// Stored inference runs (deterministic or Bayesian / variational).
export const modelRuns = pgTable("model_runs", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  method: text("method").notNull(), // deterministic | bayesian
  scaleGeV: doublePrecision("scale_gev").notNull(),
  config: jsonb("config").notNull(),
  results: jsonb("results").notNull(),
  elbo: doublePrecision("elbo"),
  meanKl: doublePrecision("mean_kl"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Saved Fermion Mass Predictor scenarios (Froggatt–Nielsen fits).
export const fermionFits = pgTable("fermion_fits", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  lambda: doublePrecision("lambda").notNull(),
  charges: jsonb("charges").notNull(),
  naturalness: doublePrecision("naturalness").notNull(),
  chi2Log: doublePrecision("chi2_log").notNull(),
  koideQ: doublePrecision("koide_q").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FermionFit = typeof fermionFits.$inferSelect;

export type DataStream = typeof dataStreams.$inferSelect;
export type ObservableHead = typeof observableHeads.$inferSelect;
export type FederatedNode = typeof federatedNodes.$inferSelect;
export type ModelRun = typeof modelRuns.$inferSelect;
