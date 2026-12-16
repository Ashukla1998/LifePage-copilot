'use client';

import React, { useState, useRef, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, Eye, EyeOff, KeyRound, LogIn, X } from 'lucide-react';
import { jakarta } from '@/lib/fonts';
import { useSearchParams } from 'next/navigation';
import { useTransitionRouter } from '@/components/PageTransition';
import {
  PhoneInput,
  defaultCountries,
  parseCountry,
} from 'react-international-phone';
import 'react-international-phone/style.css';
import Navbar from '../../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { extractLoginUser } from '@/lib/loginUser';
import { toast } from 'sonner';

// Shared look for the phone fields, matching the site's rounded, amber-focus inputs
const PHONE_INPUT_CLASS =
  '!h-12 !w-full !rounded-r-xl !border !border-gray-200 !bg-white !px-3 !text-sm !text-gray-900 !outline-none !transition focus:!border-[#C9822B] focus:!ring-4 focus:!ring-amber-100';
const PHONE_COUNTRY_BUTTON_CLASS =
  '!h-12 !rounded-l-xl !border !border-r-0 !border-gray-200 !bg-white !px-3';

function LoginContent() {
  const router = useTransitionRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  // Only allow same-site relative paths to avoid open redirects
  const redirectParam = searchParams.get('redirect') || '';
  const redirectTo =
    // No redirect asked for: go to the profile page (like the PHP site's user.php)
    redirectParam.startsWith('/') && !redirectParam.startsWith('//') ? redirectParam : '/profile';
  const [phone, setPhone] = useState<string>('');
  const [pinDigits, setPinDigits] = useState<string[]>(['', '', '', '']);
  const [showPin, setShowPin] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Forgot PIN Modal State
  const [isForgotModalOpen, setIsForgotModalOpen] = useState<boolean>(false);
  const [forgotPhone, setForgotPhone] = useState<string>('');
  const [forgotLoading, setForgotLoading] = useState<boolean>(false);
  const [forgotMessage, setForgotMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Handle individual digit input and auto-focus next box
  const handlePinDigitChange = (index: number, value: string) => {
    const sanitized = value.replace(/\D/g, '');
    if (!sanitized) {
      const updated = [...pinDigits];
      updated[index] = '';
      setPinDigits(updated);
      return;
    }

    const digit = sanitized.slice(-1);
    const updated = [...pinDigits];
    updated[index] = digit;
    setPinDigits(updated);

    if (index < 3 && digit) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  // Handle Backspace navigation
  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  // Handle Paste
  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pastedData) return;

    const updated = ['', '', '', ''];
    pastedData.split('').forEach((char, i) => {
      if (i < 4) updated[i] = char;
    });
    setPinDigits(updated);

    const targetFocusIndex = Math.min(pastedData.length, 3);
    pinInputRefs.current[targetFocusIndex]?.focus();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const fullPin = pinDigits.join('');

    let detectedCountryCode = '+91';
    let nationalNumber = phone.replace(/\D/g, '');

    const matchedCountry = defaultCountries
      .map((country) => parseCountry(country))
      .filter((c) => phone.startsWith(`+${c.dialCode}`))
      .sort((a, b) => b.dialCode.length - a.dialCode.length)[0];

    if (matchedCountry) {
      detectedCountryCode = `+${matchedCountry.dialCode}`;
      nationalNumber = phone.slice(matchedCountry.dialCode.length + 1).replace(/\D/g, '');
    }

    if (!nationalNumber || nationalNumber.trim().length < 6) {
      const msg = 'Please enter a valid mobile number.';
      toast.error(msg);
      return;
    }

    if (fullPin.length !== 4) {
      const msg = 'Please enter all 4 digits of your PIN.';
      toast.error(msg);
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          username: nationalNumber,
          password: fullPin,
          countrycode: detectedCountryCode,
        }),
      });

      const data = await res.json();

      // Only accept a real user (object or one-row array with a memberid)
      const userData = extractLoginUser(data);

      if (userData) {
        login(userData);
        toast.success('Login successful! Redirecting...');

        // Delay navigation briefly so user sees the toast, or let it persist via RootLayout
        setTimeout(() => {
          router.push(redirectTo);
        }, 800);
      } else if (data.success === 1) {
        // Success without a usable user record: don't store a broken session
        console.error('Login response missing user data:', data);
        toast.error('Login failed: unexpected response. Please try again.');
      } else {
        const msg = data.message || 'Login failed! Please check your credentials.';
        toast.error(msg);
      }
    } catch (err: unknown) {
      console.error('Login API error:', err);
      const msg = 'Error connecting to API. Please try again.';
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Forgot PIN Submit
  const handleForgotPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMessage(null);

    let nationalNumber = forgotPhone.replace(/\D/g, '');

    const matchedCountry = defaultCountries
      .map((country) => parseCountry(country))
      .filter((c) => forgotPhone.startsWith(`+${c.dialCode}`))
      .sort((a, b) => b.dialCode.length - a.dialCode.length)[0];

    if (matchedCountry) {
      nationalNumber = forgotPhone.slice(matchedCountry.dialCode.length + 1).replace(/\D/g, '');
    }

    if (!nationalNumber || nationalNumber.trim().length < 6) {
      setForgotMessage({ type: 'error', text: 'Please enter a valid mobile number.' });
      return;
    }

    setForgotLoading(true);

    try {
      const res = await fetch('https://www.lifepage.in/forgot_password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // The API reads `mobile_number` (as the PHP site sends it); `mobile` is ignored
        body: JSON.stringify({
          mobile_number: nationalNumber,
        }),
      });

      const data = await res.json();

      if (data.success === 1) {
        setForgotMessage({
          type: 'success',
          text: 'New Pass Code sent to your registered email address!',
        });
      } else {
        setForgotMessage({
          type: 'error',
          text: data.message || 'Failed to process request. Please try again.',
        });
      }
    } catch (err) {
      console.error('Forgot PIN error:', err);
      // Don't claim success when the request failed (this used to show a fake "sent" message)
      setForgotMessage({
        type: 'error',
        text: "We couldn't reach the server. Please check your connection and try again.",
      });
    } finally {
      setForgotLoading(false);
    }
  };

  const closeForgotModal = () => {
    setIsForgotModalOpen(false);
    setForgotPhone('');
    setForgotMessage(null);
  };

  // Forgot PIN modal: close on Escape, lock page scroll while open
  useEffect(() => {
    if (!isForgotModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsForgotModalOpen(false);
        setForgotPhone('');
        setForgotMessage(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isForgotModalOpen]);

  return (
    <div className="flex w-full flex-1 flex-col bg-[linear-gradient(180deg,#f4f7fb_0%,#f8f9fb_55%,#fbf8f4_100%)]">
      <Navbar />

      <main className={`flex w-full flex-1 items-center justify-center px-4 py-10 sm:py-16 ${jakarta.className}`}>
        <div className="w-full max-w-md rounded-3xl border border-gray-100 bg-white p-6 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.15)] sm:p-8">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fdf0dc] text-[#C9822B]">
              <LogIn className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-[-0.015em] text-[#111827]">
              Welcome <span className="text-[#C9822B]">back</span>!
            </h1>
            <p className="mt-1.5 text-sm text-gray-500">
              Sign in with your mobile number and 4-digit PIN
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="mt-7 flex flex-col gap-5 text-left">
            {/* International Phone Input */}
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-900">Mobile Number</label>
              <PhoneInput
                defaultCountry="in"
                value={phone}
                onChange={(phoneValue) => setPhone(phoneValue)}
                className="flex w-full"
                inputClassName={PHONE_INPUT_CLASS}
                inputProps={{ 'aria-label': 'Mobile number', autoComplete: 'tel' }}
                countrySelectorStyleProps={{ buttonClassName: PHONE_COUNTRY_BUTTON_CLASS }}
              />
            </div>

            {/* 4-Box PIN Input */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label id="pin-label" className="text-sm font-semibold text-gray-900">
                  4-Digit PIN
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-pressed={showPin}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                >
                  {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPin ? 'Hide' : 'Show'}
                </button>
              </div>

              {/* 4 Separate Pin Digit Boxes */}
              <div role="group" aria-labelledby="pin-label" className="flex justify-between gap-3">
                {pinDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      pinInputRefs.current[index] = el;
                    }}
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`PIN digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handlePinDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(index, e)}
                    onPaste={handlePinPaste}
                    className={`h-14 w-full min-w-0 rounded-xl border bg-white text-center text-xl font-bold text-gray-900 outline-none transition focus:border-[#C9822B] focus:ring-4 focus:ring-amber-100 ${
                      digit ? 'border-[#C9822B]/60 bg-[#fffaf3]' : 'border-gray-200'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-2 text-right">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="text-xs font-semibold text-[#C9822B] transition hover:text-[#b4721f] hover:underline"
                >
                  Forgot PIN?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="group flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-orange-600 hover:shadow-lg disabled:pointer-events-none disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3 text-xs font-medium text-gray-400">
            <span className="h-px flex-1 bg-gray-200" />
            or
            <span className="h-px flex-1 bg-gray-200" />
          </div>

          <Link
            href="/"
            className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-6 py-3 text-sm font-semibold text-gray-800 shadow-sm transition hover:border-gray-900 hover:bg-gray-900 hover:text-white"
          >
            <Compass className="h-4 w-4" />
            Explore Without Account
          </Link>

          <p className="mt-5 text-center text-xs text-gray-500">
            Don&apos;t have an account?{' '}
            {/* /register doesn't exist yet (it was a 404); swap back to a Link once it does */}
            <span className="font-semibold text-gray-900">Create Account</span>{' '}
            <span className="rounded-full bg-[#fdf0dc] px-2 py-0.5 text-[10px] font-semibold text-[#C9822B]">
              Coming soon
            </span>
          </p>
        </div>
      </main>

      {/* 🔹 Forgot PIN Modal */}
      {isForgotModalOpen && (
        <div
          className={`fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6 ${jakarta.className}`}
          onClick={closeForgotModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-pin-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <button
              type="button"
              onClick={closeForgotModal}
              aria-label="Close"
              className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fdf0dc] text-[#C9822B]">
              <KeyRound className="h-5 w-5" />
            </span>
            <h2 id="forgot-pin-title" className="mt-3 text-center text-lg font-bold text-gray-900">
              Forgot PIN
            </h2>
            <p className="mt-1 mb-5 text-center text-sm text-gray-500">
              Enter your registered mobile number to receive your PIN reset instructions.
            </p>

            {forgotMessage && (
              <div
                role={forgotMessage.type === 'error' ? 'alert' : 'status'}
                className={`mb-4 rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                  forgotMessage.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {forgotMessage.text}
              </div>
            )}

            <form onSubmit={handleForgotPinSubmit} className="flex flex-col gap-5 text-left">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-900">Mobile Number</label>
                <PhoneInput
                  defaultCountry="in"
                  value={forgotPhone}
                  onChange={(phoneValue) => setForgotPhone(phoneValue)}
                  className="flex w-full"
                  inputClassName={PHONE_INPUT_CLASS}
                  inputProps={{ 'aria-label': 'Registered mobile number', autoComplete: 'tel' }}
                  countrySelectorStyleProps={{ buttonClassName: PHONE_COUNTRY_BUTTON_CLASS }}
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeForgotModal}
                  className="flex-1 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:border-gray-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="flex-1 rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-orange-600 disabled:opacity-60"
                >
                  {forgotLoading ? 'Sending…' : 'Send PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx global>{`
        .react-international-phone-country-selector-dropdown {
          z-index: 99999 !important;
          color: #111827;
        }
      `}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-3 bg-[#f6f8fb] text-sm font-medium text-gray-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#C9822B] border-t-transparent" />
          Loading…
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}