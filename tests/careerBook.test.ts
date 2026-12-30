import { test } from "node:test";
import assert from "node:assert/strict";
import { firstVisiblePage, paginate, paginateFlow, turnedSheets, upsertInput } from "../src/lib/careerBook.ts";
import { careerBookFileName } from "../src/lib/careerBookPdf.ts";

const opts = { pageHeight: 100, headingHeight: 30, continuedHeight: 10, gap: 5 };

const flowSection = (blockHeights: number[]) => ({ headingHeight: 20, continuedHeight: 10, blockHeights, gap: 5 });

test("paginateFlow starts a section on the previous page when its heading and first block fit", () => {
  // Page 1: section 0 (20 + 5+30 = 55), then section 1 heading + first block (10 + 20 + 5+10 = 100)
  assert.deepEqual(paginateFlow([flowSection([30]), flowSection([10, 40])], { pageHeight: 100, sectionGap: 10 }), [
    [
      { section: 0, continued: false, blocks: [0] },
      { section: 1, continued: false, blocks: [0] },
    ],
    [{ section: 1, continued: true, blocks: [1] }],
  ]);
});

test("paginateFlow never leaves a heading alone at the foot of a page", () => {
  const pages = paginateFlow([flowSection([60]), flowSection([40])], { pageHeight: 100, sectionGap: 10 });
  assert.deepEqual(pages, [
    [{ section: 0, continued: false, blocks: [0] }],
    [{ section: 1, continued: false, blocks: [0] }],
  ]);
});

test("paginateFlow gives an oversized block its own page", () => {
  const pages = paginateFlow([flowSection([10, 200, 10])], { pageHeight: 100, sectionGap: 10 });
  assert.deepEqual(pages.map((page) => page.map((s) => s.blocks)), [[[0]], [[1]], [[2]]]);
});

test("paginate fills pages in order without splitting blocks", () => {
  assert.deepEqual(paginate([30, 30, 40, 40], opts), [[0, 1], [2, 3]]);
});

test("paginate gives an oversized block its own page and never leaves one empty", () => {
  assert.deepEqual(paginate([200, 20], opts), [[0], [1]]);
  assert.deepEqual(paginate([], opts), [[]]);
});

test("a spread turns one sheet per two pages, and lands on the page asked for", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((p) => turnedSheets(p, true)), [0, 1, 1, 2, 2]);
  assert.deepEqual([0, 1, 2].map((t) => firstVisiblePage(t, true)), [0, 1, 3]);
  assert.equal(turnedSheets(3, false), 3);
  assert.equal(firstVisiblePage(3, false), 3);
});

test("upsertInput replaces a re-rated question and keeps others with the same category", () => {
  const a = { category: "Skills", question: "Maths", rating: 5 };
  const b = { category: "Skills", question: "Writing", rating: 6 };
  assert.deepEqual(upsertInput([a, b], { ...a, rating: 9 }), [{ ...a, rating: 9 }, b]);
});

test("the PDF file name is safe and skips missing parts", () => {
  assert.equal(careerBookFileName("Abhil", "Trainer / Coach"), "Abhil - LifePage Career Book - Trainer Coach.pdf");
  assert.equal(careerBookFileName("", ""), "LifePage Career Book.pdf");
});
