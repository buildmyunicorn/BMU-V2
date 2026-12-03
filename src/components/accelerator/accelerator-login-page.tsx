'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { CohortPublicBrand } from '@/app/actions/cohort-staff-auth';
import {
  activateStaffAccountWithPasswordAction,
  loginCohortStaffWithPasswordAction,
  requestStaffMagicLinkAction,
  verifyStaffInviteTokenAction,
} from '@/app/actions/cohort-staff-auth';

interface AcceleratorLoginPageProps {
  cohort: CohortPublicBrand;
  token?: string;
}

export function AcceleratorLoginPage({
  cohort,
  token,
}: AcceleratorLoginPageProps) {
  const router = useRouter();

  const [isVerifyingToken, setIsVerifyingToken] = useState(Boolean(token));
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [verifiedStaff, setVerifiedStaff] = useState<{
    id: string;
    email: string;
    name: string | null;
    role: 'DIRECTOR' | 'MENTOR';
  } | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [isRequestingMagicLink, setIsRequestingMagicLink] = useState(false);
  const [showForgotLink, setShowForgotLink] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function checkToken() {
      if (!token) {
        setIsVerifyingToken(false);
        return;
      }
      try {
        const res = await verifyStaffInviteTokenAction(token, cohort.id);
        if (!isMounted) return;
        if (res.ok && res.staff) {
          setVerifiedStaff(res.staff);
          setEmail(res.staff.email);
        } else {
          setTokenError(
            res.error ||
              'This invitation or magic link has expired or is invalid.'
          );
        }
      } catch {
        if (isMounted) {
          setTokenError('Failed to verify token. Please try again.');
        }
      } finally {
        if (isMounted) {
          setIsVerifyingToken(false);
        }
      }
    }
    void checkToken();
    return () => {
      isMounted = false;
    };
  }, [token, cohort.id]);

  function resolveSafeRedirect(cohortId: string) {
    const nextParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('next')
        : null;
    if (
      nextParam &&
      (nextParam.startsWith('/canvas/') ||
        nextParam.startsWith('/shootout/')) &&
      !nextParam.startsWith('//')
    ) {
      return nextParam;
    }
    return `/cohort-portal/${encodeURIComponent(cohortId)}`;
  }

  async function handleActivateWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!token) {
      setFormError('Missing invite token.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match. Please verify.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await activateStaffAccountWithPasswordAction({
        token,
        cohortIdOrCode: cohort.id,
        password,
      });
      if (!res.ok) {
        setFormError(res.error || 'Failed to activate account.');
        setIsSubmitting(false);
        return;
      }
      router.replace(resolveSafeRedirect(res.cohortId || cohort.id));
    } catch {
      setFormError('An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (!password) {
      setFormError('Please enter your password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await loginCohortStaffWithPasswordAction({
        cohortIdOrCode: cohort.id,
        email: cleanEmail,
        password,
      });
      if (!res.ok) {
        setFormError(res.error || 'Invalid credentials.');
        setIsSubmitting(false);
        return;
      }
      router.replace(resolveSafeRedirect(res.cohortId || cohort.id));
    } catch {
      setFormError('An unexpected error occurred during sign-in.');
      setIsSubmitting(false);
    }
  }

  async function handleRequestMagicLink() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFormError('Please enter your work email to receive a magic link.');
      return;
    }
    setIsRequestingMagicLink(true);
    setFormError(null);
    try {
      const res = await requestStaffMagicLinkAction({
        cohortIdOrCode: cohort.id,
        email: cleanEmail,
      });
      if (res.ok) {
        setMagicLinkSent(true);
      }
    } catch {
      setFormError('Could not send magic link. Please try again.');
    } finally {
      setIsRequestingMagicLink(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10 font-sans text-slate-900">
      <div className="w-full max-w-[440px] space-y-6">
        {/* Institutional Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white">
            {cohort.partnerLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cohort.partnerLogoUrl}
                alt={cohort.organizationName}
                className="h-8 w-8 object-contain"
              />
            ) : (
              <Building2 className="h-6 w-6 text-emerald-700" />
            )}
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-3 w-3" />
            Director &amp; Mentor Portal
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900">
            {cohort.name}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {cohort.organizationName}
          </p>
        </div>

        {/* Main White Focus Auth Card */}
        <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          {isVerifyingToken ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
              <p className="mt-3 text-sm font-medium text-slate-700">
                Verifying your staff invitation…
              </p>
            </div>
          ) : magicLinkSent ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Check your work inbox
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  If <strong>{email}</strong> is registered as a Director or
                  Mentor on <strong>{cohort.name}</strong>, we’ve sent a
                  one-click sign-in link.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMagicLinkSent(false);
                  setShowForgotLink(false);
                }}
                className="w-full rounded-xl border border-line bg-surface py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70"
              >
                Back to password sign-in
              </button>
            </div>
          ) : verifiedStaff && token ? (
            /* INVITE ACTIVATION FORM */
            <form onSubmit={handleActivateWithPassword} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Activate your{' '}
                  {verifiedStaff.role === 'DIRECTOR' ? 'Director' : 'Mentor'}{' '}
                  account
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Welcome{verifiedStaff.name ? `, ${verifiedStaff.name}` : ''}.
                  Choose a password for <strong>{verifiedStaff.email}</strong>{' '}
                  to enter the Cohort Command Center.
                </p>
              </div>

              {formError ? (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Create password (min. 8 characters)
                </span>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-10 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Confirm password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>Activate &amp; Open Cohort Portal</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            /* STANDARD DIRECTOR / MENTOR SIGN-IN */
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Staff sign in
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Sign in with your authorized program director or mentor
                  account.
                </p>
              </div>

              {tokenError ? (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{tokenError}</span>
                </div>
              ) : null}

              {formError ? (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <label className="block text-xs">
                <span className="font-medium text-slate-700">Work email</span>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="director@organisation.ie"
                    className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                </div>
              </label>

              <label className="block text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">Password</span>
                  <button
                    type="button"
                    onClick={() => setShowForgotLink((v) => !v)}
                    className="font-medium text-emerald-800 hover:underline"
                  >
                    Email me a magic link
                  </button>
                </div>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={!showForgotLink}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-10 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              {showForgotLink ? (
                <div className="rounded-xl border border-line bg-surface p-3.5 text-xs space-y-2.5">
                  <p className="text-slate-600">
                    Enter your work email above and we’ll send a one-click login
                    link.
                  </p>
                  <button
                    type="button"
                    disabled={isRequestingMagicLink}
                    onClick={handleRequestMagicLink}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {isRequestingMagicLink ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Send magic login link
                  </button>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>Sign In to Cohort Portal</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        {/* Clean Footer Links */}
        <div className="flex items-center justify-between px-1 text-xs text-slate-500">
          <Link href="/login" className="hover:text-slate-900 hover:underline">
            Founder sign in →
          </Link>
          <Link
            href="/cohort-portal/demo"
            className="font-medium text-emerald-800 hover:underline"
          >
            Preview demo portal
          </Link>
        </div>
      </div>
    </div>
  );
}
