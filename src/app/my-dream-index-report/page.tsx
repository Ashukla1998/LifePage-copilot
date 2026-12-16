'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import Navbar from '@/components/Navbar';
import { useTransitionRouter } from '@/components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { jakarta } from '@/lib/fonts';

/** One entry of getmember_reports (the shape the PHP user.php reads) */
interface MemberReport {
  session?: {
    topic?: string;
    place?: string;
    session_description?: string;
    link?: string;
    member?: { name?: string; designation?: string; organisation?: string };
  };
  di?: { di?: string | number; sa?: string | number };
}

type ReportsState =
  | { status: 'loading' }
  | { status: 'ready'; reports: MemberReport[] }
  | { status: 'error'; message: string };

const isHttpUrl = (value?: string) => !!value && /^https?:\/\//i.test(value);

function ReportCard({ report }: { report: MemberReport }) {
  const session = report.session ?? {};
  const member = session.member ?? {};
  const di = report.di ?? {};
  const speaker = [member.name, member.designation && `(${member.designation})`].filter(Boolean).join(' ');

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
      {isHttpUrl(session.link) && (
        <div className="aspect-video w-full bg-black">
          <iframe
            src={session.link}
            title={session.topic || 'Career talk'}
            className="h-full w-full"
            allowFullScreen
            loading="lazy"
          />
        </div>
      )}

      <div className="p-5">
        <h3 className="text-lg font-bold leading-snug text-gray-900">{session.topic || 'Career Report'}</h3>
        {speaker && <p className="mt-1 text-sm text-gray-600">{speaker}</p>}
        {(member.organisation || session.place) && (
          <p className="mt-0.5 text-sm text-gray-500">
            {[member.organisation, session.place].filter(Boolean).join(' · ')}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#fdf0dc] px-4 py-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9a5f17]">Dream Index</p>
            <p className="text-xl font-bold text-gray-900">{di.di ?? '—'}</p>
          </div>
          <div className="rounded-xl bg-[#fdf0dc] px-4 py-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9a5f17]">Self Assessment</p>
            <p className="text-xl font-bold text-gray-900">{di.sa ?? '—'}</p>
          </div>
        </div>

        {session.session_description && (
          <p className="mt-4 text-sm leading-relaxed text-gray-600">{session.session_description}</p>
        )}
      </div>
    </article>
  );
}

export default function DreamIndexReportPage() {
  const { isAuthReady, isLoggedIn, logout } = useAuth();
  const router = useTransitionRouter();
  const [reports, setReports] = useState<ReportsState>({ status: 'loading' });

  // Logged-out visitors go to login and come back here afterwards
  useEffect(() => {
    if (isAuthReady && !isLoggedIn) router.replace('/login?redirect=/my-dream-index-report');
  }, [isAuthReady, isLoggedIn, router]);

  // Reports need the server-held `secret` token, so they come through our own API route
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn) return;
    let cancelled = false;

    fetch('/api/member-reports', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;

        if (res.status === 401) {
          // Token missing or timed out (15 min idle): end the stale login too
          toast.error('Your session has expired. Please log in again.');
          logout();
          return;
        }
        if (!res.ok || !data) {
          setReports({ status: 'error', message: data?.message || 'Could not load your reports.' });
          return;
        }
        setReports({ status: 'ready', reports: Array.isArray(data.data) ? data.data : [] });
      })
      .catch(() => {
        if (!cancelled) setReports({ status: 'error', message: 'Could not connect. Please try again.' });
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isLoggedIn, logout]);

  return (
    <div className="flex w-full flex-1 flex-col bg-[#fbf6ec]">
      <Navbar />

      <main className={`mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:py-10 ${jakarta.className}`}>
        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">My Dream Index Report</h1>
        <p className="mt-1 mb-6 text-sm text-gray-600">Your scores for the careers you&apos;ve explored.</p>

        {(reports.status === 'loading' || !isLoggedIn) && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2" aria-hidden>
            {[0, 1].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-white/70" />
            ))}
          </div>
        )}

        {isLoggedIn && reports.status === 'error' && (
          <p role="alert" className="rounded-2xl bg-white p-6 text-center text-sm font-medium text-red-600">
            {reports.message}
          </p>
        )}

        {isLoggedIn &&
          reports.status === 'ready' &&
          (reports.reports.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-500">
              No reports found for your account yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {reports.reports.map((report, idx) => (
                <ReportCard key={idx} report={report} />
              ))}
            </div>
          ))}
      </main>
    </div>
  );
}
