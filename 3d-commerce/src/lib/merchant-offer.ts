import { mapCatalogProduct, type CatalogProduct } from "@/lib/catalog-api";
import { priceIncludingGst } from "@/lib/merchant-price";

export function getStorefrontOffer(product: CatalogProduct) {
  const mapped = mapCatalogProduct(product);
  // Match the initial selection in SelectedVariantProvider. The feed describes
  // the default configuration, not all sizes or a different landing-page price.
  const variant = [...(mapped.variants ?? [])].filter(v => v.price !== undefined).sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))[0];
  const price = variant?.price ?? mapped.price;
  const rawVariant = variant ? product.variants?.find(v => v.id === variant.id) : undefined;
  const currency = rawVariant?.price?.currency ?? mapped.currency;
  const now = Date.now();
  // Do not advertise an expired/inactive base price when no priced variant exists.
  if (!variant && !(product.prices ?? []).some(p => p.isActive && p.currency === currency &&
      (!p.startsAt || Date.parse(p.startsAt) <= now) && (!p.endsAt || Date.parse(p.endsAt) > now))) return null;
  if (!Number.isFinite(price) || price <= 0 || currency !== "INR") return null;
  return { priceExcludingGst: price, price: priceIncludingGst(price, mapped.gstRateBps), currency, available: mapped.ordersEnabled, variant };
}
