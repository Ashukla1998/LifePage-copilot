import { apiJson } from "@/lib/api";
import type { CareerData } from "@/components/CareerDuelView";

// Shared requests for Career Duels and Compare

interface ListResponse {
  success?: number | boolean;
  data?: CareerData[];
}

/** Opening pair of careers. Throws if the backend fails or returns too few. */
export async function fetchOpeningCareers(): Promise<CareerData[]> {
  const data = await apiJson<ListResponse>("getUserQuestions", { method: "GET" });
  if (!data?.success || !Array.isArray(data.data) || data.data.length < 2) {
    throw new Error("Not enough careers returned");
  }
  return data.data;
}

/** Two random careers, skipping the given sessions/topics; null when none are left */
export async function fetchRandomPair(exclude: string[], names: string[]): Promise<[CareerData, CareerData] | null> {
  const data = await apiJson<ListResponse>("randomCareer", { method: "POST", body: { exclude, names } });
  if (!data?.success || !Array.isArray(data.data) || data.data.length < 2) return null;
  return [data.data[0], data.data[1]];
}

/**
 * The career most similar to `base` (by its top skills/education/positives/challenges),
 * falling back to a random unseen career. Null when both fail.
 */
export async function fetchNextCareer(
  base: CareerData,
  exclude: string[],
  names: string[]
): Promise<CareerData | null> {
  const topQuestions = (cat: string) =>
    base.questions.filter((q) => q.que_category === cat && q.percentage >= 3).map((q) => q.question);

  try {
    const data = await apiJson<ListResponse>("getCareerByQuestion", {
      method: "POST",
      body: {
        base_sessionid: base.session.sessionid,
        division: base.session.division,
        subdivision: base.session.subdivision,
        skills: topQuestions("Skills"),
        education: topQuestions("Education"),
        positives: topQuestions("Positives"),
        challenges: topQuestions("Challenges"),
        exclude,
        names,
      },
    });
    if (data?.success && data.data?.length) return data.data[0];
  } catch (err) {
    console.error("Similar career search failed:", err);
  }

  try {
    const data = await apiJson<ListResponse>("randomCareer", { method: "POST", body: { exclude, names } });
    if (data?.success && data.data?.length) return data.data[0];
  } catch (err) {
    console.error("Random career fallback failed:", err);
  }

  return null;
}
