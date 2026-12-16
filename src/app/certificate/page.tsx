// 'use client';

// import React, { useState, useEffect, Suspense } from 'react';
// import { useSearchParams } from 'next/navigation';
// import { API_BASE } from '@/lib/api';

// interface CollegeItem {
//   college_name: string;
//   admission_criteria?: string;
// }

// interface CertificatePayload {
//   sessionid?: string;
//   career_name?: string;
// }

// // The backend has returned colleges as objects, "Name - Criteria: ..." strings, or a JSON string of either
// interface RawCollegeObject {
//   college_name?: string;
//   name?: string;
//   admission_criteria?: string;
//   criteria?: string;
// }
// type RawCollegeData = string | Array<RawCollegeObject | string> | null | undefined;

// interface CertificateData {
//   deegree_name?: string[] | string;
//   top_college_india?: RawCollegeData;
//   top_college_abroad?: RawCollegeData;
// }

// function parseCollegeData(rawData: RawCollegeData): CollegeItem[] {
//   if (!rawData) return [];

//   let list: unknown = rawData;

//   // Handle case if data is returned as a JSON string from the backend
//   if (typeof rawData === 'string') {
//     try {
//       list = JSON.parse(rawData);
//     } catch {
//       return [{ college_name: rawData }];
//     }
//   }

//   if (!Array.isArray(list)) return [];

//   return (list as Array<RawCollegeObject | string>).map((item) => {
//     // If it's already an object { college_name, admission_criteria }
//     if (typeof item === 'object' && item !== null) {
//       return {
//         college_name: item.college_name || item.name || 'Unknown Institution',
//         admission_criteria: item.admission_criteria || item.criteria || '',
//       };
//     }

//     // If it's a string (legacy data or formatted string)
//     const strItem = String(item);
//     if (strItem.includes(' - Criteria: ')) {
//       const [name, criteria] = strItem.split(' - Criteria: ');
//       return { college_name: name.trim(), admission_criteria: criteria.trim() };
//     }

//     return { college_name: strItem, admission_criteria: '' };
//   });
// }

// function CertificateContent() {
//   const searchParams = useSearchParams();

//   const name = searchParams.get('name') || 'Career Seeker';
//   const career = searchParams.get('career') || '';
//   const score = searchParams.get('score') || '';
//   const image = searchParams.get('image') || 'https://www.lifepage.in/support/choices.jpg';
//   const profileid = searchParams.get('profileid') || '';
//   const fieldOfStudy = searchParams.get('fieldOfStudy') || '';

//   const [degree, setDegree] = useState<string>('');
//   const [indiaColleges, setIndiaColleges] = useState<CollegeItem[]>([]);
//   const [abroadColleges, setAbroadColleges] = useState<CollegeItem[]>([]);
//   const [loading, setLoading] = useState<boolean>(true);

//   const displayName =
//     name !== 'Career Seeker' && name.trim().length > 0 ? `${name} has` : 'You have';

//   useEffect(() => {
//     async function fetchCertificate() {
//       setLoading(true);
//       const payload: CertificatePayload = {};
//       if (profileid) {
//         payload.sessionid = profileid;
//       } else {
//         payload.career_name = fieldOfStudy;
//       }

//       try {
//         const res = await fetch(`${API_BASE}/GenerateCertificate`, {
//           method: 'POST',
//           headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
//           body: JSON.stringify(payload),
//         });
//         const result = await res.json();

//         if (result.success === 1) {
//           const certificateData: CertificateData = Array.isArray(result.data)
//             ? result.data[0]
//             : result.data;

//           const rawDegree = certificateData?.deegree_name;
//           const resolvedDegree = Array.isArray(rawDegree) ? rawDegree[0] : rawDegree;
//           setDegree(resolvedDegree || '');

//           setIndiaColleges(parseCollegeData(certificateData?.top_college_india));
//           setAbroadColleges(parseCollegeData(certificateData?.top_college_abroad));
//         }
//       } catch (err) {
//         console.error(err);
//       } finally {
//         setLoading(false);
//       }
//     }
//     fetchCertificate();
//   }, [profileid, fieldOfStudy]);

//   const downloadCertificate = () => {
//     import('html2canvas-pro').then(({ default: html2canvasPro }) => {
//       const element = document.getElementById('certificate');
//       if (!element) return;

//       html2canvasPro(element, {
//         scale: 2,
//         useCORS: true,
//         allowTaint: false,
//       }).then((canvas) => {
//         const link = document.createElement('a');
//         link.download = 'Career-Certificate.png';
//         link.href = canvas.toDataURL('image/png');
//         link.click();
//       });
//     });
//   };

//   return (
//     <div className="m-0 p-[15px] bg-white font-sans box-border">
//       <button
//         onClick={downloadCertificate}
//         className="my-[15px] mx-auto block bg-[#2196f3] text-white border-none py-3 px-6 cursor-pointer font-semibold shadow-sm rounded-lg hover:opacity-90 transition"
//       >
//         Download Summary
//       </button>

//       <div
//         id="certificate"
//         className="w-full max-w-[900px] min-h-[650px] my-0 mx-auto bg-white relative overflow-hidden shadow-2xl rounded-[20px] p-10 box-border text-center"
//         style={{ backgroundColor: '#ffffff' }}
//       >
//         <div className="relative z-[2]">
//           <div
//             className="w-[220px] h-[220px] rounded-full overflow-hidden relative border border-[#323232] mx-auto mb-4 shadow-sm"
//             style={{ backgroundColor: '#e5e7eb' }}
//           >
//             {/* Plain <img>: html2canvas captures this element for the certificate download */}
//             {/* eslint-disable-next-line @next/next/no-img-element */}
//             <img src={image} alt="Profile Avatar" className="w-full h-full object-cover" />
//             <div
//               className="rounded-lg absolute bottom-0 left-1/2 -translate-x-1/2 w-[213px] h-[51px] flex flex-col justify-between items-center py-1 text-white z-10"
//               style={{ backgroundColor: '#363636' }}
//             >
//               <span className="text-[10px] text-[#E46C09] font-semibold mt-1">www.lifepage.in/ai</span>
//               <div className="w-[136px] h-[1px]" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }} />
//               <span className="text-[12px] font-medium mb-1">{name} {score}</span>
//             </div>
//           </div>

//           <div className="text-gray-500 font-medium text-base sm:text-lg md:text-xl mt-[15px]">
//             {displayName} decided to get into
//           </div>
//           <div className="text-xl text-[#E46C09] font-semibold mt-[15px]">{career || 'Chosen Path'}</div>
//           <div className="text-gray-500 font-medium text-base sm:text-lg md:text-xl mt-[15px]">
//             To achieve this, you need to pursue
//           </div>
//           <div className="text-xl text-[#E46C09] font-semibold mt-[15px]">
//             {loading ? 'Analyzing degrees...' : degree || 'Recommended Specialization'}
//           </div>

//           <div className="grid grid-cols-1 md:grid-cols-2 gap-[30px] mt-10">
//             {/* Top Colleges in India */}
//             <div className="border-2 border-[#E46C09] rounded-[15px] p-5 text-left bg-gray-50/50" style={{ borderColor: '#E46C09' }}>
//               <h2 className="text-center text-[#E46C09] font-bold text-lg mb-4" style={{ color: '#E46C09' }}>
//                 Top Colleges in India
//               </h2>
//               {loading ? (
//                 <p className="text-center text-sm text-gray-400">Loading institutions...</p>
//               ) : (
//                 <ol className="m-0 pl-6 list-decimal space-y-3">
//                   {indiaColleges.map((college, idx) => (
//                     <li key={idx} className="text-[15px] text-gray-800 font-medium leading-snug">
//                       <span className="font-semibold text-gray-900">{college.college_name}</span>
//                       {college.admission_criteria ? (
//                         <p className="text-[13px] text-gray-600 font-normal mt-1 leading-relaxed">
//                           <span className="font-medium text-[#E46C09]">Criteria: </span>
//                           {college.admission_criteria}
//                         </p>
//                       ) : null}
//                     </li>
//                   ))}
//                 </ol>
//               )}
//             </div>

//             {/* Top Colleges Abroad */}
//             <div className="border-2 border-[#E46C09] rounded-[15px] p-5 text-left bg-gray-50/50" style={{ borderColor: '#E46C09' }}>
//               <h2 className="text-center text-[#E46C09] font-bold text-lg mb-4" style={{ color: '#E46C09' }}>
//                 Top Colleges Abroad
//               </h2>
//               {loading ? (
//                 <p className="text-center text-sm text-gray-400">Loading institutions...</p>
//               ) : (
//                 <ol className="m-0 pl-6 list-decimal space-y-3">
//                   {abroadColleges.map((college, idx) => (
//                     <li key={idx} className="text-[15px] text-gray-800 font-medium leading-snug">
//                       <span className="font-semibold text-gray-900">{college.college_name}</span>
//                       {college.admission_criteria ? (
//                         <p className="text-[17px] text-gray-600 font-normal mt-1 leading-relaxed">
//                           <span className="font-medium text-[#E46C09]">Criteria: </span>
//                           {college.admission_criteria}
//                         </p>
//                       ) : null}
//                     </li>
//                   ))}
//                 </ol>
//               )}
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

// export default function CareerCertificate() {
//   return (
//     <Suspense
//       fallback={
//         <div className="flex justify-center items-center min-h-screen font-sans text-gray-500 font-semibold animate-pulse">
//           Generating your Summary...
//         </div>
//       }
//     >
//       <CertificateContent />
//     </Suspense>
//   );
// }

'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { API_BASE } from '@/lib/api';
import { useAuth } from '../context/AuthContext';

// Colors are also set inline so html2canvas captures them reliably in the download
const BRAND = '#E46C09';
const BRAND_SOFT = '#fed7aa';
const BRAND_BG = '#fff7ed';
const DONE = '#16a34a';

type RoadmapType = 'education' | 'career';
const progressKey = (type: RoadmapType, stageKey: string) => `${type}:${stageKey}`;

interface EducationYear {
  age: number | string;
  level: string;
  focus: string;
  subjects: string[];
  actions: string[];
  exams: string[];
}

interface CareerStage {
  age_group: string;
  stage_title: string;
  role: string;
  milestones: string[];
}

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

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  /** Interactive extra under the title (progress count / login hint); left out of the download */
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="border-2 rounded-[15px] p-5 sm:p-6 text-left mt-[30px]"
      style={{ borderColor: BRAND, backgroundColor: '#fafafa' }}
    >
      <h2 className="text-center font-bold text-lg" style={{ color: BRAND }}>
        {title}
      </h2>
      {subtitle && (
        <div data-html2canvas-ignore className="mt-1 text-center text-[12.5px] text-gray-500">
          {subtitle}
        </div>
      )}
      <div className="mt-5">{children}</div>
    </div>
  );
}

/** "I've completed this stage" tick; hidden from the downloaded image */
function StageCheckbox({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      data-html2canvas-ignore
      className="ml-auto flex shrink-0 cursor-pointer select-none items-center gap-1.5 text-[12px] font-medium text-gray-600"
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 cursor-pointer"
        style={{ accentColor: DONE }}
      />
      {checked ? 'Completed' : 'Mark done'}
    </label>
  );
}

function CertificateContent() {
  const searchParams = useSearchParams();

  const name = searchParams.get('name') || 'Career Seeker';
  const career = searchParams.get('career') || '';
  const score = searchParams.get('score') || '';
  const image = searchParams.get('image') || 'https://www.lifepage.in/support/choices.jpg';
  const profileid = searchParams.get('profileid') || '';
  const fieldOfStudy = searchParams.get('fieldOfStudy') || '';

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

  const displayName =
    name !== 'Career Seeker' && name.trim().length > 0 ? `${name} has` : 'You have';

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

  const downloadCertificate = () => {
    import('html2canvas-pro').then(({ default: html2canvasPro }) => {
      const element = document.getElementById('certificate');
      if (!element) return;

      html2canvasPro(element, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
      }).then((canvas) => {
        const link = document.createElement('a');
        link.download = 'Career-Certificate.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
      });
    });
  };

  return (
    <div className="m-0 p-[15px] bg-white font-sans box-border">
      <button
        onClick={downloadCertificate}
        className="my-[15px] mx-auto block bg-[#2196f3] text-white border-none py-3 px-6 cursor-pointer font-semibold shadow-sm rounded-lg hover:opacity-90 transition"
      >
        Download Summary
      </button>

      <div
        id="certificate"
        className="w-full max-w-[900px] min-h-[650px] my-0 mx-auto bg-white relative overflow-hidden shadow-2xl rounded-[20px] p-5 sm:p-10 box-border text-center"
        style={{ backgroundColor: '#ffffff' }}
      >
        <div className="relative z-[2]">
          <div
            className="w-[220px] h-[220px] rounded-full overflow-hidden relative border border-[#323232] mx-auto mb-4 shadow-sm"
            style={{ backgroundColor: '#e5e7eb' }}
          >
            {/* Plain <img>: html2canvas captures this element for the certificate download */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="Profile Avatar" className="w-full h-full object-cover" />
            <div
              className="rounded-lg absolute bottom-0 left-1/2 -translate-x-1/2 w-[213px] h-[51px] flex flex-col justify-between items-center py-1 text-white z-10"
              style={{ backgroundColor: '#363636' }}
            >
              <span className="text-[10px] font-semibold mt-1" style={{ color: BRAND }}>
                www.lifepage.in/ai
              </span>
              <div className="w-[136px] h-[1px]" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }} />
              <span className="text-[12px] font-medium mb-1">{name} {score}</span>
            </div>
          </div>

          <div className="text-gray-500 font-medium text-base sm:text-lg md:text-xl mt-[15px]">
            {displayName} decided to get into
          </div>
          <div className="text-xl font-semibold mt-[15px]" style={{ color: BRAND }}>
            {career || 'Chosen Path'}
          </div>
          <div className="text-gray-500 font-medium text-base sm:text-lg md:text-xl mt-[15px]">
            To achieve this, you need to pursue
          </div>
          <div className="text-xl font-semibold mt-[15px]" style={{ color: BRAND }}>
            {loading ? 'Analyzing degrees...' : degree || 'Recommended Specialization'}
          </div>

          {/* Year-wise Educational Roadmap */}
          <SectionCard
            title="Year-wise Educational Roadmap"
            subtitle={progressSubtitle(educationDone, educationRoadmap.length)}
          >
            {loading ? (
              <p className="text-center text-sm text-gray-400">Building your education plan...</p>
            ) : educationRoadmap.length === 0 ? (
              <p className="text-center text-sm text-gray-400">Education roadmap unavailable.</p>
            ) : (
              <ol className="relative m-0 p-0 list-none">
                {educationRoadmap.map((year, idx) => {
                  const isLast = idx === educationRoadmap.length - 1;
                  const stageKey = String(year.age);
                  const done = canTrack && isDone('education', stageKey);
                  const isCurrent = idx === currentEducationIdx;
                  return (
                    <li key={`${year.age}-${idx}`} className="relative flex gap-3 sm:gap-4 pb-4">
                      {/* Timeline rail */}
                      {!isLast && (
                        <span
                          aria-hidden
                          className="absolute left-[23px] top-[48px] bottom-0 w-[2px]"
                          style={{ backgroundColor: BRAND_SOFT }}
                        />
                      )}

                      {/* Age bubble */}
                      <div
                        className="relative z-[1] shrink-0 w-12 h-12 rounded-full flex flex-col items-center justify-center text-white leading-none"
                        style={{ backgroundColor: done ? DONE : BRAND, color: '#ffffff' }}
                      >
                        <span className="text-[9px] font-medium opacity-90">AGE</span>
                        <span className="text-[16px] font-bold">{year.age}</span>
                      </div>

                      {/* Year card */}
                      <div
                        className="flex-1 min-w-0 rounded-[12px] border p-3 sm:p-4"
                        style={{
                          backgroundColor: '#ffffff',
                          borderColor: isCurrent ? BRAND : done ? '#bbf7d0' : BRAND_SOFT,
                          borderWidth: isCurrent ? 2 : 1,
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          {isCurrent && (
                            <span
                              data-html2canvas-ignore
                              className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                              style={{ backgroundColor: BRAND }}
                            >
                              You are here
                            </span>
                          )}
                          {year.level && (
                            <span
                              className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: BRAND_BG, color: BRAND }}
                            >
                              {year.level}
                            </span>
                          )}
                          <h3 className="text-[15px] font-semibold text-gray-900 leading-snug">
                            {year.focus}
                          </h3>
                          {canTrack && (
                            <StageCheckbox
                              checked={done}
                              disabled={savingKey === progressKey('education', stageKey)}
                              onChange={(on) => toggleStage('education', stageKey, on)}
                            />
                          )}
                        </div>

                        {year.subjects.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {year.subjects.map((subject, sIdx) => (
                              <span
                                key={sIdx}
                                className="inline-block rounded-md px-2 py-0.5 text-[11.5px] text-gray-700"
                                style={{ backgroundColor: '#f3f4f6' }}
                              >
                                {subject}
                              </span>
                            ))}
                          </div>
                        )}

                        {year.actions.length > 0 && (
                          <ul className="m-0 pl-5 list-disc space-y-1">
                            {year.actions.map((action, aIdx) => (
                              <li key={aIdx} className="text-[13px] text-gray-700 leading-relaxed">
                                {action}
                              </li>
                            ))}
                          </ul>
                        )}

                        {year.exams.length > 0 && (
                          <p className="text-[12.5px] text-gray-700 mt-2 leading-relaxed">
                            <span className="font-semibold" style={{ color: BRAND }}>
                              Exams:{' '}
                            </span>
                            {year.exams.join(', ')}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </SectionCard>

          {/* Short Career Roadmap */}
          <SectionCard title="Career Roadmap" subtitle={progressSubtitle(careerDone, careerRoadmap.length)}>
            {loading ? (
              <p className="text-center text-sm text-gray-400">Building your career roadmap...</p>
            ) : careerRoadmap.length === 0 ? (
              <p className="text-center text-sm text-gray-400">Career roadmap unavailable.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {careerRoadmap.map((stage, idx) => {
                  const done = canTrack && isDone('career', stage.age_group);
                  return (
                  <div
                    key={idx}
                    className="rounded-[12px] border p-4"
                    style={{ backgroundColor: '#ffffff', borderColor: done ? '#bbf7d0' : BRAND_SOFT }}
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="inline-block rounded-full px-3 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: done ? DONE : BRAND, color: '#ffffff' }}
                      >
                        Age {stage.age_group}
                      </span>
                      {canTrack && stage.age_group && (
                        <StageCheckbox
                          checked={done}
                          disabled={savingKey === progressKey('career', stage.age_group)}
                          onChange={(on) => toggleStage('career', stage.age_group, on)}
                        />
                      )}
                    </div>
                    <h3 className="text-[15px] font-semibold text-gray-900 leading-snug">
                      {stage.stage_title}
                    </h3>
                    {stage.role && (
                      <p className="text-[13px] font-medium mt-0.5" style={{ color: BRAND }}>
                        {stage.role}
                      </p>
                    )}
                    {stage.milestones.length > 0 && (
                      <ul className="m-0 mt-2 pl-5 list-disc space-y-1">
                        {stage.milestones.map((milestone, mIdx) => (
                          <li key={mIdx} className="text-[13px] text-gray-700 leading-relaxed">
                            {milestone}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

export default function CareerCertificate() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-screen font-sans text-gray-500 font-semibold animate-pulse">
          Generating your Summary...
        </div>
      }
    >
      <CertificateContent />
    </Suspense>
  );
}
