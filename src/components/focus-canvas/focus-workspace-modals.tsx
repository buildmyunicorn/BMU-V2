'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Settings,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_COUNTRY_RULES,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import type { EntitlementSnapshot } from '@/lib/entitlements';

const PRESET_INDUSTRIES: string[] = [
  'B2B SaaS / AI App',
  'Consumer App / Marketplace',
  'E-Commerce / Physical Product / Food & Drink',
  'Service / Agency / Consulting',
  'Hardware / MedTech / DeepTech',
  'Brick & Mortar / Hospitality / Local Business',
];

const COUNTRY_META: Record<
  SupportedCountryCode,
  { flag: string; shortNote: string }
> = {
  IE: { flag: '🇮🇪', shortNote: 'PRSI · VAT · LEO & EI rules' },
  GB: { flag: '🇬🇧', shortNote: 'NIC · VAT · Start Up Loans & Innovate UK' },
  US: { flag: '🇺🇸', shortNote: 'USD commercial & venture benchmarks' },
  EU: { flag: '🇪🇺', shortNote: 'EUR single-market benchmarks' },
  AU: { flag: '🇦🇺', shortNote: 'AUD commercial & tax defaults' },
  CA: { flag: '🇨🇦', shortNote: 'CAD commercial & tax defaults' },
  ROW: { flag: '🌍', shortNote: 'International USD defaults' },
};

/* ========================================================================= */
/* 1. PLAN SETTINGS & JURISDICTION SHEET                                     */
/* ========================================================================= */

export interface FocusPlanSettingsModalProps {
  isOpen: boolean;
  planTitle: string;
  isVaultReadonly: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  settingsTitle: string;
  onChangeTitle: (val: string) => void;
  settingsSummary: string;
  onChangeSummary: (val: string) => void;
  settingsCountry: SupportedCountryCode;
  onChangeCountry: (code: SupportedCountryCode) => void;
  settingsIndustry: string;
  onChangeIndustry: (val: string) => void;
  settingsTrackMode: 'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY';
  onChangeTrackMode: (mode: 'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY') => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  onRequestDeleteCurrentPlan?: () => void;
}

export function FocusPlanSettingsModal({
  isOpen,
  planTitle,
  isVaultReadonly,
  isSaving,
  errorMessage,
  settingsTitle,
  onChangeTitle,
  settingsSummary,
  onChangeSummary,
  settingsCountry,
  onChangeCountry,
  settingsIndustry,
  onChangeIndustry,
  settingsTrackMode,
  onChangeTrackMode,
  onSubmit,
  onClose,
  onRequestDeleteCurrentPlan,
}: FocusPlanSettingsModalProps) {
  const isCustomInitial =
    Boolean(settingsIndustry.trim()) &&
    !PRESET_INDUSTRIES.includes(settingsIndustry.trim());

  const [isOtherIndustry, setIsOtherIndustry] =
    useState<boolean>(isCustomInitial);
  const [customIndustryDraft, setCustomIndustryDraft] = useState<string>(
    isCustomInitial ? settingsIndustry : ''
  );

  useEffect(() => {
    if (!isOpen) return;
    const custom =
      Boolean(settingsIndustry.trim()) &&
      !PRESET_INDUSTRIES.includes(settingsIndustry.trim());
    setIsOtherIndustry(custom);
    setCustomIndustryDraft(custom ? settingsIndustry : '');
  }, [isOpen, settingsIndustry]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const selectedRulePack = getCountryRulePack(settingsCountry);
  const countryExtra = COUNTRY_META[settingsCountry] || COUNTRY_META.ROW;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] print:hidden"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fc-plan-settings-title"
        onClick={(e) => e.stopPropagation()}
        className="q flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.16)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E8EAE8] bg-[#FAF9F6] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              <Settings className="h-3.5 w-3.5 text-emerald-700" />
              <span>Plan Settings &amp; Jurisdiction</span>
              <span className="num rounded-md border border-[#E8EAE8] bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                {settingsCountry} · {selectedRulePack.defaultCurrency}
              </span>
            </div>
            <h2
              id="fc-plan-settings-title"
              className="mt-1 truncate text-lg font-semibold tracking-tight text-slate-900"
            >
              {planTitle || 'Startup Plan'}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Switching jurisdiction or planning track updates currency, tax
              rates, and grant rules without losing any saved answers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close plan settings"
            className="rounded-xl border border-transparent p-1.5 text-slate-400 transition hover:border-[#E8EAE8] hover:bg-white hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="scroll-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {errorMessage && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-900">
                {errorMessage}
              </div>
            )}

            {/* Name & One-Line Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="fc-settings-plan-title"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Startup / venture name
                </label>
                <input
                  id="fc-settings-plan-title"
                  type="text"
                  required
                  disabled={isVaultReadonly}
                  value={settingsTitle}
                  onChange={(e) => onChangeTitle(e.target.value)}
                  placeholder="e.g. HarborOps, Meadow Kitchen..."
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none disabled:bg-[#F6F7F6] sm:text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="fc-settings-plan-summary"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700"
                >
                  <span>One-line summary</span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Optional
                  </span>
                </label>
                <input
                  id="fc-settings-plan-summary"
                  type="text"
                  disabled={isVaultReadonly}
                  value={settingsSummary}
                  onChange={(e) => onChangeSummary(e.target.value)}
                  placeholder="Plain-English 1-sentence summary of what you are building..."
                  className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none disabled:bg-[#F6F7F6] sm:text-sm"
                />
              </div>
            </div>

            {/* HQ Jurisdiction & Currency */}
            <div>
              <label
                htmlFor="fc-settings-country"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700"
              >
                <span>HQ jurisdiction &amp; base currency</span>
                <span className="num text-[11px] font-medium text-emerald-800">
                  {countryExtra.flag} {selectedRulePack.defaultCurrency} ·{' '}
                  {countryExtra.shortNote}
                </span>
              </label>
              <select
                id="fc-settings-country"
                disabled={isVaultReadonly}
                value={settingsCountry}
                onChange={(e) =>
                  onChangeCountry(e.target.value as SupportedCountryCode)
                }
                className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none disabled:bg-[#F6F7F6] sm:text-sm"
              >
                {DEFAULT_COUNTRY_RULES.map((rule) => {
                  const meta =
                    COUNTRY_META[rule.countryCode] || COUNTRY_META.ROW;
                  return (
                    <option key={rule.countryCode} value={rule.countryCode}>
                      {meta.flag} {rule.countryName} ({rule.defaultCurrency})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Industry / Business Model with mandatory "Other" option */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Industry / business model
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PRESET_INDUSTRIES.map((preset) => {
                  const active = !isOtherIndustry && settingsIndustry === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() => {
                        setIsOtherIndustry(false);
                        onChangeIndustry(preset);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/60 font-semibold text-emerald-950 ring-1 ring-emerald-700'
                          : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <span className="truncate">{preset}</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      )}
                    </button>
                  );
                })}

                {/* Mandatory "OTHER" Custom Option (GEMINI.md Rule #5) */}
                <button
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => {
                    setIsOtherIndustry(true);
                    if (customIndustryDraft.trim()) {
                      onChangeIndustry(customIndustryDraft.trim());
                    } else if (PRESET_INDUSTRIES.includes(settingsIndustry)) {
                      onChangeIndustry('');
                    }
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition sm:col-span-2 ${
                    isOtherIndustry
                      ? 'border-emerald-700 bg-emerald-50/60 font-semibold text-emerald-950 ring-1 ring-emerald-700'
                      : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                  }`}
                >
                  <span>Other / hybrid business model</span>
                  {isOtherIndustry && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  )}
                </button>
              </div>

              {isOtherIndustry && (
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={customIndustryDraft}
                  onChange={(e) => {
                    setCustomIndustryDraft(e.target.value);
                    onChangeIndustry(e.target.value);
                  }}
                  placeholder="Describe your sector or model (e.g. AgriTech Cooperative, B2B2C Health Platform)..."
                  className="mt-2 w-full rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-xs"
                />
              )}
            </div>

            {/* Planning Track Mode */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Planning track
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => onChangeTrackMode('GRANT_AND_INVESTOR')}
                  className={`rounded-xl border p-3.5 text-left text-xs transition ${
                    settingsTrackMode === 'GRANT_AND_INVESTOR'
                      ? 'border-emerald-700 bg-emerald-50/60 text-slate-950 ring-1 ring-emerald-700'
                      : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>Grants, Loans &amp; Investors</span>
                    {settingsTrackMode === 'GRANT_AND_INVESTOR' && (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Enables grant eligibility checks, 3-quote procurement rules,
                    and investor tax relief packs.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => onChangeTrackMode('COMMERCIAL_ONLY')}
                  className={`rounded-xl border p-3.5 text-left text-xs transition ${
                    settingsTrackMode === 'COMMERCIAL_ONLY'
                      ? 'border-emerald-700 bg-emerald-50/60 text-slate-950 ring-1 ring-emerald-700'
                      : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>Bootstrapped / Commercial</span>
                    {settingsTrackMode === 'COMMERCIAL_ONLY' && (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Focuses strictly on customer validation, pricing, cashflow,
                    and a clean commercial plan.
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E8EAE8] bg-[#FAF9F6] px-6 py-3.5">
            <div>
              {onRequestDeleteCurrentPlan && !isVaultReadonly && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDeleteCurrentPlan();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete plan…</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="rounded-xl border border-[#E8EAE8] bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-[#F6F7F6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isVaultReadonly}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Save changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 2. PAYWALL / PASS UPGRADE SHEET                                           */
/* ========================================================================= */

export interface FocusPaywallModalProps {
  requestedFeature: string | null;
  currency: string;
  entitlement: EntitlementSnapshot;
  isRedirecting: boolean;
  checkoutError: string | null;
  onStartCheckout: (
    planType: 'SIX_MONTH_SOLO' | 'SIX_MONTH_COFOUNDER' | 'LIVING_VAULT_MONTHLY'
  ) => void;
  onClose: () => void;
}

function getDisplayPrices(currency: string): {
  cofounder: string;
  solo: string;
  vaultMonthly: string;
} {
  if (currency === 'GBP') {
    return { cofounder: '£109', solo: '£69', vaultMonthly: '£6/mo' };
  }
  if (currency === 'USD') {
    return { cofounder: '$139', solo: '$89', vaultMonthly: '$8/mo' };
  }
  return { cofounder: '€129', solo: '€79', vaultMonthly: '€7/mo' };
}

export function FocusPaywallModal({
  requestedFeature,
  currency,
  entitlement,
  isRedirecting,
  checkoutError,
  onStartCheckout,
  onClose,
}: FocusPaywallModalProps) {
  const [selectedTier, setSelectedTier] = useState<
    'SIX_MONTH_COFOUNDER' | 'SIX_MONTH_SOLO' | 'LIVING_VAULT_MONTHLY'
  >(
    entitlement.isVaultReadonly ? 'LIVING_VAULT_MONTHLY' : 'SIX_MONTH_COFOUNDER'
  );

  useEffect(() => {
    setSelectedTier(
      entitlement.isVaultReadonly
        ? 'LIVING_VAULT_MONTHLY'
        : 'SIX_MONTH_COFOUNDER'
    );
  }, [entitlement.isVaultReadonly, requestedFeature]);

  useEffect(() => {
    if (!requestedFeature) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRedirecting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [requestedFeature, isRedirecting, onClose]);

  if (!requestedFeature) return null;

  const prices = getDisplayPrices(currency);
  const eligibleForLivingVault =
    entitlement.isVaultReadonly &&
    (entitlement.planType === 'SIX_MONTH_SOLO' ||
      entitlement.planType === 'SIX_MONTH_COFOUNDER' ||
      entitlement.planType === 'COHORT_PASS');

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] print:hidden"
      onClick={() => {
        if (!isRedirecting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fc-paywall-title"
        onClick={(e) => e.stopPropagation()}
        className="q flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.16)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E8EAE8] bg-[#FAF9F6] px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                Founder Workspace Pass
              </div>
              <h2
                id="fc-paywall-title"
                className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900"
              >
                {eligibleForLivingVault
                  ? 'Reactivate Full Editing Access'
                  : 'Unlock All 12 Modules & Exports'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Module A is always free. Choose a pass to unlock Modules B–L,
                surveys, grant matching, and studio exports.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isRedirecting}
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="rounded-xl border border-transparent p-1.5 text-slate-400 transition hover:border-[#E8EAE8] hover:bg-white hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="scroll-thin flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Triggered Feature Pill */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2.5 text-xs">
            <span className="text-slate-500">Requested action</span>
            <span className="truncate font-semibold text-slate-900">
              {requestedFeature}
            </span>
          </div>

          {checkoutError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-900">
              {checkoutError}
            </div>
          )}

          {/* Selectable Pass Cards */}
          <div className="space-y-2.5">
            {eligibleForLivingVault && (
              <button
                type="button"
                onClick={() => setSelectedTier('LIVING_VAULT_MONTHLY')}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selectedTier === 'LIVING_VAULT_MONTHLY'
                    ? 'border-emerald-700 bg-emerald-50/50 ring-1 ring-emerald-700'
                    : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Living Vault &amp; Grant Radar
                    </span>
                    <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Vault Renewal
                    </span>
                  </div>
                  <span className="num text-base font-bold text-slate-900">
                    {prices.vaultMonthly}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Keeps all 12 modules editable beyond Month 6 with ongoing
                  grant and investor tax relief alerts. Cancel anytime.
                </p>
              </button>
            )}

            {/* Co-Founder Pass */}
            <button
              type="button"
              onClick={() => setSelectedTier('SIX_MONTH_COFOUNDER')}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                selectedTier === 'SIX_MONTH_COFOUNDER'
                  ? 'border-emerald-700 bg-emerald-50/50 ring-1 ring-emerald-700'
                  : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    6-Month Co-Founder Pass
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                    <Users className="h-3 w-3" />3 plans · 3 seats
                  </span>
                </div>
                <div className="text-right">
                  <span className="num text-base font-bold text-slate-900">
                    {prices.cofounder}
                  </span>
                  <div className="text-[10px] text-slate-400">one-time</div>
                </div>
              </div>
              <ul className="mt-2.5 grid grid-cols-1 gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>Full Modules A–L &amp; Studio</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>3 plans (clone &amp; pivot)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>Co-founder alignment survey</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span className="num">500 AI credits / mo</span>
                </li>
              </ul>
            </button>

            {/* Solo Pass */}
            <button
              type="button"
              onClick={() => setSelectedTier('SIX_MONTH_SOLO')}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                selectedTier === 'SIX_MONTH_SOLO'
                  ? 'border-emerald-700 bg-emerald-50/50 ring-1 ring-emerald-700'
                  : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    6-Month Solo Founder Pass
                  </span>
                  <span className="rounded-full border border-[#E8EAE8] bg-[#F6F7F6] px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    1 plan · 1 seat
                  </span>
                </div>
                <div className="text-right">
                  <span className="num text-base font-bold text-slate-900">
                    {prices.solo}
                  </span>
                  <div className="text-[10px] text-slate-400">one-time</div>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                Full access to Modules A–L, hosted validation survey, grant
                compilers, PDF/Word exports, and{' '}
                <span className="num font-medium text-slate-800">250</span> AI
                credits/month.
              </p>
            </button>
          </div>

          {/* Voucher / Cohort Code Link */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6]/80 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Ticket className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                {entitlement.planType === 'APPSUMO_LTD'
                  ? 'Have another license voucher to stack?'
                  : 'Have a cohort, university, or partner voucher code?'}
              </span>
            </div>
            <Link
              href="/redeem"
              className="shrink-0 font-semibold text-emerald-800 hover:underline"
            >
              Redeem code →
            </Link>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex shrink-0 flex-col gap-3 border-t border-[#E8EAE8] bg-[#FAF9F6] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            <span>256-bit encrypted checkout · Instant unlock</span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isRedirecting}
              onClick={onClose}
              className="rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-[#F6F7F6]"
            >
              Not now
            </button>
            <button
              type="button"
              disabled={isRedirecting}
              onClick={() => onStartCheckout(selectedTier)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {isRedirecting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Opening checkout…</span>
                </>
              ) : (
                <>
                  <span>
                    {selectedTier === 'LIVING_VAULT_MONTHLY'
                      ? `Activate Vault (${prices.vaultMonthly})`
                      : selectedTier === 'SIX_MONTH_COFOUNDER'
                        ? `Continue · ${prices.cofounder}`
                        : `Continue · ${prices.solo}`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 3. DELETE STARTUP PLAN CONFIRMATION SHEET                                 */
/* ========================================================================= */

export interface FocusDeletePlanModalProps {
  planToDelete: { id: string; title: string } | null;
  totalPlansCount: number;
  isDeleting: boolean;
  errorMessage: string | null;
  onConfirmDelete: () => void;
  onClose: () => void;
}

export function FocusDeletePlanModal({
  planToDelete,
  totalPlansCount,
  isDeleting,
  errorMessage,
  onConfirmDelete,
  onClose,
}: FocusDeletePlanModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    setAcknowledged(false);
  }, [planToDelete?.id]);

  useEffect(() => {
    if (!planToDelete) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [planToDelete, isDeleting, onClose]);

  if (!planToDelete) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] print:hidden"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fc-delete-plan-title"
        onClick={(e) => e.stopPropagation()}
        className="q flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.16)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8EAE8] bg-[#FAF9F6] px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                Permanent Removal
              </div>
              <h2
                id="fc-delete-plan-title"
                className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900"
              >
                Delete startup plan?
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Close delete confirmation"
            className="rounded-xl border border-transparent p-1.5 text-slate-400 transition hover:border-[#E8EAE8] hover:bg-white hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5 text-xs">
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
            <div className="font-semibold text-slate-900">
              &ldquo;{planToDelete.title}&rdquo;
            </div>
            <p className="mt-1 leading-relaxed text-slate-600">
              Deleting this plan permanently removes its saved answers across
              Modules A–L, hosted surveys, parked questions, financial models,
              and Business Plan Studio versions.
            </p>
          </div>

          <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-800">
              What stays untouched:
            </strong>{' '}
            Your founder account, pass entitlement
            {totalPlansCount > 1
              ? `, and your ${totalPlansCount - 1} other startup ${
                  totalPlansCount - 1 === 1 ? 'plan' : 'plans'
                }`
              : ' (a fresh blank workspace will be created automatically)'}
            .
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E8EAE8] bg-white p-3 transition hover:bg-[#F6F7F6]/60">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              disabled={isDeleting}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-rose-600"
            />
            <span className="leading-snug text-slate-700">
              I understand that deleting{' '}
              <strong className="font-semibold text-slate-900">
                {planToDelete.title}
              </strong>{' '}
              cannot be undone.
            </span>
          </label>

          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-medium text-rose-900">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#E8EAE8] bg-[#FAF9F6] px-6 py-3.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="rounded-xl border border-[#E8EAE8] bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-[#F6F7F6]"
          >
            Keep plan
          </button>
          <button
            type="button"
            disabled={isDeleting || !acknowledged}
            onClick={onConfirmDelete}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Deleting…</span>
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete plan permanently</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
