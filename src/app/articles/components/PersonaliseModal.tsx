"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, LogIn, Sparkles, X } from "lucide-react";
import { jakarta } from "@/lib/fonts";

interface PersonaliseModalProps {
  careerName: string;
  score: number | null;
  /** Save the result and go to login */
  onLogin: () => void;
  /** Show the (non-personalised) certificate now */
  onSkip: () => void;
}

const BENEFITS = [
  "Your name on the certificate",
  "Save your Dream Index score to your account",
  "Pick up where you left off on any device",
];

/** Shown before the certificate to logged-out users, inviting them to log in and personalise it */
export default function PersonaliseModal({ careerName, score, onLogin, onSkip }: PersonaliseModalProps) {
  const loginRef = useRef<HTMLButtonElement>(null);

  // Escape = "Maybe later", lock page scroll, focus the main action, restore focus on close
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    loginRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [onSkip]);

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6 ${jakarta.className}`}
      onClick={onSkip}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="personalise-title"
        aria-describedby="personalise-desc"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-t-3xl bg-white p-6 text-center shadow-2xl sm:rounded-3xl sm:p-8"
      >
        <button
          type="button"
          onClick={onSkip}
          aria-label="Close"
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <X className="h-5 w-5" />
        </button>

        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fdf0dc] text-[#C9822B]">
          <Sparkles className="h-7 w-7" />
        </span>

        {score !== null && (
          <p className="mt-4 text-sm font-medium text-gray-500">
            Your Dream Index for <span className="font-semibold text-gray-900">{careerName || "this career"}</span>
            <span className="mt-1 block text-3xl font-extrabold text-[#C9822B]">{score}%</span>
          </p>
        )}

        <h2 id="personalise-title" className="mt-4 text-xl font-bold leading-tight text-gray-900 sm:text-2xl">
          Personalise this career for you
        </h2>
        <p id="personalise-desc" className="mt-2 text-sm leading-relaxed text-gray-600">
          Log in to get a certificate made just for you and keep your results.
        </p>

        <ul className="mt-5 space-y-2 text-left text-sm text-gray-700">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C9822B]" />
              {benefit}
            </li>
          ))}
        </ul>

        <button
          ref={loginRef}
          type="button"
          onClick={onLogin}
          className="group mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-orange-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2"
        >
          <LogIn className="h-4 w-4" />
          Log in to Personalise
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="mt-3 w-full rounded-full px-6 py-2.5 text-sm font-semibold text-gray-500 transition hover:bg-gray-50 hover:text-gray-800"
        >
          Maybe later, show my certificate
        </button>
      </div>
    </div>,
    document.body
  );
}
