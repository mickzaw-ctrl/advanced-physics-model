import { db } from "@/db";
import { modelRuns } from "@/db/schema";
import { infer, runRge, M_Z, type StreamWeights } from "@/lib/physics";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const weights: StreamWeights = {
    cosmology: clamp(body?.weights?.cosmology, 1),
    gw: clamp(body?.weights?.gw, 1),
    multimessenger: clamp(body?.weights?.multimessenger, 1),
    particle: clamp(body?.weights?.particle, 1),
  };
  const bayesian: boolean = body?.bayesian !== false;
  const ytGut = clampRange(body?.ytGut ?? 0.48, 0.2, 0.9);
  const neuralGain = clampRange(body?.neuralGain ?? 1, 0, 2);
  const posteriorScale = clampRange(body?.posteriorScale ?? 0.15, 0.02, 0.5);
  const label: string = (body?.label ?? "Untitled run").toString().slice(0, 80);
  const persist: boolean = body?.persist !== false;

  const traj = runRge({ ytGut, neuralGain, targetGeV: M_Z });
  const lab = traj[traj.length - 1];

  const result = infer({
    weights,
    yt: lab.yt,
    bayesian,
    posteriorScale,
    seed: 4242,
  });

  let runId: number | null = null;
  if (persist) {
    const [row] = await db
      .insert(modelRuns)
      .values({
        label,
        method: bayesian ? "bayesian" : "deterministic",
        scaleGeV: M_Z,
        config: { weights, ytGut, neuralGain, posteriorScale, bayesian },
        results: {
          heads: result.heads.map((h) => ({
            key: h.key,
            symbol: h.symbol,
            unit: h.unit,
            mean: h.mean,
            std: h.std,
            lower: h.lower,
            upper: h.upper,
            pull: h.pull,
          })),
        },
        elbo: result.elbo,
        meanKl: result.meanKl,
      })
      .returning({ id: modelRuns.id });
    runId = row.id;
  }

  return Response.json({
    runId,
    labYukawa: lab.yt,
    heads: result.heads,
    elbo: result.elbo,
    meanKl: result.meanKl,
  });
}

function clamp(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : fallback;
  return Math.max(0, Math.min(1, n));
}
function clampRange(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
