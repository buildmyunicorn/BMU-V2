'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Landmark,
  Loader2,
  Printer,
  RefreshCw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  formatPlanCurrency,
  type SupportedCountryCode,
} from '@/lib/localization';
import { computeModuleFCompensationSchedule } from '@/lib/finance/cross-module-normalizer';
import { getBusinessModelProfile } from '@/lib/business-model/archetype';
import { generateModuleKStep5FundingBriefAction } from '@/app/actions/module-k';
import { PartnerSlot } from '@/components/workspace/partner-slot';
import type {
  ActiveStartupPlan,
  CapitalAllocationTierItem,
  FundingSourceLineItem,
  GrantRoadmapPhaseItem,
  InvestorTaxReliefSchemeType,
  ModuleKGrantKey,
  ModuleKStep1AuditSavedData,
  ModuleKStep2CapitalStackSavedData,
  ModuleKStep3ReimbursementBridgeSavedData,
  ModuleKStep4TaxReliefSavedData,
  ModuleKStep5FundingBriefSavedData,
  ReimbursementBridgeStrategyType,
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
   MODULE K — GRANTS, LOANS & TAX RELIEF (FOCUS CANVAS)
   6-Step One-Question-at-a-Time Flow:
   0: Eligibility (3 Net-New Questions · Zero Duplicates)
   1: Roadmap (2-Tab Split: Free Grants [Now / Unlocks Next / Not Fit] vs Repayable Loans [Default Off])
   2: Cash Bridge (Arrears Reimbursement Timing + 1-Click Sync to Finance Capital Stack)
   3: Tax Relief (IE Revenue SURE + R&D + EII | UK HMRC SEIS/EIS + ERIS/RDEC)
   4: Blind spots (Grant Assessor Trap Triage)
   5: Brief (Single Inter Font + Print Isolation + Grant Application Center Handoff)
   ========================================================= */

export const MODULE_K_FOCUS_STEPS = [
  'Eligibility',
  'Roadmap',
  'Cash Bridge',
  'Tax Relief',
  'Blind spots',
  'Brief',
] as const;

export interface FocusModuleKViewProps {
  plan: ActiveStartupPlan;
  stepIndex: number;
  onStepChange: (nextStep: number) => void;
  founderName?: string;
  founderEmail?: string;
  onSaveStep1Audit?: (
    data: ModuleKStep1AuditSavedData,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep2CapitalStack?: (
    data: ModuleKStep2CapitalStackSavedData,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep3Bridge?: (
    data: ModuleKStep3ReimbursementBridgeSavedData,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep4TaxRelief?: (
    data: ModuleKStep4TaxReliefSavedData,
    completionPct: number
  ) => Promise<void> | void;
  onSaveStep5Brief?: (
    data: ModuleKStep5FundingBriefSavedData,
    completionPct: number
  ) => Promise<void> | void;
  onSyncGrantsToFinanceStack?: (
    sources: FundingSourceLineItem[]
  ) => Promise<void> | void;
  onOpenGrantCenter?: (preselectedGrantSlug?: string) => void;
  onContinueToSetUp: () => void;
  onParkOpenQuestion?: (question: string) => Promise<void> | void;
  isVaultReadonly?: boolean;
}

type EntityStageOption =
  | 'PRE_INC'
  | 'SOLE_TRADER'
  | 'LTD_UNDER_6M'
  | 'LTD_6_TO_18M'
  | 'LTD_18_TO_36M'
  | 'OTHER';

type RdDepthOption =
  | 'HIGH_RD_30_PLUS'
  | 'CUSTOM_AI_ENGINEERING'
  | 'PROVEN_COMMERCIAL'
  | 'OTHER';

type PriorAidOption =
  | 'CLEAN_SLATE'
  | 'PRIOR_DE_MINIMIS'
  | 'ALREADY_PAID_SUPPLIERS'
  | 'OTHER';

type RoadmapPickState = 'NOW' | 'NEXT' | 'LOAN_ON' | 'NONE';

interface GrantCatalogueItem {
  id: string;
  moduleKKey: ModuleKGrantKey;
  portalSlug?: string;
  name: string;
  agency: string;
  type: 'GRANT' | 'STIPEND' | 'VOUCHER' | 'LOAN' | 'CLN';
  maxAmount: number;
  matchPct: number;
  arrears: boolean;
  lagWeeks: number;
  aprPercent?: number;
  rule: string;
}

interface ScoredCatalogueItem extends GrantCatalogueItem {
  isLoan: boolean;
  apr: number;
  chosenAmount: number;
  monthlyRepayment: number;
  totalInterest: number;
  stage: 'NOW' | 'NEXT' | 'NOT_FIT';
  unlockSteps: string[];
  readyFixes: string[];
  pick: RoadmapPickState;
}

const GRANT_CATALOGUE: Record<'IE' | 'GB' | 'ROW', GrantCatalogueItem[]> = {
  IE: [
    {
      id: 'IE_NEW_FRONTIERS',
      moduleKKey: 'IE_EI_PSSF',
      portalSlug: 'ie-enterprise-ireland-new-frontiers',
      name: 'Enterprise Ireland New Frontiers (Phase 2)',
      agency: 'Enterprise Ireland',
      type: 'STIPEND',
      maxAmount: 22500,
      matchPct: 0,
      arrears: false,
      lagWeeks: 0,
      rule: '€22,500 tax-free founder support + mentor desk (0% equity). Requires full-time founder & export potential.',
    },
    {
      id: 'IE_LEO_FEASIBILITY',
      moduleKKey: 'IE_LEO_FEASIBILITY',
      portalSlug: 'ie-leo-feasibility-study-grant',
      name: 'LEO Feasibility Study Grant',
      agency: 'Local Enterprise Office',
      type: 'GRANT',
      maxAmount: 15000,
      matchPct: 50,
      arrears: true,
      lagWeeks: 8,
      rule: '50% match (60% BMW) up to €15,000 for prototype development, market research & specialist consultancy. Paid in arrears.',
    },
    {
      id: 'IE_LEO_PRIMING',
      moduleKKey: 'IE_LEO_PRIMING',
      portalSlug: 'ie-leo-priming-grant',
      name: 'LEO Priming Grant (<18m trading)',
      agency: 'Local Enterprise Office',
      type: 'GRANT',
      maxAmount: 40000,
      matchPct: 50,
      arrears: true,
      lagWeeks: 10,
      rule: '50% match toward new salaries & eligible CapEx (no laptops). Requires Irish LTD, export/non-displacement & 3 quotes ≥ €1,000.',
    },
    {
      id: 'IE_LEO_DIGITAL',
      moduleKKey: 'IE_LEO_GROW_DIGITAL_AI',
      portalSlug: 'ie-leo-grow-digital-voucher',
      name: 'LEO Digital for Business + Grow Digital Voucher',
      agency: 'Local Enterprise Office',
      type: 'VOUCHER',
      maxAmount: 7700,
      matchPct: 50,
      arrears: true,
      lagWeeks: 6,
      rule: '~€2.7k free digital advisory + up to €5k (50%) for new CRM, analytics, AI or e-commerce tools (requires 6m+ trading).',
    },
    {
      id: 'IE_LEO_TAME',
      moduleKKey: 'IE_LEO_FEASIBILITY',
      portalSlug: 'ie-leo-feasibility-study-grant',
      name: 'LEO TAME Export Market Grant',
      agency: 'Local Enterprise Office',
      type: 'GRANT',
      maxAmount: 2500,
      matchPct: 50,
      arrears: true,
      lagWeeks: 6,
      rule: '50% up to €2,500 for international trade fairs, overseas buyer visits & export marketing materials.',
    },
    {
      id: 'IE_MFI_LOAN',
      moduleKKey: 'IE_LEO_FEASIBILITY',
      name: 'Microfinance Ireland Startup Loan (via LEO)',
      agency: 'Microfinance Ireland',
      type: 'LOAN',
      maxAmount: 25000,
      matchPct: 0,
      arrears: false,
      lagWeeks: 4,
      aprPercent: 6.8,
      rule: 'Up to €25k–€50k upfront working capital loan (1% interest discount when referred via LEO). Can fund paid ads & bridge grant arrears.',
    },
    {
      id: 'IE_EI_PSSF',
      moduleKKey: 'IE_EI_PSSF',
      portalSlug: 'ie-enterprise-ireland-new-frontiers',
      name: 'Enterprise Ireland Pre-Seed Start Fund (PSSF)',
      agency: 'Enterprise Ireland',
      type: 'CLN',
      maxAmount: 100000,
      matchPct: 10,
      arrears: false,
      lagWeeks: 12,
      rule: '€50k or €100k convertible loan note for high-potential export startups targeting €1M+ sales & 10+ jobs in 3–4 years.',
    },
  ],
  GB: [
    {
      id: 'GB_GROWTH_HUB',
      moduleKKey: 'GB_GROWTH_HUB_MATCH',
      name: 'Regional Growth Hub / UKSPF / Devolved Match Grant',
      agency: 'Local Growth Hub / SE / DBW / Invest NI',
      type: 'GRANT',
      maxAmount: 10000,
      matchPct: 50,
      arrears: true,
      lagWeeks: 8,
      rule: '50% match grant (£2.5k–£25k) for specialist equipment, digital adoption & growth consultancy. Paid in arrears.',
    },
    {
      id: 'GB_INNOVATE_SMART',
      moduleKKey: 'GB_INNOVATE_UK_SMART',
      portalSlug: 'uk-innovate-uk-smart-grants',
      name: 'Innovate UK Smart / Sector R&D Grant',
      agency: 'Innovate UK',
      type: 'GRANT',
      maxAmount: 150000,
      matchPct: 30,
      arrears: true,
      lagWeeks: 12,
      rule: 'Covers up to 70% of eligible R&D project costs (£100k–£500k). Paid quarterly in arrears; requires novel technical risk & Work Packages.',
    },
    {
      id: 'GB_BBB_SUL',
      moduleKKey: 'GB_BBB_START_UP_LOAN',
      portalSlug: 'uk-british-business-bank-start-up-loans',
      name: 'British Business Bank Start Up Loan',
      agency: 'British Business Bank',
      type: 'LOAN',
      maxAmount: 25000,
      matchPct: 0,
      arrears: false,
      lagWeeks: 3,
      aprPercent: 6.0,
      rule: 'Up to £25,000 per founder (£100k max) at 6% fixed APR. Upfront cash — requires Personal Survival Budget (auto-checked from Team).',
    },
  ],
  ROW: [
    {
      id: 'ROW_REGIONAL_INNOVATION',
      moduleKKey: 'IE_LEO_FEASIBILITY',
      name: 'Regional Feasibility & Digital Adoption Grant',
      agency: 'Regional Economic Development Agency',
      type: 'GRANT',
      maxAmount: 15000,
      matchPct: 50,
      arrears: true,
      lagWeeks: 8,
      rule: '50% match grant for prototype testing, market validation & specialist technical consultancy. Reimbursed in arrears.',
    },
    {
      id: 'ROW_DEEP_RD_GRANT',
      moduleKKey: 'GB_INNOVATE_UK_SMART',
      name: 'National R&D Commercialisation Grant',
      agency: 'National Innovation Council',
      type: 'GRANT',
      maxAmount: 100000,
      matchPct: 30,
      arrears: true,
      lagWeeks: 12,
      rule: 'Non-dilutive R&D co-funding for novel engineering, scientific uncertainty & export-ready IP.',
    },
    {
      id: 'ROW_GOV_MICRO_LOAN',
      moduleKKey: 'GB_BBB_START_UP_LOAN',
      name: 'Government-Backed Startup Microloan',
      agency: 'Small Business Development Bank',
      type: 'LOAN',
      maxAmount: 25000,
      matchPct: 0,
      arrears: false,
      lagWeeks: 4,
      aprPercent: 6.5,
      rule: 'Upfront working capital loan repaid monthly over 36 months to fund launch inventory, marketing & grant cashflow bridges.',
    },
  ],
};

function SourcePill({
  label,
  tone = 'emerald',
}: {
  label: string;
  tone?: 'emerald' | 'slate';
}) {
  const cls =
    tone === 'slate'
      ? 'border-slate-200 bg-slate-100 text-slate-700'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${cls}`}
    >
      ↳ {label}
    </span>
  );
}

function inferDefaultEntityStage(plan: ActiveStartupPlan): EntityStageOption {
  const saved = plan.moduleKData?.step1Audit?.entityStage;
  if (saved) return saved;
  const gStep1 = plan.moduleGData?.step1;
  if (gStep1?.state === 'ALREADY_HAVE') {
    if (gStep1.legalStructure === 'SOLE_TRADER') return 'SOLE_TRADER';
    if (gStep1.legalStructure === 'LTD') return 'LTD_UNDER_6M';
  }
  const aEntity = plan.grantEligibilityCheck?.legalEntityStage;
  if (aEntity === 'LTD_UNDER_18M') return 'LTD_UNDER_6M';
  if (aEntity === 'LTD_OVER_18M') return 'LTD_6_TO_18M';
  if (aEntity === 'SOLE_TRADER') return 'SOLE_TRADER';
  const jCorp = plan.moduleJData?.step4Statements?.corporateIpReadinessStatus;
  if (jCorp === 'LTD_INCORPORATED_IP_ASSIGNED') return 'LTD_UNDER_6M';
  return 'PRE_INC';
}

function inferDefaultRdDepth(plan: ActiveStartupPlan): RdDepthOption {
  const saved = plan.moduleKData?.step1Audit?.rdDepth;
  if (saved) return saved;
  const prodTrack = plan.moduleDData?.productVehicle?.productTrack;
  if (
    prodTrack === 'SAAS_SOFTWARE_AI' ||
    prodTrack === 'HYBRID_HARDWARE_SOFTWARE'
  ) {
    return 'CUSTOM_AI_ENGINEERING';
  }
  return 'PROVEN_COMMERCIAL';
}

export function FocusModuleKView({
  plan,
  stepIndex,
  onStepChange,
  onSaveStep1Audit,
  onSaveStep2CapitalStack,
  onSaveStep3Bridge,
  onSaveStep4TaxRelief,
  onSaveStep5Brief,
  onSyncGrantsToFinanceStack,
  onOpenGrantCenter,
  onContinueToSetUp,
  onParkOpenQuestion,
  isVaultReadonly = false,
}: FocusModuleKViewProps) {
  const countryCode: SupportedCountryCode = plan.hqCountryCode || 'IE';
  const regionBucket: 'IE' | 'GB' | 'ROW' =
    countryCode === 'IE' ? 'IE' : countryCode === 'GB' ? 'GB' : 'ROW';
  const currency = plan.baseCurrency || (countryCode === 'GB' ? 'GBP' : 'EUR');
  const money = (amount: number) =>
    formatPlanCurrency(Math.round(Number(amount) || 0), currency);

  const savedK = plan.moduleKData;

  /* =========================================================
     UPSTREAM CROSS-MODULE AUTO-EXTRACTION (Zero Re-Asking!)
     ========================================================= */
  const upstream = useMemo(() => {
    const exportShareFromI =
      plan.moduleIData?.step2FourPs?.promotionP4?.exportShareY3Percent;
    const exportShareFromJ =
      plan.moduleJData?.step1OverheadsTax?.exportRevenueSharePercent;
    const exportShareY3 =
      typeof exportShareFromI === 'number'
        ? exportShareFromI
        : typeof exportShareFromJ === 'number'
          ? exportShareFromJ
          : plan.exportPotential === 'EXPORTING_INTERNATIONALLY'
            ? 60
            : 15;

    const totalSurveyResponses = (plan.moduleCData?.surveys || []).reduce(
      (sum, s) => sum + (s.responses?.length || 0),
      0
    );
    const totalInterviews = (plan.moduleCData?.interviewLogs || []).length;
    const hasSurveyProof = totalSurveyResponses >= 5 || totalInterviews >= 2;

    const workPackageCount = (
      plan.moduleDData?.workPackagesAndFlow?.workPackages || []
    ).length;
    const hasWorkPackages = workPackageCount >= 2;

    const equipmentItems =
      plan.moduleEData?.premisesAndEquipment?.equipmentItems || [];
    const equipmentNeeds3Quotes = equipmentItems.some(
      (item) =>
        item.totalCostExVat >= 1000 &&
        (item.quoteComplianceStatus === 'NEEDS_3_QUOTES' ||
          item.quoteComplianceStatus === 'NEEDS_3_QUOTES_CONCIERGE')
    );
    const hasLaptopBanIssue = equipmentItems.some(
      (item) =>
        item.assetCategory === 'IT_LAPTOP_MOBILE_DEVICE' &&
        (item.fundingSource === 'GRANT_CO_FUNDED' ||
          item.fundingSource === 'GRANT_50_MATCH')
    );

    const plannedJobs3Yr = (plan.moduleFData?.step5HiringPlanData?.roles || [])
      .length;
    const survivalBudgets =
      plan.moduleFData?.step3SurvivalBudgetData?.founderBudgets || [];
    const hasSurvivalBudget = survivalBudgets.length > 0;
    const teamMembers = plan.moduleFData?.promoterProfiles?.teamMembers || [];
    const founderFullTime =
      teamMembers.length === 0 ||
      teamMembers.some((m) => m.weeklyCommitment === 'FULL_TIME_40H_PLUS');

    const jGap = plan.moduleJData?.step3CashflowGap;
    const modFFounderSavings = (
      plan.moduleFData?.step3SurvivalBudgetData?.founderBudgets || []
    ).reduce(
      (sum, b) => sum + (Number(b.personalSavingsBuffer) || 0),
      0
    );
    const founderCashInjected = (jGap?.fundingSources || [])
      .filter(
        (f) =>
          f.sourceType === 'FOUNDER_SAVINGS_EQUITY' &&
          f.founderInstrument !== 'DIRECTOR_LOAN'
      )
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
    const day1UpfrontFunding = (jGap?.fundingSources || [])
      .filter((f) => !f.isReimbursementArrears)
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
    const day1BankCash =
      (Number(jGap?.startingCashBalanceDay1) || 0) + day1UpfrontFunding;
    const resolvedDay1Cash =
      day1BankCash > 0
        ? day1BankCash
        : modFFounderSavings > 0
          ? modFFounderSavings
          : 10000;
    const resolvedFounderEquity =
      founderCashInjected > 0
        ? founderCashInjected
        : modFFounderSavings > 0
          ? modFFounderSavings
          : 10000;
    const lowestCashBalance =
      typeof jGap?.lowestFundedBankBalance === 'number'
        ? jGap.lowestFundedBankBalance
        : resolvedDay1Cash;

    const compSchedule = computeModuleFCompensationSchedule(plan.moduleFData);
    const annualGrossPayrollY1 =
      (compSchedule.years[1]?.annualFounderDrawings || 0) +
      (compSchedule.years[1]?.annualTaxablePayeGross || 0);
    const rdEligibleSalariesY1 = Math.max(20000, annualGrossPayrollY1);

    return {
      exportShareY3,
      totalSurveyResponses,
      totalInterviews,
      hasSurveyProof,
      workPackageCount,
      hasWorkPackages,
      equipmentNeeds3Quotes,
      hasLaptopBanIssue,
      plannedJobs3Yr,
      hasSurvivalBudget,
      founderFullTime,
      day1BankCash: resolvedDay1Cash,
      lowestCashBalance,
      founderCashInjected: resolvedFounderEquity,
      rdEligibleSalariesY1,
    };
  }, [plan]);

  /* =========================================================
     LOCAL STATE FOR STEPS 0–5
     ========================================================= */
  const [step0Q, setStep0Q] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);

  // Step 0: Eligibility (3 Net-New Questions)
  const [entityStage, setEntityStage] = useState<EntityStageOption>(() =>
    inferDefaultEntityStage(plan)
  );
  const [otherEntityStageText, setOtherEntityStageText] = useState<string>(
    savedK?.step1Audit?.otherEntityStageText || ''
  );
  const [rdDepth, setRdDepth] = useState<RdDepthOption>(() =>
    inferDefaultRdDepth(plan)
  );
  const [otherRdDepthText, setOtherRdDepthText] = useState<string>(
    savedK?.step1Audit?.otherRdDepthText || ''
  );
  const [priorAidStatus, setPriorAidStatus] = useState<PriorAidOption>(
    savedK?.step1Audit?.priorAidStatus || 'CLEAN_SLATE'
  );
  const [priorAidAmount, setPriorAidAmount] = useState<number>(
    savedK?.step1Audit?.priorAidAmount || 0
  );
  const [otherPriorAidText, setOtherPriorAidText] = useState<string>(
    savedK?.step1Audit?.otherPriorAidText || ''
  );

  // Step 1: Guided 3-Stage Roadmap + Strict 2-Tab Split (Free Grants vs Repayable Loans)
  const [roadmapTab, setRoadmapTab] = useState<'GRANTS' | 'LOANS'>('GRANTS');
  const [roadmapPicks, setRoadmapPicks] = useState<
    Record<string, RoadmapPickState>
  >(() => savedK?.step1Audit?.roadmapPicks || {});
  const [loanAmounts, setLoanAmounts] = useState<Record<string, number>>(
    () =>
      savedK?.step1Audit?.loanAmounts || {
        IE_MFI_LOAN: 15000,
        IE_EI_PSSF: 50000,
        GB_BBB_SUL: 15000,
        ROW_GOV_MICRO_LOAN: 15000,
      }
  );
  const [customGrantName, setCustomGrantName] = useState<string>(
    savedK?.step1Audit?.customGrantName || ''
  );

  // Step 2: Arrears Cash Bridge + Sync to Finance
  const [bridgeStrategy, setBridgeStrategy] =
    useState<ReimbursementBridgeStrategyType>(
      savedK?.step3ReimbursementBridge?.bridgeStrategy ||
        'FOUNDER_DIRECTOR_LOAN_BUFFER'
    );
  const [otherBridgeStrategyText, setOtherBridgeStrategyText] =
    useState<string>(
      savedK?.step3ReimbursementBridge?.otherBridgeStrategyText || ''
    );
  const [syncedToFinanceToast, setSyncedToFinanceToast] = useState(false);

  // Step 3: Tax Relief (Revenue SURE, R&D Tax Credit, SEIS/EIS/EII)
  const [enableSureIE, setEnableSureIE] = useState<boolean>(
    savedK?.step4TaxRelief?.enableSureIE ?? regionBucket === 'IE'
  );
  const [founderCashInvestedSure, setFounderCashInvestedSure] =
    useState<number>(
      savedK?.step4TaxRelief?.founderCashInvestedSure ??
        upstream.founderCashInjected
    );
  const [totalPayePaid6Yrs, setTotalPayePaid6Yrs] = useState<number>(
    savedK?.step4TaxRelief?.totalPayePaid6Yrs ?? 25000
  );
  const [claimRdTaxCredit, setClaimRdTaxCredit] = useState<boolean>(
    savedK?.step4TaxRelief?.claimRdTaxCredit ?? true
  );
  const [primaryTaxScheme, setPrimaryTaxScheme] =
    useState<InvestorTaxReliefSchemeType>(
      savedK?.step4TaxRelief?.primaryTaxScheme || 'NONE_BOOTSTRAPPED'
    );
  const [targetReliefRaiseAmount, setTargetReliefRaiseAmount] =
    useState<number>(savedK?.step4TaxRelief?.targetReliefRaiseAmount || 50000);
  const [otherTaxSchemeText, setOtherTaxSchemeText] = useState<string>(
    savedK?.step4TaxRelief?.otherTaxSchemeText || ''
  );

  // Step 4 & 5: Blind Spots & Executive Brief (hydrated from persisted step5FundingBrief)
  const [blindSpotDecisions, setBlindSpotDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => savedK?.step5FundingBrief?.blindSpotDecisions || {});
  const [executiveSummaryText, setExecutiveSummaryText] = useState<string>(
    savedK?.step5FundingBrief?.executiveSummary || ''
  );
  const [isGeneratingAiBrief, setIsGeneratingAiBrief] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  /* =========================================================
     LIVE GRANT EVALUATION & SEPARATED GRANTS VS LOANS ENGINE
     ========================================================= */
  const evaluation = useMemo(() => {
    const catalogue = GRANT_CATALOGUE[regionBucket];

    const scored: ScoredCatalogueItem[] = catalogue.map((g) => {
      let stage: 'NOW' | 'NEXT' | 'NOT_FIT' = 'NOW';
      const unlockSteps: string[] = [];
      const readyFixes: string[] = [];

      if (priorAidStatus === 'ALREADY_PAID_SUPPLIERS' && g.arrears) {
        stage = 'NOT_FIT';
        unlockSteps.push(
          'Invoices paid before a formal Letter of Offer cannot be refunded — apply for future unpaid milestones only.'
        );
      } else if (g.id === 'IE_NEW_FRONTIERS') {
        if (entityStage === 'LTD_18_TO_36M') {
          stage = 'NOT_FIT';
          unlockSteps.push(
            'Designed for early pre-seed founders (<18 months trading).'
          );
        } else if (!upstream.founderFullTime || upstream.exportShareY3 < 30) {
          stage = 'NEXT';
          unlockSteps.push(
            'Phase 2 (€15k stipend) requires full-time 6-month participation and scalable export potential — start with part-time Phase 1 evening workshops while keeping your day job.'
          );
        } else {
          stage = 'NOW';
        }
      } else if (g.id === 'IE_LEO_FEASIBILITY') {
        if (entityStage === 'LTD_18_TO_36M') {
          stage = 'NEXT';
          unlockSteps.push(
            'Past early feasibility stage — apply for LEO Business Expansion Grant instead.'
          );
        } else {
          stage = 'NOW';
          if (upstream.exportShareY3 < 25) {
            readyFixes.push(
              'Highlight export or local import-substitution angle in Marketing'
            );
          }
        }
      } else if (g.id === 'IE_MFI_LOAN') {
        stage = 'NOW';
        readyFixes.push(
          'Apply via your Local Enterprise Office to unlock the 1% APR interest discount'
        );
      } else if (g.id === 'IE_LEO_PRIMING') {
        if (entityStage === 'PRE_INC' || entityStage === 'SOLE_TRADER') {
          stage = 'NEXT';
          unlockSteps.push(
            'Register an Irish LTD company & dedicated business bank account (Set Up)'
          );
          unlockSteps.push('Confirm 50% match funding in Finance');
          if (upstream.equipmentNeeds3Quotes) {
            unlockSteps.push(
              'Attach 3 written supplier quotes for items ≥ €1,000 (Operations)'
            );
          }
        } else {
          stage = 'NOW';
          if (upstream.equipmentNeeds3Quotes) {
            readyFixes.push(
              'Attach 3 written supplier quotes for items ≥ €1,000 in Operations'
            );
          }
        }
      } else if (g.id === 'IE_LEO_DIGITAL') {
        if (
          entityStage === 'PRE_INC' ||
          entityStage === 'LTD_UNDER_6M'
        ) {
          stage = 'NEXT';
          unlockSteps.push('Reach 6 months of active trading');
          unlockSteps.push(
            'Complete the free LEO Digital for Business advisory review first (unlocks the 50% €5k voucher)'
          );
        } else {
          stage = 'NOW';
        }
      } else if (g.id === 'IE_LEO_TAME') {
        if (
          entityStage === 'PRE_INC' ||
          entityStage === 'LTD_UNDER_6M'
        ) {
          stage = 'NEXT';
          unlockSteps.push('Establish initial trading proof locally');
          unlockSteps.push(
            'Select a qualifying international trade fair or overseas buyer visit (50% refunded up to €2,500)'
          );
        } else {
          stage = 'NOW';
        }
      } else if (g.id === 'IE_EI_PSSF') {
        stage = 'NEXT';
        if (!entityStage.startsWith('LTD_')) {
          unlockSteps.push('Incorporate an Irish LTD company (< 3 years old)');
        }
        unlockSteps.push(
          'Complete LEO Feasibility / New Frontiers milestones & warm intro to an EI Development Advisor'
        );
        unlockSteps.push(
          'Demonstrate HPSU trajectory (€1M+ export sales & 10+ jobs in 3–4 years) + 10% private match cash'
        );
      } else if (g.id === 'GB_BBB_SUL') {
        stage = 'NOW';
        if (!upstream.hasSurvivalBudget) {
          readyFixes.push('Complete Personal Survival Budget in Team');
        }
      } else if (g.id === 'GB_GROWTH_HUB') {
        if (entityStage === 'PRE_INC') {
          stage = 'NEXT';
          unlockSteps.push(
            'Register your UK Limited company at Companies House (Set Up)'
          );
          unlockSteps.push('Confirm 50% match cash & 3 supplier quotes');
        } else {
          stage = 'NOW';
          if (upstream.equipmentNeeds3Quotes) {
            readyFixes.push(
              'Attach 3 written quotes for capital items in Operations'
            );
          }
        }
      } else if (g.id === 'GB_INNOVATE_SMART') {
        if (rdDepth === 'PROVEN_COMMERCIAL') {
          stage = 'NOT_FIT';
          unlockSteps.push(
            'Innovate UK Smart requires high-risk scientific or technical R&D — focus on Growth Hub grants & Start Up Loans instead.'
          );
        } else if (entityStage === 'PRE_INC' || entityStage === 'SOLE_TRADER') {
          stage = 'NEXT';
          unlockSteps.push(
            'Register a UK Limited company & UK business bank account (Set Up)'
          );
          unlockSteps.push(
            'Confirm 30% match funding & quarterly Independent Accountant Report (IAR) budget'
          );
        } else {
          stage = rdDepth === 'HIGH_RD_30_PLUS' ? 'NOW' : 'NEXT';
          if (stage === 'NEXT') {
            unlockSteps.push(
              'Document clear technical/scientific uncertainty & Work Packages WP1–WP4 (Product)'
            );
            unlockSteps.push(
              'Confirm 30% match cash to cover quarterly arrears claims'
            );
          }
        }
      } else if (g.id === 'ROW_DEEP_RD_GRANT') {
        if (rdDepth === 'PROVEN_COMMERCIAL') {
          stage = 'NOT_FIT';
          unlockSteps.push(
            'National R&D grants require novel technical risk — focus on Regional Adoption Grants instead.'
          );
        } else if (entityStage === 'PRE_INC') {
          stage = 'NEXT';
          unlockSteps.push('Register your legal company entity first (Set Up)');
        } else {
          stage = 'NOW';
        }
      } else if (g.id === 'ROW_REGIONAL_INNOVATION') {
        stage = entityStage === 'PRE_INC' ? 'NEXT' : 'NOW';
        if (stage === 'NEXT') {
          unlockSteps.push('Register your company & business bank account');
        }
      }

      // Free grants default ON by stage; repayable loans strictly default OFF ('NONE')!
      const isLoan = g.type === 'LOAN' || g.type === 'CLN';
      const savedPick = roadmapPicks[g.id];
      const effectivePick: RoadmapPickState =
        savedPick !== undefined
          ? savedPick
          : isLoan
            ? 'NONE'
            : stage === 'NOW'
              ? 'NOW'
              : stage === 'NEXT'
                ? 'NEXT'
                : 'NONE';

      const chosenAmount = isLoan
        ? loanAmounts[g.id] ?? Math.min(15000, g.maxAmount)
        : g.maxAmount;
      const apr = g.aprPercent ?? 0;
      const mRate = apr / 100 / 12;
      const monthlyRepayment =
        isLoan && g.type === 'LOAN' && chosenAmount > 0 && mRate > 0
          ? Math.round(
              (chosenAmount * mRate) / (1 - Math.pow(1 + mRate, -36))
            )
          : 0;
      const totalInterest =
        monthlyRepayment > 0 ? monthlyRepayment * 36 - chosenAmount : 0;

      return {
        ...g,
        isLoan,
        apr,
        chosenAmount,
        monthlyRepayment,
        totalInterest,
        stage,
        unlockSteps,
        readyFixes,
        pick: effectivePick,
      };
    });

    const freeGrantsOnly = scored.filter((x) => !x.isLoan);
    const govLoansOnly = scored.filter((x) => x.isLoan);

    const qualifyNowList = freeGrantsOnly.filter((x) => x.stage === 'NOW');
    const unlockNextList = freeGrantsOnly.filter((x) => x.stage === 'NEXT');
    const notFitList = freeGrantsOnly.filter((x) => x.stage === 'NOT_FIT');

    const nowItems = freeGrantsOnly.filter((x) => x.pick === 'NOW');
    const nextItems = freeGrantsOnly.filter((x) => x.pick === 'NEXT');
    const totalGrantAskNow = nowItems.reduce((s, x) => s + x.maxAmount, 0);
    const totalNextPool = nextItems.reduce((s, x) => s + x.maxAmount, 0);

    const selectedLoans = govLoansOnly.filter((x) => x.pick === 'LOAN_ON');
    const totalLoansSelected = selectedLoans.reduce(
      (s, x) => s + x.chosenAmount,
      0
    );
    const totalMonthlyLoanRepayment = selectedLoans.reduce(
      (s, x) => s + x.monthlyRepayment,
      0
    );

    const arrearsGrantsNow = nowItems.filter((x) => x.arrears);
    const upfrontSupplierOutlayForArrears = arrearsGrantsNow.reduce((s, x) => {
      const matchMult = x.matchPct > 0 ? 100 / (100 - x.matchPct) : 1;
      return s + Math.round(x.maxAmount * matchMult);
    }, 0);
    const bridgeLiquidityAvailable =
      upstream.day1BankCash +
      (bridgeStrategy === 'MICROFINANCE_OR_STARTUP_LOAN_BRIDGE'
        ? Math.max(totalLoansSelected, 15000)
        : 0);
    const requiredImmediateOutlay =
      bridgeStrategy === 'SUPPLIER_60_DAY_STAGGERED_TERMS'
        ? Math.round(upfrontSupplierOutlayForArrears * 0.4)
        : Math.min(upfrontSupplierOutlayForArrears, 20000);
    const bridgeSurplus = bridgeLiquidityAvailable - requiredImmediateOutlay;

    const sureRefund =
      regionBucket === 'IE' && enableSureIE
        ? Math.min(
            totalPayePaid6Yrs,
            Math.round(founderCashInvestedSure * 0.41)
          )
        : 0;
    const rdRate =
      regionBucket === 'IE'
        ? 0.3
        : rdDepth === 'HIGH_RD_30_PLUS'
          ? 0.27
          : 0.2;
    const rdCredit =
      claimRdTaxCredit && rdDepth !== 'PROVEN_COMMERCIAL'
        ? Math.round(upstream.rdEligibleSalariesY1 * 0.5 * rdRate)
        : 0;
    const angelInvestorTaxSaved =
      primaryTaxScheme === 'GB_SEIS_SEED_ENTERPRISE' ||
      primaryTaxScheme === 'IE_EII_EMPLOYMENT_INVESTMENT_INCENTIVE'
        ? Math.round(targetReliefRaiseAmount * 0.5)
        : primaryTaxScheme === 'GB_EIS_ENTERPRISE_INVESTMENT'
          ? Math.round(targetReliefRaiseAmount * 0.3)
          : 0;

    const checks = [
      {
        label: `Export & non-displacement proof (${upstream.exportShareY3}% Y3 export)`,
        ok: upstream.exportShareY3 >= 25,
        src: 'Marketing',
      },
      {
        label: `Customer validation proof (${upstream.totalSurveyResponses} surveys, ${upstream.totalInterviews} interviews)`,
        ok: upstream.hasSurveyProof,
        src: 'Surveys',
      },
      {
        label:
          getBusinessModelProfile(
            plan.industryCategory,
            plan.moduleDData?.productVehicle?.formFactor
          ).isSaaS ||
          getBusinessModelProfile(
            plan.industryCategory,
            plan.moduleDData?.productVehicle?.formFactor
          ).isDeepTech
            ? `Technical work packages defined (${upstream.workPackageCount} WPs)`
            : `Launch milestones defined (${upstream.workPackageCount} stages)`,
        ok: upstream.hasWorkPackages,
        src: 'Product',
      },
      {
        label: `3-Year job creation plan (${upstream.plannedJobs3Yr} PAYE hires)`,
        ok: upstream.plannedJobs3Yr > 0,
        src: 'Team',
      },
      {
        label: 'Personal survival budget & founder commitment',
        ok: upstream.hasSurvivalBudget && upstream.founderFullTime,
        src: 'Team',
      },
      {
        label:
          regionBucket === 'GB'
            ? '3 written supplier quotes for capital items'
            : '3 written supplier quotes for items ≥ €1,000',
        ok: !upstream.equipmentNeeds3Quotes && !upstream.hasLaptopBanIssue,
        src: 'Operations',
      },
      {
        label: 'Registered Limited (LTD) company structure',
        ok: entityStage.startsWith('LTD_'),
        src: 'Set Up',
      },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    const readinessPct = Math.round((passedCount / checks.length) * 100);

    const topGrantItem =
      nowItems[0] || selectedLoans[0] || qualifyNowList[0] || scored[0];
    const topPortalSlug = topGrantItem?.portalSlug;

    return {
      scored,
      freeGrantsOnly,
      govLoansOnly,
      qualifyNowList,
      unlockNextList,
      notFitList,
      nowItems,
      nextItems,
      totalGrantAskNow,
      totalNextPool,
      selectedLoans,
      totalLoansSelected,
      totalMonthlyLoanRepayment,
      arrearsGrantsNow,
      upfrontSupplierOutlayForArrears,
      bridgeLiquidityAvailable,
      requiredImmediateOutlay,
      bridgeSurplus,
      sureRefund,
      rdCredit,
      angelInvestorTaxSaved,
      checks,
      passedCount,
      readinessPct,
      topGrantItem,
      topPortalSlug,
    };
  }, [
    regionBucket,
    priorAidStatus,
    entityStage,
    rdDepth,
    roadmapPicks,
    loanAmounts,
    bridgeStrategy,
    enableSureIE,
    totalPayePaid6Yrs,
    founderCashInvestedSure,
    claimRdTaxCredit,
    primaryTaxScheme,
    targetReliefRaiseAmount,
    upstream,
  ]);

  /* =========================================================
     BLIND SPOT CARDS (STEP 4)
     ========================================================= */
  const blindSpotCards = useMemo<FocusBlindSpotCard[]>(() => {
    const cards: FocusBlindSpotCard[] = [];

    if (priorAidStatus === 'ALREADY_PAID_SUPPLIERS') {
      cards.push({
        id: 'bs-retrospective-spend',
        tag: 'Grants & compliance',
        severity: 'CRITICAL',
        title: 'Never claim invoices paid before your Letter of Offer',
        description:
          'LEO, Enterprise Ireland, and Innovate UK strictly reject any supplier deposit or invoice dated before your formal Letter of Offer is signed.',
        suggestedAction:
          'Only submit future unpaid milestones for grant claims, and use upfront cash or loans for already-committed bills.',
        fixLabel: 'Review Roadmap',
        onFixNow: () => onStepChange(1),
      });
    } else {
      cards.push({
        id: 'bs-letter-of-offer-rule',
        tag: 'Grants & compliance',
        severity: 'INFO',
        title: 'Hold off signing supplier contracts until Letter of Offer arrives',
        description:
          'Collect your 3 written supplier quotes now, but do not pay deposits or sign binding POs on grant-funded items until your grant approval letter is issued.',
        suggestedAction:
          'Keep grant-funded work packages scheduled post-approval.',
      });
    }

    if (upstream.equipmentNeeds3Quotes || upstream.hasLaptopBanIssue) {
      cards.push({
        id: 'bs-ops-procurement',
        tag: 'Operations',
        severity: 'WARNING',
        title: upstream.hasLaptopBanIssue
          ? 'Standard laptops are excluded from LEO capital grants'
          : 'Equipment items ≥ €1,000 still need 3 written supplier quotes',
        description: upstream.hasLaptopBanIssue
          ? 'Standard MacBooks/laptops marked as grant-funded CapEx will be stripped by assessors — fund laptops from founder cash instead.'
          : 'Grant claims require 3 independent written quotes on supplier letterhead before drawdown.',
        suggestedAction:
          'Upload 3 comparable supplier quotes in Operations before submitting your application.',
      });
    }

    if (regionBucket === 'IE' && enableSureIE && evaluation.sureRefund > 0) {
      cards.push({
        id: 'bs-sure-ordinary-shares',
        tag: 'Legal & compliance',
        severity: 'WARNING',
        title: 'SURE requires new Ordinary Shares — never a Director’s Loan',
        description: `To claim your estimated ${money(evaluation.sureRefund)} Revenue SURE PAYE refund, your cash injection must subscribe for newly issued Ordinary Shares in a qualifying trading LTD.`,
        suggestedAction:
          'Instruct your accountant or company secretary to issue Ordinary Shares rather than logging a Director’s Loan.',
        fixLabel: 'Check Tax Relief',
        onFixNow: () => onStepChange(3),
      });
    } else if (
      regionBucket === 'GB' &&
      primaryTaxScheme === 'GB_SEIS_SEED_ENTERPRISE'
    ) {
      cards.push({
        id: 'bs-seis-compliance',
        tag: 'Legal & compliance',
        severity: 'WARNING',
        title: 'Issue SEIS shares strictly as full-risk Ordinary Shares',
        description:
          'HMRC disqualifies SEIS relief if shares carry liquidation preferences, guaranteed returns, or were wired as convertible loans before share subscription.',
        suggestedAction:
          'File HMRC SEIS Advance Assurance with clean non-preferential Ordinary Shares.',
      });
    }

    if (evaluation.bridgeSurplus < 0 && evaluation.arrearsGrantsNow.length > 0) {
      cards.push({
        id: 'bs-arrears-bridge-gap',
        tag: 'Cashflow',
        severity: 'WARNING',
        title: 'Upfront supplier bills exceed Day-1 cash during the arrears wait',
        description: `Your selected grants pay in arrears (6–12 weeks after you pay suppliers), leaving a temporary ${money(Math.abs(evaluation.bridgeSurplus))} timing gap.`,
        suggestedAction:
          'Negotiate staged 60-day supplier milestones or enable a startup bridge loan on your Roadmap.',
        fixLabel: 'Adjust Cash Bridge',
        onFixNow: () => onStepChange(2),
      });
    }

    return cards;
  }, [
    priorAidStatus,
    upstream.equipmentNeeds3Quotes,
    upstream.hasLaptopBanIssue,
    regionBucket,
    enableSureIE,
    evaluation.sureRefund,
    evaluation.bridgeSurplus,
    evaluation.arrearsGrantsNow.length,
    primaryTaxScheme,
    onStepChange,
    money,
  ]);

  /* =========================================================
     BUILDERS & PERSISTENCE HANDLERS
     ========================================================= */
  const buildStep1Payload = (): ModuleKStep1AuditSavedData => {
    const cleanPicks: Record<string, RoadmapPickState> = {};
    for (const item of evaluation.scored) {
      cleanPicks[item.id] = item.pick;
    }
    return {
      selectedGrantKey:
        evaluation.topGrantItem?.moduleKKey ||
        (regionBucket === 'GB' ? 'GB_GROWTH_HUB_MATCH' : 'IE_LEO_FEASIBILITY'),
      targetCountry: regionBucket === 'GB' ? 'GB' : 'IE',
      overallAssessorReadinessScore: evaluation.readinessPct,
      stackedFundingRoadmapSelected:
        evaluation.nowItems.length + evaluation.nextItems.length > 1,
      activeFilterTab: 'ALL',
      founderNotes: customGrantName.trim(),
      entityStage,
      otherEntityStageText: otherEntityStageText.trim(),
      rdDepth,
      otherRdDepthText: otherRdDepthText.trim(),
      priorAidStatus,
      priorAidAmount,
      otherPriorAidText: otherPriorAidText.trim(),
      roadmapPicks: cleanPicks,
      loanAmounts,
      customGrantName: customGrantName.trim(),
    };
  };

  const buildStep2Payload = (): ModuleKStep2CapitalStackSavedData => {
    const totalTarget = Math.max(
      10000,
      upstream.day1BankCash +
        evaluation.totalGrantAskNow +
        evaluation.totalLoansSelected
    );
    const sources: CapitalAllocationTierItem[] = [
      {
        id: 'tier-founder-cash',
        sourceKey: 'FOUNDER_SAVINGS_EQUITY',
        label: 'Founder Cash / Match Equity',
        amount: upstream.day1BankCash,
        percentageOfGap: Math.round((upstream.day1BankCash / totalTarget) * 100),
        isDilutive: false,
        description: 'Pulled from Finance Day-1 bank balance & founder cash',
      },
      ...evaluation.nowItems.map((g, idx) => ({
        id: `tier-grant-${g.id}`,
        sourceKey: (idx === 0
          ? 'PRIMARY_GRANT'
          : 'SECONDARY_GRANT') as CapitalAllocationTierItem['sourceKey'],
        label: g.name,
        amount: g.maxAmount,
        percentageOfGap: Math.round((g.maxAmount / totalTarget) * 100),
        isDilutive: false,
        matchComplianceRatio: g.matchPct,
        description: `${g.agency} — never repaid (0% equity)`,
      })),
      ...evaluation.selectedLoans.map((l) => ({
        id: `tier-loan-${l.id}`,
        sourceKey: 'GOV_BACKED_LOAN' as const,
        label: `${l.name} (Repayable)`,
        amount: l.chosenAmount,
        percentageOfGap: Math.round((l.chosenAmount / totalTarget) * 100),
        isDilutive: l.type === 'CLN',
        description:
          l.monthlyRepayment > 0
            ? `Repayable at ~${money(l.monthlyRepayment)}/mo over 36m`
            : 'Convertible loan note',
      })),
    ];

    return {
      presetUsed:
        evaluation.totalLoansSelected > 0
          ? 'MAX_GOV_DEBT_BRIDGE'
          : 'BALANCED_GRANT_PLUS_FOUNDER_SAVINGS',
      totalTargetFundingGap: totalTarget,
      fundingSources: sources,
      skinInTheGameCash: upstream.day1BankCash,
      totalGrantsAllocated: evaluation.totalGrantAskNow,
      totalLoansAllocated: evaluation.totalLoansSelected,
      totalAngelAllocated:
        primaryTaxScheme !== 'NONE_BOOTSTRAPPED' ? targetReliefRaiseAmount : 0,
      skinInTheGamePercent: Math.round(
        (upstream.day1BankCash / totalTarget) * 100
      ),
      projectedEquityDilutionPercent: 0,
      assessorSoundnessScore: evaluation.readinessPct,
      fundingStrategyNarrative: `Free grants ready now: ${money(evaluation.totalGrantAskNow)}; follow-on grants unlocking next: ${money(evaluation.totalNextPool)}; opt-in repayable loans: ${money(evaluation.totalLoansSelected)}.`,
    };
  };

  const buildStep3Payload = (): ModuleKStep3ReimbursementBridgeSavedData => ({
    grantEligibleVouchedBudget: evaluation.upfrontSupplierOutlayForArrears,
    expectedGrantDrawdownAmount: evaluation.totalGrantAskNow,
    estimatedClaimTurnaroundWeeks:
      evaluation.arrearsGrantsNow[0]?.lagWeeks || 8,
    bridgeStrategy,
    otherBridgeStrategyText: otherBridgeStrategyText.trim(),
    minimumLiquidityBufferRequired: evaluation.requiredImmediateOutlay,
    actualConfirmedBridgeLiquidity: evaluation.bridgeLiquidityAvailable,
    liquiditySafetySurplusOrDeficit: evaluation.bridgeSurplus,
    isAssessorLiquidityCompliant: evaluation.bridgeSurplus >= 0,
    vendorPaymentTermsDays:
      bridgeStrategy === 'SUPPLIER_60_DAY_STAGGERED_TERMS' ? 60 : 30,
    bridgeRiskMitigationNarrative:
      evaluation.bridgeSurplus >= 0
        ? `Day-1 bank cash (${money(upstream.day1BankCash)}) covers upfront supplier milestones during the grant arrears turnaround window.`
        : `Temporary arrears gap of ${money(Math.abs(evaluation.bridgeSurplus))} flagged — pair with staged 60-day supplier milestones or an upfront bridge loan.`,
  });

  const buildStep4Payload = (): ModuleKStep4TaxReliefSavedData => ({
    primaryTaxScheme,
    otherTaxSchemeText: otherTaxSchemeText.trim(),
    targetReliefRaiseAmount:
      primaryTaxScheme === 'NONE_BOOTSTRAPPED' ? 0 : targetReliefRaiseAmount,
    investorReliefPercentage:
      primaryTaxScheme === 'GB_SEIS_SEED_ENTERPRISE' ||
      primaryTaxScheme === 'IE_EII_EMPLOYMENT_INVESTMENT_INCENTIVE'
        ? 50
        : primaryTaxScheme === 'GB_EIS_ENTERPRISE_INVESTMENT'
          ? 30
          : 0,
    estimatedInvestorTaxSavings: evaluation.angelInvestorTaxSaved,
    founderPriorEmploymentYearsForSure: 4,
    founderEstimatedPayeRefundForSure: evaluation.sureRefund,
    enableSureIE,
    totalPayePaid6Yrs,
    founderCashInvestedSure,
    claimRdTaxCredit,
    estimatedAnnualRdCredit: evaluation.rdCredit,
    advanceAssuranceStatus: 'PREPARING_PACK',
    grossAssetsWithinThreshold: true,
    lessThan250Employees: true,
    qualifyingTradeStatus: 'QUALIFYING',
    taxCatalystPitchNarrative: [
      regionBucket === 'IE' && evaluation.sureRefund > 0
        ? `Revenue SURE founder refund est. ${money(evaluation.sureRefund)} via Ordinary Shares.`
        : '',
      evaluation.rdCredit > 0
        ? `Annual R&D tax credit est. ${money(evaluation.rdCredit)}/yr.`
        : '',
      evaluation.angelInvestorTaxSaved > 0
        ? `Angel investor tax relief est. ${money(evaluation.angelInvestorTaxSaved)}.`
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  });

  const defaultBriefSummary = useMemo(() => {
    const stage1Names =
      evaluation.nowItems.map((i) => i.name).join(', ') ||
      'initial validation milestones';
    const stage2Names = evaluation.nextItems.map((i) => i.name).join(', ');
    const loanNote =
      evaluation.selectedLoans.length > 0
        ? ` Separately, ${money(evaluation.totalLoansSelected)} in opt-in government loans (${money(evaluation.totalMonthlyLoanRepayment)}/mo over 36 months) is budgeted to fund upfront working capital.`
        : ' Repayable debt is kept off (0 monthly loan repayments) to keep early cash burn lean.';
    return `${plan.title} qualifies immediately for up to ${money(evaluation.totalGrantAskNow)} in non-repayable free grants & stipends (${stage1Names})${stage2Names ? `, followed by up to ${money(evaluation.totalNextPool)} in Stage 2 follow-on grants (${stage2Names}) once milestone prerequisites are met` : ''}.${loanNote} Upfront supplier invoices are bridged by ${money(upstream.day1BankCash)} in Day-1 bank liquidity${evaluation.sureRefund + evaluation.rdCredit > 0 ? `, reinforced by an estimated ${money(evaluation.sureRefund + evaluation.rdCredit)} in non-dilutive tax refunds and R&D credits` : ''}.`;
  }, [plan.title, evaluation, upstream.day1BankCash, money]);

  const buildStep5Payload = (
    overrideSummary?: string,
    overrideDecisions?: Record<string, BlindSpotTriageDecision>
  ): ModuleKStep5FundingBriefSavedData => {
    const roadmapPhases: GrantRoadmapPhaseItem[] = [
      ...evaluation.nowItems.map((g, idx) => ({
        phaseNumber: idx + 1,
        grantOrFundingName: g.name,
        agency: g.agency,
        amountFormatted: `Up to ${money(g.maxAmount)} (Free Grant)`,
        timingTrigger: 'Stage 1 — Qualify Right Now',
        prerequisites:
          g.readyFixes.join(' · ') || 'Ready to draft portal application',
        unlocksNext: 'De-risks Stage 2 scale & follow-on funding',
      })),
      ...evaluation.nextItems.map((g, idx) => ({
        phaseNumber: evaluation.nowItems.length + idx + 1,
        grantOrFundingName: g.name,
        agency: g.agency,
        amountFormatted: `Up to ${money(g.maxAmount)} (Unlocks Next)`,
        timingTrigger: 'Stage 2 — Unlocks Next',
        prerequisites: g.unlockSteps.join(' · '),
        unlocksNext: 'Supports commercial expansion & hiring',
      })),
      ...evaluation.selectedLoans.map((l, idx) => ({
        phaseNumber:
          evaluation.nowItems.length + evaluation.nextItems.length + idx + 1,
        grantOrFundingName: `${l.name} (Repayable Loan)`,
        agency: l.agency,
        amountFormatted: `${money(l.chosenAmount)} (${l.monthlyRepayment > 0 ? `${money(l.monthlyRepayment)}/mo` : 'CLN'})`,
        timingTrigger: 'Opt-In Repayable Working Capital',
        prerequisites: l.readyFixes.join(' · ') || 'Upfront drawdown facility',
        unlocksNext: 'Bridges arrears grant claims & working capital',
      })),
    ];

    const lMode: ModuleKStep5FundingBriefSavedData['moduleLGrantMode'] =
      regionBucket === 'IE'
        ? 'IE_LEO'
        : evaluation.nowItems.some((x) => x.id === 'GB_INNOVATE_SMART')
          ? 'UK_INNOVATE_UK'
          : evaluation.selectedLoans.some((x) => x.id === 'GB_BBB_SUL')
            ? 'UK_START_UP_LOANS'
            : primaryTaxScheme === 'GB_SEIS_SEED_ENTERPRISE'
              ? 'HMRC_SEIS'
              : 'STANDARD';

    return {
      executiveSummary: (overrideSummary ?? executiveSummaryText).trim() || defaultBriefSummary,
      fundingRoadmap: roadmapPhases,
      assessorReadinessScore: evaluation.readinessPct,
      underwriterContradictionFlags: blindSpotCards
        .filter((c) => c.severity !== 'INFO')
        .map((c) => c.title),
      recommendedActionChecklist: evaluation.checks
        .filter((c) => !c.ok)
        .map((c) => c.label),
      blindSpotDecisions: overrideDecisions ?? blindSpotDecisions,
      moduleLGrantMode: lMode,
    };
  };

  const toggleRoadmapItem = (id: string, targetPick: RoadmapPickState) => {
    if (isVaultReadonly) return;
    const item = evaluation.scored.find((x) => x.id === id);
    const current = item ? item.pick : 'NONE';
    setRoadmapPicks((prev) => ({
      ...prev,
      [id]: current === targetPick ? 'NONE' : targetPick,
    }));
  };

  const handleSyncToFinance = async () => {
    if (isVaultReadonly || !onSyncGrantsToFinanceStack) return;
    const existingNonGrantSources = (
      plan.moduleJData?.step3CashflowGap?.fundingSources || []
    ).filter(
      (f) =>
        f.sourceType !== 'LEO_EI_INNOVATE_GRANT' &&
        f.sourceType !== 'STARTUP_LOAN_MICROFINANCE'
    );

    const syncedGrants: FundingSourceLineItem[] = evaluation.nowItems.map(
      (g) => ({
        id: `modk-grant-${g.id.toLowerCase()}`,
        sourceType: 'LEO_EI_INNOVATE_GRANT',
        label: g.name,
        amount: g.maxAmount,
        isReimbursementArrears: g.arrears,
        reimbursementLagMonths: g.arrears
          ? Math.max(2, Math.round(g.lagWeeks / 4))
          : 1,
      })
    );

    const syncedLoans: FundingSourceLineItem[] = evaluation.selectedLoans.map(
      (l) => ({
        id: `modk-loan-${l.id.toLowerCase()}`,
        sourceType: 'STARTUP_LOAN_MICROFINANCE',
        label: `${l.name} (Repayable)`,
        amount: l.chosenAmount,
        isReimbursementArrears: false,
        reimbursementLagMonths: 0,
      })
    );

    await onSyncGrantsToFinanceStack([
      ...existingNonGrantSources,
      ...syncedGrants,
      ...syncedLoans,
    ]);
    setSyncedToFinanceToast(true);
    setTimeout(() => setSyncedToFinanceToast(false), 2400);
  };

  const handleGenerateAiBrief = async () => {
    if (isVaultReadonly || isGeneratingAiBrief) return;
    setIsGeneratingAiBrief(true);
    try {
      const s1 = buildStep1Payload();
      const s2 = buildStep2Payload();
      const s3 = buildStep3Payload();
      const s4 = buildStep4Payload();
      const res = await generateModuleKStep5FundingBriefAction({
        planId: plan.id,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: countryCode,
        baseCurrency: currency,
        step1Audit: {
          selectedGrantKey: s1.selectedGrantKey,
          overallAssessorReadinessScore: s1.overallAssessorReadinessScore,
          activeProgramAudit: {
            passCount: evaluation.passedCount,
            failCount: 0,
            warningCount: evaluation.checks.length - evaluation.passedCount,
          },
        },
        step2CapitalStack: {
          totalTargetFundingGap: s2.totalTargetFundingGap,
          skinInTheGameCash: s2.skinInTheGameCash,
          fundingSources: s2.fundingSources,
        },
        step3Bridge: {
          grantEligibleVouchedBudget: s3.grantEligibleVouchedBudget,
          expectedGrantDrawdownAmount: s3.expectedGrantDrawdownAmount,
          estimatedClaimTurnaroundWeeks: s3.estimatedClaimTurnaroundWeeks,
          actualConfirmedBridgeLiquidity: s3.actualConfirmedBridgeLiquidity,
          liquiditySafetySurplusOrDeficit: s3.liquiditySafetySurplusOrDeficit,
          bridgeStrategy: s3.bridgeStrategy,
        },
        step4TaxRelief: {
          primaryTaxScheme: s4.primaryTaxScheme,
          targetReliefRaiseAmount: s4.targetReliefRaiseAmount,
          advanceAssuranceStatus: s4.advanceAssuranceStatus,
          estimatedInvestorTaxSavings: s4.estimatedInvestorTaxSavings,
          founderEstimatedPayeRefundForSure:
            s4.founderEstimatedPayeRefundForSure,
        },
      });
      if (res.executiveSummary) {
        setExecutiveSummaryText(res.executiveSummary);
        if (onSaveStep5Brief) {
          await onSaveStep5Brief(buildStep5Payload(res.executiveSummary), 100);
        }
      }
    } finally {
      setIsGeneratingAiBrief(false);
    }
  };

  /* =========================================================
     REUSABLE RIGHT-HAND READINESS PANEL
     ========================================================= */
  const readinessCardJsx = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">
              Assessor readiness score
            </div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {evaluation.readinessPct}%
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {evaluation.passedCount}/{evaluation.checks.length} checks passed
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-emerald-700 transition-all"
            style={{ width: `${evaluation.readinessPct}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-5 text-xs">
        <div className="font-semibold text-slate-900">
          Auto-checked from your earlier modules
        </div>
        <div className="mt-3 divide-y divide-slate-100">
          {evaluation.checks.map((c) => (
            <div
              key={c.label}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span
                className={`flex items-center gap-2 ${
                  c.ok ? 'text-slate-700' : 'font-medium text-amber-900'
                }`}
              >
                <span
                  className={
                    c.ok
                      ? 'font-bold text-emerald-700'
                      : 'font-bold text-amber-600'
                  }
                >
                  {c.ok ? '✓' : '⚠'}
                </span>
                <span>{c.label}</span>
              </span>
              <SourcePill label={c.src} tone="slate" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const isCommercialOnlyTrack =
    (plan.hqCountryCode !== 'IE' && plan.hqCountryCode !== 'GB') ||
    plan.fundingTrackMode === 'COMMERCIAL_ONLY';

  if (isCommercialOnlyTrack) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-12">
        <div className="rounded-2xl border border-line bg-white p-8 shadow-xs space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <Building2 className="h-3.5 w-3.5" />
            Commercial &amp; Self-Funded Track ({plan.hqCountryCode || 'Global'})
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Commercial Funding &amp; Capital Plan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Your venture is configured for the commercial, bootstrapped, and investor-ready track in{' '}
            <strong>{plan.hqCountryCode || 'your market'}</strong>. Your funding sources, runway,
            and 36-month cashflow are managed directly in <strong>Finance</strong> and compiled into
            your <strong>Business Plan</strong>.
          </p>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEP 0: ELIGIBILITY (3 Fast Net-New Questions)
     ========================================================= */
  if (stepIndex === 0) {
    const q = Math.min(2, Math.max(0, step0Q));

    const handleNextStep0 = async () => {
      if (q < 2) {
        setStep0Q(q + 1);
        return;
      }
      setIsSaving(true);
      try {
        if (onSaveStep1Audit) {
          await onSaveStep1Audit(buildStep1Payload(), 25);
        }
        onStepChange(1);
      } finally {
        setIsSaving(false);
      }
    };

    const stages: Array<[EntityStageOption, string, string]> = [
      [
        'PRE_INC',
        'Not incorporated yet',
        'Still planning before registering a company',
      ],
      [
        'SOLE_TRADER',
        'Sole trader / partnership',
        'Trading personally (some capital grants require an LTD)',
      ],
      [
        'LTD_UNDER_6M',
        'Registered LTD — under 6 months',
        regionBucket === 'GB'
          ? 'Qualifies for Growth Hub grants, Start Up Loans & SEIS'
          : 'Qualifies for Feasibility, Priming, New Frontiers & SURE',
      ],
      [
        'LTD_6_TO_18M',
        'Registered LTD — 6 to 18 months',
        regionBucket === 'IE'
          ? 'Unlocks LEO Grow Digital voucher + Priming Grant'
          : 'Qualifies for Growth Hub, Innovate UK & SEIS',
      ],
      [
        'LTD_18_TO_36M',
        'Registered LTD — 18 to 36 months',
        regionBucket === 'IE'
          ? 'Transitions from Priming to LEO Business Expansion Grant'
          : 'Eligible for Innovate UK, EIS & commercial expansion grants',
      ],
      [
        'OTHER',
        'Other',
        'University spin-out, DAC, CLG, or 36+ months trading',
      ],
    ];

    const rds: Array<[RdDepthOption, string, string]> = [
      [
        'HIGH_RD_30_PLUS',
        'Deep R&D / novel tech (≥30% of budget)',
        'Solving hard scientific, hardware, biotech, or novel AI problems — unlocks top R&D grants & cash credits',
      ],
      [
        'CUSTOM_AI_ENGINEERING',
        'Custom software / product engineering',
        'Building proprietary workflows, integrations, or physical prototypes',
      ],
      [
        'PROVEN_COMMERCIAL',
        'Proven tech / commercial business',
        'Using proven tools to win a market — focus on commercial grants & loans',
      ],
      ['OTHER', 'Other', 'University IP spin-out or custom R&D setup'],
    ];

    const aids: Array<[PriorAidOption, string, string]> = [
      [
        'CLEAN_SLATE',
        'Clean slate — no prior grants & haven’t paid suppliers yet',
        'Ideal position: never sign contracts or pay invoices before receiving your Letter of Offer',
      ],
      [
        'PRIOR_DE_MINIMIS',
        'Received a state grant in the last 3 years',
        regionBucket === 'GB'
          ? 'Counts toward the £315k Minimal Financial Assistance ceiling'
          : 'Counts toward the €300k De Minimis ceiling (rarely blocks early startups)',
      ],
      [
        'ALREADY_PAID_SUPPLIERS',
        'Already paid suppliers for the items I want funded',
        'State grants cannot refund retrospective spend — we will steer you to upfront loans & tax credits',
      ],
      ['OTHER', 'Other', 'Custom grant or state aid history'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Eligibility"
        questionIndex={q}
        totalQuestions={3}
        canGoBack={q > 0}
        onBack={() => setStep0Q(Math.max(0, q - 1))}
        onNext={handleNextStep0}
        nextLabel={q < 2 ? 'Next' : 'See Matched Roadmap'}
        isSaving={isSaving}
        rightTitle="Live cross-module grant audit"
        rightContent={
          <div className="mx-auto max-w-[520px]">
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
              Live cross-module grant audit
            </div>
            {readinessCardJsx}
          </div>
        }
        leftContent={
          <div>
            {q === 0 ? (
              <>
                <FocusHeading
                  title="Where is your company registration and trading age right now?"
                  subtitle="Grant rules change sharply at 6 months, 18 months, and 36 months — we already pulled your sector, jobs, and export numbers automatically."
                />
                <div className="mt-6 grid grid-cols-1 gap-2.5">
                  {stages.map(([val, label, sub]) => {
                    const on = entityStage === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => setEntityStage(val)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          {label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {entityStage === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={otherEntityStageText}
                    onChange={(e) => setOtherEntityStageText(e.target.value)}
                    placeholder="Describe your company setup..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
                <FocusHelpChips
                  why="Some programmes (like LEO Feasibility or New Frontiers) accept pre-incorporated founders, whereas Priming Grants, SEIS, and SURE require a registered Limited company."
                  example="Registered Irish LTD incorporated 2 months ago — qualifies right now for Feasibility & Priming, and unlocks Grow Digital at Month 6."
                  onParkQuestion={onParkOpenQuestion}
                  parkQuestionText="Confirm exact company incorporation date before submitting grant applications"
                />
              </>
            ) : q === 1 ? (
              <>
                <FocusHeading
                  title="Does building your product involve solving a hard technical uncertainty?"
                  subtitle="Honest answers save weeks — R&D grants and 20%–30% R&D cash tax credits require genuine technical uncertainty, while LEO & Start Up Loans do not."
                />
                <div className="mt-6 grid grid-cols-1 gap-2.5">
                  {rds.map(([val, label, sub]) => {
                    const on = rdDepth === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => setRdDepth(val)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          {label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {rdDepth === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={otherRdDepthText}
                    onChange={(e) => setOtherRdDepthText(e.target.value)}
                    placeholder="Describe your R&D activity..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
                <FocusHelpChips
                  why="Assessors distinguish commercial execution (making a physical product, shop, or standard app with known methods) from R&D (solving a scientific or technical problem a specialist could not solve off-the-shelf)."
                  example={
                    getBusinessModelProfile(
                      plan.industryCategory,
                      plan.moduleDData?.productVehicle?.formFactor
                    ).isNonSaaS &&
                    !getBusinessModelProfile(
                      plan.industryCategory,
                      plan.moduleDData?.productVehicle?.formFactor
                    ).isDeepTech
                      ? 'Proven commercial craft or physical product using standard methods — qualifies for LEO Feasibility/Priming & Microfinance without needing an R&D tax credit claim.'
                      : 'Custom software engineering with proprietary sector workflows — qualifies for LEO grants & partial R&D credit without needing a full Innovate UK Smart bid.'
                  }
                  onParkQuestion={onParkOpenQuestion}
                  parkQuestionText={
                    getBusinessModelProfile(
                      plan.industryCategory,
                      plan.moduleDData?.productVehicle?.formFactor
                    ).isNonSaaS &&
                    !getBusinessModelProfile(
                      plan.industryCategory,
                      plan.moduleDData?.productVehicle?.formFactor
                    ).isDeepTech
                      ? 'Confirm whether our product qualifies for LEO Feasibility/Priming or Microfinance Ireland'
                      : 'Verify which engineering work packages qualify for R&D tax credit'
                  }
                />
              </>
            ) : (
              <>
                <FocusHeading
                  title="Have you received prior grants — or already paid suppliers?"
                  subtitle="Paying a supplier before your formal Letter of Offer is the #1 reason founders accidentally disqualify an expense."
                />
                <div className="mt-6 grid grid-cols-1 gap-2.5">
                  {aids.map(([val, label, sub]) => {
                    const on = priorAidStatus === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => setPriorAidStatus(val)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          {label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {priorAidStatus === 'PRIOR_DE_MINIMIS' ? (
                  <label className="mt-3 flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                    <span className="text-slate-700">
                      Prior state aid received (last 3 yrs)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      disabled={isVaultReadonly}
                      value={priorAidAmount}
                      onChange={(e) =>
                        setPriorAidAmount(Number(e.target.value) || 0)
                      }
                      className="ml-2 w-28 rounded-lg border border-line bg-white px-2.5 py-1.5 text-right font-mono text-base font-semibold tabular-nums text-slate-900 sm:text-xs"
                    />
                  </label>
                ) : null}
                {priorAidStatus === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={otherPriorAidText}
                    onChange={(e) => setOtherPriorAidText(e.target.value)}
                    placeholder="Describe your grant status..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
                <FocusHelpChips
                  why="Every public grant form asks for your 3-year De Minimis / Minimal Financial Assistance declaration and rejects invoices dated prior to formal grant approval."
                  example="Clean slate — 3 quotes gathered, waiting for Letter of Offer before paying supplier deposits."
                  onParkQuestion={onParkOpenQuestion}
                  parkQuestionText="Check exact dates on supplier quotes so no deposit is paid before Letter of Offer"
                />
              </>
            )}
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 1: 3-STAGE GUIDED FUNDING ROADMAP (2-Tab Grants vs Loans Split)
     ========================================================= */
  if (stepIndex === 1) {
    const handleNextStep1 = async () => {
      setIsSaving(true);
      try {
        if (onSaveStep1Audit) {
          await onSaveStep1Audit(buildStep1Payload(), 45);
        }
        if (onSaveStep2CapitalStack) {
          await onSaveStep2CapitalStack(buildStep2Payload(), 50);
        }
        onStepChange(2);
      } finally {
        setIsSaving(false);
      }
    };

    const rightRoadmapJsx = (
      <div className="mx-auto max-w-[520px] space-y-4">
        <div className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
          Sequenced funding path &amp; readiness
        </div>

        {/* Free Grants Card (Strictly Non-Repayable!) */}
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Free grants &amp; stipends (never repaid)
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
              0% debt · 0% equity
            </span>
          </div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900">
            {money(evaluation.totalGrantAskNow + evaluation.totalNextPool)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            <strong className="font-mono tabular-nums text-emerald-800">
              {money(evaluation.totalGrantAskNow)}
            </strong>{' '}
            ready now &bull;{' '}
            <strong className="font-mono tabular-nums text-slate-700">
              {money(evaluation.totalNextPool)}
            </strong>{' '}
            unlocks next
          </div>

          {/* Separate Repayable Loans Line */}
          <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">
              Optional gov loans (repaid monthly)
            </span>
            {evaluation.totalLoansSelected > 0 ? (
              <strong className="font-mono tabular-nums text-amber-900">
                {money(evaluation.totalLoansSelected)} (
                {money(evaluation.totalMonthlyLoanRepayment)}/mo)
              </strong>
            ) : (
              <span className="font-mono font-medium tabular-nums text-slate-400">
                {money(0)} selected (off)
              </span>
            )}
          </div>
        </div>

        {/* Visual Sequenced Timeline */}
        <div className="rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">
            Your Sequenced Funding Path
          </div>
          <div className="relative ml-1.5 mt-4 space-y-5 border-l-2 border-emerald-200 pl-4">
            <div className="relative">
              <span className="absolute -left-[23px] top-0.5 h-3 w-3 rounded-full bg-emerald-700 ring-4 ring-emerald-50" />
              <div className="font-semibold text-emerald-900">
                Stage 1 &bull; Free Grants Now ({evaluation.nowItems.length})
              </div>
              <div className="mt-1 space-y-1 text-slate-600">
                {evaluation.nowItems.length > 0 ? (
                  evaluation.nowItems.map((x) => (
                    <div key={x.id} className="flex justify-between gap-2">
                      <span>{x.name}</span>
                      <strong className="shrink-0 font-mono tabular-nums">
                        {money(x.maxAmount)}
                      </strong>
                    </div>
                  ))
                ) : (
                  <div className="text-slate-400">
                    No free grants selected for Stage 1
                  </div>
                )}
              </div>
            </div>

            <div className="relative">
              <span className="absolute -left-[23px] top-0.5 h-3 w-3 rounded-full bg-slate-700 ring-4 ring-slate-100" />
              <div className="font-semibold text-slate-900">
                Stage 2 &bull; Free Grants Unlocked Next (
                {evaluation.nextItems.length})
              </div>
              <div className="mt-1 space-y-1 text-slate-600">
                {evaluation.nextItems.length > 0 ? (
                  evaluation.nextItems.map((x) => (
                    <div key={x.id} className="flex justify-between gap-2">
                      <span>{x.name}</span>
                      <strong className="shrink-0 font-mono tabular-nums">
                        {money(x.maxAmount)}
                      </strong>
                    </div>
                  ))
                ) : (
                  <div className="text-slate-400">
                    No follow-on grants tracked yet
                  </div>
                )}
              </div>
            </div>

            {evaluation.selectedLoans.length > 0 ? (
              <div className="relative">
                <span className="absolute -left-[23px] top-0.5 h-3 w-3 rounded-full bg-amber-600 ring-4 ring-amber-50" />
                <div className="font-semibold text-amber-900">
                  Opt-In Repayable Loans ({evaluation.selectedLoans.length})
                </div>
                <div className="mt-1 space-y-1 text-amber-950">
                  {evaluation.selectedLoans.map((x) => (
                    <div key={x.id} className="flex justify-between gap-2">
                      <span>{x.name}</span>
                      <strong className="shrink-0 font-mono tabular-nums">
                        {money(x.chosenAmount)} (
                        {x.monthlyRepayment > 0
                          ? `${money(x.monthlyRepayment)}/mo`
                          : 'CLN'}
                        )
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {readinessCardJsx}
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Roadmap"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => {
          onStepChange(0);
          setTimeout(() => setStep0Q(2), 0);
        }}
        onNext={handleNextStep1}
        nextLabel="Next: Cash Bridge"
        isSaving={isSaving}
        rightTitle="Sequenced funding path & readiness"
        rightContent={rightRoadmapJsx}
        leftContent={
          <div>
            <FocusHeading
              title="Your personalised funding roadmap"
              subtitle="Free grants and repayable loans are kept separate so monthly debt repayments are never mixed into your non-dilutive grant pool."
            />

            {/* 2-Tab Split: Free Grants vs Repayable Loans */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-full border border-line bg-surface p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setRoadmapTab('GRANTS')}
                  className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                    roadmapTab === 'GRANTS'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Free Grants &amp; Stipends ({evaluation.freeGrantsOnly.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoadmapTab('LOANS')}
                  className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                    roadmapTab === 'LOANS'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Government Loans{' '}
                  {evaluation.selectedLoans.length > 0
                    ? `(${evaluation.selectedLoans.length} on)`
                    : '(Off)'}
                </button>
              </div>
            </div>

            {roadmapTab === 'GRANTS' ? (
              <>
                {/* STAGE 1: QUALIFY RIGHT NOW */}
                <div className="mt-6">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                      <span className="h-2 w-2 rounded-full bg-emerald-600" />
                      1 &bull; Qualify Right Now (
                      {evaluation.qualifyNowList.length})
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Never repaid &bull; 0% equity
                    </span>
                  </div>

                  <div className="mt-3 space-y-3">
                    {evaluation.qualifyNowList.length === 0 ? (
                      <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                        <div>
                          No immediate free grants match right now (for example,
                          suppliers already paid, or incorporation still needed
                          in Stage 2 below).
                        </div>
                        <button
                          type="button"
                          onClick={() => setRoadmapTab('LOANS')}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                        >
                          Need upfront cash? View Government Loans (
                          {evaluation.govLoansOnly.length}) →
                        </button>
                      </div>
                    ) : (
                      evaluation.qualifyNowList.map((g) => {
                        const on = g.pick === 'NOW';
                        return (
                          <div
                            key={g.id}
                            className={`rounded-2xl border p-4 transition ${
                              on
                                ? 'border-emerald-700 bg-emerald-50/40'
                                : 'border-line bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-900">
                                    {g.name}
                                  </span>
                                  <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-900">
                                    Up to {money(g.maxAmount)}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-400">
                                  {g.agency} &bull;{' '}
                                  {g.arrears
                                    ? `Paid in arrears (~${g.lagWeeks} wks)`
                                    : 'Tax-free stipend'}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isVaultReadonly}
                                onClick={() => toggleRoadmapItem(g.id, 'NOW')}
                                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                  on
                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                    : 'border-line bg-surface text-slate-600 hover:bg-slate-200/70'
                                } disabled:opacity-60`}
                              >
                                {on ? '✓ Apply Now' : '+ Add to Apply Now'}
                              </button>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              {g.rule}
                            </p>
                            {g.readyFixes.length > 0 ? (
                              <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11.5px] text-amber-950">
                                <strong>Before submitting:</strong>{' '}
                                {g.readyFixes.join(' · ')}
                              </div>
                            ) : (
                              <div className="mt-2 text-[11.5px] font-medium text-emerald-800">
                                ✓ All plan checks passed — ready to draft
                                application
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* STAGE 2: UNLOCKS NEXT + EXACT STEPS TO GET THERE */}
                {evaluation.unlockNextList.length > 0 ? (
                  <div className="mt-8 border-t border-slate-100 pt-6">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <span className="h-2 w-2 rounded-full bg-slate-700" />
                        2 &bull; Unlocks Next (
                        {evaluation.unlockNextList.length})
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Follow-on free grants &amp; how to unlock
                      </span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {evaluation.unlockNextList.map((g) => {
                        const on = g.pick === 'NEXT';
                        return (
                          <div
                            key={g.id}
                            className={`rounded-2xl border p-4 transition ${
                              on
                                ? 'border-slate-800 bg-surface/60'
                                : 'border-line bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-900">
                                    {g.name}
                                  </span>
                                  <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                                    Up to {money(g.maxAmount)}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-400">
                                  {g.agency}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isVaultReadonly}
                                onClick={() => toggleRoadmapItem(g.id, 'NEXT')}
                                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                  on
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-line bg-surface text-slate-600 hover:bg-slate-200/70'
                                } disabled:opacity-60`}
                              >
                                {on ? '✓ On Next List' : '+ Track for Later'}
                              </button>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              {g.rule}
                            </p>

                            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                              <div className="font-semibold text-slate-800">
                                What you need to do to unlock this:
                              </div>
                              <ul className="mt-1.5 space-y-1 text-slate-600">
                                {g.unlockSteps.map((st) => (
                                  <li
                                    key={st}
                                    className="flex items-start gap-2"
                                  >
                                    <span className="mt-0.5 font-bold text-emerald-700">
                                      →
                                    </span>
                                    <span>{st}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* STAGE 3: NOT A FIT RIGHT NOW */}
                {evaluation.notFitList.length > 0 ? (
                  <div className="mt-8 border-t border-slate-100 pt-6">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      3 &bull; Not a fit right now (
                      {evaluation.notFitList.length})
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {evaluation.notFitList.map((g) => (
                        <div
                          key={g.id}
                          className="rounded-xl border border-line bg-surface/50 px-4 py-3 text-xs text-slate-500"
                        >
                          <strong className="text-slate-700">{g.name}:</strong>{' '}
                          {g.unlockSteps[0] || ''}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              /* TAB 2: REPAYABLE GOVERNMENT LOANS (DEFAULT OFF) */
              <div>
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
                  <strong>Important — Loans must be paid back:</strong> Unlike
                  grants, government loans add a fixed monthly repayment bill to
                  your business cashflow. They are{' '}
                  <strong>off by default</strong> — only switch one on if you
                  need upfront working capital or to bridge an arrears grant.
                </div>

                <div className="mt-4 space-y-3">
                  {evaluation.govLoansOnly.map((g) => {
                    const on = g.pick === 'LOAN_ON';
                    return (
                      <div
                        key={g.id}
                        className={`rounded-2xl border p-4 transition ${
                          on
                            ? 'border-amber-600 bg-amber-50/30'
                            : 'border-line bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {g.name}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
                                {g.type === 'CLN'
                                  ? 'Convertible Loan Note'
                                  : 'Repayable Loan'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {g.agency} &bull; Up to {money(g.maxAmount)}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() => toggleRoadmapItem(g.id, 'LOAN_ON')}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              on
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-line bg-surface text-slate-600 hover:bg-slate-200/70'
                            } disabled:opacity-60`}
                          >
                            {on
                              ? '✓ Included (Repayable)'
                              : '+ Include Loan Option'}
                          </button>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {g.rule}
                        </p>

                        {g.type === 'LOAN' ? (
                          <div className="mt-3 rounded-xl border border-line bg-surface/70 p-3.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-600">
                                How much would you borrow?
                              </span>
                              <strong className="font-mono tabular-nums text-slate-900">
                                {money(g.chosenAmount)}
                              </strong>
                            </div>
                            <input
                              type="range"
                              min={2500}
                              max={g.maxAmount}
                              step={2500}
                              disabled={isVaultReadonly}
                              value={g.chosenAmount}
                              onChange={(e) =>
                                setLoanAmounts((prev) => ({
                                  ...prev,
                                  [g.id]: Number(e.target.value),
                                }))
                              }
                              className="mt-2.5 h-2 w-full cursor-pointer accent-emerald-700"
                            />
                            <div className="mt-2.5 flex flex-wrap justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11.5px]">
                              <span className="text-slate-600">
                                36-month repayment (@ {g.apr}% APR):{' '}
                                <strong className="font-mono tabular-nums text-slate-900">
                                  {money(g.monthlyRepayment)}/mo
                                </strong>
                              </span>
                              <span className="text-amber-900">
                                Total interest:{' '}
                                <strong className="font-mono tabular-nums">
                                  {money(g.totalInterest)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                            <strong>How PSSF works:</strong> Converts into
                            shares at your next priced equity round (or repays
                            at maturity) — requires HPSU export trajectory (
                            {g.unlockSteps.join(' · ')}).
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom / Other Grant Input (Edge-Case Protection) */}
            <input
              type="text"
              disabled={isVaultReadonly}
              value={customGrantName}
              onChange={(e) => setCustomGrantName(e.target.value)}
              placeholder="+ Optional: add a custom regional, university, or sector grant..."
              className="mt-5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 2: ARREARS CASH BRIDGE (Synced Directly With Finance!)
     ========================================================= */
  if (stepIndex === 2) {
    const handleNextStep2 = async () => {
      setIsSaving(true);
      try {
        if (onSaveStep3Bridge) {
          await onSaveStep3Bridge(buildStep3Payload(), 70);
        }
        onStepChange(3);
      } finally {
        setIsSaving(false);
      }
    };

    const bridges: Array<[ReimbursementBridgeStrategyType, string, string]> = [
      [
        'FOUNDER_DIRECTOR_LOAN_BUFFER',
        'Founder cash / equity already in bank',
        `Uses your ${money(upstream.day1BankCash)} Day-1 cash from Finance`,
      ],
      [
        'MICROFINANCE_OR_STARTUP_LOAN_BRIDGE',
        regionBucket === 'GB'
          ? 'British Business Bank Start Up Loan bridge'
          : regionBucket === 'IE'
            ? 'Microfinance Ireland startup loan bridge'
            : 'Government startup microloan bridge',
        'Upfront loan pays suppliers Day 1; grant refund replenishes cash buffer later',
      ],
      [
        'SUPPLIER_60_DAY_STAGGERED_TERMS',
        'Staged 60-day supplier milestone invoices',
        'Pay 30%–40% deposit upfront and balance on delivery closer to grant claim',
      ],
      ['OTHER', 'Other', 'Custom bridge facility or revolving credit line'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Cash Bridge"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(1)}
        onNext={handleNextStep2}
        nextLabel="Next: Tax Relief"
        isSaving={isSaving}
        rightTitle="Grant reimbursement timing check"
        rightContent={
          <div className="mx-auto max-w-[520px] space-y-4">
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
              Grant reimbursement timing check
            </div>
            <div className="space-y-3 rounded-2xl border border-line bg-white p-5 text-xs">
              <div className="font-semibold text-slate-900">
                Arrears Reimbursement Bridge Check
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  “Apply Now” free grant &amp; stipend target
                </span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {money(evaluation.totalGrantAskNow)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Upfront supplier invoices (incl. match)
                </span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {money(evaluation.upfrontSupplierOutlayForArrears)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Day-1 cash available (from Finance)
                </span>
                <strong className="font-mono tabular-nums text-emerald-800">
                  {money(upstream.day1BankCash)}
                </strong>
              </div>
              <div className="border-t border-slate-100 pt-2.5 text-slate-600">
                {evaluation.bridgeSurplus >= 0 ? (
                  <span>
                    <strong className="text-emerald-800">
                      ✓ Bridge covered:
                    </strong>{' '}
                    Your Day-1 cash + staged milestones cover upfront invoices
                    before the grant refund lands.
                  </span>
                ) : (
                  <span>
                    <strong className="text-amber-800">⚠ Bridge tight:</strong>{' '}
                    Pair your grant with staged supplier invoices or an upfront
                    startup loan so your bank balance never dips negative while
                    waiting.
                  </span>
                )}
              </div>
            </div>

            {!entityStage.startsWith('LTD_') ? (
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="mb-2 text-xs font-semibold text-slate-900">
                  Need a dedicated LTD &amp; business bank account for grant
                  claims?
                </div>
                <PartnerSlot
                  slot="OPS_STEP_3_BANKING"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            ) : null}
          </div>
        }
        leftContent={
          <div>
            <FocusHeading
              title="How will you pay supplier bills while waiting for your grant refund?"
              subtitle="State grants don’t wire cash upfront — you pay the supplier first from your business bank account, submit the receipt + bank statement, and get refunded 6–12 weeks later."
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950">
              <span>
                <strong>Linked to Finance:</strong> Day-1 bank cash{' '}
                <strong className="font-mono tabular-nums">
                  {money(upstream.day1BankCash)}
                </strong>{' '}
                &bull; Lowest 36m bank point{' '}
                <strong className="font-mono tabular-nums">
                  {money(upstream.lowestCashBalance)}
                </strong>
              </span>
              <SourcePill label="From Finance" />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5">
              {bridges.map(([val, label, sub]) => {
                const on = bridgeStrategy === val;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={isVaultReadonly}
                    onClick={() => setBridgeStrategy(val)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      on
                        ? 'border-emerald-700 bg-emerald-50'
                        : 'border-line bg-white hover:bg-surface'
                    } disabled:opacity-60`}
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      {label}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
                  </button>
                );
              })}
            </div>

            {bridgeStrategy === 'OTHER' ? (
              <input
                type="text"
                disabled={isVaultReadonly}
                value={otherBridgeStrategyText}
                onChange={(e) => setOtherBridgeStrategyText(e.target.value)}
                placeholder="Describe your cash bridge..."
                className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            ) : null}

            {onSyncGrantsToFinanceStack ? (
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={handleSyncToFinance}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {syncedToFinanceToast
                  ? '✓ Synced shortlisted grants & loans into Finance Capital Stack!'
                  : 'Sync shortlisted grants & loans into Finance Capital Stack'}
              </button>
            ) : null}

            <FocusHelpChips
              why="Grant assessors inspect your cashflow statement to verify you will not run out of cash before your vouched grant expenditure is reimbursed."
              example="Pay €10,000 milestone from founder cash in Month 2, submit receipt + bank PDF, receive €5,000 LEO refund in Month 4."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Ask main development/equipment supplier if they accept 40% deposit + 60% milestone billing"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 3: TAX RELIEF (SURE, R&D Tax Credit & SEIS/EIS/EII)
     ========================================================= */
  if (stepIndex === 3) {
    const handleNextStep3 = async () => {
      setIsSaving(true);
      try {
        if (onSaveStep4TaxRelief) {
          await onSaveStep4TaxRelief(buildStep4Payload(), 85);
        }
        onStepChange(4);
      } finally {
        setIsSaving(false);
      }
    };

    const rawSure41Pct = Math.round(founderCashInvestedSure * 0.41);
    const isSureCappedByInvestment = rawSure41Pct <= totalPayePaid6Yrs;
    const remainingPayePot = Math.max(0, totalPayePaid6Yrs - evaluation.sureRefund);
    const investmentNeededForFullPaye =
      totalPayePaid6Yrs > 0 ? Math.ceil(totalPayePaid6Yrs / 0.41) : 0;

    return (
      <FocusSplitLayout
        stepLabel="Tax Relief"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(2)}
        onNext={handleNextStep3}
        nextLabel="Check Blind Spots"
        isSaving={isSaving}
        rightTitle="Tax relief & refund summary"
        rightContent={
          <div className="mx-auto max-w-[520px] space-y-4">
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
              Tax relief &amp; refund summary
            </div>
            <div className="space-y-2.5 rounded-2xl border border-line bg-white p-5 text-xs">
              <div className="font-semibold text-slate-900">
                Non-Dilutive Tax &amp; Refund Summary
              </div>
              {regionBucket === 'IE' ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Revenue SURE personal PAYE refund
                  </span>
                  <strong className="font-mono tabular-nums text-emerald-800">
                    {money(evaluation.sureRefund)}
                  </strong>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Estimated Year 1 R&amp;D credit
                </span>
                <strong className="font-mono tabular-nums text-emerald-800">
                  {money(evaluation.rdCredit)}
                </strong>
              </div>
              {evaluation.angelInvestorTaxSaved > 0 ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Tax saved by your angel investors
                  </span>
                  <strong className="font-mono tabular-nums text-slate-900">
                    {money(evaluation.angelInvestorTaxSaved)}
                  </strong>
                </div>
              ) : null}
            </div>

            {regionBucket === 'IE' && enableSureIE ? (
              <div className="space-y-3 rounded-2xl border border-line bg-white p-5 text-xs">
                <div className="font-semibold text-slate-900">
                  How Revenue SURE Calculates Your Refund
                </div>
                <p className="leading-relaxed text-slate-600">
                  Revenue does <strong>not</strong> refund all your past PAYE tax
                  automatically. Instead, for every{' '}
                  <strong>{money(1000)}</strong> of personal savings you invest
                  into new company shares, Revenue refunds up to{' '}
                  <strong>{money(410)} (41%)</strong> — drawn from the PAYE
                  income tax pot you paid over the last 4–6 years.
                </p>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-surface/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">
                      A · 41% of cash invested ({money(founderCashInvestedSure)}{' '}
                      × 41%)
                    </span>
                    <strong
                      className={`font-mono tabular-nums ${
                        isSureCappedByInvestment
                          ? 'text-emerald-800'
                          : 'text-slate-700'
                      }`}
                    >
                      {money(rawSure41Pct)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">
                      B · Your past PAYE tax ceiling
                    </span>
                    <strong
                      className={`font-mono tabular-nums ${
                        !isSureCappedByInvestment
                          ? 'text-emerald-800'
                          : 'text-slate-700'
                      }`}
                    >
                      {money(totalPayePaid6Yrs)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
                    <span className="font-semibold text-slate-900">
                      Your Refund (lower of A &amp; B)
                    </span>
                    <strong className="font-mono text-sm tabular-nums text-emerald-800">
                      {money(evaluation.sureRefund)}
                    </strong>
                  </div>
                </div>

                <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                  <li>
                    <strong>• Income tax only:</strong> Only PAYE income tax
                    qualifies (USC and PRSI cannot be reclaimed).
                  </li>
                  <li>
                    <strong>• Second tranche allowed:</strong> Unused PAYE pot (
                    <strong className="font-mono tabular-nums">
                      {money(remainingPayePot)}
                    </strong>
                    ) can still be claimed if you invest a second round of cash
                    into shares within 24 months.
                  </li>
                  <li>
                    <strong>• Ordinary Shares only:</strong> Putting cash in as
                    a Director’s Loan gets €0 back — your accountant must issue
                    new Ordinary Shares (held 4 years).
                  </li>
                </ul>
              </div>
            ) : null}
          </div>
        }
        leftContent={
          <div>
            {regionBucket === 'IE' ? (
              <>
                <FocusHeading
                  title="Can you claim a personal PAYE tax refund (SURE) or R&D credit?"
                  subtitle="Under Ireland’s SURE scheme, Revenue refunds up to 41% of the cash you invest into your new trading LTD (drawn from the PAYE income tax you paid in previous jobs) — 0% equity given away."
                />

                {/* SURE Calculator Card */}
                <div className="mt-6 space-y-3.5 rounded-2xl border border-line bg-white p-5 text-xs">
                  <label className="flex cursor-pointer items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Check Revenue SURE Founder PAYE Refund (Startup Refunds
                      for Entrepreneurs)
                    </span>
                    <input
                      type="checkbox"
                      disabled={isVaultReadonly}
                      checked={enableSureIE}
                      onChange={(e) => setEnableSureIE(e.target.checked)}
                      className="h-4 w-4 accent-emerald-700"
                    />
                  </label>
                  {enableSureIE ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                        <label className="block">
                          <span className="flex flex-wrap items-center justify-between gap-1 text-slate-600">
                            <span>Cash you’re investing in shares</span>
                            <SourcePill label="From Finance" tone="slate" />
                          </span>
                          <input
                            type="number"
                            step={1000}
                            min={0}
                            disabled={isVaultReadonly}
                            value={founderCashInvestedSure}
                            onChange={(e) =>
                              setFounderCashInvestedSure(
                                Number(e.target.value) || 0
                              )
                            }
                            className="mt-1.5 w-full rounded-lg border border-line px-3 py-2 font-mono text-base font-semibold tabular-nums text-slate-900 sm:text-sm"
                          />
                          <span className="mt-1 block text-[11px] text-slate-400">
                            Unlocks 41¢ back per €1 invested (
                            <strong className="font-mono tabular-nums text-slate-600">
                              {money(rawSure41Pct)}
                            </strong>
                            )
                          </span>
                        </label>
                        <label className="block">
                          <span className="block text-slate-600">
                            Total PAYE income tax paid (last 4–6 yrs)
                          </span>
                          <input
                            type="number"
                            step={1000}
                            min={0}
                            disabled={isVaultReadonly}
                            value={totalPayePaid6Yrs}
                            onChange={(e) =>
                              setTotalPayePaid6Yrs(Number(e.target.value) || 0)
                            }
                            className="mt-1.5 w-full rounded-lg border border-line px-3 py-2 font-mono text-base font-semibold tabular-nums text-slate-900 sm:text-sm"
                          />
                          <span className="mt-1 block text-[11px] text-slate-400">
                            Your max refund ceiling (excludes USC &amp; PRSI)
                          </span>
                        </label>
                      </div>

                      <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-emerald-950">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            Estimated personal cash refund from Revenue:
                          </span>
                          <strong className="font-mono text-base tabular-nums text-emerald-900">
                            {money(evaluation.sureRefund)}
                          </strong>
                        </div>
                        <p className="text-[11.5px] leading-relaxed text-emerald-900/90">
                          {isSureCappedByInvestment &&
                          totalPayePaid6Yrs > rawSure41Pct ? (
                            <>
                              <strong>
                                Why {money(evaluation.sureRefund)} out of your{' '}
                                {money(totalPayePaid6Yrs)} PAYE?
                              </strong>{' '}
                              SURE refunds <strong>41% of the cash you invest</strong>{' '}
                              ({money(founderCashInvestedSure)} × 41% ={' '}
                              {money(rawSure41Pct)}), capped by your past PAYE.
                              Increase your share investment to unlock more — you
                              still have{' '}
                              <strong className="font-mono tabular-nums">
                                {money(remainingPayePot)}
                              </strong>{' '}
                              of unused PAYE headroom (investing{' '}
                              <strong className="font-mono tabular-nums">
                                {money(investmentNeededForFullPaye)}
                              </strong>{' '}
                              unlocks all {money(totalPayePaid6Yrs)}).
                            </>
                          ) : (
                            <>
                              <strong>Capped at your PAYE paid:</strong> 41% of
                              your {money(founderCashInvestedSure)} investment is{' '}
                              {money(rawSure41Pct)}, so you reclaim 100% of the{' '}
                              <strong className="font-mono tabular-nums">
                                {money(totalPayePaid6Yrs)}
                              </strong>{' '}
                              PAYE income tax you paid. Must be issued as
                              Ordinary Shares (never a Director’s Loan).
                            </>
                          )}
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* 30% Refundable R&D Tax Credit */}
                <label className="mt-4 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white p-4 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      30% Refundable R&amp;D Tax Credit
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-500">
                      <span>
                        Est.{' '}
                        <strong className="font-mono tabular-nums text-emerald-800">
                          {money(evaluation.rdCredit)}/yr
                        </strong>{' '}
                        cash credit on qualifying R&amp;D salaries
                      </span>
                      <SourcePill label="From Team" tone="slate" />
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isVaultReadonly}
                    checked={claimRdTaxCredit}
                    onChange={(e) => setClaimRdTaxCredit(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                </label>

                {/* Angel EII Selector */}
                <div className="mt-4 rounded-2xl border border-line bg-white p-4 text-xs">
                  <div className="font-semibold text-slate-900">
                    Raising money from external angel investors?
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {(
                      [
                        ['NONE_BOOTSTRAPPED', 'No angels (Bootstrapped)'],
                        [
                          'IE_EII_EMPLOYMENT_INVESTMENT_INCENTIVE',
                          'EII Relief (up to 50% angel tax relief)',
                        ],
                        ['OTHER', 'Other'],
                      ] as Array<[InvestorTaxReliefSchemeType, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => setPrimaryTaxScheme(val)}
                        className={`rounded-full border px-3 py-1.5 font-medium transition ${
                          primaryTaxScheme === val
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-line text-slate-600 hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {primaryTaxScheme ===
                  'IE_EII_EMPLOYMENT_INVESTMENT_INCENTIVE' ? (
                    <label className="mt-3 flex items-center justify-between rounded-xl bg-surface px-3.5 py-2">
                      <span className="text-slate-600">Target EII raise</span>
                      <input
                        type="number"
                        step={5000}
                        min={0}
                        disabled={isVaultReadonly}
                        value={targetReliefRaiseAmount}
                        onChange={(e) =>
                          setTargetReliefRaiseAmount(
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-28 rounded-lg border border-line bg-white px-2.5 py-1 text-right font-mono text-base font-semibold tabular-nums sm:text-xs"
                      />
                    </label>
                  ) : null}
                  {primaryTaxScheme === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={otherTaxSchemeText}
                      onChange={(e) => setOtherTaxSchemeText(e.target.value)}
                      placeholder="Describe your investor tax relief setup..."
                      className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                    />
                  ) : null}
                </div>
              </>
            ) : (
              /* UK & ROW TAX RELIEF */
              <>
                <FocusHeading
                  title={
                    regionBucket === 'GB'
                      ? 'Will you use HMRC SEIS/EIS angel relief or R&D tax credits?'
                      : 'Will you claim R&D tax credits or angel investor tax relief?'
                  }
                  subtitle={
                    regionBucket === 'GB'
                      ? 'UK SEIS gives angel investors a 50% income tax refund + 0% CGT — making it dramatically easier to close an early round.'
                      : 'Non-dilutive R&D tax credits return cash on qualifying engineering costs without giving away equity.'
                  }
                />

                <div className="mt-6 grid grid-cols-1 gap-2.5">
                  {(regionBucket === 'GB'
                    ? ([
                        [
                          'NONE_BOOTSTRAPPED',
                          'Bootstrapped / No external angels',
                          'Focus on grants, Start Up Loans & trading revenue',
                        ],
                        [
                          'GB_SEIS_SEED_ENTERPRISE',
                          'HMRC SEIS Advance Assurance (50% relief up to £250k)',
                          'For UK Ltds <3 yrs trading, <25 staff, <£350k gross assets',
                        ],
                        [
                          'GB_EIS_ENTERPRISE_INVESTMENT',
                          'HMRC EIS Advance Assurance (30% relief up to £5M)',
                          'Follow-on angel & seed rounds',
                        ],
                        ['OTHER', 'Other', 'Custom investor scheme'],
                      ] as Array<[InvestorTaxReliefSchemeType, string, string]>)
                    : ([
                        [
                          'NONE_BOOTSTRAPPED',
                          'Bootstrapped / No external angels',
                          'Focus on grants, microloans & customer revenue',
                        ],
                        [
                          'OTHER',
                          'Other angel / seed tax incentive',
                          'Regional angel tax credit or SAFE round',
                        ],
                      ] as Array<[InvestorTaxReliefSchemeType, string, string]>)
                  ).map(([val, label, sub]) => {
                    const on = primaryTaxScheme === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => setPrimaryTaxScheme(val)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          {label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {primaryTaxScheme === 'GB_SEIS_SEED_ENTERPRISE' ||
                primaryTaxScheme === 'GB_EIS_ENTERPRISE_INVESTMENT' ? (
                  <label className="mt-3 flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                    <span className="text-slate-700">
                      Target SEIS/EIS raise amount
                    </span>
                    <input
                      type="number"
                      step={5000}
                      min={0}
                      disabled={isVaultReadonly}
                      value={targetReliefRaiseAmount}
                      onChange={(e) =>
                        setTargetReliefRaiseAmount(Number(e.target.value) || 0)
                      }
                      className="w-28 rounded-lg border border-line bg-white px-2.5 py-1.5 text-right font-mono text-base font-semibold tabular-nums sm:text-xs"
                    />
                  </label>
                ) : null}

                {primaryTaxScheme === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={otherTaxSchemeText}
                    onChange={(e) => setOtherTaxSchemeText(e.target.value)}
                    placeholder="Describe your investor tax scheme..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}

                <label className="mt-4 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white p-4 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {regionBucket === 'GB'
                        ? 'HMRC R&D Tax Relief (ERIS 27% / Merged RDEC 20%)'
                        : 'Annual R&D Tax Credit'}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-500">
                      <span>
                        Est.{' '}
                        <strong className="font-mono tabular-nums text-emerald-800">
                          {money(evaluation.rdCredit)}/yr
                        </strong>{' '}
                        credit on qualifying R&amp;D salaries
                      </span>
                      <SourcePill label="From Team" tone="slate" />
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isVaultReadonly}
                    checked={claimRdTaxCredit}
                    onChange={(e) => setClaimRdTaxCredit(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                </label>
              </>
            )}

            <FocusHelpChips
              why={
                regionBucket === 'IE'
                  ? 'SURE gives you back 41¢ per €1 of personal savings you invest into new Ordinary Shares (drawn from your past PAYE income tax pot) — so your refund is limited by whichever is smaller: 41% of your share investment OR your past PAYE paid.'
                  : 'SEIS/EIS Advance Assurance de-risks up to 50% of an angel investor’s cheque, while R&D tax credits return cash on qualifying technical salaries.'
              }
              example={
                regionBucket === 'IE'
                  ? 'Example: You paid €100,000 PAYE over the last 4 years and invest €30,000 into Ordinary Shares → €30,000 × 41% = €12,300 cash refunded to your personal bank account (with €87,700 of PAYE headroom left for a 2nd tranche).'
                  : 'Example: Raise £100,000 under SEIS → your angel investors reclaim £50,000 off their UK income tax bill.'
              }
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText={
                regionBucket === 'IE'
                  ? 'Download Employment Detail Summaries (EDS) from Revenue myAccount to verify exact PAYE income tax paid (excluding USC/PRSI) for SURE'
                  : 'Check SEIS/EIS qualifying trade status with accountant before issuing shares'
              }
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 4: BLIND SPOTS TRIAGE DECK
     ========================================================= */
  if (stepIndex === 4) {
    return (
      <BlindSpotTriageDeck
        cards={blindSpotCards}
        decisions={blindSpotDecisions}
        onDecide={(id, decision) => {
          const next = { ...blindSpotDecisions, [id]: decision };
          setBlindSpotDecisions(next);
          if (!isVaultReadonly && onSaveStep5Brief) {
            void onSaveStep5Brief(buildStep5Payload(undefined, next), 95);
          }
        }}
        onParkQuestion={onParkOpenQuestion}
        continueLabel="View Grants Brief"
        onContinueToBrief={async () => {
          if (!isVaultReadonly) {
            await onSaveStep1Audit?.(buildStep1Payload(), 25);
            await onSaveStep2CapitalStack?.(buildStep2Payload(), 50);
            await onSaveStep3Bridge?.(buildStep3Payload(), 70);
            await onSaveStep4TaxRelief?.(buildStep4Payload(), 85);
            await onSaveStep5Brief?.(buildStep5Payload(), 100);
          }
          onStepChange(5);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  /* =========================================================
     STEP 5: BRIEF (Single Unified Inter Font + Print PDF Isolation)
     ========================================================= */
  const effectiveSummary = executiveSummaryText.trim() || defaultBriefSummary;

  const handleCopyBrief = () => {
    const el = document.getElementById('mod-k-brief-article');
    if (el && navigator.clipboard) {
      void navigator.clipboard.writeText(el.innerText);
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    }
  };

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block">
      {/* Left Printable Brief Document (Strictly Unified Inter Font + tabular-nums) */}
      <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 print:overflow-visible print:bg-white print:p-0 scroll-thin">
        <article
          id="mod-k-brief-article"
          className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:border-none print:p-0"
        >
          <div className="text-xs font-medium text-slate-400">
            Grants, Loans &amp; Tax Relief Brief
          </div>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            {plan.title} — non-dilutive funding roadmap
          </h1>

          {/* 3 Headline KPI Tiles */}
          <div className="mt-7 grid grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-xl bg-emerald-50 p-4">
              <div className="text-xl font-semibold text-slate-900">
                {money(evaluation.totalGrantAskNow)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Apply Now grants
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="text-xl font-semibold text-slate-900">
                {evaluation.readinessPct}%
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Assessor readiness
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="text-xl font-semibold text-emerald-800">
                {money(evaluation.sureRefund + evaluation.rdCredit)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Tax refunds / credits
              </div>
            </div>
          </div>

          {/* Executive Summary (Editable + AI Calibrate) */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-400">
                Executive Funding Summary
              </span>
              <button
                type="button"
                disabled={isVaultReadonly || isGeneratingAiBrief}
                onClick={handleGenerateAiBrief}
                className="no-print print:hidden inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-surface disabled:opacity-60"
              >
                {isGeneratingAiBrief ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <SlidersHorizontal className="h-3 w-3 text-emerald-700" />
                )}
                Synthesize with Preflight AI
              </button>
            </div>
            <textarea
              rows={4}
              disabled={isVaultReadonly}
              value={effectiveSummary}
              onChange={(e) => setExecutiveSummaryText(e.target.value)}
              onBlur={() => {
                if (onSaveStep5Brief) {
                  void onSaveStep5Brief(buildStep5Payload(), 100);
                }
              }}
              className="mt-2.5 w-full resize-none rounded-xl border border-transparent bg-surface/60 p-3 text-base leading-relaxed text-slate-700 outline-none focus:border-emerald-700 focus:bg-white sm:text-xs print:border-none print:bg-transparent print:p-0"
            />
          </section>

          {/* 1 · Free Grants Roadmap vs Separate Loans */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              1 &bull; Free Grants Roadmap (Never Repaid &bull; 0% Equity)
            </div>
            <div className="mt-3 space-y-2.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <div className="font-semibold text-emerald-900">
                  Stage 1 &bull; Qualify Now (
                  {money(evaluation.totalGrantAskNow)})
                </div>
                <div className="mt-2 space-y-1.5">
                  {evaluation.nowItems.length > 0 ? (
                    evaluation.nowItems.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-800">{p.name}</span>
                        <strong className="tabular-nums text-slate-900">
                          Up to {money(p.maxAmount)}
                        </strong>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-500">None selected</div>
                  )}
                </div>
              </div>

              {evaluation.nextItems.length > 0 ? (
                <div className="rounded-xl border border-slate-200 bg-surface/60 p-3.5">
                  <div className="font-semibold text-slate-900">
                    Stage 2 &bull; Unlocks Next (
                    {money(evaluation.totalNextPool)})
                  </div>
                  <div className="mt-2 space-y-2.5">
                    {evaluation.nextItems.map((p) => (
                      <div key={p.id}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">
                            {p.name}
                          </span>
                          <strong className="tabular-nums text-slate-900">
                            Up to {money(p.maxAmount)}
                          </strong>
                        </div>
                        {p.unlockSteps.length > 0 ? (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            To unlock: {p.unlockSteps.join(' · ')}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {customGrantName.trim() ? (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                  <strong>Additional custom grant tracked:</strong>{' '}
                  {customGrantName.trim()}
                </div>
              ) : null}

              {evaluation.selectedLoans.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                  <div className="font-semibold text-amber-900 tabular-nums">
                    Separate Opt-In Repayable Loans (
                    {money(evaluation.totalLoansSelected)} &bull;{' '}
                    {money(evaluation.totalMonthlyLoanRepayment)}/mo repayment)
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {evaluation.selectedLoans.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-800">{p.name}</span>
                        <strong className="tabular-nums text-slate-900">
                          {money(p.chosenAmount)} (
                          {p.monthlyRepayment > 0
                            ? `${money(p.monthlyRepayment)}/mo`
                            : 'CLN'}
                          )
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* 2 · Arrears Cash Bridge & Tax Catalysts */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              2 &bull; Arrears Cash Bridge &amp; Tax Catalysts
            </div>
            <div className="mt-3 space-y-1.5 tabular-nums text-slate-700">
              <div>
                <strong>Day-1 bridge cash (from Finance):</strong>{' '}
                {money(upstream.day1BankCash)} (lowest 36m bank point{' '}
                {money(upstream.lowestCashBalance)})
              </div>
              {regionBucket === 'IE' && evaluation.sureRefund > 0 ? (
                <div>
                  <strong>Revenue SURE founder refund:</strong> Est.{' '}
                  {money(evaluation.sureRefund)} cash back (subscribe via
                  Ordinary Shares, never a Director’s Loan)
                </div>
              ) : null}
              {evaluation.rdCredit > 0 ? (
                <div>
                  <strong>R&amp;D Tax Credit:</strong> Est.{' '}
                  {money(evaluation.rdCredit)}/yr on qualifying technical work
                  packages
                </div>
              ) : null}
              {evaluation.angelInvestorTaxSaved > 0 ? (
                <div>
                  <strong>Angel investor tax relief:</strong> Est.{' '}
                  {money(evaluation.angelInvestorTaxSaved)} tax saved for
                  participating investors
                </div>
              ) : null}
            </div>
          </section>

          {/* 3 · Key Golden Rules Before Applying */}
          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              3 &bull; Key Golden Rules Before Applying
            </div>
            <ul className="mt-2.5 space-y-1.5 text-slate-600">
              <li>
                <strong>1. Never pay suppliers early:</strong> Any invoice dated
                before your formal Letter of Offer is disqualified.
              </li>
              {upstream.equipmentNeeds3Quotes ? (
                <li className="text-amber-900">
                  <strong>2. Action needed in Operations:</strong> Upload 3
                  written supplier quotes before submitting your grant claim.
                </li>
              ) : null}
              <li>
                <strong>
                  {upstream.equipmentNeeds3Quotes ? '3' : '2'}. Separate VAT
                  &amp; Paid Ads:
                </strong>{' '}
                Grants calculate ex-VAT and exclude ongoing Meta/Google ad
                clicks.
              </li>
            </ul>
          </section>
        </article>
      </div>

      {/* Right Action Column (Hidden in Print PDF!) */}
      <div className="no-print print:hidden overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
        <div className="mx-auto max-w-[460px]">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Your funding roadmap is ready
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Jump straight into the <strong>Grant Application Center</strong> to
            draft portal-ready answers &amp; email your local advisor, or
            continue to <strong>Set up</strong>.
          </p>

          <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
            {MODULE_K_FOCUS_STEPS.slice(0, 5).map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => onStepChange(idx)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm hover:bg-surface"
              >
                <span className="flex items-center gap-3 text-slate-800">
                  <Check className="h-4 w-4 text-emerald-700" />
                  {lbl}
                </span>
                <span className="text-slate-300">›</span>
              </button>
            ))}
          </div>

          {onOpenGrantCenter ? (
            <button
              type="button"
              onClick={async () => {
                if (!isVaultReadonly) {
                  await onSaveStep1Audit?.(buildStep1Payload(), 25);
                  await onSaveStep2CapitalStack?.(buildStep2Payload(), 50);
                  await onSaveStep3Bridge?.(buildStep3Payload(), 70);
                  await onSaveStep4TaxRelief?.(buildStep4Payload(), 85);
                  await onSaveStep5Brief?.(buildStep5Payload(), 100);
                }
                onOpenGrantCenter(evaluation.topPortalSlug);
              }}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              <Landmark className="h-4 w-4" />
              <span>Open in Grant Application Center</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={async () => {
              if (!isVaultReadonly) {
                await onSaveStep1Audit?.(buildStep1Payload(), 25);
                await onSaveStep2CapitalStack?.(buildStep2Payload(), 50);
                await onSaveStep3Bridge?.(buildStep3Payload(), 70);
                await onSaveStep4TaxRelief?.(buildStep4Payload(), 85);
                await onSaveStep5Brief?.(buildStep5Payload(), 100);
              }
              onContinueToSetUp();
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Building2 className="h-4 w-4" />
            <span>Continue to Set up</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Printer className="h-4 w-4" />
              Print PDF
            </button>
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              {copiedBrief ? '✓ Copied' : 'Copy brief'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
