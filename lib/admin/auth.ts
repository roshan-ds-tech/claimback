import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/lib/infra/env";

/**
 * Admin sign-in: one password from the server environment (ADMIN_PASSWORD), never stored in the database
 * or the browser. A successful sign-in sets an httpOnly cookie "<expiry>.<HMAC>" valid for 12 hours.
 * The HMAC key is derived from the password and the service-role key, so changing either signs everyone out.
 */
export const ADMIN_COOKIE = "cb_admin";
const TTL_MS = 12 * 60 * 60 * 1000;

export const adminEnabled = () => (env().ADMIN_PASSWORD ?? "").length >= 12;

function key(): Buffer {
  return createHmac("sha256", "claimback-admin-v1")
    .update(`${env().ADMIN_PASSWORD ?? ""}:${env().SUPABASE_SERVICE_ROLE_KEY ?? ""}`)
    .digest();
}
const sign = (exp: number) => createHmac("sha256", key()).update(`admin:${exp}`).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const x = createHmac("sha256", "cmp").update(a).digest();
  const y = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(x, y) && a.length === b.length;
}

export function checkPassword(input: string): boolean {
  return adminEnabled() && safeEqual(input, env().ADMIN_PASSWORD ?? "");
}

export function newSession(now = Date.now()) {
  const exp = now + TTL_MS;
  return { value: `${exp}.${sign(exp)}`, maxAge: TTL_MS / 1000 };
}

export function validSession(value: string | undefined, now = Date.now()): boolean {
  if (!adminEnabled() || !value) return false;
  const [expS, mac] = value.split(".");
  const exp = Number(expS);
  if (!Number.isFinite(exp) || exp < now || !mac) return false;
  return safeEqual(mac, sign(exp));
}

export async function isAdmin(): Promise<boolean> {
  return validSession((await cookies()).get(ADMIN_COOKIE)?.value);
}

export const cookieOptions = (maxAge: number) =>
  ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge }) as const;
