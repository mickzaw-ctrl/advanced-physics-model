import { db } from "@/db";
import { fermionFits } from "@/db/schema";
import { froggattNielsen, koide, FERMIONS } from "@/lib/fermions";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db
    .select()
    .from(fermionFits)
    .orderBy(desc(fermionFits.createdAt))
    .limit(12);
  return Response.json({ fits: rows });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const lambda = clampRange(body?.lambda ?? 0.225, 0.05, 0.5);
  const charges: Record<string, number> = {};
  if (body?.charges && typeof body.charges === "object") {
    for (const [k, v] of Object.entries(body.charges)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        charges[k] = Math.max(0, Math.min(16, Math.round(v)));
      }
    }
  }
  const label: string = (body?.label ?? "FN scenario").toString().slice(0, 80);
  const persist: boolean = body?.persist === true;

  const fn = froggattNielsen(lambda, charges);
  const leptonMasses = ["e", "mu", "tau"].map(
    (k) => FERMIONS.find((f) => f.key === k)!.massGeV
  );
  const k = koide(leptonMasses);

  let fitId: number | null = null;
  if (persist) {
    const [row] = await db
      .insert(fermionFits)
      .values({
        label,
        lambda,
        charges,
        naturalness: fn.naturalness,
        chi2Log: fn.chi2Log,
        koideQ: k.Q,
      })
      .returning({ id: fermionFits.id });
    fitId = row.id;
  }

  return Response.json({
    fitId,
    lambda,
    results: fn.results,
    naturalness: fn.naturalness,
    chi2Log: fn.chi2Log,
    koide: k,
  });
}

function clampRange(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
