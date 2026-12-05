'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Globe,
  Layers,
  Loader2,
  Megaphone,
  MoreHorizontal,
  Plus,
  Printer,
  SlidersHorizontal,
  Store,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import { getBusinessModelProfile } from '@/lib/business-model/archetype';
import {
  saveModuleIStep1PositioningAction,
  generateModuleIPositioningAction,
  saveModuleIStep2FourPsAction,
  generateModuleIFourPsAction,
  saveModuleIStep3First10Action,
  generateModuleIFirst10Action,
  generateModuleIObjectionBustersAction,
  saveModuleIStep4BudgetAction,
  generateModuleIBudgetAction,
  saveModuleIStep5BriefAction,
  generateModuleIMarketingBriefAction,
} from '@/app/actions/module-i';
import {
  computeModuleHBlendedPricing,
  computeMonthlyUnitFrictionAndCogs,
  extractModuleECosts,
} from '@/lib/finance/cross-module-normalizer';
import type {
  ActiveStartupPlan,
  BrandPositioningStep1Data,
  BrandToneOfVoice,
  BudgetGoalPreset,
  First10AcquisitionArchetype,
  First10PlaybookStep3Data,
  First10ProspectItem,
  LtvPurchaseModelType,
  MarketingBudgetBucketType,
  MarketingBudgetLineItem,
  MarketingBudgetStep4Data,
  MarketingExecutiveBriefStep5Data,
  MarketingGrantEligibilityStatus,
  MarketingReadinessConfidence,
  Modern4PsStep2Data,
  PaidAdsViabilityDecision,
  PipelineProspectStatus,
  PricingStanceType,
  PrimaryAcquisitionEngine,
  PrimaryDistributionChannel,
  ProductPackagingType,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusCards,
  FocusHeading,
  FocusHelpChips,
  FocusPills,
  FocusSlider,
  FocusSplitLayout,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
  type FocusBlindSpotCard,
} from './focus-primitives';

/* =========================================================
   MODULE I — MARKETING & GO-TO-MARKET (FOCUS CANVAS)
   6-Step One-Question-at-a-Time Flow:
   0: Positioning (3 Qs)
   1: 4Ps & Channels (4 Qs)
   2: First 10 (4 Qs)
   3: Budget & CAC (4 Qs)
   4: Blind spots
   5: Brief
   ========================================================= */

export const MODULE_I_FOCUS_STEPS = [
  'Positioning',
  '4Ps & Channels',
  'First 10',
  'Budget & CAC',
  'Blind spots',
  'Brief',
] as const;

export interface FocusModuleIViewProps {
  plan: ActiveStartupPlan;
  stepIndex: number;
  onStepChange: (nextStep: number) => void;
  onSaveStep1Positioning?: (
    data: BrandPositioningStep1Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep2FourPs?: (
    data: Modern4PsStep2Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep3First10?: (
    data: First10PlaybookStep3Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep4Budget?: (
    data: MarketingBudgetStep4Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep5Brief?: (
    data: MarketingExecutiveBriefStep5Data,
    completionPct: number
  ) => Promise<void> | void;
  onParkOpenQuestion?: (question: string) => Promise<void> | void;
  onContinueToFinance: () => void;
  isVaultReadonly?: boolean;
}

type SalesCycleLagType =
  | 'SAME_WEEK'
  | 'TWO_TO_FOUR_WEEKS'
  | 'ONE_TO_THREE_MONTHS'
  | 'THREE_TO_SIX_MONTHS';

type ProofModeType = 'B2B_LOI' | 'RETAIL_STOCKIST' | 'B2C_WAITLIST';
type ProofStatusType = 'DRAFT' | 'SENT' | 'SIGNED';

function SourcePill({
  label,
  tone = 'emerald',
}: {
  label: string;
  tone?: 'emerald' | 'slate';
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
        tone === 'slate'
          ? 'border-slate-200 bg-slate-100 text-slate-700'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      ↳ {label}
    </span>
  );
}

const CHANNEL_LABELS: Record<PrimaryDistributionChannel, string> = {
  DIRECT_WEB_SELF_SERVE: 'Direct website',
  OUTBOUND_DIRECT_SALES: 'Direct B2B sales',
  MARKETPLACE_APPSTORE: 'Marketplace / App Store',
  PARTNER_RESELLER_NETWORK: 'Partners & cohorts',
  EVENTS_RETAIL_COMMUNITY: 'Events, retail & pop-ups',
  OTHER: 'Other',
};

const PACKAGING_LABELS: Record<ProductPackagingType, string> = {
  DIGITAL_SAAS_CLOUD: 'Software / web app',
  PHYSICAL_D2C_PRODUCT: 'Physical product',
  HIGH_TOUCH_SERVICE: 'Done-for-you service',
  MARKETPLACE_PLATFORM: 'Marketplace / platform',
  HYBRID_HARDWARE_SOFTWARE: 'Hardware + software',
  OTHER: 'Other',
};

const ENGINE_LABELS: Record<PrimaryAcquisitionEngine, string> = {
  FOUNDER_LED_ORGANIC: 'Founder-led content & network',
  OUTBOUND_ACCOUNT_BASED: 'Targeted outbound',
  SEARCH_INTENT_SEO: 'Google search & SEO',
  COMMUNITY_PARTNERSHIP: 'Communities & partners',
  PAID_PERFORMANCE_ADS: 'Paid ads',
  OTHER: 'Other',
};

const TONE_LABELS: Record<BrandToneOfVoice, string> = {
  AUTHORITATIVE_TRUSTED: 'Authoritative & trusted',
  APPROACHABLE_FRIENDLY: 'Approachable & friendly',
  PLAYFUL_BOLD: 'Bold & direct',
  TECHNICAL_TRANSPARENT: 'Technical & transparent',
  PREMIUM_CURATED: 'Premium & curated',
  OTHER: 'Custom voice',
};

function getBucketGrantMeta(
  bucket: MarketingBudgetBucketType,
  country: SupportedCountryCode
): {
  badge: string;
  tone: 'emerald' | 'amber' | 'slate';
  eligibilityStatus: MarketingGrantEligibilityStatus;
} {
  if (bucket === 'EXPORT_TRADE_SHOWS') {
    return {
      badge:
        country === 'IE'
          ? 'Export Grant Eligible (IE LEO TAME / EI)'
          : 'Export / Market Entry Grant Eligible',
      tone: 'emerald',
      eligibilityStatus: 'ELIGIBLE_CAPABILITY_OR_EXPORT',
    };
  }
  if (bucket === 'GROWTH_STACK_TOOLS') {
    return {
      badge:
        country === 'IE'
          ? 'Digital Voucher Eligible (IE Grow Digital)'
          : 'Software / Capability Tooling',
      tone: 'emerald',
      eligibilityStatus: 'ELIGIBLE_CAPABILITY_OR_EXPORT',
    };
  }
  if (bucket === 'PAID_MEDIA_ADS') {
    return {
      badge:
        country === 'GB'
          ? 'Loan Working Capital Eligible (Grant Ineligible)'
          : 'Grant Ineligible (Trading Revenue / Loan)',
      tone: 'amber',
      eligibilityStatus: 'INELIGIBLE_ONGOING_AD_SPEND',
    };
  }
  return {
    badge: 'Trading Revenue / Loan Working Capital',
    tone: 'slate',
    eligibilityStatus: 'WORKING_CAPITAL_LOAN_ELIGIBLE',
  };
}

export function FocusModuleIView({
  plan,
  stepIndex,
  onStepChange,
  onSaveStep1Positioning,
  onSaveStep2FourPs,
  onSaveStep3First10,
  onSaveStep4Budget,
  onSaveStep5Brief,
  onParkOpenQuestion,
  onContinueToFinance,
  isVaultReadonly = false,
}: FocusModuleIViewProps) {
  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [copiedLoiToast, setCopiedLoiToast] = useState(false);

  const selectedCountry: SupportedCountryCode =
    (plan.hqCountryCode as SupportedCountryCode) || 'IE';
  const currency = plan.baseCurrency || (selectedCountry === 'GB' ? 'GBP' : 'EUR');
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';
  const countryPack = getCountryRulePack(selectedCountry);

  const saved = plan.moduleIData;
  const s1Saved = saved?.step1Positioning;
  const s2Saved = saved?.step2FourPs;
  const s3Saved = saved?.step3First10;
  const s4Saved = saved?.step4Budget;
  const s5Saved = saved?.step5MarketingBrief;

  /* ---------------------------------------------------------
     UPSTREAM DATA FROM MODULES A, B, C, D, E, F, H
     --------------------------------------------------------- */
  const upstream = useMemo(() => {
    const modB = plan.moduleBData;
    const modC = plan.moduleCData;
    const modD = plan.moduleDData;
    const modE = plan.moduleEData;
    const modF = plan.moduleFData;
    const modH = plan.moduleHData;

    // 1. Pricing & Unit Economics (Module H + E + D)
    const blendedPricing = computeModuleHBlendedPricing(modH);
    const blendedNetPrice =
      Math.round(blendedPricing.effectiveMonthlyAccrualNetPrice) ||
      Number(modH?.step2PricingTiers?.blendedAveragePriceNet) ||
      Number(modH?.step3BreakevenCalculator?.activePriceSlider) ||
      79;
    const blendedGrossPrice =
      Math.round(blendedPricing.effectiveMonthlyAccrualGrossPrice) ||
      blendedNetPrice;

    const opsFallbackCost = extractModuleECosts(modE, modF).unitOrderFulfillmentCost;
    const frictionCfg = modH?.step3BreakevenCalculator?.frictionCosts;
    const resolvedUnitCogs =
      frictionCfg?.directVariableCogsPerUnit !== undefined
        ? Number(frictionCfg.directVariableCogsPerUnit) || 0
        : opsFallbackCost;
    const unitFriction = computeMonthlyUnitFrictionAndCogs({
      monthlyAccrualNetPrice: blendedNetPrice,
      monthlyAccrualGrossPrice: blendedGrossPrice,
      dominantBillingCadence: blendedPricing.dominantBillingCadence,
      paymentGatewayPercent: frictionCfg?.paymentGatewayPercent ?? 2.5,
      paymentGatewayFixedCents: frictionCfg?.paymentGatewayFixedCents ?? 0,
      directVariableCogsPerUnit: resolvedUnitCogs,
      disputeRefundBufferPercent: frictionCfg?.disputeRefundBufferPercent ?? 0,
    });

    const directUnitCost = Math.round(
      unitFriction.totalMonthlyUnitCogsAndFees || 0
    );
    const pocketProfitPerCustomer = Math.max(
      1,
      Math.round(unitFriction.monthlyPocketProfitPerCustomer) ||
        blendedNetPrice - directUnitCost
    );

    const tiers = modH?.step2PricingTiers?.tiers || [];
    const headlinePriceFromH =
      tiers.length > 0
        ? tiers
            .slice(0, 2)
            .map(
              (t) =>
                `${currencySym}${Math.round(Number(t.priceNetOfTax) || 0)} ${t.name}`
            )
            .join(' / ')
        : `${currencySym}${blendedNetPrice}`;

    const yearTargetsArr = modH?.step3BreakevenCalculator?.yearTargets || [];
    const y1TargetRow = yearTargetsArr.find((y) => y.yearNumber === 1);
    const y2TargetRow = yearTargetsArr.find((y) => y.yearNumber === 2);
    const y3TargetRow = yearTargetsArr.find((y) => y.yearNumber === 3);

    const y1Breakeven = Math.max(
      5,
      Math.round(
        Number(y1TargetRow?.customersNeededToBreakeven) ||
          Number(modH?.step3BreakevenCalculator?.activeCustomerSlider) ||
          18
      )
    );
    const y2Scale = Math.max(
      y1Breakeven + 5,
      Math.round(
        Number(y2TargetRow?.customersNeededToBreakeven) || y1Breakeven * 2.2
      )
    );
    const y3Scale = Math.max(
      y2Scale + 10,
      Math.round(
        Number(y3TargetRow?.customersNeededToBreakeven) || y1Breakeven * 4.5
      )
    );

    const defaultLeadConvPct = Math.min(
      35,
      Math.max(
        2,
        Math.round(
          Number(modH?.step4SalesAssumptions?.expectedConversionRatePercent) || 8
        )
      )
    );

    const churnPct = Number(
      modH?.step4SalesAssumptions?.expectedMonthlyChurnOrRepeatPercent
    );
    const defaultRetentionMonths =
      churnPct > 0
        ? Math.min(36, Math.max(3, Math.round(100 / churnPct)))
        : 6;

    const revVehicle = modH?.step1RevenueModel?.revenueModelVehicle || '';
    const defaultLtvModel: LtvPurchaseModelType =
      /SUBSCRIPTION|SAAS|RETAIN|MEMBER/i.test(revVehicle)
        ? 'RECURRING_SUBSCRIPTION'
        : /ONE_OFF|PROJECT|SINGLE/i.test(revVehicle)
          ? 'SINGLE_ONE_TIME_PURCHASE'
          : 'REPEAT_PURCHASE_ORDERS';

    // 2. Product Format & Channels (Module D)
    const prodTrack = modD?.productVehicle?.productTrack || '';
    const defaultPackaging: ProductPackagingType = /PHYSICAL|ECOM/i.test(
      prodTrack
    )
      ? 'PHYSICAL_D2C_PRODUCT'
      : /SERVICE|AGENCY|COHORT|EDUCATION/i.test(prodTrack)
        ? 'HIGH_TOUCH_SERVICE'
        : /MARKETPLACE/i.test(prodTrack)
          ? 'MARKETPLACE_PLATFORM'
          : /HYBRID|HARDWARE/i.test(prodTrack)
            ? 'HYBRID_HARDWARE_SOFTWARE'
            : 'DIGITAL_SAAS_CLOUD';

    const modDChannels: PrimaryDistributionChannel[] = [];
    const rawChannels = [
      modD?.channelMatrix?.primaryChannel || '',
      ...(modD?.channelMatrix?.secondaryChannels || []),
    ].join(' ');
    if (/WEB|DIRECT|SHOPIFY|STRIPE|OWN/i.test(rawChannels))
      modDChannels.push('DIRECT_WEB_SELF_SERVE');
    if (/B2B|INVOICE|OUTBOUND|SALES/i.test(rawChannels))
      modDChannels.push('OUTBOUND_DIRECT_SALES');
    if (/MARKETPLACE|AMAZON|APP_STORE|ETSY/i.test(rawChannels))
      modDChannels.push('MARKETPLACE_APPSTORE');
    if (/PARTNER|WHOLESALE|COHORT|RESELLER/i.test(rawChannels))
      modDChannels.push('PARTNER_RESELLER_NETWORK');
    if (/RETAIL|EVENT|POPUP|LOCAL/i.test(rawChannels))
      modDChannels.push('EVENTS_RETAIL_COMMUNITY');
    if (modDChannels.length === 0) modDChannels.push('DIRECT_WEB_SELF_SERVE');

    // 3. Surveys & Interviews (Module C)
    const harvestedSurveyLeads: First10ProspectItem[] = [];
    let waitlistCount = 0;
    (modC?.surveys || []).forEach((sv) => {
      (sv.responses || []).forEach((resp, rIdx) => {
        const contact =
          resp.respondentEmail?.trim() || resp.respondentNameOrRole?.trim();
        if (resp.joinedWaitlist && contact) {
          waitlistCount++;
          if (harvestedSurveyLeads.length < 10) {
            harvestedSurveyLeads.push({
              id: `modc-wl-${sv.id}-${rIdx}`,
              companyOrPersona: contact,
              decisionMakerTitle: 'Waitlist signup',
              triggerEventOrAngle: `Opted into waitlist on "${sv.title || 'Validation survey'}"`,
              status: 'TO_CONTACT',
              source: 'MODULE_C_WAITLIST',
            });
          }
        }
      });
    });
    (modC?.interviewLogs || []).forEach((iv, iIdx) => {
      const strong =
        iv.painScore1To5 >= 4 ||
        (iv.commitmentOutcome &&
          /ASKED_TO_PILOT|INTRODUCED|DEEP_WORKFLOW/i.test(
            iv.commitmentOutcome
          ));
      if (strong && harvestedSurveyLeads.length < 12) {
        harvestedSurveyLeads.push({
          id: `modc-iv-${iv.id || iIdx}`,
          companyOrPersona:
            iv.intervieweeNameOrRole ||
            iv.intervieweeEmail ||
            `Interviewee #${iIdx + 1}`,
          decisionMakerTitle: '1-on-1 Interview',
          triggerEventOrAngle:
            iv.keyTakeaway?.slice(0, 110) ||
            `High pain score (${iv.painScore1To5}/5) in Module C interview`,
          status: 'MEETING_SET',
          source: 'MODULE_C_INTERVIEW',
        });
      }
    });

    // 4. Team Weekly Capacity (Module F)
    const teamMembers = modF?.promoterProfiles?.teamMembers || [];
    const primaryMember = teamMembers[0];
    const commit = primaryMember?.weeklyCommitment || 'FULL_TIME_40H_PLUS';
    const founderWeeklyCapHours =
      commit === 'PART_TIME_20_TO_30H'
        ? 25
        : commit === 'EVENING_WEEKEND_10_TO_15H'
          ? 12
          : commit === 'FRACTIONAL_ADVISORY_2_TO_5H'
            ? 4
            : 40;
    const teamHeadcount = Math.max(1, teamMembers.length);

    // 5. Idea & Market (Module A + B)
    const targetCustomer =
      modB?.beachhead?.beachheadSegment ||
      plan.conceptCanvas?.targetCustomer ||
      'early-stage founders';
    const coreProblem =
      plan.conceptCanvas?.coreProblem ||
      'wasting weeks on disconnected spreadsheets and unclear rules';
    const proposedSolution =
      plan.conceptCanvas?.proposedSolution ||
      plan.oneLinerSummary ||
      `${plan.title} — guided platform`;
    const competitiveWedge =
      modB?.competitiveWedge?.competitiveEdgeSummary ||
      plan.conceptCanvas?.unfairAdvantage ||
      'built specifically around local customer and compliance needs';

    const hasExportTargets = selectedCountry === 'IE' || selectedCountry === 'GB';

    return {
      blendedNetPrice,
      directUnitCost,
      pocketProfitPerCustomer,
      headlinePriceFromH,
      y1Breakeven,
      y2Scale,
      y3Scale,
      defaultLeadConvPct,
      defaultRetentionMonths,
      defaultLtvModel,
      defaultPackaging,
      modDChannels,
      harvestedSurveyLeads,
      waitlistCount,
      interviewCount: (modC?.interviewLogs || []).length,
      founderWeeklyCapHours,
      teamHeadcount,
      targetCustomer,
      coreProblem,
      proposedSolution,
      competitiveWedge,
      hasExportTargets,
    };
  }, [plan, currencySym, selectedCountry]);

  /* ---------------------------------------------------------
     STEP 0 STATE — BRAND POSITIONING
     --------------------------------------------------------- */
  const [elevatorHook140, setElevatorHook140] = useState<string>(
    s1Saved?.elevatorHook140 ||
      plan.oneLinerSummary ||
      `${plan.title} helps ${upstream.targetCustomer} solve ${upstream.coreProblem}.`
  );
  const [formulaTarget, setFormulaTarget] = useState<string>(
    s1Saved?.positioningFormula?.targetCustomer || upstream.targetCustomer
  );
  const [formulaProblem, setFormulaProblem] = useState<string>(
    s1Saved?.positioningFormula?.customerProblem || upstream.coreProblem
  );
  const [formulaCategory, setFormulaCategory] = useState<string>(
    s1Saved?.positioningFormula?.solutionCategory ||
      PACKAGING_LABELS[upstream.defaultPackaging]
  );
  const [formulaBenefit, setFormulaBenefit] = useState<string>(
    s1Saved?.positioningFormula?.primaryBenefit || upstream.proposedSolution
  );
  const [formulaWedge, setFormulaWedge] = useState<string>(
    s1Saved?.positioningFormula?.competitiveWedge || upstream.competitiveWedge
  );
  const [toneOfVoice, setToneOfVoice] = useState<BrandToneOfVoice>(
    s1Saved?.toneOfVoice || 'APPROACHABLE_FRIENDLY'
  );
  const [otherToneText, setOtherToneText] = useState<string>(
    s1Saved?.otherToneOfVoiceText || ''
  );
  const [weAre, setWeAre] = useState<string>(
    s1Saved?.toneOfVoiceBoundary?.weAre ||
      'Clear, practical, honest, and easy to follow'
  );
  const [weAreNever, setWeAreNever] = useState<string>(
    s1Saved?.toneOfVoiceBoundary?.weAreNever ||
      'Jargon-heavy, hyped-up, or pushy'
  );
  const [pillars, setPillars] = useState<[string, string, string]>(
    s1Saved?.corePillars && s1Saved.corePillars.length === 3
      ? [s1Saved.corePillars[0], s1Saved.corePillars[1], s1Saved.corePillars[2]]
      : [
          'Solves the core pain fast with zero unnecessary friction',
          'Transparent pricing and measurable return from day one',
          'Built specifically for our target market’s real workflow',
        ]
  );

  /* ---------------------------------------------------------
     STEP 1 STATE — 4PS & CHANNELS
     --------------------------------------------------------- */
  const [packagingType, setPackagingType] = useState<ProductPackagingType>(
    s2Saved?.productP1?.packagingType || upstream.defaultPackaging
  );
  const [otherPackagingText, setOtherPackagingText] = useState<string>(
    s2Saved?.productP1?.otherPackagingTypeText || ''
  );
  const isPhysicalMarketingPlan =
    plan.moduleDData?.productVehicle?.productTrack === 'PHYSICAL_PRODUCT_ECOM' ||
    /e-commerce|physical|food|drink|craft|hardware|manufactur/i.test(
      plan.industryCategory || ''
    );
  const [pricingStance, setPricingStance] = useState<PricingStanceType>(
    s2Saved?.priceP2?.pricingStance ||
      (isPhysicalMarketingPlan
        ? 'VALUE_BASED_PREMIUM'
        : 'TIERED_FLAT_SUBSCRIPTION')
  );
  const [otherPricingText, setOtherPricingText] = useState<string>(
    s2Saved?.priceP2?.otherPricingStanceText || ''
  );
  const [headlinePricePoint, setHeadlinePricePoint] = useState<string>(
    s2Saved?.priceP2?.headlinePricePoint || upstream.headlinePriceFromH
  );
  const [priceJustification, setPriceJustification] = useState<string>(
    s2Saved?.priceP2?.priceJustification ||
      'Priced below the cost of the time or mistakes it saves each month.'
  );
  const [selectedChannels, setSelectedChannels] = useState<
    PrimaryDistributionChannel[]
  >(() => {
    if (s2Saved?.placeP3?.primaryChannel) {
      const list: PrimaryDistributionChannel[] = [
        s2Saved.placeP3.primaryChannel,
      ];
      (s2Saved.placeP3.secondaryChannels || []).forEach((ch) => {
        if (
          ch in CHANNEL_LABELS &&
          !list.includes(ch as PrimaryDistributionChannel)
        ) {
          list.push(ch as PrimaryDistributionChannel);
        }
      });
      return list;
    }
    return upstream.modDChannels;
  });
  const [otherChannelText, setOtherChannelText] = useState<string>(
    s2Saved?.placeP3?.otherPrimaryChannelText || ''
  );
  const [frictionPoint, setFrictionPoint] = useState<string>(
    s2Saved?.placeP3?.customerJourneyFrictionPoint ||
      'Buyers hesitate to commit before seeing proof it works for them.'
  );
  const [frictionFix, setFrictionFix] = useState<string>(
    s2Saved?.placeP3?.frictionMitigationPlan ||
      'Offer a low-risk first step, free preview, or clear guarantee.'
  );
  const [primaryEngine, setPrimaryEngine] = useState<PrimaryAcquisitionEngine>(
    s2Saved?.promotionP4?.primaryAcquisitionEngine || 'FOUNDER_LED_ORGANIC'
  );
  const [otherEngineText, setOtherEngineText] = useState<string>(
    s2Saved?.promotionP4?.otherAcquisitionEngineText || ''
  );
  const [primarySocialHub, setPrimarySocialHub] = useState<string>(
    s2Saved?.promotionP4?.primarySocialHub || 'LinkedIn & industry communities'
  );
  const [campaignHook, setCampaignHook] = useState<string>(
    s2Saved?.promotionP4?.contentOrCampaignHook ||
      'Free diagnostic checklist or quick-win audit for our target buyer'
  );
  const [exportShareY1, setExportShareY1] = useState<number>(
    s2Saved?.promotionP4?.exportShareY1Percent ??
      (upstream.hasExportTargets ? 25 : 10)
  );
  const [exportShareY3, setExportShareY3] = useState<number>(
    s2Saved?.promotionP4?.exportShareY3Percent ??
      (upstream.hasExportTargets ? 65 : 35)
  );
  const [exportTrustPlan, setExportTrustPlan] = useState<string>(
    s2Saved?.promotionP4?.exportTrustPlan ||
      'Win early case studies locally, then partner with overseas communities, digital search, and international trade events.'
  );
  const [checklist, setChecklist] = useState(
    s2Saved?.digitalPresenceChecklist || {
      hasLandingPage: false,
      hasDomainEmail: false,
      hasAnalyticsTracking: false,
      hasSocialProofOrWaitlist: upstream.waitlistCount > 0,
    }
  );

  /* ---------------------------------------------------------
     STEP 2 STATE — FIRST 10 CUSTOMERS
     --------------------------------------------------------- */
  const [acquisitionArchetype, setAcquisitionArchetype] =
    useState<First10AcquisitionArchetype>(
      s3Saved?.acquisitionArchetype || 'EXCLUSIVE_FOUNDING_COHORT'
    );
  const [otherArchetypeText, setOtherArchetypeText] = useState<string>(
    s3Saved?.otherAcquisitionArchetypeText || ''
  );
  const [pilotStructure, setPilotStructure] = useState<string>(
    s3Saved?.pilotOffer?.pilotStructure ||
      'Founding Member early-access offer with direct founder onboarding'
  );
  const [quidProQuo, setQuidProQuo] = useState<string>(
    s3Saved?.pilotOffer?.quidProQuoFounderAsk ||
      'One 20-minute feedback call + short testimonial if happy with results'
  );
  const [riskReversal, setRiskReversal] = useState<string>(
    s3Saved?.pilotOffer?.riskReversal ||
      '14-day no-questions-asked refund or zero-obligation trial'
  );
  const [pipeline, setPipeline] = useState<First10ProspectItem[]>(
    s3Saved?.targetPipeline && s3Saved.targetPipeline.length > 0
      ? s3Saved.targetPipeline
      : [
          {
            id: 'lead-1',
            companyOrPersona: '',
            decisionMakerTitle: 'Founder / Buyer',
            triggerEventOrAngle: '',
            status: 'TO_CONTACT',
            source: 'MANUAL',
          },
        ]
  );
  const [activeScriptTab, setActiveScriptTab] = useState<
    'ADVISORY' | 'SNIPER' | 'COHORT'
  >('ADVISORY');
  const [scripts, setScripts] = useState(
    s3Saved?.outreachScripts || {
      advisoryScript: `Hi [Name] — I’m building ${plan.title} for ${upstream.targetCustomer}. Would love 10 minutes of your blunt feedback on whether this actually solves ${upstream.coreProblem}.`,
      sniperScript: `Hi [Name] — noticed [trigger]. We built ${plan.title} to help teams skip ${upstream.coreProblem}. Open to a quick 5-minute walkthrough?`,
      foundingCohortScript: `Hi [Name] — opening 10 Founding Member spots for ${plan.title} this month with hands-on setup and a full guarantee. Want me to hold a spot?`,
    }
  );
  const [cadence, setCadence] = useState(
    s3Saved?.followUpCadence || {
      day1Icebreaker:
        'Short personal note referencing their exact trigger (no pitch deck).',
      day4Bump:
        'Quick reply bump: "Any thoughts on this? Happy to share a 60-second demo."',
      day8MicroQuestion:
        'Share one helpful tip or benchmark with zero hard sell.',
      day14Breakup:
        'Polite close: "Totally understand timing is busy — I’ll check back next quarter."',
    }
  );
  const [objections, setObjections] = useState([
    {
      title:
        s3Saved?.objectionBusters?.objection1Title ||
        '“What if you’re too early or unproven?”',
      rebuttal:
        s3Saved?.objectionBusters?.vendorRisk ||
        'Every founding customer gets direct founder support and a zero-risk guarantee — you only stay if it delivers measurable value.',
    },
    {
      title:
        s3Saved?.objectionBusters?.objection2Title ||
        '“We already handle this manually / with spreadsheets”',
      rebuttal:
        s3Saved?.objectionBusters?.statusQuoInertia ||
        'Manual tools work until mistakes or wasted hours pile up — we keep your workflow simple while removing the repetitive admin.',
    },
    {
      title:
        s3Saved?.objectionBusters?.objection3Title ||
        '“What if it doesn’t fit our exact edge case?”',
      rebuttal:
        s3Saved?.objectionBusters?.featureGap ||
        'Founding pilots shape our roadmap directly — we configure your core workflow first before expanding.',
    },
  ]);
  const [proofMode, setProofMode] = useState<ProofModeType>(
    s3Saved?.letterOfIntent?.proofMode || 'B2B_LOI'
  );
  const [proofStatus, setProofStatus] = useState<ProofStatusType>(
    s3Saved?.letterOfIntent?.proofStatus || 'DRAFT'
  );
  const [loiTargetCompany, setLoiTargetCompany] = useState<string>(
    s3Saved?.letterOfIntent?.targetCompanyName || ''
  );
  const [loiTargetContact, setLoiTargetContact] = useState<string>(
    s3Saved?.letterOfIntent?.targetContactName || ''
  );
  const [loiWeeks, setLoiWeeks] = useState<number>(
    s3Saved?.letterOfIntent?.pilotDurationWeeks || 6
  );
  const [loiPrice, setLoiPrice] = useState<string>(
    s3Saved?.letterOfIntent?.pilotPricePoint || upstream.headlinePriceFromH
  );
  const [loiSuccessKpi, setLoiSuccessKpi] = useState<string>(
    s3Saved?.letterOfIntent?.primarySuccessKpi ||
      'Deliver measurable time/cost savings within the pilot window'
  );

  /* ---------------------------------------------------------
     STEP 3 STATE — BUDGET, FUNNEL & CAC
     --------------------------------------------------------- */
  const [goalPreset, setGoalPreset] = useState<BudgetGoalPreset>(
    s4Saved?.goalPreset || 'MOD_H_Y1_BREAKEVEN'
  );
  const [otherGoalText, setOtherGoalText] = useState<string>(
    s4Saved?.otherGoalPresetText || ''
  );
  const [targetMonthlyCustomers, setTargetMonthlyCustomers] = useState<number>(
    s4Saved?.targetMonthlyNewCustomers || upstream.y1Breakeven
  );
  const [deductWarmLeads, setDeductWarmLeads] = useState<boolean>(
    s4Saved?.deductWarmPipelineLeads ?? true
  );
  const [salesCycleLag, setSalesCycleLag] = useState<SalesCycleLagType>(
    s4Saved?.salesCycleLag || 'TWO_TO_FOUR_WEEKS'
  );
  const [leadToCustomerPct, setLeadToCustomerPct] = useState<number>(
    s4Saved?.leadToCustomerConversionPercent || upstream.defaultLeadConvPct
  );
  const [visitorToLeadPct, setVisitorToLeadPct] = useState<number>(
    s4Saved?.visitorToLeadConversionPercent || 4
  );
  const [paidTrafficSharePct, setPaidTrafficSharePct] = useState<number>(
    s4Saved?.paidTrafficSharePercent ?? (isPhysicalMarketingPlan ? 0 : 25)
  );
  const [cpc, setCpc] = useState<number>(
    s4Saved?.estimatedCostPerClickOrTouch ?? 1.5
  );
  const [minsPerOutboundTouch, setMinsPerOutboundTouch] = useState<number>(
    s4Saved?.minutesPerOrganicOutreachOrPiece ?? 5
  );
  const [inboundWeeklyContentHours, setInboundWeeklyContentHours] =
    useState<number>(s4Saved?.inboundWeeklyContentHours ?? 5);
  const [paidAdsOptedOut, setPaidAdsOptedOut] = useState<boolean>(
    s4Saved?.paidAdsViabilityDecision
      ? s4Saved.paidAdsViabilityDecision === 'OPTED_OUT_UNPROFITABLE' ||
          Boolean(s4Saved?.excludePaidAdsFromModuleJ)
      : isPhysicalMarketingPlan
  );
  const [ltvModel, setLtvModel] = useState<LtvPurchaseModelType>(
    s4Saved?.ltvPurchaseModel || upstream.defaultLtvModel
  );
  const [otherLtvText, setOtherLtvText] = useState<string>(
    s4Saved?.otherLtvPurchaseModelText || ''
  );
  const [retentionMonths, setRetentionMonths] = useState<number>(
    s4Saved?.averageCustomerRetentionMonths || upstream.defaultRetentionMonths
  );
  const [retentionDriver, setRetentionDriver] = useState<string>(
    s4Saved?.retentionDriver ||
      'Ongoing workflow value, saved history, and regular check-ins'
  );
  const [referralTrigger, setReferralTrigger] = useState<string>(
    s4Saved?.referralTrigger ||
      'Ask every happy customer right after their first big win to introduce 1 peer'
  );
  const [autoSyncPaidAdBudget, setAutoSyncPaidAdBudget] = useState<boolean>(
    s4Saved?.autoSyncPaidAdBudget ?? true
  );
  const [budgetItems, setBudgetItems] = useState<MarketingBudgetLineItem[]>(
    s4Saved?.budgetLineItems && s4Saved.budgetLineItems.length > 0
      ? s4Saved.budgetLineItems
      : [
          {
            id: 'b-ads',
            bucket: 'PAID_MEDIA_ADS',
            channelOrToolName: 'Search / Social Paid Ads',
            monthlySpend: 250,
            grantEligibilityStatus: 'INELIGIBLE_ONGOING_AD_SPEND',
            notes: 'Funded from trading revenue or working capital loan',
          },
          {
            id: 'b-tools',
            bucket: 'GROWTH_STACK_TOOLS',
            channelOrToolName: 'Email, CRM & Website Analytics',
            monthlySpend: 65,
            grantEligibilityStatus: 'ELIGIBLE_CAPABILITY_OR_EXPORT',
            notes: 'Digital adoption tooling',
          },
          {
            id: 'b-export',
            bucket: 'EXPORT_TRADE_SHOWS',
            channelOrToolName: 'Export trade events & market entry',
            monthlySpend: 100,
            grantEligibilityStatus: 'ELIGIBLE_CAPABILITY_OR_EXPORT',
            notes: 'Overseas market development',
          },
        ]
  );
  const [syncToFinance, setSyncToFinance] = useState<boolean>(
    s4Saved?.explicitlyUnsyncedFromModuleJ ? false : true
  );
  const [excludePaidAdsFromFinance, setExcludePaidAdsFromFinance] =
    useState<boolean>(Boolean(s4Saved?.excludePaidAdsFromModuleJ));

  /* ---------------------------------------------------------
     STEP 4 & 5 STATE — BLIND SPOTS & BRIEF
     --------------------------------------------------------- */
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => s5Saved?.blindSpotDecisions || {});
  const [execNarrative, setExecNarrative] = useState<string>(
    s5Saved?.executiveMarketingSummaryNarrative || ''
  );

  // AI loading flags
  const [isDraftingPosAi, setIsDraftingPosAi] = useState(false);
  const [isDrafting4PsAi, setIsDrafting4PsAi] = useState(false);
  const [isDraftingFirst10Ai, setIsDraftingFirst10Ai] = useState(false);
  const [isDraftingObjAi, setIsDraftingObjAi] = useState(false);
  const [isDraftingBudgetAi, setIsDraftingBudgetAi] = useState(false);
  const [isDraftingBriefAi, setIsDraftingBriefAi] = useState(false);
  const [isEditingExecSummary, setIsEditingExecSummary] = useState(false);

  /* ---------------------------------------------------------
     LIVE FUNNEL & UNIT ECONOMICS CALCULATOR
     --------------------------------------------------------- */
  const isOutboundMotion = primaryEngine === 'OUTBOUND_ACCOUNT_BASED';

  const metrics = useMemo(() => {
    const target = Math.max(1, Number(targetMonthlyCustomers) || 1);
    const namedLeads = pipeline.filter((p) => p.companyOrPersona.trim()).length;
    const warmCredit = deductWarmLeads
      ? Math.min(target - 1, Math.max(0, Math.round(namedLeads * 0.3)))
      : 0;
    const netCold = Math.max(1, target - warmCredit);
    const leadConv = Math.max(1, Number(leadToCustomerPct) || 5);
    const visConv = Math.max(0.5, Number(visitorToLeadPct) || 3);

    const reqLeads = Math.ceil(netCold / (leadConv / 100));
    const reqTouches = Math.ceil(reqLeads / (visConv / 100));

    const effectivePaidShare = paidAdsOptedOut
      ? 0
      : Math.max(0, Math.min(100, Number(paidTrafficSharePct) || 0));
    const paidTouches = Math.ceil(reqTouches * (effectivePaidShare / 100));
    const organicTouches = Math.max(0, reqTouches - paidTouches);
    const impliedPaidSpend = Math.round(paidTouches * Math.max(0, Number(cpc) || 0));

    const effectiveItems = budgetItems.map((it) => {
      if (it.bucket !== 'PAID_MEDIA_ADS') return it;
      if (paidAdsOptedOut) return { ...it, monthlySpend: 0 };
      if (autoSyncPaidAdBudget) return { ...it, monthlySpend: impliedPaidSpend };
      return it;
    });

    const paidBucket = effectiveItems
      .filter((i) => i.bucket === 'PAID_MEDIA_ADS')
      .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);
    const exportBucket = effectiveItems
      .filter((i) => i.bucket === 'EXPORT_TRADE_SHOWS')
      .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);
    const toolsBucket = effectiveItems
      .filter((i) => i.bucket === 'GROWTH_STACK_TOOLS')
      .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);
    const contentOtherBucket = effectiveItems
      .filter(
        (i) => i.bucket === 'CONTENT_EVENTS_PR' || i.bucket === 'OTHER'
      )
      .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);

    const totalSpend =
      paidBucket + exportBucket + toolsBucket + contentOtherBucket;
    const grantEligibleSpend = exportBucket + toolsBucket;
    const nonPaidSpend = exportBucket + toolsBucket + contentOtherBucket;
    const financeSyncedSpend = !syncToFinance
      ? 0
      : excludePaidAdsFromFinance || paidAdsOptedOut
        ? nonPaidSpend
        : totalSpend;

    const funnelGapAmount = Math.max(0, impliedPaidSpend - paidBucket);
    const hasFunnelGap = !paidAdsOptedOut && funnelGapAmount > 40;

    // Inbound vs Outbound Founder Hours (fixes the 107.8h/wk visitor bug)
    const weeklyFounderHours = isOutboundMotion
      ? Math.round(
          (((organicTouches * Math.max(1, Number(minsPerOutboundTouch) || 5)) /
            60) /
            4.33) *
            10
        ) / 10
      : Math.max(1, Number(inboundWeeklyContentHours) || 5);

    const cashCac = Math.round(totalSpend / target);
    const cpl = Math.round(totalSpend / Math.max(1, reqLeads));
    const mult =
      ltvModel === 'SINGLE_ONE_TIME_PURCHASE'
        ? 1
        : Math.max(1, Number(retentionMonths) || 1);
    const ltv = Math.round(upstream.pocketProfitPerCustomer * mult);
    const ltvToCac = cashCac > 0 ? (ltv / cashCac).toFixed(1) : '∞';
    const paybackMonths =
      cashCac > 0
        ? (cashCac / Math.max(1, upstream.pocketProfitPerCustomer)).toFixed(1)
        : '0.0';
    const firstOrderNet = upstream.pocketProfitPerCustomer - cashCac;

    // CRO +1.5% lift savings
    const improvedTouches = Math.ceil(reqLeads / ((visConv + 1.5) / 100));
    const improvedPaidTouches = Math.ceil(
      improvedTouches * (effectivePaidShare / 100)
    );
    const croMonthlySavings = Math.max(
      0,
      Math.round((paidTouches - improvedPaidTouches) * Math.max(0, Number(cpc) || 0))
    );

    const isUnderwater =
      (ltvModel === 'SINGLE_ONE_TIME_PURCHASE' && firstOrderNet < 0) ||
      (ltvModel !== 'SINGLE_ONE_TIME_PURCHASE' &&
        cashCac > 0 &&
        Number(ltvToCac) < 1.5);

    // Y1 -> Y2 -> Y3 scaled monthly marketing spend for Module J
    const y2ScaleRatio = Math.max(1, upstream.y2Scale / Math.max(1, upstream.y1Breakeven));
    const y3ScaleRatio = Math.max(1, upstream.y3Scale / Math.max(1, upstream.y1Breakeven));
    const monthlySpendY1 = financeSyncedSpend;
    const monthlySpendY2 = Math.round(
      nonPaidSpend * 1.15 +
        (excludePaidAdsFromFinance || paidAdsOptedOut
          ? 0
          : paidBucket * Math.min(2.5, y2ScaleRatio * 0.85))
    );
    const monthlySpendY3 = Math.round(
      nonPaidSpend * 1.35 +
        (excludePaidAdsFromFinance || paidAdsOptedOut
          ? 0
          : paidBucket * Math.min(4.2, y3ScaleRatio * 0.75))
    );

    return {
      target,
      namedLeads,
      warmCredit,
      netCold,
      reqLeads,
      reqTouches,
      effectivePaidShare,
      paidTouches,
      organicTouches,
      impliedPaidSpend,
      effectiveItems,
      paidBucket,
      exportBucket,
      toolsBucket,
      contentOtherBucket,
      totalSpend,
      grantEligibleSpend,
      nonPaidSpend,
      financeSyncedSpend,
      funnelGapAmount,
      hasFunnelGap,
      weeklyFounderHours,
      cashCac,
      cpl,
      ltv,
      ltvToCac,
      paybackMonths,
      firstOrderNet,
      croMonthlySavings,
      isUnderwater,
      monthlySpendY1,
      monthlySpendY2,
      monthlySpendY3,
    };
  }, [
    targetMonthlyCustomers,
    pipeline,
    deductWarmLeads,
    leadToCustomerPct,
    visitorToLeadPct,
    paidAdsOptedOut,
    paidTrafficSharePct,
    cpc,
    budgetItems,
    autoSyncPaidAdBudget,
    syncToFinance,
    excludePaidAdsFromFinance,
    isOutboundMotion,
    minsPerOutboundTouch,
    inboundWeeklyContentHours,
    ltvModel,
    retentionMonths,
    upstream,
  ]);

  /* ---------------------------------------------------------
     PERSISTENCE HELPERS (CLOUD SQL + LOCAL PLAN STATE)
     --------------------------------------------------------- */
  const buildStep1Payload = (): BrandPositioningStep1Data => ({
    elevatorHook140: elevatorHook140.trim(),
    positioningFormula: {
      targetCustomer: formulaTarget.trim(),
      customerProblem: formulaProblem.trim(),
      solutionCategory: formulaCategory.trim(),
      primaryBenefit: formulaBenefit.trim(),
      competitiveWedge: formulaWedge.trim(),
    },
    toneOfVoice,
    otherToneOfVoiceText: toneOfVoice === 'OTHER' ? otherToneText : undefined,
    toneOfVoiceBoundary: { weAre, weAreNever },
    corePillars: pillars,
  });

  const buildStep2Payload = (): Modern4PsStep2Data => ({
    productP1: {
      packagingType,
      otherPackagingTypeText:
        packagingType === 'OTHER' ? otherPackagingText : undefined,
      coreDeliverableSummary: formulaBenefit,
      perceivedValueDriver: pillars[0] || '',
    },
    priceP2: {
      pricingStance,
      otherPricingStanceText:
        pricingStance === 'OTHER' ? otherPricingText : undefined,
      headlinePricePoint,
      priceJustification,
      paymentTermsOrFrictionReducer: frictionFix,
    },
    placeP3: {
      primaryChannel: selectedChannels[0] || 'DIRECT_WEB_SELF_SERVE',
      otherPrimaryChannelText: selectedChannels.includes('OTHER')
        ? otherChannelText
        : undefined,
      secondaryChannels: selectedChannels.slice(1),
      customerJourneyFrictionPoint: frictionPoint,
      frictionMitigationPlan: frictionFix,
    },
    promotionP4: {
      primaryAcquisitionEngine: primaryEngine,
      otherAcquisitionEngineText:
        primaryEngine === 'OTHER' ? otherEngineText : undefined,
      beachheadChannelTactics: campaignHook,
      primarySocialHub,
      contentOrCampaignHook: campaignHook,
      exportShareY1Percent: exportShareY1,
      exportShareY3Percent: exportShareY3,
      exportTrustPlan,
    },
    digitalPresenceChecklist: checklist,
  });

  const buildProofPreviewText = () => {
    if (proofMode === 'RETAIL_STOCKIST') {
      return `Stockist Trial Intent — ${plan.title} × ${loiTargetCompany || '[Stockist / Store Name]'}\n\nTo: ${loiTargetContact || '[Buyer Name]'}\nThis note confirms interest in a ${loiWeeks}-week shelf trial of ${plan.title} (${loiPrice}).\nSuccess criteria: ${loiSuccessKpi}.`;
    }
    if (proofMode === 'B2C_WAITLIST') {
      return `Consumer Demand & Waitlist Proof — ${plan.title}\n\nValidated waitlist signups (from Surveys): ${upstream.waitlistCount} leads · 1-on-1 interviews: ${upstream.interviewCount}\nFounding offer: ${pilotStructure} (${loiPrice}).\nSuccess criteria: ${loiSuccessKpi}.`;
    }
    return `Non-Binding Letter of Intent — ${plan.title} × ${loiTargetCompany || '[Organisation Name]'}\n\nTo: ${loiTargetContact || '[Contact Name]'}\nThis Letter of Intent confirms mutual interest in a ${loiWeeks}-week pilot of ${plan.title} at ${loiPrice}.\nSuccess criteria: ${loiSuccessKpi}.\n\nNon-binding expression of commercial intent.`;
  };

  const buildStep3Payload = (): First10PlaybookStep3Data => ({
    acquisitionArchetype,
    otherAcquisitionArchetypeText:
      acquisitionArchetype === 'OTHER' ? otherArchetypeText : undefined,
    pilotOffer: {
      pilotStructure,
      quidProQuoFounderAsk: quidProQuo,
      riskReversal,
    },
    targetPipeline: pipeline,
    outreachScripts: scripts,
    followUpCadence: cadence,
    objectionBusters: {
      objection1Title: objections[0]?.title,
      vendorRisk: objections[0]?.rebuttal || '',
      objection2Title: objections[1]?.title,
      statusQuoInertia: objections[1]?.rebuttal || '',
      objection3Title: objections[2]?.title,
      featureGap: objections[2]?.rebuttal || '',
    },
    letterOfIntent: {
      targetCompanyName: loiTargetCompany,
      targetContactName: loiTargetContact,
      pilotDurationWeeks: loiWeeks,
      pilotPricePoint: loiPrice,
      primarySuccessKpi: loiSuccessKpi,
      generatedLoiMarkdown: buildProofPreviewText(),
      proofMode,
      proofStatus,
    },
  });

  const buildStep4Payload = (): MarketingBudgetStep4Data => ({
    goalPreset,
    otherGoalPresetText: goalPreset === 'OTHER' ? otherGoalText : undefined,
    targetMonthlyNewCustomers: targetMonthlyCustomers,
    deductWarmPipelineLeads: deductWarmLeads,
    leadToCustomerConversionPercent: leadToCustomerPct,
    visitorToLeadConversionPercent: visitorToLeadPct,
    paidTrafficSharePercent: paidAdsOptedOut ? 0 : paidTrafficSharePct,
    estimatedCostPerClickOrTouch: cpc,
    founderHourlyShadowRate: 0,
    minutesPerOrganicOutreachOrPiece: minsPerOutboundTouch,
    ltvPurchaseModel: ltvModel,
    otherLtvPurchaseModelText: ltvModel === 'OTHER' ? otherLtvText : undefined,
    averageCustomerRetentionMonths: retentionMonths,
    budgetLineItems: metrics.effectiveItems,
    totalPlannedMonthlyMarketingSpend: metrics.totalSpend,
    calculatedCashCac: metrics.cashCac,
    calculatedFullyLoadedCac: metrics.cashCac,
    calculatedLtv: metrics.ltv,
    calculatedLtvToCacRatio:
      metrics.ltvToCac === '∞' ? 99 : Number(metrics.ltvToCac),
    calculatedPaybackMonths: Number(metrics.paybackMonths) || 0,
    weeklyFounderMarketingHours: metrics.weeklyFounderHours,
    paidAdsViabilityDecision: (paidAdsOptedOut
      ? 'OPTED_OUT_UNPROFITABLE'
      : 'ACTIVE') as PaidAdsViabilityDecision,
    excludePaidAdsFromModuleJ: excludePaidAdsFromFinance || paidAdsOptedOut,
    explicitlyUnsyncedFromModuleJ: !syncToFinance,
    syncedToModuleJOverheads: syncToFinance,
    salesCycleLag,
    retentionDriver,
    referralTrigger,
    inboundWeeklyContentHours,
    autoSyncPaidAdBudget,
    monthlyMarketingSpendY1: metrics.monthlySpendY1,
    monthlyMarketingSpendY2: metrics.monthlySpendY2,
    monthlyMarketingSpendY3: metrics.monthlySpendY3,
    cacAndBudgetNarrative: `Target ${metrics.target} customers/mo (${metrics.reqTouches.toLocaleString('en-IE')} touches → ${metrics.reqLeads} leads). Cash CAC ${formatPlanCurrency(metrics.cashCac, currency)} vs LTV ${formatPlanCurrency(metrics.ltv, currency)} (${metrics.ltvToCac}×). Synced to Finance: ${formatPlanCurrency(metrics.financeSyncedSpend, currency)}/mo.`,
  });

  const persistStep = async (idx: number) => {
    if (isVaultReadonly) return;
    setIsSaving(true);
    try {
      if (idx === 0) {
        const p = buildStep1Payload();
        await onSaveStep1Positioning?.(p, 20);
        await saveModuleIStep1PositioningAction({
          planId: plan.id,
          positioning: p,
          completionPercentage: 20,
        });
      } else if (idx === 1) {
        const p = buildStep2Payload();
        await onSaveStep2FourPs?.(p, 40);
        await saveModuleIStep2FourPsAction({
          planId: plan.id,
          fourPs: p,
          completionPercentage: 40,
        });
      } else if (idx === 2) {
        const p = buildStep3Payload();
        await onSaveStep3First10?.(p, 60);
        await saveModuleIStep3First10Action({
          planId: plan.id,
          first10: p,
          completionPercentage: 60,
        });
      } else if (idx === 3) {
        const p = buildStep4Payload();
        await onSaveStep4Budget?.(p, 80);
        await saveModuleIStep4BudgetAction({
          planId: plan.id,
          budget: p,
          completionPercentage: 80,
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Debounced autosave
  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly || stepIndex > 3) return;
    const t = setTimeout(() => {
      void persistStep(stepIndex);
    }, 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    elevatorHook140,
    formulaTarget,
    formulaProblem,
    formulaCategory,
    formulaBenefit,
    formulaWedge,
    toneOfVoice,
    pillars,
    packagingType,
    pricingStance,
    headlinePricePoint,
    selectedChannels,
    primaryEngine,
    exportShareY1,
    exportShareY3,
    checklist,
    acquisitionArchetype,
    pipeline,
    cadence,
    proofMode,
    proofStatus,
    targetMonthlyCustomers,
    leadToCustomerPct,
    visitorToLeadPct,
    paidTrafficSharePct,
    paidAdsOptedOut,
    cpc,
    ltvModel,
    retentionMonths,
    budgetItems,
    syncToFinance,
    excludePaidAdsFromFinance,
  ]);

  /* ---------------------------------------------------------
     INTERACTIVE HELPERS (BENCHMARKS, SURVEYS, AI)
     --------------------------------------------------------- */
  const sanitizeFormulaProblem = (txt: string) =>
    txt
      .trim()
      .replace(/^(who\s+)?(struggle|struggles|struggling)\s+with\s+/i, '')
      .replace(/[.!?]+$/, '')
      .replace(/^[A-Z]/, (ch) => ch.toLowerCase());

  const sanitizeFormulaCategory = (txt: string) =>
    txt
      .trim()
      .replace(/^.*?\bis\s+an?\s+/i, '')
      .replace(/^(a|an)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .toLowerCase();

  const sanitizeFormulaBenefit = (txt: string) =>
    txt
      .trim()
      .replace(/^that\s+/i, '')
      .replace(/[.!?]+$/, '')
      .replace(/^[A-Z]/, (ch) => ch.toLowerCase());

  const handleHarvestSurveys = () => {
    if (isVaultReadonly || upstream.harvestedSurveyLeads.length === 0) return;
    setPipeline((prev) => {
      const existingNames = new Set(
        prev.map((x) => x.companyOrPersona.trim().toLowerCase())
      );
      const fresh = upstream.harvestedSurveyLeads.filter(
        (l) => !existingNames.has(l.companyOrPersona.trim().toLowerCase())
      );
      const cleaned = prev.filter((x) => x.companyOrPersona.trim().length > 0);
      return [...cleaned, ...fresh];
    });
  };

  const applyBenchmark = (
    kind: 'SAAS' | 'ECOM' | 'SERVICE' | 'LOCAL'
  ) => {
    if (isVaultReadonly) return;
    if (kind === 'SAAS') {
      setVisitorToLeadPct(2.5);
      setLeadToCustomerPct(8);
      setCpc(2.8);
      setPaidAdsOptedOut(false);
      setPaidTrafficSharePct(30);
    } else if (kind === 'ECOM') {
      setVisitorToLeadPct(3);
      setLeadToCustomerPct(30);
      setCpc(0.95);
      setPaidAdsOptedOut(false);
      setPaidTrafficSharePct(45);
    } else if (kind === 'SERVICE') {
      setVisitorToLeadPct(10);
      setLeadToCustomerPct(25);
      setCpc(0);
      setPaidAdsOptedOut(true);
      setPaidTrafficSharePct(0);
    } else {
      setVisitorToLeadPct(6);
      setLeadToCustomerPct(35);
      setCpc(0.7);
      setPaidAdsOptedOut(false);
      setPaidTrafficSharePct(25);
    }
  };

  const handleDraftPositioningAi = async () => {
    if (isVaultReadonly) return;
    setIsDraftingPosAi(true);
    try {
      const res = await generateModuleIPositioningAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        oneLinerSummary: plan.oneLinerSummary,
        problemStatement: upstream.coreProblem,
        solutionStatement: upstream.proposedSolution,
        targetCustomer: upstream.targetCustomer,
        beachheadPersona: upstream.targetCustomer,
        competitiveWedge: upstream.competitiveWedge,
      });
      if (res?.allowed) {
        if (res.elevatorHook140) setElevatorHook140(res.elevatorHook140);
        if (res.positioningFormula) {
          setFormulaTarget(
            res.positioningFormula.targetCustomer || formulaTarget
          );
          setFormulaProblem(
            res.positioningFormula.customerProblem || formulaProblem
          );
          setFormulaCategory(
            res.positioningFormula.solutionCategory || formulaCategory
          );
          setFormulaBenefit(
            res.positioningFormula.primaryBenefit || formulaBenefit
          );
          setFormulaWedge(
            res.positioningFormula.competitiveWedge || formulaWedge
          );
        }
        if (res.corePillars?.length === 3) {
          setPillars([
            res.corePillars[0],
            res.corePillars[1],
            res.corePillars[2],
          ]);
        }
      }
    } finally {
      setIsDraftingPosAi(false);
    }
  };

  const handleDraft4PsAi = async () => {
    if (isVaultReadonly) return;
    setIsDrafting4PsAi(true);
    try {
      const res = await generateModuleIFourPsAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        baseCurrency: currency,
        elevatorHook140,
        targetCustomer: formulaTarget,
        competitiveWedge: formulaWedge,
        headlinePricePointInput: headlinePricePoint,
      });
      if (res?.allowed) {
        if (res.priceP2?.priceJustification)
          setPriceJustification(res.priceP2.priceJustification);
        if (res.placeP3?.customerJourneyFrictionPoint)
          setFrictionPoint(res.placeP3.customerJourneyFrictionPoint);
        if (res.placeP3?.frictionMitigationPlan)
          setFrictionFix(res.placeP3.frictionMitigationPlan);
        if (res.promotionP4?.primarySocialHub)
          setPrimarySocialHub(res.promotionP4.primarySocialHub);
        if (res.promotionP4?.contentOrCampaignHook)
          setCampaignHook(res.promotionP4.contentOrCampaignHook);
      }
    } finally {
      setIsDrafting4PsAi(false);
    }
  };

  const handleDraftObjectionsAi = async () => {
    if (isVaultReadonly) return;
    setIsDraftingObjAi(true);
    try {
      const res = await generateModuleIObjectionBustersAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        baseCurrency: currency,
        targetCustomer: formulaTarget,
        elevatorHook140,
        headlinePricePoint,
      });
      if (res?.allowed && res.objectionBusters) {
        setObjections([
          {
            title:
              res.objectionBusters.objection1Title || objections[0].title,
            rebuttal:
              res.objectionBusters.vendorRisk || objections[0].rebuttal,
          },
          {
            title:
              res.objectionBusters.objection2Title || objections[1].title,
            rebuttal:
              res.objectionBusters.statusQuoInertia || objections[1].rebuttal,
          },
          {
            title:
              res.objectionBusters.objection3Title || objections[2].title,
            rebuttal:
              res.objectionBusters.featureGap || objections[2].rebuttal,
          },
        ]);
      }
    } finally {
      setIsDraftingObjAi(false);
    }
  };

  const handleDraftFirst10Ai = async () => {
    if (isVaultReadonly) return;
    setIsDraftingFirst10Ai(true);
    try {
      const res = await generateModuleIFirst10Action({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        baseCurrency: currency,
        elevatorHook140,
        targetCustomer: formulaTarget,
        customerProblem: formulaProblem,
        solutionCategory: formulaCategory,
        primaryBenefit: formulaBenefit,
        competitiveWedge: formulaWedge,
        headlinePricePoint,
        packagingType,
        preferredArchetype: acquisitionArchetype,
      });
      if (res?.allowed) {
        if (res.pilotOffer?.pilotStructure)
          setPilotStructure(res.pilotOffer.pilotStructure);
        if (res.pilotOffer?.quidProQuoFounderAsk)
          setQuidProQuo(res.pilotOffer.quidProQuoFounderAsk);
        if (res.pilotOffer?.riskReversal)
          setRiskReversal(res.pilotOffer.riskReversal);
        if (res.outreachScripts) {
          setScripts((prev) => ({
            advisoryScript:
              res.outreachScripts.advisoryScript || prev.advisoryScript,
            sniperScript: res.outreachScripts.sniperScript || prev.sniperScript,
            foundingCohortScript:
              res.outreachScripts.foundingCohortScript ||
              prev.foundingCohortScript,
          }));
        }
        if (res.followUpCadence) {
          setCadence((prev) => ({
            day1Icebreaker:
              res.followUpCadence.day1Icebreaker || prev.day1Icebreaker,
            day4Bump: res.followUpCadence.day4Bump || prev.day4Bump,
            day8MicroQuestion:
              res.followUpCadence.day8MicroQuestion || prev.day8MicroQuestion,
            day14Breakup: res.followUpCadence.day14Breakup || prev.day14Breakup,
          }));
        }
      }
    } finally {
      setIsDraftingFirst10Ai(false);
    }
  };

  const handleDraftBudgetAi = async () => {
    if (isVaultReadonly) return;
    setIsDraftingBudgetAi(true);
    try {
      const res = await generateModuleIBudgetAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        baseCurrency: currency,
        targetCustomer: formulaTarget,
        customerProblem: formulaProblem,
        primaryBenefit: formulaBenefit,
        primaryAcquisitionEngine: primaryEngine,
        primaryChannel: selectedChannels[0] || 'DIRECT_WEB_SELF_SERVE',
        breakevenCustomersCount: upstream.y1Breakeven,
        targetMonthlyNewCustomers: targetMonthlyCustomers,
        netPricePerCustomer: upstream.blendedNetPrice,
        pocketProfitPerCustomer: upstream.pocketProfitPerCustomer,
        leadToCustomerConversionPercent: leadToCustomerPct,
        visitorToLeadConversionPercent: visitorToLeadPct,
        paidTrafficSharePercent: paidAdsOptedOut ? 0 : paidTrafficSharePct,
        estimatedCostPerClickOrTouch: cpc,
      });
      if (res?.allowed) {
        if (res.budgetLineItems && res.budgetLineItems.length > 0) {
          const normalizedItems = res.budgetLineItems.map((it) =>
            paidAdsOptedOut && it.bucket === 'PAID_MEDIA_ADS'
              ? { ...it, monthlySpend: 0 }
              : it
          );
          setBudgetItems(normalizedItems);
          const paidB = normalizedItems
            .filter((i) => i.bucket === 'PAID_MEDIA_ADS')
            .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);
          const nonPaidB = normalizedItems
            .filter((i) => i.bucket !== 'PAID_MEDIA_ADS')
            .reduce((s, i) => s + Math.max(0, Number(i.monthlySpend) || 0), 0);
          const totalS = paidB + nonPaidB;
          const syncedS = !syncToFinance
            ? 0
            : excludePaidAdsFromFinance || paidAdsOptedOut
              ? nonPaidB
              : totalS;
          const immediateStep4: MarketingBudgetStep4Data = {
            ...buildStep4Payload(),
            budgetLineItems: normalizedItems,
            totalPlannedMonthlyMarketingSpend: totalS,
            monthlyMarketingSpendY1: syncedS,
            monthlyMarketingSpendY2: Math.round(nonPaidB * 1.15 + (excludePaidAdsFromFinance || paidAdsOptedOut ? 0 : paidB * 1.3)),
            monthlyMarketingSpendY3: Math.round(nonPaidB * 1.35 + (excludePaidAdsFromFinance || paidAdsOptedOut ? 0 : paidB * 1.7)),
          };
          await onSaveStep4Budget?.(immediateStep4, 80);
          await saveModuleIStep4BudgetAction({
            planId: plan.id,
            budget: immediateStep4,
            completionPercentage: 80,
          });
        }
      }
    } finally {
      setIsDraftingBudgetAi(false);
    }
  };

  const persistBriefNarrative = async (nextNarrative: string) => {
    if (isVaultReadonly) return;
    const genericBs: BlindSpotItem[] = bsCards.map((c) => ({
      id: c.id,
      category: c.tag,
      title: c.title,
      severity: 'WARNING',
      explanation: c.description,
      suggestedAction: 'Reviewed in Marketing Focus Canvas.',
    }));
    const s5: MarketingExecutiveBriefStep5Data = {
      blindSpots: genericBs,
      marketingReadinessConfidence: (paidAdsOptedOut
        ? 'BOOTSTRAPPED_ZERO_AD_SPEND'
        : 'SCALABLE_HYBRID_FUNNEL') as MarketingReadinessConfidence,
      executiveMarketingSummaryNarrative: nextNarrative,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep5Brief?.(s5, 100);
    await saveModuleIStep5BriefAction({
      planId: plan.id,
      brief: s5,
      completionPercentage: 100,
    });
  };

  const handleSynthesizeBriefAi = async () => {
    if (isVaultReadonly) return;
    setIsDraftingBriefAi(true);
    try {
      const res = await generateModuleIMarketingBriefAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        currencySymbol: currencySym,
        positioningHeadline: elevatorHook140,
        toneOfVoice,
        targetCustomer: formulaTarget,
        primaryChannel: selectedChannels[0] || 'DIRECT_WEB_SELF_SERVE',
        primaryAcquisitionEngine: primaryEngine,
        pipelineProspectsCount: metrics.namedLeads,
        targetMonthlyNewCustomers: metrics.target,
        cashCac: metrics.cashCac,
        ltv: metrics.ltv,
        ltvToCacRatio:
          metrics.ltvToCac === '∞' ? 99 : Number(metrics.ltvToCac),
        paidTrafficSharePercent: metrics.effectivePaidShare,
        paidAdsViabilityDecision: paidAdsOptedOut
          ? 'OPTED_OUT_UNPROFITABLE'
          : 'ACTIVE',
        totalMonthlyMarketingSpend: metrics.totalSpend,
        weeklyFounderHours: metrics.weeklyFounderHours,
        activeLtvModel: ltvModel,
      });
      if (res?.allowed && res.executiveMarketingSummaryNarrative) {
        setExecNarrative(res.executiveMarketingSummaryNarrative);
        await persistBriefNarrative(res.executiveMarketingSummaryNarrative);
      }
    } finally {
      setIsDraftingBriefAi(false);
    }
  };

  /* =========================================================
     STEP 0: BRAND POSITIONING (3 SINGLE QUESTIONS)
     ========================================================= */
  if (stepIndex === 0) {
    const safeQ = Math.min(qIndex, 2);

    const rightPanel = (
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">
              3-second hook
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
              {toneOfVoice === 'OTHER'
                ? otherToneText || 'Custom voice'
                : TONE_LABELS[toneOfVoice]}
            </span>
          </div>
          <p className="mt-3 text-base font-semibold leading-snug text-slate-900">
            “{elevatorHook140 || 'Add your 1-sentence hook…'}”
          </p>
          <div className="mt-4 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-600">
            For <strong className="text-slate-900">{formulaTarget}</strong> who
            struggle with{' '}
            <strong className="text-slate-900">
              {sanitizeFormulaProblem(formulaProblem)}
            </strong>
            , <strong className="text-slate-900">{plan.title}</strong> is a{' '}
            <strong className="text-slate-900">
              {sanitizeFormulaCategory(formulaCategory)}
            </strong>{' '}
            that{' '}
            <strong className="text-slate-900">
              {sanitizeFormulaBenefit(formulaBenefit)}
            </strong>{' '}
            — {formulaWedge}.
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="text-xs font-semibold text-slate-900">
            Your 3 core promises
          </div>
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            {pillars.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-semibold text-emerald-800">
                  {i + 1}
                </span>
                <span>{p || '—'}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="font-semibold text-emerald-800">Always</div>
              <div className="mt-1 text-slate-600">{weAre}</div>
            </div>
            <div>
              <div className="font-semibold text-slate-700">Never</div>
              <div className="mt-1 text-slate-500">{weAreNever}</div>
            </div>
          </div>
        </div>
      </div>
    );

    const leftQ0 = (
      <>
        <FocusHeading
          title="How do you explain your startup in one sentence?"
          subtitle="Start with a 3-second hook, then sharpen your 5-part positioning line."
        />

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>3-second elevator hook</span>
            <span
              className={`num ${
                elevatorHook140.length > 140
                  ? 'text-rose-600'
                  : 'text-slate-400'
              }`}
            >
              {elevatorHook140.length}/140
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={140}
            disabled={isVaultReadonly}
            value={elevatorHook140}
            onChange={(e) => setElevatorHook140(e.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
          />
        </div>

        <div className="mt-5 space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              5-part positioning formula
            </span>
            <SourcePill label="Pre-filled from Idea & Market" />
          </div>
          <div className="grid grid-cols-1 gap-2.5 text-xs">
            <label className="block">
              <span className="text-slate-500">For (target customer)</span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={formulaTarget}
                onChange={(e) => setFormulaTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">
                Who struggle with (core problem)
              </span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={formulaProblem}
                onChange={(e) => setFormulaProblem(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">
                {plan.title} is a (category)
              </span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={formulaCategory}
                onChange={(e) => setFormulaCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">That (primary benefit)</span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={formulaBenefit}
                onChange={(e) => setFormulaBenefit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">
                Unlike alternatives, we (competitive wedge)
              </span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={formulaWedge}
                onChange={(e) => setFormulaWedge(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
          </div>
        </div>

        <FocusHelpChips
          why="If a stranger cannot repeat what you sell after 3 seconds on your homepage, paid ads and cold outreach will burn cash."
          example="For first-time Irish & UK founders who struggle with blank business plan templates, Startup Sidekick is a guided workspace that builds grant-ready plans one question at a time."
          aiLabel="Draft positioning from my plan"
          isAiLoading={isDraftingPosAi}
          onAiAction={handleDraftPositioningAi}
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="[Marketing] Sharpen our 3-second elevator hook and positioning statement."
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ1 = (
      <>
        <FocusHeading
          title="What should your brand sound like?"
          subtitle="Pick one tone so your website, outreach emails, and grant pitch all sound like the same company."
        />

        <FocusCards<BrandToneOfVoice>
          selected={toneOfVoice}
          onSelect={setToneOfVoice}
          otherValue={otherToneText}
          onOtherChange={setOtherToneText}
          otherPlaceholder="Describe your brand voice..."
          disabled={isVaultReadonly}
          options={[
            {
              value: 'AUTHORITATIVE_TRUSTED',
              label: 'Authoritative & trusted',
              subtitle: 'Calm, expert, institutional confidence',
              icon: <Target className="h-5 w-5" />,
            },
            {
              value: 'APPROACHABLE_FRIENDLY',
              label: 'Approachable & friendly',
              subtitle: 'Warm, plain-English, supportive partner',
              icon: <Users className="h-5 w-5" />,
            },
            {
              value: 'PLAYFUL_BOLD',
              label: 'Bold & direct',
              subtitle: 'Punchy, opinionated, cuts through noise',
              icon: <Megaphone className="h-5 w-5" />,
            },
            {
              value: 'TECHNICAL_TRANSPARENT',
              label: 'Technical & transparent',
              subtitle: 'Precise, data-first, zero fluff',
              icon: <SlidersHorizontal className="h-5 w-5" />,
            },
            {
              value: 'PREMIUM_CURATED',
              label: 'Premium & curated',
              subtitle: 'Refined, understated, high-craft',
              icon: <Layers className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other',
              subtitle: 'Custom brand voice',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block rounded-xl border border-line bg-surface/60 p-3.5 text-xs">
            <span className="font-semibold text-emerald-800">
              We always sound…
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={weAre}
              onChange={(e) => setWeAre(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-white px-2.5 py-2 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </label>
          <label className="block rounded-xl border border-line bg-surface/60 p-3.5 text-xs">
            <span className="font-semibold text-slate-700">
              We never sound…
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={weAreNever}
              onChange={(e) => setWeAreNever(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-white px-2.5 py-2 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Clear “we always / we never” boundaries stop your website and emails from sounding like generic AI copy."
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ2 = (
      <>
        <FocusHeading
          title="What are the 3 core promises you stand on?"
          subtitle="These 3 pillars become your homepage bullets, ad headlines, and pitch deck takeaways."
        />

        <div className="mt-7 space-y-3">
          {pillars.map((p, i) => (
            <label
              key={i}
              className="block rounded-2xl border border-line bg-white p-4"
            >
              <div className="text-xs font-medium text-slate-400">
                Promise {i + 1}
              </div>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={p}
                onChange={(e) => {
                  const next: [string, string, string] = [...pillars] as [
                    string,
                    string,
                    string,
                  ];
                  next[i] = e.target.value;
                  setPillars(next);
                }}
                placeholder="Enter a clear, concrete promise..."
                className="mt-1.5 w-full bg-transparent text-base font-medium text-slate-900 outline-none sm:text-sm"
              />
            </label>
          ))}
        </div>

        <FocusHelpChips
          why="Three concrete promises beat ten vague features. Tie each one to a real pain from your Customer Surveys."
          example="SaaS: (1) Finish a usable brief in 15 mins; (2) Built-in Irish & UK grant checks; (3) Live synced Pricing & Cashflow. Physical product: (1) 100% Irish ingredients; (2) Next-day compostable delivery; (3) Full batch traceability."
          disabled={isVaultReadonly}
        />
      </>
    );

    return (
      <FocusSplitLayout
        stepLabel="Positioning"
        questionIndex={safeQ}
        totalQuestions={3}
        canGoBack={safeQ > 0}
        nextLabel={safeQ < 2 ? 'Next' : 'Next: 4Ps & Channels'}
        isSaving={isSaving}
        onBack={() => {
          if (safeQ > 0) setQIndex(safeQ - 1);
        }}
        onNext={async () => {
          if (safeQ < 2) {
            setQIndex(safeQ + 1);
          } else {
            await persistStep(0);
            onStepChange(1);
          }
        }}
        leftContent={safeQ === 0 ? leftQ0 : safeQ === 1 ? leftQ1 : leftQ2}
        rightContent={rightPanel}
        rightTitle="Live brand positioning card"
      />
    );
  }

  /* =========================================================
     STEP 1: 4PS & CHANNELS (4 SINGLE QUESTIONS)
     ========================================================= */
  if (stepIndex === 1) {
    const safeQ = Math.min(qIndex, 3);
    const doneBasics = Object.values(checklist).filter(Boolean).length;

    const rightPanel = (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-[11px] font-medium text-slate-400">
              1 · Product
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {packagingType === 'OTHER'
                ? otherPackagingText || 'Custom'
                : PACKAGING_LABELS[packagingType]}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-[11px] font-medium text-slate-400">
              2 · Price
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {headlinePricePoint}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-[11px] font-medium text-slate-400">
              3 · Place ({selectedChannels.length})
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {selectedChannels
                .map((ch) =>
                  ch === 'OTHER'
                    ? otherChannelText || 'Custom'
                    : CHANNEL_LABELS[ch]
                )
                .join(' · ')}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-[11px] font-medium text-slate-400">
              4 · Promotion
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {primaryEngine === 'OTHER'
                ? otherEngineText || 'Custom'
                : ENGINE_LABELS[primaryEngine]}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">
              Export / Non-Displacement Split
            </span>
            <span className="num font-semibold text-emerald-800">
              Y1 {exportShareY1}% → Y3 {exportShareY3}% export
            </span>
          </div>
          <p className="mt-2 leading-relaxed text-slate-600">
            {exportTrustPlan}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">
              Launch basics ready
            </span>
            <span className="num font-semibold text-emerald-800">
              {doneBasics} / 4
            </span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-emerald-700 transition-all"
              style={{ width: `${doneBasics * 25}%` }}
            />
          </div>
          <div className="mt-2 text-slate-500">
            Friction fix:{' '}
            <strong className="text-slate-800">{frictionFix}</strong>
          </div>
        </div>
      </div>
    );

    const leftQ0 = (
      <>
        <FocusHeading
          title="How is your offer packaged and priced?"
          subtitle="Pre-filled from Product & Pricing so your marketing message matches your real numbers."
        />

        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Product format
            </span>
            <SourcePill label="From Product" />
          </div>
          <FocusPills<ProductPackagingType>
            selected={packagingType}
            onSelect={setPackagingType}
            otherValue={otherPackagingText}
            onOtherChange={setOtherPackagingText}
            disabled={isVaultReadonly}
            options={[
              { value: 'DIGITAL_SAAS_CLOUD', label: 'Software / web app' },
              { value: 'PHYSICAL_D2C_PRODUCT', label: 'Physical product' },
              { value: 'HIGH_TOUCH_SERVICE', label: 'Done-for-you service' },
              {
                value: 'MARKETPLACE_PLATFORM',
                label: 'Marketplace / platform',
              },
              {
                value: 'HYBRID_HARDWARE_SOFTWARE',
                label: 'Hardware + software',
              },
              { value: 'OTHER', label: 'Other' },
            ]}
          />
        </div>

        <div className="mt-6">
          <div className="text-xs font-semibold text-slate-700">
            Pricing stance
          </div>
          <FocusPills<PricingStanceType>
            selected={pricingStance}
            onSelect={setPricingStance}
            otherValue={otherPricingText}
            onOtherChange={setOtherPricingText}
            disabled={isVaultReadonly}
            options={[
              { value: 'VALUE_BASED_PREMIUM', label: 'Value-based premium' },
              {
                value: 'TIERED_FLAT_SUBSCRIPTION',
                label: 'Tiered pass / subscription',
              },
              { value: 'USAGE_BASED_METERED', label: 'Pay-as-you-go' },
              { value: 'FREEMIUM_EXPAND', label: 'Free hook → paid' },
              { value: 'COMPETITIVE_PARITY', label: 'Match market average' },
              { value: 'PENETRATION_LOSS_LEADER', label: 'Low intro price' },
              { value: 'OTHER', label: 'Other' },
            ]}
          />
        </div>

        <div className="mt-6 space-y-3">
          <label className="block text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600">Headline price</span>
              <SourcePill label="From Pricing" />
            </div>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={headlinePricePoint}
              onChange={(e) => setHeadlinePricePoint(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-600">
              Why is it worth that price?
            </span>
            <textarea
              rows={2}
              disabled={isVaultReadonly}
              value={priceJustification}
              onChange={(e) => setPriceJustification(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Your price and product packaging must tell the exact same story — premium pricing paired with a vague offer stalls conversion."
          aiLabel="Calibrate 4Ps from my plan"
          isAiLoading={isDrafting4PsAi}
          onAiAction={handleDraft4PsAi}
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ1 = (
      <>
        <FocusHeading
          title="Where do customers actually buy from you?"
          subtitle="Select all channels that apply (multi-select), then name the #1 buying hesitation and how you remove it."
        />

        <div className="mt-5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700">
            Active sales channels (multi-select)
          </span>
          <SourcePill label="Pre-selected from Product & Pricing" />
        </div>

        <FocusCards<PrimaryDistributionChannel>
          multi
          selected={selectedChannels}
          onSelect={(next: PrimaryDistributionChannel[]) => {
            if (next.length > 0) setSelectedChannels(next);
          }}
          otherValue={otherChannelText}
          onOtherChange={setOtherChannelText}
          otherPlaceholder="Describe your other sales channel..."
          disabled={isVaultReadonly}
          options={(() => {
            const bm = getBusinessModelProfile(
              plan.industryCategory,
              plan.moduleDData?.productVehicle?.formFactor
            );
            return [
              {
                value: 'DIRECT_WEB_SELF_SERVE' as const,
                label: 'Direct website',
                subtitle: bm.isPhysical
                  ? 'Customers buy directly from your online shop'
                  : 'Customers sign up or buy online',
                icon: <Globe className="h-5 w-5" />,
              },
              {
                value: 'OUTBOUND_DIRECT_SALES' as const,
                label: bm.isPhysical ? 'Direct trade & wholesale' : 'Direct B2B sales',
                subtitle: bm.isPhysical
                  ? 'Pitch shops, cafés, or corporate gift buyers directly'
                  : 'Founders pitch & invoice directly',
                icon: <Users className="h-5 w-5" />,
              },
              {
                value: 'MARKETPLACE_APPSTORE' as const,
                label: bm.marketplaceChannelLabel,
                subtitle: bm.isPhysical
                  ? 'Etsy, Amazon, Notonthehighstreet, or craft directories'
                  : 'Amazon, Shopify, Apple, AppSumo',
                icon: <Store className="h-5 w-5" />,
              },
              {
                value: 'PARTNER_RESELLER_NETWORK' as const,
                label: bm.isPhysical ? 'Stockists & retail partners' : 'Partners & cohorts',
                subtitle: bm.isPhysical
                  ? 'Independent shops, boutiques, or local stockists'
                  : 'Accelerators, LEOs, or resellers',
                icon: <Layers className="h-5 w-5" />,
              },
              {
                value: 'EVENTS_RETAIL_COMMUNITY' as const,
                label: bm.isPhysical
                  ? 'Markets, pop-ups & local events'
                  : 'Events, retail & pop-ups',
                subtitle: bm.isPhysical
                  ? 'Weekend craft markets, trade fairs, or pop-up stalls'
                  : 'In-person workshops or stores',
                icon: <Megaphone className="h-5 w-5" />,
              },
              {
                value: 'OTHER' as const,
                label: 'Other',
                subtitle: 'Custom distribution channel',
                icon: <MoreHorizontal className="h-5 w-5" />,
              },
            ];
          })()}
        />

        <div className="mt-6 space-y-3">
          <label className="block text-xs">
            <span className="font-medium text-slate-600">
              Biggest buying hesitation
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={frictionPoint}
              onChange={(e) => setFrictionPoint(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-600">
              How you remove that friction
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={frictionFix}
              onChange={(e) => setFrictionFix(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Start with 1–2 primary sales channels so a small team doesn't spread too thin."
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ2 = (
      <>
        <FocusHeading
          title="What is your main way of getting discovered — locally and internationally?"
          subtitle="Pick one primary discovery engine first, and show how you grow beyond your domestic market."
        />

        <FocusCards<PrimaryAcquisitionEngine>
          selected={primaryEngine}
          onSelect={setPrimaryEngine}
          otherValue={otherEngineText}
          onOtherChange={setOtherEngineText}
          otherPlaceholder="Describe your acquisition channel..."
          disabled={isVaultReadonly}
          options={[
            {
              value: 'FOUNDER_LED_ORGANIC',
              label: 'Founder-led content & network',
              subtitle: 'LinkedIn, posts, warm intros',
              icon: <Users className="h-5 w-5" />,
            },
            {
              value: 'OUTBOUND_ACCOUNT_BASED',
              label: 'Targeted outbound',
              subtitle: 'Direct email / LinkedIn to ideal buyers',
              icon: <Target className="h-5 w-5" />,
            },
            {
              value: 'SEARCH_INTENT_SEO',
              label: 'Google search & SEO',
              subtitle: 'Guides & pages people search for',
              icon: <Globe className="h-5 w-5" />,
            },
            {
              value: 'COMMUNITY_PARTNERSHIP',
              label: 'Communities & partners',
              subtitle: 'LEOs, cohorts, newsletters, affiliates',
              icon: <Layers className="h-5 w-5" />,
            },
            {
              value: 'PAID_PERFORMANCE_ADS',
              label: 'Paid ads',
              subtitle: 'Google, Meta, or LinkedIn ads',
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other',
              subtitle: 'Custom acquisition channel',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        <div className="mt-6 space-y-3">
          <label className="block text-xs">
            <span className="font-medium text-slate-600">
              Primary social or community hub
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={primarySocialHub}
              onChange={(e) => setPrimarySocialHub(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-600">
              Lead magnet or first campaign hook
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={campaignHook}
              onChange={(e) => setCampaignHook(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
        </div>

        {/* Export vs Domestic Split (Critical for IE LEO / EI Non-Displacement) */}
        <div className="mt-6 rounded-2xl border border-line bg-surface/60 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-800">
              International / Export customer share (Non-Displacement)
            </span>
            <SourcePill label={`HQ: ${countryPack.countryName}`} tone="slate" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-slate-500">Year 1 export share (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                disabled={isVaultReadonly}
                value={exportShareY1}
                onChange={(e) =>
                  setExportShareY1(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="num mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-semibold text-slate-900 outline-none sm:text-xs"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">Year 3 export share (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                disabled={isVaultReadonly}
                value={exportShareY3}
                onChange={(e) =>
                  setExportShareY3(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="num mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-semibold text-slate-900 outline-none sm:text-xs"
              />
            </label>
          </div>
          <label className="mt-3 block">
            <span className="text-slate-500">
              How will international customers find &amp; trust you without a
              local office?
            </span>
            <textarea
              rows={2}
              disabled={isVaultReadonly}
              value={exportTrustPlan}
              onChange={(e) => setExportTrustPlan(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Irish LEO & Enterprise Ireland assessors check that you are not just displacing another local shop — showing an export route-to-market strengthens grant approval."
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ3 = (
      <>
        <FocusHeading
          title="Which launch basics are already live?"
          subtitle="Tick what you already have in place — anything unchecked becomes an action item in your brief."
        />

        <div className="mt-7 divide-y divide-line rounded-2xl border border-line bg-white">
          {(
            [
              [
                'hasLandingPage',
                'Landing page is live',
                'Clear headline, offer & call-to-action',
              ],
              [
                'hasDomainEmail',
                'Official @company email',
                'Avoids spam folders & looks credible to grant panels',
              ],
              [
                'hasAnalyticsTracking',
                'Website analytics installed',
                'Tracks visitors, signups & conversion rate',
              ],
              [
                'hasSocialProofOrWaitlist',
                'Waitlist or early social proof',
                'Survey quotes, testimonials, or signup counter',
              ],
            ] as const
          ).map(([k, l, sub]) => {
            const on = checklist[k];
            return (
              <button
                key={k}
                type="button"
                disabled={isVaultReadonly}
                onClick={() =>
                  setChecklist((prev) => ({ ...prev, [k]: !prev[k] }))
                }
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-surface"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {l}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                    on
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-line bg-surface text-slate-500'
                  }`}
                >
                  {on ? '✓ Ready' : 'To do'}
                </span>
              </button>
            );
          })}
        </div>

        <FocusHelpChips
          why="Grant assessors routinely click your website link and check whether you email from a real domain before approving applications."
          disabled={isVaultReadonly}
        />
      </>
    );

    return (
      <FocusSplitLayout
        stepLabel="4Ps & Channels"
        questionIndex={safeQ}
        totalQuestions={4}
        canGoBack={true}
        nextLabel={safeQ < 3 ? 'Next' : 'Next: First 10'}
        isSaving={isSaving}
        onBack={() => {
          if (safeQ > 0) setQIndex(safeQ - 1);
          else onStepChange(0);
        }}
        onNext={async () => {
          if (safeQ < 3) {
            setQIndex(safeQ + 1);
          } else {
            await persistStep(1);
            onStepChange(2);
          }
        }}
        leftContent={
          safeQ === 0
            ? leftQ0
            : safeQ === 1
              ? leftQ1
              : safeQ === 2
                ? leftQ2
                : leftQ3
        }
        rightContent={rightPanel}
        rightTitle="Live 4Ps strategy matrix"
      />
    );
  }

  /* =========================================================
     STEP 2: FIRST 10 CUSTOMERS PLAYBOOK (4 SINGLE QUESTIONS)
     ========================================================= */
  if (stepIndex === 2) {
    const safeQ = Math.min(qIndex, 3);
    const namedCount = pipeline.filter((p) =>
      p.companyOrPersona.trim()
    ).length;
    const committedCount = pipeline.filter(
      (p) => p.status === 'PILOT_AGREED' || p.status === 'CONVERTED_PAID'
    ).length;

    const rightPanel =
      safeQ === 3 ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-6 text-xs leading-relaxed text-slate-700">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {proofMode === 'RETAIL_STOCKIST'
                    ? 'Retail Stockist Trial Letter'
                    : proofMode === 'B2C_WAITLIST'
                      ? 'B2C Waitlist & Pre-Order Proof'
                      : 'Non-Binding Letter of Intent'}
                </div>
                <div className="mt-1 text-base font-semibold text-slate-900">
                  {plan.title}
                  {proofMode !== 'B2C_WAITLIST' && loiTargetCompany
                    ? ` × ${loiTargetCompany}`
                    : ''}
                </div>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  proofStatus === 'SIGNED'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : proofStatus === 'SENT'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-line bg-surface text-slate-600'
                }`}
              >
                {proofStatus === 'SIGNED'
                  ? '✓ Signed'
                  : proofStatus === 'SENT'
                    ? 'Out for signature'
                    : 'Draft'}
              </span>
            </div>
            <pre className="mt-4 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
              {buildProofPreviewText()}
            </pre>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(buildProofPreviewText());
                  setCopiedLoiToast(true);
                  setTimeout(() => setCopiedLoiToast(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedLoiToast ? 'Copied!' : 'Copy proof document'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const win = window.open('', '_blank', 'width=760,height=900');
                  if (!win) return;
                  const safeTitle = (plan.title || 'Startup Plan')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                  const safeText = buildProofPreviewText()
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                  win.document.write(
                    `<!doctype html><html><head><title>${safeTitle} — Commercial Proof</title><style>body{font-family:Inter,system-ui,sans-serif;max-width:640px;margin:48px auto;line-height:1.6;color:#0f172a;padding:0 24px;}pre{white-space:pre-wrap;font-family:inherit;font-size:14px;}</style></head><body><pre>${safeText}</pre></body></html>`
                  );
                  win.document.close();
                  win.focus();
                  win.print();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">
                  Named leads toward First 10
                </div>
                <div className="num mt-1 text-3xl font-semibold text-slate-900">
                  {namedCount}{' '}
                  <span className="text-base font-normal text-slate-400">
                    / 10
                  </span>
                </div>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                {committedCount} committed
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-emerald-700 transition-all"
                style={{ width: `${Math.min(100, namedCount * 10)}%` }}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-line bg-white p-5 text-xs">
            <div className="font-semibold text-slate-900">
              Pilot offer summary
            </div>
            <div className="text-slate-600">
              <strong className="text-slate-800">Offer:</strong>{' '}
              {pilotStructure}
            </div>
            <div className="text-slate-600">
              <strong className="text-slate-800">Ask:</strong> {quidProQuo}
            </div>
            <div className="text-emerald-800">
              <strong>Guarantee:</strong> {riskReversal}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5 text-xs">
            <div className="font-semibold text-slate-900">
              4-touch follow-up rhythm (editable)
            </div>
            <div className="mt-2.5 space-y-2 text-slate-600">
              {(
                [
                  ['day1Icebreaker', 'Day 1'],
                  ['day4Bump', 'Day 4'],
                  ['day8MicroQuestion', 'Day 8'],
                  ['day14Breakup', 'Day 14'],
                ] as const
              ).map(([k, lbl]) => (
                <label key={k} className="block">
                  <span className="font-semibold text-slate-800">{lbl}:</span>
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={cadence[k]}
                    onChange={(e) =>
                      setCadence((prev) => ({ ...prev, [k]: e.target.value }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-transparent bg-surface/60 px-2.5 py-1.5 text-base text-slate-700 outline-none focus:border-emerald-700 focus:bg-white sm:text-xs"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      );

    const leftQ0 = (
      <>
        <FocusHeading
          title="How will you win your first 10 paying customers?"
          subtitle="Your first 10 customers almost never come from ads — pick your direct launch play and pilot offer."
        />

        <FocusCards<First10AcquisitionArchetype>
          selected={acquisitionArchetype}
          onSelect={setAcquisitionArchetype}
          otherValue={otherArchetypeText}
          onOtherChange={setOtherArchetypeText}
          otherPlaceholder="Describe your first-10 launch play..."
          disabled={isVaultReadonly}
          options={(() => {
            const bm = getBusinessModelProfile(
              plan.industryCategory,
              plan.moduleDData?.productVehicle?.formFactor
            );
            return [
              {
                value: 'WARM_NETWORK_ROLODEX' as const,
                label: 'Warm network',
                subtitle: 'Friends, local contacts & word-of-mouth referrals',
                icon: <Users className="h-5 w-5" />,
              },
              {
                value: 'ACCOUNT_BASED_SNIPER' as const,
                label: bm.isPhysical
                  ? 'Local stockists & gift buyers'
                  : 'Targeted outbound',
                subtitle: bm.isPhysical
                  ? 'Hand-picked local shops, cafés, or corporate buyers'
                  : 'Hand-picked ideal buyers with a clear trigger',
                icon: <Target className="h-5 w-5" />,
              },
              {
                value: 'COMMUNITY_ADVISORY_COUNCIL' as const,
                label: bm.isPhysical ? 'Early tester group' : 'Advisory council',
                subtitle: bm.isPhysical
                  ? 'Invite 10 ideal buyers to test samples & give reviews'
                  : 'Invite 10 experts to co-design, then convert',
                icon: <Layers className="h-5 w-5" />,
              },
              {
                value: 'MANUAL_CONCIERGE_PILOT' as const,
                label: bm.isPhysical
                  ? 'Markets & direct hand-delivery'
                  : 'Hands-on concierge',
                subtitle: bm.isPhysical
                  ? 'Sell your first 10 face-to-face to hear real feedback'
                  : 'Deliver the first 10 manually to prove value',
                icon: <SlidersHorizontal className="h-5 w-5" />,
              },
              {
                value: 'EXCLUSIVE_FOUNDING_COHORT' as const,
                label: bm.isPhysical ? 'First numbered batch' : 'Founding cohort',
                subtitle: bm.isPhysical
                  ? 'Limited first batch of 10–20 pieces for early supporters'
                  : 'Limited 10-seat early-bird offer',
                icon: <Megaphone className="h-5 w-5" />,
              },
              {
                value: 'OTHER' as const,
                label: 'Other',
                subtitle: 'Custom first-10 playbook',
                icon: <MoreHorizontal className="h-5 w-5" />,
              },
            ];
          })()}
        />

        <div className="mt-6 space-y-3 rounded-2xl border border-line bg-surface/60 p-4 text-xs">
          <div className="font-semibold text-slate-800">
            Your Founding / Pilot Offer
          </div>
          <label className="block">
            <span className="text-slate-500">What they get</span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={pilotStructure}
              onChange={(e) => setPilotStructure(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
          <label className="block">
            <span className="text-slate-500">
              What you ask in return (quid pro quo)
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={quidProQuo}
              onChange={(e) => setQuidProQuo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
          <label className="block">
            <span className="text-slate-500">Risk reversal (guarantee)</span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={riskReversal}
              onChange={(e) => setRiskReversal(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Your first 10 customers validate willingness to pay and give you testimonials before you spend money on ads."
          aiLabel="Draft First 10 playbook & scripts with AI"
          isAiLoading={isDraftingFirst10Ai}
          onAiAction={handleDraftFirst10Ai}
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ1 = (
      <>
        <FocusHeading
          title="Who are your first target leads?"
          subtitle="Pull warm waitlist & interview leads straight from Surveys, or add named prospects below."
        />

        {upstream.harvestedSurveyLeads.length > 0 ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
            <div>
              <strong>From Surveys (Module C):</strong>{' '}
              {upstream.harvestedSurveyLeads.length} warm waitlist &amp;
              high-intent interview lead(s) ready.
            </div>
            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={handleHarvestSurveys}
                className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
              >
                + Pull {upstream.harvestedSurveyLeads.length} leads from Surveys
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
          {pipeline.map((p, i) => (
            <div key={p.id} className="p-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={p.companyOrPersona}
                  placeholder="Name or company (e.g. Sarah Kelly · Kerry Craft)"
                  onChange={(e) =>
                    setPipeline((prev) =>
                      prev.map((row, j) =>
                        j === i
                          ? { ...row, companyOrPersona: e.target.value }
                          : row
                      )
                    )
                  }
                  className="min-w-[160px] flex-1 bg-transparent text-base font-semibold text-slate-900 outline-none sm:text-sm"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    disabled={isVaultReadonly}
                    value={p.status}
                    onChange={(e) =>
                      setPipeline((prev) =>
                        prev.map((row, j) =>
                          j === i
                            ? {
                                ...row,
                                status: e.target.value as PipelineProspectStatus,
                              }
                            : row
                        )
                      )
                    }
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-base text-slate-700 sm:text-xs"
                  >
                    <option value="TO_CONTACT">To contact</option>
                    <option value="CONTACTED">Contacted</option>
                    <option value="MEETING_SET">Meeting set</option>
                    <option value="PILOT_AGREED">Pilot agreed</option>
                    <option value="CONVERTED_PAID">Paid customer</option>
                  </select>
                  {!isVaultReadonly ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPipeline((prev) => prev.filter((_, j) => j !== i))
                      }
                      className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={p.triggerEventOrAngle}
                  placeholder="Why now / outreach angle..."
                  onChange={(e) =>
                    setPipeline((prev) =>
                      prev.map((row, j) =>
                        j === i
                          ? { ...row, triggerEventOrAngle: e.target.value }
                          : row
                      )
                    )
                  }
                  className="min-w-[180px] flex-1 bg-transparent text-base text-slate-600 outline-none sm:text-xs"
                />
                {p.source !== 'MANUAL' ? (
                  <SourcePill label="From Surveys" />
                ) : null}
              </div>
            </div>
          ))}
        </div>

        {!isVaultReadonly ? (
          <button
            type="button"
            onClick={() =>
              setPipeline((prev) => [
                ...prev,
                {
                  id: `lead-${Date.now().toString(36)}`,
                  companyOrPersona: '',
                  decisionMakerTitle: 'Founder / Buyer',
                  triggerEventOrAngle: '',
                  status: 'TO_CONTACT',
                  source: 'MANUAL',
                },
              ])
            }
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            Add target lead
          </button>
        ) : null}
      </>
    );

    const leftQ2 = (
      <>
        <FocusHeading
          title="What will you say — and how will you answer pushback?"
          subtitle="Keep one short outreach message ready and prepare plain-English replies for the top 3 objections."
        />

        <div className="mt-6 rounded-2xl border border-line bg-white p-4">
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs">
            {(
              [
                ['ADVISORY', 'Advisory ask'],
                ['SNIPER', 'Direct message'],
                ['COHORT', 'Founding cohort'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setActiveScriptTab(k)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  activeScriptTab === k
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <textarea
            rows={4}
            disabled={isVaultReadonly}
            value={
              activeScriptTab === 'ADVISORY'
                ? scripts.advisoryScript
                : activeScriptTab === 'SNIPER'
                  ? scripts.sniperScript
                  : scripts.foundingCohortScript
            }
            onChange={(e) => {
              const v = e.target.value;
              setScripts((prev) => ({
                ...prev,
                ...(activeScriptTab === 'ADVISORY'
                  ? { advisoryScript: v }
                  : activeScriptTab === 'SNIPER'
                    ? { sniperScript: v }
                    : { foundingCohortScript: v }),
              }));
            }}
            className="mt-3 w-full rounded-xl border border-line bg-surface/50 p-3 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
          />
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700">
            Top 3 early customer objections
          </div>
          {objections.map((ob, i) => (
            <div
              key={i}
              className="rounded-xl border border-line bg-white p-3.5 text-xs"
            >
              <input
                type="text"
                disabled={isVaultReadonly}
                value={ob.title}
                onChange={(e) =>
                  setObjections((prev) =>
                    prev.map((row, j) =>
                      j === i ? { ...row, title: e.target.value } : row
                    )
                  )
                }
                className="w-full text-base font-semibold text-slate-900 outline-none sm:text-xs"
              />
              <textarea
                rows={2}
                disabled={isVaultReadonly}
                value={ob.rebuttal}
                onChange={(e) =>
                  setObjections((prev) =>
                    prev.map((row, j) =>
                      j === i ? { ...row, rebuttal: e.target.value } : row
                    )
                  )
                }
                className="mt-1.5 w-full resize-none bg-transparent text-base text-slate-600 outline-none sm:text-xs"
              />
            </div>
          ))}
        </div>

        <FocusHelpChips
          why="Preparing crisp replies to the top 3 doubts stops early sales calls from stalling."
          aiLabel="Tailor objection replies with AI"
          isAiLoading={isDraftingObjAi}
          onAiAction={handleDraftObjectionsAi}
          disabled={isVaultReadonly}
        />
      </>
    );

    const leftQ3 = (
      <>
        <FocusHeading
          title="Capture commercial proof (LOI, Stockist Trial, or Waitlist)"
          subtitle="Pick the proof format that fits your business model — even one signed pilot letter strengthens grant applications."
        />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs">
            {(
              [
                ['B2B_LOI', 'B2B Pilot LOI'],
                ['RETAIL_STOCKIST', 'Retail Stockist Trial'],
                ['B2C_WAITLIST', 'B2C Waitlist Proof'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setProofMode(k)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  proofMode === k
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <select
            disabled={isVaultReadonly}
            value={proofStatus}
            onChange={(e) => setProofStatus(e.target.value as ProofStatusType)}
            className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-slate-700"
          >
            <option value="DRAFT">Status: Draft</option>
            <option value="SENT">Status: Out for signature</option>
            <option value="SIGNED">Status: Signed ✓</option>
          </select>
        </div>

        <div className="mt-5 space-y-3 rounded-2xl border border-line bg-white p-5 text-xs">
          {proofMode !== 'B2C_WAITLIST' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-slate-500">
                  {proofMode === 'RETAIL_STOCKIST'
                    ? 'Target store / stockist'
                    : 'Target organisation'}
                </span>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={loiTargetCompany}
                  onChange={(e) => setLoiTargetCompany(e.target.value)}
                  placeholder="e.g. Galway New Frontiers Cohort"
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>
              <label className="block">
                <span className="text-slate-500">Contact name / role</span>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={loiTargetContact}
                  onChange={(e) => setLoiTargetContact(e.target.value)}
                  placeholder="e.g. Programme Manager"
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-4 py-3 text-emerald-950">
              <span>
                Waitlist signups: <strong>{upstream.waitlistCount}</strong> ·
                1-on-1 interviews: <strong>{upstream.interviewCount}</strong>
              </span>
              <SourcePill label="From Surveys" />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-slate-500">Pilot duration (weeks)</span>
              <input
                type="number"
                min={1}
                disabled={isVaultReadonly}
                value={loiWeeks}
                onChange={(e) => setLoiWeeks(Math.max(1, Number(e.target.value) || 4))}
                className="num mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="text-slate-500">Pilot price / terms</span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={loiPrice}
                onChange={(e) => setLoiPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-slate-500">
              Success metric (what proves the pilot worked)
            </span>
            <textarea
              rows={2}
              disabled={isVaultReadonly}
              value={loiSuccessKpi}
              onChange={(e) => setLoiSuccessKpi(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Letters of Intent and Stockist Trial notes are non-binding, so early partners are willing to sign them — yet grant panels treat them as strong commercial validation."
          disabled={isVaultReadonly}
        />
      </>
    );

    return (
      <FocusSplitLayout
        stepLabel="First 10"
        questionIndex={safeQ}
        totalQuestions={4}
        canGoBack={true}
        nextLabel={safeQ < 3 ? 'Next' : 'Next: Budget & CAC'}
        isSaving={isSaving}
        onBack={() => {
          if (safeQ > 0) setQIndex(safeQ - 1);
          else onStepChange(1);
        }}
        onNext={async () => {
          if (safeQ < 3) {
            setQIndex(safeQ + 1);
          } else {
            await persistStep(2);
            onStepChange(3);
          }
        }}
        leftContent={
          safeQ === 0
            ? leftQ0
            : safeQ === 1
              ? leftQ1
              : safeQ === 2
                ? leftQ2
                : leftQ3
        }
        rightContent={rightPanel}
        rightTitle={
          safeQ === 3
            ? 'Live commercial proof preview'
            : 'First 10 pipeline tracker'
        }
      />
    );
  }

  /* =========================================================
     STEP 3: BUDGET, FUNNEL & CAC (4 SINGLE QUESTIONS)
     ========================================================= */
  if (stepIndex === 3) {
    const safeQ = Math.min(qIndex, 3);
    const enquiriesPerSale = Math.max(
      1,
      Math.round(100 / Math.max(1, leadToCustomerPct))
    );
    const visitorsPerEnquiry = Math.max(
      1,
      Math.round(100 / Math.max(0.5, visitorToLeadPct))
    );
    const clicksPerCustomer = enquiriesPerSale * visitorsPerEnquiry;
    const returnPerEuro =
      metrics.cashCac > 0 ? metrics.ltv / metrics.cashCac : 99;
    const netLeftPerCustomer = metrics.ltv - metrics.cashCac;
    const isHealthyMaths =
      !metrics.hasFunnelGap &&
      !metrics.isUnderwater &&
      (paidAdsOptedOut || returnPerEuro >= 2.5);
    const isTightMaths =
      !isHealthyMaths &&
      !metrics.isUnderwater &&
      (metrics.hasFunnelGap || returnPerEuro >= 1.2);

    const rightPanel = (
      <div className="space-y-4">
        {/* Option 1: Live Visual Step-Down Funnel Machine */}
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">
              Your live monthly funnel
            </span>
            <SourcePill label="Feeds Finance overheads" />
          </div>

          <div className="mt-4 flex flex-col items-center space-y-2">
            {/* Stage 1: Visitors / Prospects */}
            <div className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3.5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10.5px] uppercase tracking-wider text-slate-400">
                    Step 1 ·{' '}
                    {isOutboundMotion
                      ? 'People you reach out to'
                      : 'People who see you'}
                  </div>
                  <div className="num mt-0.5 text-xl font-bold">
                    {metrics.reqTouches.toLocaleString('en-IE')}{' '}
                    {isOutboundMotion ? 'prospects' : 'visitors'} / mo
                  </div>
                </div>
                <div className="text-right text-[11.5px]">
                  <div className="font-medium text-emerald-300">
                    {metrics.organicTouches.toLocaleString('en-IE')} free (posts,
                    Google, referrals)
                  </div>
                  <div className="font-medium text-amber-300">
                    {metrics.paidTouches.toLocaleString('en-IE')} paid clicks ×{' '}
                    {currencySym}
                    {cpc.toFixed(2)} ={' '}
                    {formatPlanCurrency(metrics.impliedPaidSpend, currency)}
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[11.5px] text-slate-400">
              ↓ 1 in {visitorsPerEnquiry}{' '}
              {isOutboundMotion ? 'reply or book a call' : 'get interested'}
            </div>

            {/* Stage 2: Enquiries / Signups */}
            <div className="w-[86%] rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10.5px] uppercase tracking-wider text-emerald-700">
                    Step 2 · Interested enquiries / signups
                  </div>
                  <div className="num mt-0.5 text-lg font-bold text-slate-900">
                    {metrics.reqLeads.toLocaleString('en-IE')} people / mo
                  </div>
                </div>
                <div className="num text-right text-xs text-emerald-900">
                  ~{Math.max(1, Math.round(metrics.reqLeads / 30))}/day
                </div>
              </div>
            </div>

            <div className="text-[11.5px] text-slate-400">
              ↓ 1 in {enquiriesPerSale} become paying customers
              {metrics.warmCredit > 0
                ? ` (+${metrics.warmCredit} warm leads)`
                : ''}
            </div>

            {/* Stage 3: Paying Customers */}
            <div className="w-[68%] rounded-2xl border border-emerald-700 bg-emerald-700 px-4 py-3.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10.5px] uppercase tracking-wider text-emerald-200">
                    Step 3 · Paying customers
                  </div>
                  <div className="num mt-0.5 text-lg font-bold">
                    {metrics.target} customers / mo
                  </div>
                </div>
                <div className="text-right text-xs font-medium text-emerald-100">
                  Goal met ✓
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span>
              Founder time:{' '}
              <strong
                className={`num ${
                  metrics.weeklyFounderHours > upstream.founderWeeklyCapHours * 0.6
                    ? 'text-amber-800'
                    : 'text-slate-800'
                }`}
              >
                {metrics.weeklyFounderHours}h / {upstream.founderWeeklyCapHours}h
                wk
              </strong>{' '}
              <SourcePill label="Cap from Team" tone="slate" />
            </span>
            <span>
              Profit/sale:{' '}
              <strong className="num text-slate-800">
                {formatPlanCurrency(upstream.pocketProfitPerCustomer, currency)}
              </strong>{' '}
              <SourcePill label="From Pricing & Ops" tone="slate" />
            </span>
          </div>
        </div>

        {/* Plain-English Verdict Card ("Does the maths work?") */}
        <div
          className={`rounded-2xl border p-5 ${
            isHealthyMaths
              ? 'border-emerald-200 bg-emerald-50/70'
              : isTightMaths
                ? 'border-amber-200 bg-amber-50'
                : 'border-rose-200 bg-rose-50'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div
                className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isHealthyMaths
                    ? 'text-emerald-800'
                    : isTightMaths
                      ? 'text-amber-800'
                      : 'text-rose-800'
                }`}
              >
                {metrics.hasFunnelGap
                  ? '⚠ Ad budget is lower than required clicks'
                  : isHealthyMaths
                    ? '✓ The maths works'
                    : isTightMaths
                      ? '⚠ Tight margin — watch your ad clicks'
                      : '✕ Too expensive — ads cost more than you earn'}
              </div>
              <div className="mt-1.5 text-base font-semibold text-slate-900">
                Monthly marketing price tag:{' '}
                <span className="num">
                  {formatPlanCurrency(metrics.financeSyncedSpend, currency)}/mo
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                It costs you{' '}
                <strong className="num">
                  {formatPlanCurrency(metrics.cashCac, currency)}
                </strong>{' '}
                to win 1 customer, and that customer brings you{' '}
                <strong className="num">
                  {formatPlanCurrency(metrics.ltv, currency)}
                </strong>{' '}
                in profit
                {ltvModel !== 'SINGLE_ONE_TIME_PURCHASE'
                  ? ` over ${retentionMonths} ${ltvModel === 'REPEAT_PURCHASE_ORDERS' ? 'orders' : 'months'}`
                  : ' on order #1'}
                {metrics.cashCac > 0
                  ? ` — you make ${currencySym}${returnPerEuro.toFixed(1)}0 back for every ${currencySym}1 spent.`
                  : ' — 100% organic!'}
              </p>
            </div>
            <div className="shrink-0 rounded-xl border border-line bg-white px-3.5 py-2.5 text-right">
              <div className="text-[10.5px] text-slate-400">
                Left in pocket / buyer
              </div>
              <div
                className={`num mt-0.5 text-lg font-bold ${
                  netLeftPerCustomer >= 0 ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {netLeftPerCustomer >= 0 ? '+' : ''}
                {formatPlanCurrency(netLeftPerCustomer, currency)}
              </div>
            </div>
          </div>

          {metrics.hasFunnelGap ? (
            <div className="mt-3 border-t border-amber-200/80 pt-2.5 text-xs text-amber-950">
              Your funnel needs{' '}
              <strong className="num">
                {formatPlanCurrency(metrics.impliedPaidSpend, currency)}/mo
              </strong>{' '}
              in paid clicks, but your Paid Ads line is{' '}
              <strong className="num">
                {formatPlanCurrency(metrics.paidBucket, currency)}/mo
              </strong>
              . Turn on Auto-sync in Step 4 or lower paid share.
            </div>
          ) : (
            <div className="mt-3 border-t border-slate-200/60 pt-2.5 text-[11.5px] text-slate-600">
              <strong>Grant check:</strong>{' '}
              {formatPlanCurrency(metrics.grantEligibleSpend, currency)}/mo in
              export &amp; digital tools is grant-eligible;{' '}
              {formatPlanCurrency(metrics.paidBucket, currency)}/mo in paid ads
              is funded from trading revenue or working capital loans.
            </div>
          )}
        </div>

        {/* Y1 -> Y2 -> Y3 Scaled Spend Preview */}
        <div className="rounded-2xl border border-line bg-white p-4 text-xs">
          <div className="font-semibold text-slate-900">
            3-Year marketing spend trajectory (feeds Finance)
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface p-2.5">
              <div className="text-[11px] text-slate-400">Year 1</div>
              <div className="num mt-0.5 font-semibold text-slate-900">
                {formatPlanCurrency(metrics.monthlySpendY1, currency)}/mo
              </div>
            </div>
            <div className="rounded-xl bg-surface p-2.5">
              <div className="text-[11px] text-slate-400">Year 2</div>
              <div className="num mt-0.5 font-semibold text-slate-900">
                {formatPlanCurrency(metrics.monthlySpendY2, currency)}/mo
              </div>
            </div>
            <div className="rounded-xl bg-surface p-2.5">
              <div className="text-[11px] text-slate-400">Year 3</div>
              <div className="num mt-0.5 font-semibold text-slate-900">
                {formatPlanCurrency(metrics.monthlySpendY3, currency)}/mo
              </div>
            </div>
          </div>
        </div>
      </div>
    );

    const leftQ0 = (
      <>
        <FocusHeading
          title="How many new customers do you need each month — and how fast do they pay?"
          subtitle="We work backwards from your Pricing breakeven target and account for sales cycle cash lag."
        />

        <div className="mt-5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700">
            Choose a target milestone
          </span>
          <SourcePill label="Breakeven & Scale targets from Pricing" />
        </div>

        <FocusPills<BudgetGoalPreset>
          selected={goalPreset}
          onSelect={(val: BudgetGoalPreset) => {
            setGoalPreset(val);
            if (val === 'FIRST_10_PILOT') setTargetMonthlyCustomers(10);
            else if (val === 'MOD_H_Y1_BREAKEVEN')
              setTargetMonthlyCustomers(upstream.y1Breakeven);
            else if (val === 'MOD_H_Y2_SCALE')
              setTargetMonthlyCustomers(upstream.y2Scale);
            else if (val === 'MOD_H_Y3_SCALE')
              setTargetMonthlyCustomers(upstream.y3Scale);
          }}
          otherValue={otherGoalText}
          onOtherChange={setOtherGoalText}
          disabled={isVaultReadonly}
          options={[
            { value: 'FIRST_10_PILOT', label: 'First 10 pilot (10/mo)' },
            {
              value: 'MOD_H_Y1_BREAKEVEN',
              label: `Year 1 Breakeven (${upstream.y1Breakeven}/mo)`,
            },
            {
              value: 'MOD_H_Y2_SCALE',
              label: `Year 2 Scale (${upstream.y2Scale}/mo)`,
            },
            {
              value: 'MOD_H_Y3_SCALE',
              label: `Year 3 Scale (${upstream.y3Scale}/mo)`,
            },
            { value: 'CUSTOM_TARGET', label: 'Custom target' },
            { value: 'OTHER', label: 'Other' },
          ]}
        />

        <div className="mt-6">
          <FocusSlider
            value={targetMonthlyCustomers}
            min={2}
            max={Math.max(150, upstream.y3Scale + 20)}
            step={1}
            onChange={(v) => {
              setTargetMonthlyCustomers(v);
              setGoalPreset('CUSTOM_TARGET');
            }}
            formatDisplay={(v) => `${v} / mo`}
            hint="Target new paying customers per month"
            disabled={isVaultReadonly}
          />
        </div>

        <button
          type="button"
          disabled={isVaultReadonly}
          onClick={() => setDeductWarmLeads((v) => !v)}
          className="mt-4 flex w-full items-center justify-between rounded-2xl border border-line bg-surface/70 px-4 py-3.5 text-left text-xs"
        >
          <div>
            <div className="font-semibold text-slate-900">
              Credit warm leads from First 10 pipeline
            </div>
            <div className="mt-0.5 text-slate-500">
              Assumes 30% of your {metrics.namedLeads} named leads convert (−
              {metrics.warmCredit} cold customers needed)
            </div>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 font-medium ${
              deductWarmLeads
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-line bg-white text-slate-500'
            }`}
          >
            {deductWarmLeads ? 'On' : 'Off'}
          </span>
        </button>

        <div className="mt-6">
          <div className="text-xs font-semibold text-slate-700">
            Typical sales cycle lag (first message → money in bank)
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ['SAME_WEEK', 'Same week (impulse / D2C)'],
                ['TWO_TO_FOUR_WEEKS', '2–4 weeks (SMB / prosumer)'],
                ['ONE_TO_THREE_MONTHS', '1–3 months (B2B / cohorts)'],
                ['THREE_TO_SIX_MONTHS', '3–6+ months (Enterprise)'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setSalesCycleLag(v)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  salesCycleLag === v
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-line bg-white text-slate-700 hover:bg-surface'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </>
    );

    const leftQ1 = (
      <>
        <FocusHeading
          title="How many people does it take to get 1 sale?"
          subtitle="Use simple “1 in X” ratios — no marketing jargon. Pick a typical business below if you’re not sure."
        />

        {/* 1-Click Typical Business Presets */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400">Typical business:</span>
          {(
            [
              ['SAAS', 'Software / App'],
              ['ECOM', 'Online Shop'],
              ['SERVICE', 'Service / Agency'],
              ['LOCAL', 'Local / Food'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              disabled={isVaultReadonly}
              onClick={() => applyBenchmark(k)}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-slate-600">
                Interested people needed for 1 sale
                <SourcePill label="From Pricing" />
              </span>
              <strong className="num text-slate-900">
                1 in {enquiriesPerSale}
              </strong>
            </div>
            <input
              type="range"
              min={2}
              max={50}
              step={1}
              disabled={isVaultReadonly}
              value={Math.min(50, Math.max(2, enquiriesPerSale))}
              onChange={(e) => {
                const n = Math.max(2, Number(e.target.value));
                setLeadToCustomerPct(Math.round((100 / n) * 10) / 10);
              }}
              className="fc-range mt-3"
            />
            <div className="mt-1.5 text-[11px] text-slate-400">
              That’s a <strong className="num text-slate-700">{Math.round(leadToCustomerPct)}%</strong> close rate · needs{' '}
              <strong className="num text-slate-700">{metrics.reqLeads}</strong> interested people/mo
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600">
                {isOutboundMotion
                  ? 'Prospects contacted for 1 reply'
                  : 'Website visitors needed for 1 enquiry'}
              </span>
              <strong className="num text-slate-900">
                1 in {visitorsPerEnquiry}
              </strong>
            </div>
            <input
              type="range"
              min={5}
              max={50}
              step={1}
              disabled={isVaultReadonly}
              value={Math.min(50, Math.max(5, visitorsPerEnquiry))}
              onChange={(e) => {
                const n = Math.max(5, Number(e.target.value));
                setVisitorToLeadPct(Math.round((100 / n) * 10) / 10);
              }}
              className="fc-range mt-3"
            />
            <div className="mt-1.5 text-[11px] text-slate-400">
              So 1 paying customer takes roughly{' '}
              <strong className="num text-slate-700">{clicksPerCustomer}</strong>{' '}
              {isOutboundMotion ? 'prospects' : 'visitors'}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Free word-of-mouth vs. Paid clicks
              </span>
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setPaidAdsOptedOut((v) => !v)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  paidAdsOptedOut
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-line bg-surface text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {paidAdsOptedOut
                  ? `✓ ${currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€'}0 Ads (100% Free)`
                  : `Spend ${currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€'}0 on Ads`}
              </button>
            </div>
            {!paidAdsOptedOut ? (
              <>
                <div className="mt-3 flex justify-between text-xs">
                  <span className="text-slate-500">
                    Share coming from paid ads
                  </span>
                  <strong className="num text-slate-900">
                    {paidTrafficSharePct}% paid · {100 - paidTrafficSharePct}%
                    free
                  </strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={isVaultReadonly}
                  value={paidTrafficSharePct}
                  onChange={(e) =>
                    setPaidTrafficSharePct(Number(e.target.value))
                  }
                  className="fc-range mt-2"
                />
                <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500">
                    Typical cost of 1 ad click
                  </span>
                  <span className="num flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-semibold">
                    {currencySym}
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      disabled={isVaultReadonly}
                      value={cpc}
                      onChange={(e) =>
                        setCpc(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-14 text-right text-base outline-none sm:text-xs"
                    />
                  </span>
                </div>
              </>
            ) : (
              <div className="mt-2.5 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                Paid ads turned off — 100% free outreach, content, and referrals
                with {currencySym}0 ad spend.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface/60 p-4 text-xs">
            {isOutboundMotion ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">
                  Minutes per 1-on-1 outbound message
                </span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  disabled={isVaultReadonly}
                  value={minsPerOutboundTouch}
                  onChange={(e) =>
                    setMinsPerOutboundTouch(
                      Math.max(1, Number(e.target.value) || 5)
                    )
                  }
                  className="num w-16 rounded-lg border border-line bg-white px-2 py-1 text-right text-base font-semibold sm:text-xs"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">
                  Founder hours/week creating organic content &amp; partnerships
                </span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  disabled={isVaultReadonly}
                  value={inboundWeeklyContentHours}
                  onChange={(e) =>
                    setInboundWeeklyContentHours(
                      Math.max(1, Number(e.target.value) || 5)
                    )
                  }
                  className="num w-16 rounded-lg border border-line bg-white px-2 py-1 text-right text-base font-semibold sm:text-xs"
                />
              </div>
            )}
          </div>
        </div>
      </>
    );

    const leftQ2 = (
      <>
        <FocusHeading
          title="How long does a typical customer stay or repeat?"
          subtitle="This calculates customer lifetime profit so you never spend more to win a buyer than they earn you."
        />

        <div className="mt-5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700">
            Customer repeat model
          </span>
          <SourcePill label="Default from Pricing" />
        </div>

        <FocusCards<LtvPurchaseModelType>
          selected={ltvModel}
          onSelect={setLtvModel}
          otherValue={otherLtvText}
          onOtherChange={setOtherLtvText}
          otherPlaceholder="Describe your repeat buying pattern..."
          disabled={isVaultReadonly}
          options={[
            {
              value: 'RECURRING_SUBSCRIPTION',
              label: 'Recurring pass / subscription',
              subtitle: 'Customers pay monthly or renew',
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              value: 'SINGLE_ONE_TIME_PURCHASE',
              label: 'Single one-time purchase',
              subtitle: 'Most customers buy once (1× profit)',
              icon: <Store className="h-5 w-5" />,
            },
            {
              value: 'REPEAT_PURCHASE_ORDERS',
              label: 'Repeat orders',
              subtitle: 'Customers come back several times',
              icon: <Layers className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other',
              subtitle: 'Custom repeat pattern',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        {ltvModel !== 'SINGLE_ONE_TIME_PURCHASE' ? (
          <div className="mt-6 rounded-2xl border border-line bg-white p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-600">
                {ltvModel === 'REPEAT_PURCHASE_ORDERS'
                  ? 'Average repeat orders per customer'
                  : 'Average months a customer stays'}
              </span>
              <span className="num text-2xl font-semibold text-slate-900">
                {retentionMonths}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={36}
              step={1}
              disabled={isVaultReadonly}
              value={retentionMonths}
              onChange={(e) => setRetentionMonths(Number(e.target.value))}
              className="fc-range mt-3"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-slate-600">
              <span>
                Pocket profit/sale (
                <strong className="num text-slate-900">
                  {formatPlanCurrency(upstream.pocketProfitPerCustomer, currency)}
                </strong>{' '}
                = {formatPlanCurrency(upstream.blendedNetPrice, currency)} net −{' '}
                {formatPlanCurrency(upstream.directUnitCost, currency)} fees/ops)
                × {retentionMonths} ={' '}
                <strong className="num text-slate-900">
                  {formatPlanCurrency(metrics.ltv, currency)}
                </strong>
              </span>
              <SourcePill label="From Pricing & Ops" />
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-line bg-surface p-4 text-xs text-slate-700">
            Single-purchase model: each buyer must be profitable on order #1 (
            <strong className="num">
              {formatPlanCurrency(upstream.pocketProfitPerCustomer, currency)}
            </strong>{' '}
            pocket profit vs.{' '}
            <strong className="num">
              {formatPlanCurrency(metrics.cashCac, currency)}
            </strong>{' '}
            cost to win).
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <label className="block rounded-xl border border-line bg-white p-3.5">
            <span className="font-semibold text-slate-700">
              What keeps them renewing / reordering?
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={retentionDriver}
              onChange={(e) => setRetentionDriver(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface/50 px-2.5 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
            />
          </label>
          <label className="block rounded-xl border border-line bg-white p-3.5">
            <span className="font-semibold text-slate-700">
              How 1 happy buyer brings 1 referral
            </span>
            <input
              type="text"
              disabled={isVaultReadonly}
              value={referralTrigger}
              onChange={(e) => setReferralTrigger(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface/50 px-2.5 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
            />
          </label>
        </div>
      </>
    );

    const leftQ3 = (
      <>
        <FocusHeading
          title="What is your monthly marketing budget?"
          subtitle="Separate grant-ineligible Paid Ads from Export Trade Shows and Digital Tooling."
        />

        {!paidAdsOptedOut ? (
          <label className="mt-5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950">
            <span>
              <strong>Auto-sync Paid Ads row</strong> with funnel clicks (
              <span className="num">
                {formatPlanCurrency(metrics.impliedPaidSpend, currency)}/mo
              </span>
              ) so CAC is always honest
            </span>
            <input
              type="checkbox"
              disabled={isVaultReadonly}
              checked={autoSyncPaidAdBudget}
              onChange={(e) => setAutoSyncPaidAdBudget(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
          </label>
        ) : null}

        <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
          {metrics.effectiveItems.map((it, i) => {
            const meta = getBucketGrantMeta(it.bucket, selectedCountry);
            const isLockedPaid =
              it.bucket === 'PAID_MEDIA_ADS' &&
              (paidAdsOptedOut || autoSyncPaidAdBudget);
            return (
              <div
                key={it.id}
                className={`p-4 text-xs ${
                  paidAdsOptedOut && it.bucket === 'PAID_MEDIA_ADS'
                    ? 'opacity-45'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={it.channelOrToolName}
                    onChange={(e) =>
                      setBudgetItems((prev) =>
                        prev.map((row, j) =>
                          j === i
                            ? { ...row, channelOrToolName: e.target.value }
                            : row
                        )
                      )
                    }
                    className="flex-1 text-base font-semibold text-slate-900 outline-none sm:text-sm"
                  />
                  <span className="num flex items-center gap-1 rounded-lg border border-line px-2 py-1 font-semibold text-slate-900">
                    {currencySym}
                    <input
                      type="number"
                      min={0}
                      step={25}
                      disabled={isVaultReadonly || isLockedPaid}
                      value={it.monthlySpend}
                      onChange={(e) =>
                        setBudgetItems((prev) =>
                          prev.map((row, j) =>
                            j === i
                              ? {
                                  ...row,
                                  monthlySpend: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                }
                              : row
                          )
                        )
                      }
                      className="w-16 text-right text-base outline-none sm:text-xs"
                    />
                    /mo
                  </span>
                  {!isVaultReadonly ? (
                    <button
                      type="button"
                      onClick={() =>
                        setBudgetItems((prev) =>
                          prev.filter((_, j) => j !== i)
                        )
                      }
                      className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <select
                    disabled={isVaultReadonly}
                    value={it.bucket}
                    onChange={(e) => {
                      const nextB = e.target.value as MarketingBudgetBucketType;
                      const nextM = getBucketGrantMeta(nextB, selectedCountry);
                      setBudgetItems((prev) =>
                        prev.map((row, j) =>
                          j === i
                            ? {
                                ...row,
                                bucket: nextB,
                                grantEligibilityStatus: nextM.eligibilityStatus,
                              }
                            : row
                        )
                      );
                    }}
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-base text-slate-700 sm:text-[11px]"
                  >
                    <option value="PAID_MEDIA_ADS">Paid Ads</option>
                    <option value="GROWTH_STACK_TOOLS">
                      Marketing Tools &amp; Software
                    </option>
                    <option value="EXPORT_TRADE_SHOWS">
                      Export Trade Shows &amp; Overseas GTM
                    </option>
                    <option value="CONTENT_EVENTS_PR">
                      Domestic Content, Events &amp; PR
                    </option>
                    <option value="OTHER">Other</option>
                  </select>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                      meta.tone === 'emerald'
                        ? 'bg-emerald-50 text-emerald-800'
                        : meta.tone === 'amber'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {meta.badge}
                  </span>
                </div>
                {it.bucket === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={it.otherBucketText || ''}
                    placeholder="Describe custom budget category..."
                    onChange={(e) =>
                      setBudgetItems((prev) =>
                        prev.map((row, j) =>
                          j === i
                            ? { ...row, otherBucketText: e.target.value }
                            : row
                        )
                      )
                    }
                    className="mt-2 w-full rounded-lg border border-line bg-surface/60 px-2.5 py-1.5 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        {!isVaultReadonly ? (
          <button
            type="button"
            onClick={() =>
              setBudgetItems((prev) => [
                ...prev,
                {
                  id: `b-${Date.now().toString(36)}`,
                  bucket: 'CONTENT_EVENTS_PR',
                  channelOrToolName: 'New marketing item',
                  monthlySpend: 100,
                  grantEligibilityStatus: 'WORKING_CAPITAL_LOAN_ELIGIBLE',
                  notes: '',
                },
              ])
            }
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            Add budget line
          </button>
        ) : null}

        <div className="mt-5 space-y-2 rounded-2xl border border-line bg-surface/70 p-4 text-xs">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="font-medium text-slate-800">
              Sync monthly marketing spend into Finance overheads
            </span>
            <input
              type="checkbox"
              disabled={isVaultReadonly}
              checked={syncToFinance}
              onChange={(e) => setSyncToFinance(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="text-slate-600">
              Exclude Paid Ads from Finance (keep software &amp; events only)
            </span>
            <input
              type="checkbox"
              disabled={isVaultReadonly}
              checked={excludePaidAdsFromFinance || paidAdsOptedOut}
              onChange={(e) => setExcludePaidAdsFromFinance(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
          </label>
        </div>

        <FocusHelpChips
          why="Separating Paid Ads from Export Trade Shows and Digital Tools ensures grant applications only request eligible costs."
          aiLabel="Suggest budget lines with AI"
          isAiLoading={isDraftingBudgetAi}
          onAiAction={handleDraftBudgetAi}
          disabled={isVaultReadonly}
        />
      </>
    );

    return (
      <FocusSplitLayout
        stepLabel="Budget & CAC"
        questionIndex={safeQ}
        totalQuestions={4}
        canGoBack={true}
        nextLabel={safeQ < 3 ? 'Next' : 'Next: Blind spots'}
        isSaving={isSaving}
        onBack={() => {
          if (safeQ > 0) setQIndex(safeQ - 1);
          else onStepChange(2);
        }}
        onNext={async () => {
          if (safeQ < 3) {
            setQIndex(safeQ + 1);
          } else {
            await persistStep(3);
            onStepChange(4);
          }
        }}
        leftContent={
          safeQ === 0
            ? leftQ0
            : safeQ === 1
              ? leftQ1
              : safeQ === 2
                ? leftQ2
                : leftQ3
        }
        rightContent={rightPanel}
        rightTitle="Live funnel & unit economics"
      />
    );
  }

  /* =========================================================
     STEP 4: BLIND SPOTS TRIAGE DECK
     ========================================================= */
  const bsCards: FocusBlindSpotCard[] = [
    ...(metrics.hasFunnelGap
      ? [
          {
            id: 'i-funnel-gap',
            tag: 'Math Gap',
            title: `Paid ad budget (${formatPlanCurrency(metrics.paidBucket, currency)}/mo) is below required click spend (${formatPlanCurrency(metrics.impliedPaidSpend, currency)}/mo)`,
            description:
              'Assessors check whether your paid clicks match your ad budget. Turn on Auto-sync in Budget & CAC or lower your paid traffic share.',
            onFixNow: () => {
              onStepChange(3);
              setQIndex(3);
            },
          },
        ]
      : []),
    ...(selectedChannels.length > 2 && upstream.teamHeadcount <= 2
      ? [
          {
            id: 'i-channel-spread',
            tag: 'Focus',
            title: `${selectedChannels.length} sales channels selected for a ${upstream.teamHeadcount}-person team`,
            description:
              'Small teams that launch on 3+ channels at once usually stall on all of them. Master 1–2 channels first before expanding.',
            onFixNow: () => {
              onStepChange(1);
              setQIndex(1);
            },
          },
        ]
      : []),
    {
      id: 'i-cac-payback',
      tag: 'Unit Economics',
      title: paidAdsOptedOut
        ? `Paid ads formally opted out — verify ${metrics.weeklyFounderHours}h/wk organic effort is sustainable`
        : `Cost to win a customer is ${formatPlanCurrency(metrics.cashCac, currency)} with ${metrics.paybackMonths}-month payback`,
      description: paidAdsOptedOut
        ? '100% organic marketing protects cash burn, but make sure your content and outreach cadence fits inside your Team weekly hours.'
        : `At ${formatPlanCurrency(metrics.cashCac, currency)} CAC and ${formatPlanCurrency(upstream.pocketProfitPerCustomer, currency)} pocket profit/sale, verify your working capital covers the sales cycle lag.`,
      onFixNow: () => {
        onStepChange(3);
        setQIndex(1);
      },
    },
    {
      id: 'i-warm-cliff',
      tag: 'Pipeline',
      title: `Warm network cliff after your first ${Math.max(10, metrics.namedLeads)} customers`,
      description:
        'Founders often win their first 5–10 customers through warm intros, then stall in Month 3. Keep your repeatable channel running from Month 1.',
      onFixNow: () => {
        onStepChange(2);
        setQIndex(1);
      },
    },
    {
      id: 'i-grant-ad-rule',
      tag: 'Grant Rule',
      title: 'Keep ongoing paid ad spend separate from grant-funded tools & export events',
      description:
        'Irish LEO and UK Innovate UK grants do not reimburse ongoing ad clicks — only export trade shows (LEO TAME) or bounded digital adoption.',
      onFixNow: () => {
        onStepChange(3);
        setQIndex(3);
      },
    },
  ];

  if (stepIndex === 4) {
    const buildStep5BriefPayload = (
      decisionsMap: Record<string, BlindSpotTriageDecision>
    ) => {
      const genericBs: BlindSpotItem[] = bsCards.map((c) => ({
        id: c.id,
        category: c.tag,
        title: c.title,
        severity: 'WARNING',
        explanation: c.description,
        suggestedAction: 'Reviewed in Marketing Focus Canvas.',
      }));
      const s5: MarketingExecutiveBriefStep5Data = {
        blindSpots: genericBs,
        blindSpotDecisions: decisionsMap,
        marketingReadinessConfidence: (paidAdsOptedOut
          ? 'BOOTSTRAPPED_ZERO_AD_SPEND'
          : 'SCALABLE_HYBRID_FUNNEL') as MarketingReadinessConfidence,
        executiveMarketingSummaryNarrative:
          execNarrative ||
          `${plan.title} targets ${metrics.target} new customers/month at an estimated ${formatPlanCurrency(metrics.cashCac, currency)} CAC (${metrics.ltvToCac}× LTV:CAC), scaling from ${exportShareY1}% export in Year 1 to ${exportShareY3}% in Year 3.`,
        lastSavedAt: new Date().toISOString(),
      };
      return s5;
    };

    return (
      <BlindSpotTriageDeck
        cards={bsCards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            const s5 = buildStep5BriefPayload(next);
            void onSaveStep5Brief?.(s5, 95);
            void saveModuleIStep5BriefAction({
              planId: plan.id,
              brief: s5,
              completionPercentage: 95,
            });
          }
        }}
        onParkQuestion={onParkOpenQuestion}
        onContinueToBrief={async () => {
          if (!isVaultReadonly) {
            const s5 = buildStep5BriefPayload(bsDecisions);
            await onSaveStep5Brief?.(s5, 100);
            await saveModuleIStep5BriefAction({
              planId: plan.id,
              brief: s5,
              completionPercentage: 100,
            });
          }
          onStepChange(5);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  /* =========================================================
     STEP 5: MARKETING & GO-TO-MARKET BRIEF (SINGLE INTER FONT + CLEAN PRINT)
     ========================================================= */
  const salesCycleLabelMap: Record<SalesCycleLagType, string> = {
    SAME_WEEK: 'Same week (impulse / D2C)',
    TWO_TO_FOUR_WEEKS: '2–4 weeks (SMB / prosumer)',
    ONE_TO_THREE_MONTHS: '1–3 months (B2B / cohorts)',
    THREE_TO_SIX_MONTHS: '3–6+ months (Enterprise)',
  };

  const doneChecklistLabels = [
    checklist.hasLandingPage ? 'Landing page' : null,
    checklist.hasDomainEmail ? '@company email' : null,
    checklist.hasAnalyticsTracking ? 'Analytics' : null,
    checklist.hasSocialProofOrWaitlist ? 'Waitlist / proof' : null,
  ].filter(Boolean) as string[];

  const namedLeadsList = pipeline.filter((p) => p.companyOrPersona.trim());
  const netLeftBrief = metrics.ltv - metrics.cashCac;

  const buildBriefMarkdown = () =>
    [
      `# ${plan.title} — Marketing & Go-to-Market Brief`,
      '',
      `## 1. Brand Positioning`,
      `- Hook: ${elevatorHook140}`,
      `- Voice: ${toneOfVoice === 'OTHER' ? otherToneText || 'Custom voice' : TONE_LABELS[toneOfVoice]} (Always: ${weAre} · Never: ${weAreNever})`,
      `- Formula: For ${formulaTarget} who struggle with ${formulaProblem}, ${plan.title} is a ${formulaCategory} that ${formulaBenefit} — ${formulaWedge}.`,
      ...pillars.map((p, i) => `- Promise ${i + 1}: ${p}`),
      '',
      `## 2. 4Ps, Channels & Export Split`,
      `- Product format: ${packagingType === 'OTHER' ? otherPackagingText || 'Custom' : PACKAGING_LABELS[packagingType]}`,
      `- Price: ${headlinePricePoint} (${priceJustification})`,
      `- Sales channels: ${selectedChannels.map((c) => (c === 'OTHER' ? otherChannelText || 'Custom' : CHANNEL_LABELS[c])).join(', ')}`,
      `- Friction fix: ${frictionFix}`,
      `- Main discovery channel: ${primaryEngine === 'OTHER' ? otherEngineText || 'Custom' : ENGINE_LABELS[primaryEngine]} · Hub: ${primarySocialHub}`,
      `- Campaign hook: ${campaignHook}`,
      `- Export split: Y1 ${exportShareY1}% → Y3 ${exportShareY3}% (${exportTrustPlan})`,
      `- Launch basics ready: ${doneChecklistLabels.length}/4 (${doneChecklistLabels.join(', ') || 'None yet'})`,
      '',
      `## 3. First 10 Customers & Commercial Proof`,
      `- Pilot offer: ${pilotStructure} · Ask: ${quidProQuo} · Guarantee: ${riskReversal}`,
      `- Proof status: ${proofMode} (${proofStatus})${loiTargetCompany ? ` · ${loiTargetCompany}` : ''}`,
      ...(namedLeadsList.length > 0
        ? namedLeadsList.map(
            (l) =>
              `- Lead: ${l.companyOrPersona} (${l.status.replace(/_/g, ' ').toLowerCase()})${l.triggerEventOrAngle ? ` — ${l.triggerEventOrAngle}` : ''}`
          )
        : ['- No named leads added yet.']),
      '',
      `## 4. Funnel, Retention & 3-Year Marketing Budget`,
      `- Sales cycle lag: ${salesCycleLabelMap[salesCycleLag]}`,
      `- Monthly funnel: ${metrics.reqTouches.toLocaleString('en-IE')} visitors/touches → ${metrics.reqLeads} interested → ${metrics.target} paying customers`,
      `- Per-customer economics: ${formatPlanCurrency(metrics.ltv, currency)} profit vs. ${formatPlanCurrency(metrics.cashCac, currency)} cost to win (${netLeftBrief >= 0 ? '+' : ''}${formatPlanCurrency(netLeftBrief, currency)} left in pocket)`,
      `- Retention & referrals: ${retentionDriver} · ${referralTrigger}`,
      `- Founder marketing time: ${metrics.weeklyFounderHours}h / ${upstream.founderWeeklyCapHours}h wk`,
      ...metrics.effectiveItems.map(
        (it) =>
          `- Budget line: ${it.channelOrToolName} — ${formatPlanCurrency(it.monthlySpend, currency)}/mo (${getBucketGrantMeta(it.bucket, selectedCountry).badge})`
      ),
      `- 3-Year spend synced to Finance: Y1 ${formatPlanCurrency(metrics.monthlySpendY1, currency)}/mo → Y2 ${formatPlanCurrency(metrics.monthlySpendY2, currency)}/mo → Y3 ${formatPlanCurrency(metrics.monthlySpendY3, currency)}/mo`,
    ].join('\n');

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto">
      <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:overflow-visible print:bg-white print:p-0">
        <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
          <div className="text-xs font-medium text-slate-400">
            Marketing &amp; Go-to-Market brief
          </div>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            {plan.title} — how we win customers
          </h1>

          {/* KPI Strip */}
          <div className="mt-7 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-emerald-50 p-4">
              <div className="tabular-nums text-xl font-semibold text-slate-900">
                {metrics.target}/mo
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Customer target
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="tabular-nums text-xl font-semibold text-slate-900">
                {formatPlanCurrency(metrics.cashCac, currency)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Cost / customer
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="tabular-nums text-xl font-semibold text-slate-900">
                {formatPlanCurrency(metrics.financeSyncedSpend, currency)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Monthly budget
              </div>
            </div>
          </div>

          {/* 1. Positioning */}
          <section className="mt-8 border-t border-slate-100 pt-6">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-400">
                1 · Brand positioning &amp; voice
              </div>
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {toneOfVoice === 'OTHER'
                  ? otherToneText || 'Custom voice'
                  : TONE_LABELS[toneOfVoice]}
              </span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-slate-900">
              “{elevatorHook140}”
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              For {formulaTarget} who struggle with {formulaProblem},{' '}
              {plan.title} is a {formulaCategory} that {formulaBenefit} —{' '}
              {formulaWedge}.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-700">
              {pillars.map((p, i) => (
                <li key={i}>
                  <strong>{i + 1}.</strong> {p}
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl bg-surface/70 px-3.5 py-2.5 text-xs text-slate-600">
              <strong className="text-slate-800">Always:</strong> {weAre} ·{' '}
              <strong className="text-slate-800">Never:</strong> {weAreNever}
            </div>
          </section>

          {/* 2. 4Ps & Channels */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-medium text-slate-400">
                2 · 4Ps strategy, channels &amp; export split
              </div>
              <span className="tabular-nums text-slate-500">
                Launch basics: {doneChecklistLabels.length}/4 ready
              </span>
            </div>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Product format</span>
                <strong className="text-right text-slate-900">
                  {packagingType === 'OTHER'
                    ? otherPackagingText || 'Custom'
                    : PACKAGING_LABELS[packagingType]}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Price</span>
                <strong className="text-right text-slate-900">
                  {headlinePricePoint}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Sales channels</span>
                <strong className="text-right text-slate-900">
                  {selectedChannels
                    .map((ch) =>
                      ch === 'OTHER'
                        ? otherChannelText || 'Custom'
                        : CHANNEL_LABELS[ch]
                    )
                    .join(' · ')}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Main discovery channel</span>
                <strong className="text-right text-slate-900">
                  {primaryEngine === 'OTHER'
                    ? otherEngineText || 'Custom'
                    : ENGINE_LABELS[primaryEngine]}{' '}
                  ({primarySocialHub})
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Campaign hook</span>
                <strong className="text-right text-slate-900">
                  {campaignHook}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Buying friction fix</span>
                <strong className="text-right text-slate-900">
                  {frictionFix}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Export split</span>
                <strong className="tabular-nums text-right text-slate-900">
                  Y1 {exportShareY1}% → Y3 {exportShareY3}%
                </strong>
              </div>
            </div>
            {exportTrustPlan ? (
              <p className="mt-2.5 text-xs text-slate-600">
                <strong className="text-slate-800">International trust:</strong>{' '}
                {exportTrustPlan}
              </p>
            ) : null}
            <div className="mt-2 text-xs text-slate-500">
              <strong className="text-slate-700">Live launch basics:</strong>{' '}
              {doneChecklistLabels.length > 0
                ? doneChecklistLabels.join(' · ')
                : 'None ticked yet'}
            </div>
          </section>

          {/* 3. First 10 */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-medium text-slate-400">
                3 · First 10 customers &amp; commercial proof
              </div>
              <div className="tabular-nums text-slate-500">
                {namedLeadsList.length} named leads
              </div>
            </div>
            <div className="mt-2.5 space-y-1.5 text-slate-700">
              <div>
                <strong>Pilot offer:</strong> {pilotStructure}
              </div>
              <div>
                <strong>What we ask in return:</strong> {quidProQuo}
              </div>
              <div>
                <strong>Guarantee:</strong> {riskReversal}
              </div>
              <div>
                <strong>Commercial proof:</strong>{' '}
                {proofMode === 'RETAIL_STOCKIST'
                  ? 'Retail Stockist Trial'
                  : proofMode === 'B2C_WAITLIST'
                    ? 'B2C Waitlist Proof'
                    : 'B2B Pilot LOI'}{' '}
                ({proofStatus.toLowerCase()})
                {loiTargetCompany ? ` · ${loiTargetCompany}` : ''}
              </div>
            </div>
            {namedLeadsList.length > 0 ? (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {namedLeadsList.slice(0, 6).map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between gap-3 px-4 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">
                        {lead.companyOrPersona}
                      </span>
                      {lead.source !== 'MANUAL' ? (
                        <span className="ml-1.5 text-emerald-700">
                          · From Surveys
                        </span>
                      ) : null}
                    </div>
                    <span className="shrink-0 capitalize text-slate-500">
                      {lead.status.replace(/_/g, ' ').toLowerCase()}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          {/* 4. Funnel, Retention & 3-Year Budget */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              4 · Funnel math, retention &amp; 3-year budget
            </div>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 tabular-nums">
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Monthly funnel</span>
                <strong className="text-right text-slate-900">
                  {metrics.reqTouches.toLocaleString('en-IE')}{' '}
                  {isOutboundMotion ? 'prospects' : 'visitors'} →{' '}
                  {metrics.reqLeads} interested → {metrics.target} customers
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Per-customer maths</span>
                <strong className="text-right text-slate-900">
                  {formatPlanCurrency(metrics.ltv, currency)} profit vs.{' '}
                  {formatPlanCurrency(metrics.cashCac, currency)} cost (
                  {netLeftBrief >= 0 ? '+' : ''}
                  {formatPlanCurrency(netLeftBrief, currency)} left in pocket)
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Sales cycle lag</span>
                <strong className="text-right text-slate-900">
                  {salesCycleLabelMap[salesCycleLag]}
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">Founder marketing time</span>
                <strong className="text-right text-slate-900">
                  {metrics.weeklyFounderHours}h / {upstream.founderWeeklyCapHours}h
                  wk
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">3-Year spend (Finance)</span>
                <strong className="text-right text-slate-900">
                  Y1 {formatPlanCurrency(metrics.monthlySpendY1, currency)}/mo →
                  Y2 {formatPlanCurrency(metrics.monthlySpendY2, currency)}/mo →
                  Y3 {formatPlanCurrency(metrics.monthlySpendY3, currency)}/mo
                </strong>
              </div>
              <div className="flex justify-between gap-3 px-4 py-2.5">
                <span className="text-slate-500">
                  Grant-eligible export &amp; tools
                </span>
                <strong className="text-right text-emerald-800">
                  {formatPlanCurrency(metrics.grantEligibleSpend, currency)}/mo
                </strong>
              </div>
            </div>

            {/* Itemized Budget Breakdown */}
            {metrics.effectiveItems.length > 0 ? (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 tabular-nums">
                {metrics.effectiveItems.map((it) => {
                  const meta = getBucketGrantMeta(it.bucket, selectedCountry);
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-3 px-4 py-2"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900">
                          {it.channelOrToolName}
                        </span>
                        <span className="ml-1.5 text-slate-400">
                          · {meta.badge}
                        </span>
                      </div>
                      <strong className="shrink-0 text-slate-900">
                        {formatPlanCurrency(it.monthlySpend, currency)}/mo
                      </strong>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="mt-3 space-y-1 text-xs text-slate-600">
              <div>
                <strong className="text-slate-800">Why buyers stay:</strong>{' '}
                {retentionDriver}
              </div>
              <div>
                <strong className="text-slate-800">Referral habit:</strong>{' '}
                {referralTrigger}
              </div>
            </div>
          </section>

          {execNarrative || isEditingExecSummary ? (
            <section className="mt-7 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-medium text-slate-400">
                  5 · Grant-ready commercial summary (feeds Business Plan)
                </div>
                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (isEditingExecSummary) {
                        await persistBriefNarrative(execNarrative);
                        setIsEditingExecSummary(false);
                      } else {
                        setIsEditingExecSummary(true);
                      }
                    }}
                    className="no-print text-xs font-medium text-emerald-800 hover:underline print:hidden"
                  >
                    {isEditingExecSummary ? 'Save summary' : 'Edit'}
                  </button>
                ) : null}
              </div>
              {isEditingExecSummary && !isVaultReadonly ? (
                <textarea
                  rows={5}
                  value={execNarrative}
                  onChange={(e) => setExecNarrative(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-line bg-surface/50 p-3 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 sm:text-sm"
                />
              ) : (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {execNarrative}
                </p>
              )}
            </section>
          ) : null}
        </article>
      </div>

      {/* Right Column (Hidden on Print) */}
      <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
        <FocusHeading
          title="Your marketing plan is ready"
          subtitle={`Your ${formatPlanCurrency(metrics.financeSyncedSpend, currency)}/mo marketing budget and customer funnel now feed straight into Finance and your Business Plan.`}
        />

        <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
          {MODULE_I_FOCUS_STEPS.slice(0, 5).map((l, idx) => (
            <button
              key={l}
              type="button"
              onClick={() => onStepChange(idx)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[15px] hover:bg-surface"
            >
              <span className="flex items-center gap-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {l}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-300" />
            </button>
          ))}
        </div>

        {!isVaultReadonly ? (
          <button
            type="button"
            disabled={isDraftingBriefAi}
            onClick={() => void handleSynthesizeBriefAi()}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 py-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-50"
          >
            {isDraftingBriefAi ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
            ) : (
              <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
            )}
            {isDraftingBriefAi
              ? 'Synthesizing commercial summary…'
              : execNarrative
                ? 'Refresh commercial summary'
                : 'Synthesize commercial summary for Business Plan'}
          </button>
        ) : null}

        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
          >
            <Printer className="h-4 w-4" />
            Print PDF
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(buildBriefMarkdown());
              setCopiedToast(true);
              setTimeout(() => setCopiedToast(false), 1800);
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
          >
            <Copy className="h-4 w-4" />
            {copiedToast ? 'Copied' : 'Copy brief'}
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueToFinance}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
        >
          Continue to Finance
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
