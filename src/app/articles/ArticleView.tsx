"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { useTransitionRouter } from "@/components/PageTransition";
import PersonaliseModal from "./components/PersonaliseModal";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import AdaptiveVideo from "@/components/AdaptiveVideo";
import { API_BASE } from "@/lib/api";
import { jakarta } from "@/lib/fonts";
import { fetchProfileArticle, fetchProfileQuestions, type ProfileArticle } from "@/lib/articleApi";
import {
  DEFAULT_RATING,
  dashManifestUrl,
  findAnswer,
  getYouTubeEmbedUrl,
  isLastStep,
  markdownTitle,
  nextStep,
  parseMarkdown,
  prevStep,
  progressFraction,
  questionForStep,
  resolveVideoUrl,
  upsertAnswer,
  type ContentSection,
  type QuestionDetail,
  type QuestionResponse,
  type Step,
} from "@/lib/articles";
import { saveBookInputs, upsertInput, type BookInput } from "@/lib/careerBook";
import { saveDreamReport, type DreamReport } from "@/lib/dreamReport";
import { storePendingResponse } from "@/lib/pendingResponses";
import AvatarPanel from "./components/AvatarPanel";
import QuestionCard from "./components/QuestionCard";
import SelfGuessCard from "./components/SelfGuessCard";
import StepTracker from "./components/StepTracker";

interface AiPercentageItem {
  category: string;
  question: string;
  percentage: string | number;
}

interface ArticleViewProps {
  /** Advisor story (?profileid=…); empty for AI articles */
  profileId: string;
  /** AI article topic (?fieldOfStudy=…); ignored when profileId is set */
  fieldOfStudy: string;
  /** Career name passed along by the advisor list (?topic=…) */
  topic: string;
  /** Advisor article and questions loaded on the server; null means the browser loads them */
  initialArticle: ProfileArticle | null;
  initialQuestions: QuestionDetail[] | null;
}

const DEFAULT_TITLE = "Deep dive into Your Career";
const AI_WAIT_SECONDS = 40;

// Avatar generation runs outside any one effect run: a re-run (dev Strict Mode, prop change)
// cancels the run that started it, so the next run must be able to pick up the same result
const avatarGenerations = new Map<string, Promise<string | null>>();
// While another page load's generation may still be running, check for the saved image this often
const AVATAR_POLL_MS = 5000;
const AVATAR_POLL_TRIES = 24;

// Certificate name used when we don't know the user's name
const DEFAULT_CERT_NAME = "Career Seeker";
// A calculated result kept across the login round-trip from the "Personalise" modal
const PENDING_CERT_KEY = "lp_pending_certificate";

interface PendingCertificate {
  url: string;
  score: number;
}
interface StoredPendingCertificate extends PendingCertificate {
  /** Article page (path + query) the result belongs to */
  page: string;
}

/** Puts the logged-in user's name on a certificate made before they logged in */
function personaliseCertificateUrl(url: string, name: string | undefined): string {
  if (!name?.trim()) return url;
  const [path, query = ""] = url.split("?");
  const params = new URLSearchParams(query);
  if (!params.get("name") || params.get("name") === DEFAULT_CERT_NAME) params.set("name", name.trim());
  return `${path}?${params.toString()}`;
}

// The page remounts this component (via `key`) whenever the article in the URL changes,
// so every piece of state below belongs to a single article.
export default function ArticleView({ profileId, fieldOfStudy, topic, initialArticle, initialQuestions }: ArticleViewProps) {
  const isAi = !profileId && fieldOfStudy !== "";

  const [articleTitle, setArticleTitle] = useState(
    () => (initialArticle && markdownTitle(initialArticle.markdown)) || DEFAULT_TITLE
  );
  const [sections, setSections] = useState<ContentSection[]>(() =>
    initialArticle ? parseMarkdown(initialArticle.markdown, { isAi: false, profileId }) : []
  );
  const [videofile, setVideofile] = useState(initialArticle?.videofile ?? "");
  const [questions, setQuestions] = useState<QuestionDetail[]>(initialQuestions ?? []);

  const [step, setStep] = useState<Step>({ section: 0, item: 0 });
  const [rating, setRating] = useState(DEFAULT_RATING);
  const answers = useRef<QuestionResponse[]>([]);
  // The same answers with their question text, listed in the Career Book (/certificate)
  const bookInputs = useRef<BookInput[]>([]);
  // Advisor stories: the same ratings by questionid, sent with the Dream Index report
  const ratingsById = useRef(new Map<string, number>());
  // The student's own estimate (0–100) of how well the career suits them, asked on the last
  // step, after they have read the whole story
  const [selfGuess, setSelfGuess] = useState<number | null>(null);

  const [lookedUpTopic, setLookedUpTopic] = useState("");
  const [profileImageSrc, setProfileImageSrc] = useState("/choices.jpg");
  const [savedName, setSavedName] = useState("");
  const [dreamIndexScore, setDreamIndexScore] = useState<number | null>(null);
  const [certificateUrl, setCertificateUrl] = useState("");
  // Result waiting behind the "Personalise this career" modal (logged-out users)
  const [pendingCertificate, setPendingCertificate] = useState<PendingCertificate | null>(null);
  const { isLoggedIn, isAuthReady, user } = useAuth();
  const router = useTransitionRouter();

  const [isAiLoading, setIsAiLoading] = useState(isAi);
  // Advisor story still loading in the browser (only when the server request failed)
  const [isProfileLoading, setIsProfileLoading] = useState(!isAi && !!profileId && !initialArticle);
  const [countdown, setCountdown] = useState(AI_WAIT_SECONDS);

  const careerName = topic || lookedUpTopic || (isAi ? fieldOfStudy : "");

  // 🔹 Load the article, questions and avatar
  useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;

    if (!sessionStorage.getItem("lp_session_started")) {
      localStorage.removeItem("hasUploaded");
      localStorage.removeItem("hasCalculated");
      sessionStorage.setItem("lp_session_started", "true");
    }

    // Proxied through our own origin: the bucket has no CORS headers, which blocks the
    // crossOrigin <img> and the html2canvas download
    // `fresh`: the avatar was just (re)generated, so bust any cached copy. Otherwise keep the
    // URL stable so browsers can cache it (a per-load ?v= used to re-download it every visit)
    const showAvatar = (avatarPath: string, fresh = false) => {
      if (cancelled) return;
      const path = avatarPath.split("/").map(encodeURIComponent).join("/");
      setProfileImageSrc(`/api/bucket-image/${path}${fresh ? `?v=${Date.now()}` : ""}`);
    };

    const post = (path: string, body: unknown) =>
      fetch(`${API_BASE}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((res) => res.json());

    const loadAiArticle = async () => {
      try {
        // A short description shows while the full article is generated (~30s)
        post("getDescription", { name: fieldOfStudy })
          .then((result) => {
            if (!cancelled && result.success === 1 && result.data) setArticleTitle(result.data);
          })
          .catch((err) => console.error("Article description error:", err));

        const data = await post("testing", { career_name: fieldOfStudy });
        if (cancelled || data.success !== 1) return;

        const markdown: string = data.article.data.replace(/\\n/g, "\n");
        const title = markdownTitle(markdown);
        if (title) setArticleTitle(title);
        setSections(parseMarkdown(markdown, { isAi: true, profileId: "" }));
        setQuestions(
          data.article.percentage.map((item: AiPercentageItem) => ({
            que_category: item.category,
            question: item.question,
            percentage: item.percentage,
          }))
        );
      } catch (err) {
        console.error("AI article error:", err);
      } finally {
        if (!cancelled) setIsAiLoading(false);
      }
    };

    // Normally loaded on the server; this covers a failed server request
    const loadProfileArticle = async () => {
      try {
        const [article, profileQuestions] = await Promise.all([
          initialArticle ? Promise.resolve(initialArticle) : fetchProfileArticle(profileId),
          initialQuestions ? Promise.resolve(initialQuestions) : fetchProfileQuestions(profileId),
        ]);
        if (cancelled) return;
        if (!initialArticle && article) {
          setArticleTitle(markdownTitle(article.markdown) || DEFAULT_TITLE);
          setSections(parseMarkdown(article.markdown, { isAi: false, profileId }));
          setVideofile(article.videofile);
        }
        if (!initialQuestions) setQuestions(profileQuestions);
      } catch (err) {
        console.error("Article load error:", err);
      } finally {
        if (!cancelled) setIsProfileLoading(false);
      }
    };

    // Another page load already asked for this avatar: check until the backend has saved it
    const pollForAvatar = (triesLeft = AVATAR_POLL_TRIES) => {
      if (cancelled || triesLeft <= 0) return;
      pollTimer = setTimeout(() => {
        post("getAvatar", { id: profileId })
          .then((data) => {
            const avatarPath = data?.data?.[0]?.avatar;
            if (data.success === 1 && avatarPath) showAvatar(avatarPath, true);
            else pollForAvatar(triesLeft - 1);
          })
          .catch(() => pollForAvatar(triesLeft - 1));
      }, AVATAR_POLL_MS);
    };

    const generateAvatar = (name: string) => {
      // Generation started by an earlier (cancelled) run of this effect: wait for that one
      const inFlight = avatarGenerations.get(profileId);
      if (inFlight) {
        inFlight.then((avatarPath) => avatarPath && showAvatar(avatarPath, true));
        return;
      }

      // AI image generation is slow and costly: ask at most once per session per profile
      // (reloads used to start a new generation each time)
      const genKey = `lp_avatar_requested_${profileId}`;
      if (sessionStorage.getItem(genKey)) {
        pollForAvatar();
        return;
      }
      sessionStorage.setItem(genKey, "1");

      const prompt = `Create a high-quality 3D animated character illustration representing a professional ${name}...`;
      // The API responds only after the image is generated and saved, and returns the updated session row
      const generation = post("avatar", { careerName: name, prompt, session_id: profileId })
        .then((data): string | null => {
          const avatarPath = data?.data?.[0]?.avatar;
          if (data.success === 1 && avatarPath) return avatarPath;
          console.error("Avatar generation failed:", data?.message, data?.error);
          return null;
        })
        .catch((err): null => {
          console.error("Avatar API error:", err);
          return null;
        })
        .finally(() => avatarGenerations.delete(profileId));

      avatarGenerations.set(profileId, generation);
      generation.then((avatarPath) => avatarPath && showAvatar(avatarPath, true));
    };

    const loadAvatar = () => {
      if (isAi) {
        post("generateCareerAvatar", { career_name: fieldOfStudy })
          .then((data) => {
            if (data.success && data.avatar) showAvatar(data.avatar);
          })
          .catch((err) => console.error("Career avatar error:", err));
        return;
      }

      post("getAvatar", { id: profileId })
        .then((data) => {
          // A cancelled run must not start generation: the live run would then skip it
          if (cancelled) return;
          const row = data?.data?.[0];
          // Direct links don't carry ?topic=; getAvatar returns it for the session
          const name: string = topic || row?.topic?.trim() || "";
          if (!topic && name && !cancelled) setLookedUpTopic(name);

          if (data.success === 1 && row?.avatar) showAvatar(row.avatar);
          else if (name) generateAvatar(name);
        })
        .catch((err) => console.error("Avatar lookup error:", err));
    };

    if (isAi) {
      loadAiArticle();
      loadAvatar();
    } else if (profileId) {
      loadProfileArticle();
      loadAvatar();
    }

    // Prevent the default right-click menu on article pages
    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    document.addEventListener("contextmenu", handleContextMenu);
    return () => {
      cancelled = true;
      clearTimeout(pollTimer);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [isAi, profileId, fieldOfStudy, topic, initialArticle, initialQuestions]);

  // 🔹 AI generation countdown
  useEffect(() => {
    if (!isAiLoading) return;
    const interval = setInterval(() => setCountdown((prev) => Math.max(prev - 1, 0)), 1000);
    return () => clearInterval(interval);
  }, [isAiLoading]);

  const currentQuestion = questionForStep(questions, sections, step);

  const saveCurrentAnswer = () => {
    if (!currentQuestion) return;
    answers.current = upsertAnswer(answers.current, currentQuestion, rating);
    bookInputs.current = upsertInput(bookInputs.current, {
      category: currentQuestion.que_category.trim(),
      question: currentQuestion.question,
      rating,
    });
    if (currentQuestion.questionid) ratingsById.current.set(currentQuestion.questionid, rating);
  };

  // Logged-in users' ratings are stored in tbl_response by calling /n/api/SaveResponses
  // directly, with the member id in the body. Logged out: kept in sessionStorage and sent
  // after login (see AuthContext / pendingResponses).
  // Fire-and-forget: a failed save never blocks moving on. Unchanged ratings aren't re-sent.
  const savedResponses = useRef(new Map<string, number>());
  const saveResponseToServer = () => {
    const questionid = currentQuestion?.questionid;
    if (!questionid) return;
    const memberid = user?.memberid;
    if (!isLoggedIn || !memberid) {
      storePendingResponse(questionid, rating);
      return;
    }
    if (savedResponses.current.get(questionid) === rating) return;

    const response = rating;
    savedResponses.current.set(questionid, response);
    fetch(`${API_BASE}/SaveResponses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberid, questionid, response }),
      keepalive: true,
    })
      .then(async (res) => {
        if (res.ok) return;
        // Not saved: allow a retry next time this question is answered
        savedResponses.current.delete(questionid);
        const data = await res.json().catch(() => null);
        console.warn("Response not saved:", res.status, data?.message);
      })
      .catch((err) => {
        savedResponses.current.delete(questionid);
        console.error("Save response error:", err);
      });
  };

  const goTo = (target: Step) => {
    saveCurrentAnswer();
    setStep(target);
    setRating(findAnswer(answers.current, questionForStep(questions, sections, target)));
  };

  const goNext = () => {
    saveResponseToServer();
    goTo(nextStep(sections, step));
  };

  const updateAvatarType = () => {
    const userid = sessionStorage.getItem("lp_userid");
    if (!userid) return;
    const which_avatar =
      localStorage.getItem("hasUploaded") === "true" ? "personal_with_self_assessment" : "generic_with_self_assessment";

    fetch(`${API_BASE}/update_user_event`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userid, which_avatar }),
    }).catch((err) => console.error("Tracking error:", err));
  };

  // Advisor stories only: AI stories have no questionids or sessionid to save against
  const dreamReport = (sa: number): DreamReport | null => {
    const sessionid = questions.find((q) => q.sessionid)?.sessionid || "";
    if (isAi || !sessionid || ratingsById.current.size === 0) return null;
    return { sessionid, sa, responses: Object.fromEntries(ratingsById.current) };
  };

  const calculateSelfAssessment = async () => {
    saveCurrentAnswer();
    if (!isLastStep(sections, step) || selfGuess === null) return;

    // Logged in: the report goes to /n/api/SaveDreamReport (tbl_dr) together with all the
    // ratings, which also covers the last question's rating. Logged out: the score is only
    // calculated (/DreamIndex keeps nothing) and no report is saved, now or after login.
    const report = dreamReport(selfGuess);
    const memberid = isLoggedIn ? user?.memberid : undefined;
    let saving: Promise<{ di: number } | null> = Promise.resolve(null);
    if (report && memberid) {
      saving = saveDreamReport(memberid, report);
      if (currentQuestion?.questionid) savedResponses.current.set(currentQuestion.questionid, rating);
    } else {
      // The last question has no "Next": save its rating here
      saveResponseToServer();
    }

    try {
      const [data, saved] = await Promise.all([
        fetch(`${API_BASE}/DreamIndex`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            maxScore: 10,
            questions: answers.current.map(({ category, weight, value }) => ({ category, weight, value })),
          }),
        })
          .then((res) => res.json())
          .catch(() => null),
        saving,
      ]);
      // The saved report's score comes from the database weights, so it is the one to show
      const score: number | undefined = saved?.di ?? (data?.success === 1 ? data.data.overall_percentage : undefined);
      if (score === undefined) throw new Error("No score");
      setDreamIndexScore(score);
      localStorage.setItem("hasCalculated", "true");
      updateAvatarType();

      const params = new URLSearchParams({
        name: savedName || user?.name || DEFAULT_CERT_NAME,
        career: careerName,
        score: `${score}%`,
        guess: `${selfGuess}%`,
        image: profileImageSrc.split("?")[0],
        profileid: profileId,
        fieldOfStudy: isAi ? fieldOfStudy : "",
      });
      saveBookInputs(profileId, isAi ? fieldOfStudy : "", bookInputs.current);
      const url = `/certificate?${params.toString()}`;

      // Logged-out users are first invited to log in and personalise the certificate
      if (isLoggedIn) setCertificateUrl(url);
      else setPendingCertificate({ url, score });
    } catch (err) {
      console.error("Calculation Error", err);
      toast.error("Couldn't calculate your score. Please try again.");
    }
  };

  // 🔹 Personalise modal actions
  const personaliseWithLogin = () => {
    if (!pendingCertificate) return;
    // Keep the result so it can be shown (with the user's name) when they come back
    const pageUrl = window.location.pathname + window.location.search;
    sessionStorage.setItem(
      PENDING_CERT_KEY,
      JSON.stringify({ page: pageUrl, ...pendingCertificate } satisfies StoredPendingCertificate)
    );
    router.push(`/login?redirect=${encodeURIComponent(pageUrl)}`);
  };

  const skipPersonalise = useCallback(() => {
    if (pendingCertificate) setCertificateUrl(pendingCertificate.url);
    setPendingCertificate(null);
  }, [pendingCertificate]);

  // 🔹 Back from login: show the saved result, now with the user's name
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn) return;
    let stored: StoredPendingCertificate | null = null;
    try {
      stored = JSON.parse(sessionStorage.getItem(PENDING_CERT_KEY) || "null");
    } catch {
      stored = null;
    }
    if (!stored || stored.page !== window.location.pathname + window.location.search) return;

    sessionStorage.removeItem(PENDING_CERT_KEY);
    // Restoring a result saved before the login redirect (session storage is external state)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDreamIndexScore(stored.score);
    setCertificateUrl(personaliseCertificateUrl(stored.url, user?.name));
  }, [isAuthReady, isLoggedIn, user?.name]);

  const section = sections[step.section];
  const activeContent = section?.content[step.item];
  const percent = Math.round(progressFraction(sections, step) * 100);
  const isFirstStep = step.section === 0 && step.item === 0;
  // Nothing to show: missing/invalid link, or the article couldn't be loaded or generated
  const articleUnavailable = sections.length === 0 && !isAiLoading && !isProfileLoading;

  const videoUrl = resolveVideoUrl(videofile, profileId);
  const dashUrl = dashManifestUrl(videofile, profileId);
  const youTubeEmbedUrl = videoUrl ? getYouTubeEmbedUrl(videoUrl) : null;

  return (
    <div className="box-border flex flex-1 w-full flex-col bg-[linear-gradient(180deg,#f4f7fb_0%,#f8f9fb_55%,#fbf8f4_100%)]">
      <Navbar />

      <main className={`mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8 ${jakarta.className}`}>
        <div className="grid grid-cols-[340px_1fr] items-start gap-8 max-[1024px]:grid-cols-1">
          <AvatarPanel
            careerName={careerName}
            imageSrc={profileImageSrc}
            dreamIndexScore={dreamIndexScore}
            savedName={savedName}
            onSaveName={setSavedName}
          />

          <section className="box-border rounded-3xl border border-gray-100 bg-white p-5 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.18)] sm:p-8">
            {articleUnavailable ? (
              <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-lg font-bold text-gray-900">This career story isn&apos;t available right now</p>
                <p className="max-w-md text-sm text-gray-500">
                  The link may be incorrect, or we couldn&apos;t load it. Please try again in a moment or explore other careers.
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-gray-900"
                  >
                    Try again
                  </button>
                  <Link
                    href="/learning-from-others"
                    className="rounded-full bg-[#C9822B] px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#b4721f]"
                  >
                    Explore careers
                  </Link>
                </div>
              </div>
            ) : !certificateUrl ? (
              <div>
                {isAiLoading && (
                  <div
                    role="status"
                    className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-100 bg-[#fdf6ec] p-4 text-sm font-medium text-[#8a5a1c]"
                  >
                    <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[#C9822B] border-t-transparent" />
                    <span>
                      AI is generating your career insights&hellip; please wait
                      <span className="ml-1 font-bold text-[#C9822B]">({countdown}s)</span>
                    </span>
                  </div>
                )}

                <StepTracker sections={sections} step={step} />

                <div className="mb-1.5 flex justify-between text-xs font-semibold">
                  <span className="text-gray-500">Your progress</span>
                  <span className="text-[#C9822B]">{percent}%</span>
                </div>
                <div
                  className="mb-8 h-2 overflow-hidden rounded-full bg-gray-100"
                  role="progressbar"
                  aria-label="Article progress"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[#C9822B] transition-all duration-600"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                {activeContent && !activeContent.image && (
                  <h1 className="mb-5 text-2xl font-extrabold leading-snug tracking-[-0.01em] text-gray-900 max-sm:text-[20px]">
                    {articleTitle}
                  </h1>
                )}

                <div className="mx-auto w-full max-w-[760px]">
                  {activeContent?.image && (
                    <div className="relative mb-2">
                      {isAi && (
                        <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-gray-900 px-3.5 py-1.5 text-xs font-semibold text-white">
                          <span className="rounded-full bg-[#C9822B] px-2 py-0.5 text-[10px] uppercase tracking-wider">
                            {section?.title}
                          </span>
                          <span className="truncate">{activeContent.subtitle}</span>
                        </div>
                      )}
                      <div className={`grid items-center gap-4 ${videoUrl ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}>
                        {/* Career video: adaptive DASH stream from the bucket, or a YouTube embed */}
                        {videoUrl && (
                          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-md">
                            {youTubeEmbedUrl ? (
                              <iframe
                                src={youTubeEmbedUrl}
                                title="Career Video"
                                className="h-full w-full border-0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            ) : (
                              <AdaptiveVideo dashUrl={dashUrl} mp4Url={videoUrl} className="h-full w-full object-contain" />
                            )}
                          </div>
                        )}

                        <div className="flex h-full w-full items-center justify-center">
                          <Image
                            src={activeContent.image}
                            width={1280}
                            height={720}
                            sizes="(min-width: 1024px) 760px, 100vw"
                            className={`block w-full rounded-2xl object-contain shadow-md ${videoUrl ? "aspect-video max-h-[400px]" : "h-auto max-h-[500px]"}`}
                            alt={activeContent.subtitle || section?.title || "Step visual"}
                            unoptimized
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {activeContent && (
                    <article className="mt-6 text-left">
                      {activeContent.subtitle && (
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-900">
                          <span className="h-5 w-1 rounded-full bg-[#C9822B]" />
                          {activeContent.subtitle}
                        </h3>
                      )}
                      <p className="whitespace-pre-wrap text-[15px] leading-[1.85] text-gray-600">{activeContent.text}</p>
                    </article>
                  )}

                  {currentQuestion && <QuestionCard question={currentQuestion} value={rating} onChange={setRating} />}
                  {sections.length > 0 && isLastStep(sections, step) && (
                    <SelfGuessCard careerName={careerName} value={selfGuess} onChange={setSelfGuess} />
                  )}
                </div>

                <div className="mt-8 flex items-center justify-between gap-4 border-t border-gray-100 pt-6">
                  <button
                    type="button"
                    onClick={() => goTo(prevStep(sections, step))}
                    className={`inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-gray-900 hover:bg-gray-900 hover:text-white ${isFirstStep ? "invisible" : "visible"}`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  {!isLastStep(sections, step) ? (
                    <button
                      type="button"
                      onClick={goNext}
                      disabled={!sections.length}
                      className="group inline-flex items-center gap-2 rounded-full bg-[#C9822B] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#b4721f] hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
                    >
                      Next
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={calculateSelfAssessment}
                      disabled={selfGuess === null}
                      className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C9822B] to-orange-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_25px_-8px_rgba(201,130,43,0.8)] transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50"
                    >
                      {selfGuess !== null && <span className="absolute inset-0 animate-ping rounded-full bg-[#C9822B]/30" />}
                      <Sparkles className="relative h-4 w-4" />
                      <span className="relative">Calculate Dream Index</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <iframe
                src={certificateUrl}
                className="h-[860px] w-full rounded-2xl border-none bg-white"
                title="Your Career Book"
              />
            )}
          </section>
        </div>
      </main>

      {pendingCertificate && (
        <PersonaliseModal
          careerName={careerName}
          score={pendingCertificate.score}
          onLogin={personaliseWithLogin}
          onSkip={skipPersonalise}
        />
      )}
    </div>
  );
}
