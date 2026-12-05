'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Loader2,
  Pencil,
  Printer,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { formatPlanCurrency } from '@/lib/localization';
import { isGrantCheckerSupportedForCountry } from '@/lib/grants/module-a-grant-checker';
import type { BlindSpotItem } from '@/db/schema';
import type { ModuleCode } from '@/lib/entitlements';
import type {
  ActiveStartupPlan,
  SavedConceptCanvas,
  SavedFounderMotivation,
  SavedFounderRealityCheck,
  SavedMasterDocumentData,
  SavedTeamAndBudget,
} from '@/lib/auth/session-store';
import {
  buildDeterministicMasterStory,
  buildMasterDocumentMarkdown,
  buildMasterDocumentStandaloneHtml,
  extractMasterDocumentVerifiedFacts,
  sanitizeSurveyTerminologyForReader,
} from '@/lib/export/master-document-brief';

export interface FocusMasterDocumentViewProps {
  plan: ActiveStartupPlan;
  founderName: string;
  brainDumpText: string;
  conceptCanvas: SavedConceptCanvas;
  founderMotivation: SavedFounderMotivation;
  teamAndBudget: SavedTeamAndBudget;
  founderRealityCheck: SavedFounderRealityCheck;
  moduleABlindSpots: BlindSpotItem[];
  whiteLabelEnabled?: boolean;
  isVaultReadonly?: boolean;
  onJumpToModule: (moduleCode: ModuleCode) => void;
  onSaveMasterDocumentData: (data: SavedMasterDocumentData) => Promise<void>;
  onWeaveStoryWithAi: (
    facts: ReturnType<typeof extractMasterDocumentVerifiedFacts>
  ) => Promise<{
    allowed: boolean;
    reason?: string;
    story: SavedMasterDocumentData;
    engineMode: 'gemini-2.5-flash' | 'smart-synthesizer';
  }>;
}

interface MasterChapterItem {
  id: string;
  num: string;
  moduleCode: ModuleCode;
  moduleShortName: string;
  title: string;
  synced: boolean;
  narrative?: string;
  facts: Array<[string, string]>;
}

export function FocusMasterDocumentView({
  plan,
  founderName,
  brainDumpText,
  conceptCanvas,
  founderMotivation,
  teamAndBudget,
  founderRealityCheck,
  moduleABlindSpots,
  whiteLabelEnabled = false,
  isVaultReadonly = false,
  onJumpToModule,
  onSaveMasterDocumentData,
  onWeaveStoryWithAi,
}: FocusMasterDocumentViewProps) {
  const facts = useMemo(
    () =>
      extractMasterDocumentVerifiedFacts({
        plan,
        founderName,
        brainDumpText,
        conceptCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
        moduleABlindSpots,
        whiteLabelEnabled,
      }),
    [
      plan,
      founderName,
      brainDumpText,
      conceptCanvas,
      founderMotivation,
      teamAndBudget,
      founderRealityCheck,
      moduleABlindSpots,
      whiteLabelEnabled,
    ]
  );

  const deterministicStory = useMemo(
    () => buildDeterministicMasterStory(facts),
    [facts]
  );

  const effectiveStory: SavedMasterDocumentData = useMemo(() => {
    const saved = plan.masterDocumentData;
    const savedTs = saved?.lastSavedAt ? Date.parse(saved.lastSavedAt) : 0;
    const latestUpstreamTs = Math.max(
      plan.moduleHData?.lastSavedAt ? Date.parse(plan.moduleHData.lastSavedAt) : 0,
      plan.moduleJData?.lastSavedAt ? Date.parse(plan.moduleJData.lastSavedAt) : 0,
      plan.moduleKData?.lastSavedAt ? Date.parse(plan.moduleKData.lastSavedAt) : 0
    );
    const hasStaleZeroFinancials =
      facts.monthlyFixedOverheadsTotal > 0 &&
      Boolean(
        saved?.paragraph3OperationsAndExecution?.includes('€0/mo in fixed overheads') ||
          saved?.paragraph3OperationsAndExecution?.includes('£0/mo in fixed overheads')
      );
    if (
      saved?.paragraph1OpportunityAndMarket &&
      !hasStaleZeroFinancials &&
      !(latestUpstreamTs > savedTs && saved.aiEngineUsed !== 'gemini-2.5-flash')
    ) {
      return {
        ...deterministicStory,
        ...saved,
        paragraph1OpportunityAndMarket: sanitizeSurveyTerminologyForReader(
          saved.paragraph1OpportunityAndMarket
        ),
        paragraph2ValidationAndProduct: sanitizeSurveyTerminologyForReader(
          saved.paragraph2ValidationAndProduct ||
            deterministicStory.paragraph2ValidationAndProduct
        ),
        paragraph3OperationsAndExecution: sanitizeSurveyTerminologyForReader(
          saved.paragraph3OperationsAndExecution ||
            deterministicStory.paragraph3OperationsAndExecution
        ),
      };
    }
    return deterministicStory;
  }, [
    plan.masterDocumentData,
    plan.moduleHData?.lastSavedAt,
    plan.moduleJData?.lastSavedAt,
    plan.moduleKData?.lastSavedAt,
    facts.monthlyFixedOverheadsTotal,
    deterministicStory,
  ]);

  const [activeChapterId, setActiveChapterId] = useState<string>('exec-story');
  const [isWeaving, setIsWeaving] = useState(false);
  const [isEditingStory, setIsEditingStory] = useState(false);
  const [isSavingStory, setIsSavingStory] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [draftP1, setDraftP1] = useState(
    effectiveStory.paragraph1OpportunityAndMarket
  );
  const [draftP2, setDraftP2] = useState(
    effectiveStory.paragraph2ValidationAndProduct
  );
  const [draftP3, setDraftP3] = useState(
    effectiveStory.paragraph3OperationsAndExecution
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const currency = facts.currency;

  const chapters: MasterChapterItem[] = useMemo(() => {
    const modDFacts: Array<[string, string]> = [];
    if (facts.productTrackLabel) {
      modDFacts.push(['Business track', facts.productTrackLabel]);
    }
    if (facts.formFactorLabel) {
      modDFacts.push(['Product format', facts.formFactorLabel]);
    }
    if (facts.v1MustHaveTitles.length > 0) {
      modDFacts.push([
        'Phase 1 launch scope',
        `${facts.v1MustHaveTitles.length} core parts (${facts.v1MustHaveTitles.slice(0, 3).join(', ')}${facts.v1MustHaveTitles.length > 3 ? '…' : ''})`,
      ]);
    }
    if (facts.deferredPostV1Titles.length > 0) {
      modDFacts.push([
        'Phase 2 / later',
        `${facts.deferredPostV1Titles.length} parts sequenced`,
      ]);
    }
    if (facts.workPackagesCount > 0) {
      modDFacts.push([
        'Work plan',
        `${facts.workPackagesCount} work packages${facts.totalWorkPackagesCost > 0 ? ` · ${formatPlanCurrency(facts.totalWorkPackagesCost, currency)}` : ''}`,
      ]);
    }
    if (facts.ownedChannelsSharePercent > 0 || facts.rentedChannelsSharePercent > 0) {
      modDFacts.push([
        'Channel mix',
        `${facts.ownedChannelsSharePercent}% owned · ${facts.rentedChannelsSharePercent}% rented`,
      ]);
    }

    return [
      {
        id: 'ch-a',
        num: '01',
        moduleCode: 'MOD_A_IDEATION',
        moduleShortName: 'Idea',
        title: 'Concept & Vision',
        synced: facts.hasModuleA,
        narrative:
          facts.proposedSolution ||
          facts.coreProblem ||
          facts.brainDumpText ||
          undefined,
        facts: [
          ['Core problem', facts.coreProblem],
          ['Target customer', facts.targetCustomer],
          ['Unfair advantage', facts.unfairAdvantage],
          ['HQ & markets', `${facts.countryName} (${currency}) · ${facts.targetMarketsLabel}`],
          ['Team & starting budget', `${facts.teamStructureLabel} · ${facts.startingBudgetLabel}`],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-b',
        num: '02',
        moduleCode: 'MOD_B_MARKET',
        moduleShortName: 'Market',
        title: 'Market & Competitive Edge',
        synced: facts.hasModuleB,
        narrative:
          facts.competitiveEdgeSummary || facts.whySwitchOneSentence || undefined,
        facts: [
          ['Beachhead customer', facts.beachheadSegment],
          ['Buyer model', facts.buyerModelLabel],
          ['SOM / SAM / TAM', facts.somAnnualRevenue > 0 ? `${facts.somFormatted} / ${facts.samFormatted} / ${facts.tamFormatted}` : ''],
          ['Competitors mapped', facts.competitorsCount > 0 ? `${facts.competitorsCount} (${facts.competitorNames.slice(0, 3).join(', ')})` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-c',
        num: '03',
        moduleCode: 'MOD_C_SURVEYS_FEEDBACK',
        moduleShortName: 'Surveys',
        title: 'Customer Validation Proof',
        synced: facts.hasModuleC,
        narrative:
          sanitizeSurveyTerminologyForReader(facts.surveyHeadlineInsight) ||
          facts.sampleCustomerQuote ||
          undefined,
        facts: [
          ['Survey responses', facts.totalSurveyResponses > 0 ? `${facts.totalSurveyResponses} responses (${facts.realSurveyResponses} live)` : ''],
          ['Waitlist opt-ins', facts.waitlistOptInsCount > 0 ? `${facts.waitlistOptInsCount} leads` : ''],
          ['1-on-1 interviews', facts.interviewsCount > 0 ? `${facts.interviewsCount} logged (avg pain ${facts.avgInterviewPainScore}/5)` : ''],
          ['Top pain themes', facts.topValidatedPainPoints.slice(0, 2).join(' · ')],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-d',
        num: '04',
        moduleCode: 'MOD_D_PRODUCT_BUILD',
        moduleShortName: 'Product',
        title: 'Product, Build & Work Plan',
        synced: facts.hasModuleD,
        narrative:
          facts.ahaMomentNarrative ||
          facts.executiveProductBriefSummary ||
          undefined,
        facts: modDFacts,
      },
      {
        id: 'ch-e',
        num: '05',
        moduleCode: 'MOD_E_OPERATIONS',
        moduleShortName: 'Operations',
        title: 'Operations, Premises & Risks',
        synced: facts.hasModuleE,
        narrative:
          facts.executiveOperationsSummaryNarrative ||
          facts.endToEndFulfillmentNarrative ||
          undefined,
        facts: [
          ['Fulfilment mode', facts.fulfillmentModeLabel],
          ['Premises', facts.premisesModeLabel ? `${facts.premisesModeLabel}${facts.monthlyPremisesCost > 0 ? ` (${formatPlanCurrency(facts.monthlyPremisesCost, currency)}/mo)` : ''}` : ''],
          ['Equipment & CapEx', facts.equipmentItemsCount > 0 ? `${facts.equipmentItemsCount} items · ${formatPlanCurrency(facts.totalEquipmentCapexExVat, currency)}` : ''],
          ['Risks & compliance', facts.riskItemsCount > 0 || facts.complianceItemsCount > 0 ? `${facts.riskItemsCount} risks · ${facts.complianceItemsCount} compliance items` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-f',
        num: '06',
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        moduleShortName: 'Team',
        title: 'Team, Roles & Survival Budget',
        synced: facts.hasModuleF,
        narrative: facts.executiveTeamCapabilityNarrative || undefined,
        facts: [
          ['Team structure', facts.teamStructurePostureLabel],
          ['Founders & roles', facts.teamMembersCount > 0 ? `${facts.teamMembersCount} members (${facts.teamMemberSummaries.map((m) => m.name).slice(0, 3).join(', ')})` : ''],
          [
            'Founder equity split',
            facts.equitySplitSummary.hasConfiguredSplit &&
            facts.equitySplitSummary.allocations.length > 0
              ? facts.equitySplitSummary.allocations
                  .map(
                    (a) =>
                      `${a.name} ${a.fullyDilutedPercent.toFixed(1)}% FD (${a.dayOnePercent.toFixed(1)}% Day-1)`
                  )
                  .join(' · ')
              : '',
          ],
          [
            'Cap table & pool',
            facts.equitySplitSummary.hasConfiguredSplit
              ? `${facts.equitySplitSummary.optionPoolPercent.toFixed(1)}% Future Hire Pool (${facts.equitySplitSummary.remainingUnassignedPoolPercent.toFixed(1)}% unassigned) · ${facts.equitySplitSummary.vestingScheduleLabel}`
              : '',
          ],
          [
            'Cap table notes',
            facts.equitySplitSummary.hasConfiguredSplit &&
            facts.equitySplitSummary.rationaleNotes?.trim()
              ? facts.equitySplitSummary.rationaleNotes.trim()
              : '',
          ],
          ['Personal survival burn', facts.monthlyNetSurvivalBurnTotal > 0 ? `${formatPlanCurrency(facts.monthlyNetSurvivalBurnTotal, currency)}/mo` : ''],
          ['Planned hires', facts.plannedHiresCount > 0 ? `${facts.plannedHiresCount} roles scheduled` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-g',
        num: '07',
        moduleCode: 'MOD_G_LAUNCHPAD',
        moduleShortName: 'Launchpad',
        title: 'Launchpad & Company Setup',
        synced: facts.hasModuleG,
        narrative: facts.registeredEntityName
          ? `${facts.registeredEntityName} (${facts.legalEntityStructureLabel || 'Legal entity'}) setup tracked at ${facts.opsReadinessPercent}% operational readiness.`
          : undefined,
        facts: [
          ['Readiness score', facts.opsReadinessPercent > 0 ? `${facts.opsReadinessPercent}% ready` : ''],
          ['Legal entity', facts.legalEntityStructureLabel],
          ['Domain & email', [facts.primaryDomain, facts.officialBusinessEmail].filter(Boolean).join(' · ')],
          ['Banking & accounting', [facts.bankProviderLabel, facts.accountingSoftwareLabel].filter(Boolean).join(' · ')],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-h',
        num: '08',
        moduleCode: 'MOD_H_REVENUE',
        moduleShortName: 'Pricing',
        title: 'Pricing & Breakeven',
        synced: facts.hasModuleH,
        narrative: facts.executiveCommercialSummaryNarrative || undefined,
        facts: [
          ['Revenue model', facts.revenueModelVehicleLabel],
          ['Blended average price', facts.blendedAveragePriceNet > 0 ? formatPlanCurrency(facts.blendedAveragePriceNet, currency) : ''],
          ['Year 1 projected turnover', facts.year1ProjectedNetTurnover > 0 ? formatPlanCurrency(facts.year1ProjectedNetTurnover, currency) : ''],
          ['Year 1 target customers', facts.year1TargetCustomers > 0 ? `${facts.year1TargetCustomers} customers` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-i',
        num: '09',
        moduleCode: 'MOD_I_MARKETING',
        moduleShortName: 'Marketing',
        title: 'Marketing & First 10 Customers',
        synced: facts.hasModuleI,
        narrative:
          facts.elevatorHook140 ||
          facts.executiveMarketingSummaryNarrative ||
          undefined,
        facts: [
          ['First 10 playbook', facts.first10ArchetypeLabel],
          ['Monthly marketing budget', facts.monthlyMarketingBudget > 0 ? `${formatPlanCurrency(facts.monthlyMarketingBudget, currency)}/mo` : ''],
          ['CAC / LTV', facts.calculatedCashCac > 0 ? `${formatPlanCurrency(facts.calculatedCashCac, currency)} CAC · ${formatPlanCurrency(facts.calculatedLtv, currency)} LTV` : ''],
          ['Pipeline tracked', facts.first10ProspectsCount > 0 ? `${facts.first10ProspectsCount} prospects (${facts.committedOrPilotProspectsCount} committed)` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      {
        id: 'ch-j',
        num: '10',
        moduleCode: 'MOD_J_FINANCE',
        moduleShortName: 'Finance',
        title: 'Financials & Cashflow',
        synced: facts.hasModuleJ,
        narrative: facts.executiveFinancialSummaryNarrative || undefined,
        facts: [
          ['Monthly fixed overheads', facts.monthlyFixedOverheadsTotal > 0 ? `${formatPlanCurrency(facts.monthlyFixedOverheadsTotal, currency)}/mo` : ''],
          ['Day-1 starting cash', facts.startingCashBalanceDay1 > 0 ? formatPlanCurrency(facts.startingCashBalanceDay1, currency) : ''],
          ['External funding mapped', facts.totalExternalFundingMapped > 0 ? formatPlanCurrency(facts.totalExternalFundingMapped, currency) : ''],
          ['Funding strategy', facts.primaryFundingStrategyLabel],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
      ...(isGrantCheckerSupportedForCountry(plan.hqCountryCode) &&
      plan.fundingTrackMode !== 'COMMERCIAL_ONLY'
        ? [
            {
              id: 'ch-k',
              num: '11',
              moduleCode: 'MOD_K_GRANTS_FUNDING' as ModuleCode,
              moduleShortName: 'Grants',
              title: 'Grants, Loans & Tax Relief',
              synced: facts.hasModuleK,
              narrative: facts.executiveFundingSummaryNarrative || undefined,
              facts: [
                [
                  'Target funding gap',
                  facts.totalTargetFundingGap > 0
                    ? formatPlanCurrency(facts.totalTargetFundingGap, currency)
                    : '',
                ],
                [
                  'Grants allocated',
                  facts.totalGrantsAllocated > 0
                    ? formatPlanCurrency(facts.totalGrantsAllocated, currency)
                    : '',
                ],
                [
                  'Readiness score',
                  facts.overallAssessorReadinessScore > 0
                    ? `${facts.overallAssessorReadinessScore}%`
                    : '',
                ],
                ['Bridge strategy', facts.bridgeStrategyLabel],
              ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
            },
          ]
        : []),
      {
        id: 'ch-l',
        num:
          isGrantCheckerSupportedForCountry(plan.hqCountryCode) &&
          plan.fundingTrackMode !== 'COMMERCIAL_ONLY'
            ? '12'
            : '11',
        moduleCode: 'MOD_L_BUSINESS_PLAN',
        moduleShortName: 'Plan',
        title: 'Compiled Plan & Submission',
        synced: facts.hasModuleL,
        narrative:
          facts.executiveDossierSummary ||
          facts.executiveHookStatement ||
          undefined,
        facts: [
          ['Compiler mode', facts.compilerModeLabel],
          ['Target agency / panel', facts.targetAgencyOrCommitteeName],
          ['Funding ask', facts.targetFundingAskAmount > 0 ? formatPlanCurrency(facts.targetFundingAskAmount, currency) : ''],
          ['Compiled length', facts.totalCompiledWordCount > 0 ? `${facts.totalCompiledWordCount.toLocaleString()} words across ${facts.compiledSectionsCount} sections` : ''],
        ].filter(([, v]) => Boolean(v && v.trim())) as Array<[string, string]>,
      },
    ];
  }, [facts, currency]);

  const scrollToSection = (sectionId: string) => {
    setActiveChapterId(sectionId);
    const el = document.getElementById(`master-sec-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleWeaveWithAi = async () => {
    if (isVaultReadonly || isWeaving) return;
    setIsWeaving(true);
    try {
      const res = await onWeaveStoryWithAi(facts);
      if (res?.allowed && res.story) {
        setDraftP1(
          sanitizeSurveyTerminologyForReader(
            res.story.paragraph1OpportunityAndMarket
          )
        );
        setDraftP2(
          sanitizeSurveyTerminologyForReader(
            res.story.paragraph2ValidationAndProduct
          )
        );
        setDraftP3(
          sanitizeSurveyTerminologyForReader(
            res.story.paragraph3OperationsAndExecution
          )
        );
        await onSaveMasterDocumentData(res.story);
        notify('Executive story woven from your synced chapters');
      } else if (res?.reason) {
        notify(res.reason);
      }
    } finally {
      setIsWeaving(false);
    }
  };

  const handleSaveEditedStory = async () => {
    if (isVaultReadonly || isSavingStory) return;
    setIsSavingStory(true);
    try {
      await onSaveMasterDocumentData({
        ...effectiveStory,
        paragraph1OpportunityAndMarket: draftP1.trim(),
        paragraph2ValidationAndProduct: draftP2.trim(),
        paragraph3OperationsAndExecution: draftP3.trim(),
        isCustomEdited: true,
        lastWeavedAt: new Date().toISOString(),
      });
      setIsEditingStory(false);
      notify('Executive story saved');
    } finally {
      setIsSavingStory(false);
    }
  };

  const exportParams = {
    plan,
    founderName,
    brainDumpText,
    conceptCanvas,
    founderMotivation,
    teamAndBudget,
    founderRealityCheck,
    moduleABlindSpots,
    whiteLabelEnabled,
    story: effectiveStory,
    showUpcomingChaptersRoadmap: false,
  };

  const handlePrintPdf = () => {
    const html = buildMasterDocumentStandaloneHtml(exportParams);
    const win = window.open('', '_blank', 'width=980,height=780');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 350);
    }
  };

  const handleDownloadHtml = () => {
    const html = buildMasterDocumentStandaloneHtml(exportParams);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(facts.planTitle || 'master-document').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-master-document.html`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Master Document HTML downloaded');
  };

  const handleCopyMarkdown = async () => {
    const md = buildMasterDocumentMarkdown(exportParams);
    await navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
    notify('Copied Markdown to clipboard');
  };

  return (
    <div className="relative grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[270px_1fr] print:block print:h-auto print:overflow-visible">
      {/* Left Sticky Editorial Table of Contents */}
      <aside className="no-print flex flex-col overflow-y-auto border-b border-line bg-white p-5 lg:border-b-0 lg:border-r scroll-thin print:hidden">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Master Document
          </div>
          <div className="mt-1 truncate text-base font-semibold text-slate-900">
            {facts.planTitle}
          </div>
          <div className="mt-1 text-xs font-medium text-emerald-800">
            <span className="tabular-nums">{facts.activeChaptersCount}</span> of{' '}
            <span className="tabular-nums">12</span> chapters synced
          </div>
        </div>

        <nav className="mt-5 flex-1 space-y-0.5">
          <button
            type="button"
            onClick={() => scrollToSection('exec-story')}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
              activeChapterId === 'exec-story'
                ? 'bg-emerald-50 font-semibold text-emerald-950'
                : 'text-slate-600 hover:bg-surface'
            }`}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
            <span className="truncate">Executive Story</span>
          </button>

          {chapters.map((ch) => {
            const active = activeChapterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToSection(ch.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                  active
                    ? 'bg-emerald-50 font-semibold text-emerald-950'
                    : 'text-slate-600 hover:bg-surface'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      ch.synced ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  />
                  <span className="tabular-nums text-[10px] text-slate-400">
                    {ch.num}
                  </span>
                  <span className="truncate">{ch.title}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="mt-5 space-y-2 border-t border-line pt-4">
          {!isVaultReadonly ? (
            <button
              type="button"
              disabled={isWeaving}
              onClick={handleWeaveWithAi}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {isWeaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )}
              {isWeaving ? 'Weaving story…' : 'Weave story with AI'}
            </button>
          ) : null}

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="flex items-center justify-center gap-1 rounded-xl border border-line bg-white py-2 text-[11px] font-medium text-slate-700 transition hover:bg-surface"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="flex items-center justify-center gap-1 rounded-xl border border-line bg-white py-2 text-[11px] font-medium text-slate-700 transition hover:bg-surface"
            >
              <Download className="h-3.5 w-3.5" />
              HTML
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="flex items-center justify-center gap-1 rounded-xl border border-line bg-white py-2 text-[11px] font-medium text-slate-700 transition hover:bg-surface"
            >
              {copiedMd ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedMd ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </aside>

      {/* Right Editorial Paper Document */}
      <div className="overflow-y-auto bg-surface px-5 py-8 sm:px-10 sm:py-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
        <article className="mx-auto max-w-[740px] rounded-2xl border border-line bg-white px-7 py-9 font-sans sm:px-12 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
          {/* Masthead */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-7">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                Living Master Document
              </div>
              <h1 className="mt-1.5 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[32px]">
                {facts.planTitle}
              </h1>
              <p className="mt-1.5 text-xs text-slate-500">
                Prepared by {facts.founderName} · {facts.countryName} ({currency}) ·{' '}
                {facts.industryCategory}
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <span className="tabular-nums">{facts.activeChaptersCount}/12</span>{' '}
              synced
            </span>
          </header>

          {/* Executive Story */}
          <section
            id="master-sec-exec-story"
            className="scroll-mt-6 border-b border-slate-100 py-8"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Executive Story
              </h2>
              {!isVaultReadonly ? (
                isEditingStory ? (
                  <div className="no-print flex items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => setIsEditingStory(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSavingStory}
                      onClick={handleSaveEditedStory}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" />
                      {isSavingStory ? 'Saving…' : 'Save story'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftP1(effectiveStory.paragraph1OpportunityAndMarket);
                      setDraftP2(effectiveStory.paragraph2ValidationAndProduct);
                      setDraftP3(
                        effectiveStory.paragraph3OperationsAndExecution
                      );
                      setIsEditingStory(true);
                    }}
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline print:hidden"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit story
                  </button>
                )
              ) : null}
            </div>

            {isEditingStory ? (
              <div className="mt-4 space-y-3">
                {[
                  ['Opportunity & Market', draftP1, setDraftP1],
                  ['Validation & Product', draftP2, setDraftP2],
                  ['Execution & Commercial Path', draftP3, setDraftP3],
                ].map(([label, val, setter]) => (
                  <div key={label as string}>
                    <label className="text-[11px] font-medium text-slate-500">
                      {label as string}
                    </label>
                    <textarea
                      rows={3}
                      value={val as string}
                      onChange={(e) =>
                        (setter as React.Dispatch<React.SetStateAction<string>>)(
                          e.target.value
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base leading-relaxed text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-[15px] leading-[1.75] text-slate-800">
                <p>{effectiveStory.paragraph1OpportunityAndMarket}</p>
                <p>{effectiveStory.paragraph2ValidationAndProduct}</p>
                <p>{effectiveStory.paragraph3OperationsAndExecution}</p>
              </div>
            )}
          </section>

          {/* 12 Synced Chapters */}
          <div className="divide-y divide-slate-100">
            {chapters.map((ch) => (
              <section
                key={ch.id}
                id={`master-sec-${ch.id}`}
                className={`scroll-mt-6 py-7 transition ${
                  activeChapterId === ch.id
                    ? '-mx-4 rounded-xl bg-emerald-50/25 px-4 print:mx-0 print:rounded-none print:bg-transparent print:px-0'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-xs font-semibold text-emerald-800">
                      {ch.num}
                    </span>
                    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {ch.title}
                    </h2>
                    {!ch.synced ? (
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-slate-400">
                        Not started
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToModule(ch.moduleCode)}
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline print:hidden"
                  >
                    {ch.synced
                      ? `Edit in ${ch.moduleShortName}`
                      : `Start ${ch.moduleShortName}`}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {ch.synced ? (
                  <>
                    {ch.narrative ? (
                      <p className="mt-3 text-[15px] leading-[1.75] text-slate-800">
                        {ch.narrative}
                      </p>
                    ) : null}
                    {ch.facts.length > 0 ? (
                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {ch.facts.map(([k, v]) => (
                          <div
                            key={k}
                            className="avoid-break-inside rounded-xl bg-surface/80 px-3.5 py-2.5 text-xs"
                          >
                            <div className="text-[11px] text-slate-400">{k}</div>
                            <div className="mt-0.5 font-medium text-slate-800">
                              {v}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-2.5 text-xs text-slate-400">
                    This chapter will populate automatically once you record
                    inputs in <b>{ch.moduleShortName}</b>.
                  </p>
                )}
              </section>
            ))}
          </div>
        </article>
      </div>

      {toast ? (
        <div className="no-print pointer-events-none fixed bottom-6 right-6 z-40 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg print:hidden">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
