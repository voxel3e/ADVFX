import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/lib/")) return next(specifier, context);
    const file = specifier.slice(2) + (specifier.endsWith(".mjs") ? "" : ".ts");
    return next(new URL("../../src/" + file, import.meta.url).href, context);
  },
});
const { GET } = await import("../../src/app/sitemap.xml/route.ts");
const { lookupProduct } = await import("../../src/lib/product-lookup.ts");
hooks.deregister();

const products = Array.from({ length: 275 }, (_, i) => ({
  status: "ACTIVE", slug: "figure-" + i, updatedAt: "2026-11-01T00:00:00Z",
}));
const category = { id: "1", name: "Figures", slug: "figures", _count: { products: 275 } };

test("sitemap includes all active slugs, categories and guides without loading media", async t => {
  t.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith("/categories?includeInactive=false")) {
      return Response.json([category, { ...category, id: "2", slug: "empty", _count: { products: 0 } }]);
    }
    assert.ok(url.endsWith("/products?view=sitemap"));
    return Response.json([...products, products[0], { status: "ARCHIVED", slug: "old" }]);
  });
  const response = await GET();
  assert.equal(response.status, 200);
  const xml = await response.text();
  assert.equal(xml.match(/\/product\//g).length, 275);
  assert.match(xml, /\/product\/figure-274<\/loc><lastmod>2026-11-01/);
  assert.match(xml, /\/shop\/figures</);
  assert.match(xml, /\/blog\/what-is-a-voxel</);
  assert.doesNotMatch(xml, /\/shop\/empty|\/product\/old/);
});

test("a broken or empty inventory cannot publish a static-only sitemap", async t => {
  t.mock.method(console, "error", () => {});
  for (const payload of [[], { error: "unavailable" }]) {
    const fetch = t.mock.method(globalThis, "fetch", async url =>
      Response.json(url.includes("/categories?") ? [category] : payload));
    const response = await GET();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    fetch.mock.restore();
  }
});

test("only confirmed misses return null and legacy IDs still resolve", async t => {
  let status = 500;
  t.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith("/products/legacy")) return Response.json(products[0]);
    return new Response(null, { status });
  });
  await assert.rejects(lookupProduct("figure-0"), /500/);
  status = 404;
  assert.equal(await lookupProduct("missing"), null);
  assert.deepEqual(await lookupProduct("legacy"), products[0]);
});
