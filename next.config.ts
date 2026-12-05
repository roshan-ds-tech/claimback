import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseWs = supabase.replace(/^https:/, "wss:");
const isDev = process.env.NODE_ENV !== "production";
/** Self-hosting over plain HTTP (docker-compose on localhost): don't force https for subresources. */
const plainHttp = process.env.SELF_HOST_HTTP === "1";
const standalone = process.env.NEXT_OUTPUT === "standalone";

/** Strict but workable CSP: scripts from self only (inline for Next's bootstrap), data only to our Supabase project. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs}`.trim(),
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(plainHttp ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  ...(plainHttp ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Docker/Kubernetes builds set NEXT_OUTPUT=standalone: a self-contained server.js with only the files it needs.
  // Vercel builds leave it unset.
  output: standalone ? "standalone" : undefined,
  // transformers.js loads onnxruntime-node at run time, which file tracing can't see. The container needs it for
  // the local embedding fallback (Linux binaries only; the image is Linux).
  ...(standalone && {
    outputFileTracingIncludes: {
      "/api/cases/\\[id\\]/analyze": ["./node_modules/onnxruntime-node/{package.json,dist/**,lib/**}", "./node_modules/onnxruntime-node/bin/napi-v*/linux/**"],
    },
  }),
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Personal data: never cached anywhere. /api/samples sets its own public caching.
      { source: "/api/:path((?!samples/).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
      { source: "/samples/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/:icon(icon.svg|favicon-32.png|icon-192.png|icon-512.png|apple-touch-icon.png|manifest.webmanifest)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
  // Pages read the language cookie and the user's session on every request, so they render dynamically.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
