'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTransitionRouter } from '@/components/PageTransition';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import CareerDuelView, { type CareerData } from '@/components/CareerDuelView';
import { apiJson, trackUserEvent } from '@/lib/api';
import { fetchNextCareer, fetchOpeningCareers, fetchRandomPair } from '@/lib/careerDuel';

const LOAD_ERROR = "We couldn't load careers right now. Please check your connection and try again.";
const NOT_FOUND_ID = 'not-found-placeholder';

/** Shown on the left when the searched career isn't in the database */
const notFoundCareer = (term: string): CareerData => ({
  session: { sessionid: NOT_FOUND_ID, topic: term, division: '', subdivision: '', image: '/rightSide.png' },
  questions: [],
});

function CompareCareersContent() {
  const router = useTransitionRouter();
  const searchParams = useSearchParams();
  const term = (searchParams.get('career') || '').trim();

  const [leftCareer, setLeftCareer] = useState<CareerData | null>(null);
  const [rightCareer, setRightCareer] = useState<CareerData | null>(null);
  const [selectedSide, setSelectedSide] = useState<'left' | 'right'>('left');

  const [leftClickCount, setLeftClickCount] = useState<number>(0);
  const [rightClickCount, setRightClickCount] = useState<number>(0);

  const [loadError, setLoadError] = useState<string | null>(null);
  // One request at a time: rapid clicks used to race and swap cards out of order
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const excludeList = useRef<string[]>([]);
  const lastSelected = useRef<'left' | 'right' | null>(null);
  const excludedTopics = useRef<string[]>([]);

  /** Runs one request at a time */
  const runExclusive = async (task: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // 🔹 INIT DATA FETCH BASED ON URL "?career=..." (also used by "Try again")
  const loadInitial = useCallback(async () => {
    setLoadError(null);
    setLeftCareer(null);
    setRightCareer(null);
    excludeList.current = [];
    excludedTopics.current = [];

    try {
      const opening = await fetchOpeningCareers();

      // No search term: start with an ordinary pair instead of loading forever
      if (!term) {
        setLeftCareer(opening[0]);
        setRightCareer(opening[1]);
        excludeList.current = [opening[0].session.sessionid, opening[1].session.sessionid];
        return;
      }

      // A missing career isn't an error: show the placeholder on the left
      let searched: CareerData | null = null;
      try {
        const result = await apiJson<{ success?: number; data?: CareerData }>('compare', {
          method: 'POST',
          body: { name: term },
        });
        if (result?.success && result.data?.session) searched = result.data;
      } catch (err) {
        console.error('Compare search failed:', err);
      }

      const initialLeft = searched ?? notFoundCareer(term);
      const initialRight = opening.find((c) => c.session.sessionid !== initialLeft.session.sessionid);
      if (!initialRight) throw new Error('No career to compare against');

      setLeftCareer(initialLeft);
      setRightCareer(initialRight);
      excludeList.current = searched
        ? [initialLeft.session.sessionid, initialRight.session.sessionid]
        : [initialRight.session.sessionid];
    } catch (err) {
      console.error(err);
      setLoadError(LOAD_ERROR);
    }
  }, [term]);

  useEffect(() => {
    // Async load: state is only set after the request resolves
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadInitial();
  }, [loadInitial]);

  // 🔹 EVENT TRACKING (fire-and-forget; never delays the UI)
  const trackClick = (type: 'explore' | 'none') => {
    const userid = sessionStorage.getItem('lp_userid');
    if (!userid) return;
    trackUserEvent(type === 'explore' ? { userid, number_explore_click: 1 } : { userid, number_none_click: 1 });
  };

  // 🔹 GET NEXT RELEVANT CAREER
  const getNextCareer = async (baseCareer: CareerData): Promise<CareerData | null> => {
    const exclude = [
      ...new Set(
        [...excludeList.current, leftCareer?.session.sessionid, rightCareer?.session.sessionid].filter(
          (id): id is string => !!id && id !== NOT_FOUND_ID
        )
      ),
    ];
    const names = [
      ...new Set(
        [...excludedTopics.current, leftCareer?.session.topic, rightCareer?.session.topic].filter(
          (t): t is string => !!t
        )
      ),
    ];

    const next = await fetchNextCareer(baseCareer, exclude, names);
    if (next) {
      excludeList.current.push(next.session.sessionid);
      excludedTopics.current.push(next.session.topic);
    }
    return next;
  };

  // 🔹 CLICK INTERACTION HANDLERS
  const selectLeft = () => {
    if (!leftCareer || busyRef.current) return;
    const nextCount = leftClickCount + 1;
    setLeftClickCount(nextCount);
    setSelectedSide('left');
    trackClick('explore');

    if (nextCount >= 5) return;

    if (lastSelected.current === 'right') {
      setRightClickCount(0);
    }
    if (lastSelected.current && lastSelected.current !== 'left') {
      excludeList.current = [];
    }
    lastSelected.current = 'left';

    runExclusive(async () => {
      const newCareer = await getNextCareer(leftCareer);
      if (newCareer) setRightCareer(newCareer);
      else toast.error("Couldn't find another career right now. Please try again.");
    });
  };

  const selectRight = () => {
    if (!rightCareer || busyRef.current) return;
    const nextCount = rightClickCount + 1;
    setRightClickCount(nextCount);
    setSelectedSide('right');
    trackClick('explore');

    if (lastSelected.current === 'left') {
      setLeftClickCount(0);
    }
    if (nextCount >= 5) return;

    if (lastSelected.current && lastSelected.current !== 'right') {
      excludeList.current = [];
    }
    lastSelected.current = 'right';

    runExclusive(async () => {
      const newCareer = await getNextCareer(rightCareer);
      if (newCareer) setLeftCareer(newCareer);
      else toast.error("Couldn't find another career right now. Please try again.");
    });
  };

  const openCareer = (topic: string) => {
    router.push(`/advisor-list?career=${encodeURIComponent(topic)}`);
  };

  // 🔹 SKIP NEXT / NONE OF THE ABOVE BUTTON
  const nextCareer = () => {
    if (busyRef.current) return;
    setLeftClickCount(0);
    setRightClickCount(0);
    lastSelected.current = null;
    trackClick('none');

    for (const c of [leftCareer, rightCareer]) {
      const id = c?.session.sessionid;
      if (id && id !== NOT_FOUND_ID && !excludeList.current.includes(id)) excludeList.current.push(id);
    }

    runExclusive(async () => {
      try {
        const pair = await fetchRandomPair(
          excludeList.current,
          [leftCareer?.session.topic, rightCareer?.session.topic].filter((t): t is string => !!t)
        );
        if (!pair) {
          toast.error('Not enough careers available right now. Please try again.');
          return;
        }

        setLeftCareer(pair[0]);
        setRightCareer(pair[1]);
        excludeList.current = [...new Set([...excludeList.current, pair[0].session.sessionid, pair[1].session.sessionid])];
      } catch (err) {
        console.error(err);
        toast.error("Couldn't load new careers. Please try again.");
      }
    });
  };

  return (
    <CareerDuelView
      badgeLabel="Compare Careers"
      headerExtra={
        term && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs text-gray-600 shadow-sm sm:text-sm">
            <Search className="h-3.5 w-3.5 text-gray-400" />
            You searched for <span className="font-semibold text-gray-900">{term}</span>
          </div>
        )
      }
      leftCareer={leftCareer}
      rightCareer={rightCareer}
      selectedSide={selectedSide}
      leftClickCount={leftClickCount}
      rightClickCount={rightClickCount}
      onSelectLeft={selectLeft}
      onSelectRight={selectRight}
      onOpenCareer={openCareer}
      onNone={nextCareer}
      loadError={loadError}
      onRetry={loadInitial}
      busy={busy}
    />
  );
}

export default function CompareCareers() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-3 bg-[#f6f8fb] text-sm font-medium text-gray-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#C9822B] border-t-transparent" />
          Preparing comparisons...
        </div>
      }
    >
      <CompareCareersContent />
    </Suspense>
  );
}
