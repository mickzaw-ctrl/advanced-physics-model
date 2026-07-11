import { ensureSeed } from "@/lib/seed";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeed();
  return <Dashboard />;
}
