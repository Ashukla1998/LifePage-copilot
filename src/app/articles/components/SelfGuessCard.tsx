import { Target } from "lucide-react";
import { GUESS_CHOICES } from "@/lib/dreamReport";

interface SelfGuessCardProps {
  careerName: string;
  value: number | null;
  onChange: (value: number) => void;
}

/** The student's own estimate (out of 100) of how well the career suits them, saved as `sa`.
 *  Asked on the last step, after the whole story, just before the score is calculated. */
export default function SelfGuessCard({ careerName, value, onChange }: SelfGuessCardProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby="self-guess-question"
      className="mt-6 w-full rounded-2xl border border-amber-100 bg-gradient-to-br from-[#fdf6ec] via-[#fffaf3] to-white p-5 text-left sm:p-6"
    >
      <span className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#B87523]">
        <Target className="h-3.5 w-3.5" />
        Your self assessment
      </span>
      <h3 id="self-guess-question" className="text-base font-bold leading-snug text-gray-900 sm:text-lg">
        Now that you&apos;ve read the story, how well do you think{" "}
        {careerName ? <>a career in {careerName}</> : "this career"} suits you?
      </h3>
      <p className="mt-1 text-sm text-gray-500">
        Pick a number out of 100. We&apos;ll show it next to your Dream Index.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {GUESS_CHOICES.map((choice) => {
          const selected = choice === value;
          return (
            <button
              key={choice}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(choice)}
              className={`min-w-[52px] rounded-full border px-3 py-2 text-sm font-semibold tabular-nums transition ${
                selected
                  ? "border-[#C9822B] bg-[#C9822B] text-white shadow-[0_8px_20px_-8px_rgba(201,130,43,0.7)]"
                  : "border-gray-200 bg-white text-gray-700 hover:border-[#C9822B] hover:text-[#B87523]"
              }`}
            >
              {choice}
            </button>
          );
        })}
      </div>
      {value === null && (
        <p className="mt-3 text-xs font-medium text-[#B87523]">Choose a number to see your Dream Index.</p>
      )}
    </div>
  );
}
