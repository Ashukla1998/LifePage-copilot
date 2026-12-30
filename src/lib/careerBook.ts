// Helpers for the Career Book (src/app/certificate): the ratings handed over by the article
// page, and the maths that splits content into pages and pages into sheets.

/** One self-assessment answer, as listed under the Dream Index */
export interface BookInput {
  category: string;
  question: string;
  rating: number;
}

export interface BookInputs {
  /** When the Dream Index was calculated (ISO) */
  date: string;
  inputs: BookInput[];
}

const STORAGE_KEY = "lp_career_book_inputs";

const careerKey = (profileId: string, fieldOfStudy: string) => `${profileId}|${profileId ? "" : fieldOfStudy}`;

/** Adds an answer, or replaces the earlier rating of the same question */
export function upsertInput(inputs: BookInput[], input: BookInput): BookInput[] {
  const idx = inputs.findIndex((i) => i.category === input.category && i.question === input.question);
  return idx < 0 ? [...inputs, input] : inputs.map((i, n) => (n === idx ? input : i));
}

/**
 * Keeps the ratings for the certificate page. sessionStorage is shared with its iframe and
 * survives the login round-trip; the list is too long for the certificate URL.
 */
export function saveBookInputs(profileId: string, fieldOfStudy: string, inputs: BookInput[]) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ career: careerKey(profileId, fieldOfStudy), date: new Date().toISOString(), inputs })
    );
  } catch (err) {
    console.warn("Career book inputs not kept:", err);
  }
}

/** The ratings behind this career's score, or null if they belong to another career or are gone */
export function loadBookInputs(profileId: string, fieldOfStudy: string): BookInputs | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (!stored || stored.career !== careerKey(profileId, fieldOfStudy) || !Array.isArray(stored.inputs)) return null;
    return { date: String(stored.date ?? ""), inputs: stored.inputs };
  } catch {
    return null;
  }
}

/**
 * Splits a section's blocks into pages without breaking a block. The first page starts with the
 * section heading and later ones with the smaller "continued" heading. Returns block indexes per
 * page; a block taller than a whole page gets a page of its own (which then scrolls).
 */
export function paginate(
  blockHeights: number[],
  opts: { pageHeight: number; headingHeight: number; continuedHeight: number; gap: number }
): number[][] {
  const pages: number[][] = [[]];
  let used = opts.headingHeight;
  blockHeights.forEach((height, idx) => {
    if (used + opts.gap + height > opts.pageHeight && pages[pages.length - 1].length > 0) {
      pages.push([]);
      used = opts.continuedHeight;
    }
    pages[pages.length - 1].push(idx);
    used += opts.gap + height;
  });
  return pages;
}

export interface FlowSection {
  headingHeight: number;
  continuedHeight: number;
  blockHeights: number[];
  /** Space between this section's blocks */
  gap: number;
}

/** Part of one section on one page: its heading (or "continued" heading) and some of its blocks */
export interface PageSegment {
  section: number;
  continued: boolean;
  blocks: number[];
}

/**
 * Lays sections one after another, as in a printed booklet: a section starts on the previous
 * section's last page when its heading and first block fit there, so no page is left nearly
 * empty. Blocks are never split, and a heading never sits alone at the foot of a page.
 * `sectionGap` is the extra space above a section that starts part-way down a page.
 */
export function paginateFlow(
  sections: FlowSection[],
  opts: { pageHeight: number; sectionGap: number }
): PageSegment[][] {
  const pages: PageSegment[][] = [];
  let used = 0;
  sections.forEach((section, sectionIdx) => {
    const first = section.blockHeights[0] ?? 0;
    const needed = section.headingHeight + (section.blockHeights.length ? section.gap + first : 0);
    const page = pages[pages.length - 1];
    if (page && used + opts.sectionGap + needed <= opts.pageHeight) {
      page.push({ section: sectionIdx, continued: false, blocks: [] });
      used += opts.sectionGap + section.headingHeight;
    } else {
      pages.push([{ section: sectionIdx, continued: false, blocks: [] }]);
      used = section.headingHeight;
    }
    section.blockHeights.forEach((height, blockIdx) => {
      const current = pages[pages.length - 1];
      const segment = current[current.length - 1];
      if (used + section.gap + height > opts.pageHeight && segment.blocks.length > 0) {
        pages.push([{ section: sectionIdx, continued: true, blocks: [] }]);
        used = section.continuedHeight;
      }
      const last = pages[pages.length - 1];
      last[last.length - 1].blocks.push(blockIdx);
      used += section.gap + height;
    });
  });
  return pages;
}

/** How many sheets lie turned to the left when `page` is showing (two pages per sheet in a spread) */
export const turnedSheets = (page: number, spread: boolean) => (spread ? Math.ceil(page / 2) : page);

/** The first page showing after `turned` sheets have been turned */
export const firstVisiblePage = (turned: number, spread: boolean) =>
  spread ? Math.max(turned * 2 - 1, 0) : turned;
