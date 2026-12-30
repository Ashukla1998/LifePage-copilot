// The PDF download's pages, styled as a printed booklet: gradient covers, a contents page, and
// white pages with the section's name running down the right edge between two accent lines.
// Colors are inline so html2canvas captures them reliably.
import type { BookInput } from '@/lib/careerBook';
import type { CareerStage, EducationYear } from './BookPages';

const ACCENT = '#C2560A';
const ACCENT_LIGHT = '#F6A04D';
const GRADIENT = 'linear-gradient(160deg, #A84505 0%, #E46C09 55%, #F6A04D 100%)';
const INK = '#1F2328';
const MUTED = '#5B616B';
const RULE = '#E7E2DC';
const TRACK = '#F6E3D3';
const DONE = '#15803d';

/** Where a booklet page's text goes: distances from the page's edges (page is 420 x 596) */
export const BOOKLET_FRAME = { left: 30, right: 60, top: 36, bottom: 52 };
/** Space between a section's blocks: rating rows sit closer than road map stages */
export const BOOKLET_GAP = { dream: 5, roadmap: 9 };
/** Extra space above a section that starts part-way down a page */
export const BOOKLET_SECTION_GAP = 22;

/** The website's logo on a white tile (the orange logo would vanish into the gradient) */
function Logo({ size }: { size: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-lg"
      style={{ width: size, height: size, backgroundColor: '#ffffff' }}
    >
      {/* Plain <img>: html2canvas captures this element */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.png" alt="LifePage" width={Math.round(size * 0.76)} height={Math.round(size * 0.75)} />
    </div>
  );
}

export function BookletCover({
  name,
  career,
  image,
  year,
}: {
  name: string;
  career: string;
  image: string;
  year: string;
}) {
  const isLong = Math.max(name.length, career.length) > 24;
  return (
    <div className="relative flex h-full flex-col text-white" style={{ background: GRADIENT }}>
      <div className="px-9 pt-11">
        <p className="text-[12px] font-bold tracking-[0.22em]" style={{ color: '#FFE7D2' }}>
          LIFEPAGE
        </p>
        <h1 className="mt-2 text-[42px] font-extrabold leading-[1.02] tracking-[-0.03em]">
          Career
          <br />
          Book
        </h1>
        {name && (
          <p className={`mt-5 break-words font-bold leading-tight ${isLong ? 'text-[18px]' : 'text-[22px]'}`}>
            <span className="text-[13px] font-medium" style={{ color: '#FFE7D2' }}>
              of{' '}
            </span>
            {name}
          </p>
        )}
        {career && (
          <p className={`mt-1.5 break-words font-bold leading-tight ${isLong ? 'text-[16px]' : 'text-[19px]'}`}>
            <span className="text-[13px] font-medium" style={{ color: '#FFE7D2' }}>
              for{' '}
            </span>
            {career}
          </p>
        )}
      </div>
      <div
        className="mx-9 mt-auto aspect-square w-[46%] max-w-[180px] overflow-hidden rounded-full"
        style={{ border: '5px solid #ffffff', backgroundColor: '#ffffff' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="h-full w-full rounded-full object-cover" />
      </div>
      <p className="mb-4 mr-9 mt-2 self-end text-[54px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
        {year}
      </p>
      <div className="flex h-[74px] shrink-0 items-center gap-3 px-9" style={{ backgroundColor: '#ffffff', color: INK }}>
        <Logo size={40} />
        <div>
          <p className="text-[15px] font-bold leading-tight">lifepage.ai</p>
          <p className="text-[11px] leading-tight" style={{ color: MUTED }}>
            Real stories from real professionals
          </p>
        </div>
      </div>
    </div>
  );
}

export function BookletBackCover({ qr }: { qr: string }) {
  return (
    <div className="flex h-full flex-col" style={{ background: GRADIENT }}>
      {qr && (
        <div className="m-auto flex flex-col items-center gap-3 text-white">
          <div className="rounded-xl p-3" style={{ backgroundColor: '#ffffff' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code for this career on lifepage.ai" width={150} height={150} />
          </div>
          <p className="max-w-[230px] text-center text-[14px] font-semibold leading-snug">
            Scan to read this career story again on lifepage.ai
          </p>
        </div>
      )}
      <div className="mt-auto flex h-[180px] flex-col justify-center gap-3 px-9" style={{ backgroundColor: '#ffffff' }}>
        <div className="flex items-center gap-3">
          <Logo size={48} />
          <p className="text-[20px] font-extrabold" style={{ color: INK }}>
            lifepage.ai
          </p>
        </div>
        <p className="text-[13px] leading-snug" style={{ color: MUTED }}>
          Explore 1,300+ careers through real stories from professionals.
        </p>
        <div className="flex gap-1.5">
          <span className="h-[3px] w-9" style={{ backgroundColor: ACCENT }} />
          <span className="h-[3px] w-4" style={{ backgroundColor: ACCENT_LIGHT }} />
        </div>
      </div>
    </div>
  );
}

/** A white inside page: content in BOOKLET_FRAME, the label down the right edge, footer at the bottom */
export function BookletPage({
  label,
  number,
  footer,
  children,
}: {
  label: string;
  number: number;
  footer: string;
  children: React.ReactNode;
}) {
  const f = BOOKLET_FRAME;
  return (
    <div className="relative h-full text-left" style={{ color: INK }}>
      <div aria-hidden className="absolute" style={{ left: 372, top: 34, bottom: 34, width: 3, backgroundColor: ACCENT }} />
      <div aria-hidden className="absolute" style={{ left: 379, top: 34, bottom: 34, width: 1, backgroundColor: ACCENT_LIGHT }} />
      {/* Turned a quarter clockwise: reads top to bottom, as on a book's spine */}
      <p
        className="absolute whitespace-nowrap text-[15px] font-extrabold tracking-[0.18em]"
        style={{ left: 410, top: 44, transform: 'rotate(90deg)', transformOrigin: 'top left' }}
      >
        {label.toUpperCase()}
      </p>
      <div
        className="absolute flex flex-col overflow-hidden"
        style={{ left: f.left, right: f.right, top: f.top, bottom: f.bottom }}
      >
        {children}
      </div>
      <div className="absolute flex items-center gap-3" style={{ left: f.left, right: f.right, bottom: 22 }}>
        <div className="flex flex-col gap-[3px]">
          <span className="block h-[3px] w-7" style={{ backgroundColor: ACCENT }} />
          <span className="block h-[3px] w-4" style={{ backgroundColor: ACCENT_LIGHT }} />
        </div>
        <p className="min-w-0 flex-1 truncate text-[10.5px]" style={{ color: MUTED }}>
          {footer}
        </p>
        <p className="text-[11px] font-bold tabular-nums">{number}</p>
      </div>
    </div>
  );
}

export function BookletContents({
  date,
  name,
  entries,
  summary,
}: {
  date: string;
  name: string;
  entries: { title: string; text: string; page: number }[];
  /** "At a glance" rows: label and value; rows without a value are left out */
  summary: { label: string; value: string }[];
}) {
  const facts = summary.filter((row) => row.value);
  return (
    <div className="flex flex-col">
      <p className="text-[12px]" style={{ color: MUTED }}>
        Prepared {name ? `for ${name} ` : ''}on <span className="font-semibold" style={{ color: INK }}>{date}</span>
      </p>
      <h2 className="mt-4 text-[28px] font-extrabold leading-tight tracking-[-0.02em]">In this book</h2>
      <div className="mt-2 flex flex-col">
        {entries.map((entry, idx) => (
          <div key={entry.title} className="flex items-start gap-4 border-b py-3" style={{ borderColor: RULE }}>
            <span className="w-7 text-[30px] font-extrabold leading-none tabular-nums" style={{ color: ACCENT }}>
              {idx + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold leading-snug">{entry.title}</p>
              <p className="mt-0.5 text-[12px] leading-snug" style={{ color: MUTED }}>
                {entry.text}
              </p>
            </div>
            <span className="pt-0.5 text-[12px] font-semibold tabular-nums" style={{ color: MUTED }}>
              Page {entry.page}
            </span>
          </div>
        ))}
      </div>
      {facts.length > 0 && (
        <div className="mt-5 rounded-xl px-4 py-3.5" style={{ backgroundColor: '#FDF1E7' }}>
          <p className="text-[11px] font-extrabold tracking-[0.12em]" style={{ color: ACCENT }}>
            AT A GLANCE
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            {facts.map((row) => (
              <div key={row.label} className="flex gap-3 text-[12.5px] leading-snug">
                <span className="w-[92px] shrink-0" style={{ color: MUTED }}>
                  {row.label}
                </span>
                <span className="min-w-0 flex-1 font-bold">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function BookletDreamHeading({
  name,
  score,
  guess,
  hasInputs,
}: {
  name: string;
  score: string;
  guess: string;
  hasInputs: boolean;
}) {
  return (
    <div className="border-b pb-3" style={{ borderColor: RULE }}>
      <h2 className="text-[19px] font-extrabold leading-snug">{name ? `${name}’s` : 'Your'} dream index</h2>
      <div className="mt-1 flex items-center gap-4">
        <span className="text-[56px] font-extrabold leading-none tracking-[-0.04em]" style={{ color: ACCENT }}>
          {score || '–'}
        </span>
        {(hasInputs || guess) && (
          <div className="text-[12.5px] leading-snug" style={{ color: MUTED }}>
            {hasInputs && <p>On the basis of these inputs, each rated out of 10</p>}
            {guess && <p className={hasInputs ? 'mt-1' : ''}>Your own estimate was {guess}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export function BookletInputRow({ input, showCategory }: { input: BookInput; showCategory: boolean }) {
  const rating = Math.max(0, Math.min(10, Number(input.rating) || 0));
  return (
    <div>
      {showCategory && (
        <p className="mb-1 mt-1.5 text-[10.5px] font-extrabold tracking-[0.12em]" style={{ color: ACCENT }}>
          {input.category.toUpperCase()}
        </p>
      )}
      <div className="grid items-center gap-3" style={{ gridTemplateColumns: 'minmax(0, 1fr) 96px 20px' }}>
        <span className="break-words text-[12px] leading-snug">{input.question}</span>
        <span className="block h-2 overflow-hidden rounded" style={{ backgroundColor: TRACK }}>
          <span className="block h-2 rounded" style={{ width: `${rating * 10}%`, backgroundColor: ACCENT }} />
        </span>
        <span className="text-right text-[12px] font-bold tabular-nums">{input.rating}</span>
      </div>
    </div>
  );
}

export function BookletRoadmapHeading({ title, lead }: { title: string; lead?: React.ReactNode }) {
  return (
    <div className="border-b pb-3" style={{ borderColor: RULE }}>
      <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.02em]">{title}</h2>
      {lead && (
        <p className="mt-1 text-[12.5px] leading-snug" style={{ color: MUTED }}>
          {lead}
        </p>
      )}
    </div>
  );
}

export function BookletContinued({ title }: { title: string }) {
  return (
    <p className="border-b pb-2 text-[12px] font-semibold" style={{ borderColor: RULE, color: MUTED }}>
      {title}, continued
    </p>
  );
}

export function BookletNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-3 text-[13px] leading-relaxed" style={{ color: MUTED }}>
      {children}
    </p>
  );
}

/** One stage: the age in a gradient box, then what to do */
function BookletStage({
  age,
  title,
  subtitle,
  done,
  children,
}: {
  age: string;
  title: string;
  subtitle: string;
  done: boolean;
  children: React.ReactNode;
}) {
  // The road map writes ranges as "31 - 40", "31 -40" or "31–40": always show "31–40"
  const ageText = age.replace(/\s*[-–—]\s*/g, '–');
  return (
    <div className="flex gap-3 border-b pb-2" style={{ borderColor: RULE }}>
      <div
        className="flex min-h-[48px] w-[54px] shrink-0 flex-col items-center justify-center self-start rounded-md px-1 py-1.5 text-white"
        style={{ background: GRADIENT }}
      >
        <span className="text-[9px] font-bold tracking-[0.14em]">AGE</span>
        {/* Ranges like "50–60" get a smaller size so they stay on one line in the box */}
        <span
          className={`text-center font-extrabold leading-tight ${
            ageText.length <= 4 ? 'text-[14px]' : ageText.length <= 5 ? 'whitespace-nowrap text-[12.5px]' : 'text-[11px]'
          }`}
        >
          {ageText}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13.5px] font-bold leading-snug">{title}</p>
          {done && (
            <span className="shrink-0 text-[11px] font-bold" style={{ color: DONE }}>
              ✓ Completed
            </span>
          )}
        </div>
        {subtitle && (
          <p className="mt-0.5 text-[12px] leading-snug" style={{ color: MUTED }}>
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

function Lines({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-1 space-y-0.5">
      {items.map((item, idx) => (
        <li key={idx} className="flex gap-1.5 text-[12px] leading-snug">
          <span className="mt-[6px] block h-[5px] w-[5px] shrink-0 rounded-full" style={{ backgroundColor: ACCENT }} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function BookletEducationStage({ year, done }: { year: EducationYear; done: boolean }) {
  return (
    <BookletStage age={String(year.age)} title={year.level || year.focus} subtitle={year.level ? year.focus : ''} done={done}>
      {year.subjects.length > 0 && (
        <p className="mt-1 text-[12px] leading-snug">
          <span className="font-semibold">Subjects:</span> {year.subjects.join(', ')}
        </p>
      )}
      <Lines items={year.actions} />
      {year.exams.length > 0 && (
        <p className="mt-1 text-[12px] leading-snug">
          <span className="font-semibold">Exams:</span> {year.exams.join(', ')}
        </p>
      )}
    </BookletStage>
  );
}

export function BookletProfessionalStage({ stage, done }: { stage: CareerStage; done: boolean }) {
  return (
    <BookletStage age={stage.age_group} title={stage.stage_title} subtitle={stage.role} done={done}>
      <Lines items={stage.milestones} />
    </BookletStage>
  );
}

/** Ruled lines for the student's own notes, filling what's left of the last page */
export const NOTES_LINE = 26;
export const NOTES_HEADING = 28;
export function BookletNotes({ lines }: { lines: number }) {
  return (
    <div>
      <p className="text-[11px] font-extrabold tracking-[0.12em]" style={{ color: ACCENT, height: NOTES_HEADING }}>
        MY NOTES
      </p>
      {Array.from({ length: lines }, (_, idx) => (
        <div key={idx} className="border-b" style={{ height: NOTES_LINE, borderColor: '#D9D3CC' }} />
      ))}
    </div>
  );
}
