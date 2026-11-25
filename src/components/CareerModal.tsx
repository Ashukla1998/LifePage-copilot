"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Briefcase, Clock, Languages, MapPin, X } from "lucide-react";
import AdaptiveVideo from "@/components/AdaptiveVideo";
import { API_BASE } from "@/lib/api";
import { jakarta } from "@/lib/fonts";
import type { CareerVideo } from "@/lib/careerVideos";

interface CareerModalProps {
  video: CareerVideo;
  onClose: () => void;
}

interface CareerExtras {
  bio: string;
  description: string;
}

export const careerHref = (video: CareerVideo) =>
  `/articles?${new URLSearchParams({ profileid: video.sessionId, topic: video.career })}`;

/** Bio + career description aren't in RandomCareerVideos; SearchByName has them */
async function fetchExtras(video: CareerVideo, signal: AbortSignal): Promise<CareerExtras | null> {
  const res = await fetch(`${API_BASE}/SearchByName`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: video.career }),
    signal,
  });
  if (!res.ok) return null;
  const json = await res.json();
  const row = (json?.data ?? []).find((r: { sessionid?: string }) => String(r.sessionid) === video.sessionId);
  if (!row) return null;
  return { bio: row.member_bio?.trim() ?? "", description: row.session_description?.trim() ?? "" };
}

export default function CareerModal({ video, onClose }: CareerModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [extras, setExtras] = useState<CareerExtras | null>(null);
  const [extrasLoading, setExtrasLoading] = useState(true);

  // Close on Escape, lock page scroll, focus the close button, restore focus on close
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    fetchExtras(video, controller.signal)
      .then((data) => setExtras(data))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setExtrasLoading(false);
      });
    return () => controller.abort();
  }, [video]);

  const experience = video.experienceYears
    ? `${video.experienceYears} ${video.experienceYears === 1 ? "year" : "years"} of experience`
    : "";
  const titleId = `career-modal-${video.sessionId}`;

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6 ${jakarta.className}`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Video (with sound + controls) */}
        <div className="aspect-video w-full shrink-0 bg-black">
          <AdaptiveVideo
            mp4Url={video.videoUrl}
            dashUrl={video.dashUrl}
            poster={video.thumbUrl || undefined}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          <span className="inline-block rounded-full bg-[#fdf0dc] px-3 py-1 text-xs font-semibold text-[#C9822B]">
            {video.career}
          </span>
          <h2 id={titleId} className="mt-2 text-xl font-bold leading-tight text-gray-900 sm:text-2xl">
            {video.speaker}
          </h2>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-600">
            {video.designation && (
              <li className="flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-[#C9822B]" />
                {video.designation}
              </li>
            )}
            {video.place && (
              <li className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#C9822B]" />
                {video.place}
              </li>
            )}
            {experience && (
              <li className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#C9822B]" />
                {experience}
              </li>
            )}
            {video.lang && (
              <li className="flex items-center gap-1.5">
                <Languages className="h-4 w-4 text-[#C9822B]" />
                {video.lang}
              </li>
            )}
          </ul>

          {/* Bio + career description, loaded when the modal opens */}
          {extrasLoading ? (
            <div className="mt-4 space-y-2" aria-hidden>
              <div className="h-3 w-full animate-pulse rounded bg-gray-200" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-gray-200" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-gray-200" />
            </div>
          ) : (
            <>
              {extras?.bio && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-gray-900">About {video.speaker.split(" ")[0]}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{extras.bio}</p>
                </div>
              )}
              {extras?.description && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-gray-900">About {video.career}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{extras.description}</p>
                </div>
              )}
            </>
          )}

          <Link
            href={careerHref(video)}
            className="group mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-orange-600"
          >
            View Full Career Page
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
