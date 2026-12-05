"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import CareerModal from "@/components/CareerModal";
import type { CareerVideo } from "@/lib/careerVideos";

type GridCount = 4 | 9 | 16;

// Square grid layouts (Tailwind needs literal class names)
const GRID: Record<GridCount, string> = {
  4: "grid-cols-2 grid-rows-2",
  9: "grid-cols-3 grid-rows-3",
  16: "grid-cols-4 grid-rows-4",
};

// Small-screen tile count (pictures only). 9 = 3x3, 16 = 4x4.
const MOBILE_COUNT: GridCount = 16;
// md+ tile count (hover preview). 4 = 2x2 with full hover details; 9 or 16 use a compact
// hover (name + career only) because the tiles are too small for badges and extra lines.
const DESKTOP_COUNT: GridCount = 16;

interface CareerVideoGridProps {
  /** Tiles on small screens: a square grid of pictures only */
  mobileCount?: GridCount;
  /** Tiles from md up: a square grid with hover video + details */
  desktopCount?: GridCount;
  /** Shown if no videos could be loaded */
  fallback?: React.ReactNode;
}

type State = { status: "loading" } | { status: "ready"; videos: CareerVideo[] } | { status: "error" };

// Tile clicks open a details modal (which links on to the full career page)
const TILE_CLASS =
  "relative block h-full w-full cursor-pointer overflow-hidden bg-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-inset";

export default function CareerVideoGrid({
  mobileCount = MOBILE_COUNT,
  desktopCount = DESKTOP_COUNT,
  fallback = null,
}: CareerVideoGridProps) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [selected, setSelected] = useState<CareerVideo | null>(null);
  // Stable so the modal's keyboard/scroll-lock effect doesn't re-run every render
  const closeModal = useCallback(() => setSelected(null), []);
  // One request covers both layouts
  const count = Math.max(mobileCount, desktopCount);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/career-videos?count=${count}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((json) => {
        const videos: CareerVideo[] = json?.success ? json.data : [];
        setState(videos.length ? { status: "ready", videos } : { status: "error" });
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setState({ status: "error" });
      });
    return () => controller.abort();
  }, [count]);

  if (state.status === "error") return <>{fallback}</>;

  const skeletons = (n: number) =>
    Array.from({ length: n }, (_, i) => <div key={i} className="animate-pulse bg-gray-800" aria-hidden />);

  // Both grids are 16:9 overall with ≈16:9 tiles (matching the 1700x956 thumbnails), so the
  // card lines up with its neighbour. CSS picks which grid shows; no JS screen detection.
  return (
    <>
      {/* Small screens: square grid of pictures only */}
      <div className={`grid aspect-video w-full gap-0.5 bg-black md:hidden ${GRID[mobileCount]}`}>
        {state.status === "loading"
          ? skeletons(mobileCount)
          : state.videos
              .slice(0, mobileCount)
              .map((video) => <CareerThumb key={video.sessionId} video={video} onOpen={setSelected} />)}
      </div>

      {/* md and up: hover video + details */}
      <div className={`hidden aspect-video w-full gap-0.5 bg-black md:grid ${GRID[desktopCount]}`}>
        {state.status === "loading"
          ? skeletons(desktopCount)
          : state.videos
              .slice(0, desktopCount)
              .map((video) => (
                <CareerTile key={video.sessionId} video={video} onOpen={setSelected} compact={desktopCount > 4} />
              ))}
      </div>

      {selected && <CareerModal key={selected.sessionId} video={selected} onClose={closeModal} />}
    </>
  );
}

interface TileProps {
  video: CareerVideo;
  onOpen: (video: CareerVideo) => void;
}

/** Small-screen tile: just the picture; tap opens the details modal */
function CareerThumb({ video, onOpen }: TileProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(video)}
      className={TILE_CLASS}
      aria-label={`${video.speaker}, ${video.career}: show details`}
      aria-haspopup="dialog"
    >
      {video.thumbUrl && (
        <Image
          src={video.thumbUrl}
          alt=""
          fill
          // Bucket images skip the optimizer: it can't fetch them in production
          unoptimized
          sizes="33vw"
          className="object-contain"
        />
      )}
    </button>
  );
}

/**
 * md+ tile: hover plays a muted preview + shows details; click opens the details modal.
 * `compact` (small tiles in a 3x3/4x4 grid): hover shows just name + career, no badges.
 */
function CareerTile({ video, onOpen, compact = false }: TileProps & { compact?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Only attach the MP4 once the tile is hovered, so videos don't download up front
  const [activated, setActivated] = useState(false);
  // Keep the thumbnail visible until the video has a frame to show
  const [playing, setPlaying] = useState(false);

  const play = () => {
    setActivated(true);
    // The src may only just have been attached; play once React has rendered it
    requestAnimationFrame(() => videoRef.current?.play().catch(() => {}));
  };

  const stop = () => {
    setPlaying(false);
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  };

  // 0 years (same calendar year) isn't worth showing
  const experience = video.experienceYears
    ? `${video.experienceYears} ${video.experienceYears === 1 ? "yr" : "yrs"} exp`
    : "";
  // Shorter form for the phone strip, e.g. "13 yrs"
  const shortExperience = video.experienceYears
    ? `${video.experienceYears} ${video.experienceYears === 1 ? "yr" : "yrs"}`
    : "";

  return (
    <button
      type="button"
      onClick={() => {
        // The modal plays the full video; don't keep the muted preview running behind it
        stop();
        onOpen(video);
      }}
      onMouseEnter={play}
      onMouseLeave={stop}
      onFocus={play}
      onBlur={stop}
      className={`group ${TILE_CLASS}`}
      aria-label={`${[video.speaker, video.designation, video.career, experience, video.lang].filter(Boolean).join(", ")}: show details`}
      aria-haspopup="dialog"
    >
      {video.thumbUrl && (
        <Image
          src={video.thumbUrl}
          alt=""
          fill
          // Bucket images skip the optimizer, same as the rest of the app: it can't fetch them in production
          unoptimized
          sizes={compact ? "(min-width: 1024px) 125px, 13vw" : "(min-width: 1024px) 250px, (min-width: 768px) 25vw, 50vw"}
          className="object-contain transition-transform duration-500 group-hover:scale-105"
        />
      )}

      <video
        ref={videoRef}
        src={activated ? video.videoUrl : undefined}
        poster={video.thumbUrl || undefined}
        muted
        loop
        playsInline
        preload="none"
        onPlaying={() => setPlaying(true)}
        onWaiting={() => setPlaying(false)}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
      />

      {/* Experience + language badges: hover devices only (on phones they'd cover the small tiles) */}
      {!compact && (experience || video.lang) && (
        <div className="absolute top-2 right-2 hidden flex-wrap justify-end gap-1 transition-opacity duration-300 [@media(hover:hover)]:flex [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100">
          {experience && (
            <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white shadow sm:text-[11px]">
              {experience}
            </span>
          )}
          {video.lang && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow sm:text-[11px]">
              {video.lang}
            </span>
          )}
        </div>
      )}

      {/* Compact (small tiles): name + career strip on hover only */}
      {compact ? (
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-1.5 pt-3 pb-1 text-left text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <p className="truncate text-[10px] font-semibold leading-tight lg:text-[11px]">{video.speaker}</p>
          <p className="truncate text-[9px] leading-tight text-orange-300 lg:text-[10px]">{video.career}</p>
        </div>
      ) : (
      /* Touch screens: always-on slim strip (name + career). Hover devices: full details on hover */
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-2 pt-4 pb-1.5 text-left [@media(hover:hover)]:via-black/50 [@media(hover:hover)]:px-3 [@media(hover:hover)]:pt-8 [@media(hover:hover)]:pb-2 text-white transition-opacity duration-300 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100">
        <p className="truncate text-xs font-semibold leading-tight sm:text-sm">{video.speaker}</p>
        {video.designation && (
          <p className="mt-0.5 hidden truncate text-[11px] leading-tight text-white/80 sm:text-xs [@media(hover:hover)]:block">
            {video.designation}
          </p>
        )}
        <p className="mt-0.5 truncate text-[11px] leading-tight text-orange-300 sm:text-xs">{video.career}</p>
        {/* Touch screens only: compact experience + language line (hover devices use the badges) */}
        {(shortExperience || video.lang) && (
          <p className="mt-0.5 truncate text-[10px] leading-tight text-white/75 [@media(hover:hover)]:hidden">
            {[shortExperience, video.lang].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
      )}
    </button>
  );
}
