'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDashed,
  Compass,
  Download,
  FileCheck2,
  FileText,
  FileType,
  FlaskConical,
  GitCompare,
  HandCoins,
  Info,
  Landmark,
  LineChart,
  Link as LinkIcon,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  Mic,
  MoreHorizontal,
  Paperclip,
  Receipt,
  RotateCw,
  Send,
  Share2,
  ShieldCheck,
  TrendingUp,
  Upload,
  User,
  Wrench,
} from 'lucide-react';
import type { ModuleCode } from '@/lib/entitlements';
import type { SupportedCountryCode } from '@/lib/localization';
import {
  generateModuleLStep2AuditAction,
  generateModuleLStep3BatchAction,
  generateModuleLStep3SectionAction,
} from '@/app/actions/module-l';
import {
  buildGroundedPlanFactPackString,
  extractMasterDocumentVerifiedFacts,
} from '@/lib/export/master-document-brief';
import {
  buildModuleLStandaloneHtmlDocument,
  type ModuleLBriefExportData,
} from '@/lib/export/module-l-brief';
import { ThreeQuoteConciergeModal } from '@/components/workspace/three-quote-concierge-modal';
import type {
  ActiveStartupPlan,
  ModuleLAppendixBinderItem,
  ModuleLCompiledSectionItem,
  ModuleLCompilerModeType,
  ModuleLContradictionAuditItem,
  ModuleLNarrativeToneType,
  ModuleLStep1ModeSavedData,
  ModuleLStep2ContradictionAuditSavedData,
  ModuleLStep3NarrativeCompilerSavedData,
  ModuleLStep4AppendicesSavedData,
  ModuleLStep5SubmissionBriefSavedData,
  ModuleLSubmissionObjectiveType,
  ModuleLSubmissionWindowType,
} from '@/lib/auth/session-store';
import { FocusHeading, FocusHelpChips } from './focus-primitives';

export interface FocusModuleLViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  founderName: string;
  founderEmail?: string;
  whiteLabelEnabled?: boolean;
  isVaultReadonly: boolean;
  stepIndex: number; // 0 Reader | 1 Write | 2 Audit | 3 Appendices | 4 Export
  onStepChange: (idx: number) => void;

  onSaveStep1Mode: (
    step1Data: ModuleLStep1ModeSavedData,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep2Audit: (
    step2Data: ModuleLStep2ContradictionAuditSavedData,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep3Compiler: (
    step3Data: ModuleLStep3NarrativeCompilerSavedData,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep4Appendices: (
    step4Data: ModuleLStep4AppendicesSavedData,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep5Brief: (
    step5Data: ModuleLStep5SubmissionBriefSavedData,
    progress?: number
  ) => Promise<void> | void;

  onNavigateToModule: (moduleCode: ModuleCode, targetStep?: number) => void;
  onOpenMasterDocument: () => void;
  onOpenBusinessPlanStudio: () => void;
  onOpenGrantCenter?: () => void;
  onOpenAskSidekick: (prompt?: string) => void;
  onParkQuestionInSession: (questionText: string) => void | Promise<void>;
}

interface ReaderCardOption {
  mode: ModuleLCompilerModeType;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  mutedForCountry?: (country: SupportedCountryCode) => boolean;
  defaultObjective: ModuleLSubmissionObjectiveType;
}

const READER_OPTIONS: ReaderCardOption[] = [
  {
    mode: 'IE_LEO_OFFICIAL_FORM',
    label: 'LEO / Enterprise Ireland',
    sub: 'Grant application',
    icon: Landmark,
    mutedForCountry: (c) => c === 'GB',
    defaultObjective: 'NON_DILUTIVE_CAPITAL_GRANT',
  },
  {
    mode: 'UK_INNOVATE_UK_9Q',
    label: 'Innovate UK',
    sub: 'UK R&D grant (9 questions)',
    icon: FlaskConical,
    mutedForCountry: (c) => c === 'IE',
    defaultObjective: 'NON_DILUTIVE_CAPITAL_GRANT',
  },
  {
    mode: 'UK_START_UP_LOANS_WORKBOOK',
    label: 'Start Up Loans',
    sub: 'British Business Bank',
    icon: HandCoins,
    mutedForCountry: (c) => c === 'IE',
    defaultObjective: 'GOVERNMENT_LOAN_APPROVAL',
  },
  {
    mode: 'INVESTOR_SEIS_EIS_EII_PACK',
    label: 'Investors',
    sub: 'EII / SEIS / EIS',
    icon: TrendingUp,
    defaultObjective: 'TAX_RELIEF_CLEARANCE_AND_SEED',
  },
  {
    mode: 'STANDARD_COMMERCIAL_PLAN',
    label: 'Bank or partner',
    sub: 'Loan, lease, landlord',
    icon: Building,
    defaultObjective: 'BANK_OR_COMMERCIAL_PARTNERSHIP',
  },
  {
    mode: 'OTHER',
    label: 'Other',
    sub: 'Accelerator, tender…',
    icon: MoreHorizontal,
    defaultObjective: 'OTHER',
  },
];

const WHEN_OPTIONS: Array<{ value: ModuleLSubmissionWindowType; label: string }> = [
  { value: 'IMMEDIATE_THIS_MONTH', label: 'This month' },
  { value: 'NEXT_30_TO_60_DAYS', label: 'Next 30–60 days' },
  { value: 'UPCOMING_QUARTER_COHORT', label: 'Next quarter' },
  { value: 'INTERNAL_BOARD_ALIGNMENT', label: 'No date yet' },
  { value: 'OTHER', label: 'Other' },
];

const TONE_OPTIONS: Array<{
  value: ModuleLNarrativeToneType;
  label: string;
  desc: string;
  suggested?: boolean;
}> = [
  {
    value: 'EVIDENCE_LED_ASSESSOR',
    label: 'Evidence-led',
    desc: 'Facts first. No hype.',
    suggested: true,
  },
  {
    value: 'UNDERWRITER_CONSERVATIVE',
    label: 'Careful',
    desc: 'Shows you can repay.',
  },
  {
    value: 'VENTURE_GROWTH_THESIS',
    label: 'Ambitious',
    desc: 'Growth and big markets.',
  },
  {
    value: 'PLAIN_ENGLISH_OPERATOR',
    label: 'Plain English',
    desc: 'Short and direct.',
  },
  {
    value: 'OTHER',
    label: 'Other',
    desc: 'Describe your own.',
  },
];

function buildSectionsForMode(
  plan: ActiveStartupPlan,
  mode: ModuleLCompilerModeType,
  isUK: boolean,
  currencySymbol: string
): ModuleLCompiledSectionItem[] {
  const f = extractMasterDocumentVerifiedFacts(plan);
  const promoterIntro =
    f.teamMemberSummaries.length > 0
      ? `${plan.title} is led by ${f.teamMemberSummaries.map((m) => `${m.name} (${m.roleTitle})`).join(', ')}.`
      : `${plan.title} is led by ${f.founderName} in the ${plan.industryCategory || 'commercial'} sector.`;
  const validationSentence =
    f.realSurveyResponses > 0 || f.interviewsCount > 0
      ? `Primary customer discovery includes ${f.realSurveyResponses} survey response(s) across ${f.surveysCount} survey(s) and ${f.interviewsCount} logged 1-on-1 interview(s)${f.surveyHeadlineInsight ? ` (${f.surveyHeadlineInsight})` : ''}.`
      : '';
  const marketSentence = f.beachheadSegment
    ? `The priority beachhead segment is ${f.beachheadSegment}${f.somFormatted ? `, targeting an initial Serviceable Obtainable Market (SOM) of ${f.somFormatted}/yr` : ''}${f.samFormatted ? ` within a ${f.samFormatted}/yr reachable market` : ''}.`
    : '';
  const productSentence = f.proposedSolution
    ? `${plan.title} delivers: ${f.proposedSolution}`
    : f.coreProblem
      ? `${plan.title} delivers a focused V1 solution${f.formFactorLabel ? ` (${f.formFactorLabel})` : ''} built to solve ${f.coreProblem}.`
      : '';
  const hiringSentence =
    f.plannedHiresCount > 0
      ? `The 3-year employment roadmap schedules ${f.plannedHiresCount} planned hire(s) (${f.plannedHiresSummaries.map((h) => `${h.roleTitle} in ${h.targetQuarter}`).join(', ')}), budgeted with statutory ${isUK ? 'Employer NIC (13.8%) and Workplace Pension (3%)' : 'Employer PRSI (11.15%)'}.`
      : '';

  if (mode === 'IE_LEO_OFFICIAL_FORM') {
    return [
      {
        id: 'sec-1',
        sectionNumber: 1,
        title: 'Promoter background',
        assessorQuestionPrompt:
          'Relevant background, commercial and technical skills of the promoter(s) to execute this enterprise.',
        scoringWeightPercent: 15,
        wordLimit: 500,
        sourceModules: ['MOD_A_IDEATION', 'MOD_F_COFOUNDER_TEAM'],
        compiledResponseText: `${promoterIntro}${f.unfairAdvantage ? ` Domain advantage: ${f.unfairAdvantage}.` : ''}`,
      },
      {
        id: 'sec-2',
        sectionNumber: 2,
        title: 'Product & innovation',
        assessorQuestionPrompt:
          'Detail the product or service, how V1 works, and why customers choose it over existing alternatives.',
        scoringWeightPercent: 15,
        wordLimit: 500,
        sourceModules: ['MOD_D_PRODUCT_BUILD'],
        compiledResponseText: productSentence
          ? `${productSentence}${f.workPackagesCount > 0 ? ` Delivery is structured across ${f.workPackagesCount} work package(s) (${currencySymbol}${f.totalWorkPackagesCost.toLocaleString()}).` : ''}`
          : '',
      },
      {
        id: 'sec-3',
        sectionNumber: 3,
        title: 'Market & export',
        assessorQuestionPrompt:
          'Quantify TAM/SAM/SOM, export potential or import substitution, and zero displacement of local businesses.',
        scoringWeightPercent: 20,
        wordLimit: 500,
        sourceModules: ['MOD_A_IDEATION', 'MOD_B_MARKET'],
        compiledResponseText: marketSentence
          ? `${marketSentence} Market scope (${f.exportScopeLabel}) generates net commercial additionality without displacing local operators.`
          : '',
      },
      {
        id: 'sec-4',
        sectionNumber: 4,
        title: 'Customer evidence',
        assessorQuestionPrompt:
          'Verifiable evidence of willingness to pay from customer surveys, 1-on-1 interviews, and early sign-ups.',
        scoringWeightPercent: 15,
        wordLimit: 500,
        sourceModules: ['MOD_C_SURVEYS_FEEDBACK', 'MOD_H_REVENUE'],
        compiledResponseText: validationSentence
          ? `${validationSentence}${f.blendedAveragePriceNet > 0 ? ` Commercial pricing is set at ${currencySymbol}${f.blendedAveragePriceNet.toLocaleString()} net (${f.revenueModelVehicleLabel || 'direct pricing'}).` : ''}`
          : '',
      },
      {
        id: 'sec-5',
        sectionNumber: 5,
        title: 'Operations & risk',
        assessorQuestionPrompt:
          'Day-to-day operations, premises, 3-quote capital schedule, and key operational risk controls.',
        scoringWeightPercent: 10,
        wordLimit: 500,
        sourceModules: ['MOD_E_OPERATIONS', 'MOD_G_LAUNCHPAD'],
        compiledResponseText: f.hasModuleE
          ? `Operations run via ${f.premisesModeLabel || 'a lean setup'} (${currencySymbol}${f.monthlyPremisesCost.toLocaleString()}/mo) with ${f.equipmentItemsCount} capital item(s) (${currencySymbol}${f.totalEquipmentCapexExVat.toLocaleString()} ex-VAT) and ${f.riskItemsCount} tracked risk controls.`
          : '',
      },
      {
        id: 'sec-6',
        sectionNumber: 6,
        title: 'Jobs plan',
        assessorQuestionPrompt:
          'Net new sustainable jobs across Years 1–3 with salary benchmarks and Employer PRSI (11.15%).',
        scoringWeightPercent: 10,
        wordLimit: 300,
        sourceModules: ['MOD_F_COFOUNDER_TEAM', 'MOD_J_FINANCE'],
        compiledResponseText: hiringSentence,
      },
      {
        id: 'sec-7',
        sectionNumber: 7,
        title: 'Financials & grant ask',
        assessorQuestionPrompt:
          '36-month P&L, cashflow trough, exact grant use, and confirmed 50% founder match funding.',
        scoringWeightPercent: 15,
        wordLimit: 600,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING'],
        compiledResponseText: f.hasModuleJ
          ? `36-month financials model ${currencySymbol}${f.monthlyFixedOverheadsTotal.toLocaleString()}/mo in fixed overheads${f.year1ProjectedNetTurnover > 0 ? ` and ${currencySymbol}${f.year1ProjectedNetTurnover.toLocaleString()} in projected Year 1 net turnover (${f.year1TargetCustomers} customers)` : ''}.${f.skinInTheGameCash > 0 ? ` Founder match cash of ${currencySymbol}${f.skinInTheGameCash.toLocaleString()} (${f.skinInTheGamePercent}%) bridges in-arrears reimbursement.` : ''}`
          : '',
      },
    ];
  }

  if (mode === 'UK_INNOVATE_UK_9Q') {
    const qTitles: Array<[string, string, string[]]> = [
      ['Need or challenge', 'What business need or market failure does your project solve?', ['MOD_A_IDEATION', 'MOD_C_SURVEYS_FEEDBACK']],
      ['Approach & innovation', 'What technical step-change will you build and why does it beat incumbents?', ['MOD_B_MARKET', 'MOD_D_PRODUCT_BUILD']],
      ['Team & resources', 'Who is on the team and what roles, skills, and partners deliver the plan?', ['MOD_F_COFOUNDER_TEAM', 'MOD_G_LAUNCHPAD']],
      ['Market & route to market', 'Quantify TAM/SAM/SOM, beachhead customer, and route to market.', ['MOD_B_MARKET', 'MOD_I_MARKETING']],
      ['Project plan', 'Detail Work Packages (WP1..n), milestones, and deliverables.', ['MOD_D_PRODUCT_BUILD', 'MOD_E_OPERATIONS']],
      ['Risks', 'Identify technical, commercial, and operational risks and mitigations.', ['MOD_E_OPERATIONS']],
      ['Added value', 'Why is public funding needed to deliver faster or at greater scope?', ['MOD_K_GRANTS_FUNDING']],
      ['Impact', 'Economic, regional, and UK employment outcomes over 3 years.', ['MOD_F_COFOUNDER_TEAM', 'MOD_K_GRANTS_FUNDING']],
      ['Value for money', 'Justify project costs, labour, and capital depreciation.', ['MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING']],
    ];
    return qTitles.map(([title, prompt, mods], idx) => ({
      id: `sec-q${idx + 1}`,
      sectionNumber: idx + 1,
      title,
      assessorQuestionPrompt: prompt,
      scoringWeightPercent: 11,
      wordLimit: 400,
      sourceModules: mods,
      compiledResponseText:
        idx === 0
          ? [productSentence, validationSentence].filter(Boolean).join(' ')
          : idx === 1
            ? [productSentence, f.unfairAdvantage].filter(Boolean).join(' ')
            : idx === 2
              ? [promoterIntro, hiringSentence].filter(Boolean).join(' ')
              : idx === 3
                ? marketSentence
                : '',
    }));
  }

  if (mode === 'UK_START_UP_LOANS_WORKBOOK') {
    return [
      {
        id: 'sec-sul-1',
        sectionNumber: 1,
        title: 'The business',
        assessorQuestionPrompt: 'What the business does, legal setup, and founder experience.',
        scoringWeightPercent: 25,
        wordLimit: 500,
        sourceModules: ['MOD_A_IDEATION', 'MOD_F_COFOUNDER_TEAM', 'MOD_G_LAUNCHPAD'],
        compiledResponseText: [promoterIntro, productSentence].filter(Boolean).join(' '),
      },
      {
        id: 'sec-sul-2',
        sectionNumber: 2,
        title: 'Your market',
        assessorQuestionPrompt: 'Customer validation, pricing tiers, and first 10 customers.',
        scoringWeightPercent: 25,
        wordLimit: 500,
        sourceModules: ['MOD_B_MARKET', 'MOD_C_SURVEYS_FEEDBACK', 'MOD_H_REVENUE'],
        compiledResponseText: [marketSentence, validationSentence].filter(Boolean).join(' '),
      },
      {
        id: 'sec-sul-3',
        sectionNumber: 3,
        title: 'Personal survival budget',
        assessorQuestionPrompt: 'Household income and survival drawings proving loan affordability.',
        scoringWeightPercent: 25,
        wordLimit: 450,
        sourceModules: ['MOD_F_COFOUNDER_TEAM'],
        compiledResponseText:
          f.monthlyNetSurvivalBurnTotal > 0
            ? `Personal Survival Budget requires ${currencySymbol}${f.monthlyNetSurvivalBurnTotal.toLocaleString()}/mo in net founder drawings.`
            : '',
      },
      {
        id: 'sec-sul-4',
        sectionNumber: 4,
        title: '12-month cashflow',
        assessorQuestionPrompt: 'Monthly cashflow and loan repayment serviceability.',
        scoringWeightPercent: 25,
        wordLimit: 500,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE'],
        compiledResponseText: f.hasModuleJ
          ? `Fixed overheads of ${currencySymbol}${f.monthlyFixedOverheadsTotal.toLocaleString()}/mo against ${currencySymbol}${f.year1ProjectedNetTurnover.toLocaleString()} Year 1 net turnover.`
          : '',
      },
    ];
  }

  if (mode === 'INVESTOR_SEIS_EIS_EII_PACK') {
    const inv: Array<[string, string, string[], string]> = [
      ['Problem', 'Urgent customer problem and cost of inaction.', ['MOD_A_IDEATION', 'MOD_C_SURVEYS_FEEDBACK'], f.coreProblem || ''],
      ['Solution', 'Product architecture and defensible moat.', ['MOD_D_PRODUCT_BUILD'], productSentence],
      ['Market', 'TAM/SAM/SOM and beachhead expansion.', ['MOD_B_MARKET'], marketSentence],
      ['Traction', 'Survey proof, interviews, waitlist, and early revenue.', ['MOD_C_SURVEYS_FEEDBACK', 'MOD_H_REVENUE'], validationSentence],
      ['Team', 'Founder track record, roles, and key hires.', ['MOD_F_COFOUNDER_TEAM'], [promoterIntro, hiringSentence].filter(Boolean).join(' ')],
      ['Use of funds', '18–24 month deployment and milestones.', ['MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING'], ''],
      ['Tax relief', 'Qualifying trade & Risk-to-Capital condition (EII / SEIS / EIS).', ['MOD_G_LAUNCHPAD', 'MOD_K_GRANTS_FUNDING'], ''],
    ];
    return inv.map(([title, prompt, mods, body], idx) => ({
      id: `sec-inv-${idx + 1}`,
      sectionNumber: idx + 1,
      title,
      assessorQuestionPrompt: prompt,
      scoringWeightPercent: 14,
      wordLimit: 450,
      sourceModules: mods,
      compiledResponseText: body,
    }));
  }

  // STANDARD_COMMERCIAL_PLAN or OTHER
  const std: Array<[string, string, string[], string]> = [
    ['Summary', 'Plain-English overview of the business, customers, and goals.', ['MOD_A_IDEATION'], [promoterIntro, productSentence].filter(Boolean).join(' ')],
    ['Customers & market', 'Target buyers, competitors, and proof of demand.', ['MOD_B_MARKET', 'MOD_C_SURVEYS_FEEDBACK'], [marketSentence, validationSentence].filter(Boolean).join(' ')],
    ['Product & operations', 'How you deliver, suppliers, premises, and cover.', ['MOD_D_PRODUCT_BUILD', 'MOD_E_OPERATIONS'], productSentence],
    ['Pricing & financials', 'Unit economics, breakeven, and 3-year forecast.', ['MOD_H_REVENUE', 'MOD_J_FINANCE'], f.blendedAveragePriceNet > 0 ? `Net price ${currencySymbol}${f.blendedAveragePriceNet.toLocaleString()} with ${f.year1TargetCustomers} Year 1 target customers.` : ''],
    ['Risks & next steps', 'Key risks, insurance, and immediate 90-day milestones.', ['MOD_E_OPERATIONS', 'MOD_G_LAUNCHPAD'], ''],
  ];
  return std.map(([title, prompt, mods, body], idx) => ({
    id: `sec-std-${idx + 1}`,
    sectionNumber: idx + 1,
    title,
    assessorQuestionPrompt: prompt,
    scoringWeightPercent: 20,
    wordLimit: 450,
    sourceModules: mods,
    compiledResponseText: body,
  }));
}

function computeDeterministicAudit(
  plan: ActiveStartupPlan,
  compilerMode: ModuleLCompilerModeType,
  isUK: boolean,
  currencySymbol: string
): { items: ModuleLContradictionAuditItem[]; score: number } {
  const f = extractMasterDocumentVerifiedFacts(plan);
  const eqItems = plan.moduleEData?.premisesAndEquipment?.equipmentItems || [];

  const hasPricing = f.pricingTiersCount > 0 || f.blendedAveragePriceNet > 0;
  const hasValidation = f.realSurveyResponses > 0 || f.interviewsCount > 0;

  const items: ModuleLContradictionAuditItem[] = [
    {
      id: 'audit-pricing-wtp',
      category: 'PRICING_VS_VALIDATION',
      title:
        hasPricing && hasValidation
          ? `Customer evidence from ${f.realSurveyResponses} survey answers & ${f.interviewsCount} chats anchors ${currencySymbol}${f.blendedAveragePriceNet} price.`
          : hasPricing
            ? `Pricing is set at ${currencySymbol}${f.blendedAveragePriceNet}, but Surveys has 0 responses yet.`
            : 'Pricing and survey willingness-to-pay both need numbers.',
      status: hasPricing && hasValidation ? 'PASSED' : 'WARNING',
      detail: 'Pricing · Surveys',
      assessorImpact: 'Assessors check primary evidence before accepting Year 1 revenue.',
      targetModuleCode: hasPricing ? 'MOD_C_SURVEYS_FEEDBACK' : 'MOD_H_REVENUE',
      targetStep: 1,
    },
    {
      id: 'audit-payroll-taxes',
      category: 'PAYROLL_VS_HEADCOUNT',
      title: Boolean(plan.moduleJData?.step1OverheadsTax || plan.moduleJData?.step4Statements)
        ? `Headcount (${f.plannedHiresCount} hires) matches ${isUK ? 'Employer NIC & Pension' : 'Employer PRSI (11.15%)'} in Finance.`
        : 'Financials need your 3-year overheads and payroll numbers.',
      status: Boolean(plan.moduleJData?.step1OverheadsTax || plan.moduleJData?.step4Statements)
        ? 'PASSED'
        : 'WARNING',
      detail: 'Jobs plan · Finance',
      assessorImpact: 'Panels recalculate statutory payroll taxes immediately.',
      targetModuleCode: 'MOD_J_FINANCE',
      targetStep: 1,
    },
    {
      id: 'audit-arrears-trough',
      category: 'CASHFLOW_VS_CAPITAL_STACK',
      title:
        f.totalGrantsAllocated > 0 && !f.isAssessorLiquidityCompliant && !f.bridgeStrategyLabel
          ? `Grants (${currencySymbol}${f.totalGrantsAllocated.toLocaleString()}) pay 8–12 weeks in arrears with no cash bridge set.`
          : f.hasModuleJ
            ? 'Working-capital cashflow buffer covers reimbursement timing.'
            : 'Cashflow trough and grant bridge not yet confirmed.',
      status:
        f.totalGrantsAllocated > 0 && !f.isAssessorLiquidityCompliant && !f.bridgeStrategyLabel
          ? 'CRITICAL'
          : f.hasModuleJ
            ? 'PASSED'
            : 'WARNING',
      detail: 'Finance · Grants',
      assessorImpact: 'Grants reimburse paid invoices in arrears.',
      targetModuleCode: 'MOD_K_GRANTS_FUNDING',
      targetStep: 3,
    },
    {
      id: 'audit-quotes',
      category: 'PROCUREMENT_ELIGIBILITY',
      title: (() => {
        const unquoted =
          !isUK &&
          eqItems.some(
            (it) =>
              (Number(it.totalCostExVat) || 0) >= 1000 &&
              (it.fundingSource === 'GRANT_50_MATCH' ||
                it.fundingSource === 'GRANT_CO_FUNDED') &&
              !it.isMobileOrLaptopIneligibleForLeoGrant &&
              !it.isFlaggedLaptopOrMobileAsset &&
              it.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE' &&
              it.quoteComplianceStatus !== 'HAVE_3_WRITTEN_QUOTES' &&
              it.quoteComplianceStatus !== 'ALREADY_OWNED_EXEMPT'
          );
        if (unquoted) return 'Grant-funded capital items ≥ €1,000 need 3 written supplier quotes.';
        if (f.hasModuleD || f.hasModuleE) return 'Product & equipment scope cleanly costed.';
        return 'Supplier quotes for capital items not attached yet.';
      })(),
      status:
        !isUK &&
        eqItems.some(
          (it) =>
            (Number(it.totalCostExVat) || 0) >= 1000 &&
            (it.fundingSource === 'GRANT_50_MATCH' ||
              it.fundingSource === 'GRANT_CO_FUNDED') &&
            !it.isMobileOrLaptopIneligibleForLeoGrant &&
            !it.isFlaggedLaptopOrMobileAsset &&
            it.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE' &&
            it.quoteComplianceStatus !== 'HAVE_3_WRITTEN_QUOTES' &&
            it.quoteComplianceStatus !== 'ALREADY_OWNED_EXEMPT'
        )
          ? 'CRITICAL'
          : f.hasModuleD || f.hasModuleE
            ? 'PASSED'
            : 'WARNING',
      detail: 'Appendix C · Operations',
      assessorImpact: 'LEO vouching requires 3 independent quotes for items ≥ €1,000.',
      targetModuleCode: 'MOD_E_OPERATIONS',
      targetStep: 2,
    },
    {
      id: 'audit-corporate',
      category: 'STATUTORY_AND_IP',
      title:
        f.legalEntityStructureLabel && f.hasDedicatedIban
          ? 'Company registration, business bank account & tax setup confirmed.'
          : 'Tax clearance and company registration status not yet confirmed.',
      status:
        f.legalEntityStructureLabel && f.hasDedicatedIban ? 'PASSED' : 'WARNING',
      detail: 'Appendix F · Set up',
      assessorImpact: 'Tax clearance and business IBAN are required before drawdown.',
      targetModuleCode: 'MOD_G_LAUNCHPAD',
      targetStep: 1,
    },
    {
      id: 'audit-export',
      category: 'EXPORT_AND_DISPLACEMENT',
      title:
        (compilerMode === 'IE_LEO_OFFICIAL_FORM' || compilerMode === 'UK_INNOVATE_UK_9Q') &&
        plan.exportPotential === 'DOMESTIC_ONLY' &&
        (plan.targetMarketsArray || []).length <= 1
          ? `Plan is set to local-only, which clashes with ${isUK ? 'Innovate UK scalable innovation' : 'LEO export / non-displacement'} rules.`
          : f.beachheadSegment
            ? `Beachhead market (${f.beachheadSegment}) and reach (${f.exportScopeLabel}) defined.`
            : 'Target customer segment and export reach need completion in Market.',
      status:
        (compilerMode === 'IE_LEO_OFFICIAL_FORM' || compilerMode === 'UK_INNOVATE_UK_9Q') &&
        plan.exportPotential === 'DOMESTIC_ONLY' &&
        (plan.targetMarketsArray || []).length <= 1
          ? 'CRITICAL'
          : f.beachheadSegment
            ? 'PASSED'
            : 'WARNING',
      detail: 'Market · Idea',
      assessorImpact: 'Grant agencies fund net new trade rather than local displacement.',
      targetModuleCode: 'MOD_B_MARKET',
      targetStep: 1,
    },
  ];

  const crit = items.filter((i) => i.status === 'CRITICAL').length;
  const warn = items.filter((i) => i.status === 'WARNING').length;
  const score = Math.max(30, Math.min(98, 96 - crit * 20 - warn * 8));
  return { items, score };
}

function buildDefaultAppendices(plan: ActiveStartupPlan): ModuleLAppendixBinderItem[] {
  const f = extractMasterDocumentVerifiedFacts(plan);
  const hasFinance = Boolean(
    plan.moduleJData?.step1OverheadsTax || plan.moduleJData?.step4Statements
  );
  const hasProduct = Boolean(
    plan.moduleDData?.productVehicle ||
      plan.moduleDData?.buildVsBuy ||
      plan.moduleDData?.workPackagesAndFlow
  );
  const eqItemsForQuotes =
    plan.moduleEData?.premisesAndEquipment?.equipmentItems || [];
  const missingQuoteItemsCount = eqItemsForQuotes.filter(
    (it) =>
      (Number(it.totalCostExVat) || 0) >= 1000 &&
      (it.fundingSource === 'GRANT_50_MATCH' ||
        it.fundingSource === 'GRANT_CO_FUNDED') &&
      !it.isMobileOrLaptopIneligibleForLeoGrant &&
      !it.isFlaggedLaptopOrMobileAsset &&
      it.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE' &&
      it.quoteComplianceStatus !== 'HAVE_3_WRITTEN_QUOTES' &&
      it.quoteComplianceStatus !== 'ALREADY_OWNED_EXEMPT'
  ).length;
  const hasQuotes =
    Boolean(plan.moduleEData?.premisesAndEquipment) &&
    missingQuoteItemsCount === 0;
  const hasTeam = Boolean(f.teamMembersCount > 0 || plan.moduleFData?.step2RoleMatrixData);
  const hasSurveys = f.realSurveyResponses > 0 || f.interviewsCount > 0;
  const hasCorp = Boolean(f.legalEntityStructureLabel && f.hasDedicatedIban);

  return [
    {
      code: 'APPENDIX_A',
      title: 'Financial projections',
      included: true,
      readinessStatus: hasFinance ? 'VERIFIED_READY' : 'PARTIAL_DATA',
      sourceModuleCode: 'MOD_J_FINANCE',
      signOffNote: hasFinance ? '36-month forecast ready' : 'Waiting on Finance',
    },
    {
      code: 'APPENDIX_B',
      title: 'Product & work plan',
      included: true,
      readinessStatus: hasProduct ? 'VERIFIED_READY' : 'PARTIAL_DATA',
      sourceModuleCode: 'MOD_D_PRODUCT_BUILD',
      signOffNote: hasProduct
        ? `${f.workPackagesCount || 4} work packages ready`
        : 'Waiting on Product',
    },
    {
      code: 'APPENDIX_C',
      title: 'Supplier quotes',
      included: true,
      readinessStatus: hasQuotes ? 'VERIFIED_READY' : 'PARTIAL_DATA',
      sourceModuleCode: 'MOD_E_OPERATIONS',
      signOffNote: hasQuotes ? '3 quotes verified' : 'Need 3 quotes for items ≥ €1k',
    },
    {
      code: 'APPENDIX_D',
      title: 'Founder CVs',
      included: true,
      readinessStatus: hasTeam ? 'VERIFIED_READY' : 'PARTIAL_DATA',
      sourceModuleCode: 'MOD_F_COFOUNDER_TEAM',
      signOffNote: hasTeam ? `${Math.max(1, f.teamMembersCount)} attached` : 'Add in Team',
    },
    {
      code: 'APPENDIX_E',
      title: 'Survey evidence',
      included: true,
      readinessStatus: hasSurveys ? 'VERIFIED_READY' : 'MISSING_ACTION_REQUIRED',
      sourceModuleCode: 'MOD_C_SURVEYS_FEEDBACK',
      signOffNote: hasSurveys
        ? `Auto · ${f.realSurveyResponses} answers, ${f.interviewsCount} chats`
        : 'Run survey in Module C',
    },
    {
      code: 'APPENDIX_F',
      title: 'Tax clearance & company reg',
      included: true,
      readinessStatus: hasCorp ? 'VERIFIED_READY' : 'MISSING_ACTION_REQUIRED',
      sourceModuleCode: 'MOD_G_LAUNCHPAD',
      signOffNote: hasCorp ? 'Confirmed' : 'Missing · Upload or confirm',
    },
  ];
}

function ScoreRing140({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const size = 140;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - clamped / 100);
  const color = clamped >= 75 ? '#047857' : clamped >= 50 ? '#b45309' : '#b91c1c';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e8eae8"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c.toFixed(2)}
          strokeDashoffset={off.toFixed(2)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-3xl font-semibold tracking-tight text-slate-900">
          {clamped}
        </span>
        <span className="mt-0.5 text-xs text-slate-500">out of 100</span>
      </div>
    </div>
  );
}

export function FocusModuleLView({
  plan,
  selectedCountry,
  founderName,
  founderEmail,
  whiteLabelEnabled = false,
  isVaultReadonly,
  stepIndex,
  onStepChange,
  onSaveStep1Mode,
  onSaveStep2Audit,
  onSaveStep3Compiler,
  onSaveStep4Appendices,
  onSaveStep5Brief,
  onNavigateToModule,
  onOpenMasterDocument,
  onOpenBusinessPlanStudio,
  onOpenGrantCenter,
  onOpenAskSidekick,
}: FocusModuleLViewProps) {
  const isUK = selectedCountry === 'GB';
  const currencySymbol = isUK ? '£' : selectedCountry === 'US' ? '$' : '€';

  const savedStep1 = plan.moduleLData?.step1Mode;
  const defaultMode: ModuleLCompilerModeType =
    savedStep1?.compilerMode ||
    (selectedCountry === 'IE'
      ? 'IE_LEO_OFFICIAL_FORM'
      : selectedCountry === 'GB'
        ? 'UK_INNOVATE_UK_9Q'
        : 'STANDARD_COMMERCIAL_PLAN');

  // Step 0: Reader Wizard State
  const [readerQ, setReaderQ] = useState(0);
  const [compilerMode, setCompilerMode] = useState<ModuleLCompilerModeType>(defaultMode);
  const [otherReaderText, setOtherReaderText] = useState(
    savedStep1?.otherCompilerModeText || ''
  );
  const [submissionWindow, setSubmissionWindow] = useState<ModuleLSubmissionWindowType>(
    savedStep1?.submissionWindow || 'NEXT_30_TO_60_DAYS'
  );
  const [otherWindowText, setOtherWindowText] = useState(
    savedStep1?.otherSubmissionWindowText || ''
  );
  const [narrativeTone, setNarrativeTone] = useState<ModuleLNarrativeToneType>(
    savedStep1?.narrativeTone || 'EVIDENCE_LED_ASSESSOR'
  );
  const [otherToneText, setOtherToneText] = useState(
    savedStep1?.otherNarrativeToneText || ''
  );
  const [agencyName, setAgencyName] = useState(
    savedStep1?.targetAgencyOrCommitteeName ||
      (isUK ? 'Innovate UK / British Business Bank' : 'Local Enterprise Office (LEO)')
  );
  const [askAmount, setAskAmount] = useState<number>(
    savedStep1?.targetFundingAskAmount || 25000
  );

  // Step 1: Write 3-Pane State
  const computedSectionsForActiveMode = useMemo(
    () => buildSectionsForMode(plan, compilerMode, isUK, currencySymbol),
    [plan, compilerMode, isUK, currencySymbol]
  );

  const [sections, setSections] = useState<ModuleLCompiledSectionItem[]>(() => {
    const saved = plan.moduleLData?.step3Compiler;
    if (
      saved &&
      saved.modeCompiledFor === defaultMode &&
      Array.isArray(saved.sections) &&
      saved.sections.length > 0
    ) {
      return saved.sections;
    }
    return computedSectionsForActiveMode;
  });
  const [activeSecIdx, setActiveSecIdx] = useState(0);
  const [mobileWritePane, setMobileWritePane] = useState<'outline' | 'doc' | 'sources'>('doc');
  const [isDraftingSec, setIsDraftingSec] = useState(false);
  const [isDraftingAll, setIsDraftingAll] = useState(false);
  const [sectionAskInput, setSectionAskInput] = useState('');

  // Step 2: Audit State
  const deterministicAudit = useMemo(
    () => computeDeterministicAudit(plan, compilerMode, isUK, currencySymbol),
    [plan, compilerMode, isUK, currencySymbol]
  );
  const [auditItems, setAuditItems] = useState<ModuleLContradictionAuditItem[]>(
    plan.moduleLData?.step2Audit?.auditItems?.length
      ? plan.moduleLData.step2Audit.auditItems
      : deterministicAudit.items
  );
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>(
    plan.moduleLData?.step2Audit?.acknowledgedItemIds || []
  );
  const [auditScoreBase, setAuditScoreBase] = useState<number>(
    plan.moduleLData?.step2Audit?.overallAuditScore ?? deterministicAudit.score
  );
  const [isRunningAudit, setIsRunningAudit] = useState(false);

  // Step 3: Appendices State
  const computedAppendices = useMemo(() => buildDefaultAppendices(plan), [plan]);
  const [appendices, setAppendices] = useState<ModuleLAppendixBinderItem[]>(
    plan.moduleLData?.step4Appendices?.appendices?.length
      ? plan.moduleLData.step4Appendices.appendices
      : computedAppendices
  );
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

  // Step 4: Export State
  const [exportFormat, setExportFormat] = useState<'PDF' | 'WORD' | 'DOSSIER'>('PDF');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const facts = useMemo(() => extractMasterDocumentVerifiedFacts(plan), [plan]);

  function flashToast(msg: string) {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3200);
  }

  function handleSwitchCompilerMode(nextMode: ModuleLCompilerModeType) {
    setCompilerMode(nextMode);
    const fresh = buildSectionsForMode(plan, nextMode, isUK, currencySymbol);
    setSections(fresh);
    setActiveSecIdx(0);
  }

  async function persistReaderStepAndGoWrite() {
    const readerMeta =
      READER_OPTIONS.find((r) => r.mode === compilerMode) || READER_OPTIONS[0];
    const step1Payload: ModuleLStep1ModeSavedData = {
      compilerMode,
      otherCompilerModeText: compilerMode === 'OTHER' ? otherReaderText : undefined,
      narrativeTone,
      otherNarrativeToneText: narrativeTone === 'OTHER' ? otherToneText : undefined,
      submissionObjective: readerMeta.defaultObjective,
      submissionWindow,
      otherSubmissionWindowText:
        submissionWindow === 'OTHER' ? otherWindowText : undefined,
      targetAgencyOrCommitteeName: agencyName,
      targetFundingAskAmount: askAmount,
      includeAppendicesBinder: true,
      strictWordCountEnforcement: true,
      compilerMandateNotes: `Prepared for ${readerMeta.label} (${agencyName}).`,
      lastSavedAt: new Date().toISOString(),
    };
    if (!isVaultReadonly) {
      await onSaveStep1Mode(step1Payload, 25);
    }
    onStepChange(1);
  }

  async function saveSectionsState(nextSections: ModuleLCompiledSectionItem[]) {
    setSections(nextSections);
    if (isVaultReadonly) return;
    const written = nextSections.filter(
      (s) => (s.compiledResponseText || '').trim().length > 20
    ).length;
    const pct = Math.min(80, 25 + Math.round((written / Math.max(1, nextSections.length)) * 50));
    await onSaveStep3Compiler(
      {
        modeCompiledFor: compilerMode,
        sections: nextSections,
        executiveHookStatement:
          plan.oneLinerSummary || facts.proposedSolution || plan.title,
        lastSavedAt: new Date().toISOString(),
      },
      pct
    );
  }

  async function handleDraftSectionFromAnswers(sec: ModuleLCompiledSectionItem) {
    if (isVaultReadonly || isDraftingSec) return;
    setIsDraftingSec(true);
    try {
      const planContextSummary = buildGroundedPlanFactPackString(
        plan,
        plan.oneLinerSummary || plan.title
      );
      const res = await generateModuleLStep3SectionAction({
        planId: plan.id,
        planTitle: plan.title,
        hqCountryCode: selectedCountry,
        baseCurrency: plan.baseCurrency || (isUK ? 'GBP' : 'EUR'),
        compilerMode,
        industryCategory: plan.industryCategory,
        sectionNumber: sec.sectionNumber,
        sectionTitle: sec.title,
        assessorPrompt: sec.assessorQuestionPrompt,
        scoringWeightPercent: sec.scoringWeightPercent,
        wordLimit: sec.wordLimit,
        sourceModules: sec.sourceModules,
        currentResponseText: sec.compiledResponseText || '',
        planContextSummary,
      });
      if (res.compiledResponseText) {
        const next = sections.map((s) =>
          s.id === sec.id
            ? { ...s, compiledResponseText: res.compiledResponseText, isCustomEdited: true }
            : s
        );
        await saveSectionsState(next);
        flashToast('Drafted from your answers');
      }
    } finally {
      setIsDraftingSec(false);
    }
  }

  async function handleDraftAllSections() {
    if (isVaultReadonly || isDraftingAll) return;
    setIsDraftingAll(true);
    try {
      const planContextSummary = buildGroundedPlanFactPackString(
        plan,
        plan.oneLinerSummary || plan.title
      );
      const res = await generateModuleLStep3BatchAction({
        planId: plan.id,
        planTitle: plan.title,
        hqCountryCode: selectedCountry,
        baseCurrency: plan.baseCurrency || (isUK ? 'GBP' : 'EUR'),
        compilerMode,
        industryCategory: plan.industryCategory,
        planContextSummary,
        sections: sections.map((s) => ({
          sectionNumber: s.sectionNumber,
          title: s.title,
          assessorPrompt: s.assessorQuestionPrompt,
          scoringWeightPercent: s.scoringWeightPercent,
          wordLimit: s.wordLimit,
          currentResponseText: s.compiledResponseText || '',
        })),
      });
      if (res.compiledSections?.length) {
        const byNum = new Map(res.compiledSections.map((x) => [x.sectionNumber, x]));
        const next = sections.map((s) => {
          const hit = byNum.get(s.sectionNumber);
          return hit?.compiledResponseText
            ? { ...s, compiledResponseText: hit.compiledResponseText, isCustomEdited: true }
            : s;
        });
        await saveSectionsState(next);
        flashToast('Drafted all sections from your answers');
      }
    } finally {
      setIsDraftingAll(false);
    }
  }

  function handleTightenOrPlainText(sec: ModuleLCompiledSectionItem, kind: 'shorter' | 'plainer') {
    const raw = (sec.compiledResponseText || '').trim();
    if (!raw) return;
    let transformed = raw;
    if (kind === 'plainer') {
      transformed = raw
        .replace(/\butilize\b/gi, 'use')
        .replace(/\bleverage\b/gi, 'use')
        .replace(/\bsubstantiate\b/gi, 'prove')
        .replace(/\bremuneration\b/gi, 'pay')
        .replace(/\bprocurement\b/gi, 'buying')
        .replace(/\bincumbent alternatives\b/gi, 'current options')
        .replace(/\bcommercial additionality\b/gi, 'new revenue');
    } else {
      const sentences = raw.split(/(?<=[.!?])\s+/).filter(Boolean);
      if (sentences.length > 2) {
        transformed = sentences.slice(0, Math.max(2, Math.ceil(sentences.length * 0.75))).join(' ');
      }
    }
    const next = sections.map((s) =>
      s.id === sec.id ? { ...s, compiledResponseText: transformed, isCustomEdited: true } : s
    );
    void saveSectionsState(next);
    flashToast(kind === 'shorter' ? 'Shortened section' : 'Simplified into plain English');
  }

  async function handleRerunAudit() {
    setIsRunningAudit(true);
    try {
      const res = await generateModuleLStep2AuditAction({
        planId: plan.id,
        planTitle: plan.title,
        hqCountryCode: selectedCountry,
        baseCurrency: plan.baseCurrency || (isUK ? 'GBP' : 'EUR'),
        compilerMode,
        industryCategory: plan.industryCategory,
        targetFundingAskAmount: askAmount,
        moduleAExportPotential: facts.exportScopeLabel,
        moduleBSegments: facts.beachheadSegment || 'Not yet modeled',
        moduleCSurveySummary: `${facts.realSurveyResponses} survey responses, ${facts.interviewsCount} interviews`,
        moduleDPricingAndQuotes: `${facts.workPackagesCount} work packages`,
        moduleEOperationsEquipment: `${facts.equipmentItemsCount} equipment items`,
        moduleFTeamAndHeadcount: `${facts.teamMembersCount} founders, ${facts.plannedHiresCount} hires`,
        moduleGLaunchpadSetup: `${facts.opsReadinessPercent}% ready`,
        moduleHRevenueAndPricing: `${currencySymbol}${facts.blendedAveragePriceNet} net price`,
        moduleJFinanceAndCashflow: `${currencySymbol}${facts.monthlyFixedOverheadsTotal}/mo overheads`,
        moduleKFundingStackAndBuffer: `${currencySymbol}${facts.skinInTheGameCash} match cash`,
      });
      const nextItems =
        res.auditItems && res.auditItems.length > 0
          ? res.auditItems
          : deterministicAudit.items;
      const nextScore =
        typeof res.overallAuditScore === 'number' && res.overallAuditScore > 0
          ? res.overallAuditScore
          : deterministicAudit.score;
      setAuditItems(nextItems);
      setAuditScoreBase(nextScore);
      if (!isVaultReadonly) {
        await onSaveStep2Audit(
          {
            overallAuditScore: nextScore,
            auditItems: nextItems,
            acknowledgedItemIds: acknowledgedIds,
            preFlightDefenseSummary: res.preFlightDefenseSummary || '',
            lastAuditedAt: new Date().toISOString(),
          },
          60
        );
      }
      flashToast('Pre-flight audit updated');
    } finally {
      setIsRunningAudit(false);
    }
  }

  async function handleToggleAcknowledgeAudit(id: string) {
    const nextAck = acknowledgedIds.includes(id)
      ? acknowledgedIds.filter((x) => x !== id)
      : [...acknowledgedIds, id];
    setAcknowledgedIds(nextAck);
    if (!isVaultReadonly) {
      await onSaveStep2Audit(
        {
          overallAuditScore: Math.min(99, auditScoreBase + nextAck.length * 4),
          auditItems,
          acknowledgedItemIds: nextAck,
          preFlightDefenseSummary:
            plan.moduleLData?.step2Audit?.preFlightDefenseSummary || '',
          lastAuditedAt: new Date().toISOString(),
        },
        65
      );
    }
  }

  async function handleMarkAppendixVerified(code: ModuleLAppendixBinderItem['code'], note: string) {
    const next = appendices.map((a) =>
      a.code === code
        ? { ...a, readinessStatus: 'VERIFIED_READY' as const, signOffNote: note }
        : a
    );
    setAppendices(next);
    if (!isVaultReadonly) {
      await onSaveStep4Appendices(
        {
          appendices: next,
          declarationConfirmed: true,
          signatoryName: founderName,
          signatoryTitle: 'Founder',
        },
        85
      );
    }
    flashToast(`${code.replace('APPENDIX_', 'Appendix ')} marked ready`);
  }

  async function handleDownloadExport() {
    const readerLabel =
      READER_OPTIONS.find((r) => r.mode === compilerMode)?.label || 'Business Plan';
    const effectiveAuditScore = Math.min(99, auditScoreBase + acknowledgedIds.length * 4);
    const briefData: ModuleLBriefExportData = {
      planTitle: plan.title,
      founderName,
      industryCategory: plan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: plan.baseCurrency || (isUK ? 'GBP' : 'EUR'),
      step1Mode: {
        compilerMode,
        otherCompilerModeText: otherReaderText,
        narrativeTone,
        submissionObjective: 'NON_DILUTIVE_CAPITAL_GRANT',
        submissionWindow,
        targetAgencyOrCommitteeName: agencyName,
        targetFundingAskAmount: askAmount,
        includeAppendicesBinder: true,
        strictWordCountEnforcement: true,
        compilerMandateNotes: '',
      },
      step2Audit: {
        overallAuditScore: effectiveAuditScore,
        auditItems,
        acknowledgedItemIds: acknowledgedIds,
        preFlightDefenseSummary: '',
      },
      step3Compiler: {
        modeCompiledFor: compilerMode,
        sections,
        executiveHookStatement: plan.oneLinerSummary || plan.title,
      },
      step4Appendices: {
        appendices,
        declarationConfirmed: true,
        signatoryName: founderName,
        signatoryTitle: 'Founder',
      },
      step5Brief: {
        executiveDossierSummary: `${plan.title} — ${readerLabel} submission dossier.`,
        committeeReadinessScore: effectiveAuditScore,
        finalSubmissionChecklist: [
          'Narrative sections compiled from verified plan data',
          'Pre-flight contradiction audit reviewed',
          'Appendices A–F attached',
        ],
      },
      whiteLabelEnabled,
    };

    if (!isVaultReadonly && briefData.step5Brief) {
      await onSaveStep5Brief(briefData.step5Brief, 100);
    }

    const html = buildModuleLStandaloneHtmlDocument(briefData);
    const safeSlug =
      plan.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'startup-plan';

    if (exportFormat === 'PDF') {
      const w = window.open('', '_blank', 'width=960,height=820');
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
        w.focus();
        setTimeout(() => w.print(), 250);
        return;
      }
    }

    if (exportFormat === 'WORD') {
      const safeWordTitle = (plan.title || 'Business Plan')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${safeWordTitle}</title></head><body>${html}</body></html>`;
      const blob = new Blob([wordHtml], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeSlug}-business-plan.doc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      flashToast(`Downloaded ${safeSlug}-business-plan.doc`);
      return;
    }

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}-official-dossier.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    flashToast(`Downloaded ${safeSlug}-official-dossier.html`);
  }

  async function handleCopyShareSummary() {
    const body = sections
      .map((s) => `## ${s.sectionNumber}. ${s.title}\n\n${s.compiledResponseText || '(Draft pending)'}`)
      .join('\n\n');
    const md = `# ${plan.title} — Business Plan\nPrepared by ${founderName}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(md);
      flashToast('Full plan Markdown copied to share with your mentor');
    } catch {
      flashToast('Could not copy to clipboard');
    }
  }

  // Derived counters
  const activeReaderMeta =
    READER_OPTIONS.find((r) => r.mode === compilerMode) || READER_OPTIONS[0];
  const sectionsWrittenCount = sections.filter(
    (s) => (s.compiledResponseText || '').trim().split(/\s+/).filter(Boolean).length >= 15
  ).length;
  const appendicesReadyCount = appendices.filter(
    (a) => a.readinessStatus === 'VERIFIED_READY'
  ).length;
  const effectiveAuditScore = Math.min(99, auditScoreBase + acknowledgedIds.length * 4);

  /* =========================================================
     STEP 0: READER
     ========================================================= */
  if (stepIndex === 0) {
    const isLastQ = readerQ === 2;
    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="flex flex-col overflow-y-auto px-6 pb-20 pt-8 sm:px-14 sm:pt-12 scroll-thin">
          <div className="mb-8 flex items-center justify-between text-sm text-slate-500">
            <span>
              <span className="num">{readerQ + 1}</span> of <span className="num">3</span>
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={onOpenMasterDocument}
                className="rounded-lg border border-line px-2.5 py-1 font-medium text-slate-600 hover:bg-surface"
              >
                Master Doc
              </button>
              <button
                type="button"
                onClick={onOpenBusinessPlanStudio}
                className="rounded-lg border border-line px-2.5 py-1 font-medium text-slate-600 hover:bg-surface"
              >
                Multi-Version Studio
              </button>
            </div>
          </div>

          <div className="q flex-1">
            {readerQ === 0 && (
              <>
                <FocusHeading
                  title="Who will read this plan?"
                  subtitle="We’ll shape every section for them."
                />
                <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {READER_OPTIONS.map((r) => {
                    const IconComp = r.icon;
                    const active = compilerMode === r.mode;
                    const muted = r.mutedForCountry?.(selectedCountry);
                    return (
                      <button
                        key={r.mode}
                        type="button"
                        disabled={Boolean(muted && !active)}
                        title={
                          muted && !active
                            ? 'Available for UK-headquartered ventures'
                            : undefined
                        }
                        onClick={() => {
                          if (muted && !active) return;
                          handleSwitchCompilerMode(r.mode);
                        }}
                        className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-emerald-700 bg-emerald-50'
                            : muted
                              ? 'cursor-not-allowed border-line bg-slate-50 opacity-55'
                              : 'border-line hover:bg-surface'
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            active ? 'bg-white text-emerald-700' : 'bg-surface text-slate-500'
                          }`}
                        >
                          <IconComp className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="block truncate text-[15px] font-medium text-slate-900">
                              {r.label}
                            </span>
                            {muted && !active ? (
                              <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                {selectedCountry === 'IE' ? 'UK HQ only' : 'IE HQ only'}
                              </span>
                            ) : null}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {r.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {compilerMode === 'OTHER' && (
                  <input
                    type="text"
                    value={otherReaderText}
                    onChange={(e) => setOtherReaderText(e.target.value)}
                    placeholder="Who is it for? (e.g. Accelerator, landlord, enterprise tender…)"
                    className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-[15px]"
                  />
                )}
                <FocusHelpChips
                  why="A grant assessor and an angel investor look for completely different things."
                  example="LEO wants jobs, 3 supplier quotes, and non-displacement. Investors want growth and a large market."
                />
              </>
            )}

            {readerQ === 1 && (
              <>
                <FocusHeading
                  title="When are you submitting?"
                  subtitle="We’ll warn you about anything slow to get."
                />
                <div className="mt-10 flex flex-wrap gap-2">
                  {WHEN_OPTIONS.map((opt) => {
                    const on = submissionWindow === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSubmissionWindow(opt.value)}
                        className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                            : 'border-line bg-white text-slate-700 hover:bg-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {submissionWindow === 'OTHER' && (
                  <input
                    type="text"
                    value={otherWindowText}
                    onChange={(e) => setOtherWindowText(e.target.value)}
                    placeholder="Specify your target date or intake…"
                    className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-[15px]"
                  />
                )}
                <div className="mt-8 grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Target office, bank or reader
                    </label>
                    <input
                      type="text"
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-line px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">
                      Target grant / funding ask ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={askAmount}
                      onChange={(e) => setAskAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="num mt-1.5 w-full rounded-lg border border-line px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  </div>
                </div>
                <FocusHelpChips why="Tax clearance and 3 written supplier quotes often take 2–3 weeks." />
              </>
            )}

            {readerQ === 2 && (
              <>
                <FocusHeading
                  title="How should it sound?"
                  subtitle="We picked one for your reader."
                />
                <div className="mt-10 space-y-2.5">
                  {TONE_OPTIONS.map((t) => {
                    const on = narrativeTone === t.value;
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setNarrativeTone(t.value)}
                        className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        }`}
                      >
                        <span>
                          <span className="text-[15px] font-medium text-slate-900">
                            {t.label}
                          </span>
                          <span className="ml-3 text-sm text-slate-500">{t.desc}</span>
                        </span>
                        {t.suggested && (
                          <span className="text-xs font-medium text-emerald-700">
                            Suggested
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {narrativeTone === 'OTHER' && (
                  <input
                    type="text"
                    value={otherToneText}
                    onChange={(e) => setOtherToneText(e.target.value)}
                    placeholder="Describe your preferred tone…"
                    className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-[15px]"
                  />
                )}
              </>
            )}
          </div>

          <div className="mt-10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setReaderQ((q) => Math.max(0, q - 1))}
              className={`${
                readerQ > 0 ? '' : 'invisible'
              } flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-surface`}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (isLastQ) {
                  void persistReaderStepAndGoWrite();
                } else {
                  setReaderQ((q) => q + 1);
                }
              }}
              className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {isLastQ ? 'Start writing' : 'Next'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <aside className="overflow-y-auto border-t border-line bg-surface px-6 pb-20 pt-8 sm:px-10 sm:pt-12 lg:border-l lg:border-t-0 scroll-thin">
          <div className="text-sm text-slate-500">Your plan will have</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            <span className="num">{sections.length}</span> sections
          </div>
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-line bg-white p-8">
            <div className="doc text-xl font-semibold text-slate-900">{plan.title}</div>
            <div className="mt-1 text-sm text-slate-500">
              {compilerMode === 'OTHER' && otherReaderText.trim()
                ? otherReaderText
                : activeReaderMeta.label}
            </div>
            <div className="mt-6 space-y-3">
              {sections.map((s, idx) => (
                <div key={s.id} className="doc flex items-baseline gap-3 text-[15px]">
                  <span className="num text-xs text-slate-400">{idx + 1}</span>
                  <span className="flex-1 border-b border-dotted border-slate-200 pb-1 text-slate-800">
                    {s.title}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-6 text-xs text-slate-400">+ Appendices A–F</div>
          </div>
        </aside>
      </div>
    );
  }

  /* =========================================================
     STEP 1: WRITE (3-Pane Outline · Document · Sources)
     ========================================================= */
  if (stepIndex === 1) {
    const safeIdx = Math.min(activeSecIdx, Math.max(0, sections.length - 1));
    const activeSec = sections[safeIdx];
    const wordCount = (activeSec?.compiledResponseText || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const maxWords = activeSec?.wordLimit || 500;
    const isFinanceBlocked =
      activeSec?.sourceModules.includes('MOD_J_FINANCE') &&
      !facts.hasModuleJ &&
      wordCount === 0;
    const isEmpty = wordCount === 0 && !isFinanceBlocked;

    const getSecStatus = (
      s: ModuleLCompiledSectionItem,
      idx: number
    ): 'done' | 'editing' | 'draft' | 'empty' | 'blocked' => {
      if (idx === safeIdx) return 'editing';
      const wc = (s.compiledResponseText || '').trim().split(/\s+/).filter(Boolean).length;
      if (wc >= 60) return 'done';
      if (wc > 0) return 'draft';
      if (s.sourceModules.includes('MOD_J_FINANCE') && !facts.hasModuleJ) return 'blocked';
      return 'empty';
    };

    const compilerSavedMs = plan.moduleLData?.step3Compiler?.lastSavedAt
      ? Date.parse(plan.moduleLData.step3Compiler.lastSavedAt)
      : 0;
    const pricingSavedMs = plan.moduleHData?.lastSavedAt
      ? Date.parse(plan.moduleHData.lastSavedAt)
      : 0;
    const isPricingStale =
      compilerSavedMs > 0 && pricingSavedMs > compilerSavedMs;

    const sourceCards: Array<{
      label: string;
      detail: string;
      icon: React.ComponentType<{ className?: string }>;
      moduleCode: ModuleCode;
      step?: number;
      stale?: boolean;
    }> = [
      {
        label: 'Surveys',
        detail: `${facts.realSurveyResponses} answers`,
        icon: MessageSquare,
        moduleCode: 'MOD_C_SURVEYS_FEEDBACK',
        step: 6,
      },
      {
        label: 'Interviews',
        detail: `${facts.interviewsCount} chats`,
        icon: Mic,
        moduleCode: 'MOD_C_SURVEYS_FEEDBACK',
        step: 7,
      },
      {
        label: 'Pricing',
        detail:
          facts.blendedAveragePriceNet > 0
            ? `${currencySymbol}${facts.blendedAveragePriceNet} typical price`
            : 'Set pricing',
        icon: TrendingUp,
        moduleCode: 'MOD_H_REVENUE',
        stale: isPricingStale,
      },
      {
        label: 'Market',
        detail: facts.beachheadSegment ? 'Customer profile' : 'Define customer',
        icon: Compass,
        moduleCode: 'MOD_B_MARKET',
      },
      {
        label: 'Product',
        detail:
          facts.workPackagesCount > 0
            ? `${facts.workPackagesCount} work packages`
            : 'Scope V1',
        icon: Wrench,
        moduleCode: 'MOD_D_PRODUCT_BUILD',
      },
    ];

    const rubricChecklist: Array<[string, boolean]> = [
      [
        'How many people you asked',
        facts.realSurveyResponses > 0 || facts.interviewsCount > 0,
      ],
      ['Proof they’ll pay', facts.blendedAveragePriceNet > 0],
      ['Clear customer & market reach', Boolean(facts.beachheadSegment)],
      ['Written in under the word limit', wordCount > 0 && wordCount <= maxWords],
    ];

    return (
      <div className="flex h-full flex-col">
        {statusToast && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-6 py-2 text-center text-xs font-medium text-emerald-900">
            {statusToast}
          </div>
        )}

        {/* Mobile Pane Switcher */}
        <div className="flex border-b border-line bg-white px-4 py-2 lg:hidden">
          {(['outline', 'doc', 'sources'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setMobileWritePane(p)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium capitalize ${
                mobileWritePane === p
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'text-slate-500'
              }`}
            >
              {p === 'doc' ? 'Document' : p}
            </button>
          ))}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_340px]">
          {/* LEFT: Outline */}
          <div
            className={`${
              mobileWritePane === 'outline' ? 'block' : 'hidden lg:block'
            } overflow-y-auto border-r border-line bg-white p-4 pb-20 scroll-thin`}
          >
            <div className="mb-3 flex items-center justify-between px-2">
              <span className="text-sm font-medium text-slate-900">Sections</span>
              <span className="num text-xs text-slate-500">
                {sectionsWrittenCount}/{sections.length}
              </span>
            </div>
            <div className="space-y-0.5">
              {sections.map((s, idx) => {
                const st = getSecStatus(s, idx);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActiveSecIdx(idx);
                      setMobileWritePane('doc');
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      idx === safeIdx
                        ? 'bg-emerald-50 font-medium text-slate-900'
                        : 'text-slate-700 hover:bg-surface'
                    }`}
                  >
                    {st === 'done' && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                    )}
                    {st === 'editing' && (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-900" />
                      </span>
                    )}
                    {st === 'draft' && (
                      <CircleDashed className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    {st === 'empty' && (
                      <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    {st === 'blocked' && (
                      <Lock className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <span className="flex-1 truncate">{s.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-1 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => onStepChange(3)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-surface"
              >
                <Paperclip className="h-4 w-4 text-slate-400" />
                <span className="flex-1">Appendices</span>
                <span className="num text-xs text-slate-500">
                  {appendicesReadyCount}/6
                </span>
              </button>
              <button
                type="button"
                disabled={isDraftingAll || isVaultReadonly}
                onClick={() => void handleDraftAllSections()}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
              >
                {isDraftingAll ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                ) : (
                  <FileCheck2 className="h-4 w-4 text-emerald-700" />
                )}
                <span>{isDraftingAll ? 'Drafting all…' : 'Draft all sections'}</span>
              </button>
            </div>
          </div>

          {/* CENTER: Document */}
          <div
            className={`${
              mobileWritePane === 'doc' ? 'block' : 'hidden lg:block'
            } overflow-y-auto bg-surface px-4 pb-24 pt-6 sm:px-10 sm:pt-8 scroll-thin`}
          >
            {activeSec && (
              <div className="mx-auto max-w-[720px]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-white p-1 text-sm">
                    <button
                      type="button"
                      disabled={isDraftingSec || isVaultReadonly}
                      onClick={() => void handleDraftSectionFromAnswers(activeSec)}
                      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-slate-800 hover:bg-surface disabled:opacity-50"
                    >
                      {isDraftingSec ? (
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                      ) : (
                        <FileCheck2 className="h-4 w-4 text-emerald-700" />
                      )}
                      Draft from my answers
                    </button>
                    <span className="h-5 w-px bg-line" />
                    <button
                      type="button"
                      disabled={!wordCount || isVaultReadonly}
                      onClick={() => handleTightenOrPlainText(activeSec, 'shorter')}
                      className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-surface disabled:opacity-40"
                    >
                      Shorter
                    </button>
                    <button
                      type="button"
                      disabled={!wordCount || isVaultReadonly}
                      onClick={() => handleTightenOrPlainText(activeSec, 'plainer')}
                      className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-surface disabled:opacity-40"
                    >
                      Plainer
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                      <div
                        className={`h-1.5 rounded-full ${
                          wordCount > maxWords ? 'bg-amber-600' : 'bg-emerald-700'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((wordCount / maxWords) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="num">
                      {wordCount} / {maxWords}
                    </span>
                  </div>
                </div>

                <article className="min-h-[600px] rounded-2xl border border-line bg-white px-6 py-8 sm:px-14 sm:py-12">
                  <div className="num text-xs text-slate-400">
                    Section {safeIdx + 1}
                  </div>
                  <h1 className="doc mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
                    {activeSec.title}
                  </h1>
                  <p className="mt-2 text-xs text-slate-500">
                    {activeSec.assessorQuestionPrompt}
                  </p>

                  {isFinanceBlocked ? (
                    <div className="mt-16 flex flex-col items-center text-center font-sans">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface">
                        <Lock className="h-6 w-6 text-slate-400" />
                      </div>
                      <div className="mt-5 text-lg font-semibold text-slate-900">
                        Finish Finance first
                      </div>
                      <div className="mt-1 text-sm text-slate-500">
                        This section uses your 3-year numbers.
                      </div>
                      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => onNavigateToModule('MOD_J_FINANCE')}
                          className="rounded-xl border border-line px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-surface"
                        >
                          Go to Finance
                        </button>
                        <button
                          type="button"
                          disabled={isDraftingSec || isVaultReadonly}
                          onClick={() => void handleDraftSectionFromAnswers(activeSec)}
                          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                        >
                          Draft from Pricing anyway
                        </button>
                      </div>
                    </div>
                  ) : isEmpty ? (
                    <div className="mt-16 flex flex-col items-center text-center font-sans">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface">
                        <FileText className="h-6 w-6 text-slate-400" />
                      </div>
                      <div className="mt-5 text-lg font-semibold text-slate-900">
                        Nothing here yet
                      </div>
                      <div className="mt-1 text-sm text-slate-500">
                        We can write a clean first draft from your saved module answers.
                      </div>
                      <button
                        type="button"
                        disabled={isDraftingSec || isVaultReadonly}
                        onClick={() => void handleDraftSectionFromAnswers(activeSec)}
                        className="mt-6 flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
                      >
                        <FileCheck2 className="h-4 w-4" />
                        Draft from my answers
                      </button>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-5">
                      {/* Verified Fact Chips Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 font-sans text-xs">
                        <span className="text-slate-400">Live facts:</span>
                        {facts.realSurveyResponses > 0 && (
                          <span className="chip" title="From Surveys">
                            {facts.realSurveyResponses} survey answers
                          </span>
                        )}
                        {facts.interviewsCount > 0 && (
                          <span className="chip" title="From Interviews">
                            {facts.interviewsCount} interviews
                          </span>
                        )}
                        {facts.blendedAveragePriceNet > 0 && (
                          <span className="chip" title="From Pricing">
                            {currencySymbol}
                            {facts.blendedAveragePriceNet} price
                          </span>
                        )}
                        {facts.somFormatted && (
                          <span className="chip" title="From Market">
                            SOM {facts.somFormatted}
                          </span>
                        )}
                      </div>

                      {/* Embedded Live Survey Chart on Customer Evidence section */}
                      {activeSec.sourceModules.includes('MOD_C_SURVEYS_FEEDBACK') &&
                        facts.realSurveyResponses > 0 && (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans">
                            <div className="flex items-center justify-between text-xs text-slate-500">
                              <span>
                                Customer validation · n={facts.realSurveyResponses}
                              </span>
                              <span className="flex items-center gap-1 text-emerald-800">
                                <LinkIcon className="h-3 w-3" />
                                Live from Surveys
                              </span>
                            </div>
                            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                              <div className="rounded-lg bg-white p-2.5">
                                <div className="num text-base font-semibold text-slate-900">
                                  {facts.realSurveyResponses}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Survey answers
                                </div>
                              </div>
                              <div className="rounded-lg bg-white p-2.5">
                                <div className="num text-base font-semibold text-slate-900">
                                  {facts.interviewsCount}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  1-on-1 interviews
                                </div>
                              </div>
                              <div className="rounded-lg bg-white p-2.5">
                                <div className="num text-base font-semibold text-emerald-800">
                                  {facts.waitlistOptInsCount}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Waitlist leads
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                      <textarea
                        rows={12}
                        disabled={isVaultReadonly}
                        value={activeSec.compiledResponseText}
                        onChange={(e) => {
                          const val = e.target.value;
                          const next = sections.map((s) =>
                            s.id === activeSec.id
                              ? { ...s, compiledResponseText: val, isCustomEdited: true }
                              : s
                          );
                          setSections(next);
                        }}
                        onBlur={() => void saveSectionsState(sections)}
                        placeholder="Write or edit this section in your own words…"
                        className="doc w-full resize-y border-0 bg-transparent text-base leading-[1.8] text-slate-800 outline-none focus:ring-0 sm:text-[17px]"
                      />
                    </div>
                  )}
                </article>
              </div>
            )}
          </div>

          {/* RIGHT: Sources & Rubric */}
          <aside
            className={`${
              mobileWritePane === 'sources' ? 'block' : 'hidden lg:block'
            } overflow-y-auto border-l border-line bg-white px-6 pb-20 pt-8 scroll-thin`}
          >
            <div className="text-sm font-medium text-slate-900">Built from</div>
            <div className="mt-4 space-y-2">
              {sourceCards.map((sc) => {
                const IconComp = sc.icon;
                return (
                  <button
                    key={sc.label}
                    type="button"
                    onClick={() => {
                      if (sc.stale && activeSec) {
                        void handleDraftSectionFromAnswers(activeSec);
                      } else {
                        onNavigateToModule(sc.moduleCode, sc.step);
                      }
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:bg-surface ${
                      sc.stale ? 'border-amber-200 bg-amber-50' : 'border-line'
                    }`}
                  >
                    <IconComp
                      className={`h-4 w-4 shrink-0 ${
                        sc.stale ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {sc.label}
                      </span>
                      <span
                        className={`block truncate text-xs ${
                          sc.stale ? 'text-amber-800' : 'text-slate-500'
                        }`}
                      >
                        {sc.stale ? 'Changed since written' : sc.detail}
                      </span>
                    </span>
                    {sc.stale ? (
                      <span className="text-xs font-medium text-amber-800">
                        Refresh
                      </span>
                    ) : (
                      <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-8 text-sm font-medium text-slate-900">
              What {activeReaderMeta.label.split(' ')[0]} looks for
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {rubricChecklist.map(([label, ok]) => (
                <div key={label} className="flex items-center gap-3">
                  {ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span
                    className={
                      ok ? 'text-slate-700' : 'font-medium text-slate-900'
                    }
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!sectionAskInput.trim()) return;
                onOpenAskSidekick(
                  `[Business Plan — ${activeSec?.title || 'Section'}] ${sectionAskInput.trim()}`
                );
                setSectionAskInput('');
              }}
              className="mt-8 rounded-2xl bg-surface p-4"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <MessageCircle className="h-4 w-4 text-slate-500" />
                Ask about this section
              </div>
              <input
                type="text"
                value={sectionAskInput}
                onChange={(e) => setSectionAskInput(e.target.value)}
                placeholder="e.g. Is our customer evidence strong enough?"
                className="mt-3 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </form>
          </aside>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEP 2: AUDIT
     ========================================================= */
  if (stepIndex === 2) {
    const clashItems = auditItems.filter((i) => i.status === 'CRITICAL');
    const missingItems = auditItems.filter((i) => i.status === 'WARNING');
    const strongItems = auditItems.filter((i) => i.status === 'PASSED');
    const openCount = [...clashItems, ...missingItems].filter(
      (i) => !acknowledgedIds.includes(i.id)
    ).length;

    return (
      <div className="h-full overflow-y-auto bg-surface scroll-thin">
        <div className="mx-auto max-w-4xl px-6 pb-24 pt-10 sm:px-10">
          {statusToast && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              {statusToast}
            </div>
          )}

          <div className="flex flex-col items-start gap-8 rounded-2xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:gap-10 sm:p-8">
            <ScoreRing140 score={effectiveAuditScore} />
            <div className="flex-1">
              <div className="text-sm text-slate-500">
                Pre-flight audit · {activeReaderMeta.label}
              </div>
              <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
                {openCount > 0 ? (
                  <>
                    <span className="num">{openCount}</span> thing
                    {openCount === 1 ? '' : 's'} to fix before you submit
                  </>
                ) : (
                  'Ready to submit'
                )}
              </h2>
              <div className="mt-4 flex flex-wrap gap-6 text-sm text-slate-700">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  <span className="num">
                    {clashItems.filter((x) => !acknowledgedIds.includes(x.id)).length}
                  </span>{' '}
                  don’t match
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span className="num">
                    {missingItems.filter((x) => !acknowledgedIds.includes(x.id)).length}
                  </span>{' '}
                  missing
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  <span className="num">
                    {strongItems.length + acknowledgedIds.length}
                  </span>{' '}
                  strong
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={isRunningAudit}
              onClick={() => void handleRerunAudit()}
              className="flex items-center gap-2 self-start rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-surface disabled:opacity-50"
            >
              <RotateCw className={`h-4 w-4 ${isRunningAudit ? 'animate-spin' : ''}`} />
              {isRunningAudit ? 'Auditing…' : 'Re-run'}
            </button>
          </div>

          {clashItems.length > 0 && (
            <div className="mt-8">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-red-700">
                <GitCompare className="h-4 w-4" />
                Numbers or rules that don’t match
              </div>
              <div className="divide-y divide-line rounded-2xl border border-line bg-white">
                {clashItems.map((x) => {
                  const fixed = acknowledgedIds.includes(x.id);
                  return fixed ? (
                    <div
                      key={x.id}
                      className="flex items-center gap-4 px-5 py-4 text-sm text-slate-400"
                    >
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="flex-1 line-through">{x.title}</span>
                      <button
                        type="button"
                        onClick={() => void handleToggleAcknowledgeAudit(x.id)}
                        className="text-xs text-slate-400 hover:text-slate-700"
                      >
                        Undo
                      </button>
                    </div>
                  ) : (
                    <div
                      key={x.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] text-slate-900">{x.title}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{x.detail}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToModule(x.targetModuleCode, x.targetStep)
                          }
                          className="rounded-xl border border-line px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
                        >
                          Open module
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleAcknowledgeAudit(x.id)}
                          className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          Fix
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {missingItems.length > 0 && (
            <div className="mt-8">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-amber-700">
                <CircleDashed className="h-4 w-4" />
                Missing
              </div>
              <div className="divide-y divide-line rounded-2xl border border-line bg-white">
                {missingItems.map((x) => {
                  const fixed = acknowledgedIds.includes(x.id);
                  return fixed ? (
                    <div
                      key={x.id}
                      className="flex items-center gap-4 px-5 py-4 text-sm text-slate-400"
                    >
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="flex-1 line-through">{x.title}</span>
                      <button
                        type="button"
                        onClick={() => void handleToggleAcknowledgeAudit(x.id)}
                        className="text-xs text-slate-400 hover:text-slate-700"
                      >
                        Undo
                      </button>
                    </div>
                  ) : (
                    <div
                      key={x.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] text-slate-900">{x.title}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{x.detail}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToModule(x.targetModuleCode, x.targetStep)
                          }
                          className="rounded-xl border border-line px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
                        >
                          Open module
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleAcknowledgeAudit(x.id)}
                          className="rounded-xl border border-line px-4 py-2 text-xs font-medium text-slate-800 hover:bg-surface"
                        >
                          Mark done
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <details className="mt-8" open={openCount === 0}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span className="num">{strongItems.length}</span> thing
              {strongItems.length === 1 ? '' : 's'} look strong
            </summary>
            <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white text-sm text-slate-600">
              {strongItems.length === 0 ? (
                <div className="px-5 py-3 text-slate-400">
                  Complete Market, Surveys, and Pricing to populate verified strengths.
                </div>
              ) : (
                strongItems.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 px-5 py-3">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{s.title}</span>
                  </div>
                ))
              )}
            </div>
          </details>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEP 3: APPENDICES
     ========================================================= */
  if (stepIndex === 3) {
    const appendixIcons: Record<
      ModuleLAppendixBinderItem['code'],
      React.ComponentType<{ className?: string }>
    > = {
      APPENDIX_A: LineChart,
      APPENDIX_B: Wrench,
      APPENDIX_C: Receipt,
      APPENDIX_D: User,
      APPENDIX_E: MessageSquare,
      APPENDIX_F: ShieldCheck,
    };

    return (
      <div className="h-full overflow-y-auto bg-surface scroll-thin">
        <div className="mx-auto max-w-5xl px-6 pb-24 pt-10 sm:px-10">
          {statusToast && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              {statusToast}
            </div>
          )}

          <div className="text-sm text-slate-500">Appendices</div>
          <h2 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
            <span className="num">{appendicesReadyCount}</span> of{' '}
            <span className="num">{appendices.length}</span> ready
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {appendices.map((item) => {
              const IconComp = appendixIcons[item.code] || Building2;
              const letter = item.code.replace('APPENDIX_', '');
              const ok = item.readinessStatus === 'VERIFIED_READY';
              const missing = item.readinessStatus === 'MISSING_ACTION_REQUIRED';
              return (
                <div
                  key={item.code}
                  className={`flex flex-col rounded-2xl border bg-white p-6 ${
                    missing ? 'border-dashed border-slate-300' : 'border-line'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        ok
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-surface text-slate-400'
                      }`}
                    >
                      <IconComp className="h-5 w-5" />
                    </span>
                    <span className="num text-sm text-slate-400">{letter}</span>
                  </div>
                  <div className="mt-5 text-[15px] font-medium text-slate-900">
                    {item.title}
                  </div>
                  <div
                    className={`mt-1 flex items-center gap-1.5 text-sm ${
                      ok
                        ? 'text-emerald-700'
                        : missing
                          ? 'text-amber-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {ok && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{item.signOffNote}</span>
                  </div>
                  <div className="mt-6 flex-1" />

                  {ok ? (
                    <button
                      type="button"
                      onClick={() => onNavigateToModule(item.sourceModuleCode)}
                      className="rounded-xl border border-line py-2.5 text-sm font-medium text-slate-700 hover:bg-surface"
                    >
                      View
                    </button>
                  ) : item.code === 'APPENDIX_C' ? (
                    <button
                      type="button"
                      onClick={() => setIsQuoteModalOpen(true)}
                      className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
                    >
                      <Send className="h-4 w-4" />
                      Get 3 quotes
                    </button>
                  ) : missing ? (
                    <button
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        void handleMarkAppendixVerified(item.code, 'Attached & verified')
                      }
                      className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Upload className="h-4 w-4" />
                      Confirm attached
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateToModule(item.sourceModuleCode)}
                      className="rounded-xl border border-line py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-surface"
                    >
                      Open module
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-white p-5 text-sm text-slate-600">
            <Info className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {isUK ? 'UTR / Companies House confirmation' : 'Revenue eTax Clearance'}{' '}
              usually takes <span className="num font-medium text-slate-900">5–10</span>{' '}
              working days. Apply early so drawdown isn’t delayed.
            </span>
          </div>
        </div>

        <ThreeQuoteConciergeModal
          isOpen={isQuoteModalOpen}
          onClose={() => setIsQuoteModalOpen(false)}
          planId={plan.id}
          planTitle={plan.title}
          hqCountryCode={selectedCountry}
          baseCurrency={plan.baseCurrency || (isUK ? 'GBP' : 'EUR')}
          sourceModule="MOD_E_OPERATIONS"
          defaultCategory="EQUIPMENT_SUPPLIER"
          initialFounderContact={{
            name: founderName,
            email: founderEmail,
            companyName: plan.title,
          }}
          onSuccess={() => {
            setIsQuoteModalOpen(false);
            void handleMarkAppendixVerified('APPENDIX_C', '3-quote RFP sent');
          }}
        />
      </div>
    );
  }

  /* =========================================================
     STEP 4: EXPORT
     ========================================================= */
  const nowDateLabel = new Date().toLocaleDateString('en-IE', {
    month: 'long',
    year: 'numeric',
  });
  const monogram = (plan.title || 'S').trim().charAt(0).toUpperCase();
  const allReady =
    sectionsWrittenCount === sections.length &&
    effectiveAuditScore >= 80 &&
    appendicesReadyCount === appendices.length;

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-2">
      {/* Left: A4 Cover Preview */}
      <div className="flex items-start justify-center overflow-y-auto bg-surface px-6 pb-16 pt-10 sm:px-10 scroll-thin">
        <div className="aspect-[1/1.414] w-full max-w-[460px] rounded-lg border border-line bg-white p-8 shadow-xs sm:p-12">
          <div className="flex h-full flex-col">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              {monogram}
            </div>
            <div className="mt-auto">
              <div className="text-xs uppercase tracking-widest text-slate-400">
                Business plan
              </div>
              <div className="doc mt-3 text-[28px] font-semibold leading-tight text-slate-900 sm:text-[32px]">
                {plan.title}
              </div>
              <div className="doc mt-4 text-[15px] italic text-slate-600">
                {compilerMode === 'OTHER' && otherReaderText.trim()
                  ? otherReaderText
                  : activeReaderMeta.label}{' '}
                · {agencyName}
              </div>
            </div>
            <div className="mt-auto flex justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
              <span>{founderName}, Founder</span>
              <span className="num">{nowDateLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Export Controls */}
      <div className="overflow-y-auto px-6 pb-24 pt-10 sm:px-14 sm:pt-12 scroll-thin">
        {statusToast && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {statusToast}
          </div>
        )}

        <FocusHeading
          title={allReady ? 'Ready to send' : 'Almost ready to send'}
          subtitle="You can export now and update later."
        />

        <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-white">
          {[
            {
              label: 'Sections',
              value: `${sectionsWrittenCount} / ${sections.length}`,
              ok: sectionsWrittenCount === sections.length,
              step: 1,
            },
            {
              label: 'Audit score',
              value: String(effectiveAuditScore),
              ok: effectiveAuditScore >= 80,
              step: 2,
            },
            {
              label: 'Appendices',
              value: `${appendicesReadyCount} / ${appendices.length}`,
              ok: appendicesReadyCount === appendices.length,
              step: 3,
            },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onStepChange(row.step)}
              className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-surface"
            >
              <span className="flex items-center gap-3 text-[15px] text-slate-900">
                {row.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                ) : (
                  <CircleDashed className="h-4 w-4 text-amber-600" />
                )}
                {row.label}
              </span>
              <span className="flex items-center gap-2">
                <span className="num text-[15px] font-medium text-slate-900">
                  {row.value}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </span>
            </button>
          ))}
        </div>

        <div className="mt-10 text-sm font-medium text-slate-700">Format</div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {(
            [
              ['PDF', 'PDF', FileText],
              ['WORD', 'Word', FileType],
              [
                'DOSSIER',
                compilerMode === 'IE_LEO_OFFICIAL_FORM'
                  ? 'LEO form'
                  : compilerMode === 'UK_INNOVATE_UK_9Q'
                    ? 'IFS dossier'
                    : 'HTML dossier',
                Landmark,
              ],
            ] as const
          ).map(([key, label, IconComp]) => {
            const on = exportFormat === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setExportFormat(key)}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-5 text-sm font-medium transition ${
                  on
                    ? 'border-emerald-700 bg-emerald-50 text-slate-900'
                    : 'border-line bg-white text-slate-700 hover:bg-surface'
                }`}
              >
                <IconComp className="h-5 w-5 text-slate-600" />
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadExport()}
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
        >
          <Download className="h-4 w-4" />
          Download plan
        </button>

        <button
          type="button"
          onClick={() => void handleCopyShareSummary()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
        >
          <Share2 className="h-4 w-4" />
          Share with a mentor
        </button>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
          <button
            type="button"
            onClick={onOpenMasterDocument}
            className="inline-flex items-center gap-1 hover:text-slate-900"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Living Master Document
          </button>
          <button
            type="button"
            onClick={onOpenBusinessPlanStudio}
            className="inline-flex items-center gap-1 hover:text-slate-900"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Business Plan Studio
          </button>
          {onOpenGrantCenter && (
            <button
              type="button"
              onClick={onOpenGrantCenter}
              className="inline-flex items-center gap-1 hover:text-slate-900"
            >
              <Landmark className="h-3.5 w-3.5" />
              Grant Application Center
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
