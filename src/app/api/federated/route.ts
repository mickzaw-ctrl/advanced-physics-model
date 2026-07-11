import { db } from "@/db";
import { federatedNodes } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { fedAvg } from "@/lib/physics";
import { asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const nodes = await db
    .select()
    .from(federatedNodes)
    .orderBy(asc(federatedNodes.id));
  const agg = fedAvg(
    nodes.map((n) => ({
      name: n.name,
      samples: n.samples,
      localLoss: n.localLoss,
      weightNorm: n.weightNorm,
    }))
  );
  return Response.json({ nodes, aggregate: agg });
}

// Run one federated round: each node does a local SGD-ish update, then FedAvg.
export async function POST() {
  await ensureSeed();
  const nodes = await db
    .select()
    .from(federatedNodes)
    .orderBy(asc(federatedNodes.id));

  for (const n of nodes) {
    const improvement = 0.02 + Math.random() * 0.05;
    const newLoss = Math.max(0.05, n.localLoss * (1 - improvement));
    const newNorm = n.weightNorm + (Math.random() - 0.5) * 0.08;
    await db
      .update(federatedNodes)
      .set({
        localLoss: Number(newLoss.toFixed(4)),
        weightNorm: Number(newNorm.toFixed(4)),
        status: "syncing",
        lastSync: new Date(),
      })
      .where(eq(federatedNodes.id, n.id));
  }

  const updated = await db
    .select()
    .from(federatedNodes)
    .orderBy(asc(federatedNodes.id));
  const agg = fedAvg(
    updated.map((n) => ({
      name: n.name,
      samples: n.samples,
      localLoss: n.localLoss,
      weightNorm: n.weightNorm,
    }))
  );
  return Response.json({ nodes: updated, aggregate: agg });
}
