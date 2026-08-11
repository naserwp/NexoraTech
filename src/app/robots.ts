import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] },
    sitemap: "https://nexora-tech-ebon.vercel.app/sitemap.xml",
    host: "https://nexora-tech-ebon.vercel.app",
  };
}
