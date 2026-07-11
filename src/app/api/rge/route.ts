import { runRge, M_Z } from "@/lib/physics";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ytGut = parseFloat(url.searchParams.get("ytGut") ?? "0.48");
  const neuralGain = parseFloat(url.searchParams.get("neuralGain") ?? "1");
  const targetGeV = parseFloat(url.searchParams.get("targetGeV") ?? String(M_Z));

  const trajectory = runRge({ ytGut, neuralGain, targetGeV, points: 70 });
  const lab = trajectory[trajectory.length - 1];
  return Response.json({ trajectory, lab });
}
