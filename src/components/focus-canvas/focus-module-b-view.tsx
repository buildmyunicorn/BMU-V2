'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Globe2,
  Landmark,
  Loader2,
  MoreHorizontal,
  Plus,
  Printer,
  Search,
  ThumbsDown,
  ThumbsUp,
  User,
  X,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import { buildDynamicModuleBBlindSpots } from '@/lib/ai/module-b-blindspots';
import { getBusinessModelProfile } from '@/lib/business-model/archetype';
import {
  buildModuleBMarkdownBrief,
  buildModuleBStandaloneHtmlDocument,
  type ModuleBBriefData,
} from '@/lib/export/module-b-brief';
import type {
  ActiveStartupPlan,
  BeachheadMarketData,
  BuyerModelType,
  BuyingTriggerPreset,
  CompetitorCategoryType,
  CompetitorEntry,
  CompetitorsAndStatusQuoData,
  CompetitiveComparisonRow,
  CompetitiveWedgeData,
  CustomerWorkaroundType,
  EndUserVsDecisionMakerType,
  MarketSizingData,
  SwitchingFrictionReducerType,
  UnfairAdvantageMoatType,
  WhySwitchEdgeType,
  WiderMarketScalePreset,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusCards,
  FocusDraftBox,
  FocusHeading,
  FocusHelpChips,
  FocusPills,
  FocusSlider,
  FocusSplitLayout,
  FocusTextQuestion,
  mapSchemaBlindSpotsToFocusCards,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
} from './focus-primitives';

export interface FocusModuleBViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  whiteLabelEnabled?: boolean;
  stepIndex: number;
  onStepChange: (idx: number) => void;
  annualBreakevenNeed?: number;
  surveyMatchCount?: number;
  surveyTotalCount?: number;
  validatedTypicalSpend?: number;

  onSaveStep1Beachhead: (data: BeachheadMarketData) => Promise<void>;
  onSaveStep2Competitors: (data: CompetitorsAndStatusQuoData) => Promise<void>;
  onScoutCompetitorsWithAi: (params: {
    beachheadSegment: string;
    buyerType: BuyerModelType;
    targetMarkets: string[];
    existingCompetitors: CompetitorEntry[];
  }) => Promise<CompetitorEntry[] | null>;
  onSaveStep3MarketSizing: (data: MarketSizingData) => Promise<void>;
  onEstimateMarketSizingWithAi: (params: {
    beachheadSegment: string;
    buyerType: BuyerModelType;
    targetMarkets: string[];
    currentSegments: MarketSizingData['segments'];
  }) => Promise<{
    segments: MarketSizingData['segments'];
    widerMarketMultiplier: WiderMarketScalePreset;
    sourceAndAssumptionNotes: string;
  } | null>;
  onSaveStep4CompetitiveWedge: (data: CompetitiveWedgeData) => Promise<void>;
  onGenerateCompetitiveEdgeWithAi: (params: {
    beachheadSegment: string;
    competitors: CompetitorEntry[];
    whySwitchEdges: WhySwitchEdgeType[];
    unfairAdvantages: UnfairAdvantageMoatType[];
  }) => Promise<{
    comparisonRows?: CompetitiveComparisonRow[];
    competitiveEdgeSummary?: string;
  } | null>;
  onSaveStep5Complete: (
    thingsToConsider: BlindSpotItem[],
    blindSpotDecisions?: Record<string, BlindSpotTriageDecision>
  ) => Promise<void>;
  onParkQuestion: (text: string) => Promise<void>;
  onOpenSurveysResults: () => void;
  onContinueToModuleC: () => void;
}

const SCALE_MULT_MAP: Record<WiderMarketScalePreset, number> = {
  '3X': 3,
  '5X': 5,
  '10X': 10,
  '20X': 20,
  OTHER: 5,
};

function shortMoney(amount: number, currency: string): string {
  const sym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';
  if (amount >= 1_000_000_000) return `${sym}${(amount / 1_000_000_000).toFixed(1)}b`;
  if (amount >= 1_000_000) return `${sym}${(amount / 1_000_000).toFixed(1)}m`;
  if (amount >= 1_000) return `${sym}${Math.round(amount / 1_000)}k`;
  return `${sym}${Math.round(amount)}`;
}

export function FocusModuleBView({
  plan,
  selectedCountry,
  isVaultReadonly,
  founderName,
  whiteLabelEnabled,
  stepIndex,
  onStepChange,
  annualBreakevenNeed = 0,
  surveyMatchCount = 0,
  surveyTotalCount = 0,
  validatedTypicalSpend = 0,
  onSaveStep1Beachhead,
  onSaveStep2Competitors,
  onScoutCompetitorsWithAi,
  onSaveStep3MarketSizing,
  onEstimateMarketSizingWithAi,
  onSaveStep4CompetitiveWedge,
  onGenerateCompetitiveEdgeWithAi,
  onSaveStep5Complete,
  onParkQuestion,
  onOpenSurveysResults,
  onContinueToModuleC,
}: FocusModuleBViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';

  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isEditingEdgeSummary, setIsEditingEdgeSummary] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isScouting, setIsScouting] = useState(false);
  const [isEstimatingAi, setIsEstimatingAi] = useState(false);
  const [isDraftingEdgeAi, setIsDraftingEdgeAi] = useState(false);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  // Step 1 State (Beachhead)
  const existingBeachhead = plan.moduleBData?.beachhead;
  const [buyerTypes, setBuyerTypes] = useState<BuyerModelType[]>(() => {
    if (existingBeachhead?.buyerTypes?.length) return existingBeachhead.buyerTypes;
    if (existingBeachhead?.buyerType) return [existingBeachhead.buyerType];
    const hintText = `${plan.industryCategory || ''} ${plan.oneLinerSummary || ''} ${plan.conceptCanvas?.targetCustomer || ''} ${plan.conceptCanvas?.proposedSolution || ''}`;
    if (/\bb2b\b|\bsaas\b|shop owner|retailer|business|sme|company|companies|enterprise|clinic|agency/i.test(hintText)) {
      return ['B2B_BUSINESSES'];
    }
    return ['B2C_CONSUMERS'];
  });
  const [otherBuyerText, setOtherBuyerText] = useState(
    existingBeachhead?.otherBuyerModelText || ''
  );
  const [beachheadSegment, setBeachheadSegment] = useState(
    existingBeachhead?.beachheadSegment ||
      plan.conceptCanvas?.targetCustomer ||
      ''
  );
  const [payerSetup, setPayerSetup] = useState<EndUserVsDecisionMakerType>(
    existingBeachhead?.endUserVsDecisionMaker || 'SAME_PERSON'
  );
  const [decisionMakerRole, setDecisionMakerRole] = useState(
    existingBeachhead?.decisionMakerRole || ''
  );
  const isPhysicalIndustry =
    /e-commerce|physical|food|drink|craft|hardware|retail|manufactur/i.test(
      plan.industryCategory || ''
    );
  const [triggerPreset, setTriggerPreset] = useState<BuyingTriggerPreset>(
    existingBeachhead?.buyingTriggerPreset ||
      (isPhysicalIndustry ? 'LIFE_OR_BUSINESS_MILESTONE' : 'MANUAL_TIME_BOTTLENECK')
  );
  const [otherTriggerText, setOtherTriggerText] = useState(
    existingBeachhead?.otherBuyingTriggerText || ''
  );
  const [targetMarkets, setTargetMarkets] = useState<string[]>(
    existingBeachhead?.targetMarketsArray?.length
      ? existingBeachhead.targetMarketsArray
      : plan.targetMarketsArray?.length
        ? plan.targetMarketsArray
        : [selectedCountry]
  );
  const [otherMarketsText, setOtherMarketsText] = useState(
    existingBeachhead?.otherTargetMarketsText || ''
  );

  // Step 2 State (Competitors & Status Quo)
  const existingComp = plan.moduleBData?.competitorsAndStatusQuo;
  const [workarounds, setWorkarounds] = useState<CustomerWorkaroundType[]>(
    existingComp?.currentWorkarounds?.length
      ? existingComp.currentWorkarounds
      : ['DOING_NOTHING_LIVING_WITH_PAIN']
  );
  const [otherWorkaroundText, setOtherWorkaroundText] = useState(
    existingComp?.otherWorkaroundText || ''
  );
  const [competitors, setCompetitors] = useState<
    Array<CompetitorEntry & { posX?: number; posY?: number }>
  >(() => {
    if (existingComp?.competitors?.length) {
      return existingComp.competitors.map((c, idx) => ({
        ...c,
        posX: (c as any).posX ?? [1.3, 3.8, 2.2, 4.3][idx % 4],
        posY: (c as any).posY ?? [4.1, 1.5, 1.2, 2.2][idx % 4],
      }));
    }
    return [];
  });
  const [whySwitchEdges, setWhySwitchEdges] = useState<WhySwitchEdgeType[]>(
    existingComp?.whySwitchEdges?.length
      ? existingComp.whySwitchEdges
      : ['EASIER_NO_TRAINING', 'BUILT_FOR_LOCAL_MARKET']
  );
  const [otherSwitchText, setOtherSwitchText] = useState(
    existingComp?.otherWhySwitchEdgeText || ''
  );
  const [whySwitchLine, setWhySwitchLine] = useState(
    existingComp?.whySwitchOneSentence ||
      plan.conceptCanvas?.proposedSolution ||
      ''
  );

  // Step 3 State (Plain-English Market Sizing Sliders -> Synced to MarketSizingData)
  const existingSizing = plan.moduleBData?.marketSizing;
  const firstSeg = existingSizing?.segments?.[0];
  const initReachable = Math.max(
    500,
    Number(firstSeg?.reachableCustomersInTargetMarketsInput) || 20000
  );
  const initGoal = Math.max(
    10,
    Number(firstSeg?.year1To2CustomerGoalInput) || 800
  );
  const initPrice = Math.max(
    10,
    Number(firstSeg?.pricePerCustomerInput) ||
      validatedTypicalSpend ||
      180
  );
  const initScale: WiderMarketScalePreset =
    existingSizing?.widerMarketMultiplier || '3X';

  const [totalPeople, setTotalPeople] = useState<number>(() => {
    const mult = SCALE_MULT_MAP[initScale] || 3;
    return Math.max(1000, Math.round(initReachable * mult));
  });
  const [annualSpend, setAnnualSpend] = useState<number>(initPrice);
  const [reachPct, setReachPct] = useState<number>(() =>
    Math.max(5, Math.min(100, Math.round((initReachable / Math.max(1, initReachable * (SCALE_MULT_MAP[initScale] || 3))) * 100)))
  );
  const [winSharePct, setWinSharePct] = useState<number>(() =>
    Math.max(0.5, Math.min(25, Number(((initGoal / Math.max(1, initReachable)) * 100).toFixed(1))))
  );
  const [sizingNotes, setSizingNotes] = useState(
    existingSizing?.sourceAndAssumptionNotes || ''
  );

  // Step 4 State (Edge & Moat)
  const VALID_REDUCER_SET = new Set<SwitchingFrictionReducerType>([
    'FREE_TRIAL_OR_FIRST_STEP',
    'WORKS_WITH_EXISTING_TOOLS',
    'FAST_SETUP_UNDER_15_MINS',
    'DONE_FOR_YOU_MIGRATION',
    'IMMEDIATE_COST_SAVING',
    'NO_LONG_CONTRACT',
    'OTHER',
  ]);
  const VALID_MOAT_SET = new Set<UnfairAdvantageMoatType>([
    'FOUNDER_INSIDER_EXPERIENCE',
    'PROPRIETARY_DATA_OR_TEMPLATES',
    'LOCAL_COMPLIANCE_OR_GRANTS',
    'COMMUNITY_OR_NETWORK_EFFECTS',
    'WORKFLOW_HABIT_LOCK_IN',
    'EXCLUSIVE_PARTNERSHIPS_OR_ACCREDITATION',
    'OTHER',
  ]);
  const existingWedge = plan.moduleBData?.competitiveWedge;
  const [firstStepReducers, setFirstStepReducers] = useState<
    SwitchingFrictionReducerType[]
  >(() => {
    const raw = existingWedge?.switchingFrictionReducers ?? [];
    const valid = Array.from(
      new Set(raw.filter((k) => VALID_REDUCER_SET.has(k)))
    );
    return valid.length > 0
      ? valid
      : ['FREE_TRIAL_OR_FIRST_STEP', 'NO_LONG_CONTRACT'];
  });
  const [otherFirstStepText, setOtherFirstStepText] = useState(
    existingWedge?.otherSwitchingFrictionText || ''
  );
  const [moatAdvantages, setMoatAdvantages] = useState<
    UnfairAdvantageMoatType[]
  >(() => {
    const raw = existingWedge?.unfairAdvantages ?? [];
    const valid = Array.from(new Set(raw.filter((k) => VALID_MOAT_SET.has(k))));
    return valid.length > 0 ? valid : ['FOUNDER_INSIDER_EXPERIENCE'];
  });
  const [otherMoatText, setOtherMoatText] = useState(
    existingWedge?.otherUnfairAdvantageText || ''
  );
  const [edgeSummary, setEdgeSummary] = useState(
    existingWedge?.competitiveEdgeSummary || ''
  );

  // Blind Spots Triage State (hydrated from persisted moduleBData)
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => plan.moduleBData?.blindSpotDecisions || {});

  // Live Market Sizing Math & Launch Scope (Local vs National vs International)
  const MARKET_DISPLAY_NAMES: Record<string, string> = {
    IE: 'Ireland',
    GB: 'UK',
    EU: 'Europe (EU)',
    US: 'US',
    CA: 'Canada',
    AU: 'Australia',
  };
  const namedMarkets = targetMarkets
    .map((m) =>
      m === 'OTHER'
        ? otherMarketsText.trim() || 'your local area'
        : MARKET_DISPLAY_NAMES[m] || m
    )
    .filter(Boolean);
  const marketScopeLabel = namedMarkets.join(' + ') || 'Ireland';
  const hasOtherLocalOnly =
    targetMarkets.includes('OTHER') &&
    targetMarkets.filter((m) => m !== 'OTHER').length === 0;
  const nonOtherCountries = targetMarkets.filter((m) => m !== 'OTHER');
  const launchScope: 'LOCAL' | 'NATIONAL' | 'INTERNATIONAL' = hasOtherLocalOnly
    ? 'LOCAL'
    : nonOtherCountries.length >= 2 ||
        nonOtherCountries.includes('EU') ||
        nonOtherCountries.includes('US')
      ? 'INTERNATIONAL'
      : 'NATIONAL';
  const launchScopeTag =
    launchScope === 'LOCAL'
      ? 'Local launch'
      : launchScope === 'INTERNATIONAL'
        ? 'International / Export'
        : 'National launch';
  const isB2BScope = buyerTypes.includes('B2B_BUSINESSES');
  const marketSliderConfig = isB2BScope
    ? launchScope === 'LOCAL'
      ? { min: 0, max: 5000, step: 50 }
      : launchScope === 'INTERNATIONAL'
        ? { min: 0, max: 250000, step: 1000 }
        : { min: 0, max: 50000, step: 250 }
    : launchScope === 'LOCAL'
      ? { min: 0, max: 25000, step: 250 }
      : launchScope === 'INTERNATIONAL'
        ? { min: 0, max: 1000000, step: 5000 }
        : { min: 0, max: 250000, step: 1000 };

  const tam = totalPeople * annualSpend;
  const reachableCount = Math.max(1, Math.round((totalPeople * reachPct) / 100));
  const sam = reachableCount * annualSpend;
  const somCustomers = Math.max(1, Math.round((reachableCount * winSharePct) / 100));
  const som = somCustomers * annualSpend;

  const currentBeachheadPayload = useMemo<BeachheadMarketData>(
    () => ({
      buyerType: buyerTypes[0] || 'B2C_CONSUMERS',
      buyerTypes,
      otherBuyerModelText: otherBuyerText,
      beachheadSegment,
      endUserVsDecisionMaker: payerSetup,
      decisionMakerRole,
      buyingTriggerPreset: triggerPreset,
      otherBuyingTriggerText: otherTriggerText,
      buyingTriggerNotes: existingBeachhead?.buyingTriggerNotes || '',
      targetMarketsArray: targetMarkets.filter((m) => m !== 'OTHER'),
      otherTargetMarketsText: otherMarketsText,
      lastSavedAt: new Date().toISOString(),
    }),
    [
      buyerTypes,
      otherBuyerText,
      beachheadSegment,
      payerSetup,
      decisionMakerRole,
      triggerPreset,
      otherTriggerText,
      existingBeachhead?.buyingTriggerNotes,
      targetMarkets,
      otherMarketsText,
    ]
  );

  const currentCompetitorsPayload = useMemo<CompetitorsAndStatusQuoData>(
    () => ({
      currentWorkarounds: workarounds,
      otherWorkaroundText,
      workaroundFrustrationNotes: existingComp?.workaroundFrustrationNotes || '',
      competitors: competitors.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        typicalPriceText: c.typicalPriceText || '',
        whatTheyDoWell: c.whatTheyDoWell,
        whereTheyFallShort: c.whereTheyFallShort,
        ...(c.posX !== undefined ? { posX: c.posX } : {}),
        ...(c.posY !== undefined ? { posY: c.posY } : {}),
      })) as CompetitorEntry[],
      whySwitchEdges,
      otherWhySwitchEdgeText: otherSwitchText,
      whySwitchOneSentence: whySwitchLine,
      lastSavedAt: new Date().toISOString(),
    }),
    [
      workarounds,
      otherWorkaroundText,
      existingComp?.workaroundFrustrationNotes,
      competitors,
      whySwitchEdges,
      otherSwitchText,
      whySwitchLine,
    ]
  );

  const derivedScalePreset: WiderMarketScalePreset = (() => {
    const ratio = totalPeople / Math.max(1, reachableCount);
    if (ratio >= 15) return '20X';
    if (ratio >= 8) return '10X';
    if (ratio >= 4) return '5X';
    return '3X';
  })();

  const currentSizingPayload = useMemo<MarketSizingData>(
    () => ({
      segments: [
        {
          id: firstSeg?.id || 'seg-1',
          segmentName: beachheadSegment || 'Primary customer group',
          billingCadence: 'YEARLY_OR_ONE_OFF',
          pricePerCustomerInput: String(annualSpend),
          year1To2CustomerGoalInput: String(somCustomers),
          reachableCustomersInTargetMarketsInput: String(reachableCount),
        },
      ],
      widerMarketMultiplier: derivedScalePreset,
      otherWiderMarketScaleText: existingSizing?.otherWiderMarketScaleText || '',
      sourceAndAssumptionNotes: sizingNotes,
      lastSavedAt: new Date().toISOString(),
    }),
    [
      firstSeg?.id,
      beachheadSegment,
      annualSpend,
      somCustomers,
      reachableCount,
      derivedScalePreset,
      existingSizing?.otherWiderMarketScaleText,
      sizingNotes,
    ]
  );

  const currentWedgePayload = useMemo<CompetitiveWedgeData>(() => {
    const rows: CompetitiveComparisonRow[] = [
      {
        rowId: 'startup',
        label: plan.title || 'Your startup',
        isYourStartup: true,
        priceValueScore: 'HIGH',
        speedTimeSavedScore: 'HIGH',
        easeOfUseScore: 'HIGH',
        specialistQualityScore: 'HIGH',
      },
      ...competitors.slice(0, 3).map((c, idx) => ({
        rowId: c.id || `comp-${idx}`,
        label: c.name || `Alternative ${idx + 1}`,
        priceValueScore: 'MEDIUM' as const,
        speedTimeSavedScore: 'LOW' as const,
        easeOfUseScore: idx === 1 ? ('HIGH' as const) : ('LOW' as const),
        specialistQualityScore: idx === 0 ? ('HIGH' as const) : ('LOW' as const),
      })),
    ];
    return {
      comparisonRows: existingWedge?.comparisonRows?.length
        ? existingWedge.comparisonRows
        : rows,
      switchingFrictionReducers: firstStepReducers,
      otherSwitchingFrictionText: otherFirstStepText,
      switchingFrictionPlanNotes: existingWedge?.switchingFrictionPlanNotes || '',
      unfairAdvantages: moatAdvantages,
      otherUnfairAdvantageText: otherMoatText,
      competitiveEdgeSummary:
        edgeSummary ||
        whySwitchLine ||
        `${plan.title} wins ${beachheadSegment || 'early customers'} by removing switching friction.`,
      lastSavedAt: new Date().toISOString(),
    };
  }, [
    plan.title,
    competitors,
    existingWedge,
    firstStepReducers,
    otherFirstStepText,
    moatAdvantages,
    otherMoatText,
    edgeSummary,
    whySwitchLine,
    beachheadSegment,
  ]);

  const liveBlindSpots = useMemo<BlindSpotItem[]>(() => {
    return buildDynamicModuleBBlindSpots({
      planTitle: plan.title,
      hqCountryCode: selectedCountry,
      industryCategory: plan.industryCategory,
      targetMarketsArray: currentBeachheadPayload.targetMarketsArray,
      beachhead: currentBeachheadPayload,
      competitorsAndStatusQuo: currentCompetitorsPayload,
      marketSizing: currentSizingPayload,
      competitiveWedge: currentWedgePayload,
    });
  }, [
    plan.title,
    selectedCountry,
    plan.industryCategory,
    currentBeachheadPayload,
    currentCompetitorsPayload,
    currentSizingPayload,
    currentWedgePayload,
  ]);

  const persistActiveStep = async (targetStep = stepIndex) => {
    if (isVaultReadonly) return;
    setIsSaving(true);
    try {
      if (targetStep === 0) await onSaveStep1Beachhead(currentBeachheadPayload);
      else if (targetStep === 1)
        await onSaveStep2Competitors(currentCompetitorsPayload);
      else if (targetStep === 2)
        await onSaveStep3MarketSizing(currentSizingPayload);
      else if (targetStep === 3) {
        await onSaveStep4CompetitiveWedge(currentWedgePayload);
        await onSaveStep3MarketSizing(currentSizingPayload);
      } else if (targetStep === 4) {
        await onSaveStep5Complete(liveBlindSpots, bsDecisions);
      }
    } finally {
      setIsSaving(false);
    }
  };

  /* =========================================================
     RIGHT PANELS (Matches market.html)
     ========================================================= */
  const renderPersonaPanel = () => {
    const triggerMap: Record<BuyingTriggerPreset, string> = {
      LOSING_MONEY_WASTE: 'Seeing money or stock wasted',
      MANUAL_TIME_BOTTLENECK: 'Stuck in manual admin',
      COMPLIANCE_OR_PENALTY: 'Facing a compliance deadline',
      LOST_CUSTOMERS_CHURN: 'Losing customers to rivals',
      LIFE_OR_BUSINESS_MILESTONE: 'New launch, hire or life moment',
      OTHER: otherTriggerText || 'Custom trigger',
    };
    const buyerLabel =
      buyerTypes.includes('B2B_BUSINESSES')
        ? 'Business buyer'
        : buyerTypes.includes('TWO_SIDED_MARKETPLACE')
          ? 'Marketplace user'
          : buyerTypes.includes('B2G_PUBLIC_SECTOR')
            ? 'Public sector buyer'
            : 'Individual buyer';

    const initials = (beachheadSegment || 'First Customer')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');

    const isExporting = targetMarkets.some(
      (m) => m !== selectedCountry && m !== 'OTHER'
    );

    return (
      <div>
        <div className="text-sm text-slate-500">Your first customer</div>
        <div className="mt-6 rounded-2xl bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-semibold text-emerald-800">
              {initials || 'FC'}
            </div>
            <div className="min-w-0">
              <div className="truncate text-lg font-semibold text-slate-900">
                {beachheadSegment ? beachheadSegment.slice(0, 40) : 'First customer'}
              </div>
              <div className="text-sm text-slate-500">{buyerLabel}</div>
            </div>
          </div>

          <div className="mt-6 divide-y divide-line text-sm">
            <div className="flex gap-4 py-3">
              <span className="w-20 shrink-0 text-slate-500">Who</span>
              <span className="flex-1 text-slate-800">
                {beachheadSegment || '—'}
              </span>
            </div>
            <div className="flex gap-4 py-3">
              <span className="w-20 shrink-0 text-slate-500">Pays</span>
              <span className="flex-1 text-slate-800">
                {payerSetup === 'SAME_PERSON'
                  ? 'They pay themselves'
                  : payerSetup === 'DIFFERENT_DECISION_MAKER'
                    ? decisionMakerRole || 'Separate budget holder'
                    : 'Shared / custom'}
              </span>
            </div>
            <div className="flex gap-4 py-3">
              <span className="w-20 shrink-0 text-slate-500">Moment</span>
              <span className="flex-1 text-slate-800">
                {triggerMap[triggerPreset]}
              </span>
            </div>
            <div className="flex gap-4 py-3">
              <span className="w-20 shrink-0 text-slate-500">Where</span>
              <span className="flex-1 text-slate-800">
                {[
                  ...targetMarkets.filter((m) => m !== 'OTHER'),
                  ...(otherMarketsText ? [otherMarketsText] : []),
                ].join(' · ') || selectedCountry}
              </span>
            </div>
          </div>
        </div>

        {(selectedCountry === 'IE' || selectedCountry === 'GB') && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-4 text-sm text-slate-700">
            <Globe2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              {isExporting
                ? 'International export markets selected — strengthens LEO Priming, Enterprise Ireland & Innovate UK scoring.'
                : 'Domestic-only markets selected — prove non-displacement when applying for local grants.'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenSurveysResults}
          className="mt-4 flex w-full items-center justify-between rounded-2xl bg-white p-5 text-left text-sm transition hover:ring-1 hover:ring-emerald-300"
        >
          <span className="flex items-center gap-3 text-slate-700">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>
              {surveyTotalCount > 0 ? (
                <>
                  <span className="num font-medium">{surveyMatchCount}</span> of{' '}
                  <span className="num">{surveyTotalCount}</span> survey answers collected
                </>
              ) : (
                'Test this customer group with a 2-minute survey'
              )}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-slate-300" />
        </button>
      </div>
    );
  };

  const competitorLandscapeSummary = useMemo(() => {
    const cleanClause = (text: string) =>
      text
        .trim()
        .replace(/[.!?]+$/, '')
        .replace(/^(they|competitors|alternatives|these options|existing options)\s+(make|offer|provide|have|are|give|sell)\s+/i, (_, _pronoun, verb: string) => {
          const v = verb.toLowerCase();
          if (v === 'are') return '';
          if (v === 'have') return 'having ';
          if (v === 'make') return 'making ';
          if (v === 'give') return 'giving ';
          return `${v}ing `;
        })
        .replace(/^(they|it)\s+/i, '')
        .replace(/^[A-Z]/, (ch) => ch.toLowerCase());

    const edgeText =
      whySwitchLine.trim() ||
      (whySwitchEdges.length > 0
        ? whySwitchEdges
            .map((e) =>
              e === 'OTHER' && otherSwitchText.trim()
                ? otherSwitchText.trim()
                : e.replace(/_/g, ' ').toLowerCase()
            )
            .slice(0, 3)
            .join(', ')
        : '');

    if (competitors.length === 0) {
      return `Add your main alternatives on the left to generate a live summary of competitor strengths, recurring gaps, and where ${plan.title || 'your startup'} wins.`;
    }

    const directCount = competitors.filter(
      (c) => c.category === 'DIRECT_COMPETITOR'
    ).length;
    const otherCount = competitors.length - directCount;
    const mixParts: string[] = [];
    if (directCount > 0) mixParts.push(`${directCount} direct`);
    if (otherCount > 0) mixParts.push(`${otherCount} indirect/service`);
    const mixLabel = mixParts.length > 0 ? ` (${mixParts.join(', ')})` : '';

    const strengths = competitors
      .map((c) => c.whatTheyDoWell?.trim())
      .filter((s): s is string => Boolean(s))
      .slice(0, 3)
      .map(cleanClause);

    const gaps = competitors
      .map((c) => c.whereTheyFallShort?.trim())
      .filter((s): s is string => Boolean(s))
      .slice(0, 3)
      .map(cleanClause);

    const joinList = (items: string[]) => {
      if (items.length === 0) return '';
      if (items.length === 1) return items[0];
      if (items.length === 2) return `${items[0]} and ${items[1]}`;
      return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
    };

    let sentence = `Across ${competitors.length} ${
      competitors.length === 1 ? 'alternative' : 'alternatives'
    }${mixLabel}`;
    if (strengths.length > 0 && gaps.length > 0) {
      sentence += `, existing options do well on ${joinList(
        strengths
      )} — but consistently fall short on ${joinList(gaps)}.`;
    } else if (strengths.length > 0) {
      sentence += `, existing options do well on ${joinList(
        strengths
      )} (add where they fall short to sharpen your gap).`;
    } else if (gaps.length > 0) {
      sentence += `, buyers run into recurring gaps around ${joinList(gaps)}.`;
    } else {
      sentence += `, add what each option does well and where it falls short to summarize the market gap.`;
    }

    if (edgeText) {
      sentence += ` ${plan.title || 'Your startup'} stands out by addressing this directly: ${edgeText.replace(/\.$/, '')}.`;
    }

    return sentence;
  }, [competitors, plan.title, whySwitchLine, whySwitchEdges, otherSwitchText]);

  const renderPositionMap = () => {
    const categoryBadgeLabel = (cat?: CompetitorCategoryType) => {
      if (cat === 'DIRECT_COMPETITOR') return 'Direct';
      if (cat === 'INDIRECT_ALTERNATIVE') return 'Indirect';
      if (cat === 'MANUAL_SERVICE_AGENCY') return 'Service';
      return 'Habit / Other';
    };

    const yourEdgeSummary =
      whySwitchLine.trim() ||
      (whySwitchEdges.length > 0
        ? whySwitchEdges
            .map((e) =>
              e === 'OTHER' && otherSwitchText.trim()
                ? otherSwitchText.trim()
                : e.replace(/_/g, ' ').toLowerCase()
            )
            .slice(0, 3)
            .join(' · ')
        : 'Faster, simpler, and built around your target buyer');

    return (
      <div>
        <div className="text-sm text-slate-500">Where you fit</div>
        <div className="mt-1 text-2xl font-semibold text-slate-900">
          <span className="num">{competitors.length}</span> alternatives
        </div>

        <div className="mt-6 space-y-3">
          {/* Synthesized Competitive Landscape Summary */}
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Landscape summary
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      competitorLandscapeSummary
                    );
                    setCopiedToast('Summary copied');
                    setTimeout(() => setCopiedToast(null), 1800);
                  } catch {
                    // ignore clipboard error
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-surface hover:text-slate-900"
              >
                <Copy className="h-3 w-3" />
                {copiedToast === 'Summary copied' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {competitorLandscapeSummary}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Your winning gap
              </span>
              <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                {plan.title || 'You'}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-emerald-950">
              {yourEdgeSummary}
            </p>
          </div>

          {competitors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-slate-400">
              Add alternatives on the left to build your competitor scorecard.
            </div>
          ) : (
            competitors.map((c, idx) => (
              <div
                key={c.id || idx}
                className="rounded-2xl border border-line bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {c.name || `Alternative ${idx + 1}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {c.typicalPriceText?.trim() ? (
                      <span className="num rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-900">
                        {c.typicalPriceText.trim()}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {categoryBadgeLabel(c.category)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-surface/70 px-3 py-2 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-600">
                      <ThumbsUp className="h-3 w-3 text-emerald-700" />
                      Strength
                    </div>
                    <p className="mt-1 text-slate-700">
                      {c.whatTheyDoWell || '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 px-3 py-2 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                      <ThumbsDown className="h-3 w-3 text-amber-700" />
                      Gap
                    </div>
                    <p className="mt-1 text-amber-950">
                      {c.whereTheyFallShort || '—'}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <p className="mt-4 text-sm text-slate-600">
          Compare strengths and gaps side by side so your switching edge is obvious to buyers and assessors.
        </p>
      </div>
    );
  };

  const renderSizingPanel = () => {
    const need = annualBreakevenNeed > 0 ? annualBreakevenNeed : 0;
    const pctOfSom = need > 0 && som > 0 ? Math.round((need / som) * 100) : null;

    return (
      <div>
        <div className="text-sm text-slate-500">Your market, in plain English</div>
        <div className="mt-6 flex items-center justify-center rounded-2xl bg-white p-8">
          <div className="relative flex h-72 w-72 items-end justify-center rounded-full bg-slate-100">
            <div className="absolute left-1/2 top-6 -translate-x-1/2 text-center">
              <div className="num text-lg font-semibold text-slate-900">
                {shortMoney(tam, currency)}
              </div>
              <div className="text-xs text-slate-500">Everyone who could buy</div>
            </div>
            <div className="relative mb-4 flex h-44 w-44 items-end justify-center rounded-full bg-emerald-100">
              <div className="absolute left-1/2 top-5 -translate-x-1/2 text-center">
                <div className="num text-base font-semibold text-emerald-900">
                  {shortMoney(sam, currency)}
                </div>
                <div className="text-xs text-emerald-800">Who you can reach</div>
              </div>
              <div className="mb-4 flex h-20 w-20 flex-col items-center justify-center rounded-full bg-emerald-700 text-white">
                <div className="num text-sm font-semibold">
                  {shortMoney(som, currency)}
                </div>
                <div className="text-[11px] text-emerald-100">You win</div>
              </div>
            </div>
          </div>
        </div>

        {pctOfSom !== null ? (
          <div
            className={`mt-4 rounded-2xl p-5 text-sm ${
              pctOfSom <= 80
                ? 'bg-white'
                : 'border border-amber-200 bg-amber-50'
            }`}
          >
            <div className="flex items-center gap-2 font-medium text-slate-900">
              {pctOfSom <= 80 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-700" />
              )}
              <span>
                Breakeven needs <span className="num">{pctOfSom}%</span> of what you win
              </span>
            </div>
            <div className="mt-1 text-slate-500">
              From Pricing:{' '}
              <span className="num">{shortMoney(need, currency)}</span> a year to break even.
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-white p-5 text-sm text-slate-600">
            <span className="num font-medium text-slate-900">
              {somCustomers.toLocaleString('en-IE')}
            </span>{' '}
            paying customers ×{' '}
            <span className="num font-medium text-slate-900">
              {formatPlanCurrency(annualSpend, currency)}
            </span>{' '}
            / yr ={' '}
            <span className="num font-semibold text-emerald-800">
              {shortMoney(som, currency)}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderEdgeMatrix = () => {
    const REDUCER_LABELS: Record<SwitchingFrictionReducerType, string> = {
      FREE_TRIAL_OR_FIRST_STEP: 'Free trial or taster',
      FAST_SETUP_UNDER_15_MINS: 'Book or start in minutes',
      NO_LONG_CONTRACT: 'No lock-in contract',
      DONE_FOR_YOU_MIGRATION: 'Done-for-you onboarding',
      IMMEDIATE_COST_SAVING: 'Immediate cost saving',
      WORKS_WITH_EXISTING_TOOLS: 'Works with their tools',
      OTHER: otherFirstStepText.trim() || 'Custom low-friction step',
    };
    const MOAT_LABELS: Record<UnfairAdvantageMoatType, string> = {
      FOUNDER_INSIDER_EXPERIENCE: 'Insider experience',
      PROPRIETARY_DATA_OR_TEMPLATES: 'Own IP / recipes / tech',
      LOCAL_COMPLIANCE_OR_GRANTS: 'Local compliance & trust',
      EXCLUSIVE_PARTNERSHIPS_OR_ACCREDITATION: 'Exclusive partnerships',
      COMMUNITY_OR_NETWORK_EFFECTS: 'Members who return',
      WORKFLOW_HABIT_LOCK_IN: 'Workflow & habit lock-in',
      OTHER: otherMoatText.trim() || 'Custom advantage',
    };

    const selectedReducers = Array.from(
      new Set(
        firstStepReducers
          .map((k) => REDUCER_LABELS[k] || String(k || '').replace(/_/g, ' ').trim())
          .filter(Boolean)
      )
    );
    const selectedMoats = Array.from(
      new Set(
        moatAdvantages
          .map((k) => MOAT_LABELS[k] || String(k || '').replace(/_/g, ' ').trim())
          .filter(Boolean)
      )
    );

    const topCompetitorGaps = competitors
      .map((c) =>
        c.whereTheyFallShort?.trim()
          ? `${c.name || 'Alternative'}: ${c.whereTheyFallShort.trim()}`
          : null
      )
      .filter((x): x is string => Boolean(x))
      .slice(0, 3);

    return (
      <div>
        <div className="text-sm text-slate-500">You vs the alternatives</div>
        <div className="mt-1 text-xl font-semibold text-slate-900">
          Your competitive edge
        </div>

        <div className="mt-6 space-y-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                {plan.title ? `Why ${plan.title} wins` : 'Why you win'}
              </div>
              {!isVaultReadonly ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextEditing = !isEditingEdgeSummary;
                    setIsEditingEdgeSummary(nextEditing);
                    if (!nextEditing) {
                      void onSaveStep4CompetitiveWedge({
                        ...currentWedgePayload,
                        competitiveEdgeSummary: edgeSummary.trim() || currentWedgePayload.competitiveEdgeSummary,
                      });
                    }
                  }}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-100/80"
                >
                  {isEditingEdgeSummary ? 'Done' : 'Edit'}
                </button>
              ) : null}
            </div>
            {isEditingEdgeSummary ? (
              <textarea
                rows={3}
                disabled={isVaultReadonly}
                value={edgeSummary}
                onChange={(e) => setEdgeSummary(e.target.value)}
                placeholder="Write 1–2 sentences on why customers choose you and why rivals can’t easily copy it."
                className="mt-2 w-full resize-none rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base leading-relaxed text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-emerald-950">
                {edgeSummary.trim() ||
                  (selectedReducers.length || selectedMoats.length
                    ? `${plan.title || 'Your startup'} lowers switching friction with ${
                        selectedReducers.slice(0, 2).join(' and ') || 'a simple first step'
                      }, backed by ${
                        selectedMoats.slice(0, 2).join(' and ') || 'a focused advantage'
                      }.`
                    : 'Select your switching steps and hard-to-copy advantages on the left to build your edge summary.')}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Easy to switch to you
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {selectedReducers.length > 0 ? (
                selectedReducers.map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
                  >
                    ✓ {item}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">None selected yet</span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Hard for others to copy
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {selectedMoats.length > 0 ? (
                selectedMoats.map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    {item}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">None selected yet</span>
              )}
            </div>
          </div>

          {topCompetitorGaps.length > 0 ? (
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Competitor gaps you beat
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {topCompetitorGaps.map((g, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  /* =========================================================
     STEP 4 (INDEX 4): BLIND SPOTS TRIAGE
     ========================================================= */
  if (stepIndex === 4) {
    const cards = mapSchemaBlindSpotsToFocusCards(liveBlindSpots, (item) => {
      const cat = (item.category || '').toUpperCase();
      if (cat.includes('SIZ') || cat.includes('SOM') || cat.includes('TAM')) {
        return () => onStepChange(2);
      }
      if (cat.includes('COMP')) {
        return () => onStepChange(1);
      }
      return () => onStepChange(0);
    });

    return (
      <BlindSpotTriageDeck
        cards={cards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            void onSaveStep5Complete(liveBlindSpots, next);
          }
        }}
        onParkQuestion={onParkQuestion}
        onContinueToBrief={async () => {
          await onSaveStep5Complete(liveBlindSpots, bsDecisions);
          onStepChange(5);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  /* =========================================================
     STEP 5 (INDEX 5): BRIEF
     ========================================================= */
  if (stepIndex === 5) {
    const briefData: ModuleBBriefData = {
      planTitle: plan.title || 'My Startup Plan',
      founderName,
      industryCategory: plan.industryCategory || 'Startup',
      hqCountryCode: selectedCountry,
      targetMarketsArray: targetMarkets,
      beachhead: currentBeachheadPayload,
      competitorsAndStatusQuo: currentCompetitorsPayload,
      marketSizing: currentSizingPayload,
      competitiveWedge: currentWedgePayload,
      thingsToConsider: liveBlindSpots,
      grantReadySummaryParagraph: currentWedgePayload.competitiveEdgeSummary,
      totalYear1To2RevenueSom: som,
      totalReachableMarketSam: sam,
      totalWiderMarketTam: tam,
      totalYear1To2Customers: somCustomers,
      totalReachableCustomers: reachableCount,
      whiteLabelEnabled,
    };

    const handleCopyBrief = async () => {
      const md = buildModuleBMarkdownBrief(briefData);
      await navigator.clipboard.writeText(md);
      setCopiedToast('Copied to clipboard');
      setTimeout(() => setCopiedToast(null), 1800);
    };

    const handleDownloadHtml = () => {
      const html = buildModuleBStandaloneHtmlDocument(briefData);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(plan.title || 'market-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-market-brief.html`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const reviewedBlindSpotsCount = Object.keys(bsDecisions).length;
    const payerSummary =
      payerSetup === 'SAME_PERSON'
        ? 'They pay themselves'
        : payerSetup === 'DIFFERENT_DECISION_MAKER'
          ? decisionMakerRole.trim()
            ? `Someone else pays (${decisionMakerRole.trim()})`
            : 'Manager / someone else pays'
          : 'Custom payer setup';

    const MOAT_BRIEF_LABELS: Record<UnfairAdvantageMoatType, string> = {
      FOUNDER_INSIDER_EXPERIENCE: 'Insider experience',
      PROPRIETARY_DATA_OR_TEMPLATES: 'Own IP / recipes / tech',
      LOCAL_COMPLIANCE_OR_GRANTS: 'Local compliance & trust',
      EXCLUSIVE_PARTNERSHIPS_OR_ACCREDITATION: 'Exclusive partnerships',
      COMMUNITY_OR_NETWORK_EFFECTS: 'Members who return',
      WORKFLOW_HABIT_LOCK_IN: 'Workflow & habit lock-in',
      OTHER: otherMoatText.trim() || 'Custom advantage',
    };
    const briefMoatTags = Array.from(
      new Set(
        moatAdvantages
          .map((k) => MOAT_BRIEF_LABELS[k] || String(k || '').replace(/_/g, ' ').trim())
          .filter(Boolean)
      )
    );

    const briefRows: Array<[string, string]> = [
      ['First customer', beachheadSegment || '—'],
      ['Who pays', payerSummary],
      ['Where', `${marketScopeLabel} (${launchScopeTag})`],
      [
        'Alternatives',
        competitors.map((c) => c.name).filter(Boolean).join(', ') ||
          'Direct & DIY habits',
      ],
      ['Landscape', competitorLandscapeSummary],
      ...(whySwitchLine.trim()
        ? ([['Why they switch', whySwitchLine.trim()]] as Array<[string, string]>)
        : []),
      ['Your edge', currentWedgePayload.competitiveEdgeSummary || '—'],
    ];

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Market validation brief
            </div>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title} — the market
            </h1>
            <div className="mt-8 space-y-4">
              {briefRows.map(([l, v]) => (
                <div
                  key={l}
                  className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4 border-t border-slate-100 pt-4 text-sm"
                >
                  <span className="font-medium text-slate-500">{l}</span>
                  <span className="leading-relaxed text-slate-800">{v}</span>
                </div>
              ))}
              {briefMoatTags.length > 0 ? (
                <div className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4 border-t border-slate-100 pt-4 text-sm">
                  <span className="font-medium text-slate-500">Hard to copy</span>
                  <div className="flex flex-wrap gap-1.5">
                    {briefMoatTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="avoid-break-inside mt-8 grid grid-cols-3 gap-3">
              {[
                ['Could buy', tam],
                ['Can reach', sam],
                ['You win', som],
              ].map(([l, v], idx) => (
                <div
                  key={String(l)}
                  className={`rounded-xl p-4 ${
                    idx === 2 ? 'bg-emerald-50' : 'bg-surface'
                  }`}
                >
                  <div className="tabular-nums text-xl font-semibold text-slate-900">
                    {shortMoney(Number(v), currency)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{l} / yr</div>
                </div>
              ))}
            </div>
            <div className="avoid-break-inside mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface/70 px-4 py-2.5 text-xs text-slate-600">
              <span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {somCustomers.toLocaleString('en-IE')}
                </span>{' '}
                paying customers ×{' '}
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatPlanCurrency(annualSpend, currency)}
                </span>
                /yr
              </span>
              <span className="text-slate-500">
                <span className="tabular-nums font-medium text-slate-700">
                  {reviewedBlindSpotsCount}/{liveBlindSpots.length}
                </span>{' '}
                blind spots reviewed
              </span>
            </div>
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title="Your market is mapped"
            subtitle="Next, check it with real people."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {['Customer', 'Competitors', 'Market size', 'Edge', 'Blind spots'].map(
              (label, i) => {
                const done =
                  i < 4 ||
                  Object.keys(bsDecisions).length >= liveBlindSpots.length;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onStepChange(i)}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[15px] transition hover:bg-surface"
                  >
                    <span className="flex items-center gap-3">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-300" />
                      )}
                      {label}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                  </button>
                );
              }
            )}
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
            >
              <Printer className="h-4 w-4" />
              Print PDF
            </button>
            <button
              type="button"
              onClick={() => void handleCopyBrief()}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              {copiedToast ? 'Copied' : 'Copy'}
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToModuleC}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white transition hover:bg-emerald-800"
          >
            Build your survey
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEPS 0–3: QUESTION FLOWS
     ========================================================= */
  const stepQuestions: Array<{
    stepLabel: string;
    nextStepLabel: string;
    right: () => React.ReactNode;
    qs: Array<() => React.ReactNode>;
  }> = [
    {
      stepLabel: 'Customer',
      nextStepLabel: 'Competitors',
      right: renderPersonaPanel,
      qs: [
        () => (
          <>
            <FocusHeading title="Who buys from you?" subtitle="Pick one or more." />
            <FocusCards<BuyerModelType>
              multi
              selected={buyerTypes}
              onSelect={(arr: BuyerModelType[]) => setBuyerTypes(arr)}
              otherValue={otherBuyerText}
              onOtherChange={setOtherBuyerText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'B2C_CONSUMERS',
                  label: 'Individuals',
                  subtitle: 'People pay for themselves',
                  icon: <User className="h-5 w-5" />,
                },
                {
                  value: 'B2B_BUSINESSES',
                  label: 'Businesses',
                  subtitle: 'Companies & SMEs pay',
                  icon: <Building2 className="h-5 w-5" />,
                },
                {
                  value: 'TWO_SIDED_MARKETPLACE',
                  label: 'Marketplace',
                  subtitle: 'Buyers and sellers',
                  icon: <ArrowLeftRight className="h-5 w-5" />,
                },
                {
                  value: 'B2G_PUBLIC_SECTOR',
                  label: 'Public sector',
                  subtitle: 'Schools, health, councils',
                  icon: <Landmark className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  subtitle: 'Custom buyer model',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
            <FocusHelpChips
              why="Each buyer type is sold, priced and funded very differently."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 1] Confirm whether our first buyers are B2C individuals, B2B companies, or a hybrid."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Describe your first
                  <br />
                  customers
                </>
              }
              subtitle="The people who’ll buy in month one."
            />
            <FocusTextQuestion
              rows={2}
              value={beachheadSegment}
              onChange={setBeachheadSegment}
              placeholder="e.g. Independent café owners in Cork with 1–5 shops"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={beachheadSegment}
              draftText={plan.conceptCanvas?.targetCustomer}
              fromLabel="your Idea canvas"
              onUseDraft={setBeachheadSegment}
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Start narrow. You can widen later."
              example="“Independent grocers with 1–5 stores” beats “retailers”."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 1] Narrow down our exact month-one beachhead customer group."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="Who actually pays?" />
            <FocusPills<EndUserVsDecisionMakerType>
              selected={payerSetup}
              onSelect={setPayerSetup}
              disabled={isVaultReadonly}
              options={[
                { value: 'SAME_PERSON', label: 'They pay themselves' },
                {
                  value: 'DIFFERENT_DECISION_MAKER',
                  label: 'Manager / someone else pays',
                },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            {payerSetup === 'DIFFERENT_DECISION_MAKER' ? (
              <input
                type="text"
                disabled={isVaultReadonly}
                value={decisionMakerRole}
                onChange={(e) => setDecisionMakerRole(e.target.value)}
                placeholder="Who signs off the spend? (e.g. Finance Director, HR Manager)"
                className="mt-4 w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-emerald-600 sm:text-[15px]"
              />
            ) : null}
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What happens right before
                  <br />
                  they look for you?
                </>
              }
            />
            <FocusPills<BuyingTriggerPreset>
              selected={triggerPreset}
              onSelect={setTriggerPreset}
              otherValue={otherTriggerText}
              onOtherChange={setOtherTriggerText}
              disabled={isVaultReadonly}
              options={[
                { value: 'LOSING_MONEY_WASTE', label: 'Losing money or stock' },
                { value: 'MANUAL_TIME_BOTTLENECK', label: 'Stuck in manual admin' },
                { value: 'COMPLIANCE_OR_PENALTY', label: 'Compliance or deadline' },
                { value: 'LOST_CUSTOMERS_CHURN', label: 'Losing customers' },
                { value: 'LIFE_OR_BUSINESS_MILESTONE', label: 'New launch or milestone' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="This moment is where your marketing should show up."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 1] Identify the exact trigger moment right before customers search for us."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="Where will you sell?" subtitle="Pick any." />
            <FocusPills<string>
              multi
              selected={targetMarkets}
              onSelect={(arr: string[]) =>
                setTargetMarkets(arr.length ? arr : [selectedCountry])
              }
              otherKey="OTHER"
              otherValue={otherMarketsText}
              onOtherChange={setOtherMarketsText}
              otherPlaceholder="Add city, region or niche market (e.g. Galway, Tourists)"
              disabled={isVaultReadonly}
              options={[
                { value: 'IE', label: '🇮🇪 Ireland' },
                { value: 'GB', label: '🇬🇧 UK' },
                { value: 'EU', label: '🇪🇺 Europe (EU)' },
                { value: 'US', label: '🇺🇸 US' },
                { value: 'CA', label: '🇨🇦 Canada' },
                { value: 'AU', label: '🇦🇺 Australia' },
                { value: 'OTHER', label: 'Other / Local city' },
              ]}
            />
            <FocusHelpChips
              why="LEO, Enterprise Ireland and Innovate UK score international export potential significantly higher."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 1] Decide our Year 1–2 export geographies."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },
    {
      stepLabel: 'Competitors',
      nextStepLabel: 'Market size',
      right: renderPositionMap,
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What do they do today
                  <br />
                  instead?
                </>
              }
              subtitle="Pick any."
            />
            <FocusPills<CustomerWorkaroundType>
              multi
              selected={workarounds}
              onSelect={setWorkarounds}
              otherValue={otherWorkaroundText}
              onOtherChange={setOtherWorkaroundText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'SPREADSHEETS_PAPER',
                  label: isPhysicalIndustry
                    ? 'Cheap mass-market or supermarket options'
                    : 'Spreadsheets or paper',
                },
                {
                  value: 'WHATSAPP_EMAIL_PHONE',
                  label: isPhysicalIndustry
                    ? 'Ordering generic imports online'
                    : 'WhatsApp, email or phone',
                },
                {
                  value: 'FREE_GENERIC_TOOLS',
                  label: isPhysicalIndustry
                    ? 'Making do with worn-out gear'
                    : 'Free generic tools / YouTube',
                },
                {
                  value: 'EXPENSIVE_CONSULTANTS_AGENCIES',
                  label: isPhysicalIndustry
                    ? 'Expensive bespoke / custom commissions'
                    : 'Agencies or fixed courses',
                },
                {
                  value: 'DOING_NOTHING_LIVING_WITH_PAIN',
                  label: 'Nothing (live with it)',
                },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Your biggest competitor is often “doing nothing”."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 2] Verify what manual workaround customers rely on today."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Who else could they
                  <br />
                  choose?
                </>
              }
            />
            <div className="mt-8 space-y-2.5 sm:mt-10">
              {competitors.map((c, i) => (
                <div
                  key={c.id || i}
                  className="group rounded-2xl border border-line bg-white p-4"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={c.name}
                      placeholder="Competitor or alternative name"
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompetitors((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, name: val } : row
                          )
                        );
                      }}
                      className="min-w-0 flex-1 bg-transparent text-base font-medium text-slate-900 outline-none sm:text-[15px]"
                    />
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={c.typicalPriceText || ''}
                      placeholder={`Price (${currencySym}…)`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompetitors((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, typicalPriceText: val } : row
                          )
                        );
                      }}
                      className="num w-28 shrink-0 rounded-lg border border-transparent bg-surface/70 px-2 py-1 text-base text-slate-700 outline-none focus:border-emerald-600 focus:bg-white sm:w-32 sm:text-xs"
                    />
                    <select
                      disabled={isVaultReadonly}
                      value={c.category}
                      onChange={(e) => {
                        const cat = e.target.value as CompetitorCategoryType;
                        setCompetitors((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, category: cat } : row
                          )
                        );
                      }}
                      className="rounded-lg bg-surface px-2.5 py-1 text-xs text-slate-600 outline-none"
                    >
                      <option value="DIRECT_COMPETITOR">Direct</option>
                      <option value="INDIRECT_ALTERNATIVE">Indirect</option>
                      <option value="MANUAL_SERVICE_AGENCY">Service</option>
                      <option value="OTHER">Habit / Other</option>
                    </select>
                    {!isVaultReadonly ? (
                      <button
                        type="button"
                        onClick={() =>
                          setCompetitors((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        className="text-slate-300 transition hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div className="flex items-center gap-2 text-slate-600">
                      <ThumbsUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={c.whatTheyDoWell}
                        placeholder="What they do well"
                        onChange={(e) => {
                          const val = e.target.value;
                          setCompetitors((prev) =>
                            prev.map((row, idx) =>
                              idx === i ? { ...row, whatTheyDoWell: val } : row
                            )
                          );
                        }}
                        className="flex-1 bg-transparent text-base outline-none sm:text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <ThumbsDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={c.whereTheyFallShort}
                        placeholder="Where they fall short"
                        onChange={(e) => {
                          const val = e.target.value;
                          setCompetitors((prev) =>
                            prev.map((row, idx) =>
                              idx === i
                                ? { ...row, whereTheyFallShort: val }
                                : row
                            )
                          );
                        }}
                        className="flex-1 bg-transparent text-base outline-none sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() =>
                    setCompetitors((prev) => [
                      ...prev,
                      {
                        id: `comp-${Date.now()}`,
                        name: '',
                        category: 'DIRECT_COMPETITOR',
                        typicalPriceText: '',
                        whatTheyDoWell: '',
                        whereTheyFallShort: '',
                        posX: 2.2,
                        posY: 2.6,
                      },
                    ])
                  }
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-surface disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
                <button
                  type="button"
                  disabled={isVaultReadonly || isScouting}
                  onClick={async () => {
                    setIsScouting(true);
                    try {
                      const found = await onScoutCompetitorsWithAi({
                        beachheadSegment:
                          beachheadSegment ||
                          plan.conceptCanvas?.targetCustomer ||
                          plan.title,
                        buyerType: buyerTypes[0] || 'B2C_CONSUMERS',
                        targetMarkets,
                        existingCompetitors: competitors,
                      });
                      if (found && found.length > 0) {
                        setCompetitors((prev) => {
                          const names = new Set(
                            prev.map((p) => p.name.toLowerCase())
                          );
                          const fresh = found
                            .filter((f) => !names.has(f.name.toLowerCase()))
                            .map((f, idx) => ({
                              ...f,
                              posX: [1.6, 3.4, 2.0, 3.9][idx % 4],
                              posY: [3.6, 1.8, 1.5, 2.7][idx % 4],
                            }));
                          return [...prev, ...fresh];
                        });
                      }
                    } finally {
                      setIsScouting(false);
                    }
                  }}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-emerald-800 transition hover:bg-surface disabled:opacity-50"
                >
                  {isScouting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  {isScouting ? 'Scouting...' : 'Find more for me'}
                </button>
              </div>
            </div>
            <FocusHelpChips
              why="Assessors distrust plans that say “no competitors”."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 2] Check pricing and weaknesses of top 3 direct competitors."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Why will they switch
                  <br />
                  to you?
                </>
              }
            />
            <FocusPills<WhySwitchEdgeType>
              multi
              selected={whySwitchEdges}
              onSelect={setWhySwitchEdges}
              otherValue={otherSwitchText}
              onOtherChange={setOtherSwitchText}
              disabled={isVaultReadonly}
              options={[
                { value: 'SAVES_TIME_AUTOMATIC', label: 'Saves time automatically' },
                { value: 'EASIER_NO_TRAINING', label: 'Easier — no commitment' },
                { value: 'MORE_AFFORDABLE', label: 'More affordable' },
                { value: 'BUILT_FOR_LOCAL_MARKET', label: 'Built for local market' },
                { value: 'ALL_IN_ONE_WORKFLOW', label: 'All-in-one workflow' },
                { value: 'PROVEN_RESULTS_OR_COMPLIANCE', label: 'Proven quality / compliance' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <div className="mt-8 text-sm font-medium text-slate-700">
              In one sentence
            </div>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={whySwitchLine}
              onChange={(e) => setWhySwitchLine(e.target.value)}
              placeholder="Drop in after work and throw on a real wheel — no 6-week course."
              className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-[15px]"
            />
          </>
        ),
      ],
    },
    {
      stepLabel: 'Market size',
      nextStepLabel: 'Edge',
      right: renderSizingPanel,
      qs: [
        () => (
          <>
            <div className="mb-3 inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-slate-600">
              <span className="font-medium text-slate-900">{launchScopeTag}</span>
              <span className="text-slate-300">·</span>
              <span>{marketScopeLabel}</span>
              <button
                type="button"
                onClick={() => {
                  onStepChange(0);
                  setQIndex(4);
                }}
                className="ml-1 font-medium text-emerald-700 hover:underline"
              >
                Change
              </button>
            </div>
            <FocusHeading
              title={
                <>
                  How many{' '}
                  {buyerTypes.includes('B2B_BUSINESSES') &&
                  buyerTypes.includes('B2C_CONSUMERS')
                    ? 'buyers & businesses'
                    : buyerTypes.includes('B2B_BUSINESSES')
                      ? 'businesses'
                      : 'people'}{' '}
                  in {marketScopeLabel}
                  <br />
                  have this problem?
                </>
              }
              subtitle="Rough total across your target market (TAM) — not just the ones you’ll win."
            />
            <FocusSlider
              value={Math.min(
                marketSliderConfig.max,
                Math.max(marketSliderConfig.min, totalPeople)
              )}
              min={marketSliderConfig.min}
              max={marketSliderConfig.max}
              step={marketSliderConfig.step}
              onChange={setTotalPeople}
              formatDisplay={(v) => Math.round(v).toLocaleString('en-IE')}
              hint={
                sizingNotes
                  ? sizingNotes.length > 76
                    ? `${sizingNotes.slice(0, 73).replace(/\s+\S*$/, '')}…`
                    : sizingNotes
                  : `Total potential ${
                      isB2BScope ? 'businesses' : 'buyers'
                    } across ${marketScopeLabel}`
              }
              disabled={isVaultReadonly}
            />
            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <label htmlFor="tam-exact-input" className="shrink-0">
                Exact or larger number:
              </label>
              <input
                id="tam-exact-input"
                type="number"
                min={0}
                step={100}
                disabled={isVaultReadonly}
                value={totalPeople}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setTotalPeople(Number.isNaN(val) ? 0 : Math.max(0, val));
                }}
                placeholder="e.g. 500000"
                className="num w-40 rounded-xl border border-line bg-white px-3 py-1.5 text-base font-medium text-slate-900 outline-none focus:border-emerald-600 disabled:opacity-60 sm:text-sm"
              />
            </div>
            <FocusHelpChips
              why="Start with the wider group who have this problem across your launch markets — you’ll narrow down who you can reach in question 3."
              aiLabel="Estimate with AI"
              isAiLoading={isEstimatingAi}
              onAiAction={async () => {
                setIsEstimatingAi(true);
                try {
                  const res = await onEstimateMarketSizingWithAi({
                    beachheadSegment: beachheadSegment || plan.title,
                    buyerType: buyerTypes[0] || 'B2C_CONSUMERS',
                    targetMarkets,
                    currentSegments: currentSizingPayload.segments,
                  });
                  if (res?.segments?.[0]) {
                    const s = res.segments[0];
                    const reach = Math.max(
                      100,
                      Number(s.reachableCustomersInTargetMarketsInput) || 10000
                    );
                    const goal = Math.max(
                      10,
                      Number(s.year1To2CustomerGoalInput) || 200
                    );
                    const mult = SCALE_MULT_MAP[res.widerMarketMultiplier] || 3;
                    setTotalPeople(Math.round(reach * mult));
                    setReachPct(Math.round(100 / mult));
                    setWinSharePct(
                      Math.max(0.5, Math.min(25, Number(((goal / reach) * 100).toFixed(1))))
                    );
                    if (Number(s.pricePerCustomerInput) > 0) {
                      setAnnualSpend(Number(s.pricePerCustomerInput));
                    }
                    setSizingNotes(res.sourceAndAssumptionNotes || '');
                  }
                } finally {
                  setIsEstimatingAi(false);
                }
              }}
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 3] Double-check official CSO / ONS count for our customer group."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What would one customer
                  <br />
                  pay you in a year?
                </>
              }
              subtitle="If they pay monthly or per visit, multiply to a rough 12-month total."
            />
            <FocusSlider
              value={Math.min(
                isB2BScope ? 12000 : 2000,
                Math.max(20, annualSpend)
              )}
              min={20}
              max={isB2BScope ? 12000 : 2000}
              step={10}
              onChange={setAnnualSpend}
              formatDisplay={(v) =>
                `${currencySym}${Math.round(v).toLocaleString('en-IE')}`
              }
              hint={
                validatedTypicalSpend > 0
                  ? `≈ ${currencySym}${Math.round(annualSpend / 12).toLocaleString('en-IE')}/mo · Survey median: ${currencySym}${validatedTypicalSpend}/yr`
                  : `≈ ${currencySym}${Math.round(annualSpend / 12).toLocaleString('en-IE')} / month per customer`
              }
              disabled={isVaultReadonly}
            />
            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <label htmlFor="annual-spend-exact-input" className="shrink-0">
                Exact or larger amount ({currencySym}/yr):
              </label>
              <input
                id="annual-spend-exact-input"
                type="number"
                min={0}
                step={50}
                disabled={isVaultReadonly}
                value={annualSpend}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setAnnualSpend(Number.isNaN(val) ? 0 : Math.max(0, val));
                }}
                placeholder={isB2BScope ? 'e.g. 25000' : 'e.g. 3000'}
                className="num w-40 rounded-xl border border-line bg-white px-3 py-1.5 text-base font-medium text-slate-900 outline-none focus:border-emerald-600 disabled:opacity-60 sm:text-sm"
              />
            </div>
            <FocusHelpChips
              why={
                getBusinessModelProfile(plan.industryCategory).isNonSaaS
                  ? 'We multiply your reachable customers by what they spend each year to estimate realistic annual sales.'
                  : 'We multiply this by your customer numbers to calculate your annual market size (TAM, SAM, SOM) in real money.'
              }
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 3] Confirm average annual spend per customer from survey responses."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How many paying customers
                  <br />
                  could you win in 3 years?
                </>
              }
              subtitle="First narrow who you can realistically reach, then pick your 3-year target."
            />
            <div className="mt-8">
              <div className="text-sm font-medium text-slate-700">
                1. What % of the{' '}
                <span className="num font-semibold text-slate-900">
                  {totalPeople.toLocaleString('en-IE')}
                </span>{' '}
                total can you realistically reach?
              </div>
              <FocusSlider
                value={reachPct}
                min={5}
                max={100}
                step={5}
                onChange={setReachPct}
                formatDisplay={(v) => `${v}%`}
                hint={`${reachableCount.toLocaleString('en-IE')} reachable ${
                  buyerTypes.includes('B2B_BUSINESSES') ? 'businesses' : 'people'
                } · ${shortMoney(sam, currency)}/yr (SAM)`}
                disabled={isVaultReadonly}
              />
            </div>
            <div className="mt-8">
              <div className="text-sm font-medium text-slate-700">
                2. What % of those{' '}
                <span className="num font-semibold text-slate-900">
                  {reachableCount.toLocaleString('en-IE')}
                </span>{' '}
                could you win by Year 3?
              </div>
              <FocusSlider
                value={winSharePct}
                min={0.5}
                max={20}
                step={0.5}
                onChange={setWinSharePct}
                formatDisplay={(v) => `${v}%`}
                hint={`${somCustomers.toLocaleString('en-IE')} paying customers · ${shortMoney(som, currency)}/yr (SOM)`}
                benchmarkLabel="Use realistic benchmark (2%)"
                onUseBenchmark={() => setWinSharePct(2)}
                disabled={isVaultReadonly}
              />
            </div>
            <FocusHelpChips
              why="Most focused startups win 1–3% of their reachable market in years 1–3. Showing the exact customer count proves your target is grounded."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 3] Stress-test whether our 3-year customer target matches sales capacity."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },
    {
      stepLabel: 'Edge',
      nextStepLabel: 'Blind spots',
      right: renderEdgeMatrix,
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How do you make it easy
                  <br />
                  to switch to you?
                </>
              }
              subtitle="Pick everything that lowers the risk or hassle of trying you for the first time."
            />
            <FocusPills<SwitchingFrictionReducerType>
              multi
              selected={firstStepReducers}
              onSelect={setFirstStepReducers}
              otherValue={otherFirstStepText}
              onOtherChange={setOtherFirstStepText}
              disabled={isVaultReadonly}
              options={
                getBusinessModelProfile(plan.industryCategory).isPhysical
                  ? [
                      { value: 'FREE_TRIAL_OR_FIRST_STEP', label: 'Sample, taster, or craft guarantee' },
                      { value: 'FAST_SETUP_UNDER_15_MINS', label: 'Fast delivery or easy collection' },
                      { value: 'NO_LONG_CONTRACT', label: 'No minimum order or lock-in' },
                      { value: 'DONE_FOR_YOU_MIGRATION', label: 'Gift-ready packaging & care guide' },
                      { value: 'IMMEDIATE_COST_SAVING', label: 'Better value than mass-produced' },
                      { value: 'WORKS_WITH_EXISTING_TOOLS', label: 'Fits their home, kitchen, or setup' },
                      { value: 'OTHER', label: 'Other' },
                    ]
                  : [
                      { value: 'FREE_TRIAL_OR_FIRST_STEP', label: 'Free trial or taster' },
                      { value: 'FAST_SETUP_UNDER_15_MINS', label: 'Book or start in minutes' },
                      { value: 'NO_LONG_CONTRACT', label: 'No lock-in contract' },
                      { value: 'DONE_FOR_YOU_MIGRATION', label: 'Done-for-you onboarding' },
                      { value: 'IMMEDIATE_COST_SAVING', label: 'Immediate cost saving' },
                      { value: 'WORKS_WITH_EXISTING_TOOLS', label: 'Works with their tools' },
                      { value: 'OTHER', label: 'Other' },
                    ]
              }
            />
            <FocusHelpChips
              why="Lower the risk of trying you once."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module B Step 4] Design our lowest-friction first step / pilot offer."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What&apos;s hard for others
                  <br />
                  to copy?
                </>
              }
            />
            <FocusPills<UnfairAdvantageMoatType>
              multi
              selected={moatAdvantages}
              onSelect={setMoatAdvantages}
              otherValue={otherMoatText}
              onOtherChange={setOtherMoatText}
              disabled={isVaultReadonly}
              options={[
                { value: 'FOUNDER_INSIDER_EXPERIENCE', label: 'My insider experience' },
                { value: 'PROPRIETARY_DATA_OR_TEMPLATES', label: 'Our own IP / recipes / tech' },
                { value: 'LOCAL_COMPLIANCE_OR_GRANTS', label: 'Local compliance & trust' },
                { value: 'EXCLUSIVE_PARTNERSHIPS_OR_ACCREDITATION', label: 'Partnerships' },
                { value: 'COMMUNITY_OR_NETWORK_EFFECTS', label: 'Members who return' },
                { value: 'WORKFLOW_HABIT_LOCK_IN', label: 'Habit & workflow lock-in' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Assessors always ask: “Why can’t a bigger player just copy this?”"
              aiLabel="Draft edge summary with AI"
              isAiLoading={isDraftingEdgeAi}
              onAiAction={async () => {
                setIsDraftingEdgeAi(true);
                try {
                  const res = await onGenerateCompetitiveEdgeWithAi({
                    beachheadSegment,
                    competitors,
                    whySwitchEdges,
                    unfairAdvantages: moatAdvantages,
                  });
                  if (res?.competitiveEdgeSummary) {
                    setEdgeSummary(res.competitiveEdgeSummary);
                    await onSaveStep4CompetitiveWedge({
                      ...currentWedgePayload,
                      competitiveEdgeSummary: res.competitiveEdgeSummary,
                    });
                  }
                } finally {
                  setIsDraftingEdgeAi(false);
                }
              }}
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },
  ];

  const activeGroup = stepQuestions[Math.min(stepIndex, stepQuestions.length - 1)];
  const safeQ = Math.min(qIndex, activeGroup.qs.length - 1);
  const isLastQInStep = safeQ === activeGroup.qs.length - 1;

  return (
    <FocusSplitLayout
      stepLabel={activeGroup.stepLabel}
      questionIndex={safeQ}
      totalQuestions={activeGroup.qs.length}
      canGoBack={!(stepIndex === 0 && safeQ === 0)}
      nextLabel={
        !isLastQInStep ? 'Next' : `Next: ${activeGroup.nextStepLabel}`
      }
      isSaving={isSaving}
      onBack={() => {
        if (safeQ > 0) {
          setQIndex(safeQ - 1);
        } else if (stepIndex > 0) {
          onStepChange(stepIndex - 1);
        }
      }}
      onNext={async () => {
        if (!isLastQInStep) {
          setQIndex(safeQ + 1);
        } else {
          await persistActiveStep(stepIndex);
          onStepChange(stepIndex + 1);
        }
      }}
      leftContent={activeGroup.qs[safeQ]()}
      rightContent={activeGroup.right()}
      rightTitle={activeGroup.stepLabel}
    />
  );
}
