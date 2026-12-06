import type { MetadataRoute } from "next";

const SITE = "https://claimback-plum.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/case/sample-", "/api/health"],
        disallow: ["/api/", "/admin", "/cases", "/case/"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
