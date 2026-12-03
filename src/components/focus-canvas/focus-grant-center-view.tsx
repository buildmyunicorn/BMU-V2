'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Landmark,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  ActiveStartupPlan,
  GrantApplicationStatusType,
  SavedGrantApplicationTracker,
  SavedGrantCenterData,
} from '@/lib/auth/session-store';
import type { ModuleCode } from '@/lib/entitlements';
import {
  DETAILED_GRANT_PORTALS,
  IRELAND_LEO_OFFICES,
  type LeoOfficeDirectoryItem,
} from '@/lib/grants/grant-directory';
import {
  evaluatePlanGrantReadiness,
  type EvaluatedGrantReadiness,
} from '@/lib/grants/grant-readiness-evaluator';
import { isGrantCheckerSupportedForCountry } from '@/lib/grants/module-a-grant-checker';
import { answerQuestionFromStartupPlanAction } from '@/app/actions/grant-applications';
import { FocusBigRing } from './focus-primitives';

export interface FocusGrantCenterViewProps {
  plan: ActiveStartupPlan;
  founderName?: string;
  selectedCountry?: string;
  isVaultReadonly?: boolean;
  onNavigateToModule: (moduleCode: ModuleCode, targetStep?: number) => void;
  onOpenBusinessPlanStudio?: () => void;
  onBackToDashboard?: () => void;
  onUpdatePlanGrantCenterData?: (
    updater: (prev: ActiveStartupPlan) => ActiveStartupPlan
  ) => void;
  onUpdateGrantCenterData?: (updatedData: SavedGrantCenterData) => void;
}

const STATUS_OPTIONS: Array<{
  value: GrantApplicationStatusType;
  label: string;
}> = [
  { value: 'NOT_STARTED', label: 'Not started' },
  { value: 'PREPARING_PLAN', label: 'Preparing plan' },
  { value: 'ADVISOR_CALL_BOOKED', label: 'Advisor call booked' },
  { value: 'PORTAL_SUBMITTED', label: 'Portal submitted' },
  { value: 'APPROVED_WON', label: 'Approved / Letter of Offer' },
  { value: 'UNSUCCESSFUL', label: 'Needs rework' },
];

export function FocusGrantCenterView({
  plan,
  founderName = 'Founder',
  selectedCountry,
  isVaultReadonly = false,
  onNavigateToModule,
  onOpenBusinessPlanStudio,
  onBackToDashboard,
  onUpdatePlanGrantCenterData,
  onUpdateGrantCenterData,
}: FocusGrantCenterViewProps) {
  const targetCountry = (
    selectedCountry ||
    plan.hqCountryCode ||
    'IE'
  ).toUpperCase();
  const isSupported = isGrantCheckerSupportedForCountry(targetCountry);
  const isUK = targetCountry === 'GB';

  const availableGrants = useMemo(() => {
    return DETAILED_GRANT_PORTALS.filter(
      (g) => g.countryCode === (isUK ? 'GB' : 'IE')
    );
  }, [isUK]);

  const [selectedGrantSlug, setSelectedGrantSlug] = useState<string>(
    plan.grantCenterData?.activeGrantSlug ||
      availableGrants[0]?.slug ||
      'ie-leo-feasibility-study-grant'
  );

  const activeGrant = useMemo(() => {
    return (
      availableGrants.find((g) => g.slug === selectedGrantSlug) ||
      availableGrants[0] ||
      DETAILED_GRANT_PORTALS[0]
    );
  }, [availableGrants, selectedGrantSlug]);

  const readiness: EvaluatedGrantReadiness = useMemo(() => {
    return evaluatePlanGrantReadiness(plan, activeGrant.slug);
  }, [plan, activeGrant.slug]);

  const currentTracker: SavedGrantApplicationTracker = useMemo(() => {
    return (
      plan.grantCenterData?.applications?.[activeGrant.slug] || {
        grantSlug: activeGrant.slug,
        status: 'NOT_STARTED',
        selectedLeoOfficeId: 'leo-dublin-city',
      }
    );
  }, [plan.grantCenterData, activeGrant.slug]);

  const [selectedLeoId, setSelectedLeoId] = useState<string>(
    currentTracker.selectedLeoOfficeId || 'leo-dublin-city'
  );

  const selectedLeoOffice: LeoOfficeDirectoryItem = useMemo(() => {
    return (
      IRELAND_LEO_OFFICES.find((o) => o.id === selectedLeoId) ||
      IRELAND_LEO_OFFICES[0]
    );
  }, [selectedLeoId]);

  const [showCompletedChecks, setShowCompletedChecks] = useState(false);
  const [customQuestionInput, setCustomQuestionInput] = useState('');
  const [targetLength, setTargetLength] = useState<
    'SHORT' | 'STANDARD' | 'DETAILED'
  >('STANDARD');
  const [assessorLens, setAssessorLens] = useState<
    | 'ECONOMIC_EXPORT'
    | 'R_AND_D_INNOVATION'
    | 'UNDERWRITING_REPAYMENT'
    | 'COMMERCIAL_INVESTOR'
  >(isUK ? 'UNDERWRITING_REPAYMENT' : 'ECONOMIC_EXPORT');
  const [isGeneratingAnswer, setIsGeneratingAnswer] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const grantQuestions = useMemo(() => {
    return (plan.grantCenterData?.customQuestions || []).filter(
      (q) => !q.grantSlug || q.grantSlug === activeGrant.slug
    );
  }, [plan.grantCenterData?.customQuestions, activeGrant.slug]);

  const missingItems = useMemo(
    () => readiness.items.filter((i) => !i.isComplete),
    [readiness.items]
  );
  const completedItems = useMemo(
    () => readiness.items.filter((i) => i.isComplete),
    [readiness.items]
  );

  const advisorEmailBody = useMemo(() => {
    const resolvedName = founderName?.trim() || 'Founder';
    const companyTitle = plan.title || 'Our Startup';
    const oneLiner =
      plan.oneLinerSummary ||
      plan.conceptCanvas?.proposedSolution ||
      'validated commercial venture';
    const sector = plan.industryCategory || 'Startup';

    if (isUK) {
      return `Dear ${activeGrant.agency} Enquiries Team,

I am writing regarding our upcoming application for the ${activeGrant.name} (${activeGrant.headlineAmount}).

Venture Summary:
• Company: ${companyTitle} (${sector})
• Core Solution: ${oneLiner}
• Readiness: Business plan, customer discovery, and 36-month cashflow projections prepared.

We would welcome guidance on the upcoming assessment window and any supporting schedules required alongside our online submission.

Kind regards,
${resolvedName}
${companyTitle}`;
    }

    return `Dear ${selectedLeoOffice.name} Business Advisor,

I am writing to request a short 20-minute pre-application advisory call to review our eligibility for the ${activeGrant.name} (${activeGrant.headlineAmount}).

Project Summary:
• Venture: ${companyTitle} (${sector})
• Core Concept: ${oneLiner}
• Location: ${selectedLeoOffice.countyOrCity}
• Readiness: Commercial plan, market sizing, customer discovery, and 3-year cashflow projections prepared.

Could you let us know your availability ahead of your upcoming Evaluation Committee deadline?

Kind regards,
${resolvedName}
${companyTitle}`;
  }, [plan, activeGrant, selectedLeoOffice, founderName, isUK]);

  function persistGrantCenterUpdate(
    updater: (prev: SavedGrantCenterData) => SavedGrantCenterData
  ) {
    const currentData = plan.grantCenterData || {};
    const updatedData = updater(currentData);
    onUpdateGrantCenterData?.(updatedData);
    onUpdatePlanGrantCenterData?.((prev) => ({
      ...prev,
      grantCenterData: updatedData,
    }));
  }

  function handleSelectGrant(slug: string) {
    setSelectedGrantSlug(slug);
    setShowCompletedChecks(false);
    setErrorBanner(null);
    const savedLeo =
      plan.grantCenterData?.applications?.[slug]?.selectedLeoOfficeId;
    if (savedLeo) {
      setSelectedLeoId(savedLeo);
    }
    persistGrantCenterUpdate((prev) => ({
      ...prev,
      activeGrantSlug: slug,
    }));
  }

  function handleUpdateStatus(status: GrantApplicationStatusType) {
    persistGrantCenterUpdate((prev) => {
      const existingApps = prev.applications || {};
      return {
        ...prev,
        applications: {
          ...existingApps,
          [activeGrant.slug]: {
            ...(existingApps[activeGrant.slug] || {
              grantSlug: activeGrant.slug,
            }),
            status,
            selectedLeoOfficeId: selectedLeoId,
            lastUpdatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }

  function handleSelectLeoOffice(leoId: string) {
    setSelectedLeoId(leoId);
    persistGrantCenterUpdate((prev) => {
      const existingApps = prev.applications || {};
      const existingTracker = existingApps[activeGrant.slug] || {
        grantSlug: activeGrant.slug,
        status: 'NOT_STARTED' as GrantApplicationStatusType,
      };
      return {
        ...prev,
        applications: {
          ...existingApps,
          [activeGrant.slug]: {
            ...existingTracker,
            selectedLeoOfficeId: leoId,
            lastUpdatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }

  async function handleGenerateAnswer(overrideQuestion?: string) {
    const qText = (overrideQuestion ?? customQuestionInput).trim();
    if (!qText || isGeneratingAnswer || isVaultReadonly) return;

    setIsGeneratingAnswer(true);
    setErrorBanner(null);
    try {
      const result = await answerQuestionFromStartupPlanAction({
        planId: plan.id,
        questionText: qText,
        grantSlug: activeGrant.slug,
        targetLength,
        assessorLens,
        planSnapshot: plan,
      });

      if (result.success && result.question) {
        const savedQ = result.question;
        persistGrantCenterUpdate((prev) => ({
          ...prev,
          customQuestions: [savedQ, ...(prev.customQuestions || [])],
        }));
        setCustomQuestionInput('');
      } else {
        setErrorBanner(
          result.error || 'Could not draft an answer right now. Please try again.'
        );
      }
    } catch {
      setErrorBanner('Network error while drafting answer.');
    } finally {
      setIsGeneratingAnswer(false);
    }
  }

  function handleDeleteSavedQuestion(questionId: string) {
    if (isVaultReadonly) return;
    persistGrantCenterUpdate((prev) => ({
      ...prev,
      customQuestions: (prev.customQuestions || []).filter(
        (q) => q.id !== questionId
      ),
    }));
  }

  async function copyToClipboard(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (key === 'EMAIL') {
        setCopiedEmail(true);
        setTimeout(() => setCopiedEmail(false), 2200);
      } else {
        setCopiedId(key);
        setTimeout(() => setCopiedId(null), 2200);
      }
    } catch {
      // Ignore clipboard failure
    }
  }

  if (!isSupported) {
    return (
      <div className="mx-auto my-14 max-w-lg rounded-2xl border border-line bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-surface text-slate-700">
          <Landmark className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
          Grant workflows are tailored for Ireland &amp; the UK
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Official agency links, county advisor contacts, and underwriting
          checklists are currently live for IE and GB plans (your plan is set to{' '}
          <span className="num font-medium text-slate-700">{targetCountry}</span>
          ).
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
            >
              ← Back to Home
            </button>
          )}
          {onOpenBusinessPlanStudio && (
            <button
              type="button"
              onClick={onOpenBusinessPlanStudio}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Open Business Plan Studio →
            </button>
          )}
        </div>
      </div>
    );
  }

  const isLeoGrant =
    activeGrant.agency.includes('LEO') ||
    activeGrant.slug.startsWith('ie-leo-');
  const directPortalUrl =
    !isUK &&
    isLeoGrant &&
    selectedLeoOffice?.portalUrl &&
    activeGrant.slug !== 'ie-leo-grow-digital-voucher'
      ? selectedLeoOffice.portalUrl
      : activeGrant.directPortalUrl;

  const portalShortName =
    activeGrant.submissionSoftwarePlatform?.split('/')[0]?.trim() ||
    `${activeGrant.agency} portal`;

  // Supporting attachment readiness derived from plan
  const hasStudioDraft = Boolean(
    (plan.moduleLData?.versions || []).some((v) =>
      (v.sections || []).some(
        (s) => (s.compiledResponseText || '').trim().length > 40
      )
    )
  );
  const hasFinanceReady = readiness.items.some(
    (i) => i.moduleCode === 'MOD_J_FINANCE' && i.isComplete
  );
  const quotesItem = readiness.items.find((i) =>
    i.key.toLowerCase().includes('quote')
  );
  const hasQuotesReady = quotesItem ? quotesItem.isComplete : true;
  const hasTaxAndBankReady =
    plan.moduleGData?.step3?.state === 'ALREADY_HAVE' ||
    plan.moduleGData?.step5?.state === 'ALREADY_HAVE';

  const attachmentRows: Array<{
    label: string;
    ready: boolean;
    onClick: () => void;
  }> = [
    {
      label: 'Grant Business Plan PDF',
      ready: hasStudioDraft,
      onClick: () => {
        if (onOpenBusinessPlanStudio) {
          onOpenBusinessPlanStudio();
        } else {
          onNavigateToModule('MOD_L_BUSINESS_PLAN', 1);
        }
      },
    },
    {
      label: '3-Year Cashflow Model',
      ready: hasFinanceReady,
      onClick: () => onNavigateToModule('MOD_J_FINANCE', 1),
    },
    {
      label: '3 Written Supplier Quotes',
      ready: hasQuotesReady,
      onClick: () => onNavigateToModule('MOD_E_OPERATIONS', 2),
    },
    {
      label: isUK
        ? 'UK Bank & Survival Budget'
        : 'Tax Clearance (eTC) & Bank',
      ready: hasTaxAndBankReady,
      onClick: () => onNavigateToModule('MOD_G_LAUNCHPAD', 3),
    },
  ];

  return (
    <div className="min-h-full bg-white">
      <div className="q mx-auto grid max-w-[1040px] grid-cols-1 gap-10 px-4 py-8 sm:px-8 sm:py-10 lg:grid-cols-[1fr_300px]">
        {/* ================================================================= */}
        {/* LEFT COLUMN: CALM CONVERSATIONAL FLOW                             */}
        {/* ================================================================= */}
        <div className="min-w-0 space-y-10">
          {/* Grant Selector Pills */}
          <div
            role="tablist"
            aria-label="Available grants"
            className="flex flex-wrap gap-2"
          >
            {availableGrants.map((g) => {
              const isSelected = g.slug === activeGrant.slug;
              return (
                <button
                  key={g.slug}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectGrant(g.slug)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-900'
                      : 'border-line bg-white font-medium text-slate-600 hover:bg-surface hover:text-slate-900'
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>

          {/* Grant Title, Plain-English Summary & Golden Rule */}
          <div>
            <div className="text-xs font-medium text-emerald-800">
              {activeGrant.agency} · {activeGrant.keyDeadlinesOrWindows}
            </div>
            <h1 className="mt-1.5 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[32px]">
              {activeGrant.name}
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-500">
              {activeGrant.matchRateDescription}.{' '}
              <span className="text-slate-700">
                {activeGrant.goldenRuleWarning}
              </span>
            </p>
          </div>

          {/* --------------------------------------------------------------- */}
          {/* SECTION 1: BEFORE YOU APPLY (MISSING ITEMS FIRST)               */}
          {/* --------------------------------------------------------------- */}
          <section className="space-y-3.5 border-t border-line pt-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Before you apply
              </h2>
              {completedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCompletedChecks((v) => !v)}
                  className="text-xs font-medium text-emerald-800 hover:underline"
                >
                  {showCompletedChecks
                    ? 'Hide completed'
                    : `Show ${completedItems.length} completed ✓`}
                </button>
              )}
            </div>

            {missingItems.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-3.5 text-sm font-medium text-emerald-900">
                <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  All {readiness.totalCount} requirements are complete in your
                  plan.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {missingItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {item.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateToModule(item.moduleCode, item.stepNumber)
                      }
                      className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-semibold text-emerald-800 hover:underline sm:self-center"
                    >
                      <span>{item.actionPrompt}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showCompletedChecks && completedItems.length > 0 && (
              <div className="divide-y divide-line rounded-2xl border border-line bg-surface/40 px-4 py-1">
                {completedItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 py-2.5 text-xs text-slate-600"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 font-bold text-emerald-700">
                        ✓
                      </span>
                      <div>
                        <span className="font-medium text-slate-800">
                          {item.title}
                        </span>
                        <span className="ml-1.5 text-slate-500">
                          — {item.summary}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateToModule(item.moduleCode, item.stepNumber)
                      }
                      className="shrink-0 text-[11px] text-slate-400 hover:text-slate-700"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* --------------------------------------------------------------- */}
          {/* SECTION 2: PASTE ANY PORTAL QUESTION                            */}
          {/* --------------------------------------------------------------- */}
          <section className="space-y-4 border-t border-line pt-7">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paste a portal question
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Copy any question from the {portalShortName} form to draft a
                factual answer strictly from your saved plan.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerateAnswer();
              }}
              className="rounded-2xl border border-line bg-surface/60 p-4 transition focus-within:border-emerald-700 focus-within:bg-white"
            >
              <textarea
                rows={3}
                value={customQuestionInput}
                onChange={(e) => setCustomQuestionInput(e.target.value)}
                disabled={isGeneratingAnswer || isVaultReadonly}
                placeholder={`Paste the exact question from the ${portalShortName} form...`}
                className="w-full bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-[15px]"
              />

              {/* Quick Sample Starters */}
              {!customQuestionInput.trim() && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  <button
                    type="button"
                    disabled={isVaultReadonly || isGeneratingAnswer}
                    onClick={() =>
                      setCustomQuestionInput(
                        isUK
                          ? 'Explain how the funds will be deployed and how repayments remain affordable in a downside scenario.'
                          : 'Demonstrate how this project creates export growth and avoids displacing existing local businesses.'
                      )
                    }
                    className="rounded-full border border-line bg-white px-3 py-1 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    {isUK ? 'Try: Use of funds & repayment' : 'Try: Exports & non-displacement'}
                  </button>
                  <button
                    type="button"
                    disabled={isVaultReadonly || isGeneratingAnswer}
                    onClick={() =>
                      setCustomQuestionInput(
                        'Describe what is innovative about your product and your 3-year job creation plan.'
                      )
                    }
                    className="rounded-full border border-line bg-white px-3 py-1 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    Try: Innovation &amp; jobs
                  </button>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Maximum portal word cap"
                    title="Maximum word limit for the portal field — short factual questions stay 1–2 sentences automatically"
                    value={targetLength}
                    onChange={(e) =>
                      setTargetLength(
                        e.target.value as 'SHORT' | 'STANDARD' | 'DETAILED'
                      )
                    }
                    className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base text-slate-700 focus:border-emerald-700 focus:outline-none sm:text-xs"
                  >
                    <option value="SHORT">Max 100w cap</option>
                    <option value="STANDARD">Max 250w cap</option>
                    <option value="DETAILED">Max 400w cap</option>
                  </select>

                  <select
                    aria-label="Assessor lens"
                    value={assessorLens}
                    onChange={(e) =>
                      setAssessorLens(
                        e.target.value as
                          | 'ECONOMIC_EXPORT'
                          | 'R_AND_D_INNOVATION'
                          | 'UNDERWRITING_REPAYMENT'
                          | 'COMMERCIAL_INVESTOR'
                      )
                    }
                    className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base text-slate-700 focus:border-emerald-700 focus:outline-none sm:text-xs"
                  >
                    <option value="ECONOMIC_EXPORT">Exports &amp; jobs lens</option>
                    <option value="R_AND_D_INNOVATION">Technical R&amp;D lens</option>
                    <option value="UNDERWRITING_REPAYMENT">
                      Cashflow &amp; underwriting lens
                    </option>
                    <option value="COMMERCIAL_INVESTOR">
                      Commercial scale lens
                    </option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={
                    !customQuestionInput.trim() ||
                    isGeneratingAnswer ||
                    isVaultReadonly
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-45"
                >
                  {isGeneratingAnswer ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Drafting…</span>
                    </>
                  ) : (
                    <>
                      <span>Draft answer</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {errorBanner && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                {errorBanner}
              </div>
            )}

            {/* Saved Portal Answers */}
            {grantQuestions.length > 0 && (
              <div className="space-y-3 pt-1">
                {grantQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="space-y-3 rounded-2xl border border-line bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="text-sm font-medium text-slate-900">
                        {q.questionText}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(q.answerText, q.id)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-surface"
                        >
                          {copiedId === q.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-700" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {!isVaultReadonly && (
                          <button
                            type="button"
                            title="Remove drafted answer"
                            onClick={() => handleDeleteSavedQuestion(q.id)}
                            className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="doc whitespace-pre-wrap text-[15.5px] leading-[1.75] text-slate-800">
                      {q.answerText}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-[11px] text-slate-400">
                      <span>
                        <span className="num text-slate-500">
                          {
                            (q.answerText || '')
                              .trim()
                              .split(/\s+/)
                              .filter(Boolean).length
                          }
                          w
                        </span>
                        {' · Grounded in: '}
                        <span className="text-slate-600">
                          {(q.sourceModuleCitations || []).join(' · ') ||
                            'Saved plan'}
                        </span>
                      </span>
                      {q.missingDataWarnings &&
                        q.missingDataWarnings.length > 0 && (
                          <span className="text-amber-700">
                            Note: {q.missingDataWarnings[0]}
                          </span>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* --------------------------------------------------------------- */}
          {/* SECTION 3: ADVISOR INTRO NOTE & COUNTY LEO OFFICE               */}
          {/* --------------------------------------------------------------- */}
          <section className="space-y-4 border-t border-line pt-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Advisor intro note
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {isUK
                    ? 'Ready-to-send enquiry note with your Startup Preflight summary.'
                    : 'Most Irish grants unlock after a quick 20-minute chat with your county advisor.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyToClipboard(advisorEmailBody, 'EMAIL')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Copied note</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy note</span>
                  </>
                )}
              </button>
            </div>

            {!isUK && (
              <div className="flex flex-col justify-between gap-2 rounded-2xl border border-line bg-surface/60 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="fc-leo-office-select"
                    className="block text-[11px] text-slate-500"
                  >
                    Local Enterprise Office (31 locations)
                  </label>
                  <select
                    id="fc-leo-office-select"
                    value={selectedLeoId}
                    onChange={(e) => handleSelectLeoOffice(e.target.value)}
                    disabled={isVaultReadonly}
                    className="mt-0.5 w-full bg-transparent text-base font-semibold text-slate-900 focus:outline-none sm:text-sm"
                  >
                    {IRELAND_LEO_OFFICES.map((leo) => (
                      <option key={leo.id} value={leo.id}>
                        {leo.countyOrCity} ({leo.name}) —{' '}
                        {leo.bmwRegion ? '60% BMW match' : '50% match'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="shrink-0 text-xs text-slate-500">
                  <a
                    href={`tel:${selectedLeoOffice.phone.replace(/[^0-9+]/g, '')}`}
                    className="hover:text-slate-900"
                  >
                    {selectedLeoOffice.phone}
                  </a>
                  {' · '}
                  <a
                    href={`mailto:${selectedLeoOffice.generalEmail}`}
                    className="text-emerald-800 hover:underline"
                  >
                    {selectedLeoOffice.generalEmail}
                  </a>
                </div>
              </div>
            )}

            <pre className="whitespace-pre-wrap rounded-2xl bg-surface p-5 font-sans text-sm leading-relaxed text-slate-700">
              {advisorEmailBody}
            </pre>
          </section>
        </div>

        {/* ================================================================= */}
        {/* RIGHT COLUMN: STICKY 132PX READINESS RING & PORTAL CARD           */}
        {/* ================================================================= */}
        <aside className="h-fit space-y-5 rounded-2xl border border-line bg-surface/50 p-6 lg:sticky lg:top-8">
          <div className="flex flex-col items-center pt-1 text-center">
            <FocusBigRing
              percent={readiness.readinessPercentage}
              size={132}
              label="ready"
            />
            <div className="num mt-4 text-lg font-semibold text-slate-900">
              {activeGrant.headlineAmount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              <span className="num">{readiness.completedCount}</span> of{' '}
              <span className="num">{readiness.totalCount}</span> checks ready
            </div>
          </div>

          {/* Pipeline Status Selector */}
          <div className="border-t border-line pt-4">
            <label
              htmlFor="fc-grant-status"
              className="mb-1.5 block text-[11px] text-slate-400"
            >
              Application status
            </label>
            <select
              id="fc-grant-status"
              value={currentTracker.status}
              disabled={isVaultReadonly}
              onChange={(e) =>
                handleUpdateStatus(e.target.value as GrantApplicationStatusType)
              }
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-base font-medium text-slate-800 focus:border-emerald-700 focus:outline-none sm:text-xs"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Supporting Uploads List */}
          <div className="space-y-1.5 border-t border-line pt-4 text-xs">
            <div className="mb-2 text-[11px] text-slate-400">
              Files to attach
            </div>
            {attachmentRows.map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className="flex w-full items-center justify-between rounded-lg py-1.5 text-left text-slate-700 transition hover:text-emerald-800"
              >
                <span className="truncate pr-2">{row.label}</span>
                <span
                  className={
                    row.ready
                      ? 'font-semibold text-emerald-700'
                      : 'text-amber-500'
                  }
                >
                  {row.ready ? '✓' : '•'}
                </span>
              </button>
            ))}
          </div>

          {/* Direct Official Portal CTA */}
          <div className="space-y-2 border-t border-line pt-4">
            <a
              href={directPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              <span>
                Open{' '}
                {!isUK && isLeoGrant
                  ? selectedLeoOffice.name
                  : activeGrant.agency}{' '}
                portal
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {activeGrant.applicationGuideUrl && (
              <a
                href={activeGrant.applicationGuideUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:underline"
              >
                {activeGrant.applicationGuideLabel || 'Official scheme guide'} ↗
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
