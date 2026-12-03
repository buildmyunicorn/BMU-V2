'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import {
  calculateAppSumoTierLimits,
  calculatePassLimits,
  getPlanTypeDisplayName,
  type EntitlementSnapshot,
} from '@/lib/entitlements';
import {
  hasActiveBmuSession,
  loadBmuSession,
  saveBmuSession,
} from '@/lib/auth/session-store';
import {
  getFounderVoucherStateAction,
  redeemVoucherOrCohortCodeAction,
} from '@/app/actions/vouchers';

const STACKING_TIERS = [
  {
    codes: 1,
    label: 'Solo Founder',
    limits: calculateAppSumoTierLimits(1),
    summary: 'Full Modules A–L, Master Document & unlimited PDF/Word exports.',
  },
  {
    codes: 2,
    label: 'Co-Founder & Pivot',
    limits: calculateAppSumoTierLimits(2),
    summary: 'Adds Clone & Pivot plans + Blind-Reveal Co-Founder Alignment.',
  },
  {
    codes: 3,
    label: 'Serial Entrepreneur',
    limits: calculateAppSumoTierLimits(3),
    summary: 'Adds White-Label exports + Bring Your Own Gemini API Key (BYOK).',
  },
];

export default function RedeemPage() {
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeUserId, setActiveUserId] = useState<string>('');
  const [activeUserEmail, setActiveUserEmail] = useState<string>('');
  const [entitlement, setEntitlement] = useState<EntitlementSnapshot>(() => {
    const freeDefaults = calculatePassLimits('FREE_HOOK');
    return {
      userId: '',
      planType: 'FREE_HOOK',
      stackedCodesCount: 0,
      maxStartupPlans: freeDefaults.maxStartupPlans,
      maxSeatsPerPlan: freeDefaults.maxSeatsPerPlan,
      monthlyAiCreditsLimit: freeDefaults.monthlyAiCreditsLimit,
      aiCreditsUsedThisMonth: 0,
      whiteLabelExportEnabled: false,
      isVaultReadonly: false,
    };
  });
  const [redeemedCodes, setRedeemedCodes] = useState<string[]>([]);
  const [cohortCode, setCohortCode] = useState<string | undefined>(undefined);
  const [inputCode, setInputCode] = useState('');
  const [showTiersDrawer, setShowTiersDrawer] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlCode = (
        params.get('code') ||
        params.get('voucher') ||
        params.get('cohort') ||
        ''
      )
        .trim()
        .toUpperCase();
      if (urlCode) {
        setInputCode(urlCode);
      }
    }

    let cancelled = false;

    async function hydrateVoucherState() {
      const hasLocal = hasActiveBmuSession();
      const localSession = hasLocal ? loadBmuSession() : null;

      if (localSession) {
        setActiveUserId(localSession.user.id);
        setActiveUserEmail(localSession.user.email);
        setEntitlement(localSession.entitlement);
        setRedeemedCodes(localSession.redeemedCodes || []);
        setCohortCode(localSession.user.cohortCode);
        setIsAuthenticated(true);
      }

      try {
        const res = await getFounderVoucherStateAction(
          localSession
            ? {
                userId: localSession.user.id,
                email: localSession.user.email,
              }
            : undefined
        );

        if (cancelled) return;

        if (res.ok && res.authenticated && res.entitlement) {
          setIsAuthenticated(true);
          setActiveUserId(res.userId || localSession?.user.id || '');
          setActiveUserEmail(res.userEmail || localSession?.user.email || '');
          setEntitlement(res.entitlement);
          setRedeemedCodes(res.redeemedCodes || []);
          setCohortCode(res.cohortCode);

          const currentLocal = loadBmuSession();
          saveBmuSession({
            ...currentLocal,
            user: {
              ...currentLocal.user,
              id: res.userId || currentLocal.user.id,
              email: res.userEmail || currentLocal.user.email,
              name: res.userName || currentLocal.user.name,
              cohortCode: res.cohortCode || currentLocal.user.cohortCode,
            },
            entitlement: res.entitlement,
            redeemedCodes: res.redeemedCodes || [],
          });
        }
      } catch {
        // Keep local session fallback if network/DB is unreachable
      } finally {
        if (!cancelled) {
          setIsLoadingState(false);
        }
      }
    }

    void hydrateVoucherState();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRedeemCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = inputCode.trim().toUpperCase();

    if (!cleaned) {
      setFeedback({
        type: 'error',
        message: 'Please enter a valid partner, promo, or cohort voucher code.',
      });
      return;
    }

    if (redeemedCodes.includes(cleaned) || cohortCode === cleaned) {
      setFeedback({
        type: 'error',
        message: `Code ${cleaned} has already been applied to your account.`,
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await redeemVoucherOrCohortCodeAction(cleaned, {
        userId: activeUserId || undefined,
        email: activeUserEmail || undefined,
      });

      if (!res.ok) {
        setFeedback({
          type: 'error',
          message:
            res.error || 'Could not redeem that voucher code. Please try again.',
        });
        return;
      }

      const nextEntitlement = res.entitlement || entitlement;
      const nextCodes =
        res.redeemedCodes && res.redeemedCodes.length > 0
          ? res.redeemedCodes
          : Array.from(new Set([...redeemedCodes, cleaned]));

      setEntitlement(nextEntitlement);
      setRedeemedCodes(nextCodes);
      if (res.cohortCode) {
        setCohortCode(res.cohortCode);
      }
      setInputCode('');

      const currentLocal = loadBmuSession();
      saveBmuSession({
        ...currentLocal,
        user: {
          ...currentLocal.user,
          cohortCode: res.cohortCode || currentLocal.user.cohortCode,
        },
        entitlement: nextEntitlement,
        redeemedCodes: nextCodes,
      });

      setFeedback({
        type: 'success',
        message:
          res.message ||
          `Code ${cleaned} redeemed! Your account is now upgraded to ${
            res.newTierName ||
            getPlanTypeDisplayName(nextEntitlement.planType, {
              isVaultReadonly: nextEntitlement.isVaultReadonly,
              stackedCodesCount: nextEntitlement.stackedCodesCount,
            })
          }.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message:
          'An unexpected network error occurred while redeeming your code. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const effectiveStackedCount =
    entitlement.planType === 'APPSUMO_LTD'
      ? Math.max(entitlement.stackedCodesCount || 0, redeemedCodes.length)
      : redeemedCodes.length;

  const displayTierTitle =
    entitlement.planType === 'APPSUMO_LTD' && effectiveStackedCount > 0
      ? calculateAppSumoTierLimits(effectiveStackedCount).tierName
      : getPlanTypeDisplayName(entitlement.planType, {
          isVaultReadonly: entitlement.isVaultReadonly,
          stackedCodesCount: entitlement.stackedCodesCount,
        });

  const allAppliedBadges = Array.from(
    new Set([
      ...(cohortCode ? [cohortCode] : []),
      ...redeemedCodes,
    ])
  );

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F6] text-slate-900">
      {/* Top Minimal Utility Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-10">
        <BrandLogo variant="full" size="sm" theme="light" href="/" />
        <div className="flex items-center gap-3 text-xs">
          {isAuthenticated ? (
            <>
              {activeUserEmail && (
                <span className="hidden text-slate-500 sm:inline">
                  Signed in as{' '}
                  <strong className="font-medium text-slate-800">
                    {activeUserEmail}
                  </strong>
                </span>
              )}
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to workspace</span>
              </Link>
            </>
          ) : (
            <Link
              href="/login?returnUrl=%2Fredeem"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white transition hover:bg-emerald-800"
            >
              Sign in / Create account →
            </Link>
          )}
        </div>
      </header>

      {/* Main Centered Focused Redemption Sheet */}
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center px-4 py-6">
        <div className="rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Redeem Pass
              </div>
              <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">
                Activate a voucher or cohort code
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Enter an AppSumo code, partner voucher, or university/LEO cohort
                code. Stack up to 3 codes to expand plans and seats.
              </p>
            </div>
            <span className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-800">
              {effectiveStackedCount} stacked
            </span>
          </div>

          {/* Unauthenticated Notice */}
          {!isLoadingState && !isAuthenticated && (
            <div className="mb-4 flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <div className="font-semibold">
                    Sign in first to attach your code
                  </div>
                  <div className="mt-0.5 text-[11px] text-amber-900/80">
                    Your voucher or cohort pass links permanently to your
                    founder account.
                  </div>
                </div>
              </div>
              <Link
                href={
                  inputCode.trim()
                    ? `/login?returnUrl=${encodeURIComponent(
                        `/redeem?code=${inputCode.trim().toUpperCase()}`
                      )}`
                    : '/login?returnUrl=%2Fredeem'
                }
                className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-center font-semibold text-white transition hover:bg-emerald-800"
              >
                Sign in →
              </Link>
            </div>
          )}

          {/* Code Input Form */}
          <form
            onSubmit={handleRedeemCode}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="flex-1">
              <label htmlFor="voucher-code" className="sr-only">
                Voucher or Cohort Code
              </label>
              <input
                id="voucher-code"
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="e.g. SUMO-SPF-2026 or LEO-DUBLIN-COHORT"
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 font-mono text-base uppercase tracking-wide text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 disabled:opacity-60 sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting || isLoadingState || !isAuthenticated}
              className="flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50 sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Applying...</span>
                </>
              ) : (
                <>
                  <span>Apply code</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`mt-3.5 flex flex-col justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs sm:flex-row sm:items-center ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50/90 text-emerald-950'
                  : 'border-rose-200 bg-rose-50/90 text-rose-900'
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.type === 'success' ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span className="font-medium leading-relaxed">
                  {feedback.message}
                </span>
              </div>
              {feedback.type === 'success' && (
                <Link
                  href="/workspace"
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white transition hover:bg-emerald-800"
                >
                  <span>Open workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}

          {/* Compact Current Entitlement Strip */}
          <div className="mt-6 border-t border-[#E8EAE8] pt-5">
            <div className="mb-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500">Active entitlement</span>
              <span className="font-semibold text-slate-900">
                {isLoadingState
                  ? 'Checking entitlement...'
                  : displayTierTitle}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-2.5">
                <div className="text-[10px] text-slate-500">Plans</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {entitlement.maxStartupPlans}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-2.5">
                <div className="text-[10px] text-slate-500">Seats / plan</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {entitlement.maxSeatsPerPlan}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-2.5">
                <div className="text-[10px] text-slate-500">AI / mo</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {entitlement.monthlyAiCreditsLimit}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-2.5">
                <div className="text-[10px] text-slate-500">
                  White-label &amp; BYOK
                </div>
                <div
                  className={`mt-0.5 text-xs font-semibold ${
                    entitlement.whiteLabelExportEnabled
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  {entitlement.whiteLabelExportEnabled
                    ? 'Enabled'
                    : '3 codes req.'}
                </div>
              </div>
            </div>

            {allAppliedBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] text-slate-400">
                  Applied:
                </span>
                {allAppliedBadges.map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E8EAE8] bg-[#F6F7F6] px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700"
                  >
                    <Check className="h-3 w-3 text-emerald-600" />
                    {code}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Stacking Drawer Below Sheet */}
        <div className="mt-3 overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
          <button
            type="button"
            onClick={() => setShowTiersDrawer((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition hover:bg-[#F6F7F6]/60"
          >
            <div>
              <div className="font-semibold text-slate-800">
                What does stacking 1, 2, or 3 codes unlock?
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Compare plans, co-founder seats, AI credits &amp; white-label
                exports
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              <span>{showTiersDrawer ? 'Hide tiers' : 'View tiers'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  showTiersDrawer ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {showTiersDrawer && (
            <div className="divide-y divide-[#E8EAE8] border-t border-[#E8EAE8]">
              {STACKING_TIERS.map((tier) => {
                const isUnlocked = effectiveStackedCount >= tier.codes;
                return (
                  <div
                    key={tier.codes}
                    className={`flex items-start justify-between gap-3 p-4 ${
                      isUnlocked ? 'bg-emerald-50/40' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono text-[11px] font-semibold uppercase ${
                            isUnlocked ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {tier.codes} {tier.codes === 1 ? 'Code' : 'Codes'}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          · {tier.label}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-slate-600">
                        {tier.summary}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {tier.limits.maxStartupPlans}{' '}
                        {tier.limits.maxStartupPlans === 1 ? 'plan' : 'plans'} ·{' '}
                        {tier.limits.maxSeatsPerPlan}{' '}
                        {tier.limits.maxSeatsPerPlan === 1 ? 'seat' : 'seats'}
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                          isUnlocked
                            ? 'font-semibold text-emerald-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {isUnlocked
                          ? '✓ Unlocked'
                          : `${tier.limits.monthlyAiCreditsLimit} AI/mo`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Quiet Trust Footer */}
      <footer className="px-6 py-5 text-center text-[11px] text-slate-400">
        Codes take effect immediately across your Startup Preflight workspace
      </footer>
    </div>
  );
}
