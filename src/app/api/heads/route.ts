import { db } from "@/db";
import { observableHeads } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const rows = await db
    .select()
    .from(observableHeads)
    .orderBy(asc(observableHeads.id));
  return Response.json({ heads: rows });
}
