'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { BarChart3, Briefcase, Building2, ChevronRight, LogOut, Mail, MapPin, Phone, Wallet, type LucideIcon } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { useTransitionRouter } from '@/components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { jakarta } from '@/lib/fonts';

const isHttpUrl = (value?: string) => !!value && /^https?:\/\//i.test(value);

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value?: string }) {
  if (!value?.trim()) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl bg-[#fbf6ec] px-4 py-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#C9822B]" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
        <p className="break-words text-sm font-medium text-gray-900">{value}</p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { isAuthReady, isLoggedIn, user, logout } = useAuth();
  const router = useTransitionRouter();

  // Logged-out visitors go to login and come back here afterwards
  useEffect(() => {
    if (isAuthReady && !isLoggedIn) router.replace('/login?redirect=/profile');
  }, [isAuthReady, isLoggedIn, router]);

  const handleLogout = () => {
    logout();
    toast.success('You have been logged out.');
    router.push('/login');
  };

  if (!isAuthReady || !isLoggedIn || !user) {
    return (
      <div className="flex flex-1 flex-col bg-[#fbf6ec]">
        <Navbar />
        <p className="m-auto animate-pulse py-20 text-sm font-semibold text-gray-500">Loading your profile...</p>
      </div>
    );
  }

  const initials = (user.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const balance = Number(user.balance_net ?? 0);

  return (
    <div className="flex w-full flex-1 flex-col bg-[#fbf6ec]">
      <Navbar />

      <main className={`mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:py-10 ${jakarta.className}`}>
        {/* Account details */}
        <section className="rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(17,24,39,0.06)] sm:p-8">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            {isHttpUrl(user.profilepic) ? (
              // Plain <img>: profile pictures can come from hosts not listed in next.config images
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.profilepic}
                alt={user.name}
                className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-[#fdf0dc]"
              />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#fdf0dc] text-2xl font-bold text-[#C9822B]">
                {initials}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Welcome, {user.name || 'there'}!</h1>
              {user.intro?.trim() && <p className="mt-1 text-sm leading-relaxed text-gray-600">{user.intro}</p>}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex shrink-0 items-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-red-600"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailRow icon={Mail} label="Email" value={user.email} />
            <DetailRow icon={Phone} label="Phone" value={user.phone} />
            <DetailRow icon={MapPin} label="City" value={user.city} />
            <DetailRow icon={Briefcase} label="Designation" value={user.designation} />
            <DetailRow icon={Building2} label="Organisation" value={user.organisation} />
            <DetailRow
              icon={Wallet}
              label="Balance"
              value={`₹${(Number.isFinite(balance) ? balance : 0).toLocaleString('en-IN')}`}
            />
          </div>
        </section>

        {/* Reports moved to their own page */}
        <Link
          href="/my-dream-index-report"
          className="group mt-6 flex items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(17,24,39,0.06)] transition hover:shadow-[0_10px_34px_rgba(17,24,39,0.1)] sm:p-6"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fdf0dc] text-[#C9822B]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-bold text-gray-900">My Dream Index Report</span>
              <span className="block text-sm text-gray-500">See your scores for the careers you&apos;ve explored</span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </main>
    </div>
  );
}
