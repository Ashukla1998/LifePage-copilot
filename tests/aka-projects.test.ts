import { test } from "node:test";
import assert from "node:assert/strict";
import {
  diffGalleryImages,
  formatEndYear,
  formatIndianNumber,
  formatTimeline,
} from "../src/app/aka-projects/constants.ts";

const URL_A = "https://storage.googleapis.com/aka-net/Projects/x/gallery/a.jpg";
const URL_B = "https://storage.googleapis.com/aka-net/Projects/x/gallery/b.jpg";
const URL_C = "https://storage.googleapis.com/aka-net/Projects/x/gallery/c.jpg";
const saved = [{ image_location: URL_A }, { image_location: URL_B }, { image_location: URL_C }];
const row = (image_location: string | undefined, extra: Partial<{ file: File | null; order_no: number; description: string }> = {}) => ({
  image_location,
  file: null,
  order_no: 1,
  description: "",
  ...extra,
});

test("diffGalleryImages: a removed image is reported as deleted (it used to reappear)", () => {
  const { existing_images, deleted_images } = diffGalleryImages(saved, [row(URL_A), row(URL_C)]);
  assert.deepEqual(deleted_images, [URL_B]);
  assert.deepEqual(existing_images.map((i) => i.image_location), [URL_A, URL_C]);
});

test("diffGalleryImages: nothing removed -> nothing deleted", () => {
  const { deleted_images } = diffGalleryImages(saved, [row(URL_A), row(URL_B), row(URL_C)]);
  assert.deepEqual(deleted_images, []);
});

test("diffGalleryImages: removing all images deletes all", () => {
  assert.deepEqual(diffGalleryImages(saved, []).deleted_images, [URL_A, URL_B, URL_C]);
});

test("diffGalleryImages: kept images carry their edited order and caption", () => {
  const { existing_images } = diffGalleryImages(saved, [row(URL_A, { order_no: 3, description: "Lobby" })]);
  assert.deepEqual(existing_images, [{ image_location: URL_A, order_no: 3, description: "Lobby" }]);
});

test("diffGalleryImages: replacing a saved image's file deletes the old one", () => {
  const file = new File(["x"], "new.jpg", { type: "image/jpeg" });
  const { existing_images, deleted_images } = diffGalleryImages(saved, [row(URL_A, { file }), row(URL_B), row(URL_C)]);
  assert.deepEqual(deleted_images, [URL_A]);
  assert.ok(!existing_images.some((i) => i.image_location === URL_A));
});

test("diffGalleryImages: brand-new rows are neither existing nor deleted", () => {
  const file = new File(["x"], "new.jpg", { type: "image/jpeg" });
  const { existing_images, deleted_images } = diffGalleryImages(saved, [row(URL_A), row(URL_B), row(URL_C), row(undefined, { file })]);
  assert.equal(existing_images.length, 3);
  assert.deepEqual(deleted_images, []);
});

test("formatIndianNumber uses Indian digit grouping", () => {
  assert.equal(formatIndianNumber(450000), "4,50,000");
  assert.equal(formatIndianNumber("1500000"), "15,00,000");
  assert.equal(formatIndianNumber("12,00,000"), "12,00,000"); // already formatted
  assert.equal(formatIndianNumber("999"), "999");
  assert.equal(formatIndianNumber("1234.5"), "1,234.5");
});

test("formatIndianNumber leaves non-numbers and empties alone", () => {
  assert.equal(formatIndianNumber("12 acres"), "12 acres");
  assert.equal(formatIndianNumber(null), "");
  assert.equal(formatIndianNumber(undefined), "");
});

test("formatEndYear shows the 2100 marker as Ongoing", () => {
  assert.equal(formatEndYear(2100), "Ongoing");
  assert.equal(formatEndYear("2100"), "Ongoing");
  assert.equal(formatEndYear(2023), "2023");
  assert.equal(formatEndYear(null), "");
});

test("formatTimeline", () => {
  assert.equal(formatTimeline(2019, 2100), "2019 — Ongoing");
  assert.equal(formatTimeline("2019", "2023"), "2019 — 2023");
  assert.equal(formatTimeline(2019, 2100, " - "), "2019 - Ongoing");
  assert.equal(formatTimeline(2019, null), "2019");
  assert.equal(formatTimeline(null, 2100), "Ongoing");
});
