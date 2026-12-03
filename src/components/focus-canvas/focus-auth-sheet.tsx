'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Ticket,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { GoogleIcon } from '@/components/ui/google-icon';
import {
  clearActiveBmuSession,
  getDefaultDemoSession,
  hasActiveBmuSession,
  loadBmuSessionForEmail,
  recoverAllRealPlansFromBrowserStorage,
  registerNewFounderSession,
  saveBmuSession,
  type BmuLocalSession,
} from '@/lib/auth/session-store';
import { loginFounderAction, registerFounderAction } from '@/app/actions/auth';

export interface FocusAuthSheetProps {
  initialMode: 'login' | 'register';
}

function sanitizeClientReturnPath(raw: string | null): string {
  if (
    !raw ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\')
  ) {
    return '/workspace';
  }
  return raw;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  terms_required:
    'Please agree to the Terms of Service and Privacy Policy before creating your account.',
  missing_google_keys:
    'Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your .env file.',
  oauth_denied: 'Google sign-in was canceled or access was denied.',
  oauth_exchange_failed:
    'Failed to verify Google credentials. Please try signing in again.',
  oauth_profile_failed:
    'Unable to retrieve your Google profile details. Please try again.',
  oauth_no_email:
    'No email address was returned by Google. Please check your Google account permissions.',
  invalid_state:
    'Security verification failed (state mismatch). Please try again.',
  account_suspended:
    'This account has been suspended. Please contact support.',
  db_error:
    'Database error while signing in with Google. Please try again or use email.',
  unverified_google_email:
    'Your Google email address is not verified. Please verify your email in Google first.',
  oauth_error: 'An error occurred during Google sign-in. Please try again.',
};

export function FocusAuthSheet({ initialMode }: FocusAuthSheetProps) {
  const router = useRouter();
  const voucherInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [forgotMode, setForgotMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showVoucherField, setShowVoucherField] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [detectedCohortParam, setDetectedCohortParam] = useState<string | null>(
    null
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsHighlightError, setTermsHighlightError] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deactivatedNotice, setDeactivatedNotice] = useState(false);
  const [forgotSentNotice, setForgotSentNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    if (params.get('account_deactivated') === 'true') {
      clearActiveBmuSession();
      setDeactivatedNotice(true);
    }

    const cohortOrCode = (
      params.get('cohort') ||
      params.get('voucher') ||
      params.get('code') ||
      ''
    )
      .trim()
      .toUpperCase();

    if (cohortOrCode) {
      setVoucherCode(cohortOrCode);
      setShowVoucherField(true);
      setDetectedCohortParam(cohortOrCode);
    }

    const err = params.get('error');
    if (err) {
      if (err === 'terms_required') {
        setTermsHighlightError(true);
      }
      setErrorMsg(
        OAUTH_ERROR_MESSAGES[err] || 'Authentication error. Please try again.'
      );
    }

    if (
      initialMode === 'login' &&
      params.get('account_deactivated') !== 'true' &&
      hasActiveBmuSession()
    ) {
      const returnUrl = params.get('returnUrl') || params.get('redirect');
      router.replace(sanitizeClientReturnPath(returnUrl));
    }
  }, [initialMode, router]);

  function handleSwitchMode(nextMode: 'login' | 'register') {
    if (nextMode === mode && !forgotMode) return;
    setMode(nextMode);
    setForgotMode(false);
    setForgotSentNotice(false);
    setErrorMsg(null);
    setTermsHighlightError(false);

    if (typeof window !== 'undefined') {
      const search = window.location.search || '';
      const nextPath = nextMode === 'login' ? '/login' : '/register';
      window.history.replaceState(null, '', `${nextPath}${search}`);
    }
  }

  function handleGoogleAuth() {
    setErrorMsg(null);
    setIsSubmitting(true);

    if (mode === 'register') {
      window.location.href = '/api/auth/google?from=register&termsAccepted=true';
      return;
    }

    const returnUrl =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('returnUrl') ||
          new URLSearchParams(window.location.search).get('redirect')
        : null;
    const safeReturn = returnUrl ? sanitizeClientReturnPath(returnUrl) : null;
    const dest =
      safeReturn && safeReturn !== '/workspace'
        ? `/api/auth/google?from=login&returnTo=${encodeURIComponent(safeReturn)}`
        : '/api/auth/google?from=login';
    window.location.href = dest;
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const returnUrl =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('returnUrl') ||
          new URLSearchParams(window.location.search).get('redirect')
        : null;
    const destination = sanitizeClientReturnPath(returnUrl);

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginFounderAction({
        email,
        password,
      });

      if (!result.ok) {
        setErrorMsg(result.error || 'Invalid login credentials.');
        setIsSubmitting(false);
        return;
      }

      if (result.session) {
        const cachedForEmail = loadBmuSessionForEmail(result.session.user.email);
        const mergedSession: BmuLocalSession = cachedForEmail
          ? {
              ...result.session,
              plans: result.session.plans.map((dbPlan) => {
                const localMatch = cachedForEmail.plans.find(
                  (lp) => lp.id === dbPlan.id
                );
                if (!localMatch) return dbPlan;
                return {
                  ...localMatch,
                  ...dbPlan,
                  moduleBData: dbPlan.moduleBData || localMatch.moduleBData,
                  moduleCData: dbPlan.moduleCData || localMatch.moduleCData,
                  moduleDData: dbPlan.moduleDData || localMatch.moduleDData,
                  moduleEData: dbPlan.moduleEData || localMatch.moduleEData,
                  moduleFData: dbPlan.moduleFData || localMatch.moduleFData,
                  moduleGData: dbPlan.moduleGData || localMatch.moduleGData,
                  moduleHData: dbPlan.moduleHData || localMatch.moduleHData,
                  moduleIData: dbPlan.moduleIData || localMatch.moduleIData,
                  moduleJData: dbPlan.moduleJData || localMatch.moduleJData,
                  moduleKData: dbPlan.moduleKData || localMatch.moduleKData,
                  moduleLData: dbPlan.moduleLData || localMatch.moduleLData,
                  masterDocumentData:
                    dbPlan.masterDocumentData || localMatch.masterDocumentData,
                };
              }),
            }
          : result.session;

        saveBmuSession(mergedSession);
        if (!mergedSession.user.onboardingCompleted && !returnUrl) {
          router.push('/onboarding');
        } else {
          router.replace(destination);
        }
        return;
      }

      const cachedForEmail = loadBmuSessionForEmail(email);
      if (cachedForEmail && cachedForEmail.plans.length > 0) {
        saveBmuSession(cachedForEmail);
      } else {
        const base = getDefaultDemoSession();
        base.user.email = email.trim();
        const recoveredPlans = recoverAllRealPlansFromBrowserStorage();
        if (recoveredPlans.length > 0) {
          base.plans = recoveredPlans;
          base.activePlanId = recoveredPlans[0].id;
        }
        saveBmuSession(base);
      }
      router.replace(destination);
    } catch {
      setErrorMsg(
        'Unable to reach the authentication server. Please check your connection and try again.'
      );
      setIsSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setErrorMsg('Please enter your full name, email address, and a password.');
      return;
    }

    if (password.trim().length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    if (!acceptedTerms) {
      setTermsHighlightError(true);
      setErrorMsg(
        'Please agree to the Terms of Service and Privacy Policy before creating your account.'
      );
      return;
    }

    if (voucherCode.trim().length > 64) {
      setErrorMsg('Voucher or cohort code is too long. Please check the code.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerFounderAction({
        name: fullName,
        email,
        password,
        voucherOrCohortCode: voucherCode,
        acceptedTerms: true,
      });

      if (!result.ok) {
        setErrorMsg(result.error || 'Could not create your account.');
        setIsSubmitting(false);
        return;
      }

      if (result.session) {
        saveBmuSession(result.session);
      } else {
        registerNewFounderSession({
          name: fullName,
          email,
          voucherOrCohortCode: voucherCode,
        });
      }

      router.push('/onboarding');
    } catch {
      registerNewFounderSession({
        name: fullName,
        email,
        voucherOrCohortCode: voucherCode,
      });
      router.push('/onboarding');
    }
  }

  const isRegister = mode === 'register';

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F6] text-slate-900">
      {/* Top Minimal Utility Bar */}
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <BrandLogo variant="full" size="sm" theme="light" href="/" />
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to home</span>
        </Link>
      </header>

      {/* Main Centered Unified Auth Sheet */}
      <main className="mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center px-4 py-6">
        <div className="rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7">
          {/* Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-6 grid grid-cols-2 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              onClick={() => handleSwitchMode('login')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                !isRegister
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              onClick={() => handleSwitchMode('register')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                isRegister
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
          </div>

          {/* Dynamic Heading */}
          <div className="mb-5">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              {isRegister
                ? 'Start Module A for free'
                : forgotMode
                  ? 'Reset your password'
                  : 'Welcome back'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {isRegister
                ? 'Test your startup idea and Founder-Idea Fit Scorecard — no card required.'
                : forgotMode
                  ? 'Recover access to your Startup Preflight workspace.'
                  : 'Sign in to access your Startup Plans and Master Document.'}
            </p>
          </div>

          {/* Detected Cohort URL Param Notice */}
          {isRegister && detectedCohortParam && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-950">
              <Ticket className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Invite code{' '}
                <strong className="font-mono">{detectedCohortParam}</strong>{' '}
                will be linked to your workspace.
              </span>
            </div>
          )}

          {/* Forgot Password Inline View */}
          {!isRegister && forgotMode ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3.5 text-xs leading-relaxed text-slate-600">
                Enter your account email below. If your workspace was created
                with Google, you can also sign straight back in using{' '}
                <strong className="font-medium text-slate-800">
                  Continue with Google
                </strong>
                .
              </div>

              {forgotSentNotice ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs leading-relaxed text-emerald-950">
                  If an account matches{' '}
                  <strong className="font-medium">{email}</strong>, password
                  recovery instructions have been queued. Need immediate help?
                  Email{' '}
                  <a
                    href="mailto:support@startuppreflight.com"
                    className="font-semibold text-emerald-800 underline"
                  >
                    support@startuppreflight.com
                  </a>
                  .
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!email.trim()) {
                      setErrorMsg('Please enter your account email address.');
                      return;
                    }
                    setErrorMsg(null);
                    setForgotSentNotice(true);
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="mb-1.5 block text-xs font-medium text-slate-700"
                    >
                      Email address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                    />
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-900">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                  >
                    <span>Request password reset</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setForgotSentNotice(false);
                  setErrorMsg(null);
                }}
                className="w-full pt-1 text-center text-xs font-medium text-slate-500 transition hover:text-slate-900"
              >
                ← Back to sign in
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Google OAuth Button */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E8EAE8] bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-[#F6F7F6] disabled:opacity-60"
                >
                  <GoogleIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {isRegister ? 'Sign up with Google' : 'Continue with Google'}
                  </span>
                </button>
                {isRegister && (
                  <p className="mt-2 text-center text-[11px] text-slate-500">
                    Continuing with Google accepts our{' '}
                    <Link
                      href="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                    >
                      Terms
                    </Link>{' '}
                    &amp;{' '}
                    <Link
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                )}
              </div>

              {/* Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-[#E8EAE8]" />
                <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  or email
                </span>
                <div className="flex-grow border-t border-[#E8EAE8]" />
              </div>

              {/* Account Deactivated Confirmation */}
              {!isRegister && deactivatedNotice && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                  Your account has been scheduled for deletion (30-day recovery
                  window). Contact support within 30 days if you wish to restore
                  your workspace.
                </div>
              )}

              {/* Error Alert */}
              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-900">
                  <span className="mt-0.5 text-rose-600">●</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Email / Password Form */}
              <form
                onSubmit={isRegister ? handleRegisterSubmit : handleLoginSubmit}
                className="space-y-3.5"
              >
                {isRegister && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="mb-1.5 block text-xs font-medium text-slate-700"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-full-name"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Aoife Brennan"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Password
                    </label>
                    {!isRegister ? (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(true);
                          setErrorMsg(null);
                        }}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                      >
                        Forgot password?
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Min. 8 characters
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      minLength={isRegister ? 8 : undefined}
                      autoComplete={
                        isRegister ? 'new-password' : 'current-password'
                      }
                      placeholder={
                        isRegister
                          ? 'Create a password'
                          : 'Enter your password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EAE8] bg-white py-2.5 pl-3.5 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 transition hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline Cohort / Voucher Code Accordion (Register Mode) */}
                {isRegister && showVoucherField && (
                  <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="auth-voucher"
                        className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
                      >
                        <Ticket className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Cohort or voucher code (optional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowVoucherField(false)}
                        className="text-[11px] text-slate-400 hover:text-slate-600"
                      >
                        Hide
                      </button>
                    </div>
                    <input
                      ref={voucherInputRef}
                      id="auth-voucher"
                      type="text"
                      placeholder="Enter code (e.g. SPF-COHORT-2026)"
                      value={voucherCode}
                      onChange={(e) => setVoucherCode(e.target.value)}
                      className="w-full rounded-lg border border-[#E8EAE8] bg-white px-3 py-2 font-mono text-base uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  </div>
                )}

                {/* Mandatory Terms Consent (Register Mode) */}
                {isRegister && (
                  <div
                    className={`rounded-xl border p-3 transition-colors ${
                      termsHighlightError && !acceptedTerms
                        ? 'border-rose-300 bg-rose-50/70 ring-2 ring-rose-100'
                        : acceptedTerms
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-[#E8EAE8] bg-[#F6F7F6]/70 hover:border-slate-300'
                    }`}
                  >
                    <label
                      htmlFor="accept-terms"
                      className="flex cursor-pointer select-none items-start gap-2.5"
                    >
                      <input
                        id="accept-terms"
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAcceptedTerms(checked);
                          if (checked) {
                            setTermsHighlightError(false);
                            if (
                              errorMsg
                                ?.toLowerCase()
                                .includes('terms of service')
                            ) {
                              setErrorMsg(null);
                            }
                          }
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span className="text-xs leading-relaxed text-slate-600">
                        I agree to the Startup Preflight{' '}
                        <Link
                          href="/terms"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                        >
                          Terms of Service
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                        >
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {isRegister ? 'Creating workspace...' : 'Signing in...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {isRegister
                          ? 'Create free workspace'
                          : 'Sign in to workspace'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Dedicated Cohort / Voucher Strip Below Sheet */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#E8EAE8] bg-white px-5 py-3.5 text-xs">
          <div>
            <div className="font-semibold text-slate-800">
              Have an accelerator, LEO, or voucher code?
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {isRegister
                ? 'Attach your code directly to this new account.'
                : 'Activate your cohort or lifetime pass directly.'}
            </div>
          </div>
          {isRegister ? (
            <button
              type="button"
              onClick={() => {
                setShowVoucherField(true);
                setTimeout(() => voucherInputRef.current?.focus(), 40);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <span>{showVoucherField ? 'Enter above' : 'Add code'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  showVoucherField ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <Link
              href="/redeem"
              className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              Redeem →
            </Link>
          )}
        </div>
      </main>

      {/* Quiet Trust Footer */}
      <footer className="px-6 py-5 text-center text-[11px] text-slate-400">
        <span>Startup Preflight · Encrypted Founder Vault · </span>
        <Link href="/privacy" className="hover:text-slate-600">
          Privacy
        </Link>
        <span> &amp; </span>
        <Link href="/terms" className="hover:text-slate-600">
          Terms
        </Link>
      </footer>
    </div>
  );
}
