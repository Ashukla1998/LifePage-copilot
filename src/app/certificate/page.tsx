'use client';

import { Fragment, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE } from '@/lib/api';
import { loadBookInputs, paginate, paginateFlow } from '@/lib/careerBook';
import { PDF_PAGE_HEIGHT, PDF_PAGE_WIDTH, downloadCareerBookPdf } from '@/lib/careerBookPdf';
import { jakarta } from '@/lib/fonts';
import { useAuth } from '../context/AuthContext';
import FlipBook, { type BookPage } from './components/FlipBook';
import {
  BLOCK_GAP,
  BRAND,
  BackCover,
  ContinuedHeading,
  DONE,
  DreamIndexHeading,
  EducationStage,
  FrontCover,
  InputRow,
  PageNote,
  PaperPage,
  SCREEN_FRAME,
  ProfessionalStage,
  RoadmapHeading,
  type CareerStage,
  type EducationYear,
  type StageTracking,
} from './components/BookPages';
import {
  BOOKLET_FRAME,
  BOOKLET_GAP,
  BOOKLET_SECTION_GAP,
  BookletBackCover,
  BookletContents,
  BookletContinued,
  BookletCover,
  BookletDreamHeading,
  BookletEducationStage,
  BookletInputRow,
  BookletNote,
  BookletNotes,
  NOTES_HEADING,
  NOTES_LINE,
  BookletPage,
  BookletProfessionalStage,
  BookletRoadmapHeading,
} from './components/BookletPages';

type RoadmapType = 'education' | 'career';
const progressKey = (type: RoadmapType, stageKey: string) => `${type}:${stageKey}`;

interface CertificatePayload {
  sessionid?: string;
  career_name?: string;
}

// jsonb columns arrive as arrays, but older rows/drivers may send a JSON string
type RawJsonList = string | unknown[] | null | undefined;

interface CertificateData {
  id?: number | string;
  deegree_name?: string[] | string;
  education_roadmap?: RawJsonList;
  career_roadmap?: RawJsonList;
}

function toObjectList(rawData: RawJsonList): Record<string, unknown>[] {
  if (!rawData) return [];

  let list: unknown = rawData;
  if (typeof rawData === 'string') {
    try {
      list = JSON.parse(rawData);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is Record<string, unknown> => typeof item === 'object' && item !== null
  );
}

function toStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()) : [];
}

function parseEducationRoadmap(rawData: RawJsonList): EducationYear[] {
  return toObjectList(rawData)
    .map((item) => ({
      age: (item.age as number | string) ?? '',
      level: String(item.level ?? ''),
      focus: String(item.focus ?? ''),
      subjects: toStringList(item.subjects),
      actions: toStringList(item.actions),
      exams: toStringList(item.exams),
    }))
    .sort((a, b) => Number(a.age) - Number(b.age));
}

function parseCareerRoadmap(rawData: RawJsonList): CareerStage[] {
  return toObjectList(rawData).map((item) => ({
    age_group: String(item.age_group ?? ''),
    stage_title: String(item.stage_title ?? ''),
    role: String(item.role ?? ''),
    milestones: toStringList(item.milestones),
  }));
}

interface CertificateResponse {
  success: number;
  data?: CertificateData | CertificateData[];
  message?: string;
}

// Share one in-flight request per payload, so React's double effect run (dev Strict Mode)
// or a quick re-render can't make the backend generate and save the same certificate twice
const inFlightCertificates = new Map<string, Promise<CertificateResponse>>();

function requestCertificate(payload: CertificatePayload): Promise<CertificateResponse> {
  const key = JSON.stringify(payload);
  const existing = inFlightCertificates.get(key);
  if (existing) return existing;

  const request = fetch(`${API_BASE}/GenerateCertificate`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: key,
  })
    .then((res) => res.json() as Promise<CertificateResponse>)
    .finally(() => inFlightCertificates.delete(key));

  inFlightCertificates.set(key, request);
  return request;
}

/** A chapter of the book: its blocks are never split across pages */
interface BookSection {
  id: string;
  title: string;
  /** Short name for the tab above the book */
  tab: string;
  heading: React.ReactNode;
  /** Heading of the section's later pages */
  continued: React.ReactNode;
  blocks: { key: string; node: React.ReactNode }[];
}

const SPREAD_MIN_WIDTH = 660;
/** Room beside the book for its shadow and the stacked page edges */
const BOOK_MARGIN = 28;

/** Real heights of the headings and blocks laid out inside `el` */
function readHeights(el: HTMLElement): Record<string, number> {
  const heights: Record<string, number> = {};
  el.querySelectorAll<HTMLElement>('[data-measure]').forEach((node) => {
    heights[node.dataset.measure!] = Math.ceil(node.getBoundingClientRect().height);
  });
  return heights;
}

function bookSize(available: number) {
  const spread = available >= SPREAD_MIN_WIDTH;
  const pageWidth = Math.floor(Math.min(440, spread ? (available - BOOK_MARGIN) / 2 : available - BOOK_MARGIN));
  const pageHeight = Math.round(Math.max(600, Math.min(660, pageWidth * 1.5)));
  return { spread, pageWidth, pageHeight };
}

function formatDate(iso: string) {
  const stored = iso ? new Date(iso) : null;
  const date = stored && !Number.isNaN(stored.getTime()) ? stored : new Date();
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function CertificateContent() {
  const searchParams = useSearchParams();

  // The article page sends "Career Seeker" when it doesn't know the user's name
  const nameParam = searchParams.get('name')?.trim() || '';
  const name = nameParam === 'Career Seeker' ? '' : nameParam;
  const career = searchParams.get('career') || '';
  const score = searchParams.get('score') || '';
  // The student's own guess, asked before the story (out of 100)
  const guess = searchParams.get('guess') || '';
  const image = searchParams.get('image') || 'https://www.lifepage.in/support/choices.jpg';
  const profileid = searchParams.get('profileid') || '';
  const fieldOfStudy = searchParams.get('fieldOfStudy') || '';

  // The ratings behind the score, kept by the article page in this tab
  const [saved] = useState(() => loadBookInputs(profileid, fieldOfStudy));
  const [date] = useState(() => formatDate(saved?.date ?? ''));
  const inputs = saved?.inputs ?? [];

  const [degree, setDegree] = useState<string>('');
  const [educationRoadmap, setEducationRoadmap] = useState<EducationYear[]>([]);
  const [careerRoadmap, setCareerRoadmap] = useState<CareerStage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Roadmap progress: only for logged-in users, saved per member against this certificate row
  const { isAuthReady, isLoggedIn } = useAuth();
  const [certificateId, setCertificateId] = useState<string>('');
  // The progress API said "log in again". Never log the user out from here: this page is
  // often inside the article page's iframe, and a logout would end the whole tab's session.
  const [progressExpired, setProgressExpired] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [progressReady, setProgressReady] = useState(false);
  const [savingKey, setSavingKey] = useState<string>('');
  const canTrack = isLoggedIn && !!certificateId && progressReady;

  useEffect(() => {
    let ignore = false;

    async function fetchCertificate() {
      setLoading(true);
      const payload: CertificatePayload = {};
      if (profileid) {
        payload.sessionid = profileid;
      } else {
        payload.career_name = fieldOfStudy;
      }

      try {
        const result = await requestCertificate(payload);
        if (ignore) return;

        if (result.success === 1) {
          const certificateData: CertificateData | undefined = Array.isArray(result.data)
            ? result.data[0]
            : result.data;

          const rawDegree = certificateData?.deegree_name;
          const resolvedDegree = Array.isArray(rawDegree) ? rawDegree[0] : rawDegree;
          setDegree(resolvedDegree || '');
          setCertificateId(certificateData?.id != null ? String(certificateData.id) : '');

          setEducationRoadmap(parseEducationRoadmap(certificateData?.education_roadmap));
          setCareerRoadmap(parseCareerRoadmap(certificateData?.career_roadmap));
        }
      } catch (err) {
        if (!ignore) console.error(err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    fetchCertificate();

    return () => {
      ignore = true;
    };
  }, [profileid, fieldOfStudy]);

  // Load this member's ticked stages for the certificate
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn || !certificateId) return;
    let ignore = false;

    fetch(`/api/roadmap-progress?certificate_id=${encodeURIComponent(certificateId)}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (ignore) return;
        if (res.status === 401) {
          setProgressExpired(true);
          return;
        }
        if (!res.ok || data?.success !== 1) {
          console.error('Roadmap progress load failed:', data?.message);
          return;
        }
        const rows: { roadmap_type: RoadmapType; stage_key: string }[] = Array.isArray(data.data) ? data.data : [];
        setCompleted(new Set(rows.map((row) => progressKey(row.roadmap_type, row.stage_key))));
        setProgressReady(true);
      })
      .catch((err) => console.error('Roadmap progress error:', err));

    return () => {
      ignore = true;
    };
  }, [isAuthReady, isLoggedIn, certificateId]);

  const toggleStage = async (type: RoadmapType, stageKey: string, checked: boolean) => {
    const key = progressKey(type, stageKey);
    const update = (on: boolean) =>
      setCompleted((prev) => {
        const next = new Set(prev);
        if (on) next.add(key);
        else next.delete(key);
        return next;
      });

    update(checked); // show it straight away; undone below if saving fails
    setSavingKey(key);
    try {
      const res = await fetch('/api/roadmap-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificate_id: certificateId, roadmap_type: type, stage_key: stageKey, checked }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        update(!checked);
        setProgressReady(false);
        setProgressExpired(true);
        toast.error('Please log in again to save your progress.');
        return;
      }
      if (!res.ok || data?.success !== 1) throw new Error(data?.message || 'Save failed');
    } catch (err) {
      console.error('Roadmap progress save error:', err);
      update(!checked);
      toast.error("Couldn't save your progress. Please try again.");
    } finally {
      setSavingKey('');
    }
  };

  const isDone = (type: RoadmapType, stageKey: string) => completed.has(progressKey(type, stageKey));
  const educationDone = educationRoadmap.filter((y) => isDone('education', String(y.age))).length;
  const careerDone = careerRoadmap.filter((st) => isDone('career', st.age_group)).length;
  // "You are here": the first education year not ticked yet
  const currentEducationIdx = canTrack
    ? educationRoadmap.findIndex((y) => !isDone('education', String(y.age)))
    : -1;

  // Inside the article page's iframe, log in on the whole page and come back to it
  const loginHref = (() => {
    if (typeof window === 'undefined') return '/login';
    let here = window.location;
    try {
      if (window.top) here = window.top.location; // same origin, so readable
    } catch {
      // cross-origin parent: fall back to this page
    }
    return `/login?redirect=${encodeURIComponent(here.pathname + here.search)}`;
  })();
  const progressSubtitle = (done: number, total: number) =>
    !isAuthReady || total === 0 ? undefined : canTrack ? (
      <span>
        <span className="font-semibold" style={{ color: DONE }}>{done}</span> of {total} completed
      </span>
    ) : !isLoggedIn || progressExpired ? (
      <span>
        <Link href={loginHref} target="_top" className="font-semibold underline" style={{ color: BRAND }}>
          {progressExpired ? 'Log in again' : 'Log in'}
        </Link>{' '}
        to track your progress
      </span>
    ) : undefined;

  const trackingFor = (type: RoadmapType, stageKey: string): StageTracking =>
    canTrack && stageKey
      ? {
          done: isDone(type, stageKey),
          saving: savingKey === progressKey(type, stageKey),
          onChange: (on) => toggleStage(type, stageKey, on),
        }
      : null;

  const note = (key: string, text: string) => [{ key, node: <PageNote>{text}</PageNote> }];

  const sections: BookSection[] = [
    {
      id: 'dream',
      title: 'Dream Index',
      tab: 'Dream Index',
      heading: <DreamIndexHeading name={name} score={score} guess={guess} hasInputs={inputs.length > 0} />,
      continued: <ContinuedHeading title="Dream Index" />,
      blocks: inputs.length
        ? inputs.map((input, idx) => ({
            key: `dream-${idx}`,
            node: <InputRow input={input} showCategory={input.category !== inputs[idx - 1]?.category} />,
          }))
        : note('dream-none', 'Your ratings show here when you finish the self-assessment on a career story.'),
    },
    {
      id: 'academic',
      title: 'Academic Road Map',
      tab: 'Academic',
      heading: (
        <RoadmapHeading
          title="Academic Road Map"
          lead={
            degree && (
              <>
                To get there, pursue{' '}
                <span className="font-bold" style={{ color: BRAND }}>
                  {degree}
                </span>
              </>
            )
          }
          progress={progressSubtitle(educationDone, educationRoadmap.length)}
        />
      ),
      continued: <ContinuedHeading title="Academic Road Map" />,
      blocks: loading
        ? note('academic-loading', 'Writing your year-by-year study plan. This can take up to a minute the first time.')
        : educationRoadmap.length === 0
          ? note('academic-none', "We couldn't load the academic road map. Please reload the page to try again.")
          : educationRoadmap.map((year, idx) => ({
              key: `academic-${idx}`,
              node: (
                <EducationStage
                  year={year}
                  isCurrent={idx === currentEducationIdx}
                  tracking={trackingFor('education', String(year.age))}
                />
              ),
            })),
    },
    {
      id: 'professional',
      title: 'Professional Road Map',
      tab: 'Professional',
      heading: (
        <RoadmapHeading title="Professional Road Map" progress={progressSubtitle(careerDone, careerRoadmap.length)} />
      ),
      continued: <ContinuedHeading title="Professional Road Map" />,
      blocks: loading
        ? note('professional-loading', 'Writing your career plan.')
        : careerRoadmap.length === 0
          ? note('professional-none', "We couldn't load the professional road map. Please reload the page to try again.")
          : careerRoadmap.map((stage, idx) => ({
              key: `professional-${idx}`,
              node: <ProfessionalStage stage={stage} tracking={trackingFor('career', stage.age_group)} />,
            })),
    },
  ];

  // The PDF is a printed booklet: same text, its own look (no checkboxes or login hints)
  const pdfNote = (key: string, text: string) => [{ key, node: <BookletNote>{text}</BookletNote> }];
  const pdfSections: BookSection[] = [
    {
      id: 'dream',
      title: 'Dream Index',
      tab: 'Dream Index',
      heading: <BookletDreamHeading name={name} score={score} guess={guess} hasInputs={inputs.length > 0} />,
      continued: <BookletContinued title="Dream Index" />,
      blocks: inputs.length
        ? inputs.map((input, idx) => ({
            key: `dream-${idx}`,
            node: <BookletInputRow input={input} showCategory={input.category !== inputs[idx - 1]?.category} />,
          }))
        : pdfNote('dream-none', 'Your ratings show here when you finish the self-assessment on a career story.'),
    },
    {
      id: 'academic',
      title: 'Academic Road Map',
      tab: 'Academic',
      heading: (
        <BookletRoadmapHeading
          title="Academic Road Map"
          lead={
            degree && (
              <>
                To get there, pursue <span className="font-bold" style={{ color: BRAND }}>{degree}</span>
              </>
            )
          }
        />
      ),
      continued: <BookletContinued title="Academic Road Map" />,
      blocks: educationRoadmap.length
        ? educationRoadmap.map((year, idx) => ({
            key: `academic-${idx}`,
            node: <BookletEducationStage year={year} done={canTrack && isDone('education', String(year.age))} />,
          }))
        : pdfNote('academic-none', "We couldn't load the academic road map."),
    },
    {
      id: 'professional',
      title: 'Professional Road Map',
      tab: 'Professional',
      heading: <BookletRoadmapHeading title="Professional Road Map" />,
      continued: <BookletContinued title="Professional Road Map" />,
      blocks: careerRoadmap.length
        ? careerRoadmap.map((stage, idx) => ({
            key: `professional-${idx}`,
            node: <BookletProfessionalStage stage={stage} done={canTrack && isDone('career', stage.age_group)} />,
          }))
        : pdfNote('professional-none', "We couldn't load the professional road map."),
    },
  ];
  const pdfSectionText: Record<string, string> = {
    dream: `How well ${name || 'you'} match${name ? 'es' : ''} this career, and the ratings behind it`,
    academic: 'Year by year, from school to the right degree',
    professional: 'From the first job to the top of the career',
  };

  // Size of the book, from the space available (the article page shows this in an iframe)
  const [available, setAvailable] = useState(0);
  const containerRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new ResizeObserver(() => setAvailable(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { spread, pageWidth, pageHeight } = bookSize(available);

  // Every heading and block is laid out once, hidden, at page width: their real heights decide
  // where the pages break
  const [heights, setHeights] = useState<Record<string, number>>({});
  const measureRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new ResizeObserver(() => setHeights(readHeights(el)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const buildBook = (blockHeights: Record<string, number>, height: number) => {
    const pages: BookPage[] = [
      { key: 'cover', isCover: true, node: <FrontCover name={name} career={career || fieldOfStudy} image={image} /> },
    ];
    const chapters = [{ label: 'Cover', page: 0 }];
    for (const section of sections) {
      chapters.push({ label: section.tab, page: pages.length });
      const blocksPerPage = paginate(
        section.blocks.map((block) => blockHeights[block.key] ?? 0),
        {
          pageHeight: height - SCREEN_FRAME.top - SCREEN_FRAME.bottom,
          headingHeight: blockHeights[`${section.id}-heading`] ?? 0,
          continuedHeight: blockHeights[`${section.id}-continued`] ?? 0,
          gap: BLOCK_GAP,
        }
      );
      blocksPerPage.forEach((blockIndexes, idx) => {
        pages.push({
          key: `${section.id}-page-${idx}`,
          node: (
            <PaperPage date={date} number={pages.length}>
              {idx === 0 ? section.heading : section.continued}
              {blockIndexes.map((b) => (
                <Fragment key={section.blocks[b].key}>{section.blocks[b].node}</Fragment>
              ))}
            </PaperPage>
          ),
        });
      });
    }
    pages.push({ key: 'back-cover', isCover: true, node: <BackCover /> });
    return { pages, chapters };
  };
  const { pages, chapters } = buildBook(heights, pageHeight);

  // The PDF is A5 on every device, so the text is measured and split into
  // pages again for it, then each flat page is captured (html2canvas can't draw the 3D book)
  const [exporting, setExporting] = useState(false);
  const [pdfHeights, setPdfHeights] = useState<Record<string, number> | null>(null);
  const [pagesDone, setPagesDone] = useState(0);
  const pdfPagesRef = useRef<HTMLDivElement>(null);
  const pdfMeasureRef = useCallback((el: HTMLDivElement | null) => {
    if (el) setPdfHeights(readHeights(el));
  }, []);
  const careerTitle = career || fieldOfStudy;
  // What the QR code on the back cover opens: this career's story on the live site
  const careerUrl = profileid
    ? `https://lifepage.ai/articles?${new URLSearchParams({ profileid, ...(careerTitle ? { topic: careerTitle } : {}) })}`
    : `https://lifepage.ai/articles?${new URLSearchParams({ fieldOfStudy })}`;
  // null while it's being made; '' when it couldn't be (the back cover then goes without)
  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const startExport = async () => {
    setExporting(true);
    try {
      const QRCode = await import('qrcode');
      setQrSrc(await QRCode.toDataURL(careerUrl, { margin: 0, width: 300, color: { dark: '#1F2328', light: '#ffffff' } }));
    } catch (err) {
      console.error('QR code error:', err);
      setQrSrc('');
    }
  };

  const shortRole = (role: string | undefined) => (role ?? '').split('/')[0].trim();
  const careerPath =
    careerRoadmap.length > 1
      ? `${shortRole(careerRoadmap[0].role)} → ${shortRole(careerRoadmap[careerRoadmap.length - 1].role)}`
      : '';

  const buildPdfBook = (blockHeights: Record<string, number>) => {
    const footer = ['LifePage Career Book', name, careerTitle].filter(Boolean).join(' · ');
    const gapOf = (section: BookSection) => (section.id === 'dream' ? BOOKLET_GAP.dream : BOOKLET_GAP.roadmap);
    const flow = paginateFlow(
      pdfSections.map((section) => ({
        headingHeight: blockHeights[`${section.id}-heading`] ?? 0,
        continuedHeight: blockHeights[`${section.id}-continued`] ?? 0,
        blockHeights: section.blocks.map((block) => blockHeights[block.key] ?? 0),
        gap: gapOf(section),
      })),
      { pageHeight: PDF_PAGE_HEIGHT - BOOKLET_FRAME.top - BOOKLET_FRAME.bottom, sectionGap: BOOKLET_SECTION_GAP }
    );
    const contentHeight = PDF_PAGE_HEIGHT - BOOKLET_FRAME.top - BOOKLET_FRAME.bottom;
    const segmentHeight = (seg: (typeof flow)[number][number]) => {
      const section = pdfSections[seg.section];
      const head = blockHeights[`${section.id}-${seg.continued ? 'continued' : 'heading'}`] ?? 0;
      return seg.blocks.reduce((sum, b) => sum + gapOf(section) + (blockHeights[section.blocks[b].key] ?? 0), head);
    };
    const pageUsed = (segments: (typeof flow)[number]) =>
      segments.reduce((sum, seg, idx) => sum + segmentHeight(seg) + (idx ? BOOKLET_SECTION_GAP : 0), 0);
    // The edge label names the section that fills most of the page
    const labelOf = (segments: (typeof flow)[number]) => {
      const biggest = segments.reduce((best, seg) => (segmentHeight(seg) > segmentHeight(best) ? seg : best));
      return pdfSections[biggest.section].title;
    };
    // What's left of the last page becomes ruled lines for notes, when there's room for a few
    const notesSpace = flow.length ? contentHeight - pageUsed(flow[flow.length - 1]) - BOOKLET_SECTION_GAP - NOTES_HEADING : 0;
    const notesLines = Math.floor(notesSpace / NOTES_LINE);
    // Page 0 is the cover and 1 the contents, so the flowed pages start at 2
    const startOf = (sectionIdx: number) =>
      2 + flow.findIndex((page) => page.some((seg) => seg.section === sectionIdx && !seg.continued));
    const sectionPages: BookPage[] = flow.map((segments, pageIdx) => ({
      key: `pdf-page-${pageIdx}`,
      node: (
        <BookletPage label={labelOf(segments)} number={pageIdx + 2} footer={footer}>
          {segments.map((seg, segIdx) => {
            const section = pdfSections[seg.section];
            return (
              <div key={`${section.id}-${seg.continued ? 'continued' : 'start'}`} style={{ marginTop: segIdx ? BOOKLET_SECTION_GAP : 0 }}>
                <div className="flow-root">{seg.continued ? section.continued : section.heading}</div>
                {seg.blocks.map((b) => (
                  <div key={section.blocks[b].key} className="flow-root" style={{ marginTop: gapOf(section) }}>
                    {section.blocks[b].node}
                  </div>
                ))}
              </div>
            );
          })}
          {pageIdx === flow.length - 1 && notesLines >= 4 && (
            <div style={{ marginTop: BOOKLET_SECTION_GAP }}>
              <BookletNotes lines={notesLines} />
            </div>
          )}
        </BookletPage>
      ),
    }));
    const pages: BookPage[] = [
      {
        key: 'cover',
        isCover: true,
        node: <BookletCover name={name} career={careerTitle} image={image} year={date.slice(-4)} />,
      },
      {
        key: 'contents',
        node: (
          <BookletPage label="Contents" number={1} footer={footer}>
            <BookletContents
              date={date}
              name={name}
              entries={pdfSections.map((section, idx) => ({ title: section.title, text: pdfSectionText[section.id], page: startOf(idx) }))}
              summary={[
                { label: 'Career', value: careerTitle },
                { label: 'Dream index', value: inputs.length ? score : '' },
                { label: 'Degree', value: degree },
                { label: 'Career path', value: careerPath },
              ]}
            />
          </BookletPage>
        ),
      },
      ...sectionPages,
      { key: 'back-cover', isCover: true, node: <BookletBackCover qr={qrSrc ?? ''} /> },
    ];
    return pages;
  };
  const pdfPages = exporting && pdfHeights ? buildPdfBook(pdfHeights) : [];

  useEffect(() => {
    const container = pdfPagesRef.current;
    if (!exporting || !pdfHeights || qrSrc === null || !container) return;
    let cancelled = false;
    downloadCareerBookPdf(Array.from(container.children) as HTMLElement[], {
      name,
      career: careerTitle,
      onPage: setPagesDone,
      isCancelled: () => cancelled,
    })
      .catch((err) => {
        console.error('Career book download error:', err);
        if (!cancelled) toast.error("Couldn't create the PDF. Please try again.");
      })
      .finally(() => {
        if (cancelled) return;
        setExporting(false);
        setPdfHeights(null);
        setQrSrc(null);
        setPagesDone(0);
      });
    return () => {
      cancelled = true;
    };
  }, [exporting, pdfHeights, qrSrc, name, careerTitle]);

  const measured = (list: BookSection[]) =>
    list.map((section) => (
      <Fragment key={section.id}>
        <div data-measure={`${section.id}-heading`} className="flow-root">
          {section.heading}
        </div>
        <div data-measure={`${section.id}-continued`} className="flow-root">
          {section.continued}
        </div>
        {section.blocks.map((block) => (
          <div key={block.key} data-measure={block.key} className="flow-root">
            {block.node}
          </div>
        ))}
      </Fragment>
    ));


  return (
    <div
      className={`relative flex-1 px-2 py-4 sm:px-4 ${jakarta.className}`}
      style={{ backgroundColor: '#EDF0F4', overflowX: 'clip' }}
    >
      <div ref={containerRef} className="mx-auto w-full max-w-[940px]">
        {available > 0 && Object.keys(heights).length > 0 && (
          <FlipBook pages={pages} sections={chapters} pageWidth={pageWidth} pageHeight={pageHeight} spread={spread} />
        )}
      </div>

      <button
        type="button"
        onClick={startExport}
        disabled={loading || exporting}
        className="mx-auto mt-2 flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-[#A34505] transition hover:bg-white disabled:opacity-50"
      >
        <Download className="h-4 w-4" aria-hidden />
        {!exporting
          ? 'Download as PDF'
          : `Making your PDF${pdfPages.length ? `: page ${Math.min(pagesDone + 1, pdfPages.length)} of ${pdfPages.length}` : ''}…`}
      </button>

      {available > 0 && (
        <div aria-hidden inert className="pointer-events-none absolute left-0 top-0 h-0 w-0 overflow-hidden">
          <div ref={measureRef} className="text-left" style={{ width: pageWidth - SCREEN_FRAME.left - SCREEN_FRAME.right }}>
            {measured(sections)}
          </div>
        </div>
      )}

      {/* Checkboxes and login hints are for the screen, not for paper */}
      {exporting && (
        <div
          aria-hidden
          inert
          className="absolute top-0 [&_[data-html2canvas-ignore]]:hidden"
          style={{ left: -10000, width: PDF_PAGE_WIDTH }}
        >
          {!pdfHeights && (
            <div ref={pdfMeasureRef} className="text-left" style={{ width: PDF_PAGE_WIDTH - BOOKLET_FRAME.left - BOOKLET_FRAME.right }}>
              {measured(pdfSections)}
            </div>
          )}
          <div ref={pdfPagesRef}>
            {pdfPages.map((page) => (
              <div
                key={page.key}
                className="overflow-hidden"
                style={{ width: PDF_PAGE_WIDTH, height: PDF_PAGE_HEIGHT, backgroundColor: '#ffffff' }}
              >
                {page.node}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const noSubscription = () => () => {};

/** The book needs the browser (saved ratings, local date, measured text), so render it only there */
function BrowserOnly({ children }: { children: React.ReactNode }) {
  const isBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  return isBrowser ? children : null;
}

export default function CareerCertificate() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-screen font-sans text-gray-500 font-semibold animate-pulse">
          Opening your Career Book...
        </div>
      }
    >
      <BrowserOnly>
        <CertificateContent />
      </BrowserOnly>
    </Suspense>
  );
}
