'use client';

import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  Gauge,
  Link2,
  MoreHorizontal,
  Percent,
  Plus,
  Printer,
  Repeat,
  RotateCw,
  ShoppingBag,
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
  saveModuleHStep1RevenueModelAction,
  saveModuleHStep2PricingTiersAction,
  saveModuleHStep3BreakevenCalculatorAction,
  saveModuleHStep4SalesAssumptionsAction,
  saveModuleHStep5RevenueBriefAction,
} from '@/app/actions/module-h';
import {
  computeModuleFCompensationSchedule,
  computeModuleHBlendedPricing,
  extractModuleECosts,
} from '@/lib/finance/cross-module-normalizer';
import type {
  ActiveStartupPlan,
  BreakevenCalculatorStep3Data,
  PricingTierItem,
  PricingTiersStep2Data,
  ProductOfferingStructure,
  RevenueBlindSpotAuditStep5Data,
  RevenueModelStep1Data,
  RevenueModelVehicle,
  SalesAssumptionsStep4Data,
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

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function defaultCadenceForVehicle(
  v: RevenueModelVehicle
): PricingTierItem['billingFrequency'] {
  if (
    v === 'SUBSCRIPTION_RECURRING' ||
    v === 'HARDWARE_PLUS_PLAN' ||
    v === 'USAGE_BASED_METERED'
  ) {
    return 'MONTHLY';
  }
  return 'ONE_OFF';
}

function formatCadenceShort(freq?: PricingTierItem['billingFrequency']): string {
  if (freq === 'MONTHLY') return '/ mo';
  if (freq === 'QUARTERLY') return '/ qtr';
  if (freq === 'ANNUAL') return '/ yr';
  return 'one-off';
}

function formatIntervalLabel(interval: 1 | 2 | 3 | 6): string {
  if (interval === 2) return 'every 2 mo';
  if (interval === 3) return 'every 3 mo';
  if (interval === 6) return 'every 6 mo';
  return '/ mo';
}

interface TierChannelPreset {
  id: string;
  label: string;
  feePercent: number;
  fromProduct?: boolean;
}

const CHANNEL_CODE_TO_PRESET: Record<
  string,
  { label: string; feePercent: number }
> = {
  DIRECT_WEB_STRIPE: { label: 'Website / Stripe', feePercent: 2.5 },
  B2B_INSTITUTIONAL_INVOICE: { label: 'B2B Invoice / Bank', feePercent: 0 },
  INSTITUTIONAL_BULK_LICENCE: { label: 'Institutional Invoice', feePercent: 0 },
  PUBLIC_TENDER_PROCUREMENT: { label: 'Public Tender / Invoice', feePercent: 0 },
  LTD_LAUNCH_MARKETPLACE: { label: 'Launch marketplace', feePercent: 30 },
  APP_STORE_PLUGIN_MARKETPLACE: {
    label: 'App store / marketplace',
    feePercent: 15,
  },
  B2B_CHANNEL_RESELLER: { label: 'Partner / reseller', feePercent: 20 },
  AFFILIATE_CREATOR_REFERRAL: { label: 'Affiliate / referral', feePercent: 15 },
  SOCIAL_COMMUNITY_REFERRAL_LOOP: {
    label: 'Direct / social checkout',
    feePercent: 2.5,
  },
  IN_PERSON_DEMOS_EVENTS: {
    label: 'In-person / card terminal',
    feePercent: 1.5,
  },
  AMAZON_ETSY_MARKETPLACE: { label: 'Online marketplace', feePercent: 25 },
  WHOLESALE_RETAIL_DISTRIBUTOR: { label: 'Wholesale / Invoice', feePercent: 0 },
};

function inferDefaultTierChannel(
  tier: PricingTierItem,
  moduleDFeeFallback?: number
): {
  label: string;
  feePercent: number;
} {
  if (tier.channelFeePercent !== undefined) {
    return {
      label:
        tier.salesChannelLabel ||
        (tier.channelFeePercent === 0
          ? 'B2B Invoice / Bank'
          : 'Website / Stripe'),
      feePercent: Math.max(0, Number(tier.channelFeePercent) || 0),
    };
  }
  const n = (tier.name || '').toLowerCase();
  if (
    /cohort|enterprise|invoice|b2b|wholesale|licen[cs]e|school|university|corporate/.test(
      n
    )
  ) {
    return { label: 'B2B Invoice / Bank', feePercent: 0 };
  }
  if (/marketplace|appsumo|amazon|etsy|deliveroo|ubereats|app store/.test(n)) {
    return { label: 'Launch marketplace', feePercent: 30 };
  }
  if (/partner|reseller|affiliate/.test(n)) {
    return { label: 'Partner / reseller', feePercent: 15 };
  }
  const defaultWebFee =
    typeof moduleDFeeFallback === 'number' && moduleDFeeFallback >= 0
      ? moduleDFeeFallback
      : 2.5;
  return { label: 'Website / Stripe', feePercent: defaultWebFee };
}

function getTierForecastParams(
  tier: PricingTierItem,
  idx: number,
  totalTiers: number
): {
  startMonth: number;
  startCount: number;
  intervalMonths: 1 | 2 | 3 | 6;
  monthlyGrowthPercent: number;
} {
  const n = (tier.name || '').toLowerCase();
  const isLumpyHint =
    /cohort|enterprise|licen[cs]e|wholesale|annual|retainer|corporate/.test(n) ||
    (Number(tier.priceNetOfTax) || 0) >= 1500;

  const startMonth = Math.min(
    12,
    Math.max(1, Math.round(tier.forecastStartMonth ?? (isLumpyHint ? 3 : 1)))
  );
  const defaultStartCount = isLumpyHint
    ? 1
    : totalTiers === 1
      ? 8
      : idx === 0
        ? 5
        : idx === 1
          ? 3
          : 2;
  const startCount = Math.max(
    0,
    Number(tier.forecastStartCount ?? defaultStartCount)
  );
  const rawInt = tier.forecastIntervalMonths ?? (isLumpyHint ? 3 : 1);
  const intervalMonths: 1 | 2 | 3 | 6 =
    rawInt === 2 || rawInt === 3 || rawInt === 6 ? rawInt : 1;
  const monthlyGrowthPercent = Math.min(
    100,
    Math.max(
      0,
      Number(tier.forecastMonthlyGrowthPercent ?? (isLumpyHint ? 0 : 10))
    )
  );

  return { startMonth, startCount, intervalMonths, monthlyGrowthPercent };
}

function computeTierMonthlyUnitsAtMonth(
  params: {
    startMonth: number;
    startCount: number;
    intervalMonths: 1 | 2 | 3 | 6;
    monthlyGrowthPercent: number;
  },
  month: number,
  volMultiplier = 1
): number {
  if (month < params.startMonth || params.startCount <= 0) return 0;
  const elapsed = month - params.startMonth;
  const basePerMonth = params.startCount / params.intervalMonths;
  const grown =
    basePerMonth * Math.pow(1 + params.monthlyGrowthPercent / 100, elapsed);
  return grown * volMultiplier;
}

export interface FocusModuleHViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  stepIndex: number; // 0 Prices | 1 Costs | 2 Sales | 3 What-if | 4 Blind spots | 5 Brief
  onStepChange: (idx: number) => void;
  validatedSurveySpend?: number;
  moduleDChannelFeePercent?: number;
  moduleDMonthlyToolCost?: number;
  moduleFMonthlyPayroll?: number;

  onSaveStep1RevenueModel?: (
    step1Data: RevenueModelStep1Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep2PricingTiers?: (
    step2Data: PricingTiersStep2Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep3BreakevenCalculator?: (
    step3Data: BreakevenCalculatorStep3Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep4SalesAssumptions?: (
    step4Data: SalesAssumptionsStep4Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep5RevenueBrief?: (
    step5Data: RevenueBlindSpotAuditStep5Data,
    thingsToConsider?: BlindSpotItem[],
    progress?: number
  ) => Promise<void> | void;
  onParkOpenQuestion: (text: string) => Promise<void>;
  onContinueToNextModule: () => void;
}

export function FocusModuleHView({
  plan,
  selectedCountry,
  isVaultReadonly,
  stepIndex,
  onStepChange,
  validatedSurveySpend,
  moduleDChannelFeePercent,
  moduleDMonthlyToolCost = 0,
  moduleFMonthlyPayroll = 0,
  onSaveStep1RevenueModel,
  onSaveStep2PricingTiers,
  onSaveStep3BreakevenCalculator,
  onSaveStep4SalesAssumptions,
  onSaveStep5RevenueBrief,
  onParkOpenQuestion,
  onContinueToNextModule,
}: FocusModuleHViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency =
    plan.moduleHData?.step1RevenueModel?.selectedCurrency ||
    plan.baseCurrency ||
    countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';

  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [flagsOpen, setFlagsOpen] = useState(false);
  const [mathOpen, setMathOpen] = useState(false);
  const [openChannelTierId, setOpenChannelTierId] = useState<string | null>(
    null
  );
  const [copiedToast, setCopiedToast] = useState(false);

  // Build per-tier channel presets: Module D channels first, then universal staples
  const channelPresets = useMemo<TierChannelPreset[]>(() => {
    const list: TierChannelPreset[] = [];
    const seen = new Set<string>();
    const pushUnique = (item: TierChannelPreset) => {
      const key = item.label.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(item);
    };

    const cm = plan.moduleDData?.channelMatrix;
    const modDCodes = [
      ...(cm?.primaryChannel ? [cm.primaryChannel] : []),
      ...(cm?.secondaryChannels || []),
    ];
    for (const code of modDCodes) {
      if (code === 'OTHER' && cm?.otherPrimaryChannelText?.trim()) {
        pushUnique({
          id: `modd-${code}`,
          label: cm.otherPrimaryChannelText.trim(),
          feePercent: 5,
          fromProduct: true,
        });
      } else if (CHANNEL_CODE_TO_PRESET[code]) {
        pushUnique({
          id: `modd-${code}`,
          ...CHANNEL_CODE_TO_PRESET[code],
          fromProduct: true,
        });
      }
    }

    pushUnique({
      id: 'preset-stripe',
      label: 'Website / Stripe',
      feePercent: 2.5,
    });
    pushUnique({
      id: 'preset-invoice',
      label: 'B2B Invoice / Bank',
      feePercent: 0,
    });
    pushUnique({
      id: 'preset-market',
      label: 'Marketplace',
      feePercent: 30,
    });
    pushUnique({
      id: 'preset-partner',
      label: 'Partner / Affiliate',
      feePercent: 15,
    });
    return list;
  }, [plan.moduleDData]);

  // Derive smart initial vehicle from Module D track when creating a fresh plan
  const moduleDTrack = plan.moduleDData?.productVehicle?.productTrack;
  const suggestedVehicle: RevenueModelVehicle =
    moduleDTrack === 'PHYSICAL_PRODUCT_ECOM' ||
    moduleDTrack === 'LOCAL_SERVICE_BRICK_MORTAR' ||
    moduleDTrack === 'EDUCATION_PROGRAM_COHORT'
      ? 'ONE_OFF_TRANSACTION'
      : moduleDTrack === 'PRODUCTIZED_SERVICE_AGENCY'
        ? 'SERVICE_PROJECT_HOURLY'
        : moduleDTrack === 'MARKETPLACE_PLATFORM'
          ? 'MARKETPLACE_COMMISSION'
          : moduleDTrack === 'HYBRID_HARDWARE_SOFTWARE'
            ? 'HARDWARE_PLUS_PLAN'
            : 'SUBSCRIPTION_RECURRING';

  // VAT context from Module G & Country Pack
  const statutoryVatRate =
    selectedCountry === 'GB' ? 20 : selectedCountry === 'IE' ? 23 : 0;
  const isPlanNotVatRegistered =
    plan.moduleGData?.step4?.vatStatus === 'NOT_REGISTERED';
  const defaultTaxRate = isPlanNotVatRegistered ? 0 : statutoryVatRate;

  // Upstream Module E premises/fulfillment costs & realistic maker capacity
  const moduleECosts = useMemo(
    () => extractModuleECosts(plan.moduleEData, plan.moduleFData),
    [plan.moduleEData, plan.moduleFData]
  );

  // Derive validated willingness-to-pay from Module C surveys & interviews even on direct sidebar entry
  const effectiveValidatedSurveySpend = useMemo(() => {
    if (validatedSurveySpend && validatedSurveySpend > 0) {
      return validatedSurveySpend;
    }
    const surveys = plan.moduleCData?.surveys || [];
    for (const sv of surveys) {
      const realResps = (sv.responses || []).filter((r) => !r.isSimulated);
      if (!realResps.length) continue;
      const spendQ =
        (sv.questions || []).find((q) =>
          (q.options || []).some((opt) => /[€£$]\s*\d+/.test(opt))
        ) ||
        (sv.questions || []).find((q) =>
          /pay|paid|spend|spent|price|cost|budget|€|£|\$/i.test(
            `${q.questionText} ${(q.options || []).join(' ')}`
          )
        );
      if (spendQ) {
        const vals: number[] = [];
        realResps.forEach((r) => {
          const ans = r.answers?.[spendQ.id];
          const txt =
            ans?.selectedOption ||
            (Array.isArray(ans?.selectedOptions)
              ? ans.selectedOptions.join(' ')
              : '') ||
            '';
          const nums = (txt.match(/\d+(?:\.\d+)?/g) || [])
            .map(Number)
            .filter((n) => n > 0);
          if (nums.length >= 2) vals.push((nums[0] + nums[1]) / 2);
          else if (nums.length === 1) vals.push(nums[0]);
        });
        if (vals.length > 0) {
          return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
        }
      }
    }
    return undefined;
  }, [validatedSurveySpend, plan.moduleCData]);

  // Upstream Module F 36-month team compensation & hiring schedule (incl. employer PRSI/NIC)
  const teamCompSchedule = useMemo(
    () => computeModuleFCompensationSchedule(plan.moduleFData, selectedCountry),
    [plan.moduleFData, selectedCountry]
  );
  const plannedHireCount =
    plan.moduleFData?.step5HiringPlanData?.roles?.length || 0;
  const hasPlannedTeamHires =
    teamCompSchedule.hasExplicitHiringRoles && plannedHireCount > 0;
  const [includePlannedHires, setIncludePlannedHires] =
    useState<boolean>(hasPlannedTeamHires);

  // Upstream Module B competitor prices & Market Sizing annual spend
  const competitorPriceHints = useMemo(() => {
    const comps = plan.moduleBData?.competitorsAndStatusQuo?.competitors || [];
    return comps
      .map((c) => {
        const txt = c.typicalPriceText?.trim();
        if (!txt) return null;
        return c.name?.trim() ? `${c.name.trim()}: ${txt}` : txt;
      })
      .filter((v): v is string => Boolean(v))
      .slice(0, 3);
  }, [plan.moduleBData]);

  const moduleBAnnualSpend = useMemo(() => {
    const seg = plan.moduleBData?.marketSizing?.segments?.[0];
    return Number(seg?.pricePerCustomerInput) || 0;
  }, [plan.moduleBData]);

  // Step 0: Prices (Canonical Source of Truth — Clean, Mix-Free!)
  const existingS1 = plan.moduleHData?.step1RevenueModel;
  const existingS2 = plan.moduleHData?.step2PricingTiers;
  const existingS3 = plan.moduleHData?.step3BreakevenCalculator;
  const existingS4 = plan.moduleHData?.step4SalesAssumptions;

  const [vehicle, setVehicle] = useState<RevenueModelVehicle>(
    existingS1?.revenueModelVehicle || suggestedVehicle
  );
  const [otherVehicle, setOtherVehicle] = useState(
    existingS1?.otherRevenueModelText || ''
  );
  const [pricesIncludeVat, setPricesIncludeVat] = useState<boolean>(false);

  const [tiers, setTiers] = useState<PricingTierItem[]>(() => {
    if (existingS2?.tiers?.length) return existingS2.tiers;
    const initVehicle = existingS1?.revenueModelVehicle || suggestedVehicle;
    return [
      {
        id: 'tier-1',
        name: '',
        targetPersona: 'Primary customer',
        priceNetOfTax: 0,
        priceGross: 0,
        taxRatePercent: defaultTaxRate,
        billingFrequency: defaultCadenceForVehicle(initVehicle),
        salesMixPercent: 100,
        deliverablesSummary: '',
        isRecommendedDefault: true,
        forecastStartMonth: 1,
        forecastStartCount: 8,
        forecastIntervalMonths: 1,
        forecastMonthlyGrowthPercent: 10,
      },
    ];
  });

  // Step 1: Costs (Direct Variable Unit Cost + Monthly Fixed Costs)
  const isPhysicalOrHardware =
    moduleDTrack === 'PHYSICAL_PRODUCT_ECOM' ||
    moduleDTrack === 'HYBRID_HARDWARE_SOFTWARE' ||
    moduleDTrack === 'LOCAL_SERVICE_BRICK_MORTAR';

  const [directCost, setDirectCost] = useState<number>(() => {
    if (existingS3?.frictionCosts?.directVariableCogsPerUnit !== undefined) {
      return existingS3.frictionCosts.directVariableCogsPerUnit;
    }
    if (moduleECosts.unitOrderFulfillmentCost > 0) {
      return moduleECosts.unitOrderFulfillmentCost;
    }
    return isPhysicalOrHardware ? 8 : 0;
  });

  const [rentCost, setRentCost] = useState<number>(() => {
    if (moduleECosts.monthlyPremisesCost > 0) {
      return moduleECosts.monthlyPremisesCost;
    }
    if (existingS3?.yearTargets?.[0]?.otherFixedMonthlyOverheads !== undefined) {
      const savedTotalOther =
        existingS3.yearTargets[0].otherFixedMonthlyOverheads;
      const estTools = Math.max(150, moduleDMonthlyToolCost);
      return Math.max(0, savedTotalOther - estTools);
    }
    return isPhysicalOrHardware ? 1200 : 0;
  });

  const [payrollCost, setPayrollCost] = useState<number>(() => {
    const savedY1Baseline = existingS3?.yearTargets?.[0]?.monthlyPayrollBaseline;
    const m1FounderBaseline =
      teamCompSchedule.months36[0]?.totalCompensationCashOutflow || 0;
    const y1AvgComp = Math.round(
      teamCompSchedule.years[1]?.monthlyTotalCompensationAvg || 0
    );
    if (typeof savedY1Baseline === 'number' && savedY1Baseline > 0) {
      // Heal previously saved Y1 average that already included stepped hires (prevent double-counting)
      if (
        hasPlannedTeamHires &&
        m1FounderBaseline > 0 &&
        Math.abs(savedY1Baseline - y1AvgComp) <= 2 &&
        y1AvgComp > m1FounderBaseline
      ) {
        return Math.round(m1FounderBaseline);
      }
      return savedY1Baseline;
    }
    return moduleFMonthlyPayroll > 0 ? moduleFMonthlyPayroll : 2500;
  });

  const [extraFixedCost, setExtraFixedCost] = useState<number>(() => {
    if (existingS3?.yearTargets?.[0]?.otherFixedMonthlyOverheads !== undefined) {
      const savedTotalOther =
        existingS3.yearTargets[0].otherFixedMonthlyOverheads;
      if (moduleECosts.monthlyPremisesCost > 0) {
        return Math.max(0, savedTotalOther - moduleECosts.monthlyPremisesCost);
      }
      const estTools = moduleDMonthlyToolCost > 0 ? moduleDMonthlyToolCost : 150;
      return Math.min(savedTotalOther, estTools);
    }
    return moduleDMonthlyToolCost > 0 ? moduleDMonthlyToolCost : 150;
  });

  // Step 2: Sales (Per-Tier Bottom-Up Growth Forecast + Capacity + Motion + Conversion)
  const [salesMotion, setSalesMotion] = useState<
    SalesAssumptionsStep4Data['primarySalesMotion']
  >(existingS4?.primarySalesMotion || 'SELF_SERVE_WEB');
  const [otherSalesMotion, setOtherSalesMotion] = useState(
    existingS4?.otherSalesMotionText || ''
  );
  const [conversionPct, setConversionPct] = useState<number>(
    existingS4?.expectedConversionRatePercent || 4
  );
  const [capacityCap, setCapacityCap] = useState<number>(
    existingS4?.teamMonthlyCapacityCap ||
      moduleECosts.estimatedMonthlyOrderCapacity ||
      240
  );

  // Maker Unit Cost & Statutory Minimum-Wage Labor Helper state (for physical/craft products)
  const [makerMaterialsAndWastage, setMakerMaterialsAndWastage] = useState<number>(
    () => Math.max(4, Math.round((moduleECosts.unitOrderFulfillmentCost || 22) * 0.5))
  );
  const [makerConsumables, setMakerConsumables] = useState<number>(4);
  const [makerPostageAndBox, setMakerPostageAndBox] = useState<number>(10);
  const [makerMinutesPerUnit, setMakerMinutesPerUnit] = useState<number>(
    () => moduleECosts.avgActiveMinutesPerOrder || 120
  );
  const statutoryMinWageHourly =
    selectedCountry === 'GB' ? 12.21 : selectedCountry === 'IE' ? 13.5 : 13.0;

  const [horizonMonths, setHorizonMonths] = useState<12 | 24 | 36>(24);
  const [scrubMonth, setScrubMonth] = useState<number>(12);

  // Step 3: What-If Stress-Test Sandbox (Non-destructive until applied)
  const [sandboxPreset, setSandboxPreset] = useState<
    'BASE' | 'RAMEN' | 'WORST' | 'GROWTH'
  >('BASE');
  const [sbPriceMult, setSbPriceMult] = useState(1);
  const [sbVolMult, setSbVolMult] = useState(1);
  const [sbFixedDelta, setSbFixedDelta] = useState(0);

  // Step 4: Blind Spots (hydrated from persisted step5RevenueBrief)
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => plan.moduleHData?.step5RevenueBrief?.blindSpotDecisions || {});

  // Bottom-Up 36-Month Forecast & Breakeven Engine (with stepped Module F hiring!)
  const computeBottomUpForecast = (params: {
    priceMult: number;
    volMult: number;
    fixedDelta: number;
    unitCost: number;
  }) => {
    const pricedRows = tiers.filter(
      (t) =>
        (Number(t.priceNetOfTax) || 0) > 0 || (Number(t.priceGross) || 0) > 0
    );
    const hasPrices = pricedRows.length > 0;

    const m1ScheduleOutflow =
      teamCompSchedule.months36[0]?.totalCompensationCashOutflow || 0;
    const getPayrollForMonth = (m: number) => {
      if (
        !includePlannedHires ||
        !hasPlannedTeamHires ||
        !teamCompSchedule.months36[m - 1]
      ) {
        return payrollCost;
      }
      const stepDelta = Math.max(
        0,
        teamCompSchedule.months36[m - 1].totalCompensationCashOutflow -
          m1ScheduleOutflow
      );
      return payrollCost + Math.round(stepDelta);
    };
    const getFixedForMonth = (m: number) =>
      Math.max(
        100,
        rentCost + extraFixedCost + getPayrollForMonth(m) + params.fixedDelta
      );

    const getRowNet = (t: PricingTierItem) => {
      const rawNet = Number(t.priceNetOfTax) || 0;
      if (rawNet > 0) return Number((rawNet * params.priceMult).toFixed(2));
      const vat = t.taxRatePercent ?? defaultTaxRate;
      const rawGross = Number(t.priceGross) || 0;
      const baseNet = rawGross > 0 ? rawGross / (1 + vat / 100) : 0;
      return Number((baseNet * params.priceMult).toFixed(2));
    };

    const rowMeta = pricedRows.map((t, idx) => {
      const netPrice = getRowNet(t);
      const freq = t.billingFrequency || 'ONE_OFF';
      const isRecurring =
        freq === 'MONTHLY' || freq === 'QUARTERLY' || freq === 'ANNUAL';
      const monthlyPrice =
        freq === 'ANNUAL'
          ? netPrice / 12
          : freq === 'QUARTERLY'
            ? netPrice / 3
            : netPrice;
      const monthlyChurnRate =
        freq === 'MONTHLY'
          ? 0.05
          : freq === 'QUARTERLY'
            ? 0.025
            : freq === 'ANNUAL'
              ? 0.01
              : 1;
      const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
      const feeAmt = monthlyPrice * (ch.feePercent / 100);
      const keptPerSale = monthlyPrice - (params.unitCost + feeAmt);
      const fc = getTierForecastParams(t, idx, pricedRows.length);
      return {
        tier: t,
        name:
          t.name.trim() ||
          (pricedRows.length === 1 ? 'Core offer' : `Option ${idx + 1}`),
        netPrice,
        monthlyPrice,
        isRecurring,
        monthlyChurnRate,
        channelLabel: ch.label,
        channelFeePercent: ch.feePercent,
        feeAmt,
        keptPerSale,
        forecast: fc,
      };
    });

    interface MonthSnapshot {
      month: number;
      totalUnits: number;
      fixed: number;
      payroll: number;
      baseRev: number;
      periodicRev: number;
      rev: number;
      varCost: number;
      feeAmt: number;
      out: number;
      profit: number;
      cumCash: number;
      perTierUnits: number[];
      perTierRev: number[];
      hitCapacity: boolean;
    }

    const months: MonthSnapshot[] = [];
    let breakevenMonth = 99;
    let capacityHitMonth: number | null = null;
    let hireDipMonth: number | null = null;
    let cumCash = 0;
    let minTrough = 0;
    let minTroughMonth = 1;
    const cap = Math.max(1, capacityCap);
    let activeSubscribers = rowMeta.map(() => 0);
    const hasPeriodicTiers = rowMeta.some((rm) => rm.forecast.intervalMonths > 1);

    for (let m = 1; m <= 36; m += 1) {
      const rawUnits = rowMeta.map((rm, i) => {
        const newAdded = computeTierMonthlyUnitsAtMonth(
          rm.forecast,
          m,
          params.volMult
        );
        if (rm.isRecurring) {
          return activeSubscribers[i] * (1 - rm.monthlyChurnRate) + newAdded;
        }
        return newAdded;
      });
      const sumRaw = rawUnits.reduce((a, b) => a + b, 0);
      const hitCap = sumRaw > cap;
      if (hitCap && capacityHitMonth === null) capacityHitMonth = m;
      const scale = hitCap && sumRaw > 0 ? cap / sumRaw : 1;
      const cappedUnits = rawUnits.map((u) => u * scale);
      activeSubscribers = rowMeta.map((rm, i) =>
        rm.isRecurring ? cappedUnits[i] : 0
      );

      let baseRev = 0;
      let periodicRev = 0;
      let varCost = 0;
      let feeAmt = 0;
      const perTierRev = cappedUnits.map((u, i) => {
        const tierR = u * rowMeta[i].monthlyPrice;
        if (rowMeta[i].forecast.intervalMonths > 1) {
          periodicRev += tierR;
        } else {
          baseRev += tierR;
        }
        feeAmt += u * rowMeta[i].feeAmt;
        varCost += u * (params.unitCost + rowMeta[i].feeAmt);
        return tierR;
      });
      const rev = baseRev + periodicRev;
      const monthPayroll = getPayrollForMonth(m);
      const monthFixed = getFixedForMonth(m);
      const out = monthFixed + varCost;
      const profit = rev - out;
      cumCash += profit;
      if (cumCash < minTrough) {
        minTrough = cumCash;
        minTroughMonth = m;
      }
      if (hasPrices && breakevenMonth === 99 && rev >= out && rev > 0) {
        breakevenMonth = m;
      } else if (
        breakevenMonth <= 36 &&
        m > breakevenMonth &&
        profit < 0 &&
        hireDipMonth === null
      ) {
        hireDipMonth = m;
      }
      months.push({
        month: m,
        totalUnits: cappedUnits.reduce((a, b) => a + b, 0),
        fixed: monthFixed,
        payroll: monthPayroll,
        baseRev,
        periodicRev,
        rev,
        varCost,
        feeAmt,
        out,
        profit,
        cumCash,
        perTierUnits: cappedUnits,
        perTierRev,
        hitCapacity: hitCap,
      });
    }

    // Reference month for unit-economics KPIs:
    // Use the exact Breakeven Month if reached; otherwise Month 12 (or first active month)
    const refIdx =
      breakevenMonth <= 36
        ? breakevenMonth - 1
        : Math.max(
            0,
            months.findIndex((s) => s.month === 12 && s.totalUnits > 0)
          );
    const refSnap =
      months[refIdx] && months[refIdx].totalUnits > 0
        ? months[refIdx]
        : months.find((s) => s.totalUnits > 0) || months[0];

    const refTotalUnits = refSnap ? refSnap.totalUnits : 0;
    const blendedAvgPrice =
      refTotalUnits > 0
        ? refSnap.rev / refTotalUnits
        : rowMeta.length > 0
          ? rowMeta.reduce((s, r) => s + r.netPrice, 0) / rowMeta.length
          : 0;
    const weightedFeeAmt =
      refTotalUnits > 0
        ? refSnap.feeAmt / refTotalUnits
        : rowMeta.length > 0
          ? rowMeta.reduce((s, r) => s + r.feeAmt, 0) / rowMeta.length
          : 0;
    const effectiveBlendedFeePercent =
      blendedAvgPrice > 0
        ? Math.round((weightedFeeAmt / blendedAvgPrice) * 1000) / 10
        : 2.5;
    const netUnitCost = params.unitCost + weightedFeeAmt;
    const margin = Math.max(0, blendedAvgPrice - netUnitCost);
    const marginPct =
      blendedAvgPrice > 0
        ? Math.max(0, Math.round((margin / blendedAvgPrice) * 100))
        : 0;

    // Customers needed at breakeven:
    // If breakeven is reached in Month X, show exact customers in Month X;
    // otherwise show mathematical fixed / margin needed against reference month fixed costs.
    const refFixed = refSnap ? refSnap.fixed : getFixedForMonth(1);
    const needPerMonth = !hasPrices
      ? 0
      : breakevenMonth <= 36
        ? Math.max(1, Math.round(refTotalUnits))
        : margin > 0
          ? Math.ceil(refFixed / margin)
          : 0;

    // Build per-tier breakdown at the reference / breakeven month
    const tierBreakdown = rowMeta.map((rm, i) => {
      const unitsAtRef = refSnap ? refSnap.perTierUnits[i] || 0 : 0;
      const sharePct =
        refTotalUnits > 0
          ? Math.round((unitsAtRef / refTotalUnits) * 100)
          : rowMeta.length > 0
            ? Math.round(100 / rowMeta.length)
            : 100;
      // For periodic deals (every 2/3/6 mo), show the deal batch size per interval even if refMonth is an off-month
      const displayUnits =
        rm.forecast.intervalMonths > 1
          ? rm.forecast.startCount * params.volMult
          : breakevenMonth <= 36
            ? unitsAtRef
            : (needPerMonth * sharePct) / 100;
      return {
        id: rm.tier.id,
        name: rm.name,
        sharePct,
        netPrice: rm.netPrice,
        channelLabel: rm.channelLabel,
        channelFeePercent: rm.channelFeePercent,
        keptPerSale: rm.keptPerSale,
        customersNeeded: displayUnits,
        intervalMonths: rm.forecast.intervalMonths,
        startMonth: rm.forecast.startMonth,
        monthlyGrowthPercent: rm.forecast.monthlyGrowthPercent,
        billingFrequency: rm.tier.billingFrequency,
      };
    });

    const m12Snap = months[11];
    const m24Snap = months[23];
    const m36Snap = months[35];

    return {
      hasPrices,
      hasPeriodicTiers,
      fixed: refFixed,
      m1Fixed: months[0]?.fixed ?? refFixed,
      y2Fixed: months[17]?.fixed ?? refFixed,
      y3Fixed: m36Snap?.fixed ?? refFixed,
      blendedAvgPrice,
      weightedFeeAmt,
      effectiveBlendedFeePercent,
      netUnitCost,
      margin,
      marginPct,
      needPerMonth,
      breakevenMonth,
      minTrough,
      minTroughMonth,
      capacityHitMonth,
      hireDipMonth,
      tierBreakdown,
      months,
      m12Units: m12Snap ? Math.round(m12Snap.totalUnits) : 0,
      m24Units: m24Snap ? Math.round(m24Snap.totalUnits) : 0,
    };
  };

  const baseCalc = useMemo(
    () =>
      computeBottomUpForecast({
        priceMult: 1,
        volMult: 1,
        fixedDelta: 0,
        unitCost: directCost,
      }),
    [
      tiers,
      defaultTaxRate,
      directCost,
      rentCost,
      payrollCost,
      extraFixedCost,
      capacityCap,
      includePlannedHires,
      hasPlannedTeamHires,
      teamCompSchedule,
    ]
  );

  const sandboxCalc = useMemo(
    () =>
      computeBottomUpForecast({
        priceMult: sbPriceMult,
        volMult: sbVolMult,
        fixedDelta: sbFixedDelta,
        unitCost: directCost,
      }),
    [
      tiers,
      defaultTaxRate,
      sbPriceMult,
      sbVolMult,
      directCost,
      rentCost,
      payrollCost,
      extraFixedCost,
      sbFixedDelta,
      capacityCap,
      includePlannedHires,
      hasPlannedTeamHires,
      teamCompSchedule,
    ]
  );

  // Helper: sync auto-computed salesMixPercent from the bottom-up forecast before saving
  const buildCleanTiersForSave = (sourceTiers: PricingTierItem[]) => {
    const nonEmpty = sourceTiers.filter(
      (t) => t.name.trim() || (Number(t.priceNetOfTax) || 0) > 0
    );
    const working = nonEmpty.length > 0 ? nonEmpty : sourceTiers;

    // Derive M12 volume share per tier so downstream Module J/K/L get accurate mix weights
    const m12Units = working.map((t, idx) => {
      const fc = getTierForecastParams(t, idx, working.length);
      return computeTierMonthlyUnitsAtMonth(fc, 12, 1);
    });
    const totalM12 = m12Units.reduce((a, b) => a + b, 0);
    const shares = working.map((_, idx) =>
      totalM12 > 0
        ? Math.round((m12Units[idx] / totalM12) * 100)
        : Math.round(100 / working.length)
    );
    if (shares.length > 0) {
      const diff = 100 - shares.reduce((a, b) => a + b, 0);
      shares[0] = Math.max(0, shares[0] + diff);
    }

    return working.map((t, i) => {
      const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
      const fc = getTierForecastParams(t, i, working.length);
      return {
        ...t,
        name:
          t.name.trim() ||
          (working.length === 1 ? 'Core offer' : `Option ${i + 1}`),
        taxRatePercent: t.taxRatePercent ?? defaultTaxRate,
        salesMixPercent: shares[i] ?? 100,
        salesChannelLabel: ch.label,
        channelFeePercent: ch.feePercent,
        forecastStartMonth: fc.startMonth,
        forecastStartCount: fc.startCount,
        forecastIntervalMonths: fc.intervalMonths,
        forecastMonthlyGrowthPercent: fc.monthlyGrowthPercent,
        priceGross:
          t.priceGross && t.priceGross > 0
            ? t.priceGross
            : Math.round(
                (Number(t.priceNetOfTax) || 0) *
                  (1 + (t.taxRatePercent ?? defaultTaxRate) / 100) *
                  100
              ) / 100,
      };
    });
  };

  // Tier Mutation Helpers
  const handleSelectVehicle = (nextVehicle: RevenueModelVehicle) => {
    setVehicle(nextVehicle);
    setTiers((prev) => {
      if (
        prev.length === 1 &&
        !prev[0].name.trim() &&
        (Number(prev[0].priceNetOfTax) || 0) === 0
      ) {
        return [
          {
            ...prev[0],
            billingFrequency: defaultCadenceForVehicle(nextVehicle),
          },
        ];
      }
      return prev;
    });
  };

  const handleUpdateTierPrice = (idx: number, rawDisplayVal: string) => {
    const parsed =
      rawDisplayVal === '' ? 0 : Math.max(0, Number(rawDisplayVal) || 0);
    setTiers((prev) =>
      prev.map((row, j) => {
        if (j !== idx) return row;
        const vat = row.taxRatePercent ?? defaultTaxRate;
        if (pricesIncludeVat && vat > 0) {
          const net = Math.round((parsed / (1 + vat / 100)) * 100) / 100;
          return { ...row, priceGross: parsed, priceNetOfTax: net };
        }
        const gross = Math.round(parsed * (1 + vat / 100) * 100) / 100;
        return { ...row, priceNetOfTax: parsed, priceGross: gross };
      })
    );
  };

  const handleAddTier = () => {
    if (tiers.length >= 6) return;
    const newId = `tier-${Date.now().toString(36)}`;
    setTiers((prev) => [
      ...prev,
      {
        id: newId,
        name: '',
        targetPersona: '',
        priceNetOfTax: 0,
        priceGross: 0,
        taxRatePercent: defaultTaxRate,
        billingFrequency: defaultCadenceForVehicle(vehicle),
        salesMixPercent: 0,
        deliverablesSummary: '',
        isRecommendedDefault: false,
        forecastStartMonth: 1,
        forecastStartCount: 2,
        forecastIntervalMonths: 1,
        forecastMonthlyGrowthPercent: 8,
      },
    ]);
  };

  const handleRemoveTier = (idx: number) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, j) => j !== idx));
  };

  const handleSeedThreeTiers = () => {
    const cad = defaultCadenceForVehicle(vehicle);
    const isSub = cad === 'MONTHLY';
    const base = validatedSurveySpend || 0;
    const makeRow = (
      id: string,
      name: string,
      mult: number,
      startCount: number,
      growth: number,
      rec: boolean
    ): PricingTierItem => {
      const net = base > 0 ? Math.max(1, Math.round(base * mult)) : 0;
      const gross = Math.round(net * (1 + defaultTaxRate / 100) * 100) / 100;
      return {
        id,
        name,
        targetPersona: '',
        priceNetOfTax: net,
        priceGross: gross,
        taxRatePercent: defaultTaxRate,
        billingFrequency: cad,
        salesMixPercent: 33,
        deliverablesSummary: '',
        isRecommendedDefault: rec,
        forecastStartMonth: 1,
        forecastStartCount: startCount,
        forecastIntervalMonths: 1,
        forecastMonthlyGrowthPercent: growth,
      };
    };
    setTiers([
      makeRow('tier-starter', isSub ? 'Starter' : 'Entry option', 0.7, 5, 10, false),
      makeRow('tier-core', isSub ? 'Core' : 'Main package', 1, 3, 10, true),
      makeRow('tier-pro', isSub ? 'Pro / Team' : 'Premium bundle', 1.8, 1, 8, false),
    ]);
  };

  // Persistence Helpers
  const persistPricesStep = async (overrideTiers?: PricingTierItem[]) => {
    if (isVaultReadonly) return;
    const cleanTiers = buildCleanTiersForSave(overrideTiers || tiers);
    const offeringStruct: ProductOfferingStructure =
      cleanTiers.length > 1 ? 'MULTI_OFFERING_TIERS' : 'SINGLE_OFFERING';

    const blended = computeModuleHBlendedPricing(
      {
        step1RevenueModel: {
          revenueModelVehicle: vehicle,
          otherRevenueModelText: otherVehicle,
          offeringStructure: offeringStruct,
          valueMetric: 'per customer',
          billingCadenceDefault:
            defaultCadenceForVehicle(vehicle) === 'MONTHLY'
              ? 'MONTHLY'
              : 'ONE_OFF',
          offeringRangeSummary: '',
          selectedCurrency: currency,
        },
        step2PricingTiers: {
          tiers: cleanTiers,
          blendedAveragePriceNet: 0,
          pricingStrategyNotes: '',
        },
      },
      defaultTaxRate
    );

    const s1: RevenueModelStep1Data = {
      revenueModelVehicle: vehicle,
      otherRevenueModelText: otherVehicle,
      offeringStructure: offeringStruct,
      valueMetric: 'per customer',
      billingCadenceDefault:
        defaultCadenceForVehicle(vehicle) === 'MONTHLY' ? 'MONTHLY' : 'ONE_OFF',
      offeringRangeSummary: cleanTiers
        .map(
          (t) =>
            `${t.name} (${currencySym}${t.priceNetOfTax} ${formatCadenceShort(t.billingFrequency)})`
        )
        .join(' · '),
      selectedCurrency: currency,
      lastSavedAt: new Date().toISOString(),
    };

    const s2: PricingTiersStep2Data = {
      tiers: cleanTiers,
      blendedAveragePriceNet: blended.blendedOrderNetPrice,
      pricingStrategyNotes: '',
      lastSavedAt: new Date().toISOString(),
    };

    setTiers(cleanTiers);
    await onSaveStep1RevenueModel?.(s1, 20);
    await onSaveStep2PricingTiers?.(s2, 40);
    await saveModuleHStep1RevenueModelAction({
      planId: plan.id,
      revenueModel: s1,
      completionPercentage: 20,
    });
    await saveModuleHStep2PricingTiersAction({
      planId: plan.id,
      pricingTiers: s2,
      completionPercentage: 40,
    });
  };

  const persistCostsStep = async () => {
    if (isVaultReadonly) return;
    const calcUsed = baseCalc;
    const s3: BreakevenCalculatorStep3Data = {
      selectedSimulationYear:
        horizonMonths === 12 ? 1 : horizonMonths === 24 ? 2 : 3,
      activePriceSlider: Number(calcUsed.blendedAvgPrice.toFixed(2)),
      activeCustomerSlider: Math.max(1, calcUsed.m12Units),
      frictionCosts: {
        paymentGatewayPercent: calcUsed.effectiveBlendedFeePercent,
        paymentGatewayFixedCents: 0,
        directVariableCogsPerUnit: directCost,
        disputeRefundBufferPercent: 0,
        affiliateCommissionPercent: 0,
      },
      isSandboxActive: false,
      yearTargets: [1, 2, 3].map((yr) => {
        const snap = calcUsed.months[yr * 12 - 1] || calcUsed.months[11];
        const yrPayroll =
          yr === 1
            ? Math.round(payrollCost)
            : includePlannedHires && hasPlannedTeamHires
              ? Math.round(
                  teamCompSchedule.years[yr as 1 | 2 | 3]
                    ?.monthlyTotalCompensationAvg || payrollCost
                )
              : Math.round(payrollCost);
        return {
          yearNumber: yr as 1 | 2 | 3,
          monthlyPayrollBaseline: yrPayroll,
          otherFixedMonthlyOverheads: rentCost + extraFixedCost,
          customersNeededToBreakeven: calcUsed.needPerMonth,
          monthlyRevenueAtBreakeven: Math.round(
            calcUsed.needPerMonth * calcUsed.blendedAvgPrice
          ),
          monthlyPocketProfitAtTarget: Math.round(snap ? snap.profit : 0),
        };
      }),
      breakevenNarrative:
        calcUsed.breakevenMonth <= 36
          ? `Breakeven reached in Month ${calcUsed.breakevenMonth} at ${calcUsed.needPerMonth} customers/month (${currencySym}${calcUsed.margin.toFixed(2)} net margin per sale).`
          : `Current forecast reaches ${calcUsed.m12Units} customers/month by Month 12 against ${calcUsed.needPerMonth} needed for breakeven.`,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep3BreakevenCalculator?.(s3, 65);
    await saveModuleHStep3BreakevenCalculatorAction({
      planId: plan.id,
      breakevenCalculator: s3,
      completionPercentage: 65,
    });
  };

  const persistSalesStep = async () => {
    if (isVaultReadonly) return;
    // Persist updated per-tier forecast params + synced mix percentages first
    await persistPricesStep();
    await persistCostsStep();

    const s4: SalesAssumptionsStep4Data = {
      salesCycleDays:
        salesMotion === 'ENTERPRISE_RFP'
          ? 45
          : salesMotion === 'INSIDE_SALES_DEMO'
            ? 14
            : 3,
      primarySalesMotion: salesMotion,
      otherSalesMotionText: otherSalesMotion,
      expectedConversionRatePercent: conversionPct,
      expectedMonthlyChurnOrRepeatPercent:
        defaultCadenceForVehicle(vehicle) === 'MONTHLY' ? 5 : 25,
      teamMonthlyCapacityCap: capacityCap,
      capacityFeasibilityStatus:
        capacityCap >= baseCalc.needPerMonth
          ? 'CAPACITY_SURPLUS'
          : 'CAPACITY_DEFICIT',
      requiredMonthlyLeads: Math.ceil(
        baseCalc.needPerMonth / Math.max(0.01, conversionPct / 100)
      ),
      writtenAssumptionsNarrative: `Bottom-up forecast across ${tiers.length} tier(s) reaching ${baseCalc.m12Units}/mo by Month 12 at ${conversionPct}% conversion within a ${capacityCap}/mo capacity cap.`,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep4SalesAssumptions?.(s4, 85);
    await saveModuleHStep4SalesAssumptionsAction({
      planId: plan.id,
      salesAssumptions: s4,
      completionPercentage: 85,
    });
  };

  const fmtCompactMoney = (val: number) => {
    const abs = Math.abs(val);
    const sign = val < 0 ? '−' : '';
    if (abs >= 1000000) {
      return `${sign}${currencySym}${(abs / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (abs >= 1000) {
      const k = abs / 1000;
      return `${sign}${currencySym}${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
    }
    return `${sign}${currencySym}${Math.round(abs)}`;
  };

  /* =========================================================
     OPTION 5: LAYERED STREAM RIBBON + INTERACTIVE SCRUBBER
     ========================================================= */
  const renderCrossoverChart = (
    r: ReturnType<typeof computeBottomUpForecast>,
    activeInspectMonth?: number
  ) => {
    const W = 520;
    const H = 236;
    const L = 48;
    const R = 14;
    const T = 18;
    const B = 26;
    const N = horizonMonths;

    const slice = r.months.slice(0, N);
    const maxVal = slice.reduce(
      (mx, s) => Math.max(mx, s.rev, s.out),
      Math.max(100, r.fixed * 1.15)
    );
    const maxY = maxVal * 1.14;
    const x = (m: number) => L + ((m - 1) / Math.max(1, N - 1)) * (W - L - R);
    const y = (v: number) => T + (1 - v / maxY) * (H - T - B);

    const basePts = slice.map(
      (s) => `${x(s.month).toFixed(1)},${y(s.baseRev).toFixed(1)}`
    );
    const totPts = slice.map(
      (s) => `${x(s.month).toFixed(1)},${y(s.rev).toFixed(1)}`
    );
    const outPts = slice.map(
      (s) => `${x(s.month).toFixed(1)},${y(s.out).toFixed(1)}`
    );

    const basePoly = `M${L},${H - B} L${basePts.join(' L')} L${x(N).toFixed(1)},${H - B} Z`;
    const periodicBand = `M${totPts.join(' L')} L${basePts.slice().reverse().join(' L')} Z`;

    const sm = Math.min(N, Math.max(1, activeInspectMonth ?? scrubMonth));
    const sx = x(sm);
    const scrubSnap = slice[sm - 1] || slice[0];

    const tickMonths =
      N === 12
        ? [1, 3, 6, 9, 12]
        : N === 36
          ? [1, 9, 18, 27, 36]
          : [1, 6, 12, 18, 24];
    const yFractions = [0, 0.5, 1];

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {yFractions.map((f) => {
          const val = maxY * f;
          const yPos = y(val);
          return (
            <g key={f}>
              <line
                x1={L}
                x2={W - R}
                y1={yPos}
                y2={yPos}
                stroke="#F1F3F1"
              />
              <text
                x={L - 6}
                y={yPos + 3.5}
                fontSize="10"
                fill="#94A3B8"
                textAnchor="end"
                className="num"
              >
                {fmtCompactMoney(val)}
              </text>
            </g>
          );
        })}

        {/* Lower ribbon: Everyday Passes & Recurring MRR */}
        <path d={basePoly} fill="#047857" opacity={0.18} />

        {/* Upper ribbon: Smoothed Periodic / Cohort Run-Rate */}
        {r.hasPeriodicTiers ? (
          <>
            <path d={periodicBand} fill="#10B981" opacity={0.38} />
            <polyline
              points={basePts.join(' ')}
              fill="none"
              stroke="#047857"
              strokeWidth={1.4}
              strokeDasharray="2 2"
            />
          </>
        ) : null}

        {/* Total Money In line */}
        <polyline
          points={totPts.join(' ')}
          fill="none"
          stroke="#047857"
          strokeWidth={2.5}
        />

        {/* Stepped Costs line (incl. Team hires) */}
        <polyline
          points={outPts.join(' ')}
          fill="none"
          stroke="#0F172A"
          strokeWidth={2}
        />

        {/* Interactive Scrubber Vertical Line & Dots */}
        {r.hasPrices && scrubSnap ? (
          <>
            <line
              x1={sx}
              x2={sx}
              y1={T}
              y2={H - B}
              stroke="#047857"
              strokeWidth={1.25}
              opacity={0.75}
            />
            <circle
              cx={sx}
              cy={y(scrubSnap.rev)}
              r={4.5}
              fill="#047857"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
            <circle
              cx={sx}
              cy={y(scrubSnap.out)}
              r={4}
              fill="#0F172A"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          </>
        ) : null}

        {tickMonths.map((m, idx) => (
          <text
            key={m}
            x={x(m)}
            y={H - 7}
            fontSize="10.5"
            fill="#94A3B8"
            textAnchor={
              idx === 0
                ? 'start'
                : idx === tickMonths.length - 1
                  ? 'end'
                  : 'middle'
            }
            className="num"
          >
            M{m}
          </text>
        ))}
      </svg>
    );
  };

  const renderBreakevenRightPanel = (
    calcObj = baseCalc,
    isSandboxMode = false
  ) => {
    if (!calcObj.hasPrices || calcObj.blendedAvgPrice <= 0) {
      return (
        <div>
          <div className="text-sm text-slate-500">Live breakeven preview</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Enter your first price
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            As soon as you type a price on the left, your breakeven month,
            stream ribbon, and monthly pocket profit cascade here automatically.
          </p>
          <div className="mt-8 rounded-2xl border border-line bg-white p-5 opacity-60">
            {renderCrossoverChart(calcObj, 12)}
            <div className="mt-3 flex gap-5 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-emerald-700" />
                Money in
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-slate-900" />
                Costs
              </span>
            </div>
          </div>
        </div>
      );
    }

    const safeScrub = Math.min(horizonMonths, Math.max(1, scrubMonth));
    const inspectSnap = calcObj.months[safeScrub - 1] || calcObj.months[0];
    const horizonEndSnap =
      calcObj.months[horizonMonths - 1] || calcObj.months[23];

    const warnings: string[] = [];
    if (
      calcObj.hireDipMonth !== null &&
      calcObj.hireDipMonth <= horizonMonths
    ) {
      warnings.push(
        `A scheduled Team hire in Month ${calcObj.hireDipMonth} pushes monthly costs back above revenue — check cash buffer or ramp.`
      );
    }
    if (
      calcObj.capacityHitMonth !== null &&
      calcObj.capacityHitMonth <= horizonMonths
    ) {
      warnings.push(
        `Your growth curve hits your ${capacityCap}/mo capacity ceiling in Month ${calcObj.capacityHitMonth}.`
      );
    }
    if (calcObj.marginPct < 40) {
      warnings.push(
        `You only keep ${calcObj.marginPct}% per sale after direct costs & channel fees.`
      );
    }
    if ((plan.moduleCData?.surveys?.[0]?.responses?.length || 0) < 20) {
      warnings.push(
        'Fewer than 20 customer survey responses collected to verify this price.'
      );
    }

    const periodicTotalMonthlyAvg = Math.round(inspectSnap.periodicRev);

    return (
      <div>
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-500">
            {calcObj.hireDipMonth ? 'Initial breakeven in' : 'Sustained breakeven in'}
          </div>
          <div className="flex rounded-xl border border-line bg-white p-1 text-xs">
            {([12, 24, 36] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setHorizonMonths(m);
                  if (scrubMonth > m) setScrubMonth(m);
                }}
                className={`rounded-lg px-2.5 py-1 font-medium ${
                  horizonMonths === m
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500'
                }`}
              >
                {m / 12}Y
              </button>
            ))}
          </div>
        </div>

        <div className="num mt-1 text-5xl font-semibold tracking-tight text-slate-900">
          {calcObj.breakevenMonth > 36
            ? 'Not in 3 years'
            : `Month ${calcObj.breakevenMonth}`}
        </div>
        <div className="mt-1 text-sm text-slate-500">
          {calcObj.hasPeriodicTiers
            ? `Includes smoothed ${formatPlanCurrency(periodicTotalMonthlyAvg, currency)}/mo from periodic deals${includePlannedHires && hasPlannedTeamHires ? ' + stepped Team hires' : ''}`
            : includePlannedHires && hasPlannedTeamHires
              ? `Includes ${plannedHireCount} stepped Team ${plannedHireCount === 1 ? 'hire' : 'hires'} across Year 1–3`
              : `Average net sale ${currencySym}${calcObj.blendedAvgPrice.toFixed(2)} (${calcObj.marginPct}% kept)`}
        </div>

        {/* Option 5 Chart Card: 3 Milestone Pills + Layered Ribbon + Scrubber */}
        <div className="mt-6 rounded-2xl border border-line bg-white p-5">
          <div className="mb-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-surface px-3 py-2">
              <div className="text-[11px] text-slate-500">Breakeven</div>
              <div className="num mt-0.5 text-sm font-semibold text-slate-900">
                {calcObj.breakevenMonth > 36
                  ? '>36m'
                  : `Month ${calcObj.breakevenMonth}`}
              </div>
            </div>
            <div className="rounded-xl bg-surface px-3 py-2">
              <div className="text-[11px] text-slate-500">Cash trough</div>
              <div
                className={`num mt-0.5 text-sm font-semibold ${
                  calcObj.minTrough < 0 ? 'text-amber-700' : 'text-emerald-800'
                }`}
              >
                {calcObj.minTrough < 0 ? fmtCompactMoney(calcObj.minTrough) : `${currencySym}0`}
              </div>
            </div>
            <div className="rounded-xl bg-surface px-3 py-2">
              <div className="text-[11px] text-slate-500">
                M{horizonMonths} net / mo
              </div>
              <div
                className={`num mt-0.5 text-sm font-semibold ${
                  horizonEndSnap.profit >= 0
                    ? 'text-emerald-800'
                    : 'text-amber-700'
                }`}
              >
                {horizonEndSnap.profit >= 0 ? '+' : ''}
                {fmtCompactMoney(horizonEndSnap.profit)}
              </div>
            </div>
          </div>

          {renderCrossoverChart(calcObj, safeScrub)}

          {/* Legend Row */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-700/30" />
                {vehicle === 'ONE_OFF_TRANSACTION' || isPhysicalOrHardware
                  ? 'Direct & repeat sales'
                  : 'Passes & MRR'}
              </span>
              {calcObj.hasPeriodicTiers ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/55" />
                  {isPhysicalOrHardware
                    ? 'Wholesale / batch band'
                    : 'Cohort / periodic band'}
                </span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-slate-900" />
                Costs
              </span>
            </div>
            <span className="num text-[11px] font-medium text-slate-700">
              M{safeScrub}: {fmtCompactMoney(inspectSnap.rev)} in ·{' '}
              {fmtCompactMoney(inspectSnap.out)} out
            </span>
          </div>

          {/* Interactive Month Scrubber */}
          <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3 text-xs">
            <span className="num shrink-0 font-semibold text-slate-800">
              Inspect M{safeScrub}
            </span>
            <input
              type="range"
              aria-label="Inspect forecast month"
              min={1}
              max={horizonMonths}
              step={1}
              value={safeScrub}
              onChange={(e) => setScrubMonth(Number(e.target.value))}
              className="fc-range flex-1"
            />
            <span
              className={`num shrink-0 font-semibold ${
                inspectSnap.profit >= 0 ? 'text-emerald-800' : 'text-amber-700'
              }`}
            >
              {inspectSnap.profit >= 0 ? '+' : ''}
              {fmtCompactMoney(inspectSnap.profit)} net
            </span>
          </div>
        </div>

        {/* 3 Live Month KPI Cards (Synced to Scrubber Month) */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">M{safeScrub} revenue</div>
            <div className="num mt-1 text-xl font-semibold text-slate-900">
              {fmtCompactMoney(inspectSnap.rev)}
            </div>
            <div className="text-[11px] text-slate-400">
              {calcObj.hasPeriodicTiers ? 'smoothed / mo' : 'per month'}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">M{safeScrub} costs</div>
            <div className="num mt-1 text-xl font-semibold text-slate-900">
              {fmtCompactMoney(inspectSnap.out)}
            </div>
            <div className="text-[11px] text-slate-400">
              {includePlannedHires && hasPlannedTeamHires
                ? 'incl. Team hires'
                : 'fixed + unit'}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">
              M{safeScrub} pocket profit
            </div>
            <div
              className={`num mt-1 text-xl font-semibold ${
                inspectSnap.profit >= 0 ? 'text-emerald-800' : 'text-amber-700'
              }`}
            >
              {inspectSnap.profit >= 0 ? '+' : ''}
              {fmtCompactMoney(inspectSnap.profit)}
            </div>
            <div className="text-[11px] text-slate-400">per month</div>
          </div>
        </div>

        {/* Live Month Run-Rate Breakdown by Tier (Synced to Scrubber Month) */}
        <div className="mt-3 rounded-2xl border border-line bg-white px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Month {safeScrub} monthly run-rate by tier</span>
            <span className="num font-medium text-slate-700">
              {fmtCompactMoney(inspectSnap.rev)} / mo
            </span>
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {calcObj.tierBreakdown.map((tb, idx) => {
              const tierUnitsM = inspectSnap.perTierUnits[idx] || 0;
              const tierRevM = inspectSnap.perTierRev[idx] || 0;
              const isPeriodic = tb.intervalMonths > 1;
              const isRec =
                tb.billingFrequency === 'MONTHLY' ||
                tb.billingFrequency === 'QUARTERLY' ||
                tb.billingFrequency === 'ANNUAL';
              const notStartedYet = safeScrub < tb.startMonth;
              const volumeLabel = notStartedYet
                ? `starts M${tb.startMonth}`
                : isPeriodic
                  ? `${Math.round(tierUnitsM * tb.intervalMonths)} ${formatIntervalLabel(tb.intervalMonths)}`
                  : `${Math.round(tierUnitsM)}${isRec ? ' active' : '/mo'}`;

              return (
                <div
                  key={tb.id}
                  className="flex items-center justify-between gap-3 py-2 text-sm first:pt-1 last:pb-0"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-slate-800">
                      {tb.name}
                    </span>
                    <span
                      className={`num ml-2 text-xs ${
                        isPeriodic && !notStartedYet
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                      }`}
                    >
                      ({volumeLabel})
                    </span>
                  </div>
                  <div
                    className={`num shrink-0 text-right font-semibold ${
                      isPeriodic && tierRevM > 0
                        ? 'text-emerald-800'
                        : 'text-slate-900'
                    }`}
                  >
                    {fmtCompactMoney(tierRevM)}
                    <span className="text-xs font-normal text-slate-400">
                      {isPeriodic ? '/mo avg' : '/mo'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Collapsible transparent formula breakdown for Month safeScrub */}
        {(() => {
          const feeRate = calcObj.effectiveBlendedFeePercent;
          const directSource =
            existingS3?.frictionCosts?.directVariableCogsPerUnit !== undefined
              ? 'From Costs'
              : moduleECosts.unitOrderFulfillmentCost > 0
                ? 'From Operations'
                : 'Estimate';
          const payrollSource =
            includePlannedHires && hasPlannedTeamHires
              ? 'From Team (incl. hires)'
              : moduleFMonthlyPayroll > 0
                ? 'From Team'
                : existingS3?.yearTargets?.[0]?.monthlyPayrollBaseline !==
                    undefined
                  ? 'Saved in Costs'
                  : 'Estimate';
          const rentSource =
            moduleECosts.monthlyPremisesCost > 0
              ? 'From Operations'
              : existingS3?.yearTargets?.[0]?.otherFixedMonthlyOverheads !==
                  undefined
                ? 'Saved in Costs'
                : 'Estimate';
          const extraSource =
            moduleDMonthlyToolCost > 0
              ? 'From Product'
              : existingS3?.yearTargets?.[0]?.otherFixedMonthlyOverheads !==
                  undefined
                ? 'Saved in Costs'
                : 'Estimate';

          return (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setMathOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-white/70 hover:text-slate-800"
              >
                <span>How Month {safeScrub} is calculated</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    mathOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {mathOpen ? (
                <div className="mt-1.5 divide-y divide-slate-100 rounded-2xl border border-line bg-white px-4 py-1 text-xs">
                  {/* 1. Revenue & Variable Costs */}
                  <div className="py-3">
                    <div className="flex items-center justify-between font-medium text-slate-800">
                      <span>Month {safeScrub} gross margin</span>
                      <span className="num">
                        {formatPlanCurrency(
                          Math.round(inspectSnap.rev - inspectSnap.varCost),
                          currency
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1 text-slate-500">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Total revenue{' '}
                          <span className="text-slate-400">
                            · {isSandboxMode ? 'Sandbox test' : 'From your tiers'}
                          </span>
                        </span>
                        <span className="num text-slate-700">
                          {formatPlanCurrency(Math.round(inspectSnap.rev), currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Channel / payment fees (~{feeRate.toFixed(1)}%)
                        </span>
                        <span className="num text-slate-700">
                          −
                          {formatPlanCurrency(
                            Math.round(inspectSnap.feeAmt),
                            currency
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Direct delivery costs{' '}
                          <span className="text-slate-400">· {directSource}</span>
                        </span>
                        <span className="num text-slate-700">
                          −
                          {formatPlanCurrency(
                            Math.round(
                              Math.max(0, inspectSnap.varCost - inspectSnap.feeAmt)
                            ),
                            currency
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Fixed Costs in Month safeScrub */}
                  <div className="py-3">
                    <div className="flex items-center justify-between font-medium text-slate-800">
                      <span>Month {safeScrub} fixed costs</span>
                      <span className="num">
                        {formatPlanCurrency(inspectSnap.fixed, currency)}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1 text-slate-500">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Payroll / drawings{' '}
                          <span className="text-slate-400">· {payrollSource}</span>
                        </span>
                        <span className="num text-slate-700">
                          {formatPlanCurrency(inspectSnap.payroll, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Rent / workspace{' '}
                          <span className="text-slate-400">· {rentSource}</span>
                        </span>
                        <span className="num text-slate-700">
                          {formatPlanCurrency(rentCost, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Software &amp; overheads{' '}
                          <span className="text-slate-400">· {extraSource}</span>
                        </span>
                        <span className="num text-slate-700">
                          {formatPlanCurrency(extraFixedCost, currency)}
                        </span>
                      </div>
                      {isSandboxMode && sbFixedDelta !== 0 ? (
                        <div className="flex items-center justify-between gap-2 text-emerald-800">
                          <span>Sandbox cost adjustment</span>
                          <span className="num">
                            {sbFixedDelta >= 0 ? '+' : ''}
                            {formatPlanCurrency(sbFixedDelta, currency)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    {stepIndex !== 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          onStepChange(1);
                          setQIndex(0);
                        }}
                        className="mt-2.5 text-xs font-medium text-emerald-800 hover:underline"
                      >
                        Adjust costs →
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })()}

        {warnings.length > 0 ? (
          <>
            <button
              type="button"
              onClick={() => setFlagsOpen((v) => !v)}
              className="mt-6 flex w-full items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-amber-900">
                <AlertCircle className="h-4 w-4" />
                {warnings.length}{' '}
                {warnings.length === 1 ? 'thing' : 'things'} to check
              </span>
              <ChevronDown
                className={`h-4 w-4 text-amber-700 transition-transform ${
                  flagsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {flagsOpen ? (
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {warnings.map((w, i) => (
                  <li key={i} className="rounded-xl bg-white p-4">
                    {w}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>
    );
  };

  /* =========================================================
     STEP 3 (INDEX 3): WHAT-IF STRESS-TEST SANDBOX
     ========================================================= */
  if (stepIndex === 3) {
    const applyPreset = (p: 'BASE' | 'RAMEN' | 'WORST' | 'GROWTH') => {
      setSandboxPreset(p);
      if (p === 'BASE') {
        setSbPriceMult(1);
        setSbVolMult(1);
        setSbFixedDelta(0);
      } else if (p === 'RAMEN') {
        setSbPriceMult(1);
        setSbVolMult(0.85);
        setSbFixedDelta(-Math.round(payrollCost * 0.45));
      } else if (p === 'WORST') {
        setSbPriceMult(0.9);
        setSbVolMult(0.65);
        setSbFixedDelta(350);
      } else {
        setSbPriceMult(1.15);
        setSbVolMult(1.35);
        setSbFixedDelta(600);
      }
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="flex flex-col overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
          <FocusHeading
            title={
              <>
                Stress-test your
                <br />
                numbers safely
              </>
            }
            subtitle="Try worst-case or survival mode without overwriting your official prices."
          />

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ['BASE', 'Official plan', 'Your saved baseline'],
                ['RAMEN', 'Survival / Ramen', 'Lean founder pay, slower ramp'],
                ['WORST', 'Slow start (-35%)', 'Lower volume & price pressure'],
                ['GROWTH', 'Higher price (+15%)', 'Stronger demand & margin'],
              ] as const
            ).map(([k, l, sub]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPreset(k)}
                className={`rounded-2xl border p-4 text-left transition ${
                  sandboxPreset === k
                    ? 'border-emerald-700 bg-emerald-50'
                    : 'border-line hover:bg-surface'
                }`}
              >
                <div className="text-[15px] font-medium text-slate-900">{l}</div>
                <div className="text-xs text-slate-500">{sub}</div>
              </button>
            ))}
          </div>

          <div className="mt-8 space-y-6">
            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Test price adjustment</span>
                <span className="num font-medium">
                  {currencySym}
                  {sandboxCalc.blendedAvgPrice.toFixed(2)}{' '}
                  <span className="text-xs text-slate-400">
                    ({Math.round(sbPriceMult * 100)}%)
                  </span>
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={sbPriceMult}
                onChange={(e) => {
                  setSandboxPreset('BASE');
                  setSbPriceMult(Number(e.target.value));
                }}
                className="fc-range mt-2"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Test sales volume</span>
                <span className="num font-medium">
                  {Math.round(sbVolMult * 100)}% of forecast (
                  {sandboxCalc.m12Units}/mo by M12)
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.05}
                value={sbVolMult}
                onChange={(e) => {
                  setSandboxPreset('BASE');
                  setSbVolMult(Number(e.target.value));
                }}
                className="fc-range mt-2"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Monthly cost change</span>
                <span className="num font-medium">
                  {sbFixedDelta >= 0 ? '+' : ''}
                  {formatPlanCurrency(sbFixedDelta, currency)}
                </span>
              </div>
              <input
                type="range"
                min={-2500}
                max={2500}
                step={100}
                value={sbFixedDelta}
                onChange={(e) => {
                  setSandboxPreset('BASE');
                  setSbFixedDelta(Number(e.target.value));
                }}
                className="fc-range mt-2"
              />
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={isVaultReadonly || !baseCalc.hasPrices}
              onClick={async () => {
                const scaledTiers = tiers.map((t, i) => {
                  const nextNet = Math.max(
                    0,
                    Number(
                      ((Number(t.priceNetOfTax) || 0) * sbPriceMult).toFixed(2)
                    )
                  );
                  const vat = t.taxRatePercent ?? defaultTaxRate;
                  const nextGross =
                    Math.round(nextNet * (1 + vat / 100) * 100) / 100;
                  const fc = getTierForecastParams(t, i, tiers.length);
                  const nextStartCount = Math.max(
                    0,
                    Number((fc.startCount * sbVolMult).toFixed(1))
                  );
                  return {
                    ...t,
                    priceNetOfTax: nextNet,
                    priceGross: nextGross,
                    forecastStartCount: nextStartCount,
                  };
                });
                const nextExtra = Math.max(0, extraFixedCost + sbFixedDelta);
                setTiers(scaledTiers);
                setExtraFixedCost(nextExtra);
                applyPreset('BASE');
                await persistPricesStep(scaledTiers);
                await persistCostsStep();
              }}
              className="flex items-center gap-2 rounded-xl border border-line px-4 py-3 text-sm font-medium text-slate-800 hover:bg-surface disabled:opacity-50"
            >
              <RotateCw className="h-4 w-4 text-emerald-700" />
              Apply sandbox to my prices &amp; plan
            </button>

            <button
              type="button"
              onClick={() => onStepChange(4)}
              className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Next: Blind spots
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-10 scroll-thin">
          {renderBreakevenRightPanel(sandboxCalc, true)}
        </aside>
      </div>
    );
  }

  /* =========================================================
     STEPS 4 & 5: BLIND SPOTS (INDEX 4) & FULL PRICING BRIEF (INDEX 5)
     ========================================================= */
  if (stepIndex === 4 || stepIndex === 5) {
    const isRecurringModel =
      vehicle === 'SUBSCRIPTION_RECURRING' ||
      vehicle === 'HARDWARE_PLUS_PLAN' ||
      tiers.some(
        (t) =>
          t.billingFrequency === 'MONTHLY' ||
          t.billingFrequency === 'QUARTERLY' ||
          t.billingFrequency === 'ANNUAL'
      );
    const annualizedCustomerNet = isRecurringModel
      ? Math.round(baseCalc.blendedAvgPrice * 12)
      : Math.round(baseCalc.blendedAvgPrice);

    const bsCards: FocusBlindSpotCard[] = [
      {
        id: 'h-be',
        tag: 'Runway',
        title:
          baseCalc.breakevenMonth > 36
            ? 'Current prices and growth do not reach breakeven within 36 months'
            : baseCalc.breakevenMonth > 18
              ? `Month ${baseCalc.breakevenMonth} breakeven needs strong cash buffer`
              : `Month ${baseCalc.breakevenMonth} breakeven assumes steady monthly growth`,
        description:
          selectedCountry === 'IE' || selectedCountry === 'GB'
            ? 'Grant panels test what happens if sales take twice as long to ramp in the first 6 months.'
            : 'Investors and lenders test what happens if sales take twice as long to ramp in the first 6 months.',
        onFixNow: () => onStepChange(3),
      },
      {
        id: 'h-margin',
        tag: 'Margin',
        title: `You keep ${currencySym}${baseCalc.margin.toFixed(2)} (${baseCalc.marginPct}%) on each ${currencySym}${baseCalc.blendedAvgPrice.toFixed(2)} average sale`,
        description: isPhysicalOrHardware
          ? 'Make sure raw materials + 20%–25% wastage, consumables, packaging, courier postage, card/marketplace fees, and your own maker hours are covered.'
          : 'Make sure card fees, refunds, software/cloud usage, and delivery are all inside your unit cost.',
        onFixNow: () => onStepChange(1),
      },
      {
        id: 'h-cap',
        tag: 'Capacity',
        title:
          baseCalc.capacityHitMonth !== null
            ? `Your forecast hits your ${capacityCap}/mo capacity limit in Month ${baseCalc.capacityHitMonth}`
            : `Check that ${baseCalc.needPerMonth} sales/month fits your ${capacityCap}/mo capacity`,
        description:
          'If founder delivery maxes out before breakeven, raise your price or add a higher-ticket package.',
        onFixNow: () => {
          onStepChange(2);
          setQIndex(1);
        },
      },
    ];

    if (
      moduleBAnnualSpend > 0 &&
      annualizedCustomerNet > 0 &&
      Math.abs(annualizedCustomerNet - moduleBAnnualSpend) /
        Math.max(1, moduleBAnnualSpend) >
        0.4
    ) {
      bsCards.push({
        id: 'h-som-sync',
        tag: 'Alignment',
        title: `Your annual value (${currencySym}${annualizedCustomerNet}/yr) differs from Market Sizing (${currencySym}${moduleBAnnualSpend}/yr)`,
        description:
          'Assessors cross-check your Pricing tiers against the annual spend per customer used in your TAM/SAM/SOM calculation.',
        onFixNow: () => {
          onStepChange(0);
          setQIndex(1);
        },
      });
    }

    if (stepIndex === 4) {
      const buildStep5BriefPayload = (
        decisionsMap: Record<string, BlindSpotTriageDecision>
      ) => {
        const bsItems: BlindSpotItem[] = bsCards.map((c) => ({
          id: c.id,
          category: c.tag,
          title: c.title,
          severity: 'WARNING',
          explanation: c.description,
          suggestedAction: 'Reviewed in Pricing Focus Canvas.',
        }));
        const s5: RevenueBlindSpotAuditStep5Data = {
          blindSpots: bsItems,
          blindSpotDecisions: decisionsMap,
          revenueReadinessConfidence: 'READY_FOR_COMMERCIAL_LAUNCH',
          executiveCommercialSummaryNarrative: `${plan.title} breaks even in Month ${baseCalc.breakevenMonth} at ${baseCalc.needPerMonth} monthly sales (${currencySym}${baseCalc.blendedAvgPrice.toFixed(2)} average net sale, ${baseCalc.marginPct}% net contribution).`,
          lastSavedAt: new Date().toISOString(),
        };
        return { s5, bsItems };
      };

      return (
        <BlindSpotTriageDeck
          cards={bsCards}
          decisions={bsDecisions}
          onDecide={(id, dec) => {
            const next = { ...bsDecisions, [id]: dec };
            setBsDecisions(next);
            if (!isVaultReadonly) {
              const { s5, bsItems } = buildStep5BriefPayload(next);
              void onSaveStep5RevenueBrief?.(s5, bsItems, 95);
              void saveModuleHStep5RevenueBriefAction({
                planId: plan.id,
                revenueBrief: s5,
                thingsToConsider: bsItems,
                completionPercentage: 95,
              });
            }
          }}
          onParkQuestion={onParkOpenQuestion}
          onContinueToBrief={async () => {
            if (!isVaultReadonly) {
              // Flush earlier steps too so topbar-pill navigation never leaves step3/step4 unsaved
              await persistPricesStep();
              await persistCostsStep();
              await persistSalesStep();
              const { s5, bsItems } = buildStep5BriefPayload(bsDecisions);
              await onSaveStep5RevenueBrief?.(s5, bsItems, 100);
              await saveModuleHStep5RevenueBriefAction({
                planId: plan.id,
                revenueBrief: s5,
                thingsToConsider: bsItems,
                completionPercentage: 100,
              });
            }
            onStepChange(5);
          }}
          disabled={isVaultReadonly}
        />
      );
    }

    // STEP 5: FULL PRICING & UNIT ECONOMICS BRIEF (Displays everything captured in Module H)
    const displayTiers = buildCleanTiersForSave(tiers);
    const vehicleLabelMap: Record<RevenueModelVehicle, string> = {
      SUBSCRIPTION_RECURRING: 'Recurring membership / SaaS',
      ONE_OFF_TRANSACTION: 'Per order or pass',
      SERVICE_PROJECT_HOURLY: 'Fixed package / retainer',
      USAGE_BASED_METERED: 'Usage or metered',
      MARKETPLACE_COMMISSION: 'Commission % per booking',
      HARDWARE_PLUS_PLAN: 'Device + monthly plan',
      OTHER: otherVehicle.trim() || 'Custom revenue model',
    };
    const salesMotionLabelMap: Record<
      SalesAssumptionsStep4Data['primarySalesMotion'],
      string
    > = {
      SELF_SERVE_WEB: 'Book or buy online directly',
      INSIDE_SALES_DEMO: 'Quick call or demo first',
      RETAIL_MARKETPLACE: 'Walk-in or marketplace',
      ENTERPRISE_RFP: 'B2B proposal / contract',
      OTHER: otherSalesMotion.trim() || 'Custom sales motion',
    };
    const requiredMonthlyLeads = Math.ceil(
      baseCalc.needPerMonth / Math.max(0.01, conversionPct / 100)
    );
    const beDate = new Date();
    beDate.setMonth(beDate.getMonth() + baseCalc.breakevenMonth);
    const beDateText =
      baseCalc.breakevenMonth > 36
        ? 'Beyond 36 months'
        : `${FULL_MONTHS[beDate.getMonth()]} ${beDate.getFullYear()}`;
    const vatSummaryText =
      defaultTaxRate > 0
        ? `Excl. VAT (${defaultTaxRate}% VAT added at checkout)`
        : selectedCountry === 'IE' || selectedCountry === 'GB'
          ? 'Not VAT-registered (0% VAT)'
          : 'Sales tax excluded (0%)';

    const buildBriefMarkdown = () => {
      const lines = [
        `# ${plan.title} — Pricing & Unit Economics Brief`,
        '',
        `## Summary`,
        `- Revenue model: ${vehicleLabelMap[vehicle]}`,
        `- VAT treatment: ${vatSummaryText}`,
        `- Breakeven: ${baseCalc.breakevenMonth > 36 ? 'Beyond 36 months' : `Month ${baseCalc.breakevenMonth} (${beDateText})`}`,
        `- Customers at breakeven: ${baseCalc.needPerMonth} / month`,
        `- Average net sale: ${currencySym}${baseCalc.blendedAvgPrice.toFixed(2)}`,
        `- Kept per sale: ${currencySym}${baseCalc.margin.toFixed(2)} (${baseCalc.marginPct}%)`,
        '',
        `## Prices & Channels`,
        ...displayTiers.map((t, i) => {
          const fc = getTierForecastParams(t, i, displayTiers.length);
          const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
          return `- ${t.name}: ${currencySym}${t.priceNetOfTax} ${formatCadenceShort(t.billingFrequency)} · Sold via ${ch.label} (${ch.feePercent}% fee) · Start M${fc.startMonth} (${fc.startCount} ${formatIntervalLabel(fc.intervalMonths)}, +${fc.monthlyGrowthPercent}%/mo)`;
        }),
        '',
        `## Costs`,
        `- Direct delivery cost per sale: ${currencySym}${directCost.toFixed(2)}`,
        `- Weighted channel / payment fee: ${baseCalc.effectiveBlendedFeePercent.toFixed(1)}% (${currencySym}${baseCalc.weightedFeeAmt.toFixed(2)}/sale)`,
        `- Payroll / drawings: ${formatPlanCurrency(payrollCost, currency)}/mo`,
        `- Rent / workspace: ${formatPlanCurrency(rentCost, currency)}/mo`,
        `- Software & overheads: ${formatPlanCurrency(extraFixedCost, currency)}/mo`,
        `- Total monthly fixed costs: ${formatPlanCurrency(baseCalc.fixed, currency)}/mo`,
        '',
        `## Sales & Capacity`,
        `- Projected volume: ${baseCalc.m12Units}/mo by Month 12 · ${baseCalc.m24Units}/mo by Month 24`,
        `- Monthly capacity ceiling: ${capacityCap}/mo${baseCalc.capacityHitMonth ? ` (hit in M${baseCalc.capacityHitMonth})` : ''}`,
        `- Sales motion: ${salesMotionLabelMap[salesMotion]}`,
        `- Conversion rate: ${conversionPct}% (needs ~${requiredMonthlyLeads} leads/mo for breakeven)`,
      ];
      return lines.join('\n');
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pricing &amp; Unit Economics brief
            </div>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title} — pricing &amp; pocket profit
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {vehicleLabelMap[vehicle]} · {vatSummaryText}
            </p>

            {/* Headline KPI Strip */}
            <div className="avoid-break-inside mt-7 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-emerald-50 p-4">
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {baseCalc.breakevenMonth > 36
                    ? '>36m'
                    : `M${baseCalc.breakevenMonth}`}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Breakeven</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {beDateText}
                </div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {baseCalc.needPerMonth}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Customers / mo
                </div>
                <div className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                  {baseCalc.m12Units}/mo by M12
                </div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {baseCalc.marginPct}%
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Net margin</div>
                <div className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                  {currencySym}
                  {baseCalc.margin.toFixed(2)} / sale
                </div>
              </div>
            </div>

            {/* 1. Prices & Channels */}
            <section className="mt-8 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                1 · Prices &amp; channels
              </h2>
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {displayTiers.map((t) => {
                  const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
                  const freq = t.billingFrequency || 'ONE_OFF';
                  const net = Number(t.priceNetOfTax) || 0;
                  const monthlyNet =
                    freq === 'ANNUAL'
                      ? net / 12
                      : freq === 'QUARTERLY'
                        ? net / 3
                        : net;
                  const kept = Math.max(
                    0,
                    monthlyNet - (directCost + monthlyNet * (ch.feePercent / 100))
                  );
                  return (
                    <div
                      key={t.id}
                      className="avoid-break-inside flex items-start justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900">
                          {t.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {ch.label} ·{' '}
                          <span className="tabular-nums">
                            {ch.feePercent}%
                          </span>{' '}
                          fee · keeps{' '}
                          <span className="tabular-nums font-medium text-slate-700">
                            {currencySym}
                            {kept.toFixed(2)}
                          </span>
                          {freq === 'ANNUAL' || freq === 'QUARTERLY'
                            ? '/mo'
                            : ''}
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 font-semibold text-slate-900">
                        {currencySym}
                        {net.toLocaleString('en-IE', {
                          maximumFractionDigits: 2,
                        })}{' '}
                        <span className="font-normal text-slate-400">
                          {formatCadenceShort(t.billingFrequency)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Unit & Monthly Fixed Costs */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                2 · Costs
              </h2>
              <div className="mt-3 space-y-2.5 text-sm">
                {[
                  [
                    'Direct cost per sale',
                    `${currencySym}${directCost.toFixed(2)}`,
                  ],
                  [
                    'Weighted channel fee',
                    `${baseCalc.effectiveBlendedFeePercent.toFixed(1)}% (${currencySym}${baseCalc.weightedFeeAmt.toFixed(2)} / sale)`,
                  ],
                  [
                    'Payroll / founder drawings',
                    `${formatPlanCurrency(payrollCost, currency)} / mo`,
                  ],
                  [
                    'Rent / workspace',
                    `${formatPlanCurrency(rentCost, currency)} / mo`,
                  ],
                  [
                    'Software & overheads',
                    `${formatPlanCurrency(extraFixedCost, currency)} / mo`,
                  ],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="avoid-break-inside flex items-center justify-between gap-4"
                  >
                    <span className="text-slate-500">{label}</span>
                    <span className="tabular-nums text-slate-800">{val}</span>
                  </div>
                ))}
                <div className="avoid-break-inside flex items-center justify-between gap-4 border-t border-slate-100 pt-2.5 font-semibold text-slate-900">
                  <span>
                    {includePlannedHires && hasPlannedTeamHires
                      ? 'Monthly fixed costs (Month 1 → Y2 → Y3)'
                      : 'Total monthly fixed costs'}
                  </span>
                  <span className="tabular-nums text-right">
                    {includePlannedHires && hasPlannedTeamHires
                      ? `${formatPlanCurrency(baseCalc.m1Fixed, currency)} → ${formatPlanCurrency(baseCalc.y2Fixed, currency)} → ${formatPlanCurrency(baseCalc.y3Fixed, currency)}`
                      : `${formatPlanCurrency(baseCalc.fixed, currency)} / mo`}
                  </span>
                </div>
              </div>
            </section>

            {/* 3. Sales Growth, Motion & Capacity */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                3 · Sales forecast &amp; capacity
              </h2>
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {displayTiers.map((t, i) => {
                  const fc = getTierForecastParams(t, i, displayTiers.length);
                  const freq = t.billingFrequency || 'ONE_OFF';
                  const isRec =
                    freq === 'MONTHLY' ||
                    freq === 'QUARTERLY' ||
                    freq === 'ANNUAL';
                  const calcIdx = baseCalc.tierBreakdown.findIndex(
                    (tb) => tb.id === t.id
                  );
                  const m12 =
                    calcIdx >= 0 && baseCalc.months[11]
                      ? baseCalc.months[11].perTierUnits[calcIdx] || 0
                      : 0;
                  const m24 =
                    calcIdx >= 0 && baseCalc.months[23]
                      ? baseCalc.months[23].perTierUnits[calcIdx] || 0
                      : 0;
                  return (
                    <div
                      key={t.id}
                      className="avoid-break-inside flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800">
                          {t.name}
                        </span>
                        <span className="tabular-nums ml-2 text-slate-400">
                          Start M{fc.startMonth} · {fc.startCount}{' '}
                          {formatIntervalLabel(fc.intervalMonths)}
                          {fc.monthlyGrowthPercent > 0
                            ? ` · +${fc.monthlyGrowthPercent}%/mo`
                            : ' · flat'}
                        </span>
                      </div>
                      <span className="tabular-nums text-slate-700">
                        M12: {Math.round(m12)}
                        {isRec ? ' active' : '/mo'} · M24: {Math.round(m24)}
                        {isRec ? ' active' : '/mo'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 space-y-2 text-sm">
                {[
                  ['Sales motion', salesMotionLabelMap[salesMotion]],
                  [
                    'Lead-to-sale conversion',
                    `${conversionPct}% (≈ ${requiredMonthlyLeads} leads / mo for breakeven)`,
                  ],
                  [
                    'Monthly capacity ceiling',
                    baseCalc.capacityHitMonth
                      ? `${capacityCap} / mo (reached in Month ${baseCalc.capacityHitMonth})`
                      : `${capacityCap} / mo`,
                  ],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="avoid-break-inside flex items-center justify-between gap-4"
                  >
                    <span className="text-slate-500">{label}</span>
                    <span className="tabular-nums text-right text-slate-800">
                      {val}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. Breakeven Trajectory Curve */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  4 · Breakeven trajectory ({horizonMonths / 12}Y)
                </h2>
                <span className="text-xs text-slate-500">
                  Avg net sale:{' '}
                  <span className="tabular-nums font-medium text-slate-700">
                    {currencySym}
                    {baseCalc.blendedAvgPrice.toFixed(2)}
                  </span>
                </span>
              </div>
              <div className="avoid-break-inside mt-3 rounded-xl border border-slate-100 p-3">
                {renderCrossoverChart(baseCalc)}
              </div>
            </section>

            {/* 5. Blind Spots Reviewed */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                5 · Things to consider
              </h2>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
                {bsCards.map((card) => (
                  <li
                    key={card.id}
                    className="avoid-break-inside rounded-xl bg-surface px-3.5 py-2.5"
                  >
                    <div className="font-medium text-slate-800">
                      {card.title}
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      {card.description}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title="Your pricing brief is ready"
            subtitle="Everything here cascades automatically into Marketing, 36-Month Finance, Grants, and your Business Plan."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {['Prices', 'Costs', 'Sales', 'What-if', 'Blind spots'].map(
              (l, idx) => (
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
              )
            )}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3">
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
            onClick={onContinueToNextModule}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEPS 0, 1, 2: PRICES -> COSTS -> SALES (Per-Tier Growth!)
     ========================================================= */
  const isSingleBlankRow =
    tiers.length === 1 &&
    !tiers[0].name.trim() &&
    (Number(tiers[0].priceNetOfTax) || 0) === 0;

  const step012Groups = [
    /* STEP 0: PRICES (Money IN — Ultra-Clean, No Mix %!) */
    {
      stepLabel: 'Prices',
      nextStepLabel: 'Costs',
      save: () => persistPricesStep(),
      right: () => renderBreakevenRightPanel(baseCalc, false),
      qs: [
        () => (
          <>
            <FocusHeading title="How do customers pay you?" />
            <FocusCards<RevenueModelVehicle>
              selected={vehicle}
              onSelect={handleSelectVehicle}
              otherValue={otherVehicle}
              onOtherChange={setOtherVehicle}
              disabled={isVaultReadonly}
              options={(() => {
                const bm = getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                );
                if (bm.isPhysical) {
                  return [
                    {
                      value: 'ONE_OFF_TRANSACTION' as const,
                      label: 'Per order / per item',
                      subtitle: 'Customers pay each time they buy a product',
                      icon: <ShoppingBag className="h-5 w-5" />,
                    },
                    {
                      value: 'SERVICE_PROJECT_HOURLY' as const,
                      label: 'Wholesale / custom batch orders',
                      subtitle: 'Trade stockists, bespoke pieces, or B2B orders',
                      icon: <Briefcase className="h-5 w-5" />,
                    },
                    {
                      value: 'SUBSCRIPTION_RECURRING' as const,
                      label: 'Refill, club, or repeat box',
                      subtitle: 'Monthly or seasonal recurring deliveries',
                      icon: <Repeat className="h-5 w-5" />,
                    },
                    ...(bm.isDeepTech
                      ? [
                          {
                            value: 'HARDWARE_PLUS_PLAN' as const,
                            label: 'Device + monthly plan',
                            subtitle: 'Upfront hardware unit + recurring service',
                            icon: <Cpu className="h-5 w-5" />,
                          },
                        ]
                      : []),
                    {
                      value: 'OTHER' as const,
                      label: 'Other',
                      icon: <MoreHorizontal className="h-5 w-5" />,
                    },
                  ];
                }
                if (bm.isService) {
                  return [
                    {
                      value: 'SERVICE_PROJECT_HOURLY' as const,
                      label: 'Fixed package / retainer',
                      subtitle: 'Project fee, day rate, or monthly client contract',
                      icon: <Briefcase className="h-5 w-5" />,
                    },
                    {
                      value: 'ONE_OFF_TRANSACTION' as const,
                      label: 'Per session or booking',
                      subtitle: 'Clients pay each time they book',
                      icon: <ShoppingBag className="h-5 w-5" />,
                    },
                    {
                      value: 'SUBSCRIPTION_RECURRING' as const,
                      label: 'Ongoing membership / retainer',
                      subtitle: 'Predictable monthly or annual billing',
                      icon: <Repeat className="h-5 w-5" />,
                    },
                    {
                      value: 'OTHER' as const,
                      label: 'Other',
                      icon: <MoreHorizontal className="h-5 w-5" />,
                    },
                  ];
                }
                return [
                  {
                    value: 'SUBSCRIPTION_RECURRING' as const,
                    label: 'Recurring membership / SaaS',
                    subtitle: 'Monthly or annual billing',
                    icon: <Repeat className="h-5 w-5" />,
                  },
                  {
                    value: 'ONE_OFF_TRANSACTION' as const,
                    label: 'Per order or pass',
                    subtitle: 'Pay each time they buy',
                    icon: <ShoppingBag className="h-5 w-5" />,
                  },
                  {
                    value: 'SERVICE_PROJECT_HOURLY' as const,
                    label: 'Fixed package / retainer',
                    subtitle: 'Project or B2B contract',
                    icon: <Briefcase className="h-5 w-5" />,
                  },
                  {
                    value: 'USAGE_BASED_METERED' as const,
                    label: 'Usage or metered',
                    subtitle: 'Pay per seat, API call, or volume',
                    icon: <Gauge className="h-5 w-5" />,
                  },
                  {
                    value: 'MARKETPLACE_COMMISSION' as const,
                    label: 'Commission % per booking',
                    subtitle: 'Take-rate on transactions',
                    icon: <Percent className="h-5 w-5" />,
                  },
                  {
                    value: 'HARDWARE_PLUS_PLAN' as const,
                    label: 'Device + monthly plan',
                    subtitle: 'Upfront unit + recurring subscription',
                    icon: <Cpu className="h-5 w-5" />,
                  },
                  {
                    value: 'OTHER' as const,
                    label: 'Other',
                    icon: <MoreHorizontal className="h-5 w-5" />,
                  },
                ];
              })()}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title="Set your main prices"
              subtitle="Enter your prices once here — costs, sales growth, and your 3-year forecast all cascade from this list."
            />

            {/* Upstream read-only context signals from Market (Mod B) & Survey (Mod C) */}
            {competitorPriceHints.length > 0 || effectiveValidatedSurveySpend ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {effectiveValidatedSurveySpend ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs text-emerald-900">
                    <span>
                      Survey median:{' '}
                      <strong className="num">
                        {currencySym}
                        {effectiveValidatedSurveySpend}
                      </strong>
                    </span>
                    {!isVaultReadonly &&
                    (Number(tiers[0]?.priceNetOfTax) || 0) === 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateTierPrice(
                            0,
                            String(effectiveValidatedSurveySpend)
                          )
                        }
                        className="font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
                      >
                        Use
                      </button>
                    ) : null}
                  </span>
                ) : null}
                {competitorPriceHints.map((hint, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1 text-xs text-slate-600"
                  >
                    {hint}
                  </span>
                ))}
              </div>
            ) : null}

            {/* Clean Canonical Price Rows (Name + Price + Cadence + Quiet Channel Sub-Tag) */}
            <div className="mt-7 divide-y divide-line rounded-2xl border border-line bg-white">
              {tiers.map((t, idx) => {
                const vat = t.taxRatePercent ?? defaultTaxRate;
                const displayVal =
                  pricesIncludeVat && vat > 0
                    ? t.priceGross && t.priceGross > 0
                      ? t.priceGross
                      : Math.round(
                          (Number(t.priceNetOfTax) || 0) *
                            (1 + vat / 100) *
                            100
                        ) / 100
                    : Number(t.priceNetOfTax) || 0;
                const tierCh = inferDefaultTierChannel(t, moduleDChannelFeePercent);
                const isChannelOpen = openChannelTierId === t.id;
                const rowNet = Number(t.priceNetOfTax) || 0;
                const rowKept =
                  rowNet > 0
                    ? rowNet - (directCost + rowNet * (tierCh.feePercent / 100))
                    : 0;
                const isPresetMatch = channelPresets.some(
                  (p) => p.label.toLowerCase() === tierCh.label.toLowerCase()
                );

                return (
                  <div key={t.id} className="px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={t.name}
                        placeholder={
                          tiers.length === 1
                            ? 'Main offer (e.g. Core Plan, Standard Order)'
                            : `Option ${idx + 1} name`
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          setTiers((prev) =>
                            prev.map((row, j) =>
                              j === idx ? { ...row, name: v } : row
                            )
                          );
                        }}
                        className="min-w-[140px] flex-1 bg-transparent text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none sm:text-[15px]"
                      />

                      {/* Price Input */}
                      <span className="num flex items-center gap-1 text-base sm:text-[17px]">
                        <span className="text-slate-400">{currencySym}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={isVaultReadonly}
                          value={displayVal > 0 ? displayVal : ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleUpdateTierPrice(idx, e.target.value)
                          }
                          className="w-24 rounded-lg border border-line px-2.5 py-1.5 text-right text-base text-slate-900 placeholder:text-slate-300 outline-none focus:border-emerald-700 sm:text-[16px]"
                        />
                      </span>

                      {/* Billing Cadence Selector */}
                      <select
                        aria-label="Billing frequency"
                        disabled={isVaultReadonly}
                        value={t.billingFrequency || 'ONE_OFF'}
                        onChange={(e) => {
                          const freq = e.target
                            .value as PricingTierItem['billingFrequency'];
                          setTiers((prev) =>
                            prev.map((row, j) =>
                              j === idx ? { ...row, billingFrequency: freq } : row
                            )
                          );
                        }}
                        className="rounded-lg border border-line bg-surface px-2 py-1.5 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-xs"
                      >
                        <option value="ONE_OFF">One-off</option>
                        <option value="MONTHLY">/ month</option>
                        <option value="QUARTERLY">/ quarter</option>
                        <option value="ANNUAL">/ year</option>
                      </select>

                      {tiers.length > 1 && !isVaultReadonly ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveTier(idx)}
                          aria-label="Remove price option"
                          className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    {/* Quiet Sub-Line: Sold via Channel + Per-Tier Fee % */}
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setOpenChannelTierId((cur) =>
                            cur === t.id ? null : t.id
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-emerald-800"
                      >
                        <span className="text-slate-300">↳</span>
                        <span>Sold via</span>
                        <span className="font-medium text-slate-700">
                          {tierCh.label}
                        </span>
                        <span className="num rounded-full bg-surface px-1.5 py-0.5 text-[11px] text-slate-600">
                          {tierCh.feePercent}% fee
                        </span>
                        <ChevronDown
                          className={`h-3 w-3 text-slate-400 transition-transform ${
                            isChannelOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {rowNet > 0 ? (
                        <span className="num text-[11px] text-slate-400">
                          keeps {currencySym}
                          {Math.max(0, rowKept).toFixed(2)}
                        </span>
                      ) : null}
                    </div>

                    {/* Inline Channel & Fee Picker (Expanded on Click) */}
                    {isChannelOpen ? (
                      <div className="mt-3 rounded-xl border border-line bg-surface p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {channelPresets.map((preset) => {
                            const active =
                              tierCh.label.toLowerCase() ===
                              preset.label.toLowerCase();
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setTiers((prev) =>
                                    prev.map((row, j) =>
                                      j === idx
                                        ? {
                                            ...row,
                                            salesChannelLabel: preset.label,
                                            channelFeePercent: preset.feePercent,
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className={`rounded-full border px-2.5 py-1 text-xs transition ${
                                  active
                                    ? 'border-emerald-700 bg-emerald-700 font-medium text-white'
                                    : 'border-line bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                {preset.label}{' '}
                                <span
                                  className={`num ${
                                    active ? 'text-emerald-100' : 'text-slate-400'
                                  }`}
                                >
                                  {preset.feePercent}%
                                </span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              setTiers((prev) =>
                                prev.map((row, j) =>
                                  j === idx
                                    ? {
                                        ...row,
                                        salesChannelLabel: isPresetMatch
                                          ? 'Custom channel'
                                          : tierCh.label,
                                        channelFeePercent: tierCh.feePercent,
                                      }
                                    : row
                                )
                              );
                            }}
                            className={`rounded-full border px-2.5 py-1 text-xs transition ${
                              !isPresetMatch
                                ? 'border-emerald-700 bg-emerald-700 font-medium text-white'
                                : 'border-line bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            Other
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-2.5">
                          {!isPresetMatch ? (
                            <input
                              type="text"
                              value={t.salesChannelLabel || ''}
                              placeholder="Channel name (e.g. Trade distributor)"
                              onChange={(e) => {
                                const val = e.target.value;
                                setTiers((prev) =>
                                  prev.map((row, j) =>
                                    j === idx
                                      ? { ...row, salesChannelLabel: val }
                                      : row
                                  )
                                );
                              }}
                              className="min-w-[160px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Adjust exact fee % for this tier if needed
                            </span>
                          )}

                          <label className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span>Fee</span>
                            <input
                              type="number"
                              min={0}
                              max={90}
                              step="0.1"
                              value={tierCh.feePercent}
                              onChange={(e) => {
                                const fee = Math.min(
                                  90,
                                  Math.max(0, Number(e.target.value) || 0)
                                );
                                setTiers((prev) =>
                                  prev.map((row, j) =>
                                    j === idx
                                      ? {
                                          ...row,
                                          salesChannelLabel:
                                            row.salesChannelLabel || tierCh.label,
                                          channelFeePercent: fee,
                                        }
                                      : row
                                  )
                                );
                              }}
                              className="num w-16 rounded-lg border border-line bg-white px-2 py-1 text-right text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                            />
                            <span className="text-slate-400">%</span>
                          </label>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Action Bar Under Price Rows */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {!isVaultReadonly && tiers.length < 6 ? (
                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-surface"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-700" />
                    Add tier or option
                  </button>
                ) : null}

                {!isVaultReadonly && isSingleBlankRow ? (
                  <button
                    type="button"
                    onClick={handleSeedThreeTiers}
                    className="inline-flex items-center rounded-xl px-2.5 py-1.5 text-xs text-slate-500 hover:bg-surface hover:text-slate-800"
                  >
                    Start with 3 tiers
                  </button>
                ) : null}
              </div>

              {statutoryVatRate > 0 ? (
                <button
                  type="button"
                  onClick={() => setPricesIncludeVat((v) => !v)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  {pricesIncludeVat
                    ? `Showing gross (incl. ${defaultTaxRate}% VAT) · Switch to net`
                    : defaultTaxRate > 0
                      ? `Prices excl. VAT (${defaultTaxRate}% VAT added at checkout)`
                      : selectedCountry === 'IE' || selectedCountry === 'GB'
                        ? 'Not VAT-registered (0% VAT)'
                        : 'Sales tax excluded (0%)'}
                </button>
              ) : null}
            </div>

            <FocusHelpChips
              why="Every downstream margin, sales forecast, and 3-year revenue row reads directly from these prices — no re-entry needed."
              example={
                defaultCadenceForVehicle(vehicle) === 'MONTHLY'
                  ? `Example: Core Plan at ${currencySym}49 / month (Website 2.5%) + Team Plan at ${currencySym}129 / month (B2B Invoice 0%).`
                  : isPhysicalOrHardware
                    ? `Example: Standard Item at ${currencySym}65 one-off (Website 2.5%) + Gift Bundle at ${currencySym}85 (Craft Market 5%) + Wholesale Trade Batch at ${currencySym}48 (B2B Invoice 0%).`
                    : `Example: Core Package at ${currencySym}129 one-off (Stripe 2.5%) + Group Package at ${currencySym}1,500 one-off (B2B Invoice 0%).`
              }
              onParkQuestion={() =>
                onParkOpenQuestion(
                  '[Pricing] Test price tiers and packaging with 5 target customers before launch.'
                )
              }
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* STEP 1: COSTS (Money OUT — Locks Kept Per Sale & Monthly Fixed Costs!) */
    {
      stepLabel: 'Costs',
      nextStepLabel: 'Sales',
      save: () => persistCostsStep(),
      right: () => renderBreakevenRightPanel(baseCalc, false),
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What does each sale
                  <br />
                  cost you to deliver?
                </>
              }
              subtitle="Materials, packaging, shipping, or variable cloud / AI cost per sale."
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onStepChange(0);
                  setQIndex(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs text-slate-700 hover:bg-slate-200/70"
              >
                <Link2 className="h-3 w-3 text-emerald-700" />
                <span>
                  Avg net sale:{' '}
                  <strong className="num">
                    {currencySym}
                    {baseCalc.blendedAvgPrice.toFixed(2)}
                  </strong>{' '}
                  · Edit prices
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStepChange(0);
                  setQIndex(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-800 hover:bg-emerald-100"
              >
                + {baseCalc.effectiveBlendedFeePercent.toFixed(1)}% weighted
                channel fee · Edit per tier
              </button>
            </div>

            <FocusSlider
              value={directCost}
              min={0}
              max={Math.max(
                40,
                Math.round((baseCalc.blendedAvgPrice || 60) * 0.9)
              )}
              step={0.5}
              prefix={currencySym}
              onChange={setDirectCost}
              disabled={isVaultReadonly}
            />

            {isPhysicalOrHardware ? (
              <div className="mt-5 rounded-2xl border border-line bg-surface/70 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    Maker unit-cost &amp; own-labour check
                  </span>
                  {!isVaultReadonly ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDirectCost(
                          Math.round(
                            (makerMaterialsAndWastage +
                              makerConsumables +
                              makerPostageAndBox) *
                              100
                          ) / 100
                        )
                      }
                      className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                    >
                      Apply {currencySym}
                      {(
                        makerMaterialsAndWastage +
                        makerConsumables +
                        makerPostageAndBox
                      ).toFixed(2)}{' '}
                      material + shipping cost
                    </button>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <label className="rounded-xl border border-line bg-white p-2.5">
                    <span className="block text-[11px] text-slate-500">
                      Materials + 25% wastage
                    </span>
                    <span className="num mt-1 flex items-center gap-1 font-semibold text-slate-900">
                      <span>{currencySym}</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        disabled={isVaultReadonly}
                        value={makerMaterialsAndWastage}
                        onChange={(e) =>
                          setMakerMaterialsAndWastage(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="w-full bg-transparent text-base outline-none sm:text-xs"
                      />
                    </span>
                  </label>
                  <label className="rounded-xl border border-line bg-white p-2.5">
                    <span className="block text-[11px] text-slate-500">
                      Glue, oil &amp; abrasives
                    </span>
                    <span className="num mt-1 flex items-center gap-1 font-semibold text-slate-900">
                      <span>{currencySym}</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        disabled={isVaultReadonly}
                        value={makerConsumables}
                        onChange={(e) =>
                          setMakerConsumables(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="w-full bg-transparent text-base outline-none sm:text-xs"
                      />
                    </span>
                  </label>
                  <label className="rounded-xl border border-line bg-white p-2.5">
                    <span className="block text-[11px] text-slate-500">
                      Box &amp; parcel postage
                    </span>
                    <span className="num mt-1 flex items-center gap-1 font-semibold text-slate-900">
                      <span>{currencySym}</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        disabled={isVaultReadonly}
                        value={makerPostageAndBox}
                        onChange={(e) =>
                          setMakerPostageAndBox(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="w-full bg-transparent text-base outline-none sm:text-xs"
                      />
                    </span>
                  </label>
                  <label className="rounded-xl border border-line bg-white p-2.5">
                    <span className="block text-[11px] text-slate-500">
                      Your maker mins / unit
                    </span>
                    <span className="num mt-1 flex items-center gap-1 font-semibold text-slate-900">
                      <input
                        type="number"
                        min={1}
                        step={5}
                        disabled={isVaultReadonly}
                        value={makerMinutesPerUnit}
                        onChange={(e) =>
                          setMakerMinutesPerUnit(
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="w-full bg-transparent text-base outline-none sm:text-xs"
                      />
                      <span className="text-[11px] text-slate-400">m</span>
                    </span>
                  </label>
                </div>

                {makerMinutesPerUnit > 0 &&
                tiers.some((t) => (Number(t.priceNetOfTax) || 0) > 0) ? (
                  <div className="mt-3 space-y-1.5">
                    {tiers
                      .filter((t) => (Number(t.priceNetOfTax) || 0) > 0)
                      .map((t) => {
                        const net = Number(t.priceNetOfTax) || 0;
                        const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
                        const kept =
                          net - (directCost + net * (ch.feePercent / 100));
                        const hrs = makerMinutesPerUnit / 60;
                        const hourlyReturn = hrs > 0 ? kept / hrs : 0;
                        const belowMinWage =
                          hourlyReturn < statutoryMinWageHourly;
                        return (
                          <div
                            key={t.id}
                            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                              belowMinWage
                                ? 'border border-amber-300 bg-amber-50 text-amber-950'
                                : 'bg-white text-slate-700'
                            }`}
                          >
                            <span className="font-medium">
                              {t.name || 'Unnamed tier'} ({currencySym}
                              {net})
                            </span>
                            <span className="num">
                              keeps {currencySym}
                              {kept.toFixed(2)} ÷ {hrs.toFixed(1)}h ={' '}
                              <strong>
                                {currencySym}
                                {hourlyReturn.toFixed(2)}/hr
                              </strong>{' '}
                              {belowMinWage
                                ? `⚠ Below ${currencySym}${statutoryMinWageHourly.toFixed(2)}/hr min wage!`
                                : '✓ Covers maker time'}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                ) : null}
              </div>
            ) : null}
            <FocusHelpChips
              why="Every euro here comes straight off what you keep per sale."
              example={
                isPhysicalOrHardware
                  ? 'Physical goods often run 25%–40% of net sale price for materials, packaging, and postage.'
                  : `Pure software or digital passes often run ${currencySym}0.50–${currencySym}3.00 per user for cloud and AI usage.`
              }
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Confirm your monthly
                  <br />
                  running costs
                </>
              }
              subtitle="Pulled from Product, Operations, and Team — adjust anything that changed."
            />
            <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-white">
              {[
                [
                  'Rent / workspace',
                  rentCost,
                  setRentCost,
                  moduleECosts.monthlyPremisesCost > 0 ? 'From Operations' : '',
                ],
                [
                  'Payroll / drawings',
                  payrollCost,
                  setPayrollCost,
                  moduleFMonthlyPayroll > 0 ? 'From Team' : '',
                ],
                [
                  'Software & overheads',
                  extraFixedCost,
                  setExtraFixedCost,
                  moduleDMonthlyToolCost > 0 ? 'From Product' : '',
                ],
              ].map(([label, val, setter, tag]: any) => (
                <label
                  key={label}
                  className="flex items-center justify-between px-5 py-4"
                >
                  <span className="flex items-center gap-2 text-[15px] text-slate-900">
                    {label}
                    {tag ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">
                        {tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="num flex items-center gap-1 text-lg">
                    <span className="text-slate-300">{currencySym}</span>
                    <input
                      type="number"
                      min={0}
                      disabled={isVaultReadonly}
                      value={val}
                      onChange={(e) =>
                        setter(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-24 bg-transparent text-right text-base outline-none sm:text-lg"
                    />
                  </span>
                </label>
              ))}
            </div>

            {hasPlannedTeamHires ? (
              <label className="mt-4 flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">
                    Include {plannedHireCount} planned{' '}
                    {plannedHireCount === 1 ? 'hire' : 'hires'} from Team
                  </div>
                  <div className="num mt-1 text-xs text-slate-500">
                    Steps payroll up on the graph as hires join: Y1{' '}
                    {formatPlanCurrency(
                      Math.round(
                        teamCompSchedule.years[1].monthlyTotalCompensationAvg
                      ),
                      currency
                    )}
                    /mo → Y2{' '}
                    {formatPlanCurrency(
                      Math.round(
                        teamCompSchedule.years[2].monthlyTotalCompensationAvg
                      ),
                      currency
                    )}
                    /mo → Y3 avg{' '}
                    {formatPlanCurrency(
                      Math.round(
                        teamCompSchedule.years[3].monthlyTotalCompensationAvg
                      ),
                      currency
                    )}
                    /mo (M36{' '}
                    {formatPlanCurrency(
                      Math.round(
                        teamCompSchedule.months36[35]?.totalCompensationCashOutflow ||
                          teamCompSchedule.years[3].monthlyTotalCompensationAvg
                      ),
                      currency
                    )}
                    /mo)
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includePlannedHires}
                  onChange={(e) => setIncludePlannedHires(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
                />
              </label>
            ) : null}

            <FocusHelpChips
              why="Grant panels and bank underwriters want to see every recurring monthly cost accounted for before modeling sales."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* STEP 2: SALES (Per-Tier Delayed Launch, Cadence & Monthly % Growth!) */
    {
      stepLabel: 'Sales',
      nextStepLabel: 'What-if',
      save: persistSalesStep,
      right: () => renderBreakevenRightPanel(baseCalc, false),
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How many customers will
                  <br />
                  each tier bring in?
                </>
              }
              subtitle="Set when each tier starts, how often deals land, and your monthly growth %."
            />

            <div className="mt-7 divide-y divide-line rounded-2xl border border-line bg-white">
              {tiers.map((t, idx) => {
                const fc = getTierForecastParams(t, idx, tiers.length);
                const ch = inferDefaultTierChannel(t, moduleDChannelFeePercent);
                const freq = t.billingFrequency || 'ONE_OFF';
                const isRecurringTier =
                  freq === 'MONTHLY' ||
                  freq === 'QUARTERLY' ||
                  freq === 'ANNUAL';
                const rowNet = Number(t.priceNetOfTax) || 0;
                const monthlyNetEquiv =
                  freq === 'ANNUAL'
                    ? rowNet / 12
                    : freq === 'QUARTERLY'
                      ? rowNet / 3
                      : rowNet;
                const rowKept =
                  monthlyNetEquiv > 0
                    ? monthlyNetEquiv -
                      (directCost + monthlyNetEquiv * (ch.feePercent / 100))
                    : 0;
                const tierIdxInCalc = baseCalc.tierBreakdown.findIndex(
                  (tb) => tb.id === t.id
                );
                const fallbackStackedAtMonth = (targetM: number) => {
                  if (!isRecurringTier) {
                    return computeTierMonthlyUnitsAtMonth(fc, targetM, 1);
                  }
                  const monthlyRetention = 0.96;
                  let active = 0;
                  for (let m = 1; m <= targetM; m++) {
                    active =
                      active * monthlyRetention +
                      computeTierMonthlyUnitsAtMonth(fc, m, 1);
                  }
                  return Math.round(active);
                };
                const m12Val =
                  tierIdxInCalc >= 0 && baseCalc.months[11]
                    ? baseCalc.months[11].perTierUnits[tierIdxInCalc] || 0
                    : fallbackStackedAtMonth(12);
                const m24Val =
                  tierIdxInCalc >= 0 && baseCalc.months[23]
                    ? baseCalc.months[23].perTierUnits[tierIdxInCalc] || 0
                    : fallbackStackedAtMonth(24);
                const avgMonthlyRev =
                  fc.intervalMonths > 1
                    ? Math.round((fc.startCount / fc.intervalMonths) * rowNet)
                    : 0;

                const updateForecast = (
                  patch: Partial<
                    Pick<
                      PricingTierItem,
                      | 'forecastStartMonth'
                      | 'forecastStartCount'
                      | 'forecastIntervalMonths'
                      | 'forecastMonthlyGrowthPercent'
                    >
                  >
                ) => {
                  setTiers((prev) =>
                    prev.map((row, j) => (j === idx ? { ...row, ...patch } : row))
                  );
                };

                return (
                  <div key={t.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-[15px] font-medium text-slate-900">
                        {t.name.trim() ||
                          (tiers.length === 1 ? 'Core offer' : `Option ${idx + 1}`)}
                      </span>
                      <span className="num text-xs text-slate-400">
                        {currencySym}
                        {rowNet} · keeps {currencySym}
                        {Math.max(0, rowKept).toFixed(2)}
                      </span>
                    </div>

                    {/* Forecast Controls Row */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <label className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1">
                        <span className="text-slate-400">Start</span>
                        <select
                          aria-label="Start month"
                          disabled={isVaultReadonly}
                          value={fc.startMonth}
                          onChange={(e) =>
                            updateForecast({
                              forecastStartMonth: Number(e.target.value),
                            })
                          }
                          className="num bg-transparent font-medium text-slate-800 outline-none text-base sm:text-xs"
                        >
                          {Array.from({ length: 12 }, (_, mIdx) => mIdx + 1).map(
                            (m) => (
                              <option key={m} value={m}>
                                M{m}
                              </option>
                            )
                          )}
                        </select>
                      </label>

                      <div className="inline-flex items-center rounded-lg border border-line bg-white px-2 py-1">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          disabled={isVaultReadonly}
                          aria-label="Starting customers"
                          value={fc.startCount}
                          onChange={(e) =>
                            updateForecast({
                              forecastStartCount: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="num w-11 bg-transparent text-right font-medium text-slate-900 outline-none text-base sm:text-xs"
                        />
                        <select
                          aria-label="Deal frequency"
                          disabled={isVaultReadonly}
                          value={fc.intervalMonths}
                          onChange={(e) =>
                            updateForecast({
                              forecastIntervalMonths: Number(
                                e.target.value
                              ) as 1 | 2 | 3 | 6,
                            })
                          }
                          className="ml-1.5 border-l border-line pl-1.5 bg-transparent text-slate-600 outline-none text-base sm:text-xs"
                        >
                          <option value={1}>/ month</option>
                          <option value={2}>every 2 mo</option>
                          <option value={3}>every 3 mo</option>
                          <option value={6}>every 6 mo</option>
                        </select>
                      </div>

                      <label className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1">
                        <span className="text-slate-400">Grow</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="1"
                          disabled={isVaultReadonly}
                          aria-label="Monthly growth percent"
                          value={fc.monthlyGrowthPercent}
                          onChange={(e) =>
                            updateForecast({
                              forecastMonthlyGrowthPercent: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="num w-10 bg-transparent text-right font-medium text-slate-900 outline-none text-base sm:text-xs"
                        />
                        <span className="text-slate-400">% / mo</span>
                      </label>
                    </div>

                    {/* Live M12 / M24 Sanity Preview */}
                    <div className="num mt-2 text-[11px] text-slate-400">
                      {!isRecurringTier && fc.intervalMonths > 1 ? (
                        <span>
                          {fc.startCount} {formatIntervalLabel(fc.intervalMonths)}{' '}
                          landing in M{fc.startMonth}, M
                          {fc.startMonth + fc.intervalMonths}, M
                          {fc.startMonth + fc.intervalMonths * 2}… · ≈{' '}
                          {formatPlanCurrency(avgMonthlyRev, currency)}/mo avg
                        </span>
                      ) : (
                        <span>
                          M12:{' '}
                          <strong className="font-medium text-slate-600">
                            {m12Val < 1 && m12Val > 0
                              ? m12Val.toFixed(1)
                              : Math.round(m12Val)}
                            {isRecurringTier ? ' active' : '/mo'}
                          </strong>{' '}
                          · M24:{' '}
                          <strong className="font-medium text-slate-600">
                            {m24Val < 1 && m24Val > 0
                              ? m24Val.toFixed(1)
                              : Math.round(m24Val)}
                            {isRecurringTier ? ' active' : '/mo'}
                          </strong>
                          {isRecurringTier ? (
                            <span className="ml-1.5 text-slate-400">
                              (recurring · stacks monthly)
                            </span>
                          ) : null}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <FocusHelpChips
              why="Bottom-up growth per tier shows grant assessors exactly how small everyday sales and larger lumpy B2B deals combine to cover your fixed bills."
              example="Example: Solo Pass starting M1 at 5 / month (+10%/mo) + Accelerator Cohort starting M4 at 1 every 3 mo (0% growth)."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What is the most customers
                  <br />
                  you can serve a month?
                </>
              }
              subtitle="Caps your growth curve until you hire extra staff or expand capacity."
            />
            <FocusSlider
              value={capacityCap}
              min={10}
              max={2000}
              step={10}
              onChange={setCapacityCap}
              suffix="per month"
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="How does a sale happen?" />
            <FocusPills<SalesAssumptionsStep4Data['primarySalesMotion']>
              selected={salesMotion}
              onSelect={setSalesMotion}
              otherValue={otherSalesMotion}
              onOtherChange={setOtherSalesMotion}
              disabled={isVaultReadonly}
              options={
                getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                ).isPhysical
                  ? [
                      { value: 'SELF_SERVE_WEB', label: 'Order online directly' },
                      { value: 'RETAIL_MARKETPLACE', label: 'Markets, shops, or online marketplaces' },
                      { value: 'INSIDE_SALES_DEMO', label: 'Custom quote or sample request' },
                      { value: 'ENTERPRISE_RFP', label: 'Wholesale / trade stockist order' },
                      { value: 'OTHER', label: 'Other' },
                    ]
                  : [
                      { value: 'SELF_SERVE_WEB', label: 'Book or buy online directly' },
                      { value: 'INSIDE_SALES_DEMO', label: 'Quick call or demo first' },
                      { value: 'RETAIL_MARKETPLACE', label: 'Walk-in or marketplace' },
                      { value: 'ENTERPRISE_RFP', label: 'B2B proposal / contract' },
                      { value: 'OTHER', label: 'Other' },
                    ]
              }
            />
          </>
        ),
        () => {
          const benchmarkConv =
            salesMotion === 'ENTERPRISE_RFP'
              ? 20
              : salesMotion === 'INSIDE_SALES_DEMO'
                ? 15
                : salesMotion === 'RETAIL_MARKETPLACE'
                  ? 8
                  : 3;
          return (
            <>
              <FocusHeading
                title={
                  <>
                    Out of 100 interested visitors
                    <br />
                    or leads, how many buy?
                  </>
                }
                subtitle="Cascades into Marketing to size the monthly leads you need."
              />
              <FocusSlider
                value={conversionPct}
                min={1}
                max={40}
                step={1}
                suffix="%"
                onChange={setConversionPct}
                benchmarkLabel={`Use benchmark (${benchmarkConv}%)`}
                onUseBenchmark={() => setConversionPct(benchmarkConv)}
                disabled={isVaultReadonly}
              />
            </>
          );
        },
      ],
    },
  ];

  const activeG = step012Groups[Math.min(stepIndex, 2)];
  const safeQ = Math.min(qIndex, activeG.qs.length - 1);
  const isLastQ = safeQ === activeG.qs.length - 1;

  return (
    <FocusSplitLayout
      stepLabel={activeG.stepLabel}
      questionIndex={safeQ}
      totalQuestions={activeG.qs.length}
      canGoBack={!(stepIndex === 0 && safeQ === 0)}
      nextLabel={!isLastQ ? 'Next' : `Next: ${activeG.nextStepLabel}`}
      onBack={() => {
        if (safeQ > 0) setQIndex(safeQ - 1);
        else if (stepIndex > 0) onStepChange(stepIndex - 1);
      }}
      onNext={async () => {
        if (!isLastQ) {
          setQIndex(safeQ + 1);
        } else {
          await activeG.save();
          onStepChange(stepIndex + 1);
        }
      }}
      leftContent={activeG.qs[safeQ]()}
      rightContent={activeG.right()}
      rightTitle="Breakeven"
    />
  );
}
