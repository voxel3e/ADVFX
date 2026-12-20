import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Resolve the frontend alias when running the real storefront mapper under Node.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/lib/")) {
      return next(new URL("../src/" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    return next(specifier, context);
  },
});
const { activeCatalogCsv } = await import("../src/lib/catalog-csv.ts");
hooks.deregister();

const price = amountMinor => ({ amountMinor, isActive: true, currency: "INR" });
const variant = amount => ({ isActive: true, price: price(amount) });
const product = {
  id: "a", name: 'Hero, "XL"', slug: "hero", status: "ACTIVE",
  isFeatured: false, isTrending: true, category: { name: "Marvel" },
  prices: [], media: [], gstRateBps: 1800,
};

test("CSV exports only active matching products and escapes Excel fields", () => {
  const products = [product, { ...product, id: "b" }, { ...product, status: "DRAFT" }, { ...product, status: "ARCHIVED" }];
  const lines = activeCatalogCsv(products, new Set(["a"])).split("\r\n");
  assert.equal(lines.length, 2);
  assert.equal(lines[1], '"Hero, ""XL""","hero","ACTIVE","false","true","Marvel",""');
  assert.equal(activeCatalogCsv(products, new Set()), null);
  assert.equal(activeCatalogCsv(products).split("\r\n").length, 3);
});

test("CSV uses active size prices, fixed prices and sale prices before GST", () => {
  const item = { ...product, prices: [price(125000)], variants: [
    variant(0), { ...variant(500), isActive: false }, variant(99900), variant(79925),
  ] };
  assert.match(activeCatalogCsv([item]), /,"799.25"$/);
  assert.match(activeCatalogCsv([{ ...item, hasSizes: false }]), /,"1250"$/);
  const saleCampaign = { active: true, priceIncreaseBps: 0, discountBps: 2000 };
  assert.match(activeCatalogCsv([{ ...item, saleCampaign }]), /,"639.4"$/);
});
