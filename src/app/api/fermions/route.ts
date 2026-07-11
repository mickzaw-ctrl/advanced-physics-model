import { spectrum, bTauUnification, runFermionYukawa } from "@/lib/fermions";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const run = url.searchParams.get("run"); // fermion key to run

  if (run) {
    return Response.json({ trajectory: runFermionYukawa(run) });
  }

  const spec = spectrum();
  const bTau = bTauUnification();
  return Response.json({
    fermions: spec.fermions,
    koide: spec.koide,
    bTau,
  });
}
