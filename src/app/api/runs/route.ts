import { db } from "@/db";
import { modelRuns } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db
    .select()
    .from(modelRuns)
    .orderBy(desc(modelRuns.createdAt))
    .limit(12);
  return Response.json({ runs: rows });
}
