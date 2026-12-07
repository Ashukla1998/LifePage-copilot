export const SERVICE_OPTIONS = [
  'Architecture',
  'Interiors',
  'Landscape',
  'Elevation',
  'Planning',
  'Interior Planning',
] as const;

export const SERVICE_SEPARATOR = ' | ';

// Year to enter as End Year for ongoing projects
export const CURRENT_PROJECT_END_YEAR = '2100';
export const ONGOING_LABEL = 'Ongoing';

type Value = string | number | null | undefined;

/**
 * Indian digit grouping for plain numbers: 450000 -> "4,50,000", 1500000 -> "15,00,000".
 * Values that aren't plain numbers (e.g. "12 acres") are returned unchanged.
 */
export function formatIndianNumber(value: Value): string {
  if (value === null || value === undefined) return '';
  const raw = String(value).trim();
  const plain = raw.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(plain)) return raw;
  return Number(plain).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

/** End year for display: the ongoing marker (2100) becomes "Ongoing" */
export function formatEndYear(value: Value): string {
  if (value === null || value === undefined) return '';
  const year = String(value).trim();
  return year === CURRENT_PROJECT_END_YEAR ? ONGOING_LABEL : year;
}

/** "2019 — Ongoing", "2019 — 2023", or whichever year is known */
export function formatTimeline(start: Value, end: Value, separator = ' — '): string {
  const from = start === null || start === undefined ? '' : String(start).trim();
  const to = formatEndYear(end);
  if (from && to) return `${from}${separator}${to}`;
  return from || to;
}

// Parse a stored "Architecture | Interior" string into known service options
export function parseServices(service: string): string[] {
  const items = service
    .split(/[|,]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return SERVICE_OPTIONS.filter((opt) =>
    items.some((item) => opt.toLowerCase() === item || opt.toLowerCase().startsWith(item))
  );
}

// Join selected services in the canonical option order
export function joinServices(selected: string[]): string {
  return SERVICE_OPTIONS.filter((opt) => selected.includes(opt)).join(SERVICE_SEPARATOR);
}

interface SavedImage {
  image_location?: string | null;
}
interface GalleryRow {
  image_location?: string;
  file: File | null;
  order_no: number | string;
  description: string;
}

export interface GalleryChanges {
  /** Saved images the user kept, with their (possibly edited) order and caption */
  existing_images: { image_location: string; order_no: number; description: string }[];
  /** Saved images the user removed, or whose file they replaced */
  deleted_images: string[];
}

/**
 * Compares the project's saved gallery with the edit form's rows. Images are identified by
 * their unique image_location URL. A saved row given a new file counts as deleted (the new
 * file is uploaded separately as a new image).
 */
export function diffGalleryImages(saved: SavedImage[], rows: GalleryRow[]): GalleryChanges {
  const existing_images = rows
    .filter((row) => row.image_location && !(row.file instanceof File))
    .map((row) => ({
      image_location: row.image_location as string,
      order_no: Number(row.order_no) || 1,
      description: row.description || '',
    }));

  const kept = new Set(existing_images.map((img) => img.image_location));
  const deleted_images = [
    ...new Set(
      saved
        .map((img) => img.image_location)
        .filter((loc): loc is string => !!loc && !kept.has(loc))
    ),
  ];

  return { existing_images, deleted_images };
}

// Keep legacy values like "100% completed" or "12,00,000 sq.ft." only if they are plain numbers
export function toNumericString(value: string): string {
  const cleaned = value
    .replace(/,/g, '')
    .replace(/%|completed|sq\.?\s*ft\.?|sqft/gi, '')
    .trim();
  return /^\d+(\.\d+)?$/.test(cleaned) ? cleaned : '';
}