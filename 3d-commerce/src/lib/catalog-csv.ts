import { mapCatalogProduct, type CatalogProduct } from "@/lib/catalog-api";

export function activeCatalogCsv(products: CatalogProduct[], allowedIds?: Set<string>) {
  const rows = products
    .filter(p => p.status === "ACTIVE" && (!allowedIds || allowedIds.has(p.id)))
    .map(p => {
      const { price } = mapCatalogProduct(p);
      return [
        p.name, p.slug, p.status, String(p.isFeatured), String(p.isTrending),
        p.category?.name ?? "", price > 0 ? String(price) : "",
      ];
    });
  if (!rows.length) return null;

  const headers = ["name", "slug", "status", "isFeatured", "isTrending", "category", "price"];
  const escape = (value: string) => '"' + value.replaceAll('"', '""') + '"';
  return [headers, ...rows].map(row => row.map(escape).join(",")).join("\r\n");
}
