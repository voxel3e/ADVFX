import test from "node:test";
import assert from "node:assert/strict";
import { decodeCatalogFile, importTemplate, reviewCsv } from "../src/lib/catalog-import.ts";

const existing = new Map([["hero", "ACTIVE"], ["old", "ARCHIVED"]]);
test("import preview handles Excel quoting and separate size prices", () => {
  const review = reviewCsv('\uFEFF' + importTemplate + '"Hero, ""XL""",hero,,Figures,,100,200,300,"First\nSecond"', existing, false);
  assert.deepEqual(review.errors, []);
  assert.deepEqual(review.warnings, []);
  assert.equal(review.updates, 1);
  assert.equal(review.rows[0].name, 'Hero, "XL"');
  assert.deepEqual(review.rows[0].prices, ["100", "200", "300"]);
});
test("archived matches stay archived by default and explicit status wins", () => {
  const csv = "Name,Slug,Status\nOld,old,\nFigure,fig,DRAFT";
  assert.equal(reviewCsv(csv, existing, false).rows[0].status, "ARCHIVED");
  assert.equal(reviewCsv(csv, existing, true).rows[0].status, "DRAFT");
  assert.equal(reviewCsv(csv.replace("old,", "old,ACTIVE"), existing, true).rows[0].status, "ACTIVE");
});
test("preview warns about publication, zero and fallback prices", () => {
  const review = reviewCsv("name,slug,price,Small Price\nNew,new,99,0", existing, false);
  assert.equal(review.rows[0].status, "ACTIVE");
  assert.equal(review.warnings.length, 3);
});
test("bad headers, malformed rows and duplicate slugs stop confirmation", () => {
  for (const csv of ['name\na','name,slug\n"A,b','name,slug\na,b\nc,B','name,slug,status\na,b,live','name,slug,price\na,b,-1','name,slug\na,b,c','name,slug,Slug\na,b,b']) {
    assert.ok(reviewCsv(csv, existing, false).errors.length, csv);
  }
});

test("Excel tab-separated rows are submitted as quoted CSV with accented text", () => {
  const bytes = Buffer.from('Name\tSlug\tDescription\tCategory\r\nDeer\tdeer\t"White, gold ""décor"""\tNew Year Special', 'latin1');
  const preview = reviewCsv(decodeCatalogFile(Uint8Array.from(bytes).buffer), existing, false);
  assert.deepEqual(preview.errors, []);
  assert.equal(preview.normalizedCsv, '"Name","Slug","Description","Category"\r\n"Deer","deer","White, gold ""décor""","New Year Special"');
  assert.deepEqual(reviewCsv(preview.normalizedCsv, existing, false), preview);
});

test("semicolon imports preserve multiline fields and standard CSV passes through", () => {
  const csv = 'name;slug;description\nHero;hero;"A, B; C\nLine two"';
  const preview = reviewCsv(csv, existing, false);
  assert.equal(preview.updates, 1);
  assert.equal(preview.normalizedCsv, '"name","slug","description"\r\n"Hero","hero","A, B; C\nLine two"');
  const standard = 'name,slug,description\nHero,hero,"A; B\tC"';
  assert.equal(reviewCsv(standard, existing, false).normalizedCsv, standard);
});
