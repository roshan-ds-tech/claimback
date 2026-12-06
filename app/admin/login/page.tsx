import { getDict } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { adminEnabled, isAdmin } from "@/lib/admin/auth";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaAdmin };
}
export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  if (await isAdmin()) redirect("/admin");
  return <LoginForm enabled={adminEnabled()} />;
}
