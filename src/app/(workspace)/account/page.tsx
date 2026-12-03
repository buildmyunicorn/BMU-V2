'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Trash2,
} from 'lucide-react';
import { formatRelativeTime, formatFullDateTime } from '@/lib/utils';
import { GlobalFeedbackButton } from '@/components/feedback/global-feedback-dialog';
import {
  getAccountDetailsAction,
  updateFounderProfileAction,
  updateFounderPasswordAction,
  createStripeCustomerPortalAction,
  cancelMicroSubscriptionAction,
  exportCompleteFounderDataArchive,
  softDeleteFounderAccountAction,
  type AccountProfileData,
} from '@/app/actions/account';
import {
  clearActiveBmuSession,
  hasActiveBmuSession,
  loadBmuSession,
  saveBmuSession,
} from '@/lib/auth/session-store';
import { logoutFounderAction } from '@/app/actions/auth';
import { getPlanTypeDisplayName } from '@/lib/entitlements';
import type { SupportedCountryCode } from '@/lib/localization';
import type { StartupHat } from '@/db/schema';

const FOUNDER_HAT_OPTIONS: Array<{ id: StartupHat; label: string }> = [
  { id: 'VISION_INVESTOR', label: 'Vision & Strategy' },
  { id: 'PRODUCT_TECH', label: 'Product & Build' },
  { id: 'SALES', label: 'Sales & Commercial' },
  { id: 'MARKETING', label: 'Marketing & Growth' },
  { id: 'OPERATIONS_ADMIN', label: 'Operations & Legal' },
  { id: 'FINANCE_BOOKS', label: 'Finance & Numbers' },
];

export default function AccountPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AccountProfileData | null>(null);

  // Profile Form State
  const [fullName, setFullName] = useState('');
  const [primaryHat, setPrimaryHat] = useState<StartupHat>('VISION_INVESTOR');
  const [isOtherHat, setIsOtherHat] = useState(false);
  const [otherHatText, setOtherHatText] = useState('');
  const [defaultCountry, setDefaultCountry] =
    useState<SupportedCountryCode>('IE');
  const [regionOrCounty, setRegionOrCounty] = useState('');
  const [notifySurvey, setNotifySurvey] = useState(true);
  const [notifyGrants, setNotifyGrants] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Billing State
  const [launchingPortal, setLaunchingPortal] = useState(false);
  const [cancellingSub, setCancellingSub] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Export Data State
  const [exportingData, setExportingData] = useState(false);

  // Safe Disclosure & Deletion State
  const [showDeleteDisclosure, setShowDeleteDisclosure] = useState(false);
  const [deleteConfirmationPhrase, setDeleteConfirmationPhrase] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadAccountData = async () => {
    setLoading(true);
    const res = await getAccountDetailsAction();
    if (res.ok && res.profile) {
      setProfile(res.profile);
      setFullName(res.profile.name || '');
      const savedHat = res.profile.founderProfile.primaryHat || 'VISION_INVESTOR';
      const savedOtherHat = res.profile.founderProfile.otherHatText || '';
      const matchesStandardHat = FOUNDER_HAT_OPTIONS.some(
        (h) => h.id === savedHat
      );
      setPrimaryHat(matchesStandardHat ? savedHat : 'VISION_INVESTOR');
      if (savedOtherHat) {
        setIsOtherHat(true);
        setOtherHatText(savedOtherHat);
      } else {
        setIsOtherHat(false);
        setOtherHatText('');
      }
      setDefaultCountry(
        res.profile.founderProfile.defaultCountryCode || 'IE'
      );
      setRegionOrCounty(res.profile.founderProfile.regionOrCounty || '');
      setNotifySurvey(
        res.profile.founderProfile.notifyOnSurveyResponse ?? true
      );
      setNotifyGrants(
        res.profile.founderProfile.notifyOnGrantDeadlines ?? true
      );
    } else {
      router.push('/login?returnUrl=%2Faccount');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAccountData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);

    const resolvedOtherHat = isOtherHat ? otherHatText.trim() : '';

    const res = await updateFounderProfileAction({
      name: fullName,
      primaryHat,
      otherHatText: resolvedOtherHat,
      regionOrCounty,
      defaultCountryCode: defaultCountry,
      notifyOnSurveyResponse: notifySurvey,
      notifyOnGrantDeadlines: notifyGrants,
    });

    if (res.ok) {
      setProfileMessage({
        type: 'success',
        text: 'Profile & regional defaults saved.',
      });
      if (profile) {
        setProfile({
          ...profile,
          name: fullName,
          founderProfile: {
            ...profile.founderProfile,
            primaryHat,
            otherHatText: resolvedOtherHat,
            regionOrCounty,
            defaultCountryCode: defaultCountry,
            notifyOnSurveyResponse: notifySurvey,
            notifyOnGrantDeadlines: notifyGrants,
          },
        });
      }
      if (hasActiveBmuSession()) {
        const local = loadBmuSession();
        saveBmuSession({
          ...local,
          user: {
            ...local.user,
            name: fullName.trim() || local.user.name,
            primaryHat,
            regionOrCounty: regionOrCounty.trim(),
          },
        });
      }
    } else {
      setProfileMessage({
        type: 'error',
        text: res.error || 'Failed to update profile.',
      });
    }
    setSavingProfile(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingPassword(true);
    setPasswordMessage(null);

    const res = await updateFounderPasswordAction({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    if (res.ok) {
      setPasswordMessage({
        type: 'success',
        text: 'Your password has been updated.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setPasswordMessage({
        type: 'error',
        text: res.error || 'Failed to update password.',
      });
    }
    setUpdatingPassword(false);
  };

  const handleLaunchStripePortal = async () => {
    setLaunchingPortal(true);
    setBillingMessage(null);
    const res = await createStripeCustomerPortalAction();
    if (res.ok && res.portalUrl) {
      window.location.href = res.portalUrl;
    } else {
      setBillingMessage({
        type: 'error',
        text: res.error || 'Could not open billing portal. Please try again.',
      });
      setLaunchingPortal(false);
    }
  };

  const handleCancelSubscription = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel subscription auto-renewal?\n\nYour workspace will switch to Read-Only Vault mode at the end of the current period. Your startup plans and data will remain safe and exportable.'
    );
    if (!confirmed) return;

    setCancellingSub(true);
    setBillingMessage(null);

    const res = await cancelMicroSubscriptionAction();
    if (res.ok) {
      setBillingMessage({
        type: 'success',
        text: res.message || 'Subscription renewal cancelled.',
      });
      await loadAccountData();
    } else {
      setBillingMessage({
        type: 'error',
        text: res.error || 'Failed to cancel subscription renewal.',
      });
    }
    setCancellingSub(false);
  };

  const handleExportData = async () => {
    setExportingData(true);
    try {
      const res = await exportCompleteFounderDataArchive();
      if (res.ok && res.exportData) {
        const dataStr =
          'data:text/json;charset=utf-8,' +
          encodeURIComponent(JSON.stringify(res.exportData, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute('href', dataStr);
        downloadAnchor.setAttribute(
          'download',
          `startup-preflight-archive-${new Date().toISOString().slice(0, 10)}.json`
        );
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      } else {
        alert(res.error || 'Failed to export data archive.');
      }
    } catch {
      alert('Network error while exporting data archive.');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (
      deleteConfirmationPhrase.trim().toUpperCase() !== 'DELETE MY ACCOUNT'
    ) {
      setDeleteError('Please type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    const confirmed = window.confirm(
      'FINAL CONFIRMATION: Are you sure you want to deactivate your account?\n\n• Your startup plans will be archived.\n• Your live public surveys will be taken offline.\n• You will have 30 days to restore your account before permanent deletion.'
    );
    if (!confirmed) return;

    setDeletingAccount(true);

    const res = await softDeleteFounderAccountAction({
      confirmationPhrase: deleteConfirmationPhrase,
      passwordConfirmation: deletePassword,
    });

    if (res.ok) {
      clearActiveBmuSession();
      await logoutFounderAction().catch(() => {});
      router.push('/login?account_deactivated=true');
    } else {
      setDeleteError(res.error || 'Failed to deactivate account.');
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F6]">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading account settings...</span>
        </div>
      </div>
    );
  }

  const entitlement = profile?.entitlement;
  const planType = entitlement?.planType || 'FREE_HOOK';
  const isVaultReadonly = entitlement?.isVaultReadonly ?? false;
  const aiUsed = entitlement?.aiCreditsUsedThisMonth || 0;
  const aiLimit = entitlement?.monthlyAiCreditsLimit || 50;
  const aiPercent = Math.min(100, Math.round((aiUsed / Math.max(1, aiLimit)) * 100));

  const passWindowDisplay = entitlement?.accessExpiresAt
    ? new Date(entitlement.accessExpiresAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : planType === 'APPSUMO_LTD'
      ? 'Lifetime access'
      : 'Module A (Free)';

  const memberSinceDisplay = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-GB', {
        month: 'short',
        year: 'numeric',
      })
    : '—';

  const lastActiveDisplay = profile?.lastActiveAt
    ? formatRelativeTime(profile.lastActiveAt)
    : 'Currently active';

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-20 text-slate-900">
      {/* Sticky Minimal Focus Canvas Header */}
      <header className="sticky top-0 z-30 border-b border-[#E8EAE8] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200/60 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to workspace</span>
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-xs font-semibold text-slate-800">
              Account &amp; Billing
            </h1>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <GlobalFeedbackButton
              variant="header-pill"
              userEmail={profile?.email}
              userName={profile?.name}
            />
            {profile?.email && (
              <span className="hidden text-slate-500 sm:inline">
                {profile.email}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                isVaultReadonly
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {isVaultReadonly ? (
                <>
                  <Lock className="h-3 w-3" />
                  <span>Read-Only Vault</span>
                </>
              ) : (
                <>
                  <Check className="h-3 w-3" />
                  <span>Full Editing Active</span>
                </>
              )}
            </span>
          </div>
        </div>
      </header>

      {/* Main Single-Page Stripe Ledger */}
      <main className="mx-auto max-w-5xl divide-y divide-[#E8EAE8] px-4 py-8 sm:px-8">
        {/* ================================================================= */}
        {/* ROW 01 · ENTITLEMENT — PLAN, AI QUOTA & BILLING                   */}
        {/* ================================================================= */}
        <section
          id="billing"
          className="grid grid-cols-1 items-start gap-5 pb-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              01 · Entitlement
            </div>
            <h2 className="mt-1 text-sm font-semibold text-slate-900">
              Plan, AI Quota &amp; Billing
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              View active plan limits, monthly AI allowance, VAT receipts, or
              redeem voucher and cohort codes.
            </p>
          </div>

          <div className="space-y-5 rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-8">
            {billingMessage && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  billingMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {billingMessage.type === 'success' ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{billingMessage.text}</span>
              </div>
            )}

            {/* 4 Tabular Metrics */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3">
                <div className="text-[10px] font-medium text-slate-500">
                  Current pass
                </div>
                <div className="mt-1 text-xs font-semibold leading-snug text-slate-900">
                  {getPlanTypeDisplayName(planType, {
                    isVaultReadonly,
                    stackedCodesCount: entitlement?.stackedCodesCount,
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3">
                <div className="text-[10px] font-medium text-slate-500">
                  Startup plans
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                  {profile?.totalPlansCount ?? 0} /{' '}
                  {entitlement?.maxStartupPlans || 1}
                </div>
              </div>

              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3">
                <div className="text-[10px] font-medium text-slate-500">
                  Seats / plan
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                  {entitlement?.maxSeatsPerPlan || 1}{' '}
                  {(entitlement?.maxSeatsPerPlan || 1) === 1 ? 'seat' : 'seats'}
                </div>
              </div>

              <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3">
                <div className="text-[10px] font-medium text-slate-500">
                  Pass window
                </div>
                <div className="mt-1 truncate font-mono text-xs font-semibold tabular-nums text-emerald-700">
                  {passWindowDisplay}
                </div>
              </div>
            </div>

            {/* Monthly AI Allowance Meter */}
            <div className="rounded-xl border border-[#E8EAE8] bg-white p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Monthly AI assistant allowance
                </span>
                <span className="font-mono font-medium tabular-nums text-slate-700">
                  {aiUsed} / {aiLimit} calls ({aiPercent}%)
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F6F7F6]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    aiPercent >= 90
                      ? 'bg-rose-500'
                      : aiPercent >= 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-700'
                  }`}
                  style={{ width: `${aiPercent}%` }}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>Resets on the 1st of every month.</span>
                <Link
                  href="/redeem"
                  className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  Have a voucher or cohort code? Redeem →
                </Link>
              </div>
            </div>

            {/* Stripe Billing Portal & Subscription Actions */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-4 text-xs sm:flex-row sm:items-center">
              <div>
                <div className="font-semibold text-slate-900">
                  Invoices, VAT receipts &amp; payment method
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Download official receipts or update billing cards securely
                  via Stripe.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLaunchStripePortal}
                  disabled={launchingPortal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {launchingPortal ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Opening...</span>
                    </>
                  ) : (
                    <>
                      <span>Billing portal</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCancelSubscription}
                  disabled={cancellingSub}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  {cancellingSub ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Cancelling...</span>
                    </>
                  ) : (
                    <span>Cancel auto-renew</span>
                  )}
                </button>
              </div>
            </div>

            {/* Read-Only Vault Guarantee */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 text-xs leading-relaxed text-slate-700">
              <strong className="font-semibold text-slate-900">
                Read-Only Vault Guarantee:
              </strong>{' '}
              Even if a pass expires or auto-renewal is cancelled, your plans,
              financials, and customer validation data are never locked away —
              you can view and export your work anytime.
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* ROW 02 · PROFILE — FOUNDER PROFILE & JURISDICTION                 */}
        {/* ================================================================= */}
        <section
          id="profile"
          className="grid grid-cols-1 items-start gap-5 py-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              02 · Profile
            </div>
            <h2 className="mt-1 text-sm font-semibold text-slate-900">
              Founder Profile &amp; Jurisdiction
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Controls default currency, local grant matching, Day-1 founder
              roles, and email alerts.
            </p>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-8"
          >
            {profileMessage && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  profileMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {profileMessage.type === 'success' ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{profileMessage.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="acct-full-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Full name
                </label>
                <input
                  id="acct-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="acct-email"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Account email{' '}
                  <span className="font-normal text-slate-400">(locked)</span>
                </label>
                <input
                  id="acct-email"
                  type="email"
                  disabled
                  value={profile?.email || ''}
                  className="w-full rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2 text-base text-slate-500 sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="acct-country"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Default jurisdiction &amp; currency
                </label>
                <select
                  id="acct-country"
                  value={defaultCountry}
                  onChange={(e) =>
                    setDefaultCountry(e.target.value as SupportedCountryCode)
                  }
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                >
                  <option value="IE">🇮🇪 Ireland (EUR €)</option>
                  <option value="GB">🇬🇧 United Kingdom (GBP £)</option>
                  <option value="US">🇺🇸 United States (USD $)</option>
                  <option value="EU">🇪🇺 European Union (EUR €)</option>
                  <option value="AU">🇦🇺 Australia (AUD $)</option>
                  <option value="CA">🇨🇦 Canada (CAD $)</option>
                  <option value="ROW">🌍 Global / Other (USD $)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="acct-region"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Region, county or city
                </label>
                <input
                  id="acct-region"
                  type="text"
                  value={regionOrCounty}
                  onChange={(e) => setRegionOrCounty(e.target.value)}
                  placeholder="e.g. Dublin, Galway, Manchester, London"
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                />
              </div>
            </div>

            {/* Primary Founder Role */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-700">
                Primary founder role{' '}
                <span className="font-normal text-slate-400">
                  (syncs with Module F Hats)
                </span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FOUNDER_HAT_OPTIONS.map((hat) => {
                  const active = !isOtherHat && primaryHat === hat.id;
                  return (
                    <button
                      key={hat.id}
                      type="button"
                      onClick={() => {
                        setIsOtherHat(false);
                        setPrimaryHat(hat.id);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                      }`}
                    >
                      {hat.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsOtherHat(true)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    isOtherHat
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                  }`}
                >
                  Other
                </button>
              </div>
              {isOtherHat && (
                <input
                  type="text"
                  value={otherHatText}
                  onChange={(e) => setOtherHatText(e.target.value)}
                  placeholder="Describe your primary founder role..."
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                />
              )}
            </div>

            {/* Email Notifications */}
            <div className="space-y-3 border-t border-[#E8EAE8] pt-4">
              <div className="text-xs font-medium text-slate-700">
                Email notifications
              </div>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={notifySurvey}
                  onChange={(e) => setNotifySurvey(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <div className="text-xs">
                  <div className="font-medium text-slate-800">
                    Survey &amp; waitlist response alerts
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Email me whenever someone completes a hosted Module C
                    customer survey.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={notifyGrants}
                  onChange={(e) => setNotifyGrants(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <div className="text-xs">
                  <div className="font-medium text-slate-800">
                    Grant deadline &amp; eligibility reminders
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Alert me 14 days before relevant grant or tax-relief
                    submission cutoffs.
                  </div>
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAE8] pt-4">
              <span
                className="text-[11px] text-slate-400"
                title={
                  profile?.lastActiveAt
                    ? formatFullDateTime(profile.lastActiveAt)
                    : undefined
                }
              >
                Member since {memberSinceDisplay} · Last active:{' '}
                {lastActiveDisplay}
              </span>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save changes</span>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* ================================================================= */}
        {/* ROW 03 · SECURITY — PASSWORD & SESSION                            */}
        {/* ================================================================= */}
        <section
          id="security"
          className="grid grid-cols-1 items-start gap-5 py-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              03 · Security
            </div>
            <h2 className="mt-1 text-sm font-semibold text-slate-900">
              Password &amp; Session
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Rotate your account password (minimum 8 characters) and verify
              active session security.
            </p>
          </div>

          <form
            onSubmit={handleUpdatePassword}
            className="space-y-4 rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-8"
          >
            {passwordMessage && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  passwordMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {passwordMessage.type === 'success' ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{passwordMessage.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3.5 text-xs">
              <div>
                <div className="font-semibold text-slate-800">
                  Active session security
                </div>
                <div className="text-[11px] text-slate-500">
                  Signed HttpOnly cookie ·{' '}
                  {profile?.lastActiveAt
                    ? `Active ${formatRelativeTime(profile.lastActiveAt)}`
                    : 'Currently active'}
                </div>
              </div>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800">
                Encrypted
              </span>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                profile?.hasPassword === false
                  ? 'sm:grid-cols-2'
                  : 'sm:grid-cols-3'
              }`}
            >
              {profile?.hasPassword !== false && (
                <div>
                  <label
                    htmlFor="current-pw"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Current password
                  </label>
                  <input
                    id="current-pw"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="new-pw"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  {profile?.hasPassword === false
                    ? 'Set account password'
                    : 'New password'}
                </label>
                <input
                  id="new-pw"
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 chars"
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-pw"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Confirm new
                </label>
                <input
                  id="confirm-pw"
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 sm:text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-800"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Hide passwords</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Show passwords</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                disabled={updatingPassword}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-[#F6F7F6] disabled:opacity-60"
              >
                {updatingPassword ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update password</span>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* ================================================================= */}
        {/* ROW 04 · PORTABILITY — DATA EXPORT & ACCOUNT CLOSURE              */}
        {/* ================================================================= */}
        <section
          id="data"
          className="grid grid-cols-1 items-start gap-5 pt-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              04 · Portability
            </div>
            <h2 className="mt-1 text-sm font-semibold text-slate-900">
              Data Export &amp; Account Closure
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Download a complete machine-readable JSON archive of your plans
              (GDPR Art. 20) or schedule account deactivation.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-8">
            {/* GDPR JSON Export */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-4 text-xs sm:flex-row sm:items-center">
              <div className="max-w-lg">
                <div className="font-semibold text-slate-900">
                  Complete startup data archive (.json)
                </div>
                <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  Includes all 12 module payloads, Master Document chapters,
                  bias-free customer discovery surveys, respondent answers, and
                  financial assumptions.
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportData}
                disabled={exportingData}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {exportingData ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Preparing...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .json</span>
                  </>
                )}
              </button>
            </div>

            {/* Safe Disclosure Account Deletion */}
            <div
              className={`rounded-xl border p-4 text-xs transition-colors ${
                showDeleteDisclosure
                  ? 'border-rose-200 bg-rose-50/40'
                  : 'border-[#E8EAE8] bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-rose-950">
                    Schedule account deletion (30-day grace window)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Deactivates your workspace and takes live survey links
                    offline. Contact support within 30 days if you need to
                    restore it.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteDisclosure((prev) => !prev);
                    setDeleteError(null);
                  }}
                  className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-rose-800 transition hover:bg-rose-50"
                >
                  {showDeleteDisclosure ? 'Close' : 'Manage'}
                </button>
              </div>

              {showDeleteDisclosure && (
                <form
                  onSubmit={handleDeleteAccount}
                  className="mt-4 space-y-4 border-t border-rose-200/70 pt-4"
                >
                  <p className="text-[11px] leading-relaxed text-rose-900/90">
                    Your account enters a 30-day recovery window. Contact
                    support within 30 days if you wish to restore your plans;
                    after 30 days, all plans, survey responses, and account
                    records are permanently purged.
                  </p>

                  {deleteError && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-100/80 px-3 py-2 text-xs font-semibold text-rose-900">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                      <span>{deleteError}</span>
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      profile?.hasPassword === false
                        ? 'sm:grid-cols-1'
                        : 'sm:grid-cols-2'
                    }`}
                  >
                    <div>
                      <label
                        htmlFor="delete-confirm"
                        className="mb-1 block text-[11px] font-semibold text-rose-950"
                      >
                        Type{' '}
                        <span className="font-mono underline">
                          DELETE MY ACCOUNT
                        </span>
                      </label>
                      <input
                        id="delete-confirm"
                        type="text"
                        required
                        value={deleteConfirmationPhrase}
                        onChange={(e) =>
                          setDeleteConfirmationPhrase(e.target.value)
                        }
                        placeholder="DELETE MY ACCOUNT"
                        className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none sm:text-xs"
                      />
                    </div>

                    {profile?.hasPassword !== false && (
                      <div>
                        <label
                          htmlFor="delete-pw"
                          className="mb-1 block text-[11px] font-semibold text-rose-950"
                        >
                          Confirm your password
                        </label>
                        <input
                          id="delete-pw"
                          type="password"
                          required
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none sm:text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={deletingAccount}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                    >
                      {deletingAccount ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Scheduling deletion...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Schedule account deletion</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
