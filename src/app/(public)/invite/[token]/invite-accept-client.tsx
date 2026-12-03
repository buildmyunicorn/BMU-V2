'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { GoogleIcon } from '@/components/ui/google-icon';
import {
  acceptCofounderInviteAction,
  type PublicInviteInspection,
} from '@/app/actions/collaborators';
import {
  loginFounderAction,
  logoutFounderAction,
  registerFounderAction,
} from '@/app/actions/auth';
import { clearActiveBmuSession } from '@/lib/auth/session-store';

export function InviteAcceptClient({
  token,
  details,
  autoAccept = false,
}: {
  token: string;
  details: PublicInviteInspection;
  autoAccept?: boolean;
}) {
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(details.invitedEmail || '');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedPlanTitle, setAcceptedPlanTitle] = useState<string | null>(
    null
  );

  const handleAcceptNow = useCallback(async () => {
    setIsSubmitting(true);
    setError(null);
    const res = await acceptCofounderInviteAction(token);
    if (!res.ok) {
      setIsSubmitting(false);
      setError(res.error || 'Could not accept this invitation.');
      return;
    }
    setAcceptedPlanTitle(res.planTitle || details.planTitle || 'your venture');
    clearActiveBmuSession();
    window.location.href = res.planId
      ? `/workspace?planId=${encodeURIComponent(res.planId)}`
      : '/workspace';
  }, [token, details.planTitle]);

  // If returning from Google OAuth with ?autoAccept=1 and already signed in, accept immediately
  useEffect(() => {
    if (autoAccept && details.status === 'VALID' && details.isSignedIn) {
      void handleAcceptNow();
    }
  }, [autoAccept, details.status, details.isSignedIn, handleAcceptNow]);

  const handleAuthAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (authTab === 'register') {
      if (!acceptedTerms) {
        setIsSubmitting(false);
        setError('Please accept the Terms of Service and Privacy Policy.');
        return;
      }
      const regRes = await registerFounderAction({
        name: name.trim(),
        email: email.trim(),
        password,
        acceptedTerms: true,
      });
      if (!regRes.ok) {
        setIsSubmitting(false);
        setError(regRes.error || 'Could not create your account.');
        return;
      }
    } else {
      const loginRes = await loginFounderAction({
        email: email.trim(),
        password,
      });
      if (!loginRes.ok) {
        setIsSubmitting(false);
        setError(loginRes.error || 'Invalid email or password.');
        return;
      }
    }

    await handleAcceptNow();
  };

  const handleSwitchAccount = async () => {
    await logoutFounderAction();
    clearActiveBmuSession();
    window.location.reload();
  };

  const googleAuthHref = `/api/auth/google?from=${authTab}&termsAccepted=true&returnTo=${encodeURIComponent(
    `/invite/${token}?autoAccept=1`
  )}`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-slate-900">
      <div className="mb-8">
        <Link href="/">
          <BrandLogo />
        </Link>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {acceptedPlanTitle ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              You&rsquo;re in!
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Opening <strong>{acceptedPlanTitle}</strong> dashboard...
            </p>
          </div>
        ) : details.status === 'INVALID' ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">
              Invite link not found
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              This invitation link is invalid or has been revoked by the venture
              owner. Ask your co-founder to send a fresh invite.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Back to Startup Preflight
            </Link>
          </div>
        ) : details.status === 'EXPIRED' ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Clock className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">
              This invite has expired
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your invite from <strong>{details.inviterName}</strong> to join{' '}
              <strong>{details.planTitle}</strong> has expired. Ask them to click{' '}
              <strong>Resend</strong> in Team &amp; Invites for a fresh link.
            </p>
          </div>
        ) : details.status === 'ALREADY_ACCEPTED' ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">
              Invite already accepted
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              This single-use link for <strong>{details.planTitle}</strong> has
              already been used.
            </p>
            <Link
              href="/workspace"
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Open Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Valid Invite Header */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Users className="h-3 w-3" />
              Co-Founder Invitation
            </div>

            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900">
              Join {details.planTitle}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              <strong>{details.inviterName}</strong> invited you to collaborate
              with full edit access on Startup Preflight.
            </p>

            {details.inviteNote ? (
              <div className="mt-4 rounded-xl border-l-2 border-emerald-700 bg-slate-50 px-3.5 py-2.5 text-xs italic text-slate-700">
                &ldquo;{details.inviteNote}&rdquo;
              </div>
            ) : null}

            {details.isSignedIn ? (
              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  Signed in as{' '}
                  <strong className="text-slate-900">
                    {details.currentUserName || details.currentUserEmail}
                  </strong>
                  {details.currentUserName && details.currentUserEmail
                    ? ` (${details.currentUserEmail})`
                    : ''}
                </div>

                {error ? (
                  <p className="text-xs font-medium text-rose-700">{error}</p>
                ) : null}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleAcceptNow()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Joining workspace...'
                    : 'Accept & Open Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Use a different account
                </button>
              </div>
            ) : (
              <div className="mt-6">
                {/* Google OAuth shortcut */}
                <a
                  href={googleAuthHref}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  <GoogleIcon className="h-4 w-4" />
                  Continue with Google
                </a>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    or use email
                  </span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                {/* Register / Sign In Toggle */}
                <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setError(null);
                    }}
                    className={`rounded-md py-1.5 transition ${
                      authTab === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setError(null);
                    }}
                    className={`rounded-md py-1.5 transition ${
                      authTab === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                <form onSubmit={handleAuthAndAccept} className="mt-4 space-y-3.5">
                  {authTab === 'register' ? (
                    <div>
                      <label
                        htmlFor="invite-name"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Full name
                      </label>
                      <input
                        id="invite-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Murphy"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                      />
                    </div>
                  ) : null}

                  <div>
                    <label
                      htmlFor="invite-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email address{' '}
                      <span className="font-normal text-slate-400">
                        (use any email you prefer)
                      </span>
                    </label>
                    <input
                      id="invite-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="invite-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <input
                      id="invite-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authTab === 'register'
                          ? 'At least 8 characters'
                          : 'Enter your password'
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                    />
                  </div>

                  {authTab === 'register' ? (
                    <label className="flex items-start gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span>
                        I agree to the{' '}
                        <Link
                          href="/terms"
                          target="_blank"
                          className="font-medium text-emerald-800 underline"
                        >
                          Terms
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/privacy"
                          target="_blank"
                          className="font-medium text-emerald-800 underline"
                        >
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
                  ) : null}

                  {error ? (
                    <p className="text-xs font-medium text-rose-700">{error}</p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {isSubmitting
                      ? 'Joining workspace...'
                      : authTab === 'register'
                        ? 'Create Account & Join Venture'
                        : 'Sign In & Join Venture'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  No payment required — covered by your co-founder&rsquo;s
                  program.
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
