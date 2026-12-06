import type { MetadataRoute } from "next";

const SITE = "https://claimback-plum.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    "",
    "/about",
    "/check",
    "/rights",
    "/test-kit",
    "/policy-check",
    "/case/sample-strong",
    "/case/sample-worth",
    "/case/sample-valid",
    "/llms.txt",
  ].map((p) => ({
    url: `${SITE}${p}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: p === "" ? 1 : 0.7,
  }));
}
