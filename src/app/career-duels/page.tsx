'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import { useTransitionRouter } from '@/components/PageTransition';
import CareerDuelView, { type CareerData } from '@/components/CareerDuelView';
import { trackUserEvent } from '@/lib/api';
import { fetchNextCareer, fetchOpeningCareers, fetchRandomPair } from '@/lib/careerDuel';

const LOAD_ERROR = "We couldn't load careers right now. Please check your connection and try again.";

export default function CareerDiscover() {
  const router = useTransitionRouter();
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
  const excludedTopics = useRef<string[]>([]);
  const lastSelected = useRef<'left' | 'right' | null>(null);

  const remember = (...careers: CareerData[]) => {
    for (const c of careers) {
      excludeList.current.push(c.session.sessionid);
      excludedTopics.current.push(c.session.topic);
    }
    excludeList.current = [...new Set(excludeList.current)];
    excludedTopics.current = [...new Set(excludedTopics.current)];
  };

  /** Runs one request at a time; returns false if another is already running */
  const runExclusive = async (task: () => Promise<void>) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    return true;
  };

  // 🔹 INIT DATA FETCH (also used by "Try again")
  const loadOpening = useCallback(async () => {
    setLoadError(null);
    setLeftCareer(null);
    setRightCareer(null);
    try {
      const [initialLeft, initialRight] = await fetchOpeningCareers();
      setLeftCareer(initialLeft);
      setRightCareer(initialRight);
      excludeList.current = [initialLeft.session.sessionid, initialRight.session.sessionid];
      excludedTopics.current = [initialLeft.session.topic, initialRight.session.topic];
    } catch (err) {
      console.error('Init data fetch failed:', err);
      setLoadError(LOAD_ERROR);
    }
  }, []);

  useEffect(() => {
    // Async load: state is only set after the request resolves
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOpening();
  }, [loadOpening]);

  // 🔹 TRACKING (fire-and-forget; never delays the UI)
  const trackClick = (type: 'explore' | 'none') => {
    const userid = sessionStorage.getItem('lp_userid');
    if (!userid) return;
    trackUserEvent(type === 'explore' ? { userid, number_explore_click: 1 } : { userid, number_none_click: 1 });
  };

  const nextFor = (base: CareerData) =>
    fetchNextCareer(
      base,
      [...new Set([...excludeList.current, leftCareer?.session.sessionid, rightCareer?.session.sessionid].filter((id): id is string => !!id))],
      [...new Set([...excludedTopics.current, leftCareer?.session.topic, rightCareer?.session.topic].filter((t): t is string => !!t))]
    );

  // 🔹 CLICK HANDLERS
  const selectLeft = () => {
    if (!leftCareer || busyRef.current) return;
    const nextCount = leftClickCount + 1;
    setLeftClickCount(nextCount);
    setSelectedSide('left');
    trackClick('explore');

    if (nextCount >= 5) return;

    if (lastSelected.current === 'right') setRightClickCount(0);
    lastSelected.current = 'left';

    runExclusive(async () => {
      const newCareer = await nextFor(leftCareer);
      if (newCareer) {
        remember(newCareer);
        setRightCareer(newCareer);
      } else {
        toast.error("Couldn't find another career right now. Please try again.");
      }
    });
  };

  const selectRight = () => {
    if (!rightCareer || busyRef.current) return;
    const nextCount = rightClickCount + 1;
    setRightClickCount(nextCount);
    setSelectedSide('right');
    trackClick('explore');

    if (lastSelected.current === 'left') setLeftClickCount(0);
    if (nextCount >= 5) return;

    lastSelected.current = 'right';

    runExclusive(async () => {
      const newCareer = await nextFor(rightCareer);
      if (newCareer) {
        remember(newCareer);
        setLeftCareer(newCareer);
      } else {
        toast.error("Couldn't find another career right now. Please try again.");
      }
    });
  };

  const openCareer = (topic: string) => {
    router.push(`/advisor-list?career=${encodeURIComponent(topic)}`);
  };

  const nextCareer = () => {
    if (busyRef.current) return;
    setLeftClickCount(0);
    setRightClickCount(0);
    lastSelected.current = null;
    trackClick('none');

    if (leftCareer) remember(leftCareer);
    if (rightCareer) remember(rightCareer);

    runExclusive(async () => {
      try {
        const pair = await fetchRandomPair(excludeList.current, excludedTopics.current);
        if (!pair) {
          toast.error("You've seen all the careers we could find. Starting a fresh round!");
          excludeList.current = [];
          excludedTopics.current = [];
          return;
        }
        setLeftCareer(pair[0]);
        setRightCareer(pair[1]);
        remember(...pair);
      } catch (err) {
        console.error('Random API failed in nextCareer:', err);
        toast.error("Couldn't load new careers. Please try again.");
      }
    });
  };

  return (
    <CareerDuelView
      badgeLabel="Career Duels"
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
      onRetry={loadOpening}
      busy={busy}
    />
  );
}
