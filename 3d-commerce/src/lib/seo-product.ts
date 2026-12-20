import type { CatalogProduct } from "@/lib/catalog-api";
import { resolveMediaUrl } from "@/lib/media-url";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { getStorefrontOffer } from "@/lib/merchant-offer";

export function productImageUrls(product: CatalogProduct): string[] {
  return (product.media ?? [])
    .filter((media) => media.type === "IMAGE")
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)
    .map((media) => resolveMediaUrl(media.url))
    .filter((url): url is string => {
      if (typeof url !== "string" || url.length === 0) return false;
      return !url.startsWith("data:") && !url.startsWith("blob:");
    })
    .map((url) => absoluteUrl(url));
}

export function buildProductJsonLd(
  product: CatalogProduct,
  opts: { url: string; rating: number; reviewCount: number },
) {
  const offer = getStorefrontOffer(product);
  const images = productImageUrls(product);
  const description = product.seoDescription?.trim() || product.description?.trim() || undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description,
    image: images.length ? images : undefined,
    sku: product.variants?.find((variant) => variant.sku)?.sku ?? product.slug,
    category: product.category?.name,
    material: product.material || undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    url: opts.url,
    ...(offer ? {
      offers: {
        "@type": "Offer",
        url: opts.url,
        priceCurrency: offer.currency,
        price: offer.priceExcludingGst.toFixed(2),
        availability: offer.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
      },
    } : {}),
    ...(opts.reviewCount > 0 && opts.rating > 0 ? {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: Number(opts.rating.toFixed(1)),
        reviewCount: opts.reviewCount,
      },
    } : {}),
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
