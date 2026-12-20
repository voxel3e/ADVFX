import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { guides } from "../src/lib/guides.ts";
test("guides have unique indexable slugs and useful sections", () => {
  assert.equal(new Set(guides.map(g => g.slug)).size, guides.length);
  for (const g of guides) {
    assert.match(g.slug, /^[a-z0-9-]+$/);
    assert.ok(g.sections.length >= 3);
    assert.ok(g.sections.every(s => s.text.length > 80));
    assert.ok(["/shop", "/custom"].includes(g.action.href));
  }
});
test("guides are discoverable through sitemap and footer", async () => {
  const sitemap = await readFile(new URL("../src/app/sitemap.xml/route.ts", import.meta.url), "utf8");
  const footer = await readFile(new URL("../src/components/layout/Footer.tsx", import.meta.url), "utf8");
  assert.match(sitemap, /guides\.map/);
  assert.ok(footer.includes('href: "/blog"'));
});
