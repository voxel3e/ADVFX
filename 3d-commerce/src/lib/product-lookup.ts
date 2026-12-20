import { backendFetch, getBackendApiUrl } from "@/lib/backend-api";
import type { CatalogProduct } from "@/lib/catalog-api";

export async function lookupProduct(idOrSlug: string): Promise<CatalogProduct | null> {
  const encoded = encodeURIComponent(idOrSlug);
  // Only a confirmed miss can become a noindex/404. Let transient errors reach
  // the error boundary instead of telling search engines a product was removed.
  for (const path of ["products/slug/", "products/"]) {
    const response = await backendFetch(getBackendApiUrl(path + encoded), {
      cache: "no-store", timeoutMs: 5000,
    });
    if (response.status === 404) continue;
    if (!response.ok) throw new Error(`Product lookup failed (${response.status})`);
    const result = await response.json() as CatalogProduct;
    if (!result?.slug || !result.status) throw new Error("Invalid product response");
    return result;
  }
  return null;
}
