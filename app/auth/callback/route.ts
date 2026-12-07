import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sameOrigin } from "@/lib/infra/api";
import { casesDestination, emailAction, validHandoff } from "@/lib/supabase/email-flow";

function destination(req: NextRequest, failed: boolean) {
  return NextResponse.redirect(new URL(casesDestination(failed), req.nextUrl.origin), {
    status: 303,
    headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
}
/** Older PKCE links still work in the requesting browser; failures are no longer hidden. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (!code || req.nextUrl.searchParams.has("error")) return destination(req, true);
  try {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    return destination(req, Boolean(error));
  } catch {
    return destination(req, true);
  }
}
/** Verifies on any phone, then moves only cases authorized by the one-time handoff. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return destination(req, true);
  const form = await req.formData().catch(() => null);
  const token = form?.get("token_hash");
  const type = emailAction(form?.get("type"));
  const handoff = form?.get("handoff");
  if (handoff !== null && handoff !== undefined && !validHandoff(handoff)) return destination(req, true);
  if (typeof token !== "string" || !/^[a-f0-9]{40,128}$/i.test(token) || !type) return destination(req, true);
  try {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.verifyOtp({ token_hash: token, type });
    if (error || !data.user || data.user.is_anonymous || !data.user.email_confirmed_at) return destination(req, true);
    if (validHandoff(handoff)) {
      const { data: moved, error: moveError } = await supabaseAdmin().rpc("claim_email_cases", {
        p_token_hash: createHash("sha256").update(handoff).digest("hex"),
        p_user: data.user.id,
      });
      if (moveError || moved === -1)
        return NextResponse.redirect(new URL("/cases?auth=transfer_failed", req.nextUrl.origin), {
          status: 303,
          headers: { "cache-control": "no-store" },
        });
    }
    return destination(req, false);
  } catch {
    return destination(req, true);
  }
}
