import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] },
    sitemap: "https://nexoratech.pro.bd/sitemap.xml",
    host: "https://nexoratech.pro.bd",
  };
}
