// What is printed on the Career Book's pages. Colors that matter are set inline so
// html2canvas captures them reliably in the download.
import type { BookInput } from '@/lib/careerBook';

const COVER = '#B94F07';
const COVER_SPINE = '#8F3B03';
export const BRAND = '#C2560A';
const BRAND_BG = '#FDF1E7';
export const DONE = '#15803d';
const RULE = '#E3DED7';

/** Space around the text; what's left of the page height is filled by pagination */
export const PAGE_PAD_X = 24;
export const PAGE_TOP = 50;
export const PAGE_BOTTOM = 40;
export const BLOCK_GAP = 10;

/** Where a paper page's text goes: distances from the page's edges */
export interface PageFrame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export const SCREEN_FRAME: PageFrame = { left: PAGE_PAD_X, right: PAGE_PAD_X, top: PAGE_TOP, bottom: PAGE_BOTTOM };

export interface EducationYear {
  age: number | string;
  level: string;
  focus: string;
  subjects: string[];
  actions: string[];
  exams: string[];
}

export interface CareerStage {
  age_group: string;
  stage_title: string;
  role: string;
  milestones: string[];
}

/** "Mark done" on a roadmap stage; null when this visitor can't track progress */
export type StageTracking = { done: boolean; saving: boolean; onChange: (done: boolean) => void } | null;

/** The website's logo above its address; on white, as the logo's orange would vanish into the cover */
function SiteMark({ large }: { large?: boolean }) {
  return (
    <div className="flex shrink-0 flex-col items-center">
      <div
        className={`flex items-center justify-center rounded-lg ${large ? 'h-[76px] w-[76px]' : 'h-[46px] w-[46px]'}`}
        style={{ backgroundColor: '#ffffff' }}
      >
        {/* Plain <img>: html2canvas captures this element for the download */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.png" alt="LifePage" width={large ? 58 : 36} height={large ? 57 : 35} />
      </div>
      <p className={`font-semibold ${large ? 'mt-3 text-[17px]' : 'mt-1.5 text-[13px]'}`}>lifepage.ai</p>
    </div>
  );
}

export function FrontCover({ name, career, image }: { name: string; career: string; image: string }) {
  const isLong = Math.max(name.length, career.length) > 22;
  const line = `mx-auto mt-1 max-w-full break-words border-b pb-1.5 font-bold leading-tight ${isLong ? 'text-[19px]' : 'text-[23px]'}`;
  return (
    <div
      className="relative flex h-full flex-col items-center py-8 pl-11 pr-7 text-center text-white"
      style={{ backgroundColor: COVER }}
    >
      <div aria-hidden className="absolute inset-y-0 left-0 w-[18px]" style={{ backgroundColor: COVER_SPINE }} />
      <div
        className="mt-4 aspect-square w-[62%] max-w-[210px] shrink-0 overflow-hidden rounded-full"
        style={{ backgroundColor: '#ffffff', border: '5px solid #ffffff' }}
      >
        {/* Plain <img>: html2canvas captures this element for the download */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="h-full w-full rounded-full object-cover" />
      </div>
      <div className="my-auto w-full py-4">
        <h1 className="text-[25px] font-extrabold leading-[1.15] tracking-[-0.02em]">LifePage Career Book</h1>
        {name && (
          <>
            <p className="mt-4 text-[14px]">of</p>
            <p className={line} style={{ borderColor: 'rgba(255,255,255,0.55)' }}>
              {name}
            </p>
          </>
        )}
        {career && (
          <>
            <p className="mt-4 text-[14px]">for</p>
            <p className={line} style={{ borderColor: 'rgba(255,255,255,0.55)' }}>
              {career}
            </p>
          </>
        )}
      </div>
      <SiteMark />
    </div>
  );
}

export function BackCover() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-white" style={{ backgroundColor: COVER }}>
      <SiteMark large />
    </div>
  );
}

export function PaperPage({ date, number, children }: { date: string; number: number; children: React.ReactNode }) {
  const frame = SCREEN_FRAME;
  return (
    <div className="relative h-full text-left text-gray-900">
      <p className="absolute top-[18px] text-[12px] text-gray-600" style={{ left: frame.left }}>
        Date: <span className="font-semibold text-gray-900">{date}</span>
      </p>
      <div
        className="absolute flex flex-col overflow-y-auto overflow-x-hidden"
        style={{ left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom, gap: BLOCK_GAP }}
      >
        {children}
      </div>
      <p className="absolute bottom-[13px] w-full text-center text-[12px] tabular-nums text-gray-600">{number}</p>
    </div>
  );
}

export function ContinuedHeading({ title }: { title: string }) {
  return (
    <p className="border-b pb-2 text-[13px] font-semibold text-gray-600" style={{ borderColor: RULE }}>
      {title}, continued
    </p>
  );
}

export function RoadmapHeading({
  title,
  lead,
  progress,
}: {
  title: string;
  lead?: React.ReactNode;
  /** Progress count or login hint; left out of the download */
  progress?: React.ReactNode;
}) {
  return (
    <div className="border-b pb-3" style={{ borderColor: RULE }}>
      <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.015em]">{title}</h2>
      {lead && <p className="mt-1.5 text-[13px] leading-snug text-gray-700">{lead}</p>}
      {progress && (
        <div data-html2canvas-ignore className="mt-1.5 text-[12.5px] text-gray-600">
          {progress}
        </div>
      )}
    </div>
  );
}

export function DreamIndexHeading({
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
      <h2 className="text-[17px] font-bold leading-snug">
        {name ? `${name}’s` : 'Your'} dream index is{' '}
        <span className="block text-[54px] font-extrabold leading-[1.05] tracking-[-0.03em]" style={{ color: BRAND }}>
          {score || '–'}
        </span>
      </h2>
      {hasInputs && <p className="mt-1 text-[13px] text-gray-700">On the basis of these inputs, rated out of 10</p>}
      {guess && <p className="mt-1 text-[13px] text-gray-700">Your own estimate was {guess}</p>}
    </div>
  );
}

export function InputRow({ input, showCategory }: { input: BookInput; showCategory: boolean }) {
  return (
    <div>
      {showCategory && (
        <h3 className="mb-1.5 mt-1 text-[13px] font-bold" style={{ color: BRAND }}>
          {input.category}
        </h3>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 break-words text-[13.5px] leading-snug text-gray-800">{input.question}</span>
        <span
          className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums"
          style={{ border: `1.5px solid ${BRAND}`, color: BRAND }}
        >
          {input.rating}
        </span>
      </div>
    </div>
  );
}

export function PageNote({ children }: { children: React.ReactNode }) {
  return <p className="py-4 text-[13.5px] leading-relaxed text-gray-600">{children}</p>;
}

function StageCheckbox({ tracking }: { tracking: NonNullable<StageTracking> }) {
  return (
    <label
      data-html2canvas-ignore
      className="ml-auto flex shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-gray-700"
    >
      <input
        type="checkbox"
        checked={tracking.done}
        disabled={tracking.saving}
        onChange={(e) => tracking.onChange(e.target.checked)}
        className="h-4 w-4 cursor-pointer"
        style={{ accentColor: DONE }}
      />
      {/* Fixed width: ticking must not re-wrap the row and move stages to other pages */}
      <span className="w-[62px]">{tracking.done ? 'Completed' : 'Mark done'}</span>
    </label>
  );
}

/** One stage of either road map: the age, then what to do */
function Stage({
  age,
  title,
  subtitle,
  isCurrent,
  tracking,
  children,
}: {
  age: string;
  title: string;
  subtitle: string;
  isCurrent?: boolean;
  tracking: StageTracking;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg p-3" style={{ backgroundColor: isCurrent ? BRAND_BG : '#F6F5F3' }}>
      <div className="flex min-h-[20px] items-center gap-2">
        <span
          className="whitespace-nowrap text-[13px] font-extrabold tabular-nums"
          style={{ color: tracking?.done ? DONE : BRAND }}
        >
          Age {age}
        </span>
        {isCurrent && (
          <span data-html2canvas-ignore className="whitespace-nowrap text-[11.5px] font-semibold text-gray-700">
            You are here
          </span>
        )}
        {tracking && <StageCheckbox tracking={tracking} />}
      </div>
      <h3 className="mt-1 text-[14px] font-bold leading-snug">{title}</h3>
      {subtitle && <p className="mt-0.5 text-[12.5px] leading-snug text-gray-600">{subtitle}</p>}
      {children}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
      {items.map((item, idx) => (
        <li key={idx} className="text-[12.5px] leading-snug text-gray-800">
          {item}
        </li>
      ))}
    </ul>
  );
}

export function EducationStage({
  year,
  isCurrent,
  tracking,
}: {
  year: EducationYear;
  isCurrent: boolean;
  tracking: StageTracking;
}) {
  return (
    <Stage
      age={String(year.age)}
      title={year.level || year.focus}
      subtitle={year.level ? year.focus : ''}
      isCurrent={isCurrent}
      tracking={tracking}
    >
      {year.subjects.length > 0 && (
        <p className="mt-1.5 text-[12.5px] leading-snug text-gray-800">
          <span className="font-semibold">Subjects:</span> {year.subjects.join(', ')}
        </p>
      )}
      <Bullets items={year.actions} />
      {year.exams.length > 0 && (
        <p className="mt-1.5 text-[12.5px] leading-snug text-gray-800">
          <span className="font-semibold">Exams:</span> {year.exams.join(', ')}
        </p>
      )}
    </Stage>
  );
}

export function ProfessionalStage({ stage, tracking }: { stage: CareerStage; tracking: StageTracking }) {
  return (
    <Stage age={stage.age_group} title={stage.stage_title} subtitle={stage.role} tracking={tracking}>
      <Bullets items={stage.milestones} />
    </Stage>
  );
}
