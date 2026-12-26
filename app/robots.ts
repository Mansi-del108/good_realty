import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/app/", "/buyer/", "/seller/", "/admin/", "/login", "/signup"],
      },
    ],
    sitemap: "https://www.goodrealty.in/sitemap.xml",
    host: "https://www.goodrealty.in",
  };
}
