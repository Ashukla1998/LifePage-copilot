'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { firstVisiblePage, turnedSheets } from '@/lib/careerBook';
import styles from './FlipBook.module.css';

const TURN_MS = 900;
const SWIPE_PX = 45;

export interface BookPage {
  key: string;
  node: React.ReactNode;
  /** Covers are boards, not paper: no shadow from the binding */
  isCover?: boolean;
}

interface FlipBookProps {
  /** First is the front cover, last the back cover */
  pages: BookPage[];
  /** Shortcuts above the book */
  sections: { label: string; page: number }[];
  pageWidth: number;
  pageHeight: number;
  /** Two facing pages; otherwise one page at a time */
  spread: boolean;
}

interface Sheet {
  front: BookPage;
  back: BookPage | null;
}

function toSheets(pages: BookPage[], spread: boolean): Sheet[] {
  if (!spread) return pages.map((front) => ({ front, back: null }));
  // The back cover must be the back of the last sheet: add a blank page before it if needed
  const all =
    pages.length % 2 === 0
      ? pages
      : [...pages.slice(0, -1), { key: 'blank', node: null }, pages[pages.length - 1]];
  const sheets: Sheet[] = [];
  for (let i = 0; i < all.length; i += 2) sheets.push({ front: all[i], back: all[i + 1] });
  return sheets;
}

export default function FlipBook({ pages, sections, pageWidth, pageHeight, spread }: FlipBookProps) {
  const sheets = toSheets(pages, spread);
  // Single pages stop on the back cover; a spread can also be closed onto it
  const maxTurned = spread ? sheets.length : sheets.length - 1;

  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const turned = Math.min(turnedSheets(page, spread), maxTurned);

  const turnTo = (target: number) => {
    const to = Math.max(0, Math.min(target, maxTurned));
    if (turn || to === turned) return;
    setPage(firstVisiblePage(to, spread));
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTurn({ from: turned, to });
  };

  useEffect(() => {
    if (!turn) return;
    const timer = setTimeout(() => setTurn(null), TURN_MS);
    return () => clearTimeout(timer);
  }, [turn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') turnTo(turned + 1);
      else if (e.key === 'ArrowLeft') turnTo(turned - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) turnTo(turned + (dx < 0 ? 1 : -1));
  };

  // Paper lying still on each side while sheets turn between them
  const restingLeft = turn ? Math.min(turn.from, turn.to) : turned;
  const restingRight = sheets.length - (turn ? Math.max(turn.from, turn.to) : turned);
  const spine = spread ? pageWidth : 0;
  // A closed book shows only one cover, so centre that half
  const shift = !spread ? 0 : turned === 0 ? -pageWidth / 2 : turned === sheets.length ? pageWidth / 2 : 0;

  const currentSection = sections.reduce(
    (found, section, idx) => (turnedSheets(section.page, spread) <= turned ? idx : found),
    0
  );
  const lastPaperPage = pages.length - 2;
  const status =
    turned === 0
      ? 'Cover'
      : turned === maxTurned
        ? 'Back cover'
        : spread && page < lastPaperPage
          ? `Pages ${page}–${page + 1} of ${lastPaperPage}`
          : `Page ${page} of ${lastPaperPage}`;

  const stack = (count: number, side: 'left' | 'right') =>
    [3, 2, 1].map(
      (n) =>
        count >= n && (
          <div
            key={`${side}-${n}`}
            aria-hidden
            className="absolute top-0 h-full"
            style={{
              width: pageWidth,
              left: side === 'right' ? spine + n * 2 : -n * 2,
              transform: `translateY(${n}px)`,
              backgroundColor: '#fdfcfa',
              border: '1px solid #ddd8d0',
              borderRadius: side === 'right' ? '3px 10px 10px 3px' : '10px 3px 3px 10px',
              boxShadow: n === 1 ? '0 18px 34px -14px rgba(30,41,59,0.45)' : undefined,
            }}
          />
        )
    );

  const navButton =
    'inline-flex h-11 items-center gap-1 rounded-full border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 transition hover:border-gray-900 disabled:pointer-events-none disabled:opacity-35';

  return (
    <div>
      <nav aria-label="Book sections" className="mb-4 flex flex-wrap justify-center gap-x-1">
        {sections.map((section, idx) => (
          <button
            key={section.label}
            type="button"
            aria-current={idx === currentSection ? 'true' : undefined}
            onClick={() => turnTo(turnedSheets(section.page, spread))}
            className={`whitespace-nowrap border-b-2 px-2.5 py-2 text-[13px] sm:px-3 font-semibold transition ${
              idx === currentSection
                ? 'border-[#C2560A] text-[#A34505]'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            {section.label}
          </button>
        ))}
      </nav>

      <div
        className="py-3"
        style={{ overflowX: 'clip' }}
        onTouchStart={(e) => {
          touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="relative isolate mx-auto motion-reduce:!transition-none"
          style={
            {
              width: spread ? pageWidth * 2 : pageWidth,
              height: pageHeight,
              transform: `translateX(${shift}px)`,
              transition: `transform ${TURN_MS}ms cubic-bezier(0.45, 0.05, 0.55, 0.95)`,
              '--turn-ms': `${TURN_MS}ms`,
            } as React.CSSProperties
          }
        >
          {spread && stack(restingLeft, 'left')}
          {stack(restingRight, 'right')}

          {sheets.map((sheet, i) => {
            const isTurned = i < turned;
            const isTurning = !!turn && i >= Math.min(turn.from, turn.to) && i < Math.max(turn.from, turn.to);
            const lift = isTurning ? sheets.length + 1 : 0;
            const frontShowing = i === turned;
            const backShowing = spread && i === turned - 1;
            return (
              <div
                key={sheet.front.key}
                className={[
                  styles.sheet,
                  isTurned ? styles.turned : '',
                  isTurning ? (isTurned ? styles.forward : styles.backward) : '',
                ].join(' ')}
                style={
                  {
                    left: spine,
                    width: pageWidth,
                    height: pageHeight,
                    '--z-right': lift + sheets.length - i,
                    '--z-left': lift + i + 1,
                    // Single pages leave the frame on the left once turned
                    visibility: !spread && isTurned && !isTurning ? 'hidden' : undefined,
                  } as React.CSSProperties
                }
              >
                <div
                  className={`${styles.face} ${styles.front}`}
                  style={{ backgroundColor: '#ffffff', cursor: i === 0 ? 'pointer' : undefined }}
                  inert={!frontShowing}
                  onClick={i === 0 ? () => turnTo(1) : undefined}
                >
                  {sheet.front.node}
                  {!sheet.front.isCover && <div className={styles.gutterLeft} />}
                  {i < maxTurned && (
                    <button
                      type="button"
                      aria-label={i === 0 ? 'Open the book' : 'Turn the page'}
                      className={styles.corner}
                      onClick={(e) => {
                        e.stopPropagation();
                        turnTo(i + 1);
                      }}
                    />
                  )}
                  {isTurning && <div className={styles.shade} />}
                </div>
                <div
                  className={`${styles.face} ${styles.back}`}
                  style={{ backgroundColor: '#ffffff' }}
                  inert={!backShowing}
                >
                  {sheet.back?.node}
                  {!sheet.back?.isCover && <div className={styles.gutterRight} />}
                  {isTurning && <div className={styles.shade} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" className={navButton} disabled={turned === 0} onClick={() => turnTo(turned - 1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back
        </button>
        <span aria-live="polite" className="min-w-[124px] text-center text-[13px] tabular-nums text-gray-600">
          {status}
        </span>
        <button type="button" className={navButton} disabled={turned === maxTurned} onClick={() => turnTo(turned + 1)}>
          {turned === 0 ? 'Open' : 'Next'}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
