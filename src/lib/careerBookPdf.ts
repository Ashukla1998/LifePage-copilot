// Turns the Career Book's flat pages into a PDF. Browser-only; the PDF and capture libraries
// are loaded when the user asks for the download.

/** Page size the booklet is laid out at for the PDF: the shape of A5 paper */
export const PDF_PAGE_WIDTH = 420;
export const PDF_PAGE_HEIGHT = 596;
const PAPER = { width: 148, height: 210 };
/** Capture scale: about 215 dots per inch on A5, so text prints sharply */
const SCALE = 3;

/** "Abhil - LifePage Career Book - Chartered Accountancy.pdf", without characters files can't have */
export function careerBookFileName(name: string, career: string): string {
  const clean = (text: string) =>
    text
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60)
      .trim();
  return `${[clean(name), "LifePage Career Book", clean(career)].filter(Boolean).join(" - ")}.pdf`;
}

const STYLE_TIMEOUT_MS = 15_000;

/**
 * html2canvas draws from a copy of the document, whose stylesheets and fonts load again and may
 * not be there yet: the page would come out unstyled. Fails rather than making such a page.
 */
async function waitForStyles(copy: Document) {
  const links = Array.from(copy.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  await Promise.all(
    links.map(
      (link) =>
        new Promise<void>((resolve, reject) => {
          if (link.sheet) return resolve();
          const fail = () => reject(new Error(`Stylesheet not loaded: ${link.href}`));
          link.addEventListener("load", () => resolve(), { once: true });
          link.addEventListener("error", fail, { once: true });
          setTimeout(fail, STYLE_TIMEOUT_MS);
        })
    )
  );
  await copy.fonts.ready;
}

export async function downloadCareerBookPdf(
  pages: HTMLElement[],
  opts: { name: string; career: string; onPage: (done: number) => void; isCancelled: () => boolean }
) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import("jspdf"), import("html2canvas-pro")]);
  const pdf = new jsPDF({ format: [PAPER.width, PAPER.height], unit: "mm", compress: true });
  pdf.setProperties({
    title: [`LifePage Career Book`, opts.name && `of ${opts.name}`, opts.career && `for ${opts.career}`]
      .filter(Boolean)
      .join(" "),
    author: "LifePage",
  });
  pdf.setDisplayMode("fullpage", "single");

  for (const [idx, page] of pages.entries()) {
    // One page at a time keeps memory low enough for phones
    await Promise.all(Array.from(page.querySelectorAll("img")).map((img) => img.decode().catch(() => undefined)));
    const canvas = await html2canvas(page, {
      scale: SCALE,
      useCORS: true,
      allowTaint: false,
      logging: false,
      onclone: waitForStyles,
    });
    if (opts.isCancelled()) return;
    if (idx > 0) pdf.addPage([PAPER.width, PAPER.height]);
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, PAPER.width, PAPER.height);
    canvas.width = 0; // frees the bitmap right away (Safari keeps it otherwise)
    opts.onPage(idx + 1);
  }

  pdf.save(careerBookFileName(opts.name, opts.career));
}
