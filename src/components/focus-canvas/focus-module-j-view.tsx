'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileCheck2,
  Landmark,
  Loader2,
  Plus,
  Printer,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import {
  computeAccrualVsInvoicedCashSchedule,
  computeModuleFCompensationSchedule,
  computeModuleHBlendedPricing,
  computeMonthlyUnitFrictionAndCogs,
  extractModuleDCosts,
  extractModuleECosts,
} from '@/lib/finance/cross-module-normalizer';
import { generateModuleJExecutiveBriefAction } from '@/app/actions/module-j';
import { getBusinessModelProfile } from '@/lib/business-model/archetype';
import {
  escapeDocumentHtml,
} from '@/lib/export/document-shell';
import { PartnerSlot } from '@/components/workspace/partner-slot';
import type {
  ActiveStartupPlan,
  CashflowFundingGapStep3Data,
  CorporateIpReadinessStatusType,
  CustomerCollectionTimingType,
  FinanceBlindSpotItem,
  FinanceExecutiveBriefStep5Data,
  FinanceReadinessConfidence,
  FinancialOverheadLineItem,
  FinancialOverheadsTaxStep1Data,
  FinancialStressScenarioType,
  FundingSourceCategoryType,
  FundingSourceLineItem,
  SeasonalityRampCurveType,
  StatementsStressTestStep4Data,
  VatRegistrationStrategyType,
  WorkingCapitalTimingStep2Data,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusHeading,
  FocusHelpChips,
  FocusSplitLayout,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
  type FocusBlindSpotCard,
} from './focus-primitives';

/* =========================================================
   MODULE J — 3-YEAR FINANCIALS & 36-MONTH UNDERWRITING (FOCUS CANVAS)
   6-Step One-Question-at-a-Time Flow:
   0: Costs & VAT (2 Qs)
   1: Cash Timing (2 Qs)
   2: Funding Gap (2 Qs)
   3: Stress Test (1 Q)
   4: Blind spots (Underwriter Pre-Flight Triage)
   5: Brief (Assessor P&L, Sources=Uses, Balance Sheet, M1–M36 Schedule & CSV)
   ========================================================= */

export const MODULE_J_FOCUS_STEPS = [
  'Costs & Tax',
  'Cash Timing',
  'Funding Gap',
  'Stress Test',
  'Blind spots',
  'Brief',
] as const;

export interface FocusModuleJViewProps {
  plan: ActiveStartupPlan;
  stepIndex: number;
  onStepChange: (nextStep: number) => void;
  founderName?: string;
  founderEmail?: string;
  onSaveStep1OverheadsTax?: (
    data: FinancialOverheadsTaxStep1Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep2WorkingCapital?: (
    data: WorkingCapitalTimingStep2Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep3CashflowGap?: (
    data: CashflowFundingGapStep3Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep4Statements?: (
    data: StatementsStressTestStep4Data,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep5Brief?: (
    data: FinanceExecutiveBriefStep5Data,
    completionPct: number
  ) => Promise<void> | void;
  onParkOpenQuestion?: (question: string) => Promise<void> | void;
  onContinueToGrants: () => void;
  isVaultReadonly?: boolean;
}

interface ExtraAdminBill {
  id: string;
  label: string;
  monthly: number;
}

interface SimMonthRow {
  m: number;
  cust: number;
  vatReg: boolean;
  openingCash: number;
  paperRev: number;
  outputVat: number;
  cashCollected: number;
  fundingInThisMonth: number;
  supplierCashPaid: number;
  payrollCash: number;
  opsAndMktgCash: number;
  capExCash: number;
  vatSettlementCash: number;
  ctCashPaid: number;
  loanOut: number;
  totalOutgoingsDisplay: number;
  vatRefundInDisplay: number;
  netMonthlyCashflow: number;
  opCash: number;
  fundedCash: number;
  closingStock: number;
  closingDebtors: number;
}

interface SimYearRow {
  year: 1 | 2 | 3;
  revenue: number;
  exportRev: number;
  cogs: number;
  grossProfit: number;
  payroll: number;
  overheads: number;
  marketing: number;
  ebitda: number;
  depr: number;
  interest: number;
  ebt: number;
  tax: number;
  netProfit: number;
  debtService: number;
}

interface SimBalanceSheetRow {
  year: 1 | 2 | 3;
  cash: number;
  debtors: number;
  stock: number;
  netFixedAssets: number;
  vatReceivable: number;
  totalAssets: number;
  creditors: number;
  vatPayable: number;
  ctPayable: number;
  bankLoans: number;
  directorLoans: number;
  totalLiabilities: number;
  shareCapital: number;
  grantReserve: number;
  retainedEarnings: number;
  totalEquity: number;
  netAssets: number;
}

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

function computeCorpTaxForJurisdiction(
  taxableProfit: number,
  countryCode: SupportedCountryCode,
  fallbackRatePct: number
): number {
  if (taxableProfit <= 0) return 0;
  if (countryCode === 'IE') {
    return Math.round(taxableProfit * 0.125);
  }
  if (countryCode === 'GB') {
    if (taxableProfit <= 50000) return Math.round(taxableProfit * 0.19);
    if (taxableProfit >= 250000) return Math.round(taxableProfit * 0.25);
    return Math.round(
      taxableProfit * 0.25 - (250000 - taxableProfit) * (3 / 200)
    );
  }
  return Math.round(taxableProfit * (fallbackRatePct / 100));
}

export function FocusModuleJView({
  plan,
  stepIndex,
  onStepChange,
  founderName,
  founderEmail,
  onSaveStep1OverheadsTax,
  onSaveStep2WorkingCapital,
  onSaveStep3CashflowGap,
  onSaveStep4Statements,
  onSaveStep5Brief,
  onParkOpenQuestion,
  onContinueToGrants,
  isVaultReadonly = false,
}: FocusModuleJViewProps) {
  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraftingBriefAi, setIsDraftingBriefAi] = useState(false);
  const [isEditingExecSummary, setIsEditingExecSummary] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);

  const selectedCountry: SupportedCountryCode =
    (plan.hqCountryCode as SupportedCountryCode) || 'IE';
  const isUK = selectedCountry === 'GB';
  const countryPack = getCountryRulePack(selectedCountry);
  const currency =
    plan.baseCurrency || countryPack.defaultCurrency || (isUK ? 'GBP' : 'EUR');
  const currencySym =
    currency === 'GBP'
      ? '£'
      : currency === 'USD'
        ? '$'
        : currency === 'AUD'
          ? 'A$'
          : currency === 'CAD'
            ? 'C$'
            : '€';

  const savedJ = plan.moduleJData;
  const s1Saved = savedJ?.step1OverheadsTax;
  const s2Saved = savedJ?.step2WorkingCapital;
  const s3Saved = savedJ?.step3CashflowGap;
  const s4Saved = savedJ?.step4Statements;
  const s5Saved = savedJ?.step5FinanceBrief;

  /* ---------------------------------------------------------
     UPSTREAM SYNC FROM MODULES A, B, D, E, F, G, H & I
     --------------------------------------------------------- */
  const upstream = useMemo(() => {
    const modD = plan.moduleDData;
    const modE = plan.moduleEData;
    const modF = plan.moduleFData;
    const modH = plan.moduleHData;
    const modI = plan.moduleIData;

    const vatRate =
      s1Saved?.standardVatRatePercent ??
      (isUK ? 20 : selectedCountry === 'IE' ? 23 : 20);
    const vatReturnCycleMonths = isUK ? 3 : 2;
    const vatReturnName = isUK
      ? 'Quarterly HMRC MTD VAT'
      : selectedCountry === 'IE'
        ? 'Bi-monthly Revenue VAT3'
        : 'Quarterly VAT / Sales Tax';
    const vatServicesThreshold = isUK
      ? 90000
      : selectedCountry === 'IE'
        ? 42500
        : 85000;
    const vatGoodsThreshold = isUK
      ? 90000
      : selectedCountry === 'IE'
        ? 85000
        : 85000;
    const vatThresholdLabel = isUK
      ? '£90,000 rolling 12-month taxable turnover'
      : selectedCountry === 'IE'
        ? '€42,500 services / €85,000 goods (rolling 12 mos)'
        : `${formatPlanCurrency(85000, currency)} rolling 12-month turnover`;

    const corpTaxFallbackRate = isUK
      ? 19
      : selectedCountry === 'IE'
        ? 12.5
        : 21;
    const ctLabel = isUK
      ? '19% Small Profits (≤£50k) / 25% Main (>£250k)'
      : selectedCountry === 'IE'
        ? '12.5% trading rate (s.396A loss relief)'
        : `${corpTaxFallbackRate}% corporate tax`;

    const grantMaxMatchPct = isUK ? 70 : 50;
    const grantBodyLabel = isUK
      ? 'Innovate UK Smart / IFS Grant'
      : selectedCountry === 'IE'
        ? 'IE LEO Priming / Feasibility Grant'
        : 'Innovation / Regional Grant';
    const loanBodyLabel = isUK
      ? 'British Business Bank Start Up Loan (6% fixed)'
      : selectedCountry === 'IE'
        ? 'Microfinance Ireland (LEO Reduced Rate)'
        : 'Small Business Term Loan';
    const taxReliefLabel = isUK
      ? 'UK HMRC SEIS / EIS'
      : selectedCountry === 'IE'
        ? 'IE SURE / EII Relief'
        : 'Founder Share Equity';

    // 1. Product (D) & Operations (E)
    const dCosts = extractModuleDCosts(modD);
    const eCosts = extractModuleECosts(modE);

    const productTechMonthly = dCosts.hasExplicitTechStackCosts
      ? Math.round(dCosts.monthlyTechStackCost)
      : isUK
        ? 120
        : 140;
    const hasExplicitOpsPremises = Boolean(modE?.premisesAndEquipment);
    const opsPremisesMonthly = hasExplicitOpsPremises
      ? eCosts.monthlyPremisesCost + eCosts.monthlyLeasedEquipmentCost
      : eCosts.monthlyPremisesCost + eCosts.monthlyLeasedEquipmentCost ||
        (isUK ? 220 : 250);
    const opsInsuranceMonthly = eCosts.monthlyInsuranceCost ?? (isUK ? 58 : 65);

    const hasExplicitProductBuild =
      Boolean(modD?.buildVsBuy) || dCosts.hasExplicitTechStackCosts;
    const productBuildCapEx = Math.round(
      hasExplicitProductBuild
        ? dCosts.oneOffBuildCost
        : dCosts.oneOffBuildCost || (isUK ? 2100 : 2400)
    );
    const hasExplicitOpsEquipment =
      Boolean(modE?.premisesAndEquipment?.equipmentItems?.length);
    const opsEquipmentCapEx = Math.round(
      hasExplicitOpsEquipment
        ? eCosts.totalPurchasedCapExExVat
        : eCosts.totalPurchasedCapExExVat || (isUK ? 2800 : 3200)
    );

    const eqItems = modE?.premisesAndEquipment?.equipmentItems || [];
    const explicitIneligibleLaptopCapEx = eqItems.reduce((sum, item) => {
      const flagged =
        Boolean(item.isMobileOrLaptopIneligibleForLeoGrant) ||
        Boolean(item.isFlaggedLaptopOrMobileAsset) ||
        /laptop|macbook|notebook|mobile|iphone/i.test(item.assetName || '');
      if (!flagged) return sum;
      if (
        item.acquisitionMode === 'ALREADY_OWNED_BYOD' ||
        item.acquisitionMode === 'ALREADY_OWNED_SWEAT_ASSET'
      ) {
        return sum;
      }
      const val =
        Number(item.totalCostExVat) ||
        (Number(item.quantity) || 1) * (Number(item.unitCostExVat) || 0);
      return sum + Math.max(0, Math.round(val));
    }, 0);
    const ineligibleLaptopCapEx =
      selectedCountry === 'IE'
        ? eqItems.length > 0
          ? explicitIneligibleLaptopCapEx
          : Math.min(800, opsEquipmentCapEx)
        : 0;

    // 2. Team & Personal Survival (F)
    const comp = computeModuleFCompensationSchedule(modF, selectedCountry);

    // 3. Pricing, Billing Cadence & Customer Volume Ramp (H)
    const blendedPricing = computeModuleHBlendedPricing(modH, vatRate);
    const netPricePerCustomer = Math.max(
      5,
      Math.round(blendedPricing.effectiveMonthlyAccrualNetPrice) ||
        (isUK ? 105 : 120)
    );

    const frictionCfg = modH?.step3BreakevenCalculator?.frictionCosts;
    const unitFriction = computeMonthlyUnitFrictionAndCogs({
      monthlyAccrualNetPrice: netPricePerCustomer,
      monthlyAccrualGrossPrice:
        blendedPricing.effectiveMonthlyAccrualGrossPrice ||
        netPricePerCustomer * (1 + vatRate / 100),
      dominantBillingCadence: blendedPricing.dominantBillingCadence,
      paymentGatewayPercent:
        frictionCfg?.paymentGatewayPercent ??
        dCosts.channelBlendedFeePercent ??
        1.7,
      paymentGatewayFixedCents: frictionCfg?.paymentGatewayFixedCents ?? 0,
      directVariableCogsPerUnit:
        frictionCfg?.directVariableCogsPerUnit ??
        dCosts.unitBuildCogs + eCosts.unitOrderFulfillmentCost,
      disputeRefundBufferPercent: frictionCfg?.disputeRefundBufferPercent ?? 0,
      affiliateCommissionPercent: frictionCfg?.affiliateCommissionPercent ?? 0,
    });
    const unitDirectCostAndFees = Math.max(
      1,
      Math.round(unitFriction.totalMonthlyUnitCogsAndFees * 100) / 100
    );

    // 4. Marketing 3-Year Spend (I)
    const mktStep4 = modI?.step4Budget;
    const mktUnsynced = Boolean(mktStep4?.explicitlyUnsyncedFromModuleJ);
    const mktY1 = mktUnsynced
      ? 0
      : Math.round(
          Number(mktStep4?.monthlyMarketingSpendY1) ||
            Number(mktStep4?.totalPlannedMonthlyMarketingSpend) ||
            (isUK ? 380 : 435)
        );
    const mktY2 = mktUnsynced
      ? 0
      : Math.round(
          Number(mktStep4?.monthlyMarketingSpendY2) || Math.round(mktY1 * 1.9)
        );
    const mktY3 = mktUnsynced
      ? 0
      : Math.round(
          Number(mktStep4?.monthlyMarketingSpendY3) || Math.round(mktY2 * 1.6)
        );

    // Year 1 / 2 / 3 customer volume targets from Module H (with viable J-curve defaults)
    const yearTargets = modH?.step3BreakevenCalculator?.yearTargets || [];
    const y1Row = yearTargets.find((y) => y.yearNumber === 1);
    const y2Row = yearTargets.find((y) => y.yearNumber === 2);
    const y3Row = yearTargets.find((y) => y.yearNumber === 3);

    const pocket = Math.max(1, netPricePerCustomer - unitDirectCostAndFees);
    const baseFixedY1 =
      productTechMonthly +
      opsPremisesMonthly +
      opsInsuranceMonthly +
      comp.years[1].monthlyTotalCompensationAvg +
      mktY1 +
      230;
    const estBeCustY1 = Math.max(10, Math.ceil(baseFixedY1 / pocket));
    const baseFixedY2 =
      productTechMonthly +
      opsPremisesMonthly +
      opsInsuranceMonthly +
      comp.years[2].monthlyTotalCompensationAvg +
      mktY2 +
      250;
    const estBeCustY2 = Math.max(estBeCustY1 + 12, Math.ceil((baseFixedY2 * 1.08) / pocket));

    const y1MonthlyCustomersTarget = Math.max(
      5,
      Math.round(
        Number(y1Row?.customersNeededToBreakeven) ||
          Number(modH?.step3BreakevenCalculator?.activeCustomerSlider) ||
          Math.round(estBeCustY1 * 0.72)
      )
    );
    const y2MonthlyCustomersTarget = Math.max(
      y1MonthlyCustomersTarget + 8,
      Math.round(
        Math.max(
          (Number(y2Row?.customersNeededToBreakeven) || 0) * 1.15,
          estBeCustY2,
          Math.round(y1MonthlyCustomersTarget * 2.8)
        )
      )
    );
    const y3MonthlyCustomersTarget = Math.max(
      y2MonthlyCustomersTarget + 15,
      Math.round(
        Math.max(
          (Number(y3Row?.customersNeededToBreakeven) || 0) * 1.45,
          Math.round(y2MonthlyCustomersTarget * 1.75)
        )
      )
    );

    // Export Revenue Share (sync from Marketing Step 2 Q3 first, then saved Step 1 or target markets)
    const nonDomesticMarkets = (plan.targetMarketsArray || []).filter(
      (m: string) => m && m.toUpperCase() !== selectedCountry
    );
    const mktExportY1 = modI?.step2FourPs?.promotionP4?.exportShareY1Percent;
    const mktExportY3 = modI?.step2FourPs?.promotionP4?.exportShareY3Percent;
    const defaultExportY3 =
      typeof mktExportY3 === 'number'
        ? mktExportY3
        : s1Saved?.exportRevenueSharePercent ??
          (plan.exportPotential === 'EXPORTING_INTERNATIONALLY' ||
          nonDomesticMarkets.length > 0
            ? 60
            : 25);
    const exportShareY1 = Math.max(
      0,
      Math.min(
        95,
        typeof mktExportY1 === 'number'
          ? Math.round(mktExportY1)
          : Math.round(defaultExportY3 * 0.42)
      )
    );
    const exportShareY3 = Math.max(
      exportShareY1,
      Math.min(98, Math.round(defaultExportY3))
    );
    const exportShareY2 = Math.round((exportShareY1 + exportShareY3) / 2);

    const isPhysicalProduct =
      modD?.productVehicle?.productTrack === 'PHYSICAL_PRODUCT_ECOM' ||
      modD?.productVehicle?.productTrack === 'HYBRID_HARDWARE_SOFTWARE';

    return {
      vatRate,
      vatReturnCycleMonths,
      vatReturnName,
      vatServicesThreshold,
      vatGoodsThreshold,
      vatThresholdLabel,
      ctLabel,
      corpTaxFallbackRate,
      grantMaxMatchPct,
      grantBodyLabel,
      loanBodyLabel,
      defaultLoanApr: isUK ? 6.0 : 6.5,
      taxReliefLabel,
      productTechMonthly,
      opsPremisesMonthly,
      opsInsuranceMonthly,
      productBuildCapEx,
      opsEquipmentCapEx,
      ineligibleLaptopCapEx,
      comp,
      blendedPricing,
      netPricePerCustomer,
      unitDirectCostAndFees,
      mktY1,
      mktY2,
      mktY3,
      y1MonthlyCustomersTarget,
      y2MonthlyCustomersTarget,
      y3MonthlyCustomersTarget,
      exportShareY1,
      exportShareY2,
      exportShareY3,
      isPhysicalProduct,
    };
  }, [plan, selectedCountry, isUK, currency, countryPack, s1Saved]);

  /* ---------------------------------------------------------
     FOUNDER ANSWERS STATE (Initialized from SavedModuleJData)
     --------------------------------------------------------- */
  const [extraAdminBills, setExtraAdminBills] = useState<ExtraAdminBill[]>(() => {
    const savedAdmin = (s1Saved?.overheadLineItems || []).filter(
      (it) =>
        it.category === 'ACCOUNTING_LEGAL_COMPLIANCE' ||
        it.category === 'TRAVEL_ADMIN_SUNDRIES' ||
        it.category === 'OTHER'
    );
    if (savedAdmin.length > 0) {
      return savedAdmin.map((it) => ({
        id: it.id,
        label: it.plainEnglishLabel,
        monthly: Math.max(0, Number(it.monthlyCostYear1) || 0),
      }));
    }
    return [
      {
        id: 'ex-acct',
        label: 'Accountant, annual return & bookkeeping',
        monthly: isUK ? 130 : 150,
      },
      {
        id: 'ex-admin',
        label: 'Legal, telecoms & banking fees',
        monthly: isUK ? 70 : 80,
      },
    ];
  });

  const isGrantTrackPlan =
    (selectedCountry === 'IE' || selectedCountry === 'GB') &&
    plan.fundingTrackMode !== 'COMMERCIAL_ONLY';
  const isVatRegion = selectedCountry === 'IE' || selectedCountry === 'GB' || selectedCountry === 'EU';

  const [vatStrategy, setVatStrategy] = useState<VatRegistrationStrategyType>(
    s1Saved?.vatRegistrationStrategy ||
      (isVatRegion ? 'REGISTERED_FROM_DAY_1' : 'VAT_EXEMPT_OR_BELOW')
  );
  const [otherVatText, setOtherVatText] = useState<string>(
    s1Saved?.otherVatRegistrationStrategyText || ''
  );
  const [otherVatMode, setOtherVatMode] = useState<
    'REGISTERED_FROM_DAY_1' | 'REGISTER_AT_THRESHOLD' | 'VAT_EXEMPT_OR_BELOW'
  >(s1Saved?.otherVatMode || 'REGISTERED_FROM_DAY_1');

  const [monthToStartRevenue, setMonthToStartRevenue] = useState<number>(
    Math.max(1, Math.min(9, Number(s2Saved?.monthToStartRevenue) || 2))
  );
  const [seasonality, setSeasonality] = useState<SeasonalityRampCurveType>(
    s2Saved?.seasonalityRampCurve || 'SLOW_B2B_H2_WEIGHTED'
  );
  const [otherSeasonalityText, setOtherSeasonalityText] = useState<string>(
    s2Saved?.otherSeasonalityRampCurveText || ''
  );

  const [paymentTerms, setPaymentTerms] = useState<CustomerCollectionTimingType>(
    s2Saved?.customerCollectionTiming || 'NET_30_STANDARD_B2B'
  );
  const [customDebtorDays, setCustomDebtorDays] = useState<number>(
    s2Saved?.customDebtorDays ?? 45
  );
  const [otherPaymentTermsText, setOtherPaymentTermsText] = useState<string>(
    s2Saved?.otherCustomerCollectionTimingText || ''
  );
  const [hasPhysicalStock, setHasPhysicalStock] = useState<boolean>(
    s2Saved
      ? s2Saved.inventoryStockTiming !== 'NO_PHYSICAL_STOCK_DIGITAL'
      : upstream.isPhysicalProduct
  );
  const [stockBufferMonths] = useState<number>(
    Math.max(1, Number(s2Saved?.upfrontStockMonthsBuffer) || 2)
  );
  const [supplierCredit30d, setSupplierCredit30d] = useState<boolean>(
    Boolean(s2Saved?.supplierCredit30d)
  );

  const [startingCashDay1, setStartingCashDay1] = useState<number>(
    Math.max(0, Number(s3Saved?.startingCashBalanceDay1) || 0)
  );
  const [safetyBufferMode, setSafetyBufferMode] = useState<
    '15' | '20' | '30' | 'OTHER'
  >(
    s3Saved?.safetyBufferMode ||
      (s3Saved?.safetyBufferPercent === 15
        ? '15'
        : s3Saved?.safetyBufferPercent === 30
          ? '30'
          : s3Saved?.safetyBufferPercent && s3Saved.safetyBufferPercent !== 20
            ? 'OTHER'
            : '20')
  );
  const [safetyBufferPct, setSafetyBufferPct] = useState<number>(
    s3Saved?.safetyBufferPercent ?? 20
  );
  const [otherSafetyBufferText, setOtherSafetyBufferText] = useState<string>(
    s3Saved?.otherSafetyBufferText || ''
  );

  const declaredFounderCashCeiling = useMemo(() => {
    const fSavings = (
      plan.moduleFData?.step3SurvivalBudgetData?.founderBudgets || []
    ).reduce(
      (sum, b) => sum + Math.max(0, Number(b.personalSavingsBuffer) || 0),
      0
    );
    if (fSavings > 0) return Math.round(fSavings);
    const bracket = plan.teamAndBudget?.startingBudgetBracket;
    if (bracket === 'ZERO_SWEAT_EQUITY') return 0;
    if (bracket === 'UNDER_1K') return 1000;
    if (bracket === '1K_TO_5K') return 5000;
    if (bracket === '5K_TO_25K') return 15000;
    if (bracket === 'OVER_25K') return 30000;
    return isUK ? 10000 : 12000;
  }, [
    plan.moduleFData?.step3SurvivalBudgetData?.founderBudgets,
    plan.teamAndBudget?.startingBudgetBracket,
    isUK,
  ]);

  const [fundingSources, setFundingSources] = useState<FundingSourceLineItem[]>(
    () => {
      if (s3Saved?.fundingSources && s3Saved.fundingSources.length > 0) {
        return s3Saved.fundingSources;
      }
      const initialEq = Math.max(
        1000,
        Math.min(declaredFounderCashCeiling || 6000, isUK ? 24000 : 28000)
      );
      const isGrantTrackPlan =
        (selectedCountry === 'IE' || selectedCountry === 'GB') &&
        plan.fundingTrackMode !== 'COMMERCIAL_ONLY';
      return [
        {
          id: 'f-eq-1',
          sourceType: 'FOUNDER_SAVINGS_EQUITY',
          founderInstrument: 'ORDINARY_SHARE_EQUITY',
          label: 'Founder ordinary share capital',
          amount: initialEq,
          isReimbursementArrears: false,
          reimbursementLagMonths: 0,
        },
        ...(isGrantTrackPlan
          ? [
              {
                id: 'f-gr-1',
                sourceType: 'LEO_EI_INNOVATE_GRANT' as const,
                label: isUK
                  ? 'Innovate UK Smart Grant (quarterly arrears)'
                  : 'IE LEO Priming Grant (50% match)',
                amount: Math.min(initialEq, isUK ? 14000 : 12000),
                isReimbursementArrears: true,
                reimbursementLagMonths: 4,
              },
            ]
          : []),
      ];
    }
  );
  const [directorLoanSubordinated, setDirectorLoanSubordinated] =
    useState<boolean>(s3Saved?.directorLoanSubordinated ?? true);
  const [loanInterestRate, setLoanInterestRate] = useState<number>(
    s3Saved?.loanInterestRatePercent ?? upstream.defaultLoanApr
  );
  const [loanTermMonths, setLoanTermMonths] = useState<number>(
    s3Saved?.loanTermMonths ?? 36
  );
  const [loanGraceMonths, setLoanGraceMonths] = useState<number>(
    s3Saved?.loanGraceMonths ?? 3
  );

  const [stressScenario, setStressScenario] =
    useState<FinancialStressScenarioType>(
      s4Saved?.activeStressScenario &&
        s4Saved.activeStressScenario !== 'BASE_CASE_OFFICIAL'
        ? s4Saved.activeStressScenario
        : 'UNDERWRITER_STRESS_TEST'
    );
  const [customSalesDropPct, setCustomSalesDropPct] = useState<number>(
    s4Saved?.customRevenueHaircutPercent ?? 25
  );
  const [customCostBumpPct, setCustomCostBumpPct] = useState<number>(
    s4Saved?.customCostInflationPercent ?? 15
  );
  const [customStressLabel, setCustomStressLabel] = useState<string>(
    s4Saved?.otherStressScenarioText || 'Custom churn / supplier shock'
  );
  const [corporateIpStatus, setCorporateIpStatus] =
    useState<CorporateIpReadinessStatusType>(
      s4Saved?.corporateIpReadinessStatus || 'INCORPORATION_IN_PROGRESS'
    );
  const [otherCorporateIpText, setOtherCorporateIpText] = useState<string>(
    s4Saved?.otherCorporateIpReadinessStatusText || ''
  );

  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(s5Saved?.blindSpotDecisions || {});
  const [aiBlindSpots, setAiBlindSpots] = useState<FinanceBlindSpotItem[]>(
    s5Saved?.blindSpots || []
  );
  const [execNarrative, setExecNarrative] = useState<string>(
    s5Saved?.executiveFinancialSummaryNarrative || ''
  );

  const [briefCashflowTab, setBriefCashflowTab] = useState<
    'Y1' | 'Y2' | 'Y3' | 'ALL'
  >('Y1');
  const [briefCashflowDetail, setBriefCashflowDetail] = useState<
    'SUMMARY' | 'ITEMIZED'
  >('SUMMARY');
  const [briefScenarioView, setBriefScenarioView] = useState<
    'BASE_CASE_OFFICIAL' | 'UNDERWRITER_STRESS_TEST'
  >('BASE_CASE_OFFICIAL');

  const money = (n: number) => formatPlanCurrency(Math.round(Number(n) || 0), currency);
  const signedMoney = (n: number) => {
    const v = Math.round(Number(n) || 0);
    if (v === 0) return money(0);
    return v > 0 ? `+${money(v)}` : money(v);
  };
  const pctFmt = (n: number) => `${(Math.round((Number(n) || 0) * 10) / 10).toFixed(1)}%`;

  /* ---------------------------------------------------------
     DOUBLE-ENTRY 36-MONTH P&L, VAT, LOAN, TAX & BALANCE SHEET ENGINE
     --------------------------------------------------------- */
  const runFinancialEngine = (
    scenarioOverride: FinancialStressScenarioType = 'BASE_CASE_OFFICIAL',
    vatStrategyOverride?: VatRegistrationStrategyType
  ) => {
    const sc = scenarioOverride;
    const salesMult =
      sc === 'UNDERWRITER_STRESS_TEST'
        ? 0.8
        : sc === 'OTHER'
          ? Math.max(0.1, 1 - (Number(customSalesDropPct) || 0) / 100)
          : 1.0;
    const costMult =
      sc === 'UNDERWRITER_STRESS_TEST'
        ? 1.15
        : sc === 'OTHER'
          ? 1 + (Number(customCostBumpPct) || 0) / 100
          : 1.0;
    const launchDelay = sc === 'DELAYED_LAUNCH_3_MO' ? 3 : 0;

    const revStartMonth = Math.min(24, monthToStartRevenue + launchDelay);
    const debtorDays =
      paymentTerms === 'NET_60_ENTERPRISE_RETAIL'
        ? 60
        : paymentTerms === 'NET_30_STANDARD_B2B'
          ? 30
          : paymentTerms === 'NET_15_INVOICE'
            ? 15
            : paymentTerms === 'OTHER'
              ? Math.max(0, Math.min(120, Number(customDebtorDays) || 0))
              : 0;

    const lagMonthsExact = debtorDays / 30;
    const lagWhole = Math.floor(lagMonthsExact);
    const lagFrac = lagMonthsExact - lagWhole;

    const extraAdminMonthly = extraAdminBills.reduce(
      (s, b) => s + Math.max(0, Number(b.monthly) || 0),
      0
    );
    const day1CapExNet = upstream.productBuildCapEx + upstream.opsEquipmentCapEx;
    const vatRateDec = upstream.vatRate / 100;

    const rawVatStrat = vatStrategyOverride ?? vatStrategy;
    const effectiveVatStrategy =
      rawVatStrat === 'OTHER' ? otherVatMode : rawVatStrat;
    const vatThreshold = hasPhysicalStock
      ? upstream.vatGoodsThreshold
      : upstream.vatServicesThreshold;

    // 1. Customer ramp & Accrual vs. Prepaid Billing Schedule
    const isRecurringSubscriptionModel =
      plan.moduleHData?.step1RevenueModel?.revenueModelVehicle ===
        'SUBSCRIPTION_RECURRING' ||
      upstream.blendedPricing.dominantBillingCadence !== 'ONE_OFF';
    const custByMonth: number[] = [];
    for (let m = 1; m <= 36; m++) {
      const mInYr = ((m - 1) % 12) + 1;
      let seasonWeight = 1.0;
      if (seasonality === 'SLOW_B2B_H2_WEIGHTED') {
        // For recurring SaaS, existing active subscribers don't drop ~50% every January —
        // damp seasonality around 1.0 (±6%) so MRR grows smoothly without artificial Jan cliffs.
        seasonWeight = isRecurringSubscriptionModel
          ? 0.94 + ((mInYr - 1) / 11) * 0.12
          : 0.67 + ((mInYr - 1) / 11) * 0.66;
      } else if (seasonality === 'Q4_RETAIL_GIFTING_PEAK') {
        seasonWeight = isRecurringSubscriptionModel
          ? mInYr >= 10
            ? 1.12
            : 0.96
          : mInYr >= 10
            ? 1.45
            : 0.85;
      } else if (seasonality === 'SUMMER_HOSPITALITY_PEAK') {
        seasonWeight = isRecurringSubscriptionModel
          ? mInYr >= 6 && mInYr <= 8
            ? 1.1
            : 0.97
          : mInYr >= 6 && mInYr <= 8
            ? 1.42
            : 0.86;
      }

      let cust = 0;
      if (m >= revStartMonth) {
        const activeMonths = m - revStartMonth + 1;
        let baseCust = 0;
        if (activeMonths <= 11) {
          baseCust =
            upstream.y1MonthlyCustomersTarget *
            (0.38 + ((activeMonths - 1) / 10) * 0.82);
        } else if (activeMonths <= 23) {
          const p = (activeMonths - 11) / 12;
          baseCust =
            upstream.y1MonthlyCustomersTarget * 1.2 +
            p *
              (upstream.y2MonthlyCustomersTarget * 1.12 -
                upstream.y1MonthlyCustomersTarget * 1.2);
        } else {
          const p = Math.min(1, (activeMonths - 23) / 12);
          baseCust =
            upstream.y2MonthlyCustomersTarget * 1.12 +
            p *
              (upstream.y3MonthlyCustomersTarget * 1.1 -
                upstream.y2MonthlyCustomersTarget * 1.12);
        }
        cust = Math.max(0, Math.round(baseCust * seasonWeight * salesMult));
      }
      custByMonth.push(cust);
    }

    const { accrualRevenueByMonth } = computeAccrualVsInvoicedCashSchedule(
      custByMonth,
      upstream.netPricePerCustomer,
      upstream.blendedPricing
    );

    const isVatRegByMonth: boolean[] = [];
    let vatThresholdBreachMonth: number | null = null;
    for (let m = 1; m <= 36; m++) {
      const rolling12 = accrualRevenueByMonth
        .slice(Math.max(0, m - 12), m)
        .reduce((a, b) => a + b, 0);
      if (vatThresholdBreachMonth === null && rolling12 >= vatThreshold) {
        vatThresholdBreachMonth = m;
      }
      if (effectiveVatStrategy === 'REGISTERED_FROM_DAY_1') {
        isVatRegByMonth.push(true);
      } else if (effectiveVatStrategy === 'VAT_EXEMPT_OR_BELOW') {
        isVatRegByMonth.push(false);
      } else {
        isVatRegByMonth.push(
          vatThresholdBreachMonth !== null && m > vatThresholdBreachMonth
        );
      }
    }

    const capExInputVatTotal = Math.round(day1CapExNet * vatRateDec);
    const capExIrrecovVat = isVatRegByMonth[0] ? 0 : capExInputVatTotal;
    const capExReclaimableVat = isVatRegByMonth[0] ? capExInputVatTotal : 0;
    const capitalizedCapEx = day1CapExNet + capExIrrecovVat;
    const monthlyDeprBase = Math.floor(capitalizedCapEx / 36);

    const loanTranches = fundingSources
      .filter(
        (f) =>
          f.sourceType === 'STARTUP_LOAN_MICROFINANCE' &&
          (Number(f.amount) || 0) > 0
      )
      .map((f) => {
        const principal = Math.round(Number(f.amount) || 0);
        const startM = f.isReimbursementArrears
          ? Math.max(2, Number(f.reimbursementLagMonths) || 3)
          : 1;
        return {
          principal,
          balance: 0,
          startM,
          graceEndM: startM + (Number(loanGraceMonths) || 0),
          amortMonths: Math.max(12, Number(loanTermMonths) || 36),
        };
      });
    const monthlyLoanRate =
      Math.max(0, Number(loanInterestRate) || 0) / 100 / 12;

    let opCash = startingCashDay1;
    let fundedCash = startingCashDay1;
    let lowestOpCash = Infinity;
    let lowestOpMonth = 1;
    let lowestFundedCash = Infinity;
    let lowestFundedMonth = 1;
    let operatingBreakevenMonth: number | null = null;

    let prevStockNet = 0;
    let prevSupplierPayableGross = 0;
    let vatLiabilityBalance = 0;
    let vatPriorCycleUnsettled = 0;
    let carriedTaxLoss = 0;
    let ctPayableBalance = 0;
    const ctPaymentSchedule: Record<number, number> = {};

    let cumGrossBilled = 0;
    let cumSalesCashIn = 0;
    let cumDepr = 0;
    let cumShareEquity = 0;
    let cumDirectorLoans = 0;
    let cumGrantsReceived = 0;
    let cumOtherFunding = 0;
    let cumNetProfit = 0;

    const grossBilledByMonth: number[] = [];
    const months: SimMonthRow[] = [];
    const balanceSheets: SimBalanceSheetRow[] = [];

    const years: SimYearRow[] = [
      { year: 1, revenue: 0, exportRev: 0, cogs: 0, grossProfit: 0, payroll: 0, overheads: 0, marketing: 0, ebitda: 0, depr: 0, interest: 0, ebt: 0, tax: 0, netProfit: 0, debtService: 0 },
      { year: 2, revenue: 0, exportRev: 0, cogs: 0, grossProfit: 0, payroll: 0, overheads: 0, marketing: 0, ebitda: 0, depr: 0, interest: 0, ebt: 0, tax: 0, netProfit: 0, debtService: 0 },
      { year: 3, revenue: 0, exportRev: 0, cogs: 0, grossProfit: 0, payroll: 0, overheads: 0, marketing: 0, ebitda: 0, depr: 0, interest: 0, ebt: 0, tax: 0, netProfit: 0, debtService: 0 },
    ];

    for (let m = 1; m <= 36; m++) {
      const yrIdx = m <= 12 ? 0 : m <= 24 ? 1 : 2;
      const cust = custByMonth[m - 1];
      const revExVat = accrualRevenueByMonth[m - 1];
      const vatReg = isVatRegByMonth[m - 1];
      const exportSharePct =
        yrIdx === 0
          ? upstream.exportShareY1
          : yrIdx === 1
            ? upstream.exportShareY2
            : upstream.exportShareY3;
      const exportRev = Math.round(revExVat * (exportSharePct / 100));
      const domesticRev = revExVat - exportRev;

      const outputVat = vatReg ? Math.round(domesticRev * vatRateDec) : 0;
      const grossBilled = revExVat + outputVat;
      grossBilledByMonth.push(grossBilled);
      cumGrossBilled += grossBilled;

      const idxA = m - 1 - lagWhole;
      const idxB = idxA - 1;
      const billA = idxA >= 0 ? grossBilledByMonth[idxA] : 0;
      const billB = idxB >= 0 ? grossBilledByMonth[idxB] : 0;
      const salesCashIn = Math.round((1 - lagFrac) * billA + lagFrac * billB);
      cumSalesCashIn += salesCashIn;
      const closingDebtors = Math.max(0, cumGrossBilled - cumSalesCashIn);

      const cogsNet = Math.round(cust * upstream.unitDirectCostAndFees * costMult);
      const cogsVat = Math.round(cogsNet * vatRateDec);
      const cogsPnl = vatReg ? cogsNet : cogsNet + cogsVat;

      const compRow = upstream.comp.months36[m - 1];
      const payrollPnl = Math.round(
        (compRow?.totalCompensationCashOutflow || 2200) * costMult
      );
      const insurancePnl = Math.round(upstream.opsInsuranceMonthly * costMult);
      const vatableOpsNet = Math.round(
        (upstream.productTechMonthly +
          upstream.opsPremisesMonthly +
          extraAdminMonthly) *
          costMult
      );
      const vatableOpsVat = Math.round(vatableOpsNet * vatRateDec);
      const fixedOpsPnl =
        insurancePnl + (vatReg ? vatableOpsNet : vatableOpsNet + vatableOpsVat);

      const mktgNet = Math.round(
        (yrIdx === 0
          ? upstream.mktY1
          : yrIdx === 1
            ? upstream.mktY2
            : upstream.mktY3) * costMult
      );
      const mktgVat = Math.round(mktgNet * vatRateDec);
      const marketingPnl = vatReg ? mktgNet : mktgNet + mktgVat;

      let targetStockNet = 0;
      if (hasPhysicalStock) {
        const nextCust = m < 36 ? custByMonth[m] : cust;
        const runRateCust = Math.max(
          cust,
          nextCust,
          m === 1 ? Math.round(upstream.y1MonthlyCustomersTarget * 0.5) : 0
        );
        const unitInvCost = Math.round(
          upstream.unitDirectCostAndFees * costMult * (vatReg ? 1 : 1 + vatRateDec)
        );
        targetStockNet = runRateCust * unitInvCost * stockBufferMonths;
      }
      const stockDeltaBasis = targetStockNet - prevStockNet;
      const supplierPurchasesGross = vatReg
        ? cogsNet +
          stockDeltaBasis +
          cogsVat +
          Math.round(stockDeltaBasis * vatRateDec)
        : cogsPnl + stockDeltaBasis;

      let supplierCashPaid = supplierPurchasesGross;
      let closingCreditors = 0;
      if (supplierCredit30d) {
        if (supplierPurchasesGross >= 0) {
          supplierCashPaid = prevSupplierPayableGross;
          closingCreditors = supplierPurchasesGross;
        } else {
          supplierCashPaid = Math.max(
            0,
            prevSupplierPayableGross + supplierPurchasesGross
          );
          closingCreditors = 0;
        }
        prevSupplierPayableGross = closingCreditors;
      }
      const priorMonthClosingStock = m === 1 ? 0 : months[m - 2].closingStock;
      prevStockNet = targetStockNet;

      const fixedAndMktgCashOut =
        payrollPnl +
        insurancePnl +
        vatableOpsNet +
        vatableOpsVat +
        mktgNet +
        mktgVat;
      const capExGrossCashOut =
        m === 1 ? day1CapExNet + capExInputVatTotal : 0;

      const inputVatReclaimable = vatReg
        ? vatableOpsVat +
          mktgVat +
          cogsVat +
          (hasPhysicalStock
            ? Math.round((targetStockNet - priorMonthClosingStock) * vatRateDec)
            : 0) +
          (m === 1 ? capExReclaimableVat : 0)
        : 0;

      let vatSettlementCash = 0;
      const isSettlementMonth =
        upstream.vatReturnCycleMonths === 2
          ? m >= 3 && m % 2 === 1
          : m >= 4 && (m - 1) % 3 === 0;
      if (isSettlementMonth && vatPriorCycleUnsettled !== 0) {
        vatSettlementCash = -vatPriorCycleUnsettled;
        vatLiabilityBalance -= vatPriorCycleUnsettled;
        vatPriorCycleUnsettled = 0;
      }
      const netVatThisMonth = outputVat - inputVatReclaimable;
      vatLiabilityBalance += netVatThisMonth;
      vatPriorCycleUnsettled += netVatThisMonth;

      const deprThisMonth =
        m < 36 ? monthlyDeprBase : capitalizedCapEx - cumDepr;
      cumDepr += deprThisMonth;

      let fundingInThisMonth = 0;
      for (const f of fundingSources) {
        const amt = Math.round(Number(f.amount) || 0);
        if (amt <= 0) continue;
        const hitMonth = f.isReimbursementArrears
          ? Math.max(2, Math.min(24, Number(f.reimbursementLagMonths) || 4))
          : 1;
        if (m === hitMonth) {
          fundingInThisMonth += amt;
          if (
            f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
            f.founderInstrument === 'DIRECTOR_LOAN'
          ) {
            cumDirectorLoans += amt;
          } else if (
            f.sourceType === 'FOUNDER_SAVINGS_EQUITY' ||
            f.sourceType === 'ANGEL_SEIS_EIS_EQUITY'
          ) {
            cumShareEquity += amt;
          } else if (f.sourceType === 'LEO_EI_INNOVATE_GRANT') {
            cumGrantsReceived += amt;
          } else if (f.sourceType === 'OTHER') {
            cumOtherFunding += amt;
          }
        }
      }

      let loanInterestThisMonth = 0;
      let loanPrincipalThisMonth = 0;
      for (const tr of loanTranches) {
        if (m === tr.startM) {
          tr.balance += tr.principal;
        } else if (m > tr.startM && tr.balance > 0) {
          const interest = Math.round(tr.balance * monthlyLoanRate);
          loanInterestThisMonth += interest;
          if (m > tr.graceEndM) {
            const remMonths = Math.max(
              1,
              tr.amortMonths - (m - tr.graceEndM - 1)
            );
            const pmt =
              monthlyLoanRate > 0
                ? Math.round(
                    (tr.balance * monthlyLoanRate) /
                      (1 - Math.pow(1 + monthlyLoanRate, -remMonths))
                  )
                : Math.round(tr.balance / remMonths);
            let principalPaid = Math.min(
              tr.balance,
              Math.max(0, pmt - interest)
            );
            if (remMonths === 1) principalPaid = tr.balance;
            tr.balance -= principalPaid;
            loanPrincipalThisMonth += principalPaid;
          }
        }
      }
      const loanDebtServiceThisMonth =
        loanInterestThisMonth + loanPrincipalThisMonth;
      const closingLoanBalance = loanTranches.reduce(
        (s, t) => s + t.balance,
        0
      );

      const ctCashPaid = ctPaymentSchedule[m] || 0;
      if (ctCashPaid > 0) ctPayableBalance -= ctCashPaid;

      const operatingCashOutBeforeVatSettle =
        supplierCashPaid + fixedAndMktgCashOut + capExGrossCashOut + ctCashPaid;
      const netVatOutflow = -vatSettlementCash;
      const totalOpCashOut = operatingCashOutBeforeVatSettle + netVatOutflow;

      const recurringOpIn =
        salesCashIn + (vatSettlementCash > 0 && m > 4 ? vatSettlementCash : 0);
      const recurringOpOut =
        supplierCashPaid +
        fixedAndMktgCashOut +
        (vatSettlementCash < 0 ? Math.abs(vatSettlementCash) : 0);
      if (
        operatingBreakevenMonth === null &&
        m >= revStartMonth &&
        salesCashIn > 0 &&
        recurringOpIn >= recurringOpOut
      ) {
        operatingBreakevenMonth = m;
      }

      const openingFundedCash = fundedCash;
      opCash = opCash + salesCashIn - totalOpCashOut;
      fundedCash =
        fundedCash +
        salesCashIn +
        fundingInThisMonth -
        totalOpCashOut -
        loanDebtServiceThisMonth;
      const netMonthlyCashflow = fundedCash - openingFundedCash;

      if (opCash < lowestOpCash) {
        lowestOpCash = opCash;
        lowestOpMonth = m;
      }
      if (fundedCash < lowestFundedCash) {
        lowestFundedCash = fundedCash;
        lowestFundedMonth = m;
      }

      const y = years[yrIdx];
      y.revenue += revExVat;
      y.exportRev += exportRev;
      y.cogs += cogsPnl;
      y.payroll += payrollPnl;
      y.overheads += fixedOpsPnl;
      y.marketing += marketingPnl;
      y.depr += deprThisMonth;
      y.interest += loanInterestThisMonth;
      y.debtService += loanDebtServiceThisMonth;

      const monthlyProfitPreTax =
        revExVat -
        cogsPnl -
        payrollPnl -
        fixedOpsPnl -
        marketingPnl -
        deprThisMonth -
        loanInterestThisMonth;
      cumNetProfit += monthlyProfitPreTax;

      if (m === 12 || m === 24 || m === 36) {
        y.grossProfit = y.revenue - y.cogs;
        y.ebitda = y.grossProfit - y.payroll - y.overheads - y.marketing;
        y.ebt = y.ebitda - y.depr - y.interest;

        let taxable = 0;
        if (y.ebt < 0) {
          carriedTaxLoss += Math.abs(y.ebt);
        } else if (y.ebt > 0) {
          const usedLoss = Math.min(carriedTaxLoss, y.ebt);
          carriedTaxLoss -= usedLoss;
          taxable = y.ebt - usedLoss;
        }
        y.tax = computeCorpTaxForJurisdiction(
          taxable,
          selectedCountry,
          upstream.corpTaxFallbackRate
        );
        y.netProfit = y.ebt - y.tax;

        if (y.tax > 0) {
          ctPayableBalance += y.tax;
          cumNetProfit -= y.tax;
          if (m + 9 <= 36) ctPaymentSchedule[m + 9] = y.tax;
        }

        const netFixedAssets = capitalizedCapEx - cumDepr;
        const vatReceivable =
          vatLiabilityBalance < 0 ? Math.abs(vatLiabilityBalance) : 0;
        const vatPayable = vatLiabilityBalance > 0 ? vatLiabilityBalance : 0;
        const totalAssets =
          fundedCash +
          closingDebtors +
          targetStockNet +
          netFixedAssets +
          vatReceivable;
        const totalLiabilities =
          closingCreditors +
          vatPayable +
          ctPayableBalance +
          closingLoanBalance +
          cumDirectorLoans;
        const totalEquity =
          startingCashDay1 +
          cumShareEquity +
          cumGrantsReceived +
          cumOtherFunding +
          cumNetProfit;

        balanceSheets.push({
          year: (yrIdx + 1) as 1 | 2 | 3,
          cash: fundedCash,
          debtors: closingDebtors,
          stock: targetStockNet,
          netFixedAssets,
          vatReceivable,
          totalAssets,
          creditors: closingCreditors,
          vatPayable,
          ctPayable: ctPayableBalance,
          bankLoans: closingLoanBalance,
          directorLoans: cumDirectorLoans,
          totalLiabilities,
          shareCapital: startingCashDay1 + cumShareEquity + cumOtherFunding,
          grantReserve: cumGrantsReceived,
          retainedEarnings: cumNetProfit,
          totalEquity,
          netAssets: totalAssets - totalLiabilities,
        });
      }

      months.push({
        m,
        cust,
        vatReg,
        openingCash: openingFundedCash,
        paperRev: revExVat,
        outputVat,
        cashCollected: salesCashIn,
        fundingInThisMonth,
        supplierCashPaid,
        payrollCash: payrollPnl,
        opsAndMktgCash:
          insurancePnl + vatableOpsNet + vatableOpsVat + mktgNet + mktgVat,
        capExCash: capExGrossCashOut,
        vatSettlementCash,
        ctCashPaid,
        loanOut: loanDebtServiceThisMonth,
        totalOutgoingsDisplay:
          operatingCashOutBeforeVatSettle +
          (vatSettlementCash < 0 ? Math.abs(vatSettlementCash) : 0) +
          loanDebtServiceThisMonth,
        vatRefundInDisplay: vatSettlementCash > 0 ? vatSettlementCash : 0,
        netMonthlyCashflow,
        opCash,
        fundedCash,
        closingStock: targetStockNet,
        closingDebtors,
      });
    }

    const grantRows = fundingSources.filter(
      (f) =>
        f.sourceType === 'LEO_EI_INNOVATE_GRANT' && (Number(f.amount) || 0) > 0
    );
    const totalGrants = grantRows.reduce(
      (s, f) => s + (Number(f.amount) || 0),
      0
    );
    const maxGrantLag = grantRows.reduce(
      (mx, f) =>
        Math.max(
          mx,
          f.isReimbursementArrears
            ? Number(f.reimbursementLagMonths) || 4
            : 1
        ),
      1
    );
    let preGrantLowestFunded = lowestFundedCash;
    let preGrantLowestOp = startingCashDay1;
    if (maxGrantLag > 1) {
      const preSlice = months.slice(0, maxGrantLag - 1);
      preGrantLowestFunded = Math.min(...preSlice.map((x) => x.fundedCash));
      preGrantLowestOp = Math.min(...preSlice.map((x) => x.opCash));
    }

    const operatingDeficit = Math.max(0, -lowestOpCash);
    const recommendedFunding = Math.round(
      operatingDeficit * (1 + (Number(safetyBufferPct) || 0) / 100)
    );
    const totalStackCommitted = fundingSources.reduce(
      (s, f) => s + (Number(f.amount) || 0),
      0
    );
    const totalPrivateMatch =
      startingCashDay1 +
      fundingSources
        .filter((f) => f.sourceType !== 'LEO_EI_INNOVATE_GRANT')
        .reduce((s, f) => s + (Number(f.amount) || 0), 0);

    const eligibleSpendPool =
      selectedCountry === 'IE'
        ? upstream.productBuildCapEx +
          Math.max(0, upstream.opsEquipmentCapEx - upstream.ineligibleLaptopCapEx) +
          upstream.comp.years[1].annualTotalCashOutflow
        : upstream.productBuildCapEx +
          Math.round(upstream.opsEquipmentCapEx / 3) +
          upstream.comp.years[1].annualTotalCashOutflow;
    const maxEligibleGrantBySpend = Math.round(
      eligibleSpendPool * (upstream.grantMaxMatchPct / 100)
    );
    const requiredPrivateMatchForGrant = isUK
      ? Math.round(totalGrants * (30 / 70))
      : totalGrants;
    const grantExceedsMatch =
      totalGrants > 0 &&
      (totalPrivateMatch < requiredPrivateMatchForGrant ||
        totalGrants > maxEligibleGrantBySpend);

    const totalLoans = loanTranches.reduce((s, t) => s + t.principal, 0);
    const estMonthlyLoanPayment =
      totalLoans > 0
        ? monthlyLoanRate > 0
          ? Math.round(
              (totalLoans * monthlyLoanRate) /
                (1 -
                  Math.pow(
                    1 + monthlyLoanRate,
                    -Math.max(12, Number(loanTermMonths) || 36)
                  ))
            )
          : Math.round(totalLoans / Math.max(12, Number(loanTermMonths) || 36))
        : 0;

    const y2Dscr =
      years[1].debtService > 0 ? years[1].ebitda / years[1].debtService : null;
    const y3Dscr =
      years[2].debtService > 0 ? years[2].ebitda / years[2].debtService : null;

    const y1MonthlyBurnExVat =
      upstream.productTechMonthly +
      upstream.opsPremisesMonthly +
      upstream.opsInsuranceMonthly +
      upstream.comp.years[1].monthlyTotalCompensationAvg +
      upstream.mktY1 +
      extraAdminMonthly;

    const totalCapitalAvailable = startingCashDay1 + totalStackCommitted;
    const initialStockUse = months[0]?.closingStock || 0;
    const capExCashUse = capitalizedCapEx;
    const peakPreBreakevenBurnUse = Math.max(
      0,
      operatingDeficit - capExCashUse - initialStockUse
    );
    const totalCoreUses =
      capExCashUse + initialStockUse + peakPreBreakevenBurnUse;
    const workingCapitalBufferUse = Math.max(
      0,
      totalCapitalAvailable - totalCoreUses
    );
    const unfundedGapUse = Math.max(0, totalCoreUses - totalCapitalAvailable);

    return {
      debtorDays,
      months,
      years,
      balanceSheets,
      extraAdminMonthly,
      day1CapExNet,
      capitalizedCapEx,
      capExInputVatTotal,
      y1MonthlyBurnExVat,
      vatThresholdBreachMonth,
      lowestOpCash,
      lowestOpMonth,
      lowestFundedCash,
      lowestFundedMonth,
      operatingBreakevenMonth,
      operatingDeficit,
      recommendedFunding,
      totalStackCommitted,
      totalPrivateMatch,
      totalGrants,
      maxGrantLag,
      preGrantLowestFunded,
      preGrantLowestOp,
      requiredPrivateMatchForGrant,
      maxEligibleGrantBySpend,
      grantExceedsMatch,
      totalLoans,
      estMonthlyLoanPayment,
      y2Dscr,
      y3Dscr,
      sourcesUses: {
        totalSources: totalCapitalAvailable + unfundedGapUse,
        capExCashUse,
        initialStockUse,
        peakPreBreakevenBurnUse,
        workingCapitalBufferUse,
        unfundedGapUse,
      },
    };
  };

  const baseM = runFinancialEngine('BASE_CASE_OFFICIAL');
  const stressM = runFinancialEngine(stressScenario);
  const uwStressM = runFinancialEngine('UNDERWRITER_STRESS_TEST');

  /* ---------------------------------------------------------
     PERSISTENCE PAYLOAD BUILDERS (Syncs to Local & Cloud SQL)
     --------------------------------------------------------- */
  const buildStep1Payload = (): FinancialOverheadsTaxStep1Data => {
    const syncedItems: FinancialOverheadLineItem[] = [
      {
        id: 'sync-premises',
        category: 'PREMISES_RENT_UTILITIES',
        plainEnglishLabel: 'Workspace, rent & utilities',
        accountantLabel: 'Premises & Occupancy Costs',
        sourceModuleLabel: 'Module E (Operations)',
        monthlyCostYear1: upstream.opsPremisesMonthly,
        annualStepUpPercentYear2: 0,
        annualStepUpPercentYear3: 0,
        grantEligibilityTag: 'INELIGIBLE_ROUTINE_OPEX',
        notes: 'Auto-synced from Operations',
      },
      {
        id: 'sync-tech',
        category: 'SOFTWARE_CLOUD_AI',
        plainEnglishLabel: getBusinessModelProfile(
          plan.industryCategory,
          plan.moduleDData?.productVehicle?.formFactor
        ).softwareToolsOverheadLabel,
        accountantLabel: getBusinessModelProfile(
          plan.industryCategory,
          plan.moduleDData?.productVehicle?.formFactor
        ).isSaaS
          ? 'IT & Cloud Infrastructure'
          : 'Website, Storefront & Software Tools',
        sourceModuleLabel: 'Module D (Product)',
        monthlyCostYear1: upstream.productTechMonthly,
        annualStepUpPercentYear2: 0,
        annualStepUpPercentYear3: 0,
        grantEligibilityTag: 'ELIGIBLE_INNOVATION_OR_EXPORT',
        notes: 'Auto-synced from Product stack',
      },
      {
        id: 'sync-mktg',
        category: 'MARKETING_GROWTH_EVENTS',
        plainEnglishLabel: 'Marketing & customer acquisition',
        accountantLabel: 'Sales & Marketing Spend',
        sourceModuleLabel: 'Module I (Marketing)',
        monthlyCostYear1: upstream.mktY1,
        annualStepUpPercentYear2:
          upstream.mktY1 > 0
            ? Math.round(((upstream.mktY2 - upstream.mktY1) / upstream.mktY1) * 100)
            : 0,
        annualStepUpPercentYear3:
          upstream.mktY2 > 0
            ? Math.round(((upstream.mktY3 - upstream.mktY2) / upstream.mktY2) * 100)
            : 0,
        grantEligibilityTag: 'WORKING_CAPITAL_LOAN_ELIGIBLE',
        notes: 'Auto-synced from Marketing budget',
      },
      {
        id: 'sync-ins',
        category: 'INSURANCE_STATUTORY',
        plainEnglishLabel: 'Statutory business insurance',
        accountantLabel: 'Commercial Insurance',
        sourceModuleLabel: 'Module E (Compliance)',
        monthlyCostYear1: upstream.opsInsuranceMonthly,
        annualStepUpPercentYear2: 0,
        annualStepUpPercentYear3: 0,
        grantEligibilityTag: 'INELIGIBLE_ROUTINE_OPEX',
        notes: 'Auto-synced from Compliance',
      },
      ...extraAdminBills.map(
        (b): FinancialOverheadLineItem => ({
          id: b.id,
          category: 'ACCOUNTING_LEGAL_COMPLIANCE',
          plainEnglishLabel: b.label || 'Professional & admin fees',
          accountantLabel: 'Audit, Legal & Professional Fees',
          sourceModuleLabel: 'Module J (Finance)',
          monthlyCostYear1: Math.max(0, Number(b.monthly) || 0),
          annualStepUpPercentYear2: 0,
          annualStepUpPercentYear3: 0,
          grantEligibilityTag: 'INELIGIBLE_ROUTINE_OPEX',
          notes: 'Entered in Finance Step 1',
        })
      ),
    ];

    return {
      viewLanguageMode: 'PLAIN_ENGLISH_FOUNDER',
      operatingCostPosture: 'HYBRID_COWORKING_GROWTH',
      overheadLineItems: syncedItems,
      monthlyFounderDrawingsYear1:
        upstream.comp.years[1].monthlyFounderDrawingsAvg,
      monthlyTeamSalariesYear1:
        upstream.comp.years[1].monthlyTeamSalariesAndContractorsAvg,
      monthlyTeamSalariesYear2:
        upstream.comp.years[2].monthlyTeamSalariesAndContractorsAvg,
      monthlyTeamSalariesYear3:
        upstream.comp.years[3].monthlyTeamSalariesAndContractorsAvg,
      autoApplyEmployerPayrollTax: true,
      employerPayrollTaxRatePercent: upstream.comp.totalEmployerBurdenPercent,
      corporationTaxRatePercent: upstream.corpTaxFallbackRate,
      vatRegistrationStrategy: vatStrategy,
      otherVatRegistrationStrategyText: otherVatText,
      otherVatMode,
      standardVatRatePercent: upstream.vatRate,
      exportRevenueSharePercent: upstream.exportShareY3,
      exportTargetMarketsSummary:
        (plan.targetMarketsArray || []).join(', ') || 'IE, GB, EU',
      totalCapExEquipmentValue: baseM.day1CapExNet,
      capExDepreciationYears: 3,
      overheadsAndTaxNarrative: `Year 1 monthly operating burn is ${money(baseM.y1MonthlyBurnExVat)}/mo (Excl. VAT) with ${money(baseM.day1CapExNet)} Day-1 CapEx depreciated straight-line over 36 months. VAT posture: ${vatStrategy.replace(/_/g, ' ').toLowerCase()} (${upstream.vatRate}% ${upstream.vatReturnName}).`,
      lastSyncedFromUpstreamAt: new Date().toISOString(),
    };
  };

  const buildStep2Payload = (): WorkingCapitalTimingStep2Data => ({
    customerCollectionTiming: paymentTerms,
    otherCustomerCollectionTimingText: otherPaymentTermsText,
    customDebtorDays,
    inventoryStockTiming: hasPhysicalStock
      ? 'PAY_ON_DELIVERY_30_DAYS'
      : 'NO_PHYSICAL_STOCK_DIGITAL',
    upfrontStockMonthsBuffer: stockBufferMonths,
    seasonalityRampCurve: seasonality,
    otherSeasonalityRampCurveText: otherSeasonalityText,
    monthToStartRevenue,
    supplierCredit30d,
    workingCapitalNarrative: `Commercial revenue begins in Month ${monthToStartRevenue} with ${baseM.debtorDays}-day average debtor collection${hasPhysicalStock ? ` and a ${stockBufferMonths}-month stock buffer` : ''}${supplierCredit30d ? ', offset by 30-day supplier credit' : ''}. Operating cashflow breakeven is reached in ${baseM.operatingBreakevenMonth ? 'Month ' + baseM.operatingBreakevenMonth : 'post-M36'}.`,
  });

  const buildStep3Payload = (): CashflowFundingGapStep3Data => ({
    primaryFundingStrategy:
      baseM.totalGrants > 0
        ? 'GRANT_PLUS_MATCH_FUNDING'
        : baseM.totalLoans > 0
          ? 'STARTUP_LOAN_DEBT_BRIDGE'
          : 'BOOTSTRAPPED_FOUNDER_SAVINGS',
    startingCashBalanceDay1: startingCashDay1,
    safetyBufferPercent: safetyBufferPct,
    safetyBufferMode,
    otherSafetyBufferText,
    fundingSources,
    directorLoanSubordinated,
    loanInterestRatePercent: loanInterestRate,
    loanTermMonths,
    loanGraceMonths,
    recommendedCapitalRaise: baseM.recommendedFunding,
    operatingCashTroughAmount: baseM.operatingDeficit,
    lowestFundedBankBalance: baseM.lowestFundedCash,
    fundingGapNarrative:
      baseM.lowestFundedCash >= 0
        ? `Unfunded operating trough reaches ${money(baseM.lowestOpCash)} in Month ${baseM.lowestOpMonth}. Committed capital stack of ${money(baseM.totalStackCommitted)} bridges working capital and maintains a positive minimum bank balance of ${money(baseM.lowestFundedCash)} (Month ${baseM.lowestFundedMonth}) across all 36 months.`
        : `Unfunded operating trough reaches ${money(baseM.lowestOpCash)} in Month ${baseM.lowestOpMonth}. Current committed capital of ${money(baseM.totalStackCommitted)} leaves an unfunded cash shortfall of ${money(Math.abs(baseM.lowestFundedCash))} in Month ${baseM.lowestFundedMonth} that requires additional funding or cost reduction.`,
  });

  const buildStep4Payload = (): StatementsStressTestStep4Data => ({
    activeStressScenario: stressScenario,
    otherStressScenarioText: customStressLabel,
    customRevenueHaircutPercent: customSalesDropPct,
    customCostInflationPercent: customCostBumpPct,
    corporateIpReadinessStatus: corporateIpStatus,
    otherCorporateIpReadinessStatusText: otherCorporateIpText,
    writtenFinancialAssumptionsBlock: `3-Year revenue scales from ${money(baseM.years[0].revenue)} (Y1) to ${money(baseM.years[1].revenue)} (Y2) and ${money(baseM.years[2].revenue)} (Y3, ${upstream.exportShareY3}% export), generating ${money(baseM.years[2].ebitda)} Y3 EBITDA and ${money(baseM.years[2].netProfit)} Net Profit after loss-relieved Corporation Tax. Under −20% sales / +15% costs stress testing, minimum bank cash is ${money(uwStressM.lowestFundedCash)} (Month ${uwStressM.lowestFundedMonth}).`,
    ...( {
      year1Revenue: baseM.years[0].revenue,
      year2Revenue: baseM.years[1].revenue,
      year3Revenue: baseM.years[2].revenue,
      totalMonthlyBurnY1: baseM.y1MonthlyBurnExVat,
    } as Record<string, unknown> ),
  });

  /* ---------------------------------------------------------
     DYNAMIC UNDERWRITER BLIND-SPOT CARDS (Step 4)
     --------------------------------------------------------- */
  const autoSizeBalancedStack = () => {
    const targetTotalStack = Math.max(0, baseM.recommendedFunding);
    const existingGrant = fundingSources.find(
      (f) => f.sourceType === 'LEO_EI_INNOVATE_GRANT'
    );
    const grantLag = existingGrant
      ? Number(existingGrant.reimbursementLagMonths) || 4
      : 4;
    const sensibleGrantCap = isUK ? 15000 : 12000;

    // Respect the founder's declared personal savings / startup cash ceiling!
    const maxPersonalCash = Math.max(1500, declaredFounderCashCeiling || 6000);
    const otherRows = fundingSources.filter(
      (f) =>
        !(
          f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
          f.founderInstrument !== 'DIRECTOR_LOAN'
        ) &&
        f.sourceType !== 'LEO_EI_INNOVATE_GRANT' &&
        f.sourceType !== 'STARTUP_LOAN_MICROFINANCE'
    );
    const otherSum = otherRows.reduce(
      (s, f) => s + (Number(f.amount) || 0),
      0
    );

    let grantAmt = Math.min(
      sensibleGrantCap,
      baseM.maxEligibleGrantBySpend,
      Math.round((targetTotalStack * 0.35) / 500) * 500
    );

    const rawFounderNeed = Math.max(
      1500,
      Math.round((targetTotalStack - grantAmt - otherSum) / 500) * 500
    );
    const finalFounderEquity = Math.min(maxPersonalCash, rawFounderNeed);

    if (!isUK && grantAmt > startingCashDay1 + finalFounderEquity + otherSum) {
      grantAmt = startingCashDay1 + finalFounderEquity + otherSum;
    }

    const remainingGapAfterEquityAndGrant = Math.max(
      0,
      targetTotalStack - (finalFounderEquity + grantAmt + otherSum)
    );
    const loanCap = 25000;
    const autoLoanAmt =
      remainingGapAfterEquityAndGrant > 0
        ? Math.min(
            loanCap,
            Math.ceil(remainingGapAfterEquityAndGrant / 500) * 500
          )
        : 0;

    setFundingSources([
      {
        id: 'f-eq-auto',
        sourceType: 'FOUNDER_SAVINGS_EQUITY',
        founderInstrument: 'ORDINARY_SHARE_EQUITY',
        label: 'Founder ordinary share capital',
        amount: finalFounderEquity,
        isReimbursementArrears: false,
        reimbursementLagMonths: 0,
      },
      ...otherRows,
      ...(autoLoanAmt > 0
        ? [
            {
              id: 'f-loan-auto',
              sourceType:
                'STARTUP_LOAN_MICROFINANCE' as FundingSourceCategoryType,
              label: isUK
                ? 'British Business Bank Start Up Loan'
                : 'Microfinance Ireland Startup Loan',
              amount: autoLoanAmt,
              isReimbursementArrears: false,
              reimbursementLagMonths: 0,
            },
          ]
        : []),
      ...(grantAmt > 0
        ? [
            {
              id: existingGrant?.id || 'f-gr-auto',
              sourceType: 'LEO_EI_INNOVATE_GRANT' as FundingSourceCategoryType,
              label:
                existingGrant?.label ||
                (isUK
                  ? 'Innovate UK Smart Grant (quarterly arrears)'
                  : 'IE LEO Priming Grant (50% match)'),
              amount: grantAmt,
              isReimbursementArrears: true,
              reimbursementLagMonths: grantLag,
            },
          ]
        : []),
    ]);
  };

  const addStressBufferToEquity = (shortfallAmt: number) => {
    const addAmt = Math.ceil((Math.abs(shortfallAmt) + 2000) / 500) * 500;
    setFundingSources((prev) => {
      const idx = prev.findIndex(
        (f) =>
          f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
          f.founderInstrument !== 'DIRECTOR_LOAN'
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx
            ? { ...item, amount: (Number(item.amount) || 0) + addAmt }
            : item
        );
      }
      return [
        {
          id: `f-buf-${Date.now()}`,
          sourceType: 'FOUNDER_SAVINGS_EQUITY',
          founderInstrument: 'ORDINARY_SHARE_EQUITY',
          label: 'Founder contingency share buffer',
          amount: addAmt,
          isReimbursementArrears: false,
          reimbursementLagMonths: 0,
        },
        ...prev,
      ];
    });
  };

  const blindSpotCards: FocusBlindSpotCard[] = useMemo(() => {
    const cards: FocusBlindSpotCard[] = [];

    if (baseM.lowestFundedCash < 0) {
      cards.push({
        id: 'bs-base-solvency',
        tag: 'CASHFLOW_RISK',
        severity: 'CRITICAL',
        title: `Base plan bank dips to ${money(baseM.lowestFundedCash)} in Month ${baseM.lowestFundedMonth}`,
        description: `Assessors reject forecasts with unbridged negative cash months. Calibrating your Day-1 equity/loan stack bridges the ${money(baseM.operatingDeficit)} operating trough cleanly.`,
        fixLabel: `Auto-calibrate stack (${money(baseM.recommendedFunding)})`,
        onFixNow: () => {
          autoSizeBalancedStack();
          onStepChange(2);
          setQIndex(1);
        },
      });
    }

    if (
      baseM.totalGrants > 0 &&
      (baseM.preGrantLowestFunded < 0 || baseM.grantExceedsMatch)
    ) {
      cards.push({
        id: 'bs-grant-bridge',
        tag: 'GRANT_COMPLIANCE',
        severity: 'WARNING',
        title: 'Grant arrears bridge or co-funding match ratio needs adjustment',
        description:
          baseM.preGrantLowestFunded < 0
            ? `Your bank dips to ${money(baseM.preGrantLowestFunded)} in Months 1–${Math.max(1, baseM.maxGrantLag - 1)} before the Month ${baseM.maxGrantLag} grant arrives. State grants only reimburse paid receipts.`
            : `Your ${money(baseM.totalGrants)} grant exceeds ${countryPack.countryName}’s ${upstream.grantMaxMatchPct}% intervention limit relative to ${money(baseM.totalPrivateMatch)} private match funds.`,
        fixLabel: 'Calibrate compliant grant stack',
        onFixNow: () => {
          autoSizeBalancedStack();
          onStepChange(2);
          setQIndex(1);
        },
      });
    }

    if (uwStressM.lowestFundedCash < 0) {
      const bufNeeded =
        Math.ceil((Math.abs(uwStressM.lowestFundedCash) + 2000) / 500) * 500;
      cards.push({
        id: 'bs-uw-stress',
        tag: 'FINANCIAL_RISK',
        severity: 'WARNING',
        title: `Under −20% sales / +15% costs, bank reaches ${money(uwStressM.lowestFundedCash)} (M${uwStressM.lowestFundedMonth})`,
        description: `Loan underwriters at ${isUK ? 'British Business Bank' : 'Microfinance Ireland & Enterprise Ireland'} test whether a slow quarter breaches €0/£0. Adding a ${money(bufNeeded)} contingency buffer makes downside solvency pass.`,
        fixLabel: `Add ${money(bufNeeded)} equity buffer`,
        onFixNow: () => addStressBufferToEquity(uwStressM.lowestFundedCash),
      });
    }

    if (
      vatStrategy === 'REGISTER_AT_THRESHOLD' &&
      baseM.capExInputVatTotal >= 400
    ) {
      cards.push({
        id: 'bs-vat-reclaim',
        tag: 'FINANCIAL_REALITY',
        severity: 'INFO',
        title: `Waiting for VAT threshold forfeits ${money(baseM.capExInputVatTotal)} Day-1 setup VAT reclaim`,
        description: `Registering on Day 1 reclaims ${upstream.vatRate}% Input VAT on your ${money(baseM.day1CapExNet)} setup & equipment outlay in Month ${upstream.vatReturnCycleMonths + 1} while exports (${upstream.exportShareY3}% by Y3) remain 0%-rated.`,
        fixLabel: 'Switch to Register Day 1',
        onFixNow: () => setVatStrategy('REGISTERED_FROM_DAY_1'),
      });
    }

    const hasUnsubordinatedDirLoan =
      fundingSources.some(
        (f) =>
          f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
          f.founderInstrument === 'DIRECTOR_LOAN'
      ) && !directorLoanSubordinated;
    if (hasUnsubordinatedDirLoan) {
      cards.push({
        id: 'bs-dir-loan',
        tag: 'LEGAL_COMPLIANCE',
        severity: 'WARNING',
        title: 'Director’s Loan is not marked subordinated',
        description:
          'Bank and state equity underwriters require founder loans on the Balance Sheet to be subordinated (0% interest, no repayment ahead of commercial debt).',
        fixLabel: 'Mark Director Loan subordinated',
        onFixNow: () => setDirectorLoanSubordinated(true),
      });
    }

    if (upstream.comp.founderSalaryWarnings.length > 0) {
      const w = upstream.comp.founderSalaryWarnings[0];
      cards.push({
        id: 'bs-survival-gap',
        tag: 'TEAM_RISK',
        severity: 'WARNING',
        title: `${w.memberName}’s net take-home is ${money(w.monthlyShortfall)}/mo below Survival Budget`,
        description: `${isUK ? 'Start Up Loans' : 'Microfinance Ireland & LEO'} credit assessors check that Year ${w.yearScheduled} drawings/PAYE cover personal household bills (${money(w.monthlySurvivalBudget)}/mo).`,
      });
    }

    if (selectedCountry === 'IE' && upstream.ineligibleLaptopCapEx > 0) {
      cards.push({
        id: 'bs-ie-laptop',
        tag: 'GRANT_COMPLIANCE',
        severity: 'INFO',
        title: `IE LEO Laptop Rule: ${money(upstream.ineligibleLaptopCapEx)} auto-funded from private cash`,
        description:
          'Irish LEO Priming & Feasibility rules exclude standard laptops/PCs from grant claims — we automatically ringfenced this item to Founder Equity so your grant claim stays clean.',
      });
    }

    for (const aiItem of aiBlindSpots) {
      if (!cards.some((c) => c.id === aiItem.id)) {
        cards.push({
          id: aiItem.id,
          tag: 'FINANCIAL_RISK',
          severity: aiItem.severity,
          title: aiItem.title,
          description: `${aiItem.description} ${aiItem.actionableFix}`,
          suggestedAction: aiItem.actionableFix,
        });
      }
    }

    return cards;
  }, [
    baseM,
    uwStressM,
    vatStrategy,
    fundingSources,
    directorLoanSubordinated,
    upstream,
    selectedCountry,
    isUK,
    countryPack.countryName,
    aiBlindSpots,
  ]);

  const defaultExecSummary = `Over the 36-month forecast, ${plan.title || 'the business'} scales annual revenue from ${money(baseM.years[0].revenue)} in Year 1 to ${money(baseM.years[1].revenue)} in Year 2 and ${money(baseM.years[2].revenue)} in Year 3 (${upstream.exportShareY3}% international export share) at an ${pctFmt(baseM.years[2].revenue > 0 ? (baseM.years[2].grossProfit / baseM.years[2].revenue) * 100 : 0)} Gross Margin. Operating cashflow breakeven is achieved in ${baseM.operatingBreakevenMonth ? 'Month ' + baseM.operatingBreakevenMonth : 'Year 3'}, generating ${money(baseM.years[2].ebitda)} Year 3 EBITDA and ${money(baseM.years[2].netProfit)} Net Profit after loss-relieved Corporation Tax. ${
    baseM.lowestFundedCash >= 0
      ? `A balanced ${money(baseM.totalStackCommitted)} capital stack bridges all working capital, VAT timing, and grant arrears lags, maintaining a positive minimum bank balance of ${money(baseM.lowestFundedCash)} (Month ${baseM.lowestFundedMonth}).`
      : `Current committed capital of ${money(baseM.totalStackCommitted)} leaves an unfunded shortfall of ${money(Math.abs(baseM.lowestFundedCash))} at Month ${baseM.lowestFundedMonth} — additional equity, grant funding, or cost pacing is required to keep the bank balance positive.`
  }`;

  const resolvedExecSummary = (() => {
    const savedText = execNarrative.trim();
    if (!savedText) return defaultExecSummary;
    const savedClaimsPositive =
      /A balanced .*capital stack|maintaining a positive minimum bank balance/i.test(
        savedText
      );
    const savedClaimsShortfall = /unfunded shortfall|compromised solvency/i.test(
      savedText
    );
    if (
      (baseM.lowestFundedCash < 0 && savedClaimsPositive) ||
      (baseM.lowestFundedCash >= 0 && savedClaimsShortfall)
    ) {
      return defaultExecSummary;
    }
    return savedText;
  })();

  const buildStep5Payload = (
    overrideNarrative?: string,
    overrideDecisions?: Record<string, BlindSpotTriageDecision>
  ): FinanceExecutiveBriefStep5Data => {
    const confidence: FinanceReadinessConfidence =
      baseM.lowestFundedCash >= 0 && uwStressM.lowestFundedCash >= 0
        ? 'BANK_AND_GRANT_UNDERWRITING_READY'
        : baseM.operatingDeficit === 0
          ? 'BOOTSTRAP_CASHFLOW_SELF_FUNDED'
          : baseM.lowestFundedCash >= 0
            ? 'REQUIRES_BRIDGE_OR_LOAN_FACILITY'
            : 'NEEDS_UNIT_ECONOMICS_RECALIBRATION';

    return {
      blindSpots: blindSpotCards.map((c) => ({
        id: c.id,
        title: c.title,
        severity: c.severity || 'INFO',
        description: c.description,
        actionableFix: c.suggestedAction || c.fixLabel || 'Reviewed',
      })),
      blindSpotDecisions: overrideDecisions ?? bsDecisions,
      financeReadinessConfidence: confidence,
      executiveFinancialSummaryNarrative:
        (overrideNarrative ?? execNarrative).trim() || defaultExecSummary,
    };
  };

  const handleSynthesizeBriefAi = async () => {
    if (isVaultReadonly) return;
    setIsDraftingBriefAi(true);
    try {
      const gm3 =
        baseM.years[2].revenue > 0
          ? Math.round(
              (baseM.years[2].grossProfit / baseM.years[2].revenue) * 100
            )
          : 0;
      const res = await generateModuleJExecutiveBriefAction({
        planId: plan.id,
        planTitle: plan.title || 'Startup Plan',
        industryCategory: plan.industryCategory || 'Technology',
        hqCountryCode: selectedCountry,
        currencySymbol: currencySym,
        totalMonthlyBurnY1: baseM.y1MonthlyBurnExVat,
        effectiveDebtorDays: baseM.debtorDays,
        peakWorkingCapitalLockup:
          (baseM.balanceSheets[0]?.debtors || 0) +
          (baseM.balanceSheets[0]?.stock || 0),
        operatingCashTroughAmount: baseM.operatingDeficit,
        operatingCashTroughMonth: baseM.lowestOpMonth,
        totalStackedFunding: baseM.totalStackCommitted,
        revenueY1: baseM.years[0].revenue,
        revenueY2: baseM.years[1].revenue,
        revenueY3: baseM.years[2].revenue,
        exportRevenueSharePercent: upstream.exportShareY3,
        grossMarginY3Percent: gm3,
        ebitdaY3: baseM.years[2].ebitda,
        netProfitAfterTaxY3: baseM.years[2].netProfit,
        lowestStressedBankBalance: uwStressM.lowestFundedCash,
        lowestStressedMonth: uwStressM.lowestFundedMonth,
      });
      if (res.allowed) {
        if (res.blindSpots?.length) setAiBlindSpots(res.blindSpots);
        if (res.executiveFinancialSummaryNarrative) {
          setExecNarrative(res.executiveFinancialSummaryNarrative);
          await onSaveStep5Brief?.(
            buildStep5Payload(res.executiveFinancialSummaryNarrative),
            100
          );
        }
      }
    } finally {
      setIsDraftingBriefAi(false);
    }
  };

  /* ---------------------------------------------------------
     EXPORTS: 36-MONTH AUDITOR CSV & MARKDOWN BRIEF
     --------------------------------------------------------- */
  const download36MonthCsv = () => {
    const m =
      briefScenarioView === 'BASE_CASE_OFFICIAL' ? baseM : uwStressM;
    const headers = [
      'Month',
      `Opening Bank (${currency})`,
      `Paper Sales Ex-VAT (${currency})`,
      `Cash In - Customers Incl. VAT (${currency})`,
      `Funding & Grants In (${currency})`,
      `VAT Refund In (${currency})`,
      `Suppliers & Stock Cash Out (${currency})`,
      `Team & Payroll (${currency})`,
      `Overheads & Marketing Incl. VAT (${currency})`,
      `Day-1 CapEx Incl. VAT (${currency})`,
      `VAT Paid to Tax Authority (${currency})`,
      `Corporation Tax Paid (${currency})`,
      `Loan Debt Service (${currency})`,
      `Net Monthly Cashflow (${currency})`,
      `Closing Bank (${currency})`,
    ];
    const rows = m.months.map((r) =>
      [
        `M${r.m}`,
        r.openingCash,
        r.paperRev,
        r.cashCollected,
        r.fundingInThisMonth,
        r.vatSettlementCash > 0 ? r.vatSettlementCash : 0,
        r.supplierCashPaid,
        r.payrollCash,
        r.opsAndMktgCash,
        r.capExCash,
        r.vatSettlementCash < 0 ? Math.abs(r.vatSettlementCash) : 0,
        r.ctCashPaid,
        r.loanOut,
        r.netMonthlyCashflow,
        r.fundedCash,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug =
      (plan.title || 'startup')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'startup';
    a.href = url;
    a.download = `${slug}-36m-auditor-cashflow-${selectedCountry.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildBriefMarkdown = () => {
    const y = baseM.years;
    const bs = baseM.balanceSheets;
    return [
      `# ${plan.title || 'Startup Plan'} — 3-Year Financial & 36-Month Underwriting Brief (${countryPack.countryName})`,
      '',
      `## Executive Summary`,
      resolvedExecSummary,
      '',
      `## 1. 3-Year Profit & Loss (Excl. Recoverable VAT)`,
      `| Line Item | Year 1 | Year 2 | Year 3 |`,
      `| :--- | ---: | ---: | ---: |`,
      `| Revenue | ${money(y[0].revenue)} | ${money(y[1].revenue)} | ${money(y[2].revenue)} |`,
      `| Export Revenue | ${money(y[0].exportRev)} (${upstream.exportShareY1}%) | ${money(y[1].exportRev)} (${upstream.exportShareY2}%) | ${money(y[2].exportRev)} (${upstream.exportShareY3}%) |`,
      `| Direct COGS | ${money(-y[0].cogs)} | ${money(-y[1].cogs)} | ${money(-y[2].cogs)} |`,
      `| Gross Profit | ${money(y[0].grossProfit)} | ${money(y[1].grossProfit)} | ${money(y[2].grossProfit)} |`,
      `| Team & Payroll | ${money(-y[0].payroll)} | ${money(-y[1].payroll)} | ${money(-y[2].payroll)} |`,
      `| Marketing | ${money(-y[0].marketing)} | ${money(-y[1].marketing)} | ${money(-y[2].marketing)} |`,
      `| Overheads | ${money(-y[0].overheads)} | ${money(-y[1].overheads)} | ${money(-y[2].overheads)} |`,
      `| EBITDA | ${money(y[0].ebitda)} | ${money(y[1].ebitda)} | ${money(y[2].ebitda)} |`,
      `| Depreciation & Interest | ${money(-(y[0].depr + y[0].interest))} | ${money(-(y[1].depr + y[1].interest))} | ${money(-(y[2].depr + y[2].interest))} |`,
      `| Corporation Tax | ${money(-y[0].tax)} | ${money(-y[1].tax)} | ${money(-y[2].tax)} |`,
      `| **Net Profit After Tax** | **${money(y[0].netProfit)}** | **${money(y[1].netProfit)}** | **${money(y[2].netProfit)}** |`,
      '',
      `## 2. Year-End Reconciled Balance Sheet`,
      `- **End Year 1 Net Assets:** ${money(bs[0].netAssets)} (Bank: ${money(bs[0].cash)})`,
      `- **End Year 2 Net Assets:** ${money(bs[1].netAssets)} (Bank: ${money(bs[1].cash)})`,
      `- **End Year 3 Net Assets:** ${money(bs[2].netAssets)} (Bank: ${money(bs[2].cash)})`,
      '',
      `## 3. Cash Trough & Stress Resilience`,
      `- **Official Lowest Bank Balance:** ${money(baseM.lowestFundedCash)} (Month ${baseM.lowestFundedMonth})`,
      `- **Operating Cashflow Breakeven:** ${baseM.operatingBreakevenMonth ? 'Month ' + baseM.operatingBreakevenMonth : 'Post-M36'}`,
      `- **Downside Stress (−20% Sales / +15% Costs):** ${money(uwStressM.lowestFundedCash)} (Month ${uwStressM.lowestFundedMonth})`,
    ].join('\n');
  };

  const handlePrintAssessorBriefPdf = () => {
    const printM =
      briefScenarioView === 'BASE_CASE_OFFICIAL' ? baseM : uwStressM;
    const py = printM.years;
    const pbs = printM.balanceSheets;
    const pgm = (idx: number) =>
      py[idx].revenue > 0
        ? pctFmt((py[idx].grossProfit / py[idx].revenue) * 100)
        : '0.0%';

    const pVatLabel =
      vatStrategy === 'REGISTERED_FROM_DAY_1'
        ? `Day-1 VAT registered (${upstream.vatRate}%, ${upstream.vatReturnName})`
        : vatStrategy === 'REGISTER_AT_THRESHOLD'
          ? `Below-threshold start (${printM.vatThresholdBreachMonth ? `mandatory registration M${printM.vatThresholdBreachMonth + 1}` : 'below threshold Y1–Y3'})`
          : vatStrategy === 'VAT_EXEMPT_OR_BELOW'
            ? 'VAT-exempt supply (irrecoverable Input VAT capitalized/expensed)'
            : `Custom VAT (${otherVatText || otherVatMode})`;

    const sourcesRowsHtml = [
      ...(startingCashDay1 > 0
        ? [
            `<tr><td>Pre-existing Bank Cash</td><td class="r b mono">${escapeDocumentHtml(money(startingCashDay1))}</td></tr>`,
          ]
        : []),
      ...fundingSources.map((f) => {
        const subBadge =
          f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
          f.founderInstrument === 'DIRECTOR_LOAN' &&
          directorLoanSubordinated
            ? ' [Subordinated]'
            : '';
        const lagBadge = f.isReimbursementArrears
          ? ` (M${f.reimbursementLagMonths})`
          : '';
        return `<tr><td>${escapeDocumentHtml(f.label + lagBadge + subBadge)}</td><td class="r b mono">${escapeDocumentHtml(money(f.amount))}</td></tr>`;
      }),
      ...(printM.sourcesUses.unfundedGapUse > 0
        ? [
            `<tr class="neg-row"><td>Unfunded Gap</td><td class="r b mono">${escapeDocumentHtml(money(printM.sourcesUses.unfundedGapUse))}</td></tr>`,
          ]
        : []),
    ].join('');

    const usesRowsHtml = [
      `<tr><td>Product Build &amp; Equipment CapEx</td><td class="r b mono">${escapeDocumentHtml(money(printM.sourcesUses.capExCashUse))}</td></tr>`,
      ...(printM.sourcesUses.initialStockUse > 0
        ? [
            `<tr><td>Opening Stock Buffer</td><td class="r b mono">${escapeDocumentHtml(money(printM.sourcesUses.initialStockUse))}</td></tr>`,
          ]
        : []),
      `<tr><td>Pre-Breakeven Working Capital</td><td class="r b mono">${escapeDocumentHtml(money(printM.sourcesUses.peakPreBreakevenBurnUse))}</td></tr>`,
      `<tr><td>Contingency Treasury Cushion</td><td class="r b mono pos">${escapeDocumentHtml(money(printM.sourcesUses.workingCapitalBufferUse))}</td></tr>`,
    ].join('');

    const cashflowRowsHtml = printM.months
      .map((r) => {
        const isTrough = r.m === printM.lowestFundedMonth;
        const isBe = r.m === printM.operatingBreakevenMonth;
        const extraIn = r.fundingInThisMonth + r.vatRefundInDisplay;
        const rowCls = isTrough ? 'trough-row' : isBe ? 'be-row' : '';
        return `<tr class="${rowCls}">
          <td class="b mono">M${r.m}${isTrough ? ' ★' : ''}${isBe ? ' ◆' : ''}</td>
          <td class="r mono muted">${escapeDocumentHtml(money(r.openingCash))}</td>
          <td class="r mono">${escapeDocumentHtml(money(r.cashCollected))}</td>
          <td class="r mono ${extraIn > 0 ? 'pos b' : 'muted'}">${extraIn > 0 ? '+' + escapeDocumentHtml(money(extraIn)) : '—'}</td>
          <td class="r mono muted">${escapeDocumentHtml(money(-r.totalOutgoingsDisplay))}</td>
          <td class="r mono ${r.netMonthlyCashflow >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(signedMoney(r.netMonthlyCashflow))}</td>
          <td class="r mono b ${r.fundedCash < 0 ? 'neg' : ''}">${escapeDocumentHtml(money(r.fundedCash))}</td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    /* Zero @page margins suppresses native browser timestamp, title, and URL running headers & footers */
    @page {
      size: A4 portrait;
      margin: 0mm !important;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
      font-size: 11px;
      line-height: 1.48;
    }
    .mono {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
    }
    table.print-sheet-frame {
      width: 100%;
      border-collapse: collapse;
      border: 0;
    }
    table.print-sheet-frame > thead {
      display: table-header-group;
    }
    table.print-sheet-frame > tfoot {
      display: table-footer-group;
    }
    .print-margin-spacer {
      height: 14mm;
      line-height: 14mm;
      font-size: 1px;
    }
    td.print-sheet-cell {
      padding: 0 15mm;
      vertical-align: top;
    }
    .doc-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1.5px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
      break-inside: avoid;
    }
    .eyebrow {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #047857;
    }
    h1 {
      font-size: 21px;
      font-weight: 700;
      margin: 4px 0 2px;
      letter-spacing: -0.02em;
      color: #0f172a;
    }
    .badge {
      border: 1px solid #a7f3d0;
      background: #ecfdf5;
      color: #065f46;
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 18px;
      break-inside: avoid;
    }
    .kpi-box {
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .kpi-box.hi {
      border-color: #a7f3d0;
      background: #ecfdf5;
    }
    .kpi-val {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
    }
    .kpi-lbl {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .sec {
      margin-top: 18px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
    }
    .sec-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      break-after: avoid;
    }
    .sec-sub {
      font-size: 10px;
      font-weight: 500;
      color: #64748b;
    }
    table.fin-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
    }
    table.fin-tbl thead {
      display: table-header-group;
    }
    table.fin-tbl tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table.fin-tbl th {
      text-align: left;
      padding: 5px 6px;
      font-size: 9.5px;
      font-weight: 600;
      color: #64748b;
      border-bottom: 1px solid #cbd5e1;
      background: #f8fafc;
    }
    table.fin-tbl th.r, table.fin-tbl td.r {
      text-align: right;
    }
    table.fin-tbl td {
      padding: 4.5px 6px;
      border-bottom: 1px solid #f1f5f9;
      color: #1e293b;
    }
    table.fin-tbl tr.sub-row td {
      background: #f8fafc;
      font-weight: 600;
      color: #0f172a;
    }
    table.fin-tbl tr.tot-row td {
      background: #f1f5f9;
      font-weight: 700;
      color: #0f172a;
      border-top: 1px solid #cbd5e1;
    }
    table.fin-tbl tr.trough-row td {
      background: #fffbeb;
    }
    table.fin-tbl tr.be-row td {
      background: #ecfdf5;
    }
    table.fin-tbl tr.neg-row td {
      background: #fff1f2;
      color: #9f1239;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      break-inside: avoid;
    }
    .box-tbl {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
    }
    .b { font-weight: 600; }
    .muted { color: #64748b; }
    .pos { color: #065f46; }
    .neg { color: #be123c; }
    ul.notes {
      margin: 6px 0 0;
      padding-left: 16px;
      color: #334155;
      font-size: 10.5px;
    }
    ul.notes li { margin-bottom: 4px; }
    .doc-foot {
      margin-top: 20px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      color: #64748b;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <table class="print-sheet-frame">
    <thead><tr><td><div class="print-margin-spacer">&nbsp;</div></td></tr></thead>
    <tbody>
      <tr>
        <td class="print-sheet-cell">
          <div class="doc-head">
            <div>
              <div class="eyebrow">Assessor Financial &amp; 36-Month Cashflow Pack · ${escapeDocumentHtml(countryPack.countryName)} (${escapeDocumentHtml(currency)})</div>
              <h1>${escapeDocumentHtml(plan.title || 'Startup Plan')} — 3-Year Underwriting Pack</h1>
            </div>
            <span class="badge">${briefScenarioView === 'BASE_CASE_OFFICIAL' ? 'Official Base Case' : '−20% / +15% Stress Case'}</span>
          </div>

          <div class="kpi-grid">
            <div class="kpi-box hi">
              <div class="kpi-val mono">${escapeDocumentHtml(money(py[2].revenue))}</div>
              <div class="kpi-lbl">Year 3 Revenue (${upstream.exportShareY3}% export)</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-val mono pos">${printM.operatingBreakevenMonth ? 'Month ' + printM.operatingBreakevenMonth : 'Post-M36'}</div>
              <div class="kpi-lbl">Cashflow Breakeven</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-val mono ${printM.lowestFundedCash < 0 ? 'neg' : ''}">${escapeDocumentHtml(money(printM.lowestFundedCash))}</div>
              <div class="kpi-lbl">Lowest Bank (M${printM.lowestFundedMonth})</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-val mono ${py[2].netProfit >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(money(py[2].netProfit))}</div>
              <div class="kpi-lbl">Year 3 Net Profit</div>
            </div>
          </div>

          <div class="sec">
            <div class="sec-title"><span>1 · 3-Year Profit &amp; Loss Statement (Excl. Recoverable VAT)</span><span class="sec-sub">${escapeDocumentHtml(upstream.ctLabel)}</span></div>
            <table class="fin-tbl">
              <thead><tr><th>Line Item</th><th class="r">Year 1</th><th class="r">Year 2</th><th class="r">Year 3</th></tr></thead>
              <tbody>
                <tr><td class="b">Turnover / Revenue</td><td class="r mono">${escapeDocumentHtml(money(py[0].revenue))}</td><td class="r mono">${escapeDocumentHtml(money(py[1].revenue))}</td><td class="r mono b">${escapeDocumentHtml(money(py[2].revenue))}</td></tr>
                <tr><td class="pos">↳ International / Export Share</td><td class="r mono pos">${escapeDocumentHtml(money(py[0].exportRev))} (${upstream.exportShareY1}%)</td><td class="r mono pos">${escapeDocumentHtml(money(py[1].exportRev))} (${upstream.exportShareY2}%)</td><td class="r mono pos">${escapeDocumentHtml(money(py[2].exportRev))} (${upstream.exportShareY3}%)</td></tr>
                <tr><td class="muted">Cost of Sales (Direct COGS &amp; Fees)</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].cogs))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].cogs))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].cogs))}</td></tr>
                <tr class="sub-row"><td>Gross Profit &amp; Margin %</td><td class="r mono">${escapeDocumentHtml(money(py[0].grossProfit))} (${pgm(0)})</td><td class="r mono">${escapeDocumentHtml(money(py[1].grossProfit))} (${pgm(1)})</td><td class="r mono">${escapeDocumentHtml(money(py[2].grossProfit))} (${pgm(2)})</td></tr>
                <tr><td class="muted">Team Salaries, Drawings &amp; ${isVatRegion ? 'Employer PRSI/NIC' : 'Employer Payroll Taxes'}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].payroll))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].payroll))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].payroll))}</td></tr>
                <tr><td class="muted">Marketing &amp; Customer Acquisition</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].marketing))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].marketing))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].marketing))}</td></tr>
                <tr><td class="muted">Premises, Tech, Insurance &amp; Professional</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].overheads))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].overheads))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].overheads))}</td></tr>
                <tr class="sub-row"><td>EBITDA (Operating Cash Profit)</td><td class="r mono ${py[0].ebitda < 0 ? 'neg' : ''}">${escapeDocumentHtml(money(py[0].ebitda))}</td><td class="r mono ${py[1].ebitda < 0 ? 'neg' : ''}">${escapeDocumentHtml(money(py[1].ebitda))}</td><td class="r mono ${py[2].ebitda >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(money(py[2].ebitda))}</td></tr>
                <tr><td class="muted">CapEx Depreciation (36-mo straight-line)</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].depr))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].depr))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].depr))}</td></tr>
                ${printM.totalLoans > 0 ? `<tr><td class="muted">Loan Interest (${loanInterestRate}% APR)</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].interest))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].interest))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].interest))}</td></tr>` : ''}
                <tr><td class="muted">Corporation Tax (after trading loss relief)</td><td class="r mono muted">${escapeDocumentHtml(money(-py[0].tax))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[1].tax))}</td><td class="r mono muted">${escapeDocumentHtml(money(-py[2].tax))}</td></tr>
                <tr class="tot-row"><td>Net Profit / (Loss) After Tax</td><td class="r mono ${py[0].netProfit >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(money(py[0].netProfit))}</td><td class="r mono ${py[1].netProfit >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(money(py[1].netProfit))}</td><td class="r mono ${py[2].netProfit >= 0 ? 'pos' : 'neg'}">${escapeDocumentHtml(money(py[2].netProfit))}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="sec">
            <div class="sec-title"><span>2 · Balanced Sources &amp; Uses of Funds</span><span class="sec-sub">Sources = Uses</span></div>
            <div class="two-col">
              <div class="box-tbl"><table class="fin-tbl"><thead><tr><th>Sources of Funds</th><th class="r mono">${escapeDocumentHtml(money(printM.sourcesUses.totalSources))}</th></tr></thead><tbody>${sourcesRowsHtml}</tbody></table></div>
              <div class="box-tbl"><table class="fin-tbl"><thead><tr><th>Uses of Funds</th><th class="r mono">${escapeDocumentHtml(money(printM.sourcesUses.totalSources))}</th></tr></thead><tbody>${usesRowsHtml}</tbody></table></div>
            </div>
          </div>

          <div class="sec">
            <div class="sec-title"><span>3 · Year-End Balance Sheet Snapshot</span><span class="sec-sub pos">✓ Assets = Liabilities + Equity</span></div>
            <table class="fin-tbl">
              <thead><tr><th>Balance Sheet Item</th><th class="r">End Year 1</th><th class="r">End Year 2</th><th class="r">End Year 3</th></tr></thead>
              <tbody>
                <tr><td>Closing Bank Cash</td><td class="r mono">${escapeDocumentHtml(money(pbs[0].cash))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[1].cash))}</td><td class="r mono b">${escapeDocumentHtml(money(pbs[2].cash))}</td></tr>
                <tr><td class="muted">Trade Debtors + Stock + VAT Refund Due</td><td class="r mono">${escapeDocumentHtml(money(pbs[0].debtors + pbs[0].stock + pbs[0].vatReceivable))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[1].debtors + pbs[1].stock + pbs[1].vatReceivable))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[2].debtors + pbs[2].stock + pbs[2].vatReceivable))}</td></tr>
                <tr><td class="muted">Net Fixed Assets (after Depreciation)</td><td class="r mono">${escapeDocumentHtml(money(pbs[0].netFixedAssets))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[1].netFixedAssets))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[2].netFixedAssets))}</td></tr>
                <tr class="sub-row"><td>Total Assets</td><td class="r mono">${escapeDocumentHtml(money(pbs[0].totalAssets))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[1].totalAssets))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[2].totalAssets))}</td></tr>
                <tr><td class="muted">Less: Creditors, VAT &amp; Corp Tax Payable</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[0].creditors + pbs[0].vatPayable + pbs[0].ctPayable)))}</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[1].creditors + pbs[1].vatPayable + pbs[1].ctPayable)))}</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[2].creditors + pbs[2].vatPayable + pbs[2].ctPayable)))}</td></tr>
                <tr><td class="muted">Less: Loans &amp; Subordinated Director Loans</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[0].bankLoans + pbs[0].directorLoans)))}</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[1].bankLoans + pbs[1].directorLoans)))}</td><td class="r mono muted">${escapeDocumentHtml(money(-(pbs[2].bankLoans + pbs[2].directorLoans)))}</td></tr>
                <tr class="tot-row"><td>Net Assets (= Share Cap + Grants + Retained Profit)</td><td class="r mono">${escapeDocumentHtml(money(pbs[0].netAssets))}</td><td class="r mono">${escapeDocumentHtml(money(pbs[1].netAssets))}</td><td class="r mono pos">${escapeDocumentHtml(money(pbs[2].netAssets))}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="sec">
            <div class="sec-title"><span>4 · Underwriting Summary &amp; Statutory Disclosures</span></div>
            <p style="margin:0 0 6px;color:#334155;">${escapeDocumentHtml(resolvedExecSummary)}</p>
            <ul class="notes">
              <li><strong>VAT &amp; Tax Timing:</strong> ${escapeDocumentHtml(pVatLabel)}. Corporation Tax is computed after trading loss relief and paid 9 months post year-end (M21 / M33).</li>
              <li><strong>Downside Stress (−20% Sales / +15% Costs):</strong> Lowest 36-month bank balance under stress is <strong class="mono">${escapeDocumentHtml(money(uwStressM.lowestFundedCash))}</strong> (Month ${uwStressM.lowestFundedMonth}).</li>
            </ul>
          </div>

          <div class="sec">
            <div class="sec-title"><span>5 · Full 36-Month Gross Bank Cashflow Schedule (M1–M36)</span><span class="sec-sub">★ Lowest bank trough · ◆ Cashflow breakeven</span></div>
            <table class="fin-tbl">
              <thead><tr><th>Mo</th><th class="r">Opening</th><th class="r">Sales In</th><th class="r">Funding / VAT+</th><th class="r">Outgoings</th><th class="r">Net</th><th class="r">Closing Bank</th></tr></thead>
              <tbody>${cashflowRowsHtml}</tbody>
            </table>
          </div>

          <div class="doc-foot">
            <span>${escapeDocumentHtml(plan.title || 'Startup Plan')} · Confidential Financial Pack</span>
            <span>Prepared ${escapeDocumentHtml(new Date().toLocaleDateString('en-GB'))}</span>
          </div>
        </td>
      </tr>
    </tbody>
    <tfoot><tr><td><div class="print-margin-spacer">&nbsp;</div></td></tr></tfoot>
  </table>
</body>
</html>`;

    const existingFrame = document.getElementById('spf-module-j-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'spf-module-j-print-frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const previousDocTitle = document.title;
    document.title = ' ';

    const restoreAndCleanup = () => {
      document.title = previousDocTitle;
      setTimeout(() => {
        iframe.remove();
      }, 800);
    };

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    const frameWin = iframe.contentWindow;
    if (frameDoc && frameWin) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      frameWin.onafterprint = restoreAndCleanup;
      setTimeout(() => {
        try {
          frameWin.focus();
          frameWin.print();
        } finally {
          setTimeout(restoreAndCleanup, 1500);
        }
      }, 180);
    } else {
      restoreAndCleanup();
    }
  };

  /* =========================================================
     STEP 0: COSTS & VAT (2 Questions)
     ========================================================= */
  if (stepIndex === 0) {
    const q = Math.min(1, qIndex);
    const simRegDay1 = runFinancialEngine(
      'BASE_CASE_OFFICIAL',
      'REGISTERED_FROM_DAY_1'
    );
    const simWait = runFinancialEngine(
      'BASE_CASE_OFFICIAL',
      'REGISTER_AT_THRESHOLD'
    );
    const y1VatCashAdv =
      simRegDay1.months[11].fundedCash - simWait.months[11].fundedCash;
    const mFirstVatSettle =
      baseM.months[upstream.vatReturnCycleMonths]?.vatSettlementCash || 0;
    const survivalOk =
      upstream.comp.years[1].monthlyTotalCompensationAvg >=
      upstream.comp.canonicalMonthlySurvivalTotal;

    const handleNextStep0 = async () => {
      if (q === 0) {
        setQIndex(1);
        return;
      }
      if (!isVaultReadonly && onSaveStep1OverheadsTax) {
        setIsSaving(true);
        try {
          await onSaveStep1OverheadsTax(buildStep1Payload(), 25);
        } finally {
          setIsSaving(false);
        }
      }
      onStepChange(1);
    };

    const leftContent =
      q === 0 ? (
        <div>
          <FocusHeading
            title="Any extra monthly bills we haven’t counted yet?"
            subtitle="Tech, rent, insurance, team payroll, and marketing are already synced from earlier modules — just check your accountant & admin bills below."
          />
          <FocusHelpChips
            why="Grant assessors check that you haven’t forgotten statutory admin costs (CRO / Companies House filings, year-end accountant fees, banking charges, and compliance)."
            example={`Typical lean B2B startup admin: ${money(isUK ? 130 : 150)}/mo external bookkeeper & annual return + ${money(isUK ? 70 : 80)}/mo telecoms, legal & business banking.`}
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Costs & VAT] Confirm monthly accountant & statutory filing quote"
            disabled={isVaultReadonly}
          />

          {/* Auto-Synced Upstream Costs */}
          <div className="mt-6 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-950">
                Already synced from Modules D, E, F &amp; I (Year 1 avg)
              </span>
              <strong className="num text-emerald-900">
                {money(baseM.y1MonthlyBurnExVat - baseM.extraAdminMonthly)}/mo
              </strong>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 text-[11.5px] text-slate-700 sm:grid-cols-2">
              <div className="flex justify-between rounded-lg border border-line bg-white px-2.5 py-1.5">
                <span>Team &amp; drawings</span>
                <strong className="num">
                  {money(upstream.comp.years[1].monthlyTotalCompensationAvg)}
                </strong>
              </div>
              <div className="flex justify-between rounded-lg border border-line bg-white px-2.5 py-1.5">
                <span>Marketing budget</span>
                <strong className="num">{money(upstream.mktY1)}</strong>
              </div>
              <div className="flex justify-between rounded-lg border border-line bg-white px-2.5 py-1.5">
                <span>Space &amp; insurance</span>
                <strong className="num">
                  {money(
                    upstream.opsPremisesMonthly + upstream.opsInsuranceMonthly
                  )}
                </strong>
              </div>
              <div className="flex justify-between rounded-lg border border-line bg-white px-2.5 py-1.5">
                <span>
                  {getBusinessModelProfile(
                    plan.industryCategory,
                    plan.moduleDData?.productVehicle?.formFactor
                  ).isSaaS
                    ? 'Tech & hosting'
                    : 'Website & tools'}
                </span>
                <strong className="num">
                  {money(upstream.productTechMonthly)}
                </strong>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                <SourcePill label={isVatRegion ? 'Team + PRSI/NIC' : 'Team + Payroll Tax'} />
                <SourcePill label="Marketing" />
                <SourcePill label="Ops" />
                <SourcePill label="Product" />
              </div>
              <span
                className={`text-[11px] font-medium ${
                  survivalOk ? 'text-emerald-800' : 'text-amber-800'
                }`}
              >
                {survivalOk
                  ? `✓ Covers ${money(upstream.comp.canonicalMonthlySurvivalTotal)}/mo Personal Survival`
                  : `⚠ Below ${money(upstream.comp.canonicalMonthlySurvivalTotal)}/mo Personal Survival`}
              </span>
            </div>
          </div>

          {/* Extra Admin Bills */}
          <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
            {extraAdminBills.map((b, idx) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 p-3.5 text-xs"
              >
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={b.label}
                  onChange={(e) =>
                    setExtraAdminBills((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, label: e.target.value } : row
                      )
                    )
                  }
                  placeholder="Bill name (e.g. Bookkeeper)"
                  className="min-w-0 flex-1 text-base font-medium text-slate-900 outline-none sm:text-sm"
                />
                <span className="num flex shrink-0 items-center gap-1 rounded-lg border border-line px-2 py-1 font-semibold">
                  {currencySym}
                  <input
                    type="number"
                    min={0}
                    step={25}
                    disabled={isVaultReadonly}
                    value={b.monthly}
                    onChange={(e) =>
                      setExtraAdminBills((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                monthly: Math.max(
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
                      setExtraAdminBills((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="px-1.5 text-slate-400 hover:text-slate-700"
                    title="Remove bill"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          {!isVaultReadonly ? (
            <button
              type="button"
              onClick={() =>
                setExtraAdminBills((prev) => [
                  ...prev,
                  {
                    id: `ex-${Date.now()}`,
                    label: 'Other professional / admin bill',
                    monthly: 50,
                  },
                ])
              }
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
            >
              <Plus className="h-3.5 w-3.5" />
              Add another monthly bill
            </button>
          ) : null}
        </div>
      ) : (
        <div>
          <FocusHeading
            title="Will you register for VAT on Day 1?"
            subtitle={`Your P&L stays Excl. VAT while your 36-Month Cashflow models gross VAT collected, Input VAT reclaimed on setup gear, and ${upstream.vatReturnName} settlements.`}
          />
          <FocusHelpChips
            why={`Registering on Day 1 lets you reclaim ${upstream.vatRate}% Input VAT on your Day-1 setup & equipment outlay — whereas waiting until threshold means absorbing ${upstream.vatRate}% VAT on early supplier bills.`}
            example={`On ${money(baseM.day1CapExNet)} of Day-1 setup & gear, Day-1 VAT registration recovers +${money(baseM.capExInputVatTotal)} cash in Month ${upstream.vatReturnCycleMonths + 1}.`}
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Costs & VAT] Confirm voluntary Day-1 VAT registration vs threshold timing with accountant"
            disabled={isVaultReadonly}
          />

          <div className="mt-6 grid grid-cols-1 gap-2.5">
            {(
              [
                [
                  'REGISTERED_FROM_DAY_1',
                  'Register for VAT on Day 1 (Recommended for B2B / CapEx)',
                  `Reclaims +${money(baseM.capExInputVatTotal)} setup VAT in Month ${upstream.vatReturnCycleMonths + 1} (${signedMoney(y1VatCashAdv)} Year 1 bank advantage vs waiting).`,
                ],
                [
                  'REGISTER_AT_THRESHOLD',
                  'Wait until mandatory VAT threshold',
                  `Absorbs ${upstream.vatRate}% VAT on early costs. ${
                    simWait.vatThresholdBreachMonth
                      ? `Forecast crosses threshold in Month ${simWait.vatThresholdBreachMonth} (auto-registers M${simWait.vatThresholdBreachMonth + 1}).`
                      : `Stays below ${upstream.vatThresholdLabel} across 36 months.`
                  }`,
                ],
                [
                  'VAT_EXEMPT_OR_BELOW',
                  'VAT-exempt sector (Medical, Education, Financial)',
                  `0% Output VAT on sales; ${upstream.vatRate}% Input VAT on vatable costs & CapEx is irrecoverable.`,
                ],
                [
                  'OTHER',
                  'Other (EU OSS / Flat-Rate / Mixed)',
                  'Specify custom cross-border OSS, flat-rate, or partial-exemption treatment.',
                ],
              ] as Array<[VatRegistrationStrategyType, string, string]>
            ).map(([val, title, desc]) => (
              <button
                key={val}
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setVatStrategy(val)}
                className={`rounded-2xl border p-4 text-left transition ${
                  vatStrategy === val
                    ? 'border-emerald-700 bg-emerald-50/80'
                    : 'border-line bg-white hover:bg-surface'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">
                  {title}
                </div>
                <div className="mt-1 text-xs leading-relaxed text-slate-600">
                  {desc}
                </div>
              </button>
            ))}
          </div>

          {vatStrategy === 'OTHER' ? (
            <div className="mt-3 space-y-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
              <input
                type="text"
                disabled={isVaultReadonly}
                value={otherVatText}
                onChange={(e) => setOtherVatText(e.target.value)}
                placeholder="Describe your VAT setup (e.g. EU OSS digital services + domestic registration)..."
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">
                  Model cashflow VAT engine as:
                </span>
                <select
                  disabled={isVaultReadonly}
                  value={otherVatMode}
                  onChange={(e) =>
                    setOtherVatMode(
                      e.target.value as
                        | 'REGISTERED_FROM_DAY_1'
                        | 'REGISTER_AT_THRESHOLD'
                        | 'VAT_EXEMPT_OR_BELOW'
                    )
                  }
                  className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base font-medium text-slate-800 sm:text-xs"
                >
                  <option value="REGISTERED_FROM_DAY_1">
                    VAT Registered (reclaim Input VAT)
                  </option>
                  <option value="REGISTER_AT_THRESHOLD">
                    Unregistered until threshold
                  </option>
                  <option value="VAT_EXEMPT_OR_BELOW">
                    Exempt (irrecoverable Input VAT)
                  </option>
                </select>
              </div>
            </div>
          ) : null}
        </div>
      );

    const rightContent = (
      <div className="mx-auto max-w-[480px] space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Live burn &amp; {countryPack.countryName} tax engine
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="text-xs text-slate-500">
            Year 1 monthly operating burn (Excl. VAT)
          </div>
          <div className="num mt-1 text-3xl font-semibold text-slate-900">
            {money(baseM.y1MonthlyBurnExVat)}{' '}
            <span className="text-sm font-normal text-slate-400">/ mo</span>
          </div>
          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Day-1 Setup &amp; Gear CapEx (Excl. VAT)</span>
              <strong className="num text-slate-900">
                {money(baseM.day1CapExNet)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Month 1 Gross CapEx Cash Out (Incl. VAT)</span>
              <strong className="num text-slate-900">
                {money(baseM.day1CapExNet + baseM.capExInputVatTotal)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>
                First VAT Return (Month {upstream.vatReturnCycleMonths + 1})
              </span>
              <strong
                className={`num ${
                  mFirstVatSettle > 0 ? 'text-emerald-700' : 'text-slate-700'
                }`}
              >
                {mFirstVatSettle > 0
                  ? `${signedMoney(mFirstVatSettle)} refund in Month ${upstream.vatReturnCycleMonths + 1}`
                  : mFirstVatSettle < 0
                    ? `${money(mFirstVatSettle)} paid`
                    : 'Unregistered (no reclaim)'}
              </strong>
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">
            {countryPack.countryName} statutory tax rules (auto-applied)
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Corporation Tax</span>
            <strong className="num text-right text-slate-900">
              {upstream.ctLabel}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">CT Cash Payment</span>
            <strong className="num text-right text-slate-900">
              9 mos post year-end (M21 / M33)
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">VAT Rate &amp; Cycle</span>
            <strong className="num text-right text-slate-900">
              {upstream.vatRate}% · {upstream.vatReturnName}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Export Zero-Rating</span>
            <strong className="num text-right text-emerald-800">
              {upstream.exportShareY1}% Y1 → {upstream.exportShareY3}% Y3 (0%
              VAT)
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">CapEx Depreciation</span>
            <strong className="num text-right text-slate-900">
              36 mos straight-line
            </strong>
          </div>
        </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel={isVatRegion ? 'Costs & VAT' : 'Costs & Tax'}
        questionIndex={q}
        totalQuestions={2}
        canGoBack={q > 0}
        onBack={() => setQIndex(0)}
        onNext={handleNextStep0}
        isSaving={isSaving}
        nextLabel={q === 0 ? (isVatRegion ? 'Next: VAT Posture' : 'Next: Sales Tax') : 'Next: Cash Timing'}
        rightTitle="Live burn & tax"
        leftContent={leftContent}
        rightContent={rightContent}
      />
    );
  }

  /* =========================================================
     STEP 1: CASH TIMING (2 Questions)
     ========================================================= */
  if (stepIndex === 1) {
    const q = Math.min(1, qIndex);
    const first6 = baseM.months.slice(0, 6);
    const maxBar = Math.max(
      1000,
      ...first6.map((x) => Math.max(x.paperRev + x.outputVat, x.cashCollected))
    );
    const y1Bs = baseM.balanceSheets[0];

    const handleNextStep1 = async () => {
      if (q === 0) {
        setQIndex(1);
        return;
      }
      if (!isVaultReadonly && onSaveStep2WorkingCapital) {
        setIsSaving(true);
        try {
          await onSaveStep2WorkingCapital(buildStep2Payload(), 50);
        } finally {
          setIsSaving(false);
        }
      }
      onStepChange(2);
    };

    const leftContent =
      q === 0 ? (
        <div>
          <FocusHeading
            title="Which month do paying sales start — and how do they ramp?"
            subtitle="All seasonal curves are normalized so annual totals match your Pricing (Module H) targets while shifting month-by-month bank timing."
          />
          <FocusHelpChips
            why="Showing 1–3 pre-revenue build months and a realistic ramp proves to grant and loan evaluators that you understand working-capital burn before revenue kicks in."
            example={
              getBusinessModelProfile(
                plan.industryCategory,
                plan.moduleDData?.productVehicle?.formFactor
              ).isPhysical
                ? "A physical maker launching in Month 2 with a 'Slow start, strong H2' curve starts around ~38% of target monthly volume and ramps up toward peak seasonal and gifting months."
                : "B2B SaaS launching in Month 2 with a 'Slow start, strong H2' curve starts around ~38% of target monthly volume and scales steadily across Year 1."
            }
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Cash Timing] Confirm realistic first revenue month based on Product build schedule"
            disabled={isVaultReadonly}
          />

          <div className="mt-6 rounded-2xl border border-line bg-white p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-600">
                First paying customers arrive in
              </span>
              <span className="num text-2xl font-semibold text-slate-900">
                Month {monthToStartRevenue}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={9}
              disabled={isVaultReadonly}
              value={monthToStartRevenue}
              onChange={(e) => setMonthToStartRevenue(Number(e.target.value))}
              className="fc-range mt-3"
            />
            <div className="mt-1.5 flex justify-between text-xs text-slate-500">
              <span>
                {monthToStartRevenue === 1
                  ? 'Immediate Day-1 trading'
                  : `${monthToStartRevenue - 1} pre-revenue build month(s)`}
              </span>
              <span className="font-medium text-emerald-800">
                {baseM.operatingBreakevenMonth
                  ? `Cashflow breakeven: Month ${baseM.operatingBreakevenMonth}`
                  : 'Breakeven > M36'}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                [
                  'STEADY_LINEAR_RAMP',
                  'Steady all year',
                  'Smooth month-over-month growth',
                ],
                [
                  'SLOW_B2B_H2_WEIGHTED',
                  'Slow start, strong H2',
                  'Typical B2B / new product ramp',
                ],
                [
                  'Q4_RETAIL_GIFTING_PEAK',
                  'Q4 seasonal peak',
                  'Retail, gifting, or year-end surge',
                ],
                [
                  'SUMMER_HOSPITALITY_PEAK',
                  'Summer peak',
                  'Tourism, food, events, or outdoor',
                ],
                ['OTHER', 'Other', 'Custom seasonal pattern note'],
              ] as Array<[SeasonalityRampCurveType, string, string]>
            ).map(([val, lbl, sub]) => (
              <button
                key={val}
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setSeasonality(val)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  seasonality === val
                    ? 'border-emerald-700 bg-emerald-50/80'
                    : 'border-line bg-white hover:bg-surface'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">
                  {lbl}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
              </button>
            ))}
          </div>

          {seasonality === 'OTHER' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={otherSeasonalityText}
              onChange={(e) => setOtherSeasonalityText(e.target.value)}
              placeholder="Describe your seasonal curve (e.g. September & January academic intake)..."
              className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          ) : null}
        </div>
      ) : (
        <div>
          <FocusHeading
            title="When does customer money actually hit your bank?"
            subtitle="Invoiced sales and real bank cash are different — if B2B buyers pay 30–60 days after invoice, we track unpaid Trade Debtors on your Balance Sheet."
          />
          <FocusHelpChips
            why="Profitable startups run out of cash waiting 30–60 days for B2B invoices to clear. Modelling exact debtor days sizes your working-capital buffer accurately."
            example="Stripe / card checkout = 0 days. Standard SME invoices = Net 30 (1-month lag). Enterprise / supermarket buyers = Net 60 (2-month lag)."
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Cash Timing] Verify typical customer invoice payment terms (Net 30 vs card)"
            disabled={isVaultReadonly}
          />

          <div className="mt-5 grid grid-cols-1 gap-2">
            {(
              [
                [
                  'INSTANT_CARD_STRIPE_0',
                  'Instant card / Stripe (0 days)',
                  `Cash lands immediately — ${currencySym}0 tied up in unpaid invoices`,
                ],
                [
                  'NET_15_INVOICE',
                  '15 days after invoice',
                  'Half collected same month, half next month',
                ],
                [
                  'NET_30_STANDARD_B2B',
                  '30 days after invoice (Standard B2B)',
                  '1-month cash lag — creates 1 month of Trade Debtors',
                ],
                [
                  'NET_60_ENTERPRISE_RETAIL',
                  '60 days (Enterprise / Retail)',
                  '2-month cash lag — requires extra Day-1 working capital',
                ],
                ['OTHER', 'Other', 'Custom debtor days (0–120 days)'],
              ] as Array<[CustomerCollectionTimingType, string, string]>
            ).map(([val, lbl, sub]) => (
              <button
                key={val}
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setPaymentTerms(val)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  paymentTerms === val
                    ? 'border-emerald-700 bg-emerald-50/80'
                    : 'border-line bg-white hover:bg-surface'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">
                  {lbl}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
              </button>
            ))}
          </div>

          {paymentTerms === 'OTHER' ? (
            <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs sm:grid-cols-2">
              <label className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700">
                  Average debtor days
                </span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  disabled={isVaultReadonly}
                  value={customDebtorDays}
                  onChange={(e) =>
                    setCustomDebtorDays(
                      Math.max(0, Math.min(120, Number(e.target.value) || 0))
                    )
                  }
                  className="num w-20 rounded-lg border border-line bg-white px-2 py-1 text-right text-base font-semibold sm:text-xs"
                />
              </label>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={otherPaymentTermsText}
                onChange={(e) => setOtherPaymentTermsText(e.target.value)}
                placeholder="e.g. 50% deposit + 50% on delivery"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base outline-none focus:border-emerald-700 sm:text-xs"
              />
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-line bg-surface/70 px-3.5 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">
                  Upfront physical stock?
                </div>
                <div className="text-[11px] text-slate-500">
                  Holds {stockBufferMonths}-mo stock buffer on Balance Sheet
                </div>
              </div>
              <input
                type="checkbox"
                disabled={isVaultReadonly}
                checked={hasPhysicalStock}
                onChange={(e) => setHasPhysicalStock(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-emerald-700"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-line bg-surface/70 px-3.5 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">
                  30-day supplier credit?
                </div>
                <div className="text-[11px] text-slate-500">
                  Pay direct COGS/stock suppliers Net 30
                </div>
              </div>
              <input
                type="checkbox"
                disabled={isVaultReadonly}
                checked={supplierCredit30d}
                onChange={(e) => setSupplierCredit30d(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-emerald-700"
              />
            </label>
          </div>
        </div>
      );

    const rightContent = (
      <div className="mx-auto max-w-[480px] space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Working capital &amp; debtor lag
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="text-xs font-semibold text-slate-900">
            Months 1–6: Billed Invoices vs. Bank Cash Collected
          </div>
          <div className="mt-4 space-y-3 text-xs">
            {first6.map((row) => {
              const billedGross = row.paperRev + row.outputVat;
              return (
                <div key={row.m}>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Month {row.m}</span>
                    <span className="num">
                      Billed {money(billedGross)} · Bank in{' '}
                      <strong className="text-emerald-800">
                        {money(row.cashCollected)}
                      </strong>
                    </span>
                  </div>
                  <div className="mt-1 space-y-1">
                    <div className="h-1.5 rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-slate-300"
                        style={{
                          width: `${Math.round((billedGross / maxBar) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="h-1.5 rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{
                          width: `${Math.round((row.cashCollected / maxBar) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-slate-500">
            <span>
              <strong className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300" />
              Gross billed (Incl. VAT)
            </span>
            <span>
              <strong className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-700" />
              Cash landed in bank
            </span>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">
            Year-End Working Capital Snapshot (Month 12)
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Unpaid Trade Debtors (M12)</span>
            <strong className="num text-slate-900">
              {money(y1Bs.debtors)}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Inventory / Stock (M12)</span>
            <strong className="num text-slate-900">{money(y1Bs.stock)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Trade Creditors Owed (M12)</span>
            <strong className="num text-emerald-800">
              {money(y1Bs.creditors)}
            </strong>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2">
            <span className="font-medium text-slate-700">
              Operating Cashflow Breakeven
            </span>
            <strong className="num text-emerald-800">
              {baseM.operatingBreakevenMonth
                ? `Month ${baseM.operatingBreakevenMonth}`
                : 'Post-M36'}
            </strong>
          </div>
        </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Cash Timing"
        questionIndex={q}
        totalQuestions={2}
        canGoBack
        onBack={() => {
          if (q === 1) setQIndex(0);
          else onStepChange(0);
        }}
        onNext={handleNextStep1}
        isSaving={isSaving}
        nextLabel={q === 0 ? 'Next: Payment Lag' : 'Next: Funding Gap'}
        rightTitle="Working capital"
        leftContent={leftContent}
        rightContent={rightContent}
      />
    );
  }

  /* =========================================================
     STEP 2: FUNDING GAP & CAPITAL STACK (2 Questions)
     ========================================================= */
  if (stepIndex === 2) {
    const q = Math.min(1, qIndex);
    const hasDirectorLoan = fundingSources.some(
      (f) =>
        f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
        f.founderInstrument === 'DIRECTOR_LOAN'
    );

    const quarters = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36].map(
      (mn) => baseM.months[mn - 1]
    );
    const maxPos = Math.max(
      2000,
      ...quarters.map((x) => Math.max(0, x.fundedCash))
    );
    const maxNeg = Math.max(
      0,
      ...quarters.map((x) => Math.max(0, -x.fundedCash))
    );
    const totalSpan = maxPos + maxNeg;
    const posZonePx =
      maxNeg > 0 ? Math.max(48, Math.round((maxPos / totalSpan) * 136)) : 136;
    const negZonePx = maxNeg > 0 ? 136 - posZonePx : 0;

    const handleNextStep2 = async () => {
      if (q === 0) {
        setQIndex(1);
        return;
      }
      if (!isVaultReadonly && onSaveStep3CashflowGap) {
        setIsSaving(true);
        try {
          await onSaveStep3CashflowGap(buildStep3Payload(), 75);
        } finally {
          setIsSaving(false);
        }
      }
      onStepChange(3);
    };

    const getDropdownKeyForSource = (f: FundingSourceLineItem): string => {
      if (
        f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
        f.founderInstrument === 'DIRECTOR_LOAN'
      ) {
        return 'DIRECTOR_LOAN';
      }
      return f.sourceType;
    };

    const leftContent =
      q === 0 ? (
        <div>
          <FocusHeading
            title="How much pre-existing cash is already in the business bank today?"
            subtitle={`Leave at ${currencySym}0 if you haven’t funded the company yet — enter your planned founder investment, loans, and grants on the next screen so nothing is double-counted.`}
          />
          <FocusHelpChips
            why="Separating pre-existing company cash from new launch capital prevents accidentally counting your personal savings twice."
            example={`Brand-new pre-incorporation startup = ${currencySym}0 today. Already trading LTD = current business bank statement balance.`}
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Funding Gap] Confirm opening business bank balance vs new share capital injection"
            disabled={isVaultReadonly}
          />

          <div className="mt-6 rounded-2xl border border-line bg-white p-5">
            <label className="block text-xs font-medium text-slate-600">
              Pre-existing business bank balance (before new funding)
            </label>
            <div className="num mt-2 flex items-center gap-2 text-2xl font-semibold text-slate-900">
              <span className="text-slate-400">{currencySym}</span>
              <input
                type="number"
                min={0}
                step={500}
                disabled={isVaultReadonly}
                value={startingCashDay1}
                onChange={(e) =>
                  setStartingCashDay1(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full border-b-2 border-line pb-1 text-base outline-none focus:border-emerald-700 sm:text-2xl"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[0, 2500, 5000, 10000].map((val) => (
                <button
                  key={val}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => setStartingCashDay1(val)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                    startingCashDay1 === val
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-line bg-surface text-slate-600 hover:bg-white'
                  }`}
                >
                  {val === 0 ? `${currencySym}0 (New startup)` : money(val)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <div className="text-xs font-semibold text-slate-700">
              Safety contingency cushion above your lowest cash point
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ['15', '15%'],
                  ['20', '20% (Recommended)'],
                  ['30', '30%'],
                  ['OTHER', 'Other'],
                ] as const
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => {
                    setSafetyBufferMode(mode);
                    if (mode !== 'OTHER') setSafetyBufferPct(Number(mode));
                  }}
                  className={`rounded-full border px-4 py-2 text-xs font-medium transition ${
                    safetyBufferMode === mode
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-line bg-white text-slate-700 hover:bg-surface'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {safetyBufferMode === 'OTHER' ? (
              <div className="mt-2.5 grid grid-cols-1 gap-2 rounded-xl border border-line bg-surface p-3 text-xs sm:grid-cols-2">
                <label className="flex items-center justify-between gap-2">
                  <span>Custom safety buffer (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={isVaultReadonly}
                    value={safetyBufferPct}
                    onChange={(e) =>
                      setSafetyBufferPct(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className="num w-16 rounded-lg border border-line bg-white px-2 py-1 text-right text-base font-semibold sm:text-xs"
                  />
                </label>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={otherSafetyBufferText}
                  onChange={(e) => setOtherSafetyBufferText(e.target.value)}
                  placeholder="Reason (e.g. 6-month enterprise cycle)"
                  className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base outline-none sm:text-xs"
                />
              </div>
            ) : null}
          </div>

          <div
            className={`mt-5 rounded-2xl border p-4 text-xs leading-relaxed ${
              baseM.operatingDeficit > 0
                ? 'border-amber-200 bg-amber-50/80'
                : 'border-emerald-200 bg-emerald-50/70'
            }`}
          >
            {baseM.operatingDeficit > 0 ? (
              <>
                <strong className="text-slate-900">
                  Unfunded cash trough:
                </strong>{' '}
                Before external funding, your bank dips to{' '}
                <strong className="num text-slate-900">
                  {money(baseM.lowestOpCash)}
                </strong>{' '}
                in <strong>Month {baseM.lowestOpMonth}</strong>. With a{' '}
                {safetyBufferPct}% cushion, target capital stack is{' '}
                <strong className="num text-emerald-900">
                  {money(baseM.recommendedFunding)}
                </strong>
                .
              </>
            ) : (
              <>
                <strong className="text-emerald-950">Self-funded!</strong>{' '}
                Pre-existing cash covers all 36 months without going negative
                (lowest point:{' '}
                <strong className="num">{money(baseM.lowestOpCash)}</strong> in
                Month {baseM.lowestOpMonth}).
              </>
            )}
          </div>
        </div>
      ) : (
        <div>
          <FocusHeading
            title={`How will you fund the ${money(baseM.recommendedFunding)} target stack?`}
            subtitle={`Separate Ordinary Share Equity from Director’s Loans, and check that Day-1 cash covers Months 1–${Math.max(1, baseM.maxGrantLag - 1)} before any arrears grant lands.`}
          />
          <FocusHelpChips
            why={`${upstream.grantBodyLabel} grants are paid IN ARREARS after you pay suppliers and show bank statements. Underwriters check both your ${upstream.grantMaxMatchPct}% match ratio and pre-grant solvency.`}
            example={`Founder Ordinary Share Equity on Day 1 + ${upstream.grantBodyLabel} in Month 4 keeps Months 1–3 positive and satisfies private co-funding match.`}
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module J · Funding Gap] Confirm founder equity vs loan mix and grant claim schedule"
            disabled={isVaultReadonly}
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Committed stack:{' '}
              <strong className="num text-slate-900">
                {money(baseM.totalStackCommitted)}
              </strong>
            </span>
            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={autoSizeBalancedStack}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Auto-calibrate balanced stack ({money(baseM.recommendedFunding)})
              </button>
            ) : null}
          </div>

          {baseM.sourcesUses.unfundedGapUse > 0 ? (
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-950">
              <strong>
                Unfunded Cash Gap Warning ({money(baseM.sourcesUses.unfundedGapUse)}):
              </strong>{' '}
              Your 36-month cash trough ({money(baseM.recommendedFunding)} needed) exceeds your committed funding stack ({money(baseM.totalStackCommitted)}) because founder savings were capped at your declared personal cash limit ({money(declaredFounderCashCeiling)}). To close this gap without unrealistic personal cash, delay early hires in <strong>Team</strong> until monthly sales cover wages, or add an approved grant/loan line below.
            </div>
          ) : null}

          <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
            {fundingSources.map((f, idx) => {
              const dropKey = getDropdownKeyForSource(f);
              return (
                <div key={f.id} className="space-y-2 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={f.label}
                      onChange={(e) =>
                        setFundingSources((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, label: e.target.value } : row
                          )
                        )
                      }
                      className="min-w-0 flex-1 text-base font-semibold text-slate-900 outline-none sm:text-sm"
                    />
                    <span className="num flex shrink-0 items-center gap-1 rounded-lg border border-line px-2 py-1 font-semibold">
                      {currencySym}
                      <input
                        type="number"
                        min={0}
                        step={500}
                        disabled={isVaultReadonly}
                        value={f.amount}
                        onChange={(e) =>
                          setFundingSources((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    amount: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  }
                                : row
                            )
                          )
                        }
                        className="w-20 text-right text-base outline-none sm:text-xs"
                      />
                    </span>
                    {!isVaultReadonly ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFundingSources((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="px-1 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      disabled={isVaultReadonly}
                      value={dropKey}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFundingSources((prev) =>
                          prev.map((row, i) => {
                            if (i !== idx) return row;
                            if (v === 'DIRECTOR_LOAN') {
                              return {
                                ...row,
                                sourceType: 'FOUNDER_SAVINGS_EQUITY',
                                founderInstrument: 'DIRECTOR_LOAN',
                              };
                            }
                            if (v === 'FOUNDER_SAVINGS_EQUITY') {
                              return {
                                ...row,
                                sourceType: 'FOUNDER_SAVINGS_EQUITY',
                                founderInstrument: 'ORDINARY_SHARE_EQUITY',
                              };
                            }
                            if (v === 'LEO_EI_INNOVATE_GRANT') {
                              return {
                                ...row,
                                sourceType: 'LEO_EI_INNOVATE_GRANT',
                                founderInstrument: undefined,
                                isReimbursementArrears: true,
                                reimbursementLagMonths:
                                  row.reimbursementLagMonths || 4,
                              };
                            }
                            return {
                              ...row,
                              sourceType: v as FundingSourceCategoryType,
                              founderInstrument: undefined,
                            };
                          })
                        );
                      }}
                      className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <option value="FOUNDER_SAVINGS_EQUITY">
                        Founder Share Capital ({upstream.taxReliefLabel})
                      </option>
                      <option value="DIRECTOR_LOAN">
                        Founder / Director’s Loan (Balance Sheet Liability)
                      </option>
                      <option value="LEO_EI_INNOVATE_GRANT">
                        State Grant ({upstream.grantBodyLabel})
                      </option>
                      <option value="STARTUP_LOAN_MICROFINANCE">
                        {upstream.loanBodyLabel}
                      </option>
                      <option value="ANGEL_SEIS_EIS_EQUITY">
                        Angel / Investor Equity ({upstream.taxReliefLabel})
                      </option>
                      <option value="OTHER">Other funding source</option>
                    </select>

                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        disabled={isVaultReadonly}
                        checked={f.isReimbursementArrears}
                        onChange={(e) =>
                          setFundingSources((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    isReimbursementArrears: e.target.checked,
                                    reimbursementLagMonths: e.target.checked
                                      ? row.reimbursementLagMonths || 4
                                      : 0,
                                  }
                                : row
                            )
                          )
                        }
                        className="accent-emerald-700"
                      />
                      Paid in arrears
                      {f.isReimbursementArrears ? (
                        <span>
                          (Month{' '}
                          <input
                            type="number"
                            min={2}
                            max={18}
                            disabled={isVaultReadonly}
                            value={f.reimbursementLagMonths || 4}
                            onChange={(e) =>
                              setFundingSources((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        reimbursementLagMonths: Math.max(
                                          2,
                                          Math.min(
                                            18,
                                            Number(e.target.value) || 4
                                          )
                                        ),
                                      }
                                    : row
                                )
                              )
                            }
                            className="num w-11 rounded border border-line px-1 text-center text-base sm:text-[11px]"
                          />
                          )
                        </span>
                      ) : (
                        <span>(Day 1 cash)</span>
                      )}
                    </label>
                  </div>

                  {f.sourceType === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={f.otherSourceTypeText || ''}
                      onChange={(e) =>
                        setFundingSources((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, otherSourceTypeText: e.target.value }
                              : row
                          )
                        )
                      }
                      placeholder="Specify terms (e.g. Revenue-based advance / University prize / Convertible ASA)..."
                      className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base outline-none focus:border-emerald-700 sm:text-xs"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          {!isVaultReadonly ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setFundingSources((prev) => [
                    ...prev,
                    {
                      id: `f-ln-${Date.now()}`,
                      sourceType: 'STARTUP_LOAN_MICROFINANCE',
                      label: upstream.loanBodyLabel,
                      amount: 10000,
                      isReimbursementArrears: false,
                      reimbursementLagMonths: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5" />
                Add startup loan
              </button>
              <button
                type="button"
                onClick={() =>
                  setFundingSources((prev) => [
                    ...prev,
                    {
                      id: `f-dl-${Date.now()}`,
                      sourceType: 'FOUNDER_SAVINGS_EQUITY',
                      founderInstrument: 'DIRECTOR_LOAN',
                      label: 'Founder subordinated director loan',
                      amount: 5000,
                      isReimbursementArrears: false,
                      reimbursementLagMonths: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5" />
                Add director loan
              </button>
            </div>
          ) : null}

          {hasDirectorLoan ? (
            <label className="mt-3 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-surface/80 px-3.5 py-2.5 text-xs">
              <span className="text-slate-700">
                Subordinate Director’s Loan (0% interest, no repayment ahead of
                bank/grant milestones)
              </span>
              <input
                type="checkbox"
                disabled={isVaultReadonly}
                checked={directorLoanSubordinated}
                onChange={(e) => setDirectorLoanSubordinated(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
            </label>
          ) : null}

          {baseM.totalGrants > 0 ? (
            <div
              className={`mt-3 space-y-1 rounded-xl border p-3 text-xs ${
                baseM.grantExceedsMatch || baseM.preGrantLowestFunded < 0
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-emerald-200 bg-emerald-50/60'
              }`}
            >
              <div
                className={`flex items-center justify-between font-semibold ${
                  baseM.grantExceedsMatch
                    ? 'text-amber-900'
                    : 'text-emerald-950'
                }`}
              >
                <span>
                  Grant Match &amp; Arrears Check ({upstream.grantMaxMatchPct}%
                  max cap)
                </span>
                <span className="num">
                  Match: {money(baseM.totalPrivateMatch)} vs Req{' '}
                  {money(baseM.requiredPrivateMatchForGrant)}
                </span>
              </div>
              <div className="text-[11.5px] text-slate-700">
                {baseM.preGrantLowestFunded >= 0 ? (
                  <>
                    ✓ Months 1–{Math.max(1, baseM.maxGrantLag - 1)} stay solvent
                    before grant lands (min pre-grant cash:{' '}
                    <strong className="num">
                      {money(baseM.preGrantLowestFunded)}
                    </strong>
                    ).
                  </>
                ) : (
                  <>
                    ⚠ Bank dips to{' '}
                    <strong className="num text-rose-700">
                      {money(baseM.preGrantLowestFunded)}
                    </strong>{' '}
                    BEFORE Month {baseM.maxGrantLag} grant arrives — increase
                    Day-1 bridge cash.
                  </>
                )}
              </div>
            </div>
          ) : null}

          {baseM.totalLoans > 0 ? (
            <div className="mt-3 space-y-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-slate-500">Interest (% APR)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={25}
                    disabled={isVaultReadonly}
                    value={loanInterestRate}
                    onChange={(e) =>
                      setLoanInterestRate(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="num mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-base font-semibold sm:text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-500">Term (months)</span>
                  <input
                    type="number"
                    step={6}
                    min={12}
                    max={60}
                    disabled={isVaultReadonly}
                    value={loanTermMonths}
                    onChange={(e) =>
                      setLoanTermMonths(
                        Math.max(
                          12,
                          Math.min(60, Number(e.target.value) || 36)
                        )
                      )
                    }
                    className="num mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-base font-semibold sm:text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-500">Capital holiday</span>
                  <select
                    disabled={isVaultReadonly}
                    value={loanGraceMonths}
                    onChange={(e) =>
                      setLoanGraceMonths(Number(e.target.value))
                    }
                    className="num mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-base font-semibold sm:text-xs"
                  >
                    <option value={0}>0 mos</option>
                    <option value={3}>3 mos</option>
                    <option value={6}>6 mos</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-slate-600">
                <span>
                  Post-holiday repayment:{' '}
                  <strong className="num text-slate-900">
                    ~{money(baseM.estMonthlyLoanPayment)}/mo
                  </strong>
                </span>
                <span>
                  Y2 / Y3 DSCR:{' '}
                  <strong
                    className={`num ${
                      (baseM.y2Dscr ?? 99) >= 1.25
                        ? 'text-emerald-800'
                        : 'text-amber-800'
                    }`}
                  >
                    {baseM.y2Dscr !== null ? `${baseM.y2Dscr.toFixed(2)}×` : '—'}{' '}
                    /{' '}
                    {baseM.y3Dscr !== null ? `${baseM.y3Dscr.toFixed(2)}×` : '—'}
                  </strong>{' '}
                  (target ≥1.25×)
                </span>
              </div>
            </div>
          ) : null}
        </div>
      );

    const rightContent = (
      <div className="mx-auto max-w-[480px] space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          36-Month cash trough &amp; reconciliation
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            baseM.lowestFundedCash >= 0
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-rose-200 bg-rose-50'
          }`}
        >
          <div
            className={`text-xs font-semibold uppercase tracking-wider ${
              baseM.lowestFundedCash >= 0 ? 'text-emerald-800' : 'text-rose-800'
            }`}
          >
            {baseM.lowestFundedCash >= 0
              ? '✓ Bank stays positive across all 36 months'
              : '✕ Bank dips negative — increase Day-1 bridge'}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] text-slate-500">
                Lowest cash point (with stack)
              </div>
              <div
                className={`num text-xl font-bold ${
                  baseM.lowestFundedCash >= 0
                    ? 'text-slate-900'
                    : 'text-rose-700'
                }`}
              >
                {money(baseM.lowestFundedCash)}
              </div>
              <div className="text-[11px] text-slate-500">
                in Month {baseM.lowestFundedMonth}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">
                Month 36 closing bank
              </div>
              <div
                className={`num text-xl font-bold ${
                  baseM.months[35].fundedCash >= 0
                    ? 'text-emerald-800'
                    : 'text-rose-700'
                }`}
              >
                {money(baseM.months[35].fundedCash)}
              </div>
              <div className="text-[11px] text-slate-500">
                Stack: {money(baseM.totalStackCommitted)}
              </div>
            </div>
          </div>
        </div>

        {/* True Zero-Axis Q1–Q12 Bank Balance Curve */}
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">
              36-Month Bank Balance Curve (Q1–Q12)
            </span>
            <span className="num text-[11px] text-slate-400">
              Peak: {money(Math.max(...quarters.map((x) => x.fundedCash)))}
            </span>
          </div>
          <div className="mt-4">
            <div
              className="flex items-end gap-1.5 border-b border-slate-300"
              style={{ height: `${posZonePx}px` }}
            >
              {quarters.map((qRow) => {
                const val = qRow.fundedCash;
                const barPx =
                  val > 0
                    ? Math.max(4, Math.round((val / maxPos) * (posZonePx - 6)))
                    : 0;
                return (
                  <div
                    key={`pos-${qRow.m}`}
                    className="flex h-full flex-1 flex-col items-center justify-end"
                  >
                    {barPx > 0 ? (
                      <div
                        className="w-full rounded-t-md bg-emerald-700 transition-all"
                        style={{ height: `${barPx}px` }}
                        title={`M${qRow.m}: ${money(val)}`}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
            {negZonePx > 0 ? (
              <div
                className="flex items-start gap-1.5"
                style={{ height: `${negZonePx}px` }}
              >
                {quarters.map((qRow) => {
                  const val = qRow.fundedCash;
                  const barPx =
                    val < 0
                      ? Math.max(
                          4,
                          Math.round((Math.abs(val) / maxNeg) * (negZonePx - 4))
                        )
                      : 0;
                  return (
                    <div
                      key={`neg-${qRow.m}`}
                      className="flex h-full flex-1 flex-col items-center justify-start"
                    >
                      {barPx > 0 ? (
                        <div
                          className="w-full rounded-b-md bg-rose-500 transition-all"
                          style={{ height: `${barPx}px` }}
                          title={`M${qRow.m}: ${money(val)}`}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
            <div className="mt-1.5 flex gap-1.5">
              {quarters.map((_, idx) => (
                <div
                  key={idx}
                  className="num flex-1 text-center text-[9.5px] text-slate-400"
                >
                  Q{idx + 1}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5 rounded-2xl border border-line bg-white p-4 text-xs">
          <div className="flex justify-between font-semibold text-slate-900">
            <span>Sources = Uses Reconciliation</span>
            <span className="num text-emerald-800">
              {money(baseM.sourcesUses.totalSources)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Setup &amp; Equipment CapEx</span>
            <span className="num text-slate-800">
              {money(baseM.sourcesUses.capExCashUse)}
            </span>
          </div>
          {baseM.sourcesUses.initialStockUse > 0 ? (
            <div className="flex justify-between text-slate-500">
              <span>Opening Stock Buffer</span>
              <span className="num text-slate-800">
                {money(baseM.sourcesUses.initialStockUse)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between text-slate-500">
            <span>Pre-Breakeven Working Capital</span>
            <span className="num text-slate-800">
              {money(baseM.sourcesUses.peakPreBreakevenBurnUse)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Contingency Cash Reserve</span>
            <span className="num text-emerald-800">
              {money(baseM.sourcesUses.workingCapitalBufferUse)}
            </span>
          </div>
        </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Funding Gap"
        questionIndex={q}
        totalQuestions={2}
        canGoBack
        onBack={() => {
          if (q === 1) setQIndex(0);
          else onStepChange(1);
        }}
        onNext={handleNextStep2}
        isSaving={isSaving}
        nextLabel={q === 0 ? 'Next: Capital Stack' : 'Next: Stress Test'}
        rightTitle="Cash trough"
        leftContent={leftContent}
        rightContent={rightContent}
      />
    );
  }

  /* =========================================================
     STEP 3: NON-DESTRUCTIVE STRESS TEST & ENTITY POSTURE
     ========================================================= */
  if (stepIndex === 3) {
    const y = baseM.years;
    const gm = (idx: number) =>
      y[idx].revenue > 0
        ? pctFmt((y[idx].grossProfit / y[idx].revenue) * 100)
        : '0.0%';

    const handleNextStep3 = async () => {
      if (!isVaultReadonly && onSaveStep4Statements) {
        setIsSaving(true);
        try {
          await onSaveStep4Statements(buildStep4Payload(), 85);
        } finally {
          setIsSaving(false);
        }
      }
      onStepChange(4);
    };

    const leftContent = (
      <div>
        <FocusHeading
          title="Does your bank account survive a bad quarter?"
          subtitle="100% non-destructive: testing downside scenarios below compares against your Official Plan without overwriting your Brief or CSV."
        />
        <FocusHelpChips
          why={`Credit committees at ${isUK ? 'British Business Bank & Innovate UK' : 'Microfinance Ireland, LEO & Enterprise Ireland'} routinely apply −20% sales and +15% cost inflation to test solvency.`}
          example={`If Base Case stays positive and −20%/+15% Stress dips slightly, adding a contingency equity buffer makes your application resilient.`}
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="[Module J · Stress Test] Review downside contingency buffer with co-founder or mentor"
          disabled={isVaultReadonly}
        />

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              [
                'UNDERWRITER_STRESS_TEST',
                isGrantTrackPlan ? 'Bank / Grant Stress Test' : 'Commercial Stress Test',
                '−20% sales & +15% higher costs',
              ],
              [
                'DELAYED_LAUNCH_3_MO',
                '3-Month Launch Delay',
                'First revenue delayed 3 months while bills run',
              ],
              [
                'BASE_CASE_OFFICIAL',
                'Official Base Case',
                'Compare baseline side-by-side',
              ],
              [
                'OTHER',
                'Other (Custom Shock)',
                'Set custom sales drop & cost inflation',
              ],
            ] as Array<[FinancialStressScenarioType, string, string]>
          ).map(([val, lbl, sub]) => (
            <button
              key={val}
              type="button"
              disabled={isVaultReadonly}
              onClick={() => setStressScenario(val)}
              className={`rounded-2xl border p-3.5 text-left transition ${
                stressScenario === val
                  ? 'border-emerald-700 bg-emerald-50/80'
                  : 'border-line bg-white hover:bg-surface'
              }`}
            >
              <div className="text-sm font-semibold text-slate-900">{lbl}</div>
              <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
            </button>
          ))}
        </div>

        {stressScenario === 'OTHER' ? (
          <div className="mt-3 space-y-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
            <input
              type="text"
              disabled={isVaultReadonly}
              value={customStressLabel}
              onChange={(e) => setCustomStressLabel(e.target.value)}
              placeholder="Scenario name (e.g. Key supplier tariff / slower enterprise close)"
              className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base outline-none sm:text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-600">Sales drop (%)</span>
                <input
                  type="number"
                  min={0}
                  max={70}
                  disabled={isVaultReadonly}
                  value={customSalesDropPct}
                  onChange={(e) =>
                    setCustomSalesDropPct(
                      Math.max(0, Math.min(70, Number(e.target.value) || 0))
                    )
                  }
                  className="num mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base font-semibold sm:text-xs"
                />
              </label>
              <label className="block">
                <span className="text-slate-600">Cost inflation (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  disabled={isVaultReadonly}
                  value={customCostBumpPct}
                  onChange={(e) =>
                    setCustomCostBumpPct(
                      Math.max(0, Math.min(50, Number(e.target.value) || 0))
                    )
                  }
                  className="num mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base font-semibold sm:text-xs"
                />
              </label>
            </div>
          </div>
        ) : null}

        {/* Side-by-Side Protected Official vs Stressed */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface/60 p-4 text-xs">
          <div className="rounded-xl border border-line bg-white p-3.5">
            <div className="text-[11px] font-medium text-slate-500">
              Official Plan (Protected)
            </div>
            <div
              className={`num mt-1 text-lg font-bold ${
                baseM.lowestFundedCash >= 0
                  ? 'text-emerald-800'
                  : 'text-rose-700'
              }`}
            >
              {money(baseM.lowestFundedCash)}
            </div>
            <div className="text-[11px] text-slate-500">
              Min bank (M{baseM.lowestFundedMonth}) · Breakeven M
              {baseM.operatingBreakevenMonth || '36+'}
            </div>
          </div>
          <div
            className={`rounded-xl border bg-white p-3.5 ${
              stressM.lowestFundedCash >= 0
                ? 'border-emerald-300'
                : 'border-rose-300'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">
              Selected Stress Scenario
            </div>
            <div
              className={`num mt-1 text-lg font-bold ${
                stressM.lowestFundedCash >= 0
                  ? 'text-emerald-800'
                  : 'text-rose-700'
              }`}
            >
              {money(stressM.lowestFundedCash)}
            </div>
            <div className="text-[11px] text-slate-500">
              Min bank (M{stressM.lowestFundedMonth}) · Breakeven M
              {stressM.operatingBreakevenMonth || '36+'}
            </div>
          </div>
        </div>

        <div
          className={`mt-4 rounded-2xl border p-4 text-xs ${
            stressM.lowestFundedCash >= 0
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`font-semibold ${
                stressM.lowestFundedCash >= 0
                  ? 'text-emerald-950'
                  : 'text-amber-950'
              }`}
            >
              {stressM.lowestFundedCash >= 0
                ? '✓ PASS: Solvency holds even under downside stress!'
                : `⚠ Downside Dip: Bank reaches ${money(stressM.lowestFundedCash)} in Month ${stressM.lowestFundedMonth}`}
            </div>
            {stressM.lowestFundedCash < 0 && !isVaultReadonly ? (
              <button
                type="button"
                onClick={() => addStressBufferToEquity(stressM.lowestFundedCash)}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
              >
                + Add{' '}
                {money(
                  Math.ceil((Math.abs(stressM.lowestFundedCash) + 2000) / 500) *
                    500
                )}{' '}
                Buffer to Plan
              </button>
            ) : null}
          </div>
        </div>

        {/* Corporate & IP Readiness Pill Strip */}
        <div className="mt-5">
          <div className="text-xs font-semibold text-slate-700">
            Legal entity &amp; IP assignment posture
            {isGrantTrackPlan ? ' (for grant contract sign-off)' : ''}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(
              [
                ['LTD_INCORPORATED_IP_ASSIGNED', 'LTD incorporated + IP assigned'],
                ['INCORPORATION_IN_PROGRESS', 'Incorporating LTD now'],
                ['SOLE_TRADER_PRE_INCORPORATION', 'Sole trader / pre-incorporation'],
                ['OTHER', 'Other'],
              ] as Array<[CorporateIpReadinessStatusType, string]>
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setCorporateIpStatus(val)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  corporateIpStatus === val
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-line bg-white text-slate-600 hover:bg-surface'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {corporateIpStatus === 'OTHER' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={otherCorporateIpText}
              onChange={(e) => setOtherCorporateIpText(e.target.value)}
              placeholder="Describe entity / IP structure (e.g. DAC / CLG / University spin-out)..."
              className="mt-2.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
            />
          ) : null}
        </div>
      </div>
    );

    const rightContent = (
      <div className="mx-auto max-w-[480px] space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Official 3-Year P&amp;L waterfall
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              Official 3-Year P&amp;L (Excl. Recoverable VAT)
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
              Base Plan Protected
            </span>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="num w-full text-xs">
              <thead>
                <tr className="border-b border-line font-sans text-slate-400">
                  <th className="py-1.5 text-left font-medium">Line item</th>
                  <th className="py-1.5 text-right font-medium">Year 1</th>
                  <th className="py-1.5 text-right font-medium">Year 2</th>
                  <th className="py-1.5 text-right font-medium">Year 3</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-1.5 font-sans font-semibold text-slate-900">
                    Revenue
                  </td>
                  <td className="text-right">{money(y[0].revenue)}</td>
                  <td className="text-right">{money(y[1].revenue)}</td>
                  <td className="text-right font-semibold">
                    {money(y[2].revenue)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 font-sans text-[11px] text-emerald-800">
                    ↳ Export revenue
                  </td>
                  <td className="text-right text-[11px] text-emerald-800">
                    {money(y[0].exportRev)}
                  </td>
                  <td className="text-right text-[11px] text-emerald-800">
                    {money(y[1].exportRev)}
                  </td>
                  <td className="text-right text-[11px] text-emerald-800">
                    {money(y[2].exportRev)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-500">
                    Direct COGS
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[0].cogs)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[1].cogs)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[2].cogs)}
                  </td>
                </tr>
                <tr className="bg-surface/50">
                  <td className="py-1.5 font-sans font-medium text-slate-800">
                    Gross Profit (%)
                  </td>
                  <td className="text-right font-medium">
                    {money(y[0].grossProfit)}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({gm(0)})
                    </span>
                  </td>
                  <td className="text-right font-medium">
                    {money(y[1].grossProfit)}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({gm(1)})
                    </span>
                  </td>
                  <td className="text-right font-medium">
                    {money(y[2].grossProfit)}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({gm(2)})
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-500">
                    Team &amp; payroll
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[0].payroll)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[1].payroll)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[2].payroll)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-500">
                    Overheads &amp; mktg
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[0].overheads + y[0].marketing))}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[1].overheads + y[1].marketing))}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[2].overheads + y[2].marketing))}
                  </td>
                </tr>
                <tr className="bg-surface/50">
                  <td className="py-1.5 font-sans font-medium text-slate-900">
                    EBITDA
                  </td>
                  <td
                    className={`text-right ${
                      y[0].ebitda >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {money(y[0].ebitda)}
                  </td>
                  <td
                    className={`text-right ${
                      y[1].ebitda >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {money(y[1].ebitda)}
                  </td>
                  <td
                    className={`text-right font-semibold ${
                      y[2].ebitda >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {money(y[2].ebitda)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-500">
                    Depr. &amp; loan interest
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[0].depr + y[0].interest))}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[1].depr + y[1].interest))}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-(y[2].depr + y[2].interest))}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-500">
                    Corp Tax (loss-relieved)
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[0].tax)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[1].tax)}
                  </td>
                  <td className="text-right text-slate-500">
                    {money(-y[2].tax)}
                  </td>
                </tr>
                <tr className="bg-surface font-semibold">
                  <td className="py-2 font-sans text-slate-950">
                    Net Profit (after tax)
                  </td>
                  <td
                    className={`text-right ${
                      y[0].netProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {money(y[0].netProfit)}
                  </td>
                  <td
                    className={`text-right ${
                      y[1].netProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {money(y[1].netProfit)}
                  </td>
                  <td
                    className={`text-right ${
                      y[2].netProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {money(y[2].netProfit)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Stress Test"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(2)}
        onNext={handleNextStep3}
        isSaving={isSaving}
        nextLabel="Check Blind Spots"
        rightTitle="3-Year P&L"
        leftContent={leftContent}
        rightContent={rightContent}
      />
    );
  }

  /* =========================================================
     STEP 4: BLIND SPOTS (Underwriter Triage Deck)
     ========================================================= */
  if (stepIndex === 4) {
    return (
      <BlindSpotTriageDeck
        cards={blindSpotCards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            void onSaveStep5Brief?.(buildStep5Payload(undefined, next), 95);
          }
        }}
        onParkQuestion={(txt) => onParkOpenQuestion?.(`[Module J · Audit] ${txt}`)}
        onContinueToBrief={async () => {
          if (!isVaultReadonly) {
            await onSaveStep1OverheadsTax?.(buildStep1Payload(), 25);
            await onSaveStep2WorkingCapital?.(buildStep2Payload(), 50);
            await onSaveStep3CashflowGap?.(buildStep3Payload(), 75);
            await onSaveStep4Statements?.(buildStep4Payload(), 85);
            await onSaveStep5Brief?.(buildStep5Payload(), 100);
          }
          onStepChange(5);
        }}
        continueLabel="View Financial Brief"
        onRefreshAi={handleSynthesizeBriefAi}
        isRefreshingAi={isDraftingBriefAi}
        disabled={isVaultReadonly}
      />
    );
  }

  /* =========================================================
     STEP 5: ASSESSOR-GRADE FINANCIAL BRIEF & 36-MONTH SCHEDULE
     ========================================================= */
  const viewM =
    briefScenarioView === 'BASE_CASE_OFFICIAL' ? baseM : uwStressM;
  const y = viewM.years;
  const bs = viewM.balanceSheets;
  const gm = (idx: number) =>
    y[idx].revenue > 0
      ? pctFmt((y[idx].grossProfit / y[idx].revenue) * 100)
      : '0.0%';

  const vatSummaryLabel =
    vatStrategy === 'REGISTERED_FROM_DAY_1'
      ? `Day-1 VAT registered (${upstream.vatRate}%, ${upstream.vatReturnName})`
      : vatStrategy === 'REGISTER_AT_THRESHOLD'
        ? `Below-threshold start (${viewM.vatThresholdBreachMonth ? `mandatory registration M${viewM.vatThresholdBreachMonth + 1}` : 'below threshold Y1–Y3'})`
        : vatStrategy === 'VAT_EXEMPT_OR_BELOW'
          ? 'VAT-exempt supply (irrecoverable Input VAT capitalized/expensed)'
          : `Custom VAT (${otherVatText || otherVatMode})`;

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-12 print-only-full">
      {/* Left 8-Col Assessor Document */}
      <div className="overflow-y-auto bg-surface px-4 pb-24 pt-7 sm:px-8 lg:col-span-8 scroll-thin print-only-full">
        <article className="mx-auto max-w-[780px] rounded-2xl border border-line bg-white px-6 py-9 shadow-2xs sm:px-10 sm:py-11">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-400">
              Assessor Financial &amp; 36-Month Cashflow Pack ·{' '}
              {countryPack.countryName} ({currency})
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                briefScenarioView === 'BASE_CASE_OFFICIAL'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {briefScenarioView === 'BASE_CASE_OFFICIAL'
                ? 'Official Base Case'
                : 'Viewing −20% / +15% Stress Case'}
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-[27px]">
            {plan.title || 'Startup Plan'} — 3-Year Underwriting Pack
          </h1>

          {/* 4 Core Underwriting KPIs */}
          <div className="num mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/80 p-3.5">
              <div className="text-lg font-bold text-slate-950">
                {money(y[2].revenue)}
              </div>
              <div className="mt-0.5 font-sans text-[11px] text-slate-600">
                Year 3 Revenue ({upstream.exportShareY3}% export)
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <div className="text-lg font-bold text-emerald-800">
                {viewM.operatingBreakevenMonth
                  ? `Month ${viewM.operatingBreakevenMonth}`
                  : 'Post-M36'}
              </div>
              <div className="mt-0.5 font-sans text-[11px] text-slate-600">
                Cashflow Breakeven
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <div
                className={`text-lg font-bold ${
                  viewM.lowestFundedCash >= 0
                    ? 'text-slate-950'
                    : 'text-rose-700'
                }`}
              >
                {money(viewM.lowestFundedCash)}
              </div>
              <div className="mt-0.5 font-sans text-[11px] text-slate-600">
                Lowest Bank (M{viewM.lowestFundedMonth})
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <div
                className={`text-lg font-bold ${
                  y[2].netProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {money(y[2].netProfit)}
              </div>
              <div className="mt-0.5 font-sans text-[11px] text-slate-600">
                Year 3 Net Profit
              </div>
            </div>
          </div>

          {/* 1. Full 3-Year Profit & Loss Statement */}
          <section className="mt-8 border-t border-slate-100 pt-6 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900">
                1 · 3-Year Profit &amp; Loss Statement (Excl. Recoverable VAT)
              </div>
              <span className="text-[11px] text-slate-400">
                {upstream.ctLabel}
              </span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="num w-full">
                <thead>
                  <tr className="border-b border-slate-200 font-sans text-slate-500">
                    <th className="py-2 text-left font-medium">Line Item</th>
                    <th className="py-2 text-right font-medium">Year 1</th>
                    <th className="py-2 text-right font-medium">Year 2</th>
                    <th className="py-2 text-right font-medium">Year 3</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-1.5 font-sans font-semibold text-slate-900">
                      Turnover / Revenue
                    </td>
                    <td className="text-right">{money(y[0].revenue)}</td>
                    <td className="text-right">{money(y[1].revenue)}</td>
                    <td className="text-right font-semibold">
                      {money(y[2].revenue)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-[11px] text-emerald-800">
                      ↳ International / Export Share
                    </td>
                    <td className="text-right text-[11px] text-emerald-800">
                      {money(y[0].exportRev)} ({upstream.exportShareY1}%)
                    </td>
                    <td className="text-right text-[11px] text-emerald-800">
                      {money(y[1].exportRev)} ({upstream.exportShareY2}%)
                    </td>
                    <td className="text-right text-[11px] text-emerald-800">
                      {money(y[2].exportRev)} ({upstream.exportShareY3}%)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Cost of Sales (Direct COGS &amp; Fees)
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].cogs)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].cogs)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].cogs)}
                    </td>
                  </tr>
                  <tr className="bg-surface/60 font-semibold">
                    <td className="py-1.5 font-sans text-slate-900">
                      Gross Profit &amp; Margin %
                    </td>
                    <td className="text-right">
                      {money(y[0].grossProfit)} ({gm(0)})
                    </td>
                    <td className="text-right">
                      {money(y[1].grossProfit)} ({gm(1)})
                    </td>
                    <td className="text-right">
                      {money(y[2].grossProfit)} ({gm(2)})
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Team Salaries, Drawings &amp; {isVatRegion ? 'Employer PRSI/NIC' : 'Employer Payroll Taxes'}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].payroll)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].payroll)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].payroll)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Marketing &amp; Customer Acquisition
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].marketing)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].marketing)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].marketing)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Premises, Tech, Insurance &amp; Professional
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].overheads)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].overheads)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].overheads)}
                    </td>
                  </tr>
                  <tr className="bg-surface/60 font-semibold">
                    <td className="py-1.5 font-sans text-slate-900">
                      EBITDA (Operating Cash Profit)
                    </td>
                    <td
                      className={`text-right ${
                        y[0].ebitda >= 0 ? 'text-slate-900' : 'text-rose-700'
                      }`}
                    >
                      {money(y[0].ebitda)}
                    </td>
                    <td
                      className={`text-right ${
                        y[1].ebitda >= 0 ? 'text-slate-900' : 'text-rose-700'
                      }`}
                    >
                      {money(y[1].ebitda)}
                    </td>
                    <td
                      className={`text-right ${
                        y[2].ebitda >= 0 ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {money(y[2].ebitda)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      CapEx Depreciation (36-mo straight-line)
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].depr)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].depr)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].depr)}
                    </td>
                  </tr>
                  {viewM.totalLoans > 0 ? (
                    <tr>
                      <td className="py-1.5 font-sans text-slate-600">
                        Loan Interest ({loanInterestRate}% APR)
                      </td>
                      <td className="text-right text-slate-600">
                        {money(-y[0].interest)}
                      </td>
                      <td className="text-right text-slate-600">
                        {money(-y[1].interest)}
                      </td>
                      <td className="text-right text-slate-600">
                        {money(-y[2].interest)}
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Corporation Tax (after trading loss relief)
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[0].tax)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[1].tax)}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-y[2].tax)}
                    </td>
                  </tr>
                  <tr className="bg-surface font-bold">
                    <td className="py-2 font-sans text-slate-950">
                      Net Profit / (Loss) After Tax
                    </td>
                    <td
                      className={`text-right ${
                        y[0].netProfit >= 0
                          ? 'text-emerald-800'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(y[0].netProfit)}
                    </td>
                    <td
                      className={`text-right ${
                        y[1].netProfit >= 0
                          ? 'text-emerald-800'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(y[1].netProfit)}
                    </td>
                    <td
                      className={`text-right ${
                        y[2].netProfit >= 0
                          ? 'text-emerald-800'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(y[2].netProfit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Balanced Sources & Uses of Funds */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-semibold text-slate-900">
              2 · Balanced Sources &amp; Uses of Funds
            </div>
            <div className="num mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                <div className="flex justify-between bg-surface px-3.5 py-2 font-sans font-semibold text-slate-800">
                  <span>Sources of Funds</span>
                  <span className="num">
                    {money(viewM.sourcesUses.totalSources)}
                  </span>
                </div>
                {startingCashDay1 > 0 ? (
                  <div className="flex justify-between px-3.5 py-1.5">
                    <span className="font-sans text-slate-600">
                      Pre-existing Bank Cash
                    </span>
                    <strong>{money(startingCashDay1)}</strong>
                  </div>
                ) : null}
                {fundingSources.map((f) => (
                  <div
                    key={f.id}
                    className="flex justify-between gap-2 px-3.5 py-1.5"
                  >
                    <span className="truncate font-sans text-slate-700">
                      {f.label}{' '}
                      {f.isReimbursementArrears ? (
                        <span className="text-slate-400">
                          (M{f.reimbursementLagMonths})
                        </span>
                      ) : null}
                      {f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
                      f.founderInstrument === 'DIRECTOR_LOAN' &&
                      directorLoanSubordinated ? (
                        <span className="ml-1 text-emerald-700">
                          [Subordinated]
                        </span>
                      ) : null}
                    </span>
                    <strong className="shrink-0">{money(f.amount)}</strong>
                  </div>
                ))}
                {viewM.sourcesUses.unfundedGapUse > 0 ? (
                  <div className="flex justify-between bg-rose-50 px-3.5 py-1.5 text-rose-800">
                    <span className="font-sans font-medium">Unfunded Gap</span>
                    <strong>{money(viewM.sourcesUses.unfundedGapUse)}</strong>
                  </div>
                ) : null}
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                <div className="flex justify-between bg-surface px-3.5 py-2 font-sans font-semibold text-slate-800">
                  <span>Uses of Funds</span>
                  <span className="num">
                    {money(viewM.sourcesUses.totalSources)}
                  </span>
                </div>
                <div className="flex justify-between px-3.5 py-1.5">
                  <span className="font-sans text-slate-600">
                    Product Build &amp; Equipment CapEx
                  </span>
                  <strong>{money(viewM.sourcesUses.capExCashUse)}</strong>
                </div>
                {viewM.sourcesUses.initialStockUse > 0 ? (
                  <div className="flex justify-between px-3.5 py-1.5">
                    <span className="font-sans text-slate-600">
                      Opening Stock Buffer
                    </span>
                    <strong>{money(viewM.sourcesUses.initialStockUse)}</strong>
                  </div>
                ) : null}
                <div className="flex justify-between px-3.5 py-1.5">
                  <span className="font-sans text-slate-600">
                    Pre-Breakeven Working Capital
                  </span>
                  <strong>
                    {money(viewM.sourcesUses.peakPreBreakevenBurnUse)}
                  </strong>
                </div>
                <div className="flex justify-between px-3.5 py-1.5">
                  <span className="font-sans text-slate-600">
                    Contingency Treasury Cushion
                  </span>
                  <strong className="text-emerald-800">
                    {money(viewM.sourcesUses.workingCapitalBufferUse)}
                  </strong>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Year-End Reconciled Balance Sheet Snapshot */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900">
                3 · Year-End Balance Sheet &amp; Working Capital Snapshot
              </div>
              <span className="text-[11px] font-medium text-emerald-800">
                ✓ Assets = Liabilities + Equity
              </span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="num w-full text-[11.5px]">
                <thead>
                  <tr className="border-b border-slate-200 font-sans text-slate-500">
                    <th className="py-1.5 text-left font-medium">
                      Balance Sheet Item
                    </th>
                    <th className="py-1.5 text-right font-medium">
                      End Year 1
                    </th>
                    <th className="py-1.5 text-right font-medium">
                      End Year 2
                    </th>
                    <th className="py-1.5 text-right font-medium">
                      End Year 3
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-1.5 font-sans text-slate-700">
                      Closing Bank Cash
                    </td>
                    <td className="text-right">{money(bs[0].cash)}</td>
                    <td className="text-right">{money(bs[1].cash)}</td>
                    <td className="text-right font-semibold">
                      {money(bs[2].cash)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Trade Debtors + Stock + VAT Refund Due
                    </td>
                    <td className="text-right">
                      {money(
                        bs[0].debtors + bs[0].stock + bs[0].vatReceivable
                      )}
                    </td>
                    <td className="text-right">
                      {money(
                        bs[1].debtors + bs[1].stock + bs[1].vatReceivable
                      )}
                    </td>
                    <td className="text-right">
                      {money(
                        bs[2].debtors + bs[2].stock + bs[2].vatReceivable
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Net Fixed Assets (after Depreciation)
                    </td>
                    <td className="text-right">
                      {money(bs[0].netFixedAssets)}
                    </td>
                    <td className="text-right">
                      {money(bs[1].netFixedAssets)}
                    </td>
                    <td className="text-right">
                      {money(bs[2].netFixedAssets)}
                    </td>
                  </tr>
                  <tr className="bg-surface/50 font-medium">
                    <td className="py-1.5 font-sans text-slate-900">
                      Total Assets
                    </td>
                    <td className="text-right">{money(bs[0].totalAssets)}</td>
                    <td className="text-right">{money(bs[1].totalAssets)}</td>
                    <td className="text-right">{money(bs[2].totalAssets)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Less: Creditors, VAT &amp; Corp Tax Payable
                    </td>
                    <td className="text-right text-slate-600">
                      {money(
                        -(
                          bs[0].creditors +
                          bs[0].vatPayable +
                          bs[0].ctPayable
                        )
                      )}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(
                        -(
                          bs[1].creditors +
                          bs[1].vatPayable +
                          bs[1].ctPayable
                        )
                      )}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(
                        -(
                          bs[2].creditors +
                          bs[2].vatPayable +
                          bs[2].ctPayable
                        )
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-slate-600">
                      Less: Loans &amp; Subordinated Director Loans
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-(bs[0].bankLoans + bs[0].directorLoans))}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-(bs[1].bankLoans + bs[1].directorLoans))}
                    </td>
                    <td className="text-right text-slate-600">
                      {money(-(bs[2].bankLoans + bs[2].directorLoans))}
                    </td>
                  </tr>
                  <tr className="bg-surface font-bold">
                    <td className="py-1.5 font-sans text-slate-950">
                      Net Assets (= Share Cap + Grants + Retained Profit)
                    </td>
                    <td
                      className={`text-right ${
                        bs[0].netAssets >= 0
                          ? 'text-slate-950'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(bs[0].netAssets)}
                    </td>
                    <td
                      className={`text-right ${
                        bs[1].netAssets >= 0
                          ? 'text-slate-950'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(bs[1].netAssets)}
                    </td>
                    <td
                      className={`text-right ${
                        bs[2].netAssets >= 0
                          ? 'text-emerald-800'
                          : 'text-rose-700'
                      }`}
                    >
                      {money(bs[2].netAssets)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Underwriting Disclosures & Editable Executive Summary */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs leading-relaxed text-slate-700">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-slate-900">
                4 · Underwriting Summary &amp; Tax Disclosures (feeds Business
                Plan)
              </div>
              {!isVaultReadonly ? (
                <button
                  type="button"
                  onClick={async () => {
                    if (isEditingExecSummary) {
                      await onSaveStep5Brief?.(
                        buildStep5Payload(execNarrative || defaultExecSummary),
                        100
                      );
                      setIsEditingExecSummary(false);
                    } else {
                      if (!execNarrative) setExecNarrative(defaultExecSummary);
                      setIsEditingExecSummary(true);
                    }
                  }}
                  className="no-print text-xs font-medium text-emerald-800 hover:underline"
                >
                  {isEditingExecSummary ? 'Save summary' : 'Edit'}
                </button>
              ) : null}
            </div>

            {isEditingExecSummary && !isVaultReadonly ? (
              <textarea
                rows={4}
                value={execNarrative}
                onChange={(e) => setExecNarrative(e.target.value)}
                className="mt-2.5 w-full rounded-xl border border-line bg-surface/50 p-3 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
              />
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {resolvedExecSummary}
              </p>
            )}

            <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[11.5px] text-slate-600">
              <li>
                <strong>VAT &amp; Tax Timing:</strong> {vatSummaryLabel}.
                Corporation Tax is computed after trading loss relief and paid 9
                months post year-end (M21 / M33).
              </li>
              <li>
                <strong>Downside Stress (−20% Sales / +15% Costs):</strong>{' '}
                Lowest 36-month bank balance under stress is{' '}
                <strong className="num">
                  {money(uwStressM.lowestFundedCash)}
                </strong>{' '}
                (Month {uwStressM.lowestFundedMonth})
                {viewM.y2Dscr !== null && viewM.y3Dscr !== null
                  ? `; Year 2/3 Loan DSCR is ${viewM.y2Dscr.toFixed(2)}× / ${viewM.y3Dscr.toFixed(2)}×`
                  : ''}
                .
              </li>
            </ul>
          </section>

          {/* 5. Full 36-Month Gross Bank Cashflow Schedule */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">
                  5 · 36-Month Gross Bank Cashflow Schedule (Incl. VAT, Grants
                  &amp; Tax)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  ★ Lowest bank trough (M{viewM.lowestFundedMonth}:{' '}
                  {money(viewM.lowestFundedCash)}) · ◆ Cashflow breakeven (M
                  {viewM.operatingBreakevenMonth || '—'})
                </div>
              </div>
              <div className="no-print flex flex-wrap items-center gap-1.5">
                <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-[11px]">
                  {(
                    [
                      ['SUMMARY', 'Compact'],
                      ['ITEMIZED', 'Itemized'],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBriefCashflowDetail(k)}
                      className={`rounded-full px-2.5 py-1 font-medium transition ${
                        briefCashflowDetail === k
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-[11px]">
                  {(
                    [
                      ['Y1', 'Y1'],
                      ['Y2', 'Y2'],
                      ['Y3', 'Y3'],
                      ['ALL', 'All 36'],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBriefCashflowTab(k)}
                      className={`rounded-full px-2.5 py-1 font-medium transition ${
                        briefCashflowTab === k
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
              <table className="num w-full text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface font-sans text-slate-500">
                    <th className="px-2 py-2 text-left font-semibold">Mo</th>
                    <th className="px-1.5 py-2 text-right font-semibold">
                      Opening
                    </th>
                    <th className="px-1.5 py-2 text-right font-semibold">
                      Sales In
                    </th>
                    <th className="px-1.5 py-2 text-right font-semibold">
                      Funding/VAT+
                    </th>
                    {briefCashflowDetail === 'ITEMIZED' ? (
                      <>
                        <th className="px-1.5 py-2 text-right font-semibold">
                          COGS/Ops
                        </th>
                        <th className="px-1.5 py-2 text-right font-semibold">
                          Payroll
                        </th>
                        <th className="px-1.5 py-2 text-right font-semibold">
                          VAT/CT/Loan
                        </th>
                      </>
                    ) : (
                      <th className="px-1.5 py-2 text-right font-semibold">
                        Outgoings
                      </th>
                    )}
                    <th className="px-1.5 py-2 text-right font-semibold">
                      Net
                    </th>
                    <th className="px-2 py-2 text-right font-semibold">
                      Closing
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewM.months
                    .filter((r) =>
                      briefCashflowTab === 'ALL'
                        ? true
                        : briefCashflowTab === 'Y1'
                          ? r.m <= 12
                          : briefCashflowTab === 'Y2'
                            ? r.m >= 13 && r.m <= 24
                            : r.m >= 25
                    )
                    .map((r) => {
                      const isTrough = r.m === viewM.lowestFundedMonth;
                      const isBe = r.m === viewM.operatingBreakevenMonth;
                      const extraIn =
                        r.fundingInThisMonth + r.vatRefundInDisplay;
                      const taxAndDebtOut =
                        (r.vatSettlementCash < 0
                          ? Math.abs(r.vatSettlementCash)
                          : 0) +
                        r.ctCashPaid +
                        r.loanOut;
                      return (
                        <tr
                          key={r.m}
                          className={
                            isTrough
                              ? 'bg-amber-50/80'
                              : isBe
                                ? 'bg-emerald-50/50'
                                : ''
                          }
                        >
                          <td className="whitespace-nowrap px-2 py-1.5 font-semibold text-slate-800">
                            M{r.m}
                            {isTrough ? ' ★' : ''}
                            {isBe ? ' ◆' : ''}
                          </td>
                          <td className="px-1.5 py-1.5 text-right text-slate-500">
                            {money(r.openingCash)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right text-slate-800">
                            {money(r.cashCollected)}
                          </td>
                          <td
                            className={`px-1.5 py-1.5 text-right ${
                              extraIn > 0
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-300'
                            }`}
                          >
                            {extraIn > 0 ? `+${money(extraIn)}` : '—'}
                          </td>
                          {briefCashflowDetail === 'ITEMIZED' ? (
                            <>
                              <td className="px-1.5 py-1.5 text-right text-slate-600">
                                {money(
                                  -(
                                    r.supplierCashPaid +
                                    r.opsAndMktgCash +
                                    r.capExCash
                                  )
                                )}
                              </td>
                              <td className="px-1.5 py-1.5 text-right text-slate-600">
                                {money(-r.payrollCash)}
                              </td>
                              <td className="px-1.5 py-1.5 text-right text-slate-600">
                                {taxAndDebtOut > 0
                                  ? money(-taxAndDebtOut)
                                  : '—'}
                              </td>
                            </>
                          ) : (
                            <td className="px-1.5 py-1.5 text-right text-slate-600">
                              {money(-r.totalOutgoingsDisplay)}
                            </td>
                          )}
                          <td
                            className={`px-1.5 py-1.5 text-right ${
                              r.netMonthlyCashflow >= 0
                                ? 'text-emerald-800'
                                : 'text-rose-700'
                            }`}
                          >
                            {signedMoney(r.netMonthlyCashflow)}
                          </td>
                          <td
                            className={`px-2 py-1.5 text-right font-semibold ${
                              r.fundedCash < 0
                                ? 'text-rose-700'
                                : 'text-slate-950'
                            }`}
                          >
                            {money(r.fundedCash)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        </article>
      </div>

      {/* Right 4-Col Controls, Exports & Partner Perks */}
      <div className="no-print overflow-y-auto border-l border-line bg-white px-6 pb-24 pt-8 sm:px-8 lg:col-span-4 scroll-thin">
        <FocusHeading
          title="Assessor-ready financial pack"
          subtitle="Double-entry reconciled across your 3-Year P&L, Sources & Uses, Balance Sheet, and 36-Month VAT/Tax Cashflow."
        />

        <div className="mt-5 rounded-xl border border-line bg-surface p-3 text-xs">
          <div className="font-medium text-slate-700">
            Inspect Brief &amp; CSV in:
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setBriefScenarioView('BASE_CASE_OFFICIAL')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                briefScenarioView === 'BASE_CASE_OFFICIAL'
                  ? 'bg-slate-900 text-white'
                  : 'border border-line bg-white text-slate-600'
              }`}
            >
              Official Plan
            </button>
            <button
              type="button"
              onClick={() => setBriefScenarioView('UNDERWRITER_STRESS_TEST')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                briefScenarioView === 'UNDERWRITER_STRESS_TEST'
                  ? 'bg-amber-600 text-white'
                  : 'border border-line bg-white text-slate-600'
              }`}
            >
              −20% / +15% Stress
            </button>
          </div>
        </div>

        <div className="mt-5 divide-y divide-line rounded-2xl border border-line">
          {MODULE_J_FOCUS_STEPS.slice(0, 5).map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => onStepChange(idx)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium hover:bg-surface"
            >
              <span className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {lbl}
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
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-50"
          >
            {isDraftingBriefAi ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
            ) : (
              <FileCheck2 className="h-4 w-4 text-emerald-700" />
            )}
            {isDraftingBriefAi
              ? 'Calibrating underwriting narrative…'
              : 'Calibrate executive summary for Business Plan'}
          </button>
        ) : null}

        <button
          type="button"
          onClick={download36MonthCsv}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          <Download className="h-4 w-4 text-emerald-700" />
          Download 36-Month Itemized CSV (Excel)
        </button>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handlePrintAssessorBriefPdf}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
          >
            <Printer className="h-3.5 w-3.5" />
            Print A4 PDF
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(buildBriefMarkdown());
              setCopiedToast(true);
              setTimeout(() => setCopiedToast(false), 1800);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium ${
              copiedToast
                ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900'
                : 'border-line text-slate-700 hover:bg-surface'
            }`}
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedToast ? '✓ Brief Copied' : 'Copy Brief'}
          </button>
        </div>

        <button
          type="button"
          onClick={async () => {
            if (!isVaultReadonly) {
              await onSaveStep1OverheadsTax?.(buildStep1Payload(), 25);
              await onSaveStep2WorkingCapital?.(buildStep2Payload(), 50);
              await onSaveStep3CashflowGap?.(buildStep3Payload(), 75);
              await onSaveStep4Statements?.(buildStep4Payload(), 85);
              await onSaveStep5Brief?.(buildStep5Payload(), 100);
            }
            onContinueToGrants();
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          {isGrantTrackPlan
            ? 'Continue to Grants & Funding'
            : 'Continue to Business Setup'}
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="mt-6">
          <PartnerSlot
            slot="MOD_J_ACCOUNTING_BANKING"
            countryCode={selectedCountry}
            projectId={plan.id}
            planTitle={plan.title}
            founderName={founderName}
            founderEmail={founderEmail}
            compact
            title="Business Banking & Cloud Accounting"
            description="Grant drawdowns require a dedicated business IBAN and VAT/MTD receipt tracking."
          />
        </div>
      </div>
    </div>
  );
}
