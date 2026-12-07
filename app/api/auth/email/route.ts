import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorize, err, readJson } from "@/lib/infra/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requestCaseEmail } from "@/lib/supabase/case-email";

const Body = z.object({ email: z.email().max(254), mode: z.enum(["link", "open"]) });
/** Remember proof of the anonymous owner before sign-in replaces the session. */
export async function POST(req: NextRequest) {
  const auth = await authorize(req, { ip: "ip_email", user: "email" });
  if ("res" in auth) return auth.res;
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const { sb, id } = auth.user;
  const {
    data: { user },
    error: userError,
  } = await sb.auth.getUser();
  if (userError || !user) return err(401, "no_session");
  const email = body.data.email.toLowerCase();
  if (!user.is_anonymous && user.email?.toLowerCase() !== email) return err(409, "sign_out_first");
  const link = new URL("/auth/confirm", req.nextUrl.origin);
  link.searchParams.set("next", "/cases");
  let hash: string | null = null;
  if (user.is_anonymous) {
    const token = randomBytes(32).toString("hex");
    hash = createHash("sha256").update(token).digest("hex");
    const { error } = await supabaseAdmin()
      .from("case_email_handoffs")
      .upsert(
        {
          owner: id,
          token_hash: hash,
          email,
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        },
        { onConflict: "owner" },
      );
    if (error) return err(503, "save_failed");
    link.searchParams.set("handoff", token);
  }
  try {
    await requestCaseEmail(sb, email, link.toString(), body.data.mode);
  } catch {
    if (hash) await supabaseAdmin().from("case_email_handoffs").delete().eq("token_hash", hash);
    return err(503, "email_failed");
  }
  return NextResponse.json({ sent: true }, { headers: { "cache-control": "no-store" } });
}
