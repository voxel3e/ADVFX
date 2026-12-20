import type { MetadataRoute } from "next";
import { xmlText } from "@/lib/merchant-xml";
import { backendFetch, getBackendApiUrl } from "@/lib/backend-api";
import { requireShopCategories } from "@/lib/category-api";
import { getVisibleShopCategories } from "@/lib/category-hierarchy.mjs";
import { absoluteUrl } from "@/lib/site";
import { guides } from "@/lib/guides";

type SitemapProduct = {
  slug?: string | null;
  status?: string | null;
  updatedAt?: string | null;
};

// Build at request time, when the deployed backend configuration is available.
export const dynamic = "force-dynamic";

async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/3d-printing-services") },
    { url: absoluteUrl("/blog") },
    ...guides.map((guide) => ({ url: absoluteUrl(`/blog/${guide.slug}`) })),
    { url: absoluteUrl("/shop") },
    { url: absoluteUrl("/custom") },
    { url: absoluteUrl("/contact") },
    { url: absoluteUrl("/about") },
    { url: absoluteUrl("/faq") },
    { url: absoluteUrl("/care") },
    { url: absoluteUrl("/shipping") },
    { url: absoluteUrl("/refund") },
    { url: absoluteUrl("/privacy") },
    { url: absoluteUrl("/terms") },
  ];

  const [categories, response] = await Promise.all([
    requireShopCategories(),
    backendFetch(getBackendApiUrl("products?view=sitemap"), {
      cache: "no-store", timeoutMs: 5000,
    }),
  ]);
  if (!response.ok) throw new Error("Catalog unavailable");
  const products: SitemapProduct[] = await response.json();
  if (!Array.isArray(products)) throw new Error("Unexpected catalog response");

  for (const category of getVisibleShopCategories(categories)) {
    if (!category.slug) continue;
    entries.push({ url: absoluteUrl(`/shop/${encodeURIComponent(category.slug)}`) });
  }

  for (const product of products) {
    if (!product.slug || product.status !== "ACTIVE") continue;
    entries.push({
      url: absoluteUrl(`/product/${encodeURIComponent(product.slug)}`),
      ...(product.updatedAt && !Number.isNaN(Date.parse(product.updatedAt))
        ? { lastModified: new Date(product.updatedAt) }
        : {}),
    });
  }
  if (!entries.some(entry => entry.url.startsWith(absoluteUrl("/product/")))) {
    throw new Error("No active product URLs returned");
  }

  // Defensive de-duplication protects Google from repeated category/product URLs.
  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of entries) unique.set(entry.url, entry);
  return [...unique.values()];
}

export async function GET() {
  try {
    const entries = await buildSitemap();
    const urls = entries.map(({ url, lastModified }) => {
      const modified = lastModified instanceof Date ? `<lastmod>${lastModified.toISOString()}</lastmod>` : "";
      return `<url><loc>${xmlText(url)}</loc>${modified}</url>`;
    });
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`,
      { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300, stale-if-error=86400" } },
    );
  } catch (error) {
    console.error("Sitemap generation failed", error);
    return new Response("Sitemap temporarily unavailable", {
      status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" },
    });
  }
}
