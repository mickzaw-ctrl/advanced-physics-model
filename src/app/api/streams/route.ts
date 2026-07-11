import { db } from "@/db";
import { dataStreams } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const rows = await db.select().from(dataStreams).orderBy(asc(dataStreams.id));
  return Response.json({ streams: rows });
}
