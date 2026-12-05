'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Gift,
  Layers,
  Loader2,
  Printer,
  Save,
} from 'lucide-react';
import { formatPlanCurrency } from '@/lib/localization';
import type {
  CohortFounderPlanSummary,
  CohortStartupMasterDocumentData,
} from '@/app/actions/cohort-portal';
import {
  reviewCohortMilestoneClaimAction,
  updateCohortStartupMentorNoteAction,
} from '@/app/actions/cohort-portal';
import {
  buildMasterDocumentMarkdown,
  buildMasterDocumentStandaloneHtml,
} from '@/lib/export/master-document-brief';

export interface CohortStartupMasterDocumentViewProps {
  data: CohortStartupMasterDocumentData;
}

interface ChapterBlock {
  id: string;
  num: string;
  title: string;
  done: boolean;
  narrative?: string;
  facts: Array<[string, string]>;
}

export function CohortStartupMasterDocumentView({
  data,
}: CohortStartupMasterDocumentViewProps) {
  const router = useRouter();
  const { facts, plan, startup, story, cohort } = data;
  const money = (amount: number) =>
    formatPlanCurrency(Math.round(Number(amount) || 0), facts.currency || 'EUR');

  // Navigation & UI state
  const [activeChapterId, setActiveChapterId] = useState<string>('ch-01');
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  // Mentor Note state
  const [mentorNote, setMentorNote] = useState<string>(
    startup.mentorNotes || data.mentorNotes || ''
  );
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  // Milestone Approval state
  const [milestoneStatus, setMilestoneStatus] = useState<string>(
    startup.milestoneStatus || 'IN_PROGRESS'
  );
  const [isApprovingMilestone, setIsApprovingMilestone] = useState(false);

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3200);
  }

  const chapters = useMemo<ChapterBlock[]>(() => {
    const cleanFacts = (
      pairs: Array<[string, string | number | undefined | null]>
    ): Array<[string, string]> =>
      pairs
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
        .map(([k, v]) => [k, String(v)]);

    return [
      {
        id: 'ch-01',
        num: '01',
        title: 'Concept & Founder Fit',
        done: facts.hasModuleA,
        narrative: facts.proposedSolution || facts.coreProblem || plan.oneLinerSummary,
        facts: cleanFacts([
          ['Core Problem', facts.coreProblem],
          ['Target Customer', facts.targetCustomer],
          ['Unfair Advantage', facts.unfairAdvantage],
          ['Founder Commitment', facts.weeklyHoursLabel],
          ['Starting Budget', facts.startingBudgetLabel],
        ]),
      },
      {
        id: 'ch-02',
        num: '02',
        title: 'Market, Beachhead & Export',
        done: facts.hasModuleB,
        narrative: facts.whySwitchOneSentence || facts.competitiveEdgeSummary,
        facts: cleanFacts([
          ['Beachhead Segment', facts.beachheadSegment],
          ['Decision Maker', facts.decisionMakerRole],
          ['Export Scope', facts.exportScopeLabel],
          [
            'SOM / SAM / TAM',
            [facts.somFormatted, facts.samFormatted, facts.tamFormatted].some(
              (v) => v && String(v).trim() !== ''
            )
              ? `${facts.somFormatted || '—'} / ${facts.samFormatted || '—'} / ${facts.tamFormatted || '—'}`
              : undefined,
          ],
          ['Competitors Mapped', facts.competitorsCount > 0 ? `${facts.competitorsCount} (${facts.competitorNames.slice(0, 3).join(', ')})` : undefined],
        ]),
      },
      {
        id: 'ch-03',
        num: '03',
        title: 'Customer Validation Proof',
        done: facts.hasModuleC,
        narrative: facts.surveyHeadlineInsight || facts.sampleCustomerQuote,
        facts: cleanFacts([
          ['Survey Responses', `${facts.totalSurveyResponses} completed (${facts.waitlistOptInsCount} waitlist opt-ins)`],
          ['1-on-1 Interviews', `${facts.interviewsCount} logged (${facts.strongSignalInterviewsCount} strong signal)`],
          ['Willingness to Pay', startup.willingnessToPay],
        ]),
      },
      {
        id: 'ch-04',
        num: '04',
        title: 'Product & Technical Build',
        done: facts.hasModuleD,
        narrative: facts.executiveProductBriefSummary || facts.technicalMeritNarrative,
        facts: cleanFacts([
          ['Product Track', facts.productTrackLabel],
          ['Form Factor', facts.formFactorLabel],
          ['Launch Timeline', facts.launchTimelineLabel],
          ['Work Packages', facts.workPackagesCount > 0 ? `${facts.workPackagesCount} WPs (${money(facts.totalWorkPackagesCost)})` : undefined],
          ['Channel Ownership', `${facts.ownedChannelsSharePercent}% Owned / ${facts.rentedChannelsSharePercent}% Rented`],
        ]),
      },
      {
        id: 'ch-05',
        num: '05',
        title: 'Team, Equity & 3-Year Hiring',
        done: facts.hasModuleF,
        narrative: facts.executiveTeamCapabilityNarrative,
        facts: cleanFacts([
          ['Team Structure', facts.teamStructurePostureLabel],
          ['Promoters Logged', `${facts.teamMembersCount} members`],
          [
            'Founder Equity Split',
            facts.equitySplitSummary.hasConfiguredSplit &&
            facts.equitySplitSummary.allocations.length > 0
              ? facts.equitySplitSummary.allocations
                  .map(
                    (a) =>
                      `${a.name} ${a.fullyDilutedPercent.toFixed(1)}% FD (${a.dayOnePercent.toFixed(1)}% Day-1)`
                  )
                  .join(' · ')
              : undefined,
          ],
          [
            'Cap Table & Pool',
            facts.equitySplitSummary.hasConfiguredSplit
              ? `${facts.equitySplitSummary.optionPoolPercent.toFixed(1)}% Future Hire Pool (${facts.equitySplitSummary.remainingUnassignedPoolPercent.toFixed(1)}% unassigned) · ${facts.equitySplitSummary.vestingScheduleLabel}`
              : undefined,
          ],
          [
            'Cap Table Notes',
            facts.equitySplitSummary.hasConfiguredSplit &&
            facts.equitySplitSummary.rationaleNotes?.trim()
              ? facts.equitySplitSummary.rationaleNotes.trim()
              : undefined,
          ],
          ['Planned Hires (3-Yr)', `${facts.plannedHiresCount} roles`],
          ['Monthly Survival Burn', facts.monthlyNetSurvivalBurnTotal > 0 ? money(facts.monthlyNetSurvivalBurnTotal) : undefined],
          [
            'Co-Founder Alignment',
            facts.hasModuleF || startup.coFounderScore > 0
              ? `${startup.coFounderScore}%`
              : 'Not started',
          ],
        ]),
      },
      {
        id: 'ch-06',
        num: '06',
        title: 'Operations & Risk Register',
        done: facts.hasModuleE,
        narrative: facts.executiveOperationsSummaryNarrative || facts.endToEndFulfillmentNarrative,
        facts: cleanFacts([
          ['Fulfillment Mode', facts.fulfillmentModeLabel],
          ['Premises Setup', facts.premisesModeLabel],
          ['Equipment CapEx', facts.equipmentItemsCount > 0 ? `${facts.equipmentItemsCount} items (${money(facts.totalEquipmentCapexExVat)} ex-VAT)` : undefined],
          ['Risks Logged', facts.riskItemsCount > 0 ? `${facts.riskItemsCount} risks` : undefined],
          ['Top Risk & Mitigation', facts.topRiskTitleAndMitigation],
        ]),
      },
      {
        id: 'ch-07',
        num: '07',
        title: 'Pricing & Unit Economics',
        done: facts.hasModuleH,
        narrative: facts.executiveCommercialSummaryNarrative,
        facts: cleanFacts([
          ['Revenue Model', facts.revenueModelVehicleLabel],
          ['Blended Net Price', facts.blendedAveragePriceNet > 0 ? money(facts.blendedAveragePriceNet) : undefined],
          ['Year 1 Turnover', facts.year1ProjectedNetTurnover > 0 ? money(facts.year1ProjectedNetTurnover) : undefined],
          ['Year 3 Turnover', facts.year3ProjectedNetTurnover > 0 ? money(facts.year3ProjectedNetTurnover) : undefined],
          ['Sales Motion', facts.primarySalesMotionLabel],
        ]),
      },
      {
        id: 'ch-08',
        num: '08',
        title: 'Go-to-Market & First 10',
        done: facts.hasModuleI,
        narrative: facts.executiveMarketingSummaryNarrative || facts.elevatorHook140,
        facts: cleanFacts([
          ['First 10 Strategy', facts.first10ArchetypeLabel],
          ['Pilot Prospects', facts.first10ProspectsCount > 0 ? `${facts.first10ProspectsCount} tracked (${facts.committedOrPilotProspectsCount} committed)` : undefined],
          ['Monthly Marketing Budget', facts.monthlyMarketingBudget > 0 ? money(facts.monthlyMarketingBudget) : undefined],
          ['LTV / CAC Ratio', facts.calculatedLtvToCacRatio > 0 ? `${facts.calculatedLtvToCacRatio.toFixed(1)}x` : undefined],
        ]),
      },
      {
        id: 'ch-09',
        num: '09',
        title: '3-Year Financials & 36m Cashflow',
        done: facts.hasModuleJ,
        narrative: facts.executiveFinancialSummaryNarrative || facts.writtenFinancialAssumptionsBlock,
        facts: cleanFacts([
          ['Cost Posture', facts.operatingCostPostureLabel],
          ['Monthly Fixed Overheads', facts.monthlyFixedOverheadsTotal > 0 ? money(facts.monthlyFixedOverheadsTotal) : undefined],
          ['Day-1 Bank Cash', facts.startingCashBalanceDay1 > 0 ? money(facts.startingCashBalanceDay1) : undefined],
          ['External Funding Mapped', facts.totalExternalFundingMapped > 0 ? money(facts.totalExternalFundingMapped) : undefined],
          ['Customer Collection', facts.customerCollectionTimingLabel],
        ]),
      },
      {
        id: 'ch-10',
        num: '10',
        title: 'Grants, Loans & Tax Relief',
        done: facts.hasModuleK,
        narrative: facts.executiveFundingSummaryNarrative,
        facts: cleanFacts([
          ['Primary Grant Track', startup.grantFocus || facts.selectedGrantKey],
          ['Assessor Readiness', `${facts.overallAssessorReadinessScore || startup.overallProgress}%`],
          ['Free Grants Allocated', facts.totalGrantsAllocated > 0 ? money(facts.totalGrantsAllocated) : undefined],
          ['Opt-In Loans Allocated', facts.totalLoansAllocated > 0 ? money(facts.totalLoansAllocated) : '€0 (Off)'],
          ['Cash Bridge Strategy', facts.bridgeStrategyLabel],
        ]),
      },
      {
        id: 'ch-11',
        num: '11',
        title: 'Getting Set Up (Launchpad)',
        done: facts.hasModuleG,
        narrative: facts.registeredEntityName
          ? `${facts.registeredEntityName} (${facts.legalEntityStructureLabel || 'LTD'}) — ${facts.opsReadinessPercent}% launchpad readiness.`
          : undefined,
        facts: cleanFacts([
          ['Operations Readiness', `${facts.opsReadinessPercent}%`],
          ['Legal Entity', facts.registeredEntityName || facts.legalEntityStructureLabel],
          ['Domain & Email', [facts.primaryDomain, facts.officialBusinessEmail].filter(Boolean).join(' · ')],
          ['Business Bank', facts.bankProviderLabel],
          ['Bookkeeping & VAT', [facts.accountingSoftwareLabel, facts.vatStatusLabel].filter(Boolean).join(' · ')],
        ]),
      },
      {
        id: 'ch-12',
        num: '12',
        title: 'Business Plan & Grant Pack',
        done: facts.hasModuleL,
        narrative: facts.compilerModeLabel
          ? `Compiled in ${facts.compilerModeLabel} mode for ${facts.targetAgencyOrCommitteeName || 'committee review'}.`
          : undefined,
        facts: cleanFacts([
          ['Compiler Mode', facts.compilerModeLabel],
          ['Submission Objective', facts.submissionObjectiveLabel],
          ['Target Ask', facts.targetFundingAskAmount > 0 ? money(facts.targetFundingAskAmount) : undefined],
          ['Pre-Flight Audit Score', facts.contradictionAuditScore > 0 ? `${facts.contradictionAuditScore}%` : undefined],
        ]),
      },
    ];
  }, [facts, plan.oneLinerSummary, startup, money]);

  const handleVentureChange = (targetPlanId: string) => {
    if (!targetPlanId || targetPlanId === plan.id) return;
    router.push(`/cohort-portal/${cohort.id}/startups/${targetPlanId}`);
  };

  const handleSaveMentorNote = async () => {
    setIsSavingNote(true);
    try {
      const res = await updateCohortStartupMentorNoteAction({
        planId: plan.id,
        mentorNote,
      });
      if (res.success) {
        setNoteSavedToast(true);
        showToast('success', 'Mentor intelligence note saved.');
        setTimeout(() => setNoteSavedToast(false), 2200);
      } else {
        showToast('error', res.error || 'Failed to save mentor note.');
      }
    } catch {
      showToast('error', 'Network error while saving note.');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleApproveMilestone = async () => {
    setIsApprovingMilestone(true);
    try {
      const res = await reviewCohortMilestoneClaimAction({
        planId: plan.id,
        decision: 'APPROVE',
        approvalNotes: 'Approved via Master Document review portal.',
      });
      if (res.success) {
        setMilestoneStatus('REWARD_ACTIVATED');
        showToast('success', 'Milestone reward approved & founder notified.');
      } else {
        showToast('error', res.error || 'Failed to approve milestone.');
      }
    } catch {
      showToast('error', 'Network error approving milestone.');
    } finally {
      setIsApprovingMilestone(false);
    }
  };

  const buildExportInput = () => ({
    plan,
    founderName: startup.founders,
    brainDumpText: plan.brainDumpText || '',
    conceptCanvas: plan.conceptCanvas || {
      coreProblem: '',
      targetCustomer: '',
      proposedSolution: '',
      unfairAdvantage: '',
      revenueAndGrantFit: '',
    },
    founderMotivation: plan.founderMotivation || {
      primaryMotivation: 'SCALE_STARTUP' as const,
      weeklyHoursAvailable: '40_PLUS_HRS' as const,
      twelveMonthSuccessVision: '',
    },
    teamAndBudget: plan.teamAndBudget || {
      teamStructureType: 'SOLO_FOUNDER' as const,
      skillCoverage: 'BUILD_IN_HOUSE' as const,
      startingBudgetBracket: 'UNDER_1K' as const,
      teamAndFundingNotes: '',
    },
    founderRealityCheck: plan.founderRealityCheck || {
      industryConnection: 'LIVED_IT_INSIDER' as const,
      personalIncomeUrgency: 'NO_RUSH_12M_PLUS' as const,
      dealbreakers: [],
      growthTradeoff: 'BOOTSTRAP_100_CONTROL' as const,
      biggestWorryPreset: 'WILL_THEY_PAY' as const,
      biggestWorryNotes: '',
    },
    moduleABlindSpots: plan.thingsToConsider || [],
    whiteLabelEnabled: false,
    story,
    showUpcomingChaptersRoadmap: true,
  });

  const handleDownloadHtml = () => {
    const htmlContent = buildMasterDocumentStandaloneHtml(buildExportInput());
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug =
      plan.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'startup';
    link.href = url;
    link.download = `${safeSlug}-cohort-master-document.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('success', 'Downloaded standalone HTML dossier.');
  };

  const handleCopyMarkdown = async () => {
    const md = buildMasterDocumentMarkdown(buildExportInput());
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      showToast('success', 'Copied Markdown dossier to clipboard.');
      setTimeout(() => setCopiedMarkdown(false), 2200);
    } catch {
      showToast('error', 'Could not copy to clipboard.');
    }
  };

  const blindSpots = plan.thingsToConsider || [];

  return (
    <div className="flex min-h-screen flex-col bg-surface font-sans text-slate-900 lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible print:bg-white">
      {/* STICKY WHITE TOPBAR (Hidden in Print PDF) */}
      <header className="no-print print:hidden flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/cohort-portal/${encodeURIComponent(cohort.id)}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200/70"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cohort</span>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-slate-900">
                {plan.title}
              </span>
              <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 sm:inline-flex">
                Master Document
              </span>
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {startup.founders} · {cohort.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data.founderPlans && data.founderPlans.length > 1 ? (
            <div className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs md:flex">
              <Layers className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <select
                aria-label="Switch Venture Plan"
                value={plan.id}
                onChange={(e) => handleVentureChange(e.target.value)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
              >
                {data.founderPlans.map((p: CohortFounderPlanSummary) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.overallProgress}%)
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="hidden items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface sm:inline-flex"
          >
            {copiedMarkdown ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedMarkdown ? 'Copied' : 'Copy MD'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="hidden items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            <span>HTML</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print PDF</span>
          </button>
        </div>
      </header>

      {/* 3-COLUMN EDITORIAL BOOK LAYOUT */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12 print:block">
        {/* LEFT STICKY 12-CHAPTER TOC (Hidden in Print) */}
        <aside className="no-print print:hidden hidden overflow-y-auto border-r border-line bg-white p-4 xl:col-span-2 xl:block scroll-thin">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            12 Chapters
          </div>
          <nav className="space-y-0.5 text-xs">
            {chapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveChapterId(ch.id);
                  document
                    .getElementById(ch.id)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition ${
                  activeChapterId === ch.id
                    ? 'bg-emerald-50 font-semibold text-emerald-900'
                    : 'text-slate-600 hover:bg-surface'
                }`}
              >
                <span className="truncate">
                  <span className="mr-1 font-mono text-[10.5px] text-slate-400">
                    {ch.num}
                  </span>
                  {ch.title}
                </span>
                <span
                  className={
                    ch.done ? 'text-emerald-700' : 'text-slate-300'
                  }
                >
                  {ch.done ? '✓' : '○'}
                </span>
              </button>
            ))}
          </nav>
        </aside>

        {/* CENTER EDITORIAL BOOK PAPER */}
        <main className="min-h-0 overflow-y-auto bg-surface p-5 sm:p-8 lg:col-span-8 xl:col-span-7 print:overflow-visible print:bg-white print:p-0 scroll-thin">
          <article className="mx-auto max-w-[700px] rounded-2xl border border-line bg-white px-7 py-9 font-sans sm:px-11 sm:py-12 print:max-w-none print:border-none print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>Whole-Picture Startup Master Document</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-800">
                {startup.overallProgress}% complete ({facts.activeChaptersCount}/12 chapters)
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title}
            </h1>
            {plan.oneLinerSummary ? (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {plan.oneLinerSummary}
              </p>
            ) : null}

            {/* 4 Executive Snapshot Tiles */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 tabular-nums sm:grid-cols-4">
              <div className="rounded-xl bg-emerald-50 p-3.5">
                <div className="text-lg font-semibold text-slate-900">
                  {facts.hasModuleK || facts.hasModuleL
                    ? `${facts.overallAssessorReadinessScore || startup.modulesBreakdown.grantPack}%`
                    : `${startup.modulesBreakdown.grantPack}%`}
                </div>
                <div className="text-[11px] text-slate-500">
                  Grant readiness
                </div>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <div className="text-lg font-semibold text-slate-900">
                  {facts.totalSurveyResponses}
                </div>
                <div className="text-[11px] text-slate-500">Survey proofs</div>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <div className="text-lg font-semibold text-slate-900">
                  {facts.interviewsCount}
                </div>
                <div className="text-[11px] text-slate-500">Interviews</div>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <div className="text-lg font-semibold text-slate-900">
                  {startup.coFounderScore}%
                </div>
                <div className="text-[11px] text-slate-500">Team readiness</div>
              </div>
            </div>

            {/* Woven Executive Story */}
            {(story.paragraph1OpportunityAndMarket ||
              story.paragraph2ValidationAndProduct ||
              story.paragraph3OperationsAndExecution) && (
              <section className="mt-8 rounded-2xl border border-line bg-surface/60 p-5 text-sm leading-relaxed text-slate-700 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Executive Summary
                </div>
                {story.paragraph1OpportunityAndMarket ? (
                  <p>{story.paragraph1OpportunityAndMarket}</p>
                ) : null}
                {story.paragraph2ValidationAndProduct ? (
                  <p>{story.paragraph2ValidationAndProduct}</p>
                ) : null}
                {story.paragraph3OperationsAndExecution ? (
                  <p>{story.paragraph3OperationsAndExecution}</p>
                ) : null}
              </section>
            )}

            {/* 12 Verified Chapters */}
            <div className="mt-8 divide-y divide-slate-100">
              {chapters.map((ch) => (
                <section key={ch.id} id={ch.id} className="scroll-mt-6 py-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                        {ch.num}
                      </span>
                      <h2 className="text-base font-semibold text-slate-900">
                        {ch.title}
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        ch.done
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-surface text-slate-500'
                      }`}
                    >
                      {ch.done ? '✓ Verified' : 'Not started'}
                    </span>
                  </div>

                  {ch.narrative ? (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {ch.narrative}
                    </p>
                  ) : !ch.done ? (
                    <p className="mt-2 text-xs italic text-slate-400">
                      Founder has not completed this chapter yet.
                    </p>
                  ) : null}

                  {ch.facts.length > 0 ? (
                    <dl className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-surface/50 p-3.5 text-xs sm:grid-cols-2">
                      {ch.facts.map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <dt className="text-[11px] text-slate-400">{k}</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-slate-800">
                            {v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </section>
              ))}
            </div>
          </article>
        </main>

        {/* RIGHT STICKY MENTOR & DIRECTOR RAIL (Hidden in Print) */}
        <aside className="no-print print:hidden min-h-0 overflow-y-auto border-l border-line bg-white p-5 lg:col-span-4 xl:col-span-3 scroll-thin">
          <div className="space-y-4 text-xs">
            {/* Milestone Approval Card */}
            {milestoneStatus === 'CLAIMED_PARTNER_NOTIFIED' ? (
              <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center gap-1.5 font-semibold text-amber-950">
                  <Gift className="h-3.5 w-3.5 text-amber-700" />
                  <span>Milestone Claim Waiting</span>
                </div>
                <p className="leading-relaxed text-amber-900">
                  Founder passed the batch gate ({startup.overallProgress}%) and
                  requested partner perk activation.
                </p>
                <button
                  type="button"
                  disabled={isApprovingMilestone}
                  onClick={handleApproveMilestone}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isApprovingMilestone ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Approve &amp; Activate Perk
                </button>
              </div>
            ) : milestoneStatus === 'REWARD_ACTIVATED' ? (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>Milestone Reward Activated</span>
              </div>
            ) : null}

            {/* Private Mentor Intelligence Note */}
            <div className="space-y-2.5 rounded-2xl border border-line bg-white p-4">
              <div className="font-semibold text-slate-900">
                Director &amp; Mentor Note (Staff Only)
              </div>
              <textarea
                rows={4}
                value={mentorNote}
                onChange={(e) => setMentorNote(e.target.value)}
                placeholder="Log private committee feedback, blockers, or grant follow-ups..."
                className="w-full rounded-xl border border-line bg-surface/60 p-2.5 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 focus:bg-white sm:text-xs"
              />
              <button
                type="button"
                disabled={isSavingNote}
                onClick={handleSaveMentorNote}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {isSavingNote ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>
                  {noteSavedToast ? '✓ Saved to Cohort Log' : 'Save Mentor Note'}
                </span>
              </button>
            </div>

            {/* Watchpoints & Blind Spots */}
            <div className="space-y-2.5 rounded-2xl border border-line bg-white p-4">
              <div className="font-semibold text-slate-900">
                Watchpoints &amp; Blind Spots ({blindSpots.length + (startup.mentorFlag ? 1 : 0)})
              </div>
              {startup.mentorFlag ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <div className="font-semibold text-amber-950">
                    Cohort Flag
                  </div>
                  <div className="mt-0.5 text-[11px] text-amber-900">
                    {startup.mentorFlag}
                  </div>
                </div>
              ) : null}
              {blindSpots.length === 0 && !startup.mentorFlag ? (
                <div className="text-[11px] text-slate-400">
                  No open blind spots flagged.
                </div>
              ) : (
                blindSpots.slice(0, 4).map((b, i) => (
                  <div
                    key={b.id || i}
                    className={`rounded-xl border p-3 ${
                      b.severity === 'CRITICAL' || b.severity === 'WARNING'
                        ? 'border-amber-200 bg-amber-50/70'
                        : 'border-line bg-surface/60'
                    }`}
                  >
                    <div className="font-semibold text-slate-900">
                      {b.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      {b.suggestedAction || b.explanation}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Verified Identity */}
            <div className="space-y-1.5 rounded-2xl border border-line bg-white p-4 text-[11.5px] text-slate-600">
              <div className="text-xs font-semibold text-slate-900">
                Verified Startup Profile
              </div>
              <div>
                Founder:{' '}
                <strong className="text-slate-800">{startup.founders}</strong>
              </div>
              <div>
                Email:{' '}
                <strong className="text-slate-800">
                  {startup.verifiedWorkEmail || data.founderEmail}
                </strong>
              </div>
              {startup.verifiedDomain || facts.primaryDomain ? (
                <div>
                  Domain:{' '}
                  <strong className="text-slate-800">
                    {startup.verifiedDomain || facts.primaryDomain}
                  </strong>
                </div>
              ) : null}
              <div>
                Grant Focus:{' '}
                <strong className="text-emerald-800">
                  {startup.grantFocus || 'Standard Track'}
                </strong>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* TOAST */}
      {toast ? (
        <div
          className={`no-print print:hidden fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.type === 'error' ? 'bg-red-700' : 'bg-slate-900'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
