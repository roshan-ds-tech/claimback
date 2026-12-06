import { redirect } from "next/navigation";
import { Dashboard } from "@/components/admin/Dashboard";
import { isAdmin } from "@/lib/admin/auth";
import { dashboardStats, RANGES, type Range } from "@/lib/admin/stats";
import { healthReport } from "@/lib/infra/health";
import { errMessage } from "@/lib/infra/log";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const q = Number((await searchParams).range);
  const range: Range = (RANGES as readonly number[]).includes(q) ? (q as Range) : 30;
  const [stats, health] = await Promise.allSettled([dashboardStats(range), healthReport()]);
  return (
    <Dashboard
      stats={stats.status === "fulfilled" ? stats.value : null}
      health={health.status === "fulfilled" ? health.value : null}
      error={stats.status === "rejected" ? errMessage(stats.reason) : null}
    />
  );
}
