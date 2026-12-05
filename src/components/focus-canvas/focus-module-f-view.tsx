'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileUp,
  Lock,
  MoreHorizontal,
  Plus,
  Printer,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Unlock,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import {
  saveModuleFStep1PromoterProfilesAction,
  saveModuleFStep2RoleMatrixAction,
  saveModuleFStep3SurvivalBudgetAction,
  saveModuleFStep4AlignmentAction,
  saveModuleFStep5HiringPlanAction,
  saveModuleFStep6BlindSpotAuditAction,
  parseCvAndDraftPromoterBioAction,
  generateRoleMatrixSummaryAction,
  generateHiringStrategySummaryAction,
  generateTeamAuditAndBriefAction,
} from '@/app/actions/module-f';
import {
  computeEmployerOnCostForAnnualSalary,
  computeModuleFCompensationSchedule,
  computeNetMonthlySurvivalForFounder,
} from '@/lib/finance/cross-module-normalizer';
import type {
  ActiveStartupPlan,
  AwkwardQuestionAnswerItem,
  AwkwardQuestionCategory,
  AwkwardQuestionKey,
  CoFounderAlignmentStep4Data,
  EquitySplitStepData,
  OptionPoolPreset,
  VestingScheduleChoice,
  CompensationModelType,
  EmploymentModeType,
  ExternalAdvisorItem,
  FounderAlignmentResponseItem,
  FounderSurvivalBudgetItem,
  HatConfidenceLevel,
  HiringPlanStep5Data,
  HiringPostureType,
  PlannedRoleItem,
  PromoterProfilesStep1Data,
  RoleDepartmentType,
  RoleMatrixStep2Data,
  StartupHatAssignment,
  StartupHatKey,
  SurvivalBudgetPresetType,
  SurvivalBudgetStep3Data,
  TeamBlindSpotAuditBriefData,
  TeamBlindSpotItem,
  TeamMemberClassificationType,
  TeamMemberProfileItem,
  TeamStructurePostureType,
  TeamWeeklyCommitmentType,
} from '@/lib/auth/session-store';
import {
  buildAutoSeededEquitySplitData,
  computeFullyDilutedAllocations,
  getEligibleFounders,
  getVestingScheduleLabel,
} from '@/components/workspace/module-f-equity-split-step';
import {
  CUSTOM_FACTOR_ID,
  EQUITY_FACTORS,
  WEIGHT_LABELS,
  calculateEquitySplit,
  vestedAtMonth,
} from '@/lib/equity/equity-split';
import {
  BlindSpotTriageDeck,
  FocusCards,
  FocusHeading,
  FocusHelpChips,
  FocusRing,
  FocusSlider,
  FocusSplitLayout,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
  type FocusBlindSpotCard,
} from './focus-primitives';

/* =========================================================
   STATIC CONFIG: 7 HATS, SURVIVAL PRESETS & ALIGNMENT QS
   ========================================================= */

const HATS_CONFIG: Array<{
  key: StartupHatKey;
  name: string;
  role: string;
  defaultHoursSolo: number;
  defaultHoursTeam: number;
  suggestedDept: RoleDepartmentType;
  suggestedHireTitle: string;
  suggestedSalaryEur: number;
}> = [
  {
    key: 'VISION_FUNDRAISING',
    name: 'Vision & Fundraising',
    role: 'Direction, pitches & investor/grant lead',
    defaultHoursSolo: 5,
    defaultHoursTeam: 10,
    suggestedDept: 'LEADERSHIP_GA',
    suggestedHireTitle: 'Commercial Operations Lead',
    suggestedSalaryEur: 55000,
  },
  {
    key: 'PRODUCT_TECH_BUILD',
    name: 'Product & Tech Build',
    role: 'Architecture, build & release quality',
    defaultHoursSolo: 14,
    defaultHoursTeam: 22,
    suggestedDept: 'ENGINEERING_PRODUCT',
    suggestedHireTitle: 'Full-Stack Product Engineer',
    suggestedSalaryEur: 60000,
  },
  {
    key: 'SALES_COMMERCIAL_BD',
    name: 'Sales & Partnerships',
    role: 'Closing pilots, B2B contracts & demos',
    defaultHoursSolo: 8,
    defaultHoursTeam: 14,
    suggestedDept: 'SALES_MARKETING',
    suggestedHireTitle: 'Sales & Partnerships Lead',
    suggestedSalaryEur: 52000,
  },
  {
    key: 'MARKETING_GROWTH',
    name: 'Marketing & Growth',
    role: 'Content, SEO & customer acquisition',
    defaultHoursSolo: 5,
    defaultHoursTeam: 8,
    suggestedDept: 'SALES_MARKETING',
    suggestedHireTitle: 'Growth Marketing Specialist',
    suggestedSalaryEur: 45000,
  },
  {
    key: 'CUSTOMER_SUCCESS_SUPPORT',
    name: 'Customer Support',
    role: 'Onboarding, user feedback & retention',
    defaultHoursSolo: 4,
    defaultHoursTeam: 6,
    suggestedDept: 'OPERATIONS_SUPPORT',
    suggestedHireTitle: 'Customer Success Specialist',
    suggestedSalaryEur: 40000,
  },
  {
    key: 'OPS_LEGAL_COMPLIANCE',
    name: 'Operations & Compliance',
    role: 'Suppliers, contracts, GDPR & insurance',
    defaultHoursSolo: 2,
    defaultHoursTeam: 4,
    suggestedDept: 'OPERATIONS_SUPPORT',
    suggestedHireTitle: 'Operations & Compliance Coordinator',
    suggestedSalaryEur: 42000,
  },
  {
    key: 'FINANCE_CASHFLOW_GRANTS',
    name: 'Finance & Grant Claims',
    role: 'Bookkeeping, VAT/PRSI & grant drawdowns',
    defaultHoursSolo: 2,
    defaultHoursTeam: 4,
    suggestedDept: 'LEADERSHIP_GA',
    suggestedHireTitle: 'Part-Time Finance & Grants Manager',
    suggestedSalaryEur: 38000,
  },
];

const EXTERNAL_OWNER_TAGS: Array<{ id: string; label: string }> = [
  { id: 'EXT_FRACTIONAL', label: 'Fractional' },
  { id: 'EXT_ACCOUNTANT', label: 'Accountant' },
  { id: 'EXT_FREELANCER', label: 'Freelancer' },
  { id: 'OTHER', label: 'Other' },
];

const SURVIVAL_PRESETS: Array<{
  id: SurvivalBudgetPresetType;
  label: string;
  values: {
    housingAndUtilities: number;
    groceriesAndEssentials: number;
    transportAndCommute: number;
    debtAndLoanCommitments: number;
    dependentsAndFamily: number;
    incomeOffsetCushion: number;
    personalSavingsBuffer: number;
  };
}> = [
  {
    id: 'LEAN_SOLO',
    label: 'Lean solo',
    values: {
      housingAndUtilities: 850,
      groceriesAndEssentials: 300,
      transportAndCommute: 120,
      debtAndLoanCommitments: 50,
      dependentsAndFamily: 0,
      incomeOffsetCushion: 0,
      personalSavingsBuffer: 8000,
    },
  },
  {
    id: 'SHARED_HOUSEHOLD',
    label: 'Shared household',
    values: {
      housingAndUtilities: 1250,
      groceriesAndEssentials: 450,
      transportAndCommute: 180,
      debtAndLoanCommitments: 120,
      dependentsAndFamily: 50,
      incomeOffsetCushion: 400,
      personalSavingsBuffer: 15000,
    },
  },
  {
    id: 'FAMILY_MORTGAGE',
    label: 'Family & mortgage',
    values: {
      housingAndUtilities: 1850,
      groceriesAndEssentials: 650,
      transportAndCommute: 280,
      debtAndLoanCommitments: 250,
      dependentsAndFamily: 450,
      incomeOffsetCushion: 600,
      personalSavingsBuffer: 25000,
    },
  },
  {
    id: 'CUSTOM',
    label: 'Start from zero',
    values: {
      housingAndUtilities: 0,
      groceriesAndEssentials: 0,
      transportAndCommute: 0,
      debtAndLoanCommitments: 0,
      dependentsAndFamily: 0,
      incomeOffsetCushion: 0,
      personalSavingsBuffer: 0,
    },
  },
];

interface AlignmentQuestionSpec {
  key: AwkwardQuestionKey;
  category: AwkwardQuestionCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  options: Array<{ value: string; label: string }>;
}

const SOLO_GUARDRAIL_QUESTIONS: AlignmentQuestionSpec[] = [
  {
    key: 'Q1',
    category: 'TIME_COMMITMENT',
    categoryLabel: '1 · Weekly hours',
    title: 'What is your sustainable weekly hours boundary?',
    subtitle:
      'Solo founders burn out when every evening and weekend turns into admin.',
    options: [
      {
        value: 'SUSTAINABLE_FULL_TIME_40_45',
        label: 'Sustainable full-time (38–42 hrs/wk, protected weekends)',
      },
      {
        value: 'PART_TIME_MOONLIGHT_15_25',
        label: 'Focused side-build (15–25 hrs/wk alongside day job)',
      },
      {
        value: 'INTENSE_HUSTLE_55_PLUS',
        label: 'Time-boxed launch sprint (50+ hrs/wk for max 90 days)',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q2',
    category: 'MONEY_SALARIES',
    categoryLabel: '2 · Cash stop-loss',
    title: 'What is the maximum personal cash you will risk?',
    subtitle:
      'Ring-fencing household rent and savings upfront prevents emotional sunk-cost traps.',
    options: [
      {
        value: 'ZERO_BOOTSTRAP_REVENUE_ONLY',
        label: 'Strict bootstrap cap (under €2,500 / £2,000 personal cash)',
      },
      {
        value: 'MODERATE_RINGFENCED_POT',
        label: 'Ring-fenced startup pot (€3,000–€10,000 / £2,500–£8,500)',
      },
      {
        value: 'DEDICATED_SAVINGS_RUNWAY',
        label: 'Dedicated 6–12 month personal runway pot (€10,000+)',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q3',
    category: 'TIME_COMMITMENT',
    categoryLabel: '3 · Full-time leap',
    title: 'What proof triggers going 100% full-time?',
    subtitle:
      'A concrete numerical trigger stops jumping too early or waiting forever.',
    options: [
      {
        value: 'IMMEDIATELY_DAY_ONE',
        label: 'Already full-time on this business',
      },
      {
        value: 'ON_REVENUE_VALIDATION',
        label: 'When net pocket profit covers my survival floor for 3 months',
      },
      {
        value: 'ON_FIRST_GRANT_OR_ROUND',
        label: 'Upon grant / loan approval + 10 paying pilot customers',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q4',
    category: 'VISION_EXIT',
    categoryLabel: '4 · Month-9 checkpoint',
    title: 'What Month-9 traction target keeps you investing?',
    subtitle:
      'If missed by Month 9, you pause cash spend and rework the offer.',
    options: [
      {
        value: 'PAYING_CUSTOMERS_CHECKPOINT',
        label: '20+ paying customers within 9 months',
      },
      {
        value: 'BREAKEVEN_RUNWAY_CHECKPOINT',
        label: 'Clear line-of-sight to monthly breakeven by Month 9–12',
      },
      {
        value: 'GRANT_OR_SEED_MILESTONE',
        label: 'Validated pilot KPIs + institutional grant or seed round',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q5',
    category: 'ROLES_AUTHORITY',
    categoryLabel: '5 · First hand-off',
    title: 'Which bottleneck hat do you offload first?',
    subtitle:
      'Spend 80% of your week on making & selling; offload your weakest hat early.',
    options: [
      {
        value: 'BOOKKEEPING_VAT_PAYROLL',
        label: 'Bookkeeping, VAT & payroll filings (external accountant)',
      },
      {
        value: 'PACKING_PRODUCTION_ADMIN',
        label: 'Part-time fulfillment, packing, or customer admin',
      },
      {
        value: 'SPECIALIST_TECH_DESIGN_ADS',
        label: 'Specialist freelancer for tech build, design, or paid ads',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q6',
    category: 'ROLES_AUTHORITY',
    categoryLabel: '6 · 14-day backup',
    title: 'If you are unwell for 14 days, how does the business run?',
    subtitle:
      'Grant assessors and lenders always check solo key-person continuity.',
    options: [
      {
        value: 'DOCUMENTED_SOP_PLUS_BACKUP_CONTRACTOR',
        label: '1-page written SOP + trusted freelancer / peer backup',
      },
      {
        value: 'AUTOMATED_DIGITAL_BUFFER',
        label: 'Self-serve digital delivery + transparent lead-time buffer',
      },
      {
        value: 'FAMILY_OR_PARTNER_EMERGENCY_COVER',
        label: 'Trained partner or team member holds emergency admin access',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q7',
    category: 'ROLES_AUTHORITY',
    categoryLabel: '7 · Accountability',
    title: 'Who will challenge your assumptions once a month?',
    subtitle:
      'Solo founders move fast, but one monthly check-in cures tunnel vision.',
    options: [
      {
        value: 'LEO_GROWTH_HUB_MENTOR',
        label: 'Monthly LEO / Growth Hub / Start Up Loans mentor check-in',
      },
      {
        value: 'INDUSTRY_ADVISOR_PAIR',
        label: '1–2 informal industry advisors (monthly 45-min call)',
      },
      {
        value: 'FOUNDER_PEER_MASTERMIND',
        label: 'Bi-weekly peer founder accountability group + customer calls',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q8',
    category: 'EQUITY_VESTING',
    categoryLabel: '8 · Future equity',
    title: 'Will you stay 100% solo-owned or bring on a partner later?',
    subtitle:
      'Clarify now so you never casually promise equity without a 12-month cliff.',
    options: [
      {
        value: 'STAY_100_SOLO_HIRE_CASH',
        label: 'Stay 100% solo-owned — hire staff/contractors for cash',
      },
      {
        value: 'OPEN_TO_PARTNER_WITH_4YR_VESTING',
        label: 'Open to a complementary partner (strictly 4-yr vesting + 1-yr cliff)',
      },
      {
        value: 'KEY_HIRE_SMALL_EQUITY_POOL',
        label: '100% solo founder + 5%–10% vested option pool for early hires',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
];

const COFOUNDER_AWKWARD_QUESTIONS: AlignmentQuestionSpec[] = [
  // Category 1: Time, Hustle & Life Priority (Q1–Q4)
  {
    key: 'Q1',
    category: 'TIME_COMMITMENT',
    categoryLabel: 'Time & Hustle',
    title: 'The resignation trigger: when does everyone go full-time?',
    subtitle: 'Under what exact milestone will each founder quit their current job and jump in 100%?',
    options: [
      { value: 'IMMEDIATELY_DAY_ONE', label: 'Day one / immediately' },
      {
        value: 'ON_FIRST_GRANT_OR_ROUND',
        label: 'Upon securing first grant or funding (€25k–€100k)',
      },
      {
        value: 'ON_REVENUE_VALIDATION',
        label: 'Once monthly revenue reliably hits our survival floor',
      },
      {
        value: 'ONE_FULL_TIME_ONE_PART_TIME',
        label: 'Permanent asymmetric split (1 full-time, 1 part-time with adjusted equity)',
      },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q2',
    category: 'TIME_COMMITMENT',
    categoryLabel: 'Time & Hustle',
    title: 'Working hours & weekend hustle expectations',
    subtitle: 'What is the realistic baseline weekly commitment expected in Year 1?',
    options: [
      { value: 'INTENSE_HUSTLE_55_PLUS', label: 'All-in sprint (55+ hrs/week + weekends as needed)' },
      { value: 'SUSTAINABLE_FULL_TIME_40_45', label: 'Focused professional pace (40–45 hrs/week, protect weekends)' },
      { value: 'PART_TIME_MOONLIGHT_15_25', label: 'Structured moonlighting (15–25 hrs/week alongside day job)' },
      { value: 'OUTPUT_BASED_FLEXIBLE', label: 'Strictly output & milestone based (no hour tracking)' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q3',
    category: 'TIME_COMMITMENT',
    categoryLabel: 'Time & Hustle',
    title: 'Outside projects, consulting & moonlighting',
    subtitle: 'Are founders allowed to take paid freelance gigs or side projects?',
    options: [
      { value: 'STRICT_EXCLUSIVITY', label: '100% exclusivity — zero outside work' },
      { value: 'PERMITTED_IF_SURVIVAL_CRITICAL', label: 'Max 1–2 days/mo consulting only if personal savings drop below 3 months' },
      { value: 'ALLOWED_NON_COMPETING', label: 'Allowed if entirely non-competing and milestones stay on track' },
      { value: 'MUST_INVOICE_THROUGH_COMPANY', label: 'Allowed, but consulting revenue enters the company bank account' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q4',
    category: 'TIME_COMMITMENT',
    categoryLabel: 'Time & Hustle',
    title: 'Holiday, vacation & emergency burnout policy',
    subtitle: 'How much planned leave can founders take in Year 1?',
    options: [
      { value: 'MINIMAL_LEAN_10_DAYS', label: 'Minimal lean leave (max 10 days in Year 1)' },
      { value: 'STANDARD_BALANCED_20_DAYS', label: 'Healthy sustainable leave (20 statutory days)' },
      { value: 'UNLIMITED_COORDINATED', label: 'Unlimited leave with 3-week advance notice & cross-cover' },
      { value: 'MANDATORY_OFFLINE_QUARTERLY_BREAKS', label: 'Mandatory 4-day disconnect every quarter' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  // Category 2: Money, Salaries & Personal Runway (Q5–Q8)
  {
    key: 'Q5',
    category: 'MONEY_SALARIES',
    categoryLabel: 'Money & Salaries',
    title: 'The first salary drawdown milestone',
    subtitle: 'When does the startup start paying founders a baseline monthly salary?',
    options: [
      { value: 'SWEAT_EQUITY_UNTIL_FUNDED', label: 'Zero pay until significant equity round (€250k+)' },
      { value: 'SURVIVAL_FLOOR_FROM_FIRST_GRANT', label: 'Survival floor as soon as first grant / seed loan lands' },
      { value: 'TIED_TO_NET_PROFIT', label: 'Tied directly to operating cashflow / net profit' },
      { value: 'FIXED_DATE_DEADLINE', label: 'Hard cutoff date (e.g. Month 6 or 9) or pivot/wind down' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q6',
    category: 'MONEY_SALARIES',
    categoryLabel: 'Money & Salaries',
    title: 'Equal pay vs. market or need-based compensation',
    subtitle: 'Should all full-time co-founders earn identical salaries or reflect family survival floors?',
    options: [
      { value: 'STRICTLY_EQUAL_SALARIES', label: 'Strictly equal pay for every full-time founder' },
      { value: 'SURVIVAL_BUDGET_NEED_BASED', label: 'Need-based survival floor early, equalized at profitability' },
      { value: 'MARKET_RATE_DISCOUNTED', label: 'Discounted market-rate based on seniority/role' },
      { value: 'EQUAL_BASE_PLUS_EQUITY_OFFSET', label: 'Equal base pay + equity/loan note adjustment' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q7',
    category: 'MONEY_SALARIES',
    categoryLabel: 'Money & Salaries',
    title: 'Emergency personal cash injections',
    subtitle: 'If a cash trough hits before a grant reimburses, will founders inject personal savings?',
    options: [
      { value: 'EQUAL_PRO_RATA_CAPITAL_CALL', label: 'Matched 50/50 personal injections as formal Director Loans' },
      { value: 'STRICTLY_ZERO_PERSONAL_CAPITAL', label: 'Strictly no extra personal money — cut costs instead' },
      { value: 'DILUTIVE_CAPITAL_INJECTION', label: 'Cash contributor earns additional equity or convertible note' },
      { value: 'BRIDGE_LOAN_FROM_OUTSIDE_ONLY', label: 'Third-party bridge only (Start Up Loan or bank facility)' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q8',
    category: 'MONEY_SALARIES',
    categoryLabel: 'Money & Salaries',
    title: 'Personal guarantees & debt exposure appetite',
    subtitle: 'Are founders willing to sign Personal Guarantees for state-backed loans or leases?',
    options: [
      { value: 'WILLING_JOINT_PERSONAL_GUARANTEES', label: 'Willing to sign joint Personal Guarantees (up to €25k–€50k)' },
      { value: 'STRICTLY_NON_RECOURSE_ONLY', label: 'Strictly non-recourse / zero personal asset liability' },
      { value: 'LEGAL_ENTITY_LIMITED_LIABILITY_ONLY', label: 'Limited liability company debt only — no personal indemnity' },
      { value: 'CASE_BY_CASE_WITH_LEGAL_REVIEW', label: 'Case-by-case approval with independent solicitor review' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  // Category 3: Roles, Authority & Deadlocks (Q9–Q12)
  {
    key: 'Q9',
    category: 'ROLES_AUTHORITY',
    categoryLabel: 'Roles & Deadlocks',
    title: 'The final tie-breaker & deadlock mechanism',
    subtitle: 'When co-founders are split 50/50 on a critical decision, who holds the casting vote?',
    options: [
      { value: 'CEO_HAS_CASTING_VOTE', label: 'CEO holds ultimate casting vote' },
      { value: 'DOMAIN_AUTONOMY', label: 'Domain autonomy (Product/Tech lead vs Commercial lead)' },
      { value: 'EXTERNAL_ADVISOR_TIEBREAKER', label: 'Independent advisor / board member mediates within 48 hrs' },
      { value: 'MANDATORY_COOLDOWN_PLUS_MEDIATION', label: '48-hour cooldown + professional founder mediator' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q10',
    category: 'ROLES_AUTHORITY',
    categoryLabel: 'Roles & Deadlocks',
    title: 'CEO title & external company representation',
    subtitle: 'Who is the formal CEO and primary spokesperson for investors and grant boards?',
    options: [
      { value: 'AGREED_SINGLE_CEO', label: 'Agreed single CEO with full co-founder backing' },
      { value: 'CO_CEOS_TEMPORARY', label: 'Co-CEOs temporarily until first external funding round' },
      { value: 'CHAIR_AND_MANAGING_DIRECTOR', label: 'Executive Chair & Managing Director split' },
      { value: 'TITLE_FREE_UNTIL_LAUNCH', label: 'Flat "Co-Founder" titles until V1 launch' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q11',
    category: 'ROLES_AUTHORITY',
    categoryLabel: 'Roles & Deadlocks',
    title: 'Hiring, firing & contractor spending autonomy',
    subtitle: 'What spend or hiring threshold requires mutual co-founder sign-off?',
    options: [
      { value: 'SMALL_CAPEX_AUTONOMY_500', label: 'Autonomous under €500 / mutual consent above €500' },
      { value: 'HIGHER_CAPEX_AUTONOMY_2000', label: 'Autonomous under €2,000 / mutual consent above €2,000' },
      { value: 'MUTUAL_CONSENT_FOR_ALL_EXPENSES', label: '100% mutual consent on every company outgoing' },
      { value: 'BUDGETED_DEPARTMENTAL_BUCKETS', label: 'Autonomous within pre-approved monthly departmental budgets' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q12',
    category: 'ROLES_AUTHORITY',
    categoryLabel: 'Roles & Deadlocks',
    title: 'Underperformance & mutual accountability',
    subtitle: 'What happens if a founder consistently misses deliverables or stops communicating?',
    options: [
      { value: 'STRUCTURED_30_DAY_PIP', label: 'Written 30-day Performance Improvement Plan (PIP)' },
      { value: 'BI_WEEKLY_RADICAL_CANDOR_RETROS', label: 'Bi-weekly "Radical Candor" founder retrospectives' },
      { value: 'AUTOMATIC_VESTING_PAUSE', label: 'Equity vesting pause & shift to advisor/minority role' },
      { value: 'INDEPENDENT_ADVISOR_REVIEW', label: 'Referral to advisory board for objective adjustment' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  // Category 4: Equity, Vesting & Leavers (Q13–Q16)
  {
    key: 'Q13',
    category: 'EQUITY_VESTING',
    categoryLabel: 'Equity & Vesting',
    title: 'Initial equity split philosophy',
    subtitle: 'How is shareholding split between founders and what justifies any difference?',
    options: [
      { value: 'EQUAL_50_50_OR_THIRDS', label: 'Equal split (50/50 or equal thirds)' },
      { value: 'LEAD_FOUNDER_MAJORITY_51_49', label: 'Slight lead majority (51/49 or 55/45)' },
      { value: 'CONTRIBUTION_WEIGHTED', label: 'Contribution-weighted (prior IP, groundwork, or cash)' },
      { value: 'DYNAMIC_SLICING_PIE', label: 'Dynamic equity (Slicing Pie adjusted quarterly)' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q14',
    category: 'EQUITY_VESTING',
    categoryLabel: 'Equity & Vesting',
    title: 'Reverse vesting & cliff schedule',
    subtitle: 'Do all founders agree to earn shares over time so nobody leaves early with dead equity?',
    options: [
      { value: 'STANDARD_4YR_1YR_CLIFF', label: 'Standard 4-year reverse vesting with 12-month cliff' },
      { value: 'ACCELERATED_3YR_6MO_CLIFF', label: 'Accelerated 3-year vesting with 6-month cliff' },
      { value: 'MILESTONE_BASED_VESTING', label: 'Milestone-based vesting (Beta launch, revenue KPIs)' },
      { value: 'RETROACTIVE_CREDIT_FOR_PAST_WORK', label: '4-year vesting with 12-month retroactive credit for prior work' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q15',
    category: 'EQUITY_VESTING',
    categoryLabel: 'Equity & Vesting',
    title: 'Good Leaver vs. Bad Leaver share repurchase terms',
    subtitle: 'If a founder quits or is dismissed, what happens to their unvested and vested shares?',
    options: [
      { value: 'STANDARD_LEAVER_STATUTORY', label: 'Standard: unvested forfeited at nominal value; Bad Leaver forfeits all' },
      { value: 'MANDATORY_COMPANY_BUYBACK_RIGHT', label: 'Company Right of First Refusal to buy back vested shares at fair value' },
      { value: 'CONVERT_TO_NON_VOTING_SHARES', label: 'Convert departing equity to non-voting Class B shares' },
      { value: 'FRIENDLY_TRANSITION_WINDOW', label: '90-day orderly transition window with pro-rata vesting' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q16',
    category: 'EQUITY_VESTING',
    categoryLabel: 'Equity & Vesting',
    title: 'Pre-existing Intellectual Property (IP) assignment',
    subtitle: 'Are all domains, code, designs, and trade secrets formally assigned 100% to the company?',
    options: [
      { value: 'FULL_ASSIGNMENT_DAY_ONE', label: '100% unconditional IP assignment to company on Day One' },
      { value: 'ASSIGNMENT_CONTINGENT_ON_VESTING', label: 'Assignment contingent on passing Year 1 cliff' },
      { value: 'EXCLUSIVE_COMMERCIAL_LICENSE', label: 'Perpetual exclusive commercial license (founder retains base IP)' },
      { value: 'UNIVERSITY_OR_EMPLOYER_CLEARANCE_REQUIRED', label: 'Requires university spin-out / employer IP waiver letter' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  // Category 5: Vision, Growth & Exit Appetite (Q17–Q20)
  {
    key: 'Q17',
    category: 'VISION_EXIT',
    categoryLabel: 'Vision & Exit',
    title: 'Ultimate exit ambition (dividend business vs. venture scale)',
    subtitle: 'Are we building a profitable dividend cash-flow business or a venture-backed exit?',
    options: [
      { value: 'VENTURE_BACKED_HYPERGROWTH', label: 'Venture-backed hypergrowth (€20M–€100M+ exit / IPO)' },
      { value: 'PROFITABLE_DIVIDEND_CASH_COW', label: 'Profitable dividend cash-flow business (€1M–€5M/yr sales)' },
      { value: 'LEAN_BOOTSTRAP_TO_EARLY_ACQUISITION', label: 'Capital-efficient bootstrap to strategic buyout (€3M–€10M)' },
      { value: 'MISSION_FIRST_LONG_TERM_IMPACT', label: 'Mission-driven generational institution — no quick flip' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q18',
    category: 'VISION_EXIT',
    categoryLabel: 'Vision & Exit',
    title: 'Funding strategy preference (bootstrapping vs. grants vs. dilution)',
    subtitle: 'How should the company be funded over the next 18 months?',
    options: [
      { value: 'NON_DILUTIVE_GRANTS_AND_REVENUE', label: 'Non-dilutive grants + customer cashflow (zero early dilution)' },
      { value: 'ANGEL_AND_MICRO_SEED_EARLY', label: 'Angel & micro-seed early (€100k–€250k on SAFE / ASA)' },
      { value: 'GOVERNMENT_BACKED_LOANS_FIRST', label: 'Government-backed founder loans (UK SUL / Microfinance IE)' },
      { value: 'STRICT_CUSTOMER_REVENUE_BOOTSTRAP', label: 'Pure customer revenue bootstrap (no debt, no investors)' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q19',
    category: 'VISION_EXIT',
    categoryLabel: 'Vision & Exit',
    title: 'The acquisition offer threshold (when to sell)',
    subtitle: 'If a strategic buyer offers €3M cash in Year 3, do you take life-changing money or hold?',
    options: [
      { value: 'ACCEPT_LIFE_CHANGING_EARLY', label: 'Accept life-changing cash (€2M–€5M net)' },
      { value: 'HOLD_FOR_VENTURE_SCALE', label: 'Reject early offers — hold out for €20M+ scale' },
      { value: 'MAJORITY_SHAREHOLDER_DECISION', label: 'Follow board & majority shareholder consensus' },
      { value: 'OFFER_MUTUAL_SHOTGUN_BUYOUT', label: 'Shotgun buyout clause — continuation founder buys out seller' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
  {
    key: 'Q20',
    category: 'VISION_EXIT',
    categoryLabel: 'Vision & Exit',
    title: 'The "Quit Clause" & ultimate dealbreakers',
    subtitle: 'Under what specific conditions will you mutually agree to pivot or pull the plug?',
    options: [
      { value: 'DATE_BASED_CUTOFF_12M', label: '12-month hard sales deadline (€5k/mo sales or funding)' },
      { value: 'SAVINGS_FLOOR_TRIGGER', label: 'Personal runway floor (e.g. €5,000 personal buffer remaining)' },
      { value: 'ETHICAL_AND_CULTURE_VIOLATION', label: 'Loss of mutual trust or ethical breach triggers immediate exit' },
      { value: 'NEVER_QUIT_PIVOT_UNTIL_SUCCESS', label: 'Resilient multi-pivot commitment until product-market fit' },
      { value: 'OTHER', label: 'Other' },
    ],
  },
];

/* =========================================================
   CLIENT IMAGE RESIZER (Keeps profile avatars crisp & <40KB)
   ========================================================= */
async function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getInitials(name?: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getWeeklyCapacityForCommitment(
  commitment?: TeamWeeklyCommitmentType
): { capHours: number; shortLabel: string } {
  switch (commitment) {
    case 'PART_TIME_20_TO_30H':
      return { capHours: 30, shortLabel: 'Part-time' };
    case 'EVENING_WEEKEND_10_TO_15H':
      return { capHours: 15, shortLabel: 'Evenings & weekends' };
    case 'FRACTIONAL_ADVISORY_2_TO_5H':
      return { capHours: 5, shortLabel: 'Advisory' };
    case 'OTHER':
      return { capHours: 30, shortLabel: 'Custom' };
    case 'FULL_TIME_40H_PLUS':
    default:
      return { capHours: 45, shortLabel: 'Full-time' };
  }
}

function getHatOwnerIds(hat: StartupHatAssignment): string[] {
  if (Array.isArray(hat.ownerMemberIds) && hat.ownerMemberIds.length > 0) {
    return hat.ownerMemberIds.filter((id) => id && id !== 'UNASSIGNED' && id !== 'NONE');
  }
  const fallback: string[] = [];
  if (hat.primaryOwnerMemberId && hat.primaryOwnerMemberId !== 'UNASSIGNED') {
    fallback.push(hat.primaryOwnerMemberId);
  }
  if (
    hat.backupOwnerMemberId &&
    hat.backupOwnerMemberId !== 'NONE' &&
    hat.backupOwnerMemberId !== 'UNASSIGNED' &&
    !fallback.includes(hat.backupOwnerMemberId)
  ) {
    fallback.push(hat.backupOwnerMemberId);
  }
  return fallback;
}

export interface FocusModuleFViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  founderEmail: string;
  stepIndex: number; // 0 People | 1 7 Hats | 2 Survival | 3 Guardrails/Alignment | 4 Equity & Pool | 5 Hiring | 6 Blind spots | 7 Brief
  onStepChange: (idx: number) => void;

  onSaveStep1PromoterProfiles?: (
    data: PromoterProfilesStep1Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep2RoleMatrix?: (
    data: RoleMatrixStep2Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep3SurvivalBudget?: (
    data: SurvivalBudgetStep3Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep4Alignment?: (
    data: CoFounderAlignmentStep4Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveEquitySplit?: (
    data: EquitySplitStepData,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep5HiringPlan?: (
    data: HiringPlanStep5Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep6BlindSpotAudit?: (
    data: TeamBlindSpotAuditBriefData,
    thingsToConsider?: BlindSpotItem[],
    progress?: number
  ) => Promise<void> | void;

  onParkOpenQuestion: (text: string) => Promise<void>;
  onContinueToOperations: () => void;
}

export function FocusModuleFView({
  plan,
  selectedCountry,
  isVaultReadonly,
  founderName,
  founderEmail,
  stepIndex,
  onStepChange,
  onSaveStep1PromoterProfiles,
  onSaveStep2RoleMatrix,
  onSaveStep3SurvivalBudget,
  onSaveStep4Alignment,
  onSaveEquitySplit,
  onSaveStep5HiringPlan,
  onSaveStep6BlindSpotAudit,
  onParkOpenQuestion,
  onContinueToOperations,
}: FocusModuleFViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';

  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingEquity, setIsSavingEquity] = useState(false);

  /* =========================================================
     STEP 0 STATE: PEOPLE, PHOTOS & CV EXTRACTION
     ========================================================= */
  const savedS1 = plan.moduleFData?.promoterProfiles;
  const defaultFounderId = `member-${plan.id ? plan.id.replace(/-/g, '').slice(0, 8) : 'primary'}-1`;

  const [posture, setPosture] = useState<TeamStructurePostureType>(
    (savedS1?.teamStructurePosture as TeamStructurePostureType) ||
      (plan.teamAndBudget?.teamStructureType === 'COFOUNDER_TEAM'
        ? 'CO_FOUNDING_DUO_OR_TRIO'
        : 'SOLO_FOUNDER_CURRENT')
  );
  const [otherPostureText, setOtherPostureText] = useState<string>(
    savedS1?.otherTeamStructurePostureText || ''
  );

  const initialCommitmentFromA =
    plan.founderMotivation?.weeklyHoursAvailable === '5_TO_10_HRS' ||
    plan.founderMotivation?.weeklyHoursAvailable === '15_TO_25_HRS'
      ? 'EVENING_WEEKEND_10_TO_15H'
      : 'FULL_TIME_40H_PLUS';
  const isPhysicalMakerPlan =
    /e-commerce|physical|food|drink|craft|hardware|manufactur/i.test(
      plan.industryCategory || ''
    );

  const [teamMembers, setTeamMembers] = useState<TeamMemberProfileItem[]>(() => {
    if (savedS1?.teamMembers?.length) return savedS1.teamMembers;
    return [
      {
        id: defaultFounderId,
        fullName: founderName || '',
        roleClassification: 'FOUNDER_PROMOTER',
        jobTitle: isPhysicalMakerPlan ? 'Founder & Maker' : 'Founder & CEO',
        photoUrl: '',
        linkedInUrl: '',
        email: founderEmail || '',
        weeklyCommitment: initialCommitmentFromA,
        relevantEducationAndDegrees: '',
        relevantTrainingCourses: '',
        priorIndustryExperienceYears: 0,
        keyPastCompaniesOrTrackRecord: '',
        compiled150WordNarrative: '',
        cvReadyForAppendixD: false,
        equitySharePercent: 100,
        isCurrentUserFounder: true,
      },
    ];
  });

  const [cvBusyByMemberId, setCvBusyByMemberId] = useState<
    Record<string, boolean>
  >({});
  const [bioBusyByMemberId, setBioBusyByMemberId] = useState<
    Record<string, boolean>
  >({});
  const [cvErrorByMemberId, setCvErrorByMemberId] = useState<
    Record<string, string>
  >({});

  const foundersOnly = useMemo(() => {
    const f = teamMembers.filter(
      (m) => m.roleClassification === 'FOUNDER_PROMOTER'
    );
    return f.length > 0 ? f : teamMembers.slice(0, 1);
  }, [teamMembers]);

  const isCoFounderMode =
    posture === 'CO_FOUNDING_DUO_OR_TRIO' || foundersOnly.length >= 2;

  /* =========================================================
     STEP 1 STATE: 7 STARTUP HATS (MULTI-OWNER) & ADVISORS
     ========================================================= */
  const savedS2 = plan.moduleFData?.step2RoleMatrixData;

  const [hatAssignments, setHatAssignments] = useState<StartupHatAssignment[]>(
    () => {
      if (savedS2?.hatAssignments?.length) {
        return HATS_CONFIG.map((cfg) => {
          const found = savedS2.hatAssignments.find(
            (h) => h.hatKey === cfg.key
          );
          if (found) {
            const ids = getHatOwnerIds(found);
            return {
              ...found,
              ownerMemberIds: ids,
              primaryOwnerMemberId: ids[0] || 'UNASSIGNED',
              backupOwnerMemberId: ids[1] || 'NONE',
            };
          }
          const f1 = teamMembers[0]?.id || 'UNASSIGNED';
          return {
            hatKey: cfg.key,
            title: cfg.name,
            scopeSummary: cfg.role,
            primaryOwnerMemberId: f1,
            backupOwnerMemberId: 'NONE',
            ownerMemberIds: f1 !== 'UNASSIGNED' ? [f1] : [],
            weeklyHours: cfg.defaultHoursSolo,
            confidence: 'HIGH_MASTERY',
          };
        });
      }
      const f1 = teamMembers[0]?.id || 'UNASSIGNED';
      const f2 = teamMembers[1]?.id;
      return HATS_CONFIG.map((cfg) => {
        const owners =
          f2 && cfg.key === 'PRODUCT_TECH_BUILD'
            ? [f2, f1]
            : f1 !== 'UNASSIGNED'
              ? [f1]
              : [];
        const conf: HatConfidenceLevel =
          cfg.key === 'OPS_LEGAL_COMPLIANCE' ||
          cfg.key === 'FINANCE_CASHFLOW_GRANTS'
            ? 'LEARNING_ON_THE_JOB'
            : 'HIGH_MASTERY';
        return {
          hatKey: cfg.key,
          title: cfg.name,
          scopeSummary: cfg.role,
          primaryOwnerMemberId: owners[0] || 'UNASSIGNED',
          backupOwnerMemberId: owners[1] || 'NONE',
          ownerMemberIds: owners,
          weeklyHours: f2 ? cfg.defaultHoursTeam : cfg.defaultHoursSolo,
          confidence: conf,
        };
      });
    }
  );

  const [advisors, setAdvisors] = useState<ExternalAdvisorItem[]>(
    savedS2?.advisors || []
  );
  const [showAddAdvisor, setShowAddAdvisor] = useState(false);
  const [newAdvisorName, setNewAdvisorName] = useState('');
  const [newAdvisorRole, setNewAdvisorRole] = useState('');
  const [newAdvisorCadence, setNewAdvisorCadence] =
    useState<ExternalAdvisorItem['cadence']>('QUARTERLY');

  /* =========================================================
     STEP 2 STATE: PERSONAL SURVIVAL BUDGET
     ========================================================= */
  const savedS3 = plan.moduleFData?.step3SurvivalBudgetData;
  const [activeBudgetFounderIdx, setActiveBudgetFounderIdx] = useState(0);

  const [founderBudgets, setFounderBudgets] = useState<
    FounderSurvivalBudgetItem[]
  >(() => {
    if (savedS3?.founderBudgets?.length) return savedS3.founderBudgets;
    return foundersOnly.map((m, idx) => ({
      memberId: m.id,
      memberName: m.fullName || `Founder ${idx + 1}`,
      presetUsed: 'LEAN_SOLO',
      ...SURVIVAL_PRESETS[0].values,
    }));
  });

  // Ensure every current founder has a survival budget entry
  const syncedBudgets = useMemo<FounderSurvivalBudgetItem[]>(() => {
    return foundersOnly.map((m, idx) => {
      const existing =
        founderBudgets.find((b) => b.memberId === m.id) || founderBudgets[idx];
      if (existing) {
        return {
          ...existing,
          memberId: m.id,
          memberName: m.fullName || existing.memberName || `Founder ${idx + 1}`,
        };
      }
      return {
        memberId: m.id,
        memberName: m.fullName || `Founder ${idx + 1}`,
        presetUsed: 'LEAN_SOLO',
        ...SURVIVAL_PRESETS[0].values,
      };
    });
  }, [foundersOnly, founderBudgets]);

  /* =========================================================
     STEP 3 STATE: SOLO GUARDRAILS / CO-FOUNDER BLIND REVEAL
     ========================================================= */
  const savedS4 = plan.moduleFData?.step4AlignmentData;
  const [alignmentTab, setAlignmentTab] = useState<'ANSWER' | 'HEATMAP'>(
    savedS4?.isRevealed ? 'HEATMAP' : 'ANSWER'
  );
  const [isAlignmentRevealed, setIsAlignmentRevealed] = useState<boolean>(
    Boolean(savedS4?.isRevealed)
  );
  const signedInFounderIdx = useMemo(() => {
    const emailNorm = (founderEmail || '').trim().toLowerCase();
    const nameNorm = (founderName || '').trim().toLowerCase();
    if (emailNorm) {
      const byEmail = foundersOnly.findIndex(
        (m) => (m.email || '').trim().toLowerCase() === emailNorm
      );
      if (byEmail >= 0) return byEmail;
    }
    if (nameNorm) {
      const byName = foundersOnly.findIndex(
        (m) => (m.fullName || '').trim().toLowerCase() === nameNorm
      );
      if (byName >= 0) return byName;
    }
    if (plan.collaboratorRole === 'CO_FOUNDER' && foundersOnly.length > 1) {
      return 1;
    }
    return 0;
  }, [foundersOnly, founderEmail, founderName, plan.collaboratorRole]);

  const isMultiAccountSeatLocked =
    plan.collaboratorRole === 'CO_FOUNDER' ||
    (plan.activeSeatsCount || 1) > 1;

  const [activeResponderIdx, setActiveResponderIdx] = useState(
    () => signedInFounderIdx
  );
  const [activeAlignmentQIdx, setActiveAlignmentQIdx] = useState(0);

  const [alignmentResponses, setAlignmentResponses] = useState<
    FounderAlignmentResponseItem[]
  >(() => savedS4?.responses || []);

  const syncedResponses = useMemo<FounderAlignmentResponseItem[]>(() => {
    return foundersOnly.map((m, idx) => {
      const found =
        alignmentResponses.find((r) => r.memberId === m.id) ||
        alignmentResponses[idx];
      if (found) {
        return {
          ...found,
          memberId: m.id,
          memberName: m.fullName || found.memberName || `Founder ${idx + 1}`,
        };
      }
      return {
        memberId: m.id,
        memberName: m.fullName || `Founder ${idx + 1}`,
        answers: {},
      };
    });
  }, [foundersOnly, alignmentResponses]);

  /* =========================================================
     STEP 4 STATE: 3-YEAR HIRING & TRUE EMPLOYER ON-COST
     ========================================================= */
  const savedS5 = plan.moduleFData?.step5HiringPlanData;
  const [hiringPosture, setHiringPosture] = useState<HiringPostureType>(
    savedS5?.hiringPosture || 'BALANCED_PAYE_HIRING'
  );
  const [otherHiringPostureText, setOtherHiringPostureText] = useState<string>(
    savedS5?.otherHiringPostureText || ''
  );
  const [plannedRoles, setPlannedRoles] = useState<PlannedRoleItem[]>(
    savedS5?.roles || []
  );

  // Step 4 (Index 4) State: Equity Split, Vesting & Unassigned Future Hire Option Pool
  const [equitySplitData, setEquitySplitData] = useState<EquitySplitStepData>(() =>
    buildAutoSeededEquitySplitData({
      step1Data: {
        teamStructurePosture: posture,
        otherTeamStructurePostureText: otherPostureText,
        teamMembers,
        executiveTeamCapabilityNarrative: '',
      },
      step2Data: {
        hatAssignments,
        advisors: [],
        executiveDivisionSummary: '',
      },
      step3Data: {
        currencyCode: currency,
        founderBudgets: syncedBudgets,
      },
      existing: plan.moduleFData?.equitySplitData,
    })
  );

  const allocatedToHiresPercent = useMemo(
    () =>
      Math.round(
        plannedRoles.reduce((sum, r) => sum + (Number(r.equityGrantPercent) || 0), 0) *
          10
      ) / 10,
    [plannedRoles]
  );
  const plannedEquityHiresCount = useMemo(
    () => plannedRoles.filter((r) => (Number(r.equityGrantPercent) || 0) > 0).length,
    [plannedRoles]
  );
  const [contractorY1, setContractorY1] = useState<number>(
    savedS5?.contractorBudgetYear1 ?? 0
  );
  const [contractorY2, setContractorY2] = useState<number>(
    savedS5?.contractorBudgetYear2 ?? 0
  );
  const [contractorY3, setContractorY3] = useState<number>(
    savedS5?.contractorBudgetYear3 ?? 0
  );

  /* =========================================================
     STEPS 5 & 6 STATE: BLIND SPOTS, GRANT NARRATIVES & BRIEF
     ========================================================= */
  const savedS6 = plan.moduleFData?.step6BlindSpotAuditData;
  const [roleDivisionSummary, setRoleDivisionSummary] = useState<string>(
    savedS2?.executiveDivisionSummary || ''
  );
  const [hiringStrategySummary, setHiringStrategySummary] = useState<string>(
    savedS5?.executiveHiringStrategyNarrative || ''
  );
  const [briefCapabilityNarrative, setBriefCapabilityNarrative] =
    useState<string>(savedS6?.executiveTeamCapabilityNarrative || '');
  const [briefGovernanceNarrative, setBriefGovernanceNarrative] =
    useState<string>(savedS6?.governanceAndVestingNarrative || '');
  const [briefHiringNarrative, setBriefHiringNarrative] = useState<string>(
    savedS6?.talentRetentionAndHiringNarrative || ''
  );
  const [isDraftingRoleSummary, setIsDraftingRoleSummary] = useState(false);
  const [isDraftingHiringSummary, setIsDraftingHiringSummary] = useState(false);
  const [isDraftingAuditBrief, setIsDraftingAuditBrief] = useState(false);

  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => savedS6?.blindSpotDecisions || {});
  const [copiedToast, setCopiedToast] = useState(false);

  /* =========================================================
     DERIVED METRICS & LIVE COMPENSATION SCHEDULE
     ========================================================= */
  const liveModFSnapshot = useMemo(
    () => ({
      promoterProfiles: {
        teamStructurePosture: posture,
        otherTeamStructurePostureText: otherPostureText,
        teamMembers,
        executiveTeamCapabilityNarrative: '',
      },
      step2RoleMatrixData: {
        hatAssignments,
        advisors,
        executiveDivisionSummary: '',
      },
      step3SurvivalBudgetData: {
        founderBudgets: syncedBudgets,
        currencyCode: currency,
      },
      step4AlignmentData: {
        responses: syncedResponses,
        isRevealed: isAlignmentRevealed,
      },
      step5HiringPlanData: {
        hiringPosture,
        otherHiringPostureText,
        roles: plannedRoles,
        contractorBudgetYear1: contractorY1,
        contractorBudgetYear2: contractorY2,
        contractorBudgetYear3: contractorY3,
      },
    }),
    [
      posture,
      otherPostureText,
      teamMembers,
      hatAssignments,
      advisors,
      syncedBudgets,
      currency,
      syncedResponses,
      isAlignmentRevealed,
      hiringPosture,
      otherHiringPostureText,
      plannedRoles,
      contractorY1,
      contractorY2,
      contractorY3,
    ]
  );

  const compSchedule = useMemo(
    () => computeModuleFCompensationSchedule(liveModFSnapshot, selectedCountry),
    [liveModFSnapshot, selectedCountry]
  );

  const totalEquityAllocated = useMemo(
    () =>
      teamMembers.reduce(
        (sum, m) => sum + Math.max(0, Number(m.equitySharePercent) || 0),
        0
      ),
    [teamMembers]
  );

  const hatWorkloadStats = useMemo(() => {
    const hrsByMember: Record<string, number> = {};
    let externalHrs = 0;
    let sharedHatsCount = 0;
    const gapHats: typeof HATS_CONFIG = [];
    let totalWeeklyHrs = 0;

    hatAssignments.forEach((h) => {
      const cfg = HATS_CONFIG.find((c) => c.key === h.hatKey);
      const owners = getHatOwnerIds(h);
      const hrs = Math.max(0, Number(h.weeklyHours) || 0);
      totalWeeklyHrs += hrs;
      if (owners.length > 1) sharedHatsCount += 1;
      if ((h.confidence === 'SKILL_GAP' || owners.length === 0) && cfg) {
        gapHats.push(cfg);
      }
      if (owners.length > 0) {
        const share = hrs / owners.length;
        owners.forEach((oid) => {
          if (oid.startsWith('EXT_') || oid === 'OTHER' || oid === 'FRACTIONAL_EXTERNAL') {
            externalHrs += share;
          } else {
            hrsByMember[oid] = (hrsByMember[oid] || 0) + share;
          }
        });
      }
    });

    const overloadedMembers = teamMembers
      .map((m, idx) => {
        const hrs = Math.round((hrsByMember[m.id] || 0) * 10) / 10;
        const { capHours, shortLabel } = getWeeklyCapacityForCommitment(
          m.weeklyCommitment
        );
        const overBy = Math.round((hrs - capHours) * 10) / 10;
        return {
          id: m.id,
          name: m.fullName.trim() || `Member ${idx + 1}`,
          hrs,
          capHours,
          shortLabel,
          overBy,
        };
      })
      .filter((entry) => entry.overBy > 0);

    return {
      hrsByMember,
      externalHrs: Math.round(externalHrs * 10) / 10,
      sharedHatsCount,
      gapHats,
      totalWeeklyHrs,
      overloadedMembers,
    };
  }, [hatAssignments, teamMembers]);

  /* =========================================================
     PERSISTENCE HELPERS (PostgreSQL + Local Session)
     ========================================================= */
  const persistStep0People = async (overrideMembers?: TeamMemberProfileItem[]) => {
    if (isVaultReadonly) return;
    const list = overrideMembers || teamMembers;
    const payload: PromoterProfilesStep1Data = {
      teamStructurePosture: posture,
      otherTeamStructurePostureText: otherPostureText,
      teamMembers: list,
      executiveTeamCapabilityNarrative: list
        .map((m) => `${m.fullName} (${m.jobTitle}): ${m.compiled150WordNarrative}`)
        .join('\n\n'),
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep1PromoterProfiles?.(payload, 20);
    await saveModuleFStep1PromoterProfilesAction({
      planId: plan.id,
      promoterProfiles: payload,
      completionPercentage: 20,
    });
  };

  const persistStep1Hats = async (overrideSummary?: string) => {
    if (isVaultReadonly) return;
    const normalizedHats = hatAssignments.map((h) => {
      const ids = getHatOwnerIds(h);
      return {
        ...h,
        ownerMemberIds: ids,
        primaryOwnerMemberId: ids[0] || 'UNASSIGNED',
        backupOwnerMemberId: ids[1] || 'NONE',
      };
    });
    const summaryText =
      (overrideSummary ?? roleDivisionSummary).trim() ||
      `${normalizedHats.filter((h) => getHatOwnerIds(h).length > 0).length}/7 core hats assigned across ${teamMembers.length} team member(s) and ${advisors.length} advisor(s).`;
    const payload: RoleMatrixStep2Data = {
      hatAssignments: normalizedHats,
      advisors,
      executiveDivisionSummary: summaryText,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep2RoleMatrix?.(payload, 40);
    await saveModuleFStep2RoleMatrixAction({
      planId: plan.id,
      roleMatrix: payload,
      completionPercentage: 40,
    });
  };

  const persistStep2Survival = async () => {
    if (isVaultReadonly) return;
    const payload: SurvivalBudgetStep3Data = {
      founderBudgets: syncedBudgets,
      currencyCode: currency,
      lastSavedAt: new Date().toISOString(),
    };
    setFounderBudgets(syncedBudgets);
    await onSaveStep3SurvivalBudget?.(payload, 60);
    await saveModuleFStep3SurvivalBudgetAction({
      planId: plan.id,
      survivalBudget: payload,
      completionPercentage: 60,
    });
  };

  const persistStep3Alignment = async (revealOverride?: boolean) => {
    if (isVaultReadonly) return;
    const payload: CoFounderAlignmentStep4Data = {
      responses: syncedResponses,
      isRevealed: revealOverride ?? isAlignmentRevealed,
      lastSavedAt: new Date().toISOString(),
    };
    setAlignmentResponses(syncedResponses);
    await onSaveStep4Alignment?.(payload, 75);
    const res = await saveModuleFStep4AlignmentAction({
      planId: plan.id,
      step4AlignmentData: payload,
      completionPercentage: 75,
    });
    if (res?.ok && 'step4AlignmentData' in res && res.step4AlignmentData) {
      if (revealOverride !== undefined || res.step4AlignmentData.isRevealed) {
        setAlignmentResponses(res.step4AlignmentData.responses || syncedResponses);
        setIsAlignmentRevealed(Boolean(res.step4AlignmentData.isRevealed));
      }
      await onSaveStep4Alignment?.(res.step4AlignmentData, 75);
    }
  };

  const persistStep4Hiring = async (overrideSummary?: string) => {
    if (isVaultReadonly) return;
    const summaryText =
      (overrideSummary ?? hiringStrategySummary).trim() ||
      `${plannedRoles.length} planned role(s) across Years 1–3.`;
    const payload: HiringPlanStep5Data = {
      hiringPosture,
      otherHiringPostureText,
      roles: plannedRoles,
      contractorBudgetYear1: contractorY1,
      contractorBudgetYear2: contractorY2,
      contractorBudgetYear3: contractorY3,
      executiveHiringStrategyNarrative: summaryText,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep5HiringPlan?.(payload, 90);
    await saveModuleFStep5HiringPlanAction({
      planId: plan.id,
      hiringPlan: payload,
      completionPercentage: 90,
    });
  };

  /* =========================================================
     DEBOUNCED AUTOSAVE (Prevents Unsaved Loss on Tab Switch)
     ========================================================= */
  const hasMountedRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      if (stepIndex === 0) void persistStep0People();
      else if (stepIndex === 1) void persistStep1Hats();
      else if (stepIndex === 2) void persistStep2Survival();
      else if (stepIndex === 3) void persistStep3Alignment();
      else if (stepIndex === 5) void persistStep4Hiring();
    }, 1500);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    posture,
    otherPostureText,
    teamMembers,
    hatAssignments,
    advisors,
    roleDivisionSummary,
    founderBudgets,
    alignmentResponses,
    isAlignmentRevealed,
    hiringPosture,
    otherHiringPostureText,
    plannedRoles,
    contractorY1,
    contractorY2,
    contractorY3,
    hiringStrategySummary,
  ]);

  /* =========================================================
     AI GRANT NARRATIVE GENERATORS (LEO App D & Innovate UK Q8)
     ========================================================= */
  const handleDraftRoleMatrixSummary = async () => {
    if (isVaultReadonly || isDraftingRoleSummary) return;
    setIsDraftingRoleSummary(true);
    try {
      const res = await generateRoleMatrixSummaryAction({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        teamMembers: teamMembers.map((m) => ({
          id: m.id,
          fullName: m.fullName || 'Founder',
          jobTitle: m.jobTitle || 'Co-Founder',
        })),
        hatAssignments: hatAssignments.map((h) => {
          const ids = getHatOwnerIds(h);
          return {
            hatKey: h.hatKey,
            title: h.title,
            primaryOwnerMemberId: ids[0] || 'UNASSIGNED',
            backupOwnerMemberId: ids[1] || 'NONE',
            weeklyHours: h.weeklyHours,
            confidence: h.confidence,
            notes: h.notes,
          };
        }),
        advisors: advisors.map((a) => ({
          name: a.name,
          roleOrSpecialty: a.roleOrSpecialty,
          organizationOrAffiliation: a.organizationOrAffiliation,
          cadence: a.cadence,
        })),
      });
      if (res?.executiveDivisionSummary) {
        setRoleDivisionSummary(res.executiveDivisionSummary);
        await persistStep1Hats(res.executiveDivisionSummary);
      }
    } finally {
      setIsDraftingRoleSummary(false);
    }
  };

  const handleDraftHiringStrategySummary = async () => {
    if (isVaultReadonly || isDraftingHiringSummary) return;
    setIsDraftingHiringSummary(true);
    try {
      const res = await generateHiringStrategySummaryAction({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        hiringPosture,
        otherHiringPostureText,
        roles: plannedRoles.map((r) => ({
          title: r.title || 'Planned Role',
          department: r.department,
          employmentMode: r.employmentMode,
          yearScheduled: r.yearScheduled,
          compensationModel: r.compensationModel || 'FULL_CASH',
          grossAnnualSalary: r.grossAnnualSalary || 0,
          equityGrantPercent: r.equityGrantPercent,
          vestingYears: r.vestingYears,
          cliffMonths: r.cliffMonths,
          isGrantReimbursableEligible: r.isGrantReimbursableEligible,
          isRdTaxCreditEligible: r.isRdTaxCreditEligible,
          sweatEquityMilestoneConditions: r.sweatEquityMilestoneConditions,
        })),
        contractorBudgetYear1: contractorY1,
        contractorBudgetYear2: contractorY2,
        contractorBudgetYear3: contractorY3,
      });
      if (res?.executiveHiringStrategyNarrative) {
        setHiringStrategySummary(res.executiveHiringStrategyNarrative);
        await persistStep4Hiring(res.executiveHiringStrategyNarrative);
      }
    } finally {
      setIsDraftingHiringSummary(false);
    }
  };

  const handleSynthesizeGrantNarratives = async () => {
    if (isVaultReadonly || isDraftingAuditBrief) return;
    setIsDraftingAuditBrief(true);
    try {
      const totalSurv = syncedBudgets.reduce(
        (s, b) => s + computeNetMonthlySurvivalForFounder(b),
        0
      );
      const totalSav = syncedBudgets.reduce(
        (s, b) => s + (Number(b.personalSavingsBuffer) || 0),
        0
      );
      const runwayNum =
        totalSurv > 0 ? Math.round((totalSav / totalSurv) * 10) / 10 : 24;
      const y1Hires = plannedRoles.filter(
        (r) =>
          r.yearScheduled === 1 && r.employmentMode !== 'CONTRACTOR_RETAINER'
      ).length;
      const y3Hires = plannedRoles.filter(
        (r) => r.employmentMode !== 'CONTRACTOR_RETAINER'
      ).length;
      const res = await generateTeamAuditAndBriefAction({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        teamMembersCount: teamMembers.length,
        promoters: teamMembers.map((m) => ({
          fullName: m.fullName || 'Founder',
          jobTitle: m.jobTitle || 'Founder',
          cvReady: Boolean(m.cvFileName || m.cvReadyForAppendixD),
        })),
        survivalRunwayMonths: runwayNum,
        monthlySurvivalBurn: totalSurv,
        unassignedHatsCount: hatWorkloadStats.gapHats.length,
        year1Fte: foundersOnly.length + y1Hires,
        year3Fte: foundersOnly.length + y3Hires,
        equityVestingPlanned: isCoFounderMode || plannedRoles.some((r) => (r.equityGrantPercent || 0) > 0),
      });
      if (res) {
        const capText =
          res.executiveTeamCapabilityNarrative || briefCapabilityNarrative;
        const liveGovLine = isCoFounderMode
          ? `Co-founders align on ${briefAlignedCount} of ${COFOUNDER_AWKWARD_QUESTIONS.length} governance questions.`
          : '';
        const rawGovText =
          res.governanceAndVestingNarrative || briefGovernanceNarrative;
        const govText =
          isCoFounderMode && briefAlignedCount > 0
            ? rawGovText.replace(
                /Co-founders align on \d+ of \d+ governance questions\.?/i,
                liveGovLine
              )
            : rawGovText;
        const hireText =
          res.talentRetentionAndHiringNarrative || briefHiringNarrative;
        setBriefCapabilityNarrative(capText);
        setBriefGovernanceNarrative(govText);
        setBriefHiringNarrative(hireText);
        const s6: TeamBlindSpotAuditBriefData = {
          blindSpots: res.blindSpots || [],
          readinessConfidence: 'READY_FOR_GRANT_AUDIT_AND_LEO_APP_D',
          executiveTeamCapabilityNarrative: capText,
          governanceAndVestingNarrative: govText,
          talentRetentionAndHiringNarrative: hireText,
          lastSavedAt: new Date().toISOString(),
        };
        await onSaveStep6BlindSpotAudit?.(s6, [], 100);
        await saveModuleFStep6BlindSpotAuditAction({
          planId: plan.id,
          blindSpotAudit: s6,
          completionPercentage: 100,
        });
      }
    } finally {
      setIsDraftingAuditBrief(false);
    }
  };

  /* =========================================================
     PHOTO & CV UPLOAD / EXTRACT / DELETE HANDLERS
     ========================================================= */
  const handlePhotoUpload = async (memberIdx: number, file?: File | null) => {
    if (!file || isVaultReadonly) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      const next = teamMembers.map((m, i) =>
        i === memberIdx ? { ...m, photoUrl: dataUrl } : m
      );
      setTeamMembers(next);
      await persistStep0People(next);
    } catch {
      // Ignore corrupt image files gracefully
    }
  };

  const handleRemovePhoto = async (memberIdx: number) => {
    if (isVaultReadonly) return;
    const next = teamMembers.map((m, i) =>
      i === memberIdx ? { ...m, photoUrl: '' } : m
    );
    setTeamMembers(next);
    await persistStep0People(next);
  };

  const handleCvFileUpload = async (memberIdx: number, file?: File | null) => {
    if (!file || isVaultReadonly) return;
    const member = teamMembers[memberIdx];
    if (!member) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setCvErrorByMemberId((prev) => ({
        ...prev,
        [member.id]: 'Please upload a CV under 4.5 MB.',
      }));
      return;
    }

    setCvBusyByMemberId((prev) => ({ ...prev, [member.id]: true }));
    setCvErrorByMemberId((prev) => ({ ...prev, [member.id]: '' }));

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read CV'));
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });

      const base64Only = dataUrl.includes(',')
        ? dataUrl.split(',')[1]
        : dataUrl;

      let plainText = '';
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        plainText = await file.text();
      }

      const parsed = await parseCvAndDraftPromoterBioAction({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        fileBase64: base64Only,
        fileMimeType: file.type || 'application/pdf',
        rawText: plainText || undefined,
        currentRoleTitle: member.jobTitle,
        candidateName: member.fullName,
      });

      const next = teamMembers.map((m, i) => {
        if (i !== memberIdx) return m;
        return {
          ...m,
          fullName: m.fullName.trim() || parsed.fullName || m.fullName,
          jobTitle: m.jobTitle.trim() || parsed.jobTitle || m.jobTitle,
          linkedInUrl: m.linkedInUrl?.trim() || parsed.linkedInUrl || '',
          relevantEducationAndDegrees:
            parsed.relevantEducationAndDegrees ||
            m.relevantEducationAndDegrees ||
            '',
          relevantTrainingCourses:
            parsed.relevantTrainingCourses || m.relevantTrainingCourses || '',
          priorIndustryExperienceYears:
            parsed.priorIndustryExperienceYears ||
            m.priorIndustryExperienceYears ||
            0,
          keyPastCompaniesOrTrackRecord:
            parsed.keyPastCompaniesOrTrackRecord ||
            m.keyPastCompaniesOrTrackRecord ||
            '',
          compiled150WordNarrative:
            parsed.compiled150WordNarrative || m.compiled150WordNarrative || '',
          cvReadyForAppendixD: true,
          cvFileName: file.name,
          cvFileSizeBytes: file.size,
          cvUploadedAt: new Date().toISOString(),
          cvBase64Data: dataUrl,
        };
      });

      setTeamMembers(next);
      await persistStep0People(next);
    } catch {
      setCvErrorByMemberId((prev) => ({
        ...prev,
        [member.id]: 'Saved CV file — could not auto-extract text.',
      }));
    } finally {
      setCvBusyByMemberId((prev) => ({ ...prev, [member.id]: false }));
    }
  };

  const handlePolishBioFromProfile = async (memberIdx: number) => {
    if (isVaultReadonly) return;
    const member = teamMembers[memberIdx];
    if (!member) return;
    setBioBusyByMemberId((prev) => ({ ...prev, [member.id]: true }));
    try {
      const seedText = [
        member.fullName,
        member.jobTitle,
        member.relevantEducationAndDegrees,
        member.relevantTrainingCourses,
        member.keyPastCompaniesOrTrackRecord,
        member.compiled150WordNarrative,
      ]
        .filter(Boolean)
        .join(' · ');

      const parsed = await parseCvAndDraftPromoterBioAction({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        rawText: seedText || `${member.fullName} — ${member.jobTitle}`,
        currentRoleTitle: member.jobTitle,
        candidateName: member.fullName,
      });

      if (parsed.compiled150WordNarrative) {
        const next = teamMembers.map((m, i) =>
          i === memberIdx
            ? {
                ...m,
                compiled150WordNarrative: parsed.compiled150WordNarrative,
              }
            : m
        );
        setTeamMembers(next);
      }
    } finally {
      setBioBusyByMemberId((prev) => ({ ...prev, [member.id]: false }));
    }
  };

  const handleDeleteCv = async (memberIdx: number) => {
    if (isVaultReadonly) return;
    const next = teamMembers.map((m, i) =>
      i === memberIdx
        ? {
            ...m,
            cvReadyForAppendixD: false,
            cvFileName: undefined,
            cvFileSizeBytes: undefined,
            cvUploadedAt: undefined,
            cvBase64Data: undefined,
          }
        : m
    );
    setTeamMembers(next);
    await persistStep0People(next);
  };

  /* =========================================================
     STEP 0: PEOPLE, PHOTOS & CV EXTRACTION
     ========================================================= */
  if (stepIndex === 0) {
    const cvUploadedCount = teamMembers.filter((m) =>
      Boolean(m.cvFileName || m.cvReadyForAppendixD)
    ).length;
    const photoUploadedCount = teamMembers.filter((m) =>
      Boolean(m.photoUrl?.trim())
    ).length;

    const safePeopleQ = Math.min(qIndex, 1);

    const peopleRightPanel = (
      <div>
        <div className="text-sm text-slate-500">Team snapshot</div>
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
          <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
            <FocusRing
              percent={Math.min(100, totalEquityAllocated)}
              size={84}
              stroke={4}
            />
            <span className="num text-base font-bold text-slate-900">
              {totalEquityAllocated}%
            </span>
          </div>
          <div>
            <div className="text-[15px] font-semibold text-slate-900">
              {teamMembers.length}{' '}
              {teamMembers.length === 1 ? 'team member' : 'team members'}
            </div>
            <div className="mt-1 text-xs leading-relaxed text-slate-500">
              {totalEquityAllocated === 100
                ? '100% equity cleanly allocated across your team.'
                : `${totalEquityAllocated}% equity allocated (${Math.max(0, 100 - totalEquityAllocated)}% unallocated / option pool).`}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Uploaded CVs</div>
            <div
              className={`num mt-1 text-xl font-semibold ${
                cvUploadedCount === teamMembers.length
                  ? 'text-emerald-800'
                  : 'text-amber-700'
              }`}
            >
              {cvUploadedCount} / {teamMembers.length}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {cvUploadedCount === teamMembers.length
                ? 'Extracted to plan model'
                : 'Upload CV to auto-extract'}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Founder photos</div>
            <div className="num mt-1 text-xl font-semibold text-slate-900">
              {photoUploadedCount} / {teamMembers.length}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Shown in Brief &amp; Plan PDF
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-slate-600">
          <div className="font-semibold text-slate-900">
            Stored in your startup model
          </div>
          <ul className="mt-2.5 space-y-2">
            <li>
              • <strong>CV extraction:</strong> Education, years of experience,
              past companies, and training power <em>Ask My Startup</em> &amp;{' '}
              <em>Grant Portal Q&amp;A</em>.
            </li>
            <li>
              • <strong>Safe CV deletion:</strong> Deleting a CV removes the
              file immediately while keeping your edited bio intact.
            </li>
            <li>
              • <strong>Operations &amp; Pricing:</strong> Everyone added here
              becomes selectable in 7 Hats, Operations stages, and Survival
              budgets.
            </li>
          </ul>
        </div>
      </div>
    );

    const peopleLeftQ0 = (
      <>
        <FocusHeading
          title="How is your founding team set up right now?"
          subtitle="Pick the setup that best matches who is building the business today."
        />
        <FocusCards<TeamStructurePostureType>
          selected={posture}
          onSelect={setPosture}
          otherValue={otherPostureText}
          onOtherChange={setOtherPostureText}
          disabled={isVaultReadonly}
          options={[
            {
              value: 'SOLO_FOUNDER_CURRENT',
              label: 'Solo founder',
              subtitle: 'Building lean solo + tools or freelancers',
              icon: <User className="h-5 w-5" />,
            },
            {
              value: 'CO_FOUNDING_DUO_OR_TRIO',
              label: 'Co-founding team',
              subtitle: '2–3 co-founders sharing equity & hats',
              icon: <Users className="h-5 w-5" />,
            },
            {
              value: 'FOUNDER_PLUS_KEY_TEAM',
              label: 'Founder + early staff',
              subtitle: 'Lead founder with key employees',
              icon: <Briefcase className="h-5 w-5" />,
            },
            {
              value: 'SOLO_ACTIVELY_RECRUITING_COFOUNDER',
              label: 'Solo — recruiting co-founder',
              subtitle: 'Starting solo while scouting a partner',
              icon: <UserPlus className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other',
              subtitle: 'Spin-out, collective, or custom structure',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />
        <FocusHelpChips
          why="Your team structure switches Step 4 automatically between Solo Guardrails and Co-Founder Alignment."
          disabled={isVaultReadonly}
        />
      </>
    );

    const peopleLeftQ1 = (
      <>
        <FocusHeading
          title="Who is on the team?"
          subtitle="Upload a photo and CV for each person — we extract your background straight into your startup model."
        />

            {/* Hairline Team Member Cards */}
            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {teamMembers.map((m, idx) => {
                const isBusy = Boolean(cvBusyByMemberId[m.id]);
                const isPolishingBio = Boolean(bioBusyByMemberId[m.id]);
                const errMsg = cvErrorByMemberId[m.id];
                const hasCv = Boolean(m.cvFileName || m.cvReadyForAppendixD);
                const bioWords = (m.compiled150WordNarrative || '')
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean).length;

                const patchMember = (patch: Partial<TeamMemberProfileItem>) => {
                  setTeamMembers((prev) =>
                    prev.map((row, j) => (j === idx ? { ...row, ...patch } : row))
                  );
                };

                return (
                  <div key={m.id} className="p-4 sm:p-5">
                    {/* Top Row: Photo Avatar + Name/Title + Equity % + Remove */}
                    <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
                      <div className="flex min-w-0 flex-1 items-center gap-3.5">
                        {/* Profile Photo Upload / Remove */}
                        <div className="relative shrink-0">
                          <label
                            title="Upload profile photo"
                            className={`block ${isVaultReadonly ? '' : 'cursor-pointer'}`}
                          >
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isVaultReadonly}
                              onChange={(e) =>
                                handlePhotoUpload(idx, e.target.files?.[0])
                              }
                              className="hidden"
                            />
                            {m.photoUrl ? (
                              <img
                                src={m.photoUrl}
                                alt={m.fullName || 'Founder'}
                                className="h-13 w-13 rounded-full border border-line object-cover"
                              />
                            ) : (
                              <div className="flex h-13 w-13 flex-col items-center justify-center rounded-full border border-dashed border-slate-300 bg-surface text-xs font-semibold text-slate-600 hover:border-emerald-700">
                                <span>{getInitials(m.fullName)}</span>
                                <span className="text-[9px] font-medium text-emerald-700">
                                  + Photo
                                </span>
                              </div>
                            )}
                          </label>
                          {m.photoUrl && !isVaultReadonly ? (
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              title="Remove photo"
                              className="absolute -right-1 -top-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-line bg-white text-[11px] text-slate-500 hover:text-slate-900"
                            >
                              ×
                            </button>
                          ) : null}
                        </div>

                        {/* Name & Title Inputs */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={m.fullName}
                              placeholder="Full name"
                              onChange={(e) =>
                                patchMember({ fullName: e.target.value })
                              }
                              className="min-w-[140px] flex-1 bg-transparent text-base font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none sm:text-[15px]"
                            />
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={m.jobTitle}
                              placeholder="Role title (e.g. Founder & CEO)"
                              onChange={(e) =>
                                patchMember({ jobTitle: e.target.value })
                              }
                              className="min-w-[140px] flex-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <select
                              aria-label="Member type"
                              disabled={isVaultReadonly}
                              value={m.roleClassification}
                              onChange={(e) =>
                                patchMember({
                                  roleClassification: e.target
                                    .value as TeamMemberClassificationType,
                                })
                              }
                              className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 outline-none sm:text-xs"
                            >
                              <option value="FOUNDER_PROMOTER">
                                Founder / Co-founder
                              </option>
                              <option value="KEY_TEAM_MEMBER">
                                Key employee
                              </option>
                              <option value="FRACTIONAL_EXECUTIVE">
                                Fractional / contractor
                              </option>
                              <option value="ADVISOR_BOARD">Advisor</option>
                              <option value="OTHER">Other</option>
                            </select>

                            <select
                              aria-label="Weekly commitment"
                              disabled={isVaultReadonly}
                              value={m.weeklyCommitment}
                              onChange={(e) =>
                                patchMember({
                                  weeklyCommitment: e.target
                                    .value as TeamWeeklyCommitmentType,
                                })
                              }
                              className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 outline-none sm:text-xs"
                            >
                              <option value="FULL_TIME_40H_PLUS">
                                Full-time (40h+/wk)
                              </option>
                              <option value="PART_TIME_20_TO_30H">
                                Part-time (20–30h/wk)
                              </option>
                              <option value="EVENING_WEEKEND_10_TO_15H">
                                Evenings &amp; weekends
                              </option>
                              <option value="FRACTIONAL_ADVISORY_2_TO_5H">
                                Advisory (2–5h/mo)
                              </option>
                              <option value="OTHER">Other</option>
                            </select>

                            <input
                              type="email"
                              disabled={isVaultReadonly}
                              value={m.email || ''}
                              placeholder="Email (used for co-founder seat match)"
                              onChange={(e) =>
                                patchMember({ email: e.target.value })
                              }
                              className="min-w-[160px] flex-1 rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-xs"
                            />

                            <input
                              type="url"
                              disabled={isVaultReadonly}
                              value={m.linkedInUrl || ''}
                              placeholder="LinkedIn URL (optional)"
                              onChange={(e) =>
                                patchMember({ linkedInUrl: e.target.value })
                              }
                              className="min-w-[140px] flex-1 rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Equity % & Remove */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        <label className="num inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-slate-700">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={isVaultReadonly}
                            value={m.equitySharePercent ?? 0}
                            onChange={(e) =>
                              patchMember({
                                equitySharePercent: Math.min(
                                  100,
                                  Math.max(0, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            className="w-9 bg-transparent text-right text-base font-semibold text-slate-900 outline-none sm:text-xs"
                          />
                          <span className="text-slate-400">% eq</span>
                        </label>

                        {teamMembers.length > 1 && !isVaultReadonly ? (
                          <button
                            type="button"
                            onClick={() =>
                              setTeamMembers((prev) =>
                                prev.filter((_, j) => j !== idx)
                              )
                            }
                            aria-label="Remove team member"
                            className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {m.roleClassification === 'OTHER' ? (
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={m.otherRoleClassificationText || ''}
                        onChange={(e) =>
                          patchMember({
                            otherRoleClassificationText: e.target.value,
                          })
                        }
                        placeholder="Describe custom role..."
                        className="mt-2.5 w-full rounded-lg border border-line px-2.5 py-1.5 text-base text-slate-800 outline-none sm:text-xs"
                      />
                    ) : null}

                    {/* CV Upload / Extracted Model Facts / Delete Strip */}
                    <div
                      className={`mt-3.5 rounded-xl border p-3 ${
                        hasCv
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-line bg-surface'
                      }`}
                    >
                      {hasCv ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-800">
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                              <span className="num truncate font-medium">
                                {m.cvFileName || 'CV Ready for Appendix D'}
                              </span>
                              <span className="text-emerald-800">
                                · Stored in model
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {m.cvBase64Data ? (
                                <a
                                  href={m.cvBase64Data}
                                  download={m.cvFileName || 'founder-cv.pdf'}
                                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-surface"
                                >
                                  <Download className="h-3 w-3" />
                                  Download
                                </a>
                              ) : null}
                              {!isVaultReadonly ? (
                                <>
                                  <label className="cursor-pointer rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-surface">
                                    <input
                                      type="file"
                                      accept=".pdf,.doc,.docx,.txt"
                                      disabled={isBusy}
                                      onChange={(e) =>
                                        handleCvFileUpload(
                                          idx,
                                          e.target.files?.[0]
                                        )
                                      }
                                      className="hidden"
                                    />
                                    {isBusy ? 'Extracting…' : 'Replace CV'}
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCv(idx)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Delete CV
                                  </button>
                                </>
                              ) : null}
                            </div>
                          </div>

                          {/* Editable Structured Model Facts Extracted from CV */}
                          <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-emerald-200/70 pt-2.5 sm:grid-cols-2">
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={m.relevantEducationAndDegrees || ''}
                              onChange={(e) =>
                                patchMember({
                                  relevantEducationAndDegrees: e.target.value,
                                })
                              }
                              placeholder="Education / qualifications"
                              className="rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1 text-base text-slate-800 outline-none sm:text-xs"
                            />
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={m.keyPastCompaniesOrTrackRecord || ''}
                              onChange={(e) =>
                                patchMember({
                                  keyPastCompaniesOrTrackRecord: e.target.value,
                                })
                              }
                              placeholder="Past companies & track record"
                              className="rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1 text-base text-slate-800 outline-none sm:text-xs"
                            />
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={m.relevantTrainingCourses || ''}
                              onChange={(e) =>
                                patchMember({
                                  relevantTrainingCourses: e.target.value,
                                })
                              }
                              placeholder="Courses (e.g. LEO SYOB, New Frontiers)"
                              className="rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1 text-base text-slate-800 outline-none sm:text-xs"
                            />
                            <label className="flex items-center justify-between rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1 text-xs text-slate-600">
                              <span>Industry experience (yrs)</span>
                              <input
                                type="number"
                                min={0}
                                max={50}
                                disabled={isVaultReadonly}
                                value={m.priorIndustryExperienceYears ?? 0}
                                onChange={(e) =>
                                  patchMember({
                                    priorIndustryExperienceYears: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  })
                                }
                                className="num w-12 bg-transparent text-right text-base font-semibold text-slate-900 outline-none sm:text-xs"
                              />
                            </label>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-slate-600">
                            <strong className="text-slate-800">
                              Upload CV (PDF / DOCX / TXT)
                            </strong>{' '}
                            — extracts background into your model &amp; drafts
                            the 150-word bio
                          </div>
                          {!isVaultReadonly ? (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50">
                              <FileUp className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.txt"
                                disabled={isBusy}
                                onChange={(e) =>
                                  handleCvFileUpload(idx, e.target.files?.[0])
                                }
                                className="hidden"
                              />
                              {isBusy ? 'Extracting CV…' : '+ Upload CV'}
                            </label>
                          ) : null}
                        </div>
                      )}
                      {errMsg ? (
                        <div className="mt-1.5 text-[11px] text-amber-800">
                          {errMsg}
                        </div>
                      ) : null}
                    </div>

                    {/* 150-Word Grant & Investor Bio */}
                    <div className="mt-3 rounded-xl bg-surface p-3.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-600">
                          150-word grant &amp; investor bio{' '}
                          <span className="num text-slate-400">
                            ({bioWords}w)
                          </span>
                        </span>
                        {!isVaultReadonly ? (
                          <button
                            type="button"
                            disabled={isPolishingBio || isBusy}
                            onClick={() => handlePolishBioFromProfile(idx)}
                            className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline disabled:opacity-50"
                          >
                            <RotateCw
                              className={`h-3 w-3 ${isPolishingBio ? 'animate-spin' : ''}`}
                            />
                            {isPolishingBio ? 'Drafting…' : 'Polish with AI'}
                          </button>
                        ) : null}
                      </div>
                      <textarea
                        rows={3}
                        disabled={isVaultReadonly}
                        value={m.compiled150WordNarrative}
                        onChange={(e) =>
                          patchMember({
                            compiled150WordNarrative: e.target.value,
                          })
                        }
                        placeholder="Summarize relevant domain experience, technical/commercial proof, and role in delivering this venture..."
                        className="doc w-full resize-none bg-transparent text-base leading-relaxed text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:text-slate-400 outline-none sm:text-[14.5px]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {!isVaultReadonly && teamMembers.length < 8 ? (
              <button
                type="button"
                onClick={() => {
                  const newId = `member-${Date.now().toString(36)}`;
                  setTeamMembers((prev) => [
                    ...prev,
                    {
                      id: newId,
                      fullName: '',
                      roleClassification: 'FOUNDER_PROMOTER',
                      jobTitle: 'Co-Founder',
                      photoUrl: '',
                      linkedInUrl: '',
                      email: '',
                      weeklyCommitment: 'FULL_TIME_40H_PLUS',
                      relevantEducationAndDegrees: '',
                      relevantTrainingCourses: '',
                      priorIndustryExperienceYears: 0,
                      keyPastCompaniesOrTrackRecord: '',
                      compiled150WordNarrative: '',
                      cvReadyForAppendixD: false,
                      equitySharePercent: 0,
                    },
                  ]);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-700" />
                Add co-founder or key team member
              </button>
            ) : null}

            <FocusHelpChips
              why="Grant panels score promoter track record alongside your market and product — uploading your CV grounds every answer across the app."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="[Team] Upload up-to-date CVs for all founders for Grant Appendix D."
              disabled={isVaultReadonly}
            />
      </>
    );

    return (
      <FocusSplitLayout
        stepLabel="People"
        questionIndex={safePeopleQ}
        totalQuestions={2}
        canGoBack={safePeopleQ > 0}
        nextLabel={safePeopleQ === 0 ? 'Next' : 'Next: 7 Hats'}
        isSaving={isSaving}
        onBack={() => {
          if (safePeopleQ > 0) setQIndex(safePeopleQ - 1);
        }}
        onNext={async () => {
          if (safePeopleQ === 0) {
            setQIndex(1);
          } else {
            setIsSaving(true);
            try {
              await persistStep0People();
            } finally {
              setIsSaving(false);
            }
            onStepChange(1);
          }
        }}
        leftContent={safePeopleQ === 0 ? peopleLeftQ0 : peopleLeftQ1}
        rightContent={peopleRightPanel}
        rightTitle="Team snapshot"
      />
    );
  }

  /* =========================================================
     STEP 1: 7 STARTUP HATS (MULTI-OWNER) & ADVISORS
     ========================================================= */
  if (stepIndex === 1) {
    const peopleChips = [
      ...teamMembers.map((m, idx) => ({
        id: m.id,
        label: m.fullName.trim()
          ? m.fullName.trim().split(' ')[0]
          : `Member ${idx + 1}`,
        fullName: m.fullName.trim() || `Member ${idx + 1}`,
      })),
      ...EXTERNAL_OWNER_TAGS.map((e) => ({
        id: e.id,
        label: e.label,
        fullName: e.label,
      })),
    ];

    const toggleHatOwner = (hatIdx: number, ownerId: string) => {
      if (isVaultReadonly) return;
      setHatAssignments((prev) =>
        prev.map((h, i) => {
          if (i !== hatIdx) return h;
          const cur = getHatOwnerIds(h);
          const next = cur.includes(ownerId)
            ? cur.filter((x) => x !== ownerId)
            : [...cur, ownerId];
          return {
            ...h,
            ownerMemberIds: next,
            primaryOwnerMemberId: next[0] || 'UNASSIGNED',
            backupOwnerMemberId: next[1] || 'NONE',
          };
        })
      );
    };

    const cycleConfidence = (hatIdx: number) => {
      if (isVaultReadonly) return;
      setHatAssignments((prev) =>
        prev.map((h, i) => {
          if (i !== hatIdx) return h;
          const next: HatConfidenceLevel =
            h.confidence === 'HIGH_MASTERY'
              ? 'LEARNING_ON_THE_JOB'
              : h.confidence === 'LEARNING_ON_THE_JOB'
                ? 'SKILL_GAP'
                : 'HIGH_MASTERY';
          return { ...h, confidence: next };
        })
      );
    };

    const confLabel = (c: HatConfidenceLevel) =>
      c === 'HIGH_MASTERY' ? 'Strong' : c === 'SKILL_GAP' ? 'Gap' : 'Learning';

    const safeHatsQ = Math.min(qIndex, 1);

    const hatsLeftQ0 = (
      <>
        <FocusHeading
          title="Who wears each of the 7 startup hats?"
          subtitle="Click one or multiple people on any hat to share ownership (first picked is Lead). Click a confidence badge to cycle Strong · Learning · Gap."
        />

            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {hatAssignments.map((h, hIdx) => {
                const cfg = HATS_CONFIG[hIdx];
                const selectedIds = getHatOwnerIds(h);
                const hasOther = selectedIds.includes('OTHER');

                return (
                  <div key={h.hatKey} className="p-4 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14.5px] font-semibold text-slate-900">
                            {cfg?.name || h.title}
                          </span>
                          {selectedIds.length > 1 ? (
                            <span className="text-[11px] font-medium text-emerald-700">
                              Shared ({selectedIds.length})
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {cfg?.role || h.scopeSummary}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isVaultReadonly}
                          onClick={() => cycleConfidence(hIdx)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                            h.confidence === 'HIGH_MASTERY'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : h.confidence === 'SKILL_GAP'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-line bg-surface text-slate-600'
                          }`}
                        >
                          {confLabel(h.confidence)}
                        </button>

                        <label className="num inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-xs">
                          <input
                            type="number"
                            min={0}
                            max={60}
                            disabled={isVaultReadonly}
                            value={h.weeklyHours}
                            onChange={(e) => {
                              const hrs = Math.min(
                                60,
                                Math.max(0, Number(e.target.value) || 0)
                              );
                              setHatAssignments((prev) =>
                                prev.map((row, j) =>
                                  j === hIdx
                                    ? { ...row, weeklyHours: hrs }
                                    : row
                                )
                              );
                            }}
                            className="w-7 bg-transparent text-right text-base font-semibold text-slate-900 outline-none sm:text-xs"
                          />
                          <span className="text-slate-400">h/wk</span>
                        </label>
                      </div>
                    </div>

                    {/* Multi-Select People Chips */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {peopleChips.map((chip) => {
                        const pos = selectedIds.indexOf(chip.id);
                        const active = pos >= 0;
                        const isLead = pos === 0 && selectedIds.length > 1;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() => toggleHatOwner(hIdx, chip.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                              active
                                ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-800'
                                : 'border-line bg-white font-medium text-slate-600 hover:bg-surface'
                            }`}
                          >
                            <span>
                              {active ? '✓' : '+'} {chip.label}
                            </span>
                            {isLead ? (
                              <span className="rounded-full bg-emerald-700 px-1.5 py-0.2 text-[9.5px] font-semibold text-white">
                                Lead
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                      {selectedIds.length === 0 ? (
                        <span className="ml-1 text-xs text-amber-700">
                          Unassigned — pick owner or flag hire
                        </span>
                      ) : null}
                    </div>

                    {hasOther ? (
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={h.otherOwnerText || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHatAssignments((prev) =>
                            prev.map((row, j) =>
                              j === hIdx ? { ...row, otherOwnerText: val } : row
                            )
                          );
                        }}
                        placeholder="Specify external agency, partner, or custom owner..."
                        className="mt-2 w-full rounded-lg border border-line px-2.5 py-1.5 text-base text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
      </>
    );

    const hatsLeftQ1 = (
      <>
        <FocusHeading
          title="Who advises or mentors you from outside?"
          subtitle="Optional — add LEO mentors, domain experts, or accountants who guide you."
        />

            {/* External Advisors & Mentors Strip */}
            <div className="mt-6 rounded-2xl border border-line bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    External advisors &amp; mentors ({advisors.length})
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    LEO mentors, domain experts, or chartered accountants
                  </div>
                </div>
                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={() => setShowAddAdvisor((v) => !v)}
                    className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-surface"
                  >
                    {showAddAdvisor ? 'Close' : '+ Add advisor'}
                  </button>
                ) : null}
              </div>

              {advisors.length > 0 ? (
                <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-1">
                  {advisors.map((adv, aIdx) => (
                    <div
                      key={adv.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">
                          {adv.name}
                        </span>
                        <span className="text-slate-500">
                          {' '}
                          · {adv.roleOrSpecialty} ({adv.cadence.toLowerCase()})
                        </span>
                      </div>
                      {!isVaultReadonly ? (
                        <button
                          type="button"
                          onClick={() =>
                            setAdvisors((prev) =>
                              prev.filter((_, j) => j !== aIdx)
                            )
                          }
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              {showAddAdvisor && !isVaultReadonly ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="text"
                    value={newAdvisorName}
                    onChange={(e) => setNewAdvisorName(e.target.value)}
                    placeholder="Advisor name"
                    className="min-w-[120px] flex-1 rounded-lg border border-line px-2.5 py-1.5 text-base outline-none sm:text-xs"
                  />
                  <input
                    type="text"
                    value={newAdvisorRole}
                    onChange={(e) => setNewAdvisorRole(e.target.value)}
                    placeholder="Specialty (e.g. LEO Mentor)"
                    className="min-w-[140px] flex-1 rounded-lg border border-line px-2.5 py-1.5 text-base outline-none sm:text-xs"
                  />
                  <select
                    value={newAdvisorCadence}
                    onChange={(e) =>
                      setNewAdvisorCadence(
                        e.target.value as ExternalAdvisorItem['cadence']
                      )
                    }
                    className="rounded-lg border border-line bg-surface px-2 py-1.5 text-base sm:text-xs"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="BI_WEEKLY">Bi-weekly</option>
                    <option value="AD_HOC">Ad-hoc</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAdvisorName.trim()) return;
                      setAdvisors((prev) => [
                        ...prev,
                        {
                          id: `adv-${Date.now().toString(36)}`,
                          name: newAdvisorName.trim(),
                          roleOrSpecialty:
                            newAdvisorRole.trim() || 'Startup Advisor',
                          cadence: newAdvisorCadence,
                        },
                      ]);
                      setNewAdvisorName('');
                      setNewAdvisorRole('');
                      setShowAddAdvisor(false);
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Add
                  </button>
                </div>
              ) : null}
            </div>
      </>
    );

    const hatsRightPanel = (
      <div>
          <div className="text-sm text-slate-500">
            Weekly workload &amp; shared coverage
          </div>
          <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
            {hatWorkloadStats.totalWeeklyHrs} hrs / wk
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hatWorkloadStats.sharedHatsCount}{' '}
            {hatWorkloadStats.sharedHatsCount === 1 ? 'hat' : 'hats'} shared
            across multiple people
          </div>

          <div className="mt-5 rounded-2xl border border-line bg-white p-5">
            <div className="text-xs font-semibold text-slate-900">
              Estimated weekly load per team member
            </div>
            <div className="mt-3 space-y-3.5">
              {teamMembers.map((m, idx) => {
                const hrs =
                  Math.round((hatWorkloadStats.hrsByMember[m.id] || 0) * 10) /
                  10;
                const { capHours, shortLabel } = getWeeklyCapacityForCommitment(
                  m.weeklyCommitment
                );
                const pct = Math.min(100, Math.round((hrs / capHours) * 100));
                const overBy = Math.round((hrs - capHours) * 10) / 10;
                const overload = overBy > 0;
                return (
                  <div key={m.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-800">
                        {m.fullName.trim() || `Member ${idx + 1}`}{' '}
                        <span className="font-normal text-slate-400">
                          · {shortLabel}
                        </span>
                      </span>
                      <span
                        className={`num shrink-0 ${
                          overload
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {hrs}h / {capHours}h cap
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface">
                      <div
                        className={`h-full rounded-full transition-all ${
                          overload ? 'bg-amber-600' : 'bg-emerald-700'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {overload ? (
                      <div className="mt-1 text-[11.5px] font-medium text-amber-800">
                        Over {shortLabel.toLowerCase()} capacity by{' '}
                        <span className="num font-semibold">+{overBy}h/wk</span>{' '}
                        — share a hat, reduce hours, or assign external support.
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
              External / fractional support:{' '}
              <strong className="num text-slate-800">
                {hatWorkloadStats.externalHrs}h/wk
              </strong>
            </div>
          </div>

          {hatWorkloadStats.overloadedMembers.length > 0 ? (
            <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs">
              <div className="font-semibold text-amber-950">
                Capacity warning:{' '}
                {hatWorkloadStats.overloadedMembers
                  .map((o) => `${o.name} (+${o.overBy}h)`)
                  .join(', ')}
              </div>
              <p className="mt-1 leading-relaxed text-amber-900/90">
                Assigned hat hours exceed their{' '}
                <strong>
                  {hatWorkloadStats.overloadedMembers
                    .map((o) => `${o.shortLabel.toLowerCase()} (${o.capHours}h/wk)`)
                    .join(' / ')}
                </strong>{' '}
                availability set in <strong>People</strong>. Split shared hats
                with a co-founder, trim weekly hours, or add a fractional/hired
                role.
              </p>
            </div>
          ) : null}

          {hatWorkloadStats.gapHats.length > 0 ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
              <div className="font-semibold text-amber-900">
                {hatWorkloadStats.gapHats.length} Skill{' '}
                {hatWorkloadStats.gapHats.length === 1 ? 'Gap' : 'Gaps'} Flagged
              </div>
              <p className="mt-1 leading-relaxed text-amber-900/80">
                <strong>
                  {hatWorkloadStats.gapHats.map((g) => g.name).join(', ')}
                </strong>{' '}
                — ready to add with 1 click in <strong>Hiring</strong>.
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
              <div className="font-semibold text-emerald-900">
                All 7 hats covered cleanly
              </div>
              <div className="mt-0.5 text-emerald-800/80">
                No unassigned roles or critical skill gaps.
              </div>
            </div>
          )}

          {/* Assessor Division Summary (LEO / Innovate UK Q8) */}
          <div className="mt-4 rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900">
                Assessor role-division summary
              </div>
              {!isVaultReadonly ? (
                <button
                  type="button"
                  disabled={isDraftingRoleSummary}
                  onClick={() => void handleDraftRoleMatrixSummary()}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-50"
                >
                  <SlidersHorizontal className="h-3 w-3 text-emerald-700" />
                  {isDraftingRoleSummary ? 'Drafting…' : 'Draft with AI'}
                </button>
              ) : null}
            </div>
            <textarea
              rows={3}
              disabled={isVaultReadonly}
              value={roleDivisionSummary}
              onChange={(e) => setRoleDivisionSummary(e.target.value)}
              placeholder="Optional grant-ready summary of how the 7 hats and advisors cover execution..."
              className="mt-2 w-full rounded-xl border border-line bg-surface/50 px-3 py-2 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="7 Hats"
        questionIndex={safeHatsQ}
        totalQuestions={2}
        canGoBack
        nextLabel={safeHatsQ === 0 ? 'Next' : 'Next: Survival'}
        isSaving={isSaving}
        onBack={() => {
          if (safeHatsQ > 0) setQIndex(safeHatsQ - 1);
          else onStepChange(0);
        }}
        onNext={async () => {
          if (safeHatsQ === 0) {
            setQIndex(1);
          } else {
            setIsSaving(true);
            try {
              await persistStep1Hats();
            } finally {
              setIsSaving(false);
            }
            onStepChange(2);
          }
        }}
        leftContent={safeHatsQ === 0 ? hatsLeftQ0 : hatsLeftQ1}
        rightContent={hatsRightPanel}
        rightTitle="Workload"
      />
    );
  }

  /* =========================================================
     STEP 2: PERSONAL SURVIVAL BUDGET
     ========================================================= */
  if (stepIndex === 2) {
    const safeIdx = Math.min(
      activeBudgetFounderIdx,
      Math.max(0, syncedBudgets.length - 1)
    );
    const curBudget = syncedBudgets[safeIdx];
    const curNetNeed = curBudget
      ? computeNetMonthlySurvivalForFounder(curBudget)
      : 0;
    const totalCombinedMonthlyNeed = syncedBudgets.reduce(
      (s, b) => s + computeNetMonthlySurvivalForFounder(b),
      0
    );
    const totalSavings = syncedBudgets.reduce(
      (s, b) => s + (Number(b.personalSavingsBuffer) || 0),
      0
    );
    const runwayMonths =
      totalCombinedMonthlyNeed > 0
        ? Math.round((totalSavings / totalCombinedMonthlyNeed) * 10) / 10
        : 24;

    const patchCurrentBudget = (patch: Partial<FounderSurvivalBudgetItem>) => {
      if (isVaultReadonly) return;
      setFounderBudgets(
        syncedBudgets.map((b, i) => (i === safeIdx ? { ...b, ...patch } : b))
      );
    };

    const safeSurvQ = Math.min(qIndex, 1);

    const founderTabsStrip =
      syncedBudgets.length > 1 ? (
        <div className="mt-6 inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1">
          {syncedBudgets.map((b, i) => (
            <button
              key={b.memberId}
              type="button"
              onClick={() => setActiveBudgetFounderIdx(i)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                safeIdx === i
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {b.memberName} (
              {formatPlanCurrency(
                computeNetMonthlySurvivalForFounder(b),
                currency
              )}
              /mo)
            </button>
          ))}
        </div>
      ) : null;

    const survLeftQ0 = (
      <>
        <FocusHeading
          title="What is the minimum you need to live on each month?"
          subtitle={
            selectedCountry === 'IE' || selectedCountry === 'GB'
              ? 'Required by UK Start Up Loans and Irish LEO assessors — cascades directly into Month 1 founder drawings.'
              : 'Your personal monthly baseline — cascades directly into Month 1 founder drawings and runway.'
          }
        />
        {founderTabsStrip}

        {/* Quick Presets */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {SURVIVAL_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isVaultReadonly}
              onClick={() =>
                patchCurrentBudget({
                  presetUsed: p.id,
                  ...p.values,
                })
              }
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                curBudget?.presetUsed === p.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-line bg-surface text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {curBudget ? (
          <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
            {(
              [
                [
                  'Housing, rent/mortgage & bills',
                  'housingAndUtilities',
                  false,
                ],
                [
                  'Food & household essentials',
                  'groceriesAndEssentials',
                  false,
                ],
                ['Transport & commute', 'transportAndCommute', false],
                ['Loan or car repayments', 'debtAndLoanCommitments', false],
                ['Childcare & family commitments', 'dependentsAndFamily', false],
                [
                  'Partner or side-income offset (subtracted)',
                  'incomeOffsetCushion',
                  true,
                ],
              ] as const
            ).map(([label, key, isSub]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
              >
                <span
                  className={`text-sm ${
                    isSub ? 'text-emerald-800' : 'text-slate-800'
                  }`}
                >
                  {label}
                </span>
                <span className="num flex items-center gap-1 text-base">
                  <span className="text-slate-400">
                    {isSub ? `−${currencySym}` : currencySym}
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={isVaultReadonly}
                    value={curBudget[key] || 0}
                    onChange={(e) =>
                      patchCurrentBudget({
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-24 rounded-lg border border-line px-2.5 py-1 text-right text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                </span>
              </label>
            ))}
          </div>
        ) : null}
      </>
    );

    const survLeftQ1 = (
      <>
        <FocusHeading
          title="How much personal savings do you have set aside?"
          subtitle="Liquid personal cash reserved for living runway while the business ramps up."
        />
        {founderTabsStrip}
        {curBudget ? (
          <FocusSlider
            value={curBudget.personalSavingsBuffer || 0}
            min={0}
            max={100000}
            step={1000}
            prefix={currencySym}
            onChange={(val) =>
              patchCurrentBudget({ personalSavingsBuffer: val })
            }
            benchmarkLabel={`Use 6-month buffer (${formatPlanCurrency(curNetNeed * 6, currency)})`}
            onUseBenchmark={() =>
              patchCurrentBudget({ personalSavingsBuffer: curNetNeed * 6 })
            }
            disabled={isVaultReadonly}
          />
        ) : null}
        <FocusHelpChips
          why="Most IE LEO and UK grants reimburse after expenditure — 6 months of personal runway is the standard assessor comfort zone."
          disabled={isVaultReadonly}
        />
      </>
    );

    const survRightPanel = (
      <div>
          <div className="text-sm text-slate-500">Minimum founder drawings</div>
          <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
            {formatPlanCurrency(totalCombinedMonthlyNeed, currency)}
            <span className="text-lg font-normal text-slate-400"> / mo</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {syncedBudgets.length > 1
              ? `Combined across ${syncedBudgets.length} founders (${curBudget?.memberName}: ${formatPlanCurrency(curNetNeed, currency)}/mo)`
              : 'Cascades directly into Month 1 Payroll/Drawings in Pricing'}
          </div>

          <div className="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
            <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
              <FocusRing
                percent={Math.min(100, Math.round((runwayMonths / 12) * 100))}
                size={84}
                stroke={4}
              />
              <div className="flex flex-col items-center leading-none">
                <span className="num text-base font-bold text-slate-900">
                  {runwayMonths}
                </span>
                <span className="mt-0.5 text-[10px] font-medium text-slate-500">
                  months
                </span>
              </div>
            </div>
            <div>
              <div className="text-[15px] font-semibold text-slate-900">
                Personal savings runway
              </div>
              <div className="mt-1 text-xs leading-relaxed text-slate-500">
                {formatPlanCurrency(totalSavings, currency)} liquid buffer
                before company revenue covers full drawings.
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-slate-600">
            <div className="font-semibold text-slate-900">
              {selectedCountry === 'IE' || selectedCountry === 'GB'
                ? 'Grant reimbursement bridge check'
                : 'Personal runway safety check'}
            </div>
            <p className="mt-1.5">
              {selectedCountry === 'IE' || selectedCountry === 'GB' ? (
                <>
                  Most IE LEO &amp; UK grants reimburse <strong>after</strong>{' '}
                  expenditure.{' '}
                  {runwayMonths >= 6
                    ? `With ${runwayMonths} months of personal buffer, you clear the 6-month assessor safety benchmark.`
                    : `Under 6 months of personal buffer (${runwayMonths}m) — keep early fixed overheads lean or bridge via side-income/Start Up Loan.`}
                </>
              ) : runwayMonths >= 6 ? (
                `With ${runwayMonths} months of personal buffer, you have a healthy runway before relying on full founder salary.`
              ) : (
                `Under 6 months of personal buffer (${runwayMonths}m) — keep early fixed overheads lean or bridge with consulting / side income.`
              )}
            </p>
          </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Survival"
        questionIndex={safeSurvQ}
        totalQuestions={2}
        canGoBack
        nextLabel={
          safeSurvQ === 0
            ? 'Next'
            : `Next: ${isCoFounderMode ? 'Alignment' : 'Guardrails'}`
        }
        isSaving={isSaving}
        onBack={() => {
          if (safeSurvQ > 0) setQIndex(safeSurvQ - 1);
          else onStepChange(1);
        }}
        onNext={async () => {
          if (safeSurvQ === 0) {
            setQIndex(1);
          } else {
            setIsSaving(true);
            try {
              await persistStep2Survival();
            } finally {
              setIsSaving(false);
            }
            onStepChange(3);
          }
        }}
        leftContent={safeSurvQ === 0 ? survLeftQ0 : survLeftQ1}
        rightContent={survRightPanel}
        rightTitle="Survival"
      />
    );
  }

  /* =========================================================
     STEP 3: SOLO GUARDRAILS vs. CO-FOUNDER BLIND REVEAL
     ========================================================= */
  if (stepIndex === 3) {
    const activeQuestionBank = isCoFounderMode
      ? COFOUNDER_AWKWARD_QUESTIONS
      : SOLO_GUARDRAIL_QUESTIONS;
    const safeRespIdx = Math.min(
      activeResponderIdx,
      Math.max(0, syncedResponses.length - 1)
    );
    const safeQIdx = Math.min(
      activeAlignmentQIdx,
      activeQuestionBank.length - 1
    );
    const activeQ = activeQuestionBank[safeQIdx];
    const currentResp = syncedResponses[safeRespIdx];
    const currentAns: AwkwardQuestionAnswerItem | undefined =
      currentResp?.answers?.[activeQ.key];

    const handleSelectAlignmentAnswer = (
      questionKey: AwkwardQuestionKey,
      selectedOption: string,
      otherText?: string
    ) => {
      if (isVaultReadonly) return;
      const next = syncedResponses.map((r, i) => {
        if (i !== safeRespIdx) return r;
        const nextAnswers = {
          ...r.answers,
          [questionKey]: {
            questionKey,
            selectedOption,
            otherText:
              selectedOption === 'OTHER'
                ? otherText ?? r.answers?.[questionKey]?.otherText ?? ''
                : undefined,
          },
        };
        return {
          ...r,
          answers: nextAnswers,
          completedAt:
            Object.keys(nextAnswers).length >= activeQuestionBank.length
              ? new Date().toISOString()
              : r.completedAt,
        };
      });
      setAlignmentResponses(next);
    };

    // SOLO GUARDRAILS VIEW
    if (!isCoFounderMode) {
      const answeredSoloCount = SOLO_GUARDRAIL_QUESTIONS.filter((q) =>
        Boolean(syncedResponses[0]?.answers?.[q.key]?.selectedOption)
      ).length;

      const soloLeftContent = (
        <>
          <FocusHeading title={activeQ.title} subtitle={activeQ.subtitle} />

          <div className="mt-5 flex flex-wrap gap-1.5">
            {SOLO_GUARDRAIL_QUESTIONS.map((qItem, idx) => {
              const done = Boolean(
                syncedResponses[0]?.answers?.[qItem.key]?.selectedOption
              );
              return (
                <button
                  key={qItem.key}
                  type="button"
                  onClick={() => setActiveAlignmentQIdx(idx)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    safeQIdx === idx
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : done
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-line bg-surface text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {qItem.categoryLabel}
                </button>
              );
            })}
          </div>

          <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
            {activeQ.options.map((opt) => {
              const isSel = currentAns?.selectedOption === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() =>
                    handleSelectAlignmentAnswer(activeQ.key, opt.value)
                  }
                  className={`flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition ${
                    isSel ? 'bg-emerald-50/70' : 'hover:bg-surface'
                  }`}
                >
                  <span
                    className={`text-sm ${
                      isSel
                        ? 'font-semibold text-slate-900'
                        : 'font-medium text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span
                    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                      isSel
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSel ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {currentAns?.selectedOption === 'OTHER' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={currentAns.otherText || ''}
              onChange={(e) =>
                handleSelectAlignmentAnswer(
                  activeQ.key,
                  'OTHER',
                  e.target.value
                )
              }
              placeholder="Write your custom rule..."
              className="mt-3 w-full rounded-xl border border-line px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
            />
          ) : null}

          <FocusHelpChips
            why="Grant panels and lenders check key-person risk on solo founders — setting clear continuity and savings rules shows operational maturity."
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText={`[Team] Decide solo guardrail for ${activeQ.categoryLabel}: ${activeQ.title}`}
            disabled={isVaultReadonly}
          />
        </>
      );

      const soloRightPanel = (
        <div>
          <div className="text-sm text-slate-500">Solo resilience score</div>
          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
            <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
              <FocusRing
                percent={Math.round(
                  (answeredSoloCount / SOLO_GUARDRAIL_QUESTIONS.length) * 100
                )}
                size={84}
                stroke={4}
              />
              <span className="num text-base font-bold text-slate-900">
                {answeredSoloCount}/{SOLO_GUARDRAIL_QUESTIONS.length}
              </span>
            </div>
            <div>
              <div className="text-[15px] font-semibold text-slate-900">
                Burnout &amp; continuity rules
              </div>
              <div className="mt-1 text-xs leading-relaxed text-slate-500">
                Written personal guardrails protect household savings and show
                assessors low key-person risk.
              </div>
            </div>
          </div>
        </div>
      );

      return (
        <FocusSplitLayout
          stepLabel="Guardrails"
          questionIndex={safeQIdx}
          totalQuestions={SOLO_GUARDRAIL_QUESTIONS.length}
          canGoBack={true}
          nextLabel={
            safeQIdx < SOLO_GUARDRAIL_QUESTIONS.length - 1
              ? 'Next'
              : 'Next: Hiring'
          }
          isSaving={isSaving}
          onBack={() => {
            if (safeQIdx > 0) setActiveAlignmentQIdx(safeQIdx - 1);
            else onStepChange(2);
          }}
          onNext={async () => {
            if (safeQIdx < SOLO_GUARDRAIL_QUESTIONS.length - 1) {
              setActiveAlignmentQIdx(safeQIdx + 1);
            } else {
              setIsSaving(true);
              try {
                await persistStep3Alignment(true);
              } finally {
                setIsSaving(false);
              }
              onStepChange(4);
            }
          }}
          leftContent={soloLeftContent}
          rightContent={soloRightPanel}
          rightTitle="Solo resilience"
        />
      );
    }

    // CO-FOUNDER BLIND-REVEAL ALIGNMENT VIEW
    const completedFoundersCount = syncedResponses.filter(
      (r) => Object.keys(r.answers || {}).length >= COFOUNDER_AWKWARD_QUESTIONS.length
    ).length;
    const canUnlockBlindReveal =
      isAlignmentRevealed || completedFoundersCount >= 2;
    const isViewingOtherLockedSeat =
      isMultiAccountSeatLocked && safeRespIdx !== signedInFounderIdx;

    const alignedQuestionsCount = COFOUNDER_AWKWARD_QUESTIONS.filter((qItem) => {
      const picks = syncedResponses.map(
        (r) => r.answers?.[qItem.key]?.selectedOption || ''
      );
      return (
        Boolean(picks[0]) &&
        picks[0] !== '[LOCKED_UNTIL_REVEAL]' &&
        picks.every((p) => p === picks[0])
      );
    }).length;
    const alignPct = Math.round(
      (alignedQuestionsCount / COFOUNDER_AWKWARD_QUESTIONS.length) * 100
    );

    const getAnswerLabel = (
      qSpec: AlignmentQuestionSpec,
      ans?: AwkwardQuestionAnswerItem
    ) => {
      if (!ans?.selectedOption) return 'Not answered yet';
      if (ans.selectedOption === '[LOCKED_UNTIL_REVEAL]') {
        return 'Hidden until both co-founders finish';
      }
      if (ans.selectedOption === 'OTHER') {
        return ans.otherText?.trim() || 'Custom answer';
      }
      return (
        qSpec.options.find((o) => o.value === ans.selectedOption)?.label ||
        ans.selectedOption
      );
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="overflow-y-auto bg-white px-6 pb-28 pt-10 sm:px-14 scroll-thin">
          <div className="mx-auto max-w-[580px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-400">
                Alignment · Blind-Reveal Co-Founder Questions
              </div>
              <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setAlignmentTab('ANSWER')}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    alignmentTab === 'ANSWER'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  1 · Answer Privately
                </button>
                <button
                  type="button"
                  onClick={() => setAlignmentTab('HEATMAP')}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    alignmentTab === 'HEATMAP'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  2 · Blind Reveal Heatmap
                </button>
              </div>
            </div>

            {alignmentTab === 'ANSWER' ? (
              <>
                <div className="mt-4">
                  <span className="inline-block rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    Question {safeQIdx + 1} of {COFOUNDER_AWKWARD_QUESTIONS.length} ·{' '}
                    {activeQ.categoryLabel}
                  </span>
                  <div className="mt-2">
                    <FocusHeading
                      title={activeQ.title}
                      subtitle={activeQ.subtitle}
                    />
                  </div>
                </div>

                {/* Private Seat Switcher */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500">
                      Answering privately as:
                    </span>
                    {syncedResponses.map((r, rIdx) => {
                      const count = Object.keys(r.answers || {}).length;
                      const seatLockedForCaller =
                        isMultiAccountSeatLocked && rIdx !== signedInFounderIdx;
                      return (
                        <button
                          key={r.memberId}
                          type="button"
                          disabled={seatLockedForCaller}
                          title={
                            seatLockedForCaller
                              ? `${r.memberName} answers privately from their own login`
                              : undefined
                          }
                          onClick={() => {
                            if (!seatLockedForCaller) {
                              setActiveResponderIdx(rIdx);
                            }
                          }}
                          className={`rounded-full px-2.5 py-1 font-medium transition ${
                            safeRespIdx === rIdx
                              ? 'bg-slate-900 text-white'
                              : seatLockedForCaller
                                ? 'cursor-not-allowed border border-line bg-slate-100 text-slate-400'
                                : 'border border-line bg-white text-slate-700'
                          }`}
                        >
                          {r.memberName} ({count}/{COFOUNDER_AWKWARD_QUESTIONS.length})
                          {seatLockedForCaller ? ' 🔒' : ''}
                        </button>
                      );
                    })}
                  </div>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                    <Lock className="h-3 w-3" />
                    Hidden until reveal
                  </span>
                </div>

                {/* Question Number Strip */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {COFOUNDER_AWKWARD_QUESTIONS.map((qItem, qIdx) => {
                    const done = Boolean(
                      currentResp?.answers?.[qItem.key]?.selectedOption
                    );
                    return (
                      <button
                        key={qItem.key}
                        type="button"
                        onClick={() => setActiveAlignmentQIdx(qIdx)}
                        className={`num rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          safeQIdx === qIdx
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : done
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-line bg-surface text-slate-500'
                        }`}
                      >
                        Q{qIdx + 1}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
                  {activeQ.options.map((opt) => {
                    const isSel = currentAns?.selectedOption === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isVaultReadonly || isViewingOtherLockedSeat}
                        onClick={() =>
                          handleSelectAlignmentAnswer(activeQ.key, opt.value)
                        }
                        className={`flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition ${
                          isViewingOtherLockedSeat
                            ? 'cursor-not-allowed opacity-60'
                            : isSel
                              ? 'bg-emerald-50/70'
                              : 'hover:bg-surface'
                        }`}
                      >
                        <span
                          className={`text-sm ${
                            isSel
                              ? 'font-semibold text-slate-900'
                              : 'font-medium text-slate-700'
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                            isSel
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSel ? '✓' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {currentAns?.selectedOption === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={currentAns.otherText || ''}
                    onChange={(e) =>
                      handleSelectAlignmentAnswer(
                        activeQ.key,
                        'OTHER',
                        e.target.value
                      )
                    }
                    placeholder="Write your custom position..."
                    className="mt-3 w-full rounded-xl border border-line px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}

                <div className="mt-6 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      if (safeQIdx > 0) setActiveAlignmentQIdx(safeQIdx - 1);
                      else onStepChange(2);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {safeQIdx > 0 ? 'Previous' : 'Survival'}
                  </button>

                  {safeQIdx < COFOUNDER_AWKWARD_QUESTIONS.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setActiveAlignmentQIdx(safeQIdx + 1)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Next question
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnlockBlindReveal && !isVaultReadonly}
                      title={
                        !canUnlockBlindReveal
                          ? 'Both co-founders must finish all 20 questions before unlocking the Blind Reveal Heatmap.'
                          : undefined
                      }
                      onClick={async () => {
                        if (!canUnlockBlindReveal) return;
                        setAlignmentTab('HEATMAP');
                        await persistStep3Alignment(true);
                      }}
                      className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white ${
                        canUnlockBlindReveal
                          ? 'bg-emerald-700 hover:bg-emerald-800'
                          : 'cursor-not-allowed bg-slate-300 text-slate-600'
                      }`}
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      {canUnlockBlindReveal
                        ? 'Unlock Blind Reveal Heatmap'
                        : `Waiting for co-founder (${completedFoundersCount}/2 done)`}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="mt-4">
                  <FocusHeading
                    title="Side-by-side co-founder alignment"
                    subtitle="Review the amber items together and agree your clause before signing your Shareholders' Agreement."
                  />
                </div>

                <div className="mt-5 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-xs">
                  <span className="text-slate-700">
                    {syncedResponses
                      .map(
                        (r) =>
                          `${r.memberName} (${Object.keys(r.answers || {}).length}/${COFOUNDER_AWKWARD_QUESTIONS.length})`
                      )
                      .join(' · ')}
                  </span>
                  <button
                    type="button"
                    disabled={!canUnlockBlindReveal}
                    onClick={async () => {
                      if (!canUnlockBlindReveal) return;
                      const nextRev = !isAlignmentRevealed;
                      if (!nextRev) {
                        setIsAlignmentRevealed(false);
                      }
                      await persistStep3Alignment(nextRev);
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium ${
                      canUnlockBlindReveal
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isAlignmentRevealed ? (
                      <>
                        <Lock className="h-3 w-3" /> Hide answers
                      </>
                    ) : canUnlockBlindReveal ? (
                      <>
                        <Unlock className="h-3 w-3" /> Unlock Blind Reveal
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> Waiting ({completedFoundersCount}/2 done)
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
                  {COFOUNDER_AWKWARD_QUESTIONS.map((qSpec) => {
                    const picks = syncedResponses.map(
                      (r) => r.answers?.[qSpec.key]?.selectedOption || ''
                    );
                    const aligned =
                      Boolean(picks[0]) && picks.every((p) => p === picks[0]);

                    return (
                      <div key={qSpec.key} className="p-4 sm:px-5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-slate-900">
                            {qSpec.title}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                              aligned
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {aligned ? 'Aligned' : 'Discuss together'}
                          </span>
                        </div>

                        {isAlignmentRevealed ? (
                          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {syncedResponses.map((r) => (
                              <div
                                key={r.memberId}
                                className={`rounded-xl p-2.5 text-xs ${
                                  aligned ? 'bg-surface' : 'bg-amber-50/60'
                                }`}
                              >
                                <div className="text-[11px] text-slate-400">
                                  {r.memberName}
                                </div>
                                <div className="mt-0.5 font-medium text-slate-800">
                                  {getAnswerLabel(
                                    qSpec,
                                    r.answers?.[qSpec.key]
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-1.5 text-xs text-slate-400">
                            Answers locked until you click Unlock Blind Reveal.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => onStepChange(2)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Survival
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await persistStep3Alignment();
                      onStepChange(4);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Next: Hiring
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Panel: Alignment Ring & Equity Governance */}
        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-10 scroll-thin">
          <div className="text-sm text-slate-500">
            Co-founder alignment score
          </div>
          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
            <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
              <FocusRing percent={alignPct} size={84} stroke={4} />
              <span className="num text-base font-bold text-slate-900">
                {alignedQuestionsCount}/{COFOUNDER_AWKWARD_QUESTIONS.length}
              </span>
            </div>
            <div>
              <div className="text-[15px] font-semibold text-slate-900">
                {alignedQuestionsCount} of {COFOUNDER_AWKWARD_QUESTIONS.length} aligned
              </div>
              <div className="mt-1 text-xs leading-relaxed text-slate-500">
                {COFOUNDER_AWKWARD_QUESTIONS.length - alignedQuestionsCount === 0
                  ? 'Full consensus across time, pay, tie-breakers, vesting & exit.'
                  : `${COFOUNDER_AWKWARD_QUESTIONS.length - alignedQuestionsCount} item(s) to discuss and record in writing.`}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-line bg-white p-5">
            <div className="text-xs font-semibold text-slate-900">
              Equity &amp; vesting governance
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {foundersOnly.map((f, idx) => (
                <div key={f.id} className="flex justify-between">
                  <span className="text-slate-600">
                    {f.fullName || `Founder ${idx + 1}`} ({f.jobTitle})
                  </span>
                  <strong className="num text-slate-900">
                    {f.equitySharePercent ?? 0}%
                  </strong>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-2.5 text-slate-500">
                Recommended standard: 4-year reverse vesting with a 12-month
                cliff and Day-1 IP assignment to the company.
              </div>
            </div>
          </div>
        </aside>
      </div>
    );
  }

  /* =========================================================
     STEP 4 (Index 4): EQUITY SPLIT, VESTING & FUTURE HIRE POOL
     (One question per page via FocusSplitLayout)
     ========================================================= */
  if (stepIndex === 4) {
    const step1Snapshot: PromoterProfilesStep1Data = {
      teamStructurePosture: posture,
      otherTeamStructurePostureText: otherPostureText,
      teamMembers,
      executiveTeamCapabilityNarrative: '',
    };
    const step2Snapshot: RoleMatrixStep2Data = {
      hatAssignments,
      advisors: [],
      executiveDivisionSummary: '',
    };
    const step3Snapshot: SurvivalBudgetStep3Data = {
      currencyCode: currency,
      founderBudgets: syncedBudgets,
    };

    const eligibleFounders = getEligibleFounders(step1Snapshot);
    const isSoloEquity = eligibleFounders.length <= 1;
    const eqRegion: 'IE' | 'GB' | 'OTHER' =
      selectedCountry === 'IE'
        ? 'IE'
        : selectedCountry === 'GB'
          ? 'GB'
          : 'OTHER';

    const eqCalcResult = isSoloEquity
      ? null
      : calculateEquitySplit({
          founders: eligibleFounders.map((m, i) => ({
            id: m.id,
            name: m.fullName?.trim() || `Founder ${i + 1}`,
          })),
          weights: equitySplitData.weights,
          scores: equitySplitData.scores,
          customFactorEnabled: equitySplitData.customFactorEnabled,
          customFactorLabel: equitySplitData.customFactorLabel,
          region: eqRegion,
          regionOther: eqRegion === 'OTHER' ? selectedCountry : '',
        });

    const liveAllocations =
      eligibleFounders.length === 0
        ? []
        : isSoloEquity
          ? computeFullyDilutedAllocations(
              [
                {
                  memberId: eligibleFounders[0].id,
                  name: eligibleFounders[0].fullName?.trim() || 'Lead Founder',
                  roleTitle:
                    eligibleFounders[0].jobTitle?.trim() || 'Founder & CEO',
                  dayOnePercent: 100,
                },
              ],
              equitySplitData.optionPoolPercent
            )
          : computeFullyDilutedAllocations(
              (eqCalcResult?.founders || []).map((r) => {
                const m = eligibleFounders.find((f) => f.id === r.founderId);
                return {
                  memberId: r.founderId,
                  name: r.name,
                  roleTitle: m?.jobTitle?.trim() || 'Co-Founder',
                  dayOnePercent: r.percent,
                };
              }),
              equitySplitData.optionPoolPercent
            );

    const totalEqQ = isSoloEquity ? 2 : 3;
    const safeEqQ = Math.min(qIndex, totalEqQ - 1);
    const remainingUnassigned =
      Math.round((equitySplitData.optionPoolPercent - allocatedToHiresPercent) * 10) /
      10;
    const isPoolOver = allocatedToHiresPercent > equitySplitData.optionPoolPercent;

    const eqColors = [
      { bar: 'bg-emerald-700', dot: 'bg-emerald-700' },
      { bar: 'bg-slate-900', dot: 'bg-slate-900' },
      { bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
      { bar: 'bg-slate-500', dot: 'bg-slate-500' },
      { bar: 'bg-emerald-300', dot: 'bg-emerald-300' },
    ];

    const persistEquityStep = async () => {
      if (isVaultReadonly) return;
      const stamped: EquitySplitStepData = {
        ...equitySplitData,
        allocations: liveAllocations,
        lastSavedAt: new Date().toISOString(),
      };
      setEquitySplitData(stamped);
      const allocMap = new Map(
        stamped.allocations.map((a) => [a.memberId, a])
      );
      setTeamMembers((prev) =>
        prev.map((m) => {
          const alloc = allocMap.get(m.id);
          return alloc
            ? { ...m, equitySharePercent: alloc.fullyDilutedPercent }
            : m;
        })
      );
      await onSaveEquitySplit?.(stamped, 82);
    };

    // Q0: Unassigned Future Hire Option Pool
    const eqLeftPool = (
      <>
        <FocusHeading
          title="How much equity should stay unassigned for future hires?"
          subtitle="Reserving a Future Hire Option Pool lets you attract key engineers, commercial hires, or advisors later without renegotiating founder shares."
        />

        <FocusCards<OptionPoolPreset>
          selected={equitySplitData.optionPoolPreset}
          onSelect={(val: OptionPoolPreset) => {
            const presetPct =
              val === 'OTHER'
                ? equitySplitData.optionPoolPreset === 'OTHER'
                  ? equitySplitData.optionPoolPercent
                  : 12
                : Number(val);
            setEquitySplitData((prev) => ({
              ...prev,
              optionPoolPreset: val,
              optionPoolPercent: presetPct,
            }));
          }}
          otherValue={
            equitySplitData.optionPoolPreset === 'OTHER'
              ? String(equitySplitData.optionPoolPercent)
              : ''
          }
          onOtherChange={(raw) => {
            const parsed = Math.max(0, Math.min(30, Number(raw) || 0));
            setEquitySplitData((prev) => ({
              ...prev,
              optionPoolPreset: 'OTHER',
              optionPoolPercent: parsed,
            }));
          }}
          otherPlaceholder="Enter custom pool % (e.g. 12)"
          disabled={isVaultReadonly}
          cols={2}
          options={[
            {
              value: '10',
              label: '10% — Standard Startup Pool (Recommended)',
              subtitle: 'Seed-stage standard. Investors almost always expect a 10% option pool.',
              icon: <Users className="h-5 w-5" />,
            },
            {
              value: '5',
              label: '5% — Lean / Advisors',
              subtitle: 'Covers 1–2 strategic advisors (0.5%–1%) and a first key hire.',
              icon: <UserPlus className="h-5 w-5" />,
            },
            {
              value: '15',
              label: '15% — Senior Tech / Deep-Tech',
              subtitle: 'Best if recruiting a founding CTO, VP Sales, or multiple senior engineers.',
              icon: <Briefcase className="h-5 w-5" />,
            },
            {
              value: '0',
              label: '0% — No Pool',
              subtitle: 'All equity stays with founders. Best only if you never plan equity hires.',
              icon: <User className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other %',
              subtitle: 'Set your own custom unassigned future-hire reserve (0%–30%).',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        <FocusHelpChips
          why={
            <>
              On Day 1 at {eqRegion === 'GB' ? 'Companies House' : 'the CRO'},
              founders hold 100% of <em>issued</em> shares. In your
              Shareholders&apos; Agreement you reserve an{' '}
              <strong>Unallocated Option Pool</strong> (granted via{' '}
              {eqRegion === 'GB' ? 'UK EMI' : 'IE KEEP / ESOP'} only as hires
              join and vest), keeping shares available without re-splitting
              founder equity later.
            </>
          }
          example="A 2-founder team splits 55/45 on Day 1 and reserves a 10% Future Hire Pool → Fully-diluted cap table: Founder A 49.5%, Founder B 40.5%, Unassigned Pool 10.0%."
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="Confirm target Future Hire Option Pool % (5%–15%) with solicitor / advisor before incorporation"
          disabled={isVaultReadonly}
        />
      </>
    );

    // Q1 (co-founders only): Weighted Founder Contribution Split
    const activeEqFactors = equitySplitData.customFactorEnabled
      ? [
          ...EQUITY_FACTORS,
          {
            id: CUSTOM_FACTOR_ID,
            label:
              equitySplitData.customFactorLabel.trim() || 'Other contribution',
            kind: 'RATING' as const,
            defaultWeight: 2,
            hint: 'Pre-existing IP, patents, premises, or a key customer contract.',
          },
        ]
      : EQUITY_FACTORS;

    const eqLeftWeights = (
      <>
        <FocusHeading
          title="How should the remaining equity be split between co-founders?"
          subtitle={`Weigh what each founder will contribute from here on. Co-founders split the remaining ${(100 - equitySplitData.optionPoolPercent).toFixed(1)}% after your Future Hire Pool.`}
        />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isVaultReadonly}
            onClick={() =>
              setEquitySplitData(
                buildAutoSeededEquitySplitData({
                  step1Data: step1Snapshot,
                  step2Data: step2Snapshot,
                  step3Data: step3Snapshot,
                  existing: { ...equitySplitData, scores: {} },
                })
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-700 hover:text-emerald-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-700" />
            Auto-fill from People, 7 Hats &amp; Survival
          </button>
        </div>

        <div className="space-y-3">
          {activeEqFactors.map((factor) => {
            const weight = equitySplitData.weights[factor.id] ?? 0;
            const disabledFactor = weight === 0;
            return (
              <div
                key={factor.id}
                className={`rounded-2xl border border-line p-4 transition ${
                  disabledFactor ? 'bg-surface/70' : 'bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {factor.id === CUSTOM_FACTOR_ID ? (
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={equitySplitData.customFactorLabel}
                        onChange={(e) =>
                          setEquitySplitData((prev) => ({
                            ...prev,
                            customFactorLabel: e.target.value.slice(0, 60),
                          }))
                        }
                        placeholder="Name your factor (e.g. Owns patent)"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-line px-2.5 text-base font-medium text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                      />
                    ) : (
                      <span className="text-sm font-semibold text-slate-900">
                        {factor.label}
                      </span>
                    )}
                    {factor.id === CUSTOM_FACTOR_ID && (
                      <button
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setEquitySplitData((prev) => ({
                            ...prev,
                            customFactorEnabled: false,
                          }))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove custom factor"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {WEIGHT_LABELS.map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setEquitySplitData((prev) => ({
                            ...prev,
                            weights: { ...prev.weights, [factor.id]: w.value },
                          }))
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                          weight === w.value
                            ? w.value === 0
                              ? 'bg-slate-300 text-slate-800'
                              : 'bg-emerald-700 text-white'
                            : 'bg-surface text-slate-600 hover:bg-slate-200/70'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {!disabledFactor && (
                  <div className="mt-3 space-y-2.5">
                    {eligibleFounders.map((founder, idx) => {
                      const val =
                        equitySplitData.scores[factor.id]?.[founder.id] ?? 0;
                      return (
                        <div
                          key={founder.id}
                          className="grid grid-cols-1 gap-1 sm:grid-cols-[120px_1fr] sm:items-center sm:gap-3"
                        >
                          <div className="flex items-center gap-2 text-xs text-slate-700">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                eqColors[idx % eqColors.length].dot
                              }`}
                            />
                            <span className="truncate font-medium">
                              {founder.fullName?.trim() || `Founder ${idx + 1}`}
                            </span>
                          </div>
                          {factor.kind === 'CASH' ? (
                            <div className="relative">
                              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                {currencySym}
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={500}
                                disabled={isVaultReadonly}
                                value={val || ''}
                                placeholder="0"
                                onChange={(e) =>
                                  setEquitySplitData((prev) => ({
                                    ...prev,
                                    scores: {
                                      ...prev.scores,
                                      [factor.id]: {
                                        ...(prev.scores[factor.id] || {}),
                                        [founder.id]: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      },
                                    },
                                  }))
                                }
                                className="h-8 w-full rounded-lg border border-line pl-6 pr-2.5 font-mono text-base tabular-nums outline-none focus:border-emerald-700 sm:text-xs"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <input
                                type="range"
                                disabled={isVaultReadonly}
                                min={0}
                                max={factor.kind === 'HOURS' ? 80 : 10}
                                step={factor.kind === 'HOURS' ? 5 : 1}
                                value={val}
                                onChange={(e) =>
                                  setEquitySplitData((prev) => ({
                                    ...prev,
                                    scores: {
                                      ...prev.scores,
                                      [factor.id]: {
                                        ...(prev.scores[factor.id] || {}),
                                        [founder.id]: Number(e.target.value),
                                      },
                                    },
                                  }))
                                }
                                className="h-2 min-w-0 flex-1 cursor-pointer accent-emerald-700"
                              />
                              <span className="w-14 shrink-0 text-right font-mono text-xs tabular-nums text-slate-900">
                                {factor.kind === 'HOURS'
                                  ? `${val} h/wk`
                                  : `${val}/10`}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {!equitySplitData.customFactorEnabled && (
            <button
              type="button"
              disabled={isVaultReadonly}
              onClick={() =>
                setEquitySplitData((prev) => ({
                  ...prev,
                  customFactorEnabled: true,
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-700 hover:text-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Other: add your own factor
            </button>
          )}
        </div>
      </>
    );

    // Final Q: Vesting Schedule & Cap Table Notes
    const eqLeftVesting = (
      <>
        <FocusHeading
          title="How should founder &amp; early-hire shares vest over time?"
          subtitle="Vesting ensures nobody walks away with a large stake if they leave in Year 1."
        />

        <FocusCards<VestingScheduleChoice>
          selected={equitySplitData.vestingSchedule}
          onSelect={(val: VestingScheduleChoice) =>
            setEquitySplitData((prev) => ({ ...prev, vestingSchedule: val }))
          }
          otherValue={equitySplitData.customVestingText || ''}
          onOtherChange={(val) =>
            setEquitySplitData((prev) => ({
              ...prev,
              vestingSchedule: 'OTHER',
              customVestingText: val.slice(0, 140),
            }))
          }
          otherPlaceholder="e.g. 3-year vesting with a 6-month cliff"
          disabled={isVaultReadonly}
          cols={2}
          options={[
            {
              value: 'STANDARD_4YR_1YR_CLIFF',
              label: '4-Year Vesting + 1-Year Cliff (Recommended)',
              subtitle: '0% in Year 1, 25% at Month 12, then monthly over Years 2–4.',
              icon: <Lock className="h-5 w-5" />,
            },
            {
              value: 'MILESTONE_TRANCHES',
              label: 'Milestone-Based Vesting',
              subtitle: 'Shares unlock on MVP launch, first revenue, or going full-time.',
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              value: 'NO_VESTING',
              label: 'No Vesting',
              subtitle: 'Immediate ownership (not recommended for co-founders).',
              icon: <Unlock className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other Schedule',
              subtitle: 'Specify custom vesting period, cliff, or reverse-vesting terms.',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        <div className="mt-6">
          <label
            htmlFor="focus-equity-notes"
            className="block text-xs font-semibold text-slate-700"
          >
            Shareholders&apos; Agreement &amp; Cap Table Notes (optional)
          </label>
          <textarea
            id="focus-equity-notes"
            rows={3}
            disabled={isVaultReadonly}
            value={equitySplitData.equityRationaleNotes || ''}
            onChange={(e) =>
              setEquitySplitData((prev) => ({
                ...prev,
                equityRationaleNotes: e.target.value,
              }))
            }
            placeholder="e.g. Founder cash treated as a director's loan; 10% KEEP/EMI pool reserved for Y1–Y2 hires."
            className="mt-2 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
          />
        </div>

        <FocusHelpChips
          why="Without a 1-year cliff and good-leaver / bad-leaver terms, a departing founder can hold 'dead equity' that makes your company uninvestable."
          example="Standard IE/UK founder Shareholders' Agreement: 4-year monthly reverse vesting, 12-month cliff, bad leavers buy back at nominal value."
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="Draft 4-year vesting & good/bad leaver clauses with a solicitor"
          disabled={isVaultReadonly}
        />
      </>
    );

    // Live Right-Hand Cap Table Preview (matches Idea / Market / Survival styling)
    const activeInsights = [
      ...(equitySplitData.optionPoolPercent === 0
        ? [
            {
              tone: 'warn' as const,
              title: '0% Future Hire Pool',
              body: 'Consider keeping 5%–10% unassigned if you plan equity hires or advisors in Step 6.',
            },
          ]
        : []),
      ...(equitySplitData.vestingSchedule === 'NO_VESTING' && !isSoloEquity
        ? [
            {
              tone: 'warn' as const,
              title: 'No Vesting Selected',
              body: 'Investors flag unvested co-founder shares as dead-equity risk.',
            },
          ]
        : []),
      ...(eqCalcResult?.insights || []).slice(0, 2),
    ];

    const eqRightPanel = (
      <div className="space-y-4">
        {/* Main Cap Table Card */}
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Fully-diluted cap table
            </span>
            <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-600">
              100.0%
            </span>
          </div>

          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface">
            {liveAllocations.map((a, idx) => (
              <div
                key={a.memberId}
                className={`${eqColors[idx % eqColors.length].bar} h-full transition-all duration-300`}
                style={{ width: `${a.fullyDilutedPercent}%` }}
              />
            ))}
            {equitySplitData.optionPoolPercent > 0 && (
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${equitySplitData.optionPoolPercent}%` }}
              />
            )}
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[260px] text-xs">
              <thead>
                <tr className="border-b border-line text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-2 text-left">Holder</th>
                  <th className="py-2 px-2 text-right">Day-1 Issued</th>
                  <th className="py-2 pl-2 text-right text-emerald-800">
                    Fully Diluted
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {liveAllocations.map((a, idx) => (
                  <tr key={a.memberId}>
                    <td className="py-2.5 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            eqColors[idx % eqColors.length].dot
                          }`}
                        />
                        <span className="truncate font-medium text-slate-900">
                          {a.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                      {a.dayOnePercent.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {a.fullyDilutedPercent.toFixed(1)}%
                    </td>
                  </tr>
                ))}
                <tr className="bg-amber-50/40">
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
                      <span className="truncate font-medium text-slate-900">
                        Future Hire Pool (Unassigned)
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                    —
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono text-sm font-semibold tabular-nums text-amber-800">
                    {equitySplitData.optionPoolPercent.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            <strong>Day-1 Issued</strong> is filed{' '}
            {eqRegion === 'GB'
              ? 'at Companies House'
              : eqRegion === 'IE'
                ? 'at the CRO'
                : 'at incorporation (e.g. Secretary of State / IRS)'}
            . <strong>Fully Diluted</strong> includes your{' '}
            {equitySplitData.optionPoolPercent.toFixed(1)}% Future Hire Pool.
          </p>
        </div>

        {/* Hiring Pool Sync Pill */}
        <div
          className={`rounded-2xl border p-4 text-xs ${
            isPoolOver
              ? 'border-amber-300 bg-amber-50/80 text-amber-950'
              : 'border-line bg-white text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
            <span>Future hire pool headroom</span>
            <span className="font-mono tabular-nums text-emerald-800">
              {Math.max(0, remainingUnassigned).toFixed(1)}% unassigned
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {isPoolOver
              ? `Hiring Plan currently assigns ${allocatedToHiresPercent.toFixed(1)}% (over your ${equitySplitData.optionPoolPercent.toFixed(1)}% pool).`
              : `${allocatedToHiresPercent.toFixed(1)}% assigned in Hiring Plan · ${Math.max(0, remainingUnassigned).toFixed(1)}% still available for future hires.`}
          </p>
        </div>

        {/* Vesting Schedule Preview */}
        {equitySplitData.vestingSchedule === 'STANDARD_4YR_1YR_CLIFF' &&
          liveAllocations.length > 0 && (
            <div className="rounded-2xl border border-line bg-white p-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                4-year vesting · 1-year cliff
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[260px] text-xs">
                  <thead>
                    <tr className="border-b border-line text-[10px] text-slate-400">
                      <th className="py-1.5 pr-2 text-left font-medium">Founder</th>
                      <th className="py-1.5 px-2 text-right font-medium">11 mo</th>
                      <th className="py-1.5 px-2 text-right font-medium">Yr 1</th>
                      <th className="py-1.5 px-2 text-right font-medium">Yr 2</th>
                      <th className="py-1.5 pl-2 text-right font-medium">Yr 4</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {liveAllocations.map((a) => (
                      <tr key={a.memberId}>
                        <td className="max-w-[100px] truncate py-2 pr-2 font-medium text-slate-800">
                          {a.name}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-400">
                          0.0%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                          {vestedAtMonth(a.fullyDilutedPercent, 12).toFixed(1)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                          {vestedAtMonth(a.fullyDilutedPercent, 24).toFixed(1)}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {a.fullyDilutedPercent.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        {/* Active Governance Notes (only shown when non-empty) */}
        {activeInsights.length > 0 && (
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Things to consider
            </div>
            <div className="mt-2.5 space-y-2">
              {activeInsights.map((ins) => (
                <p key={ins.title} className="text-xs leading-relaxed text-slate-600">
                  <strong className="text-slate-900">{ins.title}:</strong>{' '}
                  {ins.body}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    );

    const activeEqLeft =
      safeEqQ === 0
        ? eqLeftPool
        : !isSoloEquity && safeEqQ === 1
          ? eqLeftWeights
          : eqLeftVesting;

    return (
      <FocusSplitLayout
        stepLabel="Equity & Pool"
        questionIndex={safeEqQ}
        totalQuestions={totalEqQ}
        canGoBack={true}
        nextLabel={safeEqQ < totalEqQ - 1 ? 'Next' : 'Next: Hiring'}
        isSaving={isSavingEquity}
        onBack={() => {
          if (safeEqQ > 0) setQIndex(safeEqQ - 1);
          else onStepChange(3);
        }}
        onNext={async () => {
          if (safeEqQ < totalEqQ - 1) {
            setQIndex(safeEqQ + 1);
          } else {
            setIsSavingEquity(true);
            try {
              await persistEquityStep();
            } finally {
              setIsSavingEquity(false);
            }
            onStepChange(5);
          }
        }}
        leftContent={activeEqLeft}
        rightContent={eqRightPanel}
        rightTitle="Cap table"
      />
    );
  }

  /* =========================================================
     STEP 5 (Index 5): 3-YEAR HIRING & TRUE EMPLOYER COST (IE / UK / OTHER)
     ========================================================= */
  if (stepIndex === 5) {
    const sample100k = computeEmployerOnCostForAnnualSalary(
      100000,
      selectedCountry
    );

    const totalPayeGross = plannedRoles.reduce((s, r) => {
      if (
        r.employmentMode === 'CONTRACTOR_RETAINER' ||
        r.compensationModel === 'PURE_SWEAT_EQUITY' ||
        r.compensationModel === 'ADVISORY_EQUITY'
      ) {
        return s;
      }
      return s + Math.max(0, Number(r.grossAnnualSalary) || 0);
    }, 0);

    const totalEmployerExtra = plannedRoles.reduce((s, r) => {
      if (
        r.employmentMode === 'CONTRACTOR_RETAINER' ||
        r.compensationModel === 'PURE_SWEAT_EQUITY' ||
        r.compensationModel === 'ADVISORY_EQUITY'
      ) {
        return s;
      }
      return (
        s +
        computeEmployerOnCostForAnnualSalary(
          r.grossAnnualSalary,
          selectedCountry
        ).totalEmployerOnCostAnnual
      );
    }, 0);

    const totalTrueAnnualRolesCost = totalPayeGross + totalEmployerExtra;

    const handleAddRole = (prefill?: {
      title: string;
      dept: RoleDepartmentType;
      salary: number;
    }) => {
      if (isVaultReadonly) return;
      const newRole: PlannedRoleItem = {
        id: `role-${Date.now().toString(36)}`,
        title: prefill?.title || '',
        department: prefill?.dept || 'ENGINEERING_PRODUCT',
        employmentMode: 'FULL_TIME',
        yearScheduled: plannedRoles.length === 0 ? 1 : 2,
        targetQuarter: plannedRoles.length === 0 ? 'Q3' : 'Q1',
        compensationModel: 'FULL_CASH',
        grossAnnualSalary: prefill?.salary ?? 48000,
        isGrantReimbursableEligible: true,
      };
      setPlannedRoles((prev) => [...prev, newRole]);
    };

    const y3MonthlyPeak = Math.max(
      1,
      compSchedule.months36[35]?.totalCompensationCashOutflow || 1
    );

    const grantSubsidyEstimate = plannedRoles.reduce((sum, r) => {
      if (!r.isGrantReimbursableEligible) return sum;
      if (
        r.employmentMode === 'CONTRACTOR_RETAINER' ||
        r.compensationModel === 'PURE_SWEAT_EQUITY' ||
        r.compensationModel === 'ADVISORY_EQUITY'
      ) {
        return sum;
      }
      const gross = Math.max(0, Number(r.grossAnnualSalary) || 0);
      if (selectedCountry === 'IE') {
        return sum + Math.min(10000, Math.round(gross * 0.5));
      }
      if (selectedCountry === 'GB') {
        return sum + Math.round(gross * 0.7);
      }
      return sum;
    }, 0);

    const rdTaxCreditEstimate = plannedRoles.reduce((sum, r) => {
      if (!r.isRdTaxCreditEligible) return sum;
      const isPayeRole =
        r.employmentMode !== 'CONTRACTOR_RETAINER' &&
        r.compensationModel !== 'PURE_SWEAT_EQUITY' &&
        r.compensationModel !== 'ADVISORY_EQUITY';
      const costBase = isPayeRole
        ? computeEmployerOnCostForAnnualSalary(
            r.grossAnnualSalary,
            selectedCountry
          ).trueEmployerAnnualCost
        : Math.max(0, Number(r.grossAnnualSalary) || 0);
      if (selectedCountry === 'IE') return sum + Math.round(costBase * 0.3);
      if (selectedCountry === 'GB') return sum + Math.round(costBase * 0.2);
      return sum + Math.round(costBase * 0.15);
    }, 0);

    const totalRoleEquityGranted = plannedRoles.reduce(
      (sum, r) =>
        r.compensationModel !== 'FULL_CASH'
          ? sum + Math.max(0, Number(r.equityGrantPercent) || 0)
          : sum,
      0
    );

    const safeHireQ = Math.min(qIndex, 2);

    const hireLeftQ0 = (
      <>
        <FocusHeading
          title="How do you plan to grow your team over Years 1 to 3?"
          subtitle="Pick your primary hiring approach — you will schedule exact roles and freelance budgets next."
        />

        {/* Future Hire Option Pool Budget Bar (synced with Equity & Pool step) */}
        <div
          className={`mb-5 rounded-xl border p-3.5 text-xs ${
            allocatedToHiresPercent > equitySplitData.optionPoolPercent
              ? 'border-amber-300 bg-amber-50/80 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/50 text-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Future Hire Option Pool:{' '}
              <span className="font-mono tabular-nums">
                {allocatedToHiresPercent.toFixed(1)}%
              </span>{' '}
              allocated of{' '}
              <span className="font-mono tabular-nums">
                {equitySplitData.optionPoolPercent.toFixed(1)}%
              </span>{' '}
              reserved
            </span>
            <button
              type="button"
              onClick={() => onStepChange(4)}
              className="font-semibold text-emerald-800 hover:underline"
            >
              Adjust pool →
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            {allocatedToHiresPercent > equitySplitData.optionPoolPercent
              ? `Over-allocated by ${(allocatedToHiresPercent - equitySplitData.optionPoolPercent).toFixed(1)}%. Increase your reserved pool or trim equity grants on roles.`
              : `${Math.max(0, equitySplitData.optionPoolPercent - allocatedToHiresPercent).toFixed(1)}% remains unassigned for future hires and advisors.`}
          </p>
        </div>

        <FocusCards<HiringPostureType>
          selected={hiringPosture}
          onSelect={setHiringPosture}
          otherValue={otherHiringPostureText}
          onOtherChange={setOtherHiringPostureText}
          otherPlaceholder="Describe your hiring approach..."
          disabled={isVaultReadonly}
          options={[
            {
              value: 'CONTRACTOR_LEAN_FIRST',
              label: 'Contractors first',
              subtitle: 'Stay lean with freelancers before adding PAYE staff',
              icon: <Briefcase className="h-5 w-5" />,
            },
            {
              value: 'BALANCED_PAYE_HIRING',
              label: 'Balanced PAYE hiring',
              subtitle: 'Add full-time or part-time employees as revenue grows',
              icon: <Users className="h-5 w-5" />,
            },
            {
              value: 'CORE_TECH_SWEAT_EQUITY',
              label: 'Salary + sweat equity',
              subtitle: 'Lower cash salaries paired with vested equity grants',
              icon: <UserPlus className="h-5 w-5" />,
            },
            {
              value: 'SALES_OPS_LED',
              label: 'Sales & ops led',
              subtitle: 'Prioritise commercial and customer delivery hires first',
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              value: 'OTHER',
              label: 'Other',
              subtitle: 'Apprenticeships, spin-out, or custom hiring plan',
              icon: <MoreHorizontal className="h-5 w-5" />,
            },
          ]}
        />

        <FocusHelpChips
          why="Irish LEO Priming Grants and UK growth grants score net new job creation directly — while bootstrapper plans often stay contractor-first in Year 1."
          disabled={isVaultReadonly}
        />
      </>
    );

    const hireLeftQ1 = (
      <>
        <FocusHeading
          title="Which roles will you hire across Years 1 to 3?"
          subtitle={`Hiring someone on ${currencySym}100,000 actually costs your company ${currencySym}${sample100k.trueEmployerAnnualCost.toLocaleString('en-IE')}/yr (${currencySym}${sample100k.trueEmployerMonthlyCost.toLocaleString('en-IE')}/mo) once employer taxes and pension are added.`}
        />

        {/* Planned Roles Hairline Card */}
        <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
          {plannedRoles.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-slate-500">
              No PAYE hires scheduled yet — click{' '}
              <strong>+ Add planned role</strong> below if you plan to hire in
              Years 1–3.
            </div>
          ) : (
            plannedRoles.map((r, rIdx) => {
              const isPaye =
                r.employmentMode !== 'CONTRACTOR_RETAINER' &&
                r.compensationModel !== 'PURE_SWEAT_EQUITY' &&
                r.compensationModel !== 'ADVISORY_EQUITY';
              const onCost = computeEmployerOnCostForAnnualSalary(
                r.grossAnnualSalary,
                selectedCountry
              );

              const patchRole = (patch: Partial<PlannedRoleItem>) => {
                setPlannedRoles((prev) =>
                  prev.map((row, j) =>
                    j === rIdx ? { ...row, ...patch } : row
                  )
                );
              };

              return (
                <div key={r.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap">
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={r.title}
                      placeholder={
                        isPhysicalMakerPlan
                          ? 'Role title (e.g. Workshop Maker, Market Assistant)'
                          : 'Role title (e.g. Sales Lead, Operations Coordinator)'
                      }
                      onChange={(e) => patchRole({ title: e.target.value })}
                      className="min-w-[150px] flex-1 bg-transparent text-base font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none sm:text-[14.5px]"
                    />

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="num flex items-center gap-1 text-sm">
                        <span className="text-slate-400">{currencySym}</span>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          disabled={isVaultReadonly}
                          value={r.grossAnnualSalary || 0}
                          onChange={(e) =>
                            patchRole({
                              grossAnnualSalary: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="w-24 rounded-lg border border-line px-2 py-1 text-right text-base font-semibold text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                        />
                        <span className="text-xs text-slate-400">/yr</span>
                      </span>

                      {!isVaultReadonly ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPlannedRoles((prev) =>
                              prev.filter((_, j) => j !== rIdx)
                            )
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Schedule & Employment Mode Selectors */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <select
                      aria-label="Year scheduled"
                      disabled={isVaultReadonly}
                      value={r.yearScheduled}
                      onChange={(e) =>
                        patchRole({
                          yearScheduled: Number(e.target.value) as 1 | 2 | 3,
                        })
                      }
                      className="num rounded-lg border border-line bg-surface px-2 py-1 text-base text-slate-700 sm:text-xs"
                    >
                      <option value={1}>Year 1</option>
                      <option value={2}>Year 2</option>
                      <option value={3}>Year 3</option>
                    </select>

                    <select
                      aria-label="Target quarter"
                      disabled={isVaultReadonly}
                      value={r.targetQuarter}
                      onChange={(e) =>
                        patchRole({
                          targetQuarter: e.target.value as
                            | 'Q1'
                            | 'Q2'
                            | 'Q3'
                            | 'Q4',
                        })
                      }
                      className="num rounded-lg border border-line bg-surface px-2 py-1 text-base text-slate-700 sm:text-xs"
                    >
                      <option value="Q1">Q1</option>
                      <option value="Q2">Q2</option>
                      <option value="Q3">Q3</option>
                      <option value="Q4">Q4</option>
                    </select>

                    <select
                      aria-label="Employment mode"
                      disabled={isVaultReadonly}
                      value={r.employmentMode}
                      onChange={(e) =>
                        patchRole({
                          employmentMode: e.target.value as EmploymentModeType,
                        })
                      }
                      className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                    >
                      <option value="FULL_TIME">
                        {selectedCountry === 'IE' || selectedCountry === 'GB'
                          ? 'Full-time PAYE'
                          : 'Full-time (W-2)'}
                      </option>
                      <option value="PART_TIME">
                        {selectedCountry === 'IE' || selectedCountry === 'GB'
                          ? 'Part-time PAYE'
                          : 'Part-time (W-2)'}
                      </option>
                      <option value="CONTRACTOR_RETAINER">
                        {selectedCountry === 'IE' || selectedCountry === 'GB'
                          ? 'Contractor (non-PAYE)'
                          : 'Contractor (1099)'}
                      </option>
                    </select>

                    <select
                      aria-label="Department"
                      disabled={isVaultReadonly}
                      value={r.department}
                      onChange={(e) =>
                        patchRole({
                          department: e.target.value as RoleDepartmentType,
                        })
                      }
                      className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                    >
                      <option value="ENGINEERING_PRODUCT">
                        Product &amp; Tech
                      </option>
                      <option value="SALES_MARKETING">
                        Sales &amp; Marketing
                      </option>
                      <option value="OPERATIONS_SUPPORT">
                        Operations &amp; Support
                      </option>
                      <option value="LEADERSHIP_GA">
                        Leadership &amp; Admin
                      </option>
                      <option value="OTHER">Other</option>
                    </select>

                    <select
                      aria-label="Compensation model"
                      disabled={isVaultReadonly}
                      value={r.compensationModel || 'FULL_CASH'}
                      onChange={(e) => {
                        const nextComp = e.target
                          .value as CompensationModelType;
                        patchRole({
                          compensationModel: nextComp,
                          ...(nextComp === 'PURE_SWEAT_EQUITY' ||
                          nextComp === 'ADVISORY_EQUITY'
                            ? {
                                grossAnnualSalary: 0,
                                equityGrantPercent: r.equityGrantPercent ?? 2,
                                vestingYears: r.vestingYears ?? 4,
                                cliffMonths: r.cliffMonths ?? 12,
                              }
                            : nextComp === 'HYBRID_CASH_EQUITY'
                              ? {
                                  equityGrantPercent: r.equityGrantPercent ?? 1,
                                  vestingYears: r.vestingYears ?? 4,
                                  cliffMonths: r.cliffMonths ?? 12,
                                }
                              : {}),
                        });
                      }}
                      className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                    >
                      <option value="FULL_CASH">Full cash</option>
                      <option value="HYBRID_CASH_EQUITY">Cash + equity</option>
                      <option value="PURE_SWEAT_EQUITY">Sweat equity</option>
                      <option value="ADVISORY_EQUITY">Advisory equity</option>
                    </select>

                    <button
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        patchRole({
                          isGrantReimbursableEligible:
                            !r.isGrantReimbursableEligible,
                        })
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                        r.isGrantReimbursableEligible
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-line bg-white text-slate-400'
                      }`}
                    >
                      {r.isGrantReimbursableEligible
                        ? selectedCountry === 'IE' || selectedCountry === 'GB'
                          ? '✓ Grant eligible'
                          : '✓ Core full-time role'
                        : selectedCountry === 'IE' || selectedCountry === 'GB'
                          ? '+ Grant eligible'
                          : '+ Core role'}
                    </button>

                    <button
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        patchRole({
                          isRdTaxCreditEligible: !r.isRdTaxCreditEligible,
                        })
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                        r.isRdTaxCreditEligible
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-line bg-white text-slate-400'
                      }`}
                    >
                      {r.isRdTaxCreditEligible
                        ? '✓ R&D tax credit'
                        : '+ R&D tax credit'}
                    </button>
                  </div>

                  {/* Sweat / Hybrid Equity Vesting & Cliff Row */}
                  {r.compensationModel &&
                  r.compensationModel !== 'FULL_CASH' ? (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs sm:grid-cols-3">
                      <label className="block">
                        <span className="text-[11px] text-slate-500">
                          Equity grant (%)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          step={0.25}
                          disabled={isVaultReadonly}
                          value={r.equityGrantPercent ?? 0}
                          onChange={(e) =>
                            patchRole({
                              equityGrantPercent: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="num mt-0.5 w-full rounded-lg border border-line bg-white px-2 py-1 text-base font-semibold text-slate-900 outline-none sm:text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">
                          Vesting (years)
                        </span>
                        <select
                          disabled={isVaultReadonly}
                          value={r.vestingYears ?? 4}
                          onChange={(e) =>
                            patchRole({
                              vestingYears: Number(e.target.value),
                            })
                          }
                          className="num mt-0.5 w-full rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-800 outline-none sm:text-xs"
                        >
                          <option value={1}>1 year</option>
                          <option value={2}>2 years</option>
                          <option value={3}>3 years</option>
                          <option value={4}>4 years</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">
                          Cliff (months)
                        </span>
                        <select
                          disabled={isVaultReadonly}
                          value={r.cliffMonths ?? 12}
                          onChange={(e) =>
                            patchRole({
                              cliffMonths: Number(e.target.value),
                            })
                          }
                          className="num mt-0.5 w-full rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-800 outline-none sm:text-xs"
                        >
                          <option value={0}>No cliff</option>
                          <option value={6}>6 months</option>
                          <option value={12}>12 months</option>
                        </select>
                      </label>
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={r.sweatEquityMilestoneConditions || ''}
                        onChange={(e) =>
                          patchRole({
                            sweatEquityMilestoneConditions: e.target.value,
                          })
                        }
                        placeholder="Milestone trigger (e.g. Ship V1 MVP & pass first 5 pilot customers)"
                        className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-base text-slate-800 outline-none sm:col-span-3 sm:text-xs"
                      />
                    </div>
                  ) : null}

                  {/* True Employer Cost Reality Sub-Line */}
                  {isPaye && (r.grossAnnualSalary || 0) > 0 ? (
                    <div className="mt-2.5 rounded-xl bg-surface px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-600">
                          <span className="text-slate-400">↳</span> True
                          employer cost:{' '}
                          <strong className="num text-slate-900">
                            {currencySym}
                            {onCost.trueEmployerAnnualCost.toLocaleString(
                              'en-IE'
                            )}
                            /yr ({currencySym}
                            {onCost.trueEmployerMonthlyCost.toLocaleString(
                              'en-IE'
                            )}
                            /mo)
                          </strong>
                        </span>
                        <span className="num font-medium text-amber-800">
                          +{currencySym}
                          {onCost.totalEmployerOnCostAnnual.toLocaleString(
                            'en-IE'
                          )}{' '}
                          (+{onCost.effectiveBurdenPercent}%)
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {onCost.payrollTaxLabel}: {currencySym}
                        {onCost.payrollTaxAnnual.toLocaleString('en-IE')}
                        {onCost.pensionLabel
                          ? ` · ${onCost.pensionLabel}: ${currencySym}${onCost.pensionAnnual.toLocaleString('en-IE')}`
                          : ''}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Add Role & Fill Flagged Gap Buttons */}
        {!isVaultReadonly ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleAddRole()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-700" />
              Add planned role
            </button>
            {hatWorkloadStats.gapHats.slice(0, 2).map((gap) => (
              <button
                key={gap.key}
                type="button"
                onClick={() =>
                  handleAddRole({
                    title: gap.suggestedHireTitle,
                    dept: gap.suggestedDept,
                    salary: gap.suggestedSalaryEur,
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100/70"
              >
                + Fill {gap.name} gap
              </button>
            ))}
          </div>
        ) : null}

        <FocusHelpChips
          why="Every scheduled PAYE role automatically includes employer payroll taxes and pension in your Pricing & Finance cashflow."
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="[Team] Confirm salary bands and hiring quarters for Year 1–3 roles."
          disabled={isVaultReadonly}
        />
      </>
    );

    const hireLeftQ2 = (
      <>
        <FocusHeading
          title="How much will you spend on freelancers or contractors each year?"
          subtitle="Non-PAYE freelancers and specialist agencies carry 0% employer payroll tax — enter your annual budget across Years 1 to 3."
        />

        <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
          <div className="bg-surface px-4 py-2.5 text-xs font-semibold text-slate-600">
            Annual freelance &amp; contractor budget (non-PAYE · 0% employer
            payroll tax)
          </div>
          <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {(
              [
                ['Year 1', contractorY1, setContractorY1],
                ['Year 2', contractorY2, setContractorY2],
                ['Year 3', contractorY3, setContractorY3],
              ] as const
            ).map(([lbl, val, setter]) => (
              <label key={lbl} className="block p-4">
                <div className="text-xs text-slate-500">{lbl}</div>
                <div className="num mt-1.5 flex items-center gap-1 text-base font-semibold text-slate-900">
                  <span className="text-slate-400">{currencySym}</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    disabled={isVaultReadonly}
                    value={val === 0 ? '' : val}
                    placeholder="0"
                    onChange={(e) =>
                      setter(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full bg-transparent text-base outline-none sm:text-sm"
                  />
                </div>
                <div className="num mt-1 text-[11px] text-slate-400">
                  {formatPlanCurrency(Math.round(val / 12), currency)}/mo
                </div>
              </label>
            ))}
          </div>
        </div>

        <FocusHelpChips
          why="Separating flexible freelance budgets from fixed PAYE payroll lets you scale down fast if revenue ramps slower than planned."
          onParkQuestion={onParkOpenQuestion}
          parkQuestionText="[Team] Get quotes for Year 1 freelance / contractor retainers."
          disabled={isVaultReadonly}
        />
      </>
    );

    const hireRightPanel = (
      <div>
        <div className="text-sm text-slate-500">
          {selectedCountry === 'IE' || selectedCountry === 'GB'
            ? 'True annual cost of planned PAYE hires'
            : 'True annual cost of planned hires'}
        </div>
        <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
          {formatPlanCurrency(totalTrueAnnualRolesCost, currency)}
          <span className="text-base font-normal text-slate-400"> / yr</span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {formatPlanCurrency(totalPayeGross, currency)} gross salaries +{' '}
          <strong className="text-amber-800">
            {formatPlanCurrency(totalEmployerExtra, currency)} employer taxes
            &amp; pension
          </strong>
        </div>

        {/* 100k Reality Check Benchmark Card */}
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
          <div className="font-semibold text-amber-900">
            Reality check: What a {currencySym}100,000 hire actually costs
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="flex justify-between">
              <span>Gross salary</span>
              <strong className="num">{currencySym}100,000</strong>
            </div>
            <div className="flex justify-between">
              <span>{sample100k.payrollTaxLabel}</span>
              <strong className="num">
                +{currencySym}
                {sample100k.payrollTaxAnnual.toLocaleString('en-IE')}
              </strong>
            </div>
            {sample100k.pensionAnnual > 0 ? (
              <div className="flex justify-between">
                <span>{sample100k.pensionLabel}</span>
                <strong className="num">
                  +{currencySym}
                  {sample100k.pensionAnnual.toLocaleString('en-IE')}
                </strong>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-amber-300/60 pt-1.5 font-bold">
              <span>True cost to company</span>
              <span className="num">
                {currencySym}
                {sample100k.trueEmployerAnnualCost.toLocaleString('en-IE')}/yr (
                {currencySym}
                {sample100k.trueEmployerMonthlyCost.toLocaleString('en-IE')}/mo)
              </span>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-amber-900/80">
            {sample100k.jurisdictionNote}
          </p>
        </div>

        {/* Grant Salary Subsidies, R&D Tax Credits & Role Equity Summary */}
        {grantSubsidyEstimate > 0 ||
        rdTaxCreditEstimate > 0 ||
        totalRoleEquityGranted > 0 ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
            <div className="font-semibold text-emerald-900">
              Estimated non-dilutive offsets &amp; equity pool
            </div>
            <div className="mt-2 space-y-1.5">
              {grantSubsidyEstimate > 0 ? (
                <div className="flex justify-between gap-2">
                  <span>
                    {selectedCountry === 'IE'
                      ? 'LEO Priming salary grant (50%, cap €10k/role)'
                      : 'Innovate UK direct labour grant (~70%)'}
                  </span>
                  <strong className="num text-emerald-800">
                    -{formatPlanCurrency(grantSubsidyEstimate, currency)}
                  </strong>
                </div>
              ) : null}
              {rdTaxCreditEstimate > 0 ? (
                <div className="flex justify-between gap-2">
                  <span>
                    {selectedCountry === 'IE'
                      ? 'Irish R&D Tax Credit (30%)'
                      : selectedCountry === 'GB'
                        ? 'UK R&D Tax Credit (~20%)'
                        : 'Indicative R&D Tax Credit (~15%)'}
                  </span>
                  <strong className="num text-emerald-800">
                    -{formatPlanCurrency(rdTaxCreditEstimate, currency)}
                  </strong>
                </div>
              ) : null}
              {totalRoleEquityGranted > 0 ? (
                <div className="flex justify-between gap-2 border-t border-emerald-200/70 pt-1.5">
                  <span>Sweat / hybrid equity earmarked for hires</span>
                  <strong className="num text-slate-900">
                    {totalRoleEquityGranted}%
                  </strong>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Monthly Payroll Cash Outflow Bars (M1 -> Y3) */}
        <div className="mt-4 rounded-2xl border border-line bg-white p-5">
          <div className="text-xs font-semibold text-slate-900">
            Monthly team cash outflow (cascades to Pricing)
          </div>
          <div className="mt-3 space-y-3">
            {(
              [
                [
                  'Month 1 (Launch)',
                  compSchedule.months36[0]?.totalCompensationCashOutflow || 0,
                ],
                [
                  'Month 12 (End Y1)',
                  compSchedule.months36[11]?.totalCompensationCashOutflow || 0,
                ],
                [
                  'Month 24 (End Y2)',
                  compSchedule.months36[23]?.totalCompensationCashOutflow || 0,
                ],
                [
                  'Month 36 (End Y3)',
                  compSchedule.months36[35]?.totalCompensationCashOutflow || 0,
                ],
              ] as const
            ).map(([lbl, amt]) => (
              <div key={lbl}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-500">{lbl}</span>
                  <span className="num font-semibold text-slate-900">
                    {formatPlanCurrency(amt, currency)} / mo
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{
                      width: `${Math.min(100, Math.max(8, Math.round((amt / y3MonthlyPeak) * 100)))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hiring & Grant Strategy Narrative */}
        <div className="mt-4 rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-900">
              Hiring &amp; grant strategy summary
            </div>
            {!isVaultReadonly ? (
              <button
                type="button"
                disabled={isDraftingHiringSummary}
                onClick={() => void handleDraftHiringStrategySummary()}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-50"
              >
                <SlidersHorizontal className="h-3 w-3 text-emerald-700" />
                {isDraftingHiringSummary ? 'Drafting…' : 'Draft with AI'}
              </button>
            ) : null}
          </div>
          <textarea
            rows={3}
            disabled={isVaultReadonly}
            value={hiringStrategySummary}
            onChange={(e) => setHiringStrategySummary(e.target.value)}
            placeholder="Optional grant-ready summary of your 3-year job creation, vesting, and subsidy plan..."
            className="mt-2 w-full rounded-xl border border-line bg-surface/50 px-3 py-2 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-700 sm:text-xs"
          />
        </div>
      </div>
    );

    return (
      <FocusSplitLayout
        stepLabel="Hiring"
        questionIndex={safeHireQ}
        totalQuestions={3}
        canGoBack={true}
        nextLabel={safeHireQ < 2 ? 'Next' : 'Next: Blind spots'}
        isSaving={isSaving}
        onBack={() => {
          if (safeHireQ > 0) setQIndex(safeHireQ - 1);
          else onStepChange(4);
        }}
        onNext={async () => {
          if (safeHireQ < 2) {
            setQIndex(safeHireQ + 1);
          } else {
            setIsSaving(true);
            try {
              await persistStep4Hiring();
            } finally {
              setIsSaving(false);
            }
            onStepChange(6);
          }
        }}
        leftContent={
          safeHireQ === 0
            ? hireLeftQ0
            : safeHireQ === 1
              ? hireLeftQ1
              : hireLeftQ2
        }
        rightContent={hireRightPanel}
        rightTitle="Employer cost & payroll"
      />
    );
  }

  /* =========================================================
     STEPS 5 & 6: BLIND SPOTS (INDEX 5) & TEAM BRIEF (INDEX 6)
     ========================================================= */
  const bsCards: FocusBlindSpotCard[] = [
    ...(hatWorkloadStats.overloadedMembers.length > 0
      ? [
          {
            id: 'f-capacity-overload',
            tag: 'Capacity',
            title: `${hatWorkloadStats.overloadedMembers
              .map((o) => `${o.name} (${o.hrs}h vs ${o.capHours}h ${o.shortLabel.toLowerCase()} cap)`)
              .join(', ')} is over weekly capacity`,
            description:
              'Grant panels and lenders immediately flag founders whose weekly hat hours exceed their stated part-time or evening availability. Share hats, reduce scope, or add fractional/hired support.',
            onFixNow: () => onStepChange(1),
          },
        ]
      : []),
    {
      id: 'f-payroll-step',
      tag: 'Payroll',
      title:
        plannedRoles.length > 0
          ? `Planned hires step monthly payroll from ${formatPlanCurrency(compSchedule.months36[0]?.totalCompensationCashOutflow || 0, currency)} to ${formatPlanCurrency(compSchedule.months36[35]?.totalCompensationCashOutflow || 0, currency)}/mo`
          : 'No PAYE hires scheduled yet across Years 1–3',
      description:
        plannedRoles.length > 0
          ? 'Employer payroll taxes and statutory pension add 12%–18% on top of gross salaries — make sure Pricing revenue stays ahead of each hiring quarter.'
          : 'Irish LEO Priming Grants and UK growth grants prioritise net new job creation — add planned Year 1–3 roles if applying.',
      onFixNow: () => {
        onStepChange(5);
        setQIndex(1);
      },
    },
    ...(equitySplitData.optionPoolPercent === 0
      ? [
          {
            id: 'f-no-option-pool',
            tag: 'Cap Table',
            title: '0% unassigned option pool reserved for future hires',
            description:
              'If you plan to bring on a key engineer, commercial hire, or advisor using equity later, reserving 5%–10% now avoids renegotiating founder dilution down the line.',
            onFixNow: () => onStepChange(4),
          },
        ]
      : []),
    {
      id: 'f-gaps-continuity',
      tag: isCoFounderMode ? 'Governance' : 'Continuity',
      title: isCoFounderMode
        ? totalEquityAllocated === 100
          ? 'Lock 4-year reverse vesting & 12-month cliff in writing'
          : `Equity currently totals ${totalEquityAllocated}% across team members`
        : hatWorkloadStats.gapHats.length > 0
          ? `${hatWorkloadStats.gapHats.length} startup hat(s) flagged as skill gaps`
          : 'Confirm 14-day solo continuity & IP assignment clauses',
      description: isCoFounderMode
        ? 'Unvested founder equity is the #1 deal-breaker for grant panels and seed investors if a co-founder departs early.'
        : 'Assign external bookkeeper/freelancer backups so a 2-week illness never halts customer fulfillment.',
      onFixNow: () => onStepChange(isCoFounderMode ? 3 : 1),
    },
    {
      id: 'f-cvs',
      tag: 'Appendix D',
      title:
        teamMembers.every((m) => m.cvFileName || m.cvReadyForAppendixD)
          ? 'All promoter CVs & 150-word bios ready for grant submission'
          : 'Upload CVs for every promoter before submitting grant forms',
      description:
        'LEO and Enterprise Ireland require up-to-date promoter CVs (Appendix D) alongside 150-word capability summaries.',
      onFixNow: () => onStepChange(0),
    },
  ];

  if (stepIndex === 6) {
    const buildStep6AuditPayload = (
      decisionsMap: Record<string, BlindSpotTriageDecision>
    ) => {
      const teamBs: TeamBlindSpotItem[] = bsCards.map((c) => ({
        id: c.id,
        title: c.title,
        category: 'SINGLE_POINT_OF_FAILURE_OR_BURNOUT',
        severity: 'IMPORTANT',
        whyItMatters: c.description,
        recommendedActionOrFix: 'Reviewed in Team Focus Canvas.',
        isResolved: decisionsMap[c.id] === 'ok',
      }));
      const genericBs: BlindSpotItem[] = bsCards.map((c) => ({
        id: c.id,
        category: c.tag,
        title: c.title,
        severity: 'WARNING',
        explanation: c.description,
        suggestedAction: 'Reviewed in Team Focus Canvas.',
      }));
      const s6: TeamBlindSpotAuditBriefData = {
        blindSpots: teamBs,
        blindSpotDecisions: decisionsMap,
        readinessConfidence: 'READY_FOR_GRANT_AUDIT_AND_LEO_APP_D',
        executiveTeamCapabilityNarrative:
          briefCapabilityNarrative.trim() ||
          teamMembers
            .map(
              (m) =>
                `${m.fullName} (${m.jobTitle}): ${m.compiled150WordNarrative}`
            )
            .join('\n\n'),
        governanceAndVestingNarrative:
          briefGovernanceNarrative.trim() ||
          (isCoFounderMode
            ? `Co-founders align on ${COFOUNDER_AWKWARD_QUESTIONS.filter((qItem) => {
                if (syncedResponses.length < 2) return false;
                const picks = syncedResponses.map(
                  (r) => r.answers?.[qItem.key]?.selectedOption || ''
                );
                return (
                  Boolean(picks[0]) &&
                  picks[0] !== '[LOCKED_UNTIL_REVEAL]' &&
                  picks.every((p) => p === picks[0])
                );
              }).length} of ${COFOUNDER_AWKWARD_QUESTIONS.length} governance questions.`
            : 'Solo founder guardrails and continuity plan documented.'),
        talentRetentionAndHiringNarrative:
          briefHiringNarrative.trim() ||
          hiringStrategySummary.trim() ||
          `${plannedRoles.length} planned role(s) across Years 1–3.`,
        lastSavedAt: new Date().toISOString(),
      };
      return { s6, genericBs };
    };

    return (
      <BlindSpotTriageDeck
        cards={bsCards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            const { s6, genericBs } = buildStep6AuditPayload(next);
            void onSaveStep6BlindSpotAudit?.(s6, genericBs, 95);
            void saveModuleFStep6BlindSpotAuditAction({
              planId: plan.id,
              blindSpotAudit: s6,
              thingsToConsider: genericBs,
              completionPercentage: 95,
            });
          }
        }}
        onParkQuestion={onParkOpenQuestion}
        onContinueToBrief={async () => {
          if (!isVaultReadonly) {
            const { s6, genericBs } = buildStep6AuditPayload(bsDecisions);
            await onSaveStep6BlindSpotAudit?.(s6, genericBs, 100);
            await saveModuleFStep6BlindSpotAuditAction({
              planId: plan.id,
              blindSpotAudit: s6,
              thingsToConsider: genericBs,
              completionPercentage: 100,
            });
          }
          onStepChange(7);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  // STEP 7: COMPLETE TEAM, GOVERNANCE & 3-YEAR HIRING BRIEF
  const totalSurvivalMonthly = syncedBudgets.reduce(
    (s, b) => s + computeNetMonthlySurvivalForFounder(b),
    0
  );
  const totalSavingsBuffer = syncedBudgets.reduce(
    (s, b) => s + (Number(b.personalSavingsBuffer) || 0),
    0
  );
  const runwayBriefMonths =
    totalSurvivalMonthly > 0
      ? (totalSavingsBuffer / totalSurvivalMonthly).toFixed(1)
      : '24+';

  const briefAlignedCount = COFOUNDER_AWKWARD_QUESTIONS.filter((qItem) => {
    if (syncedResponses.length < 2) return false;
    const picks = syncedResponses.map(
      (r) => r.answers?.[qItem.key]?.selectedOption || ''
    );
    return (
      Boolean(picks[0]) &&
      picks[0] !== '[LOCKED_UNTIL_REVEAL]' &&
      picks.every((p) => p === picks[0])
    );
  }).length;

  const briefSoloGuardrailsCount = SOLO_GUARDRAIL_QUESTIONS.filter((qItem) =>
    Boolean(syncedResponses[0]?.answers?.[qItem.key]?.selectedOption)
  ).length;

  const briefGovernanceSummaryLine = isCoFounderMode
    ? `Co-founders align on ${briefAlignedCount} of ${COFOUNDER_AWKWARD_QUESTIONS.length} questions`
    : `Solo founder documented ${briefSoloGuardrailsCount} of ${SOLO_GUARDRAIL_QUESTIONS.length} personal guardrails`;

  const resolvedBriefGovernanceNarrative = (() => {
    const raw = briefGovernanceNarrative.trim();
    if (!raw) return '';
    if (isCoFounderMode && briefAlignedCount > 0) {
      return raw.replace(
        /Co-founders align on 0 of \d+ governance questions\.?/i,
        `Co-founders align on ${briefAlignedCount} of ${COFOUNDER_AWKWARD_QUESTIONS.length} governance questions.`
      );
    }
    return raw;
  })();

  const briefCountryOnCostLabel =
    selectedCountry === 'IE'
      ? 'Includes 11.25% Irish Employer PRSI + 1.5% My Future Fund Auto-Enrolment Pension (capped at €80k).'
      : selectedCountry === 'GB'
        ? 'Includes 15% UK Employer NIC (above £5,000) + 3% Statutory Workplace Pension.'
        : 'Includes indicative ~12% employer payroll taxes & statutory benefits buffer.';

  const resolveOwnerName = (id: string) => {
    const member = teamMembers.find((m) => m.id === id);
    if (member) return member.fullName || 'Founder';
    const ext = EXTERNAL_OWNER_TAGS.find((e) => e.id === id);
    if (ext) return ext.label;
    return id;
  };

  const buildTeamBriefMarkdown = () => {
    const lines = [
      `# ${plan.title} — Team, Governance & 3-Year Hiring Brief`,
      '',
      `## 1. Promoters & Key Team (${totalEquityAllocated}% Equity Allocated)`,
      ...teamMembers.map((m) => {
        const cap = getWeeklyCapacityForCommitment(m.weeklyCommitment);
        const cvTag = m.cvFileName ? ` · CV attached (${m.cvFileName})` : '';
        return `- **${m.fullName || 'Founder'}** (${m.jobTitle}, ${cap.shortLabel}, ${m.equitySharePercent ?? 0}% equity${cvTag}): ${m.compiled150WordNarrative || 'Bio pending.'}`;
      }),
      '',
      `## 2. 7 Startup Hats & External Advisors`,
      ...hatAssignments.map((h, i) => {
        const owners = getHatOwnerIds(h).map(resolveOwnerName).join(', ');
        const conf =
          h.confidence === 'SKILL_GAP'
            ? ' [Skill gap]'
            : h.confidence === 'LEARNING_ON_THE_JOB'
              ? ' [Learning]'
              : '';
        return `- ${HATS_CONFIG[i]?.name || h.title}: ${owners || 'Unassigned'} (${h.weeklyHours}h/wk)${conf}`;
      }),
      ...(hatWorkloadStats.overloadedMembers.length > 0
        ? [
            `- **Capacity warning:** ${hatWorkloadStats.overloadedMembers
              .map(
                (o) =>
                  `${o.name} (${o.hrs}h vs ${o.capHours}h ${o.shortLabel.toLowerCase()} cap)`
              )
              .join(', ')}`,
          ]
        : []),
      ...(advisors.length > 0
        ? [
            `- **Advisors & Mentors:** ${advisors.map((a) => `${a.name} (${a.roleOrSpecialty}, ${a.cadence.toLowerCase()})`).join('; ')}`,
          ]
        : []),
      '',
      `## 3. Personal Survival & Runway`,
      ...syncedBudgets.map(
        (b) =>
          `- ${b.memberName || 'Founder'}: ${formatPlanCurrency(computeNetMonthlySurvivalForFounder(b), currency)}/mo minimum drawings · ${formatPlanCurrency(Number(b.personalSavingsBuffer) || 0, currency)} personal savings`
      ),
      `- **Combined runway:** ${runwayBriefMonths} months (${formatPlanCurrency(totalSavingsBuffer, currency)} total buffer)`,
      '',
      `## 4. Governance & Alignment`,
      `- ${briefGovernanceSummaryLine} (individual questionnaire responses kept private).`,
      '',
      `## 5. 3-Year Hiring Plan (Incl. Employer Taxes & Pension)`,
      `_${briefCountryOnCostLabel}_`,
      ...(plannedRoles.length > 0
        ? plannedRoles.map((r) => {
            const c = computeEmployerOnCostForAnnualSalary(
              r.grossAnnualSalary,
              selectedCountry
            );
            return `- Y${r.yearScheduled} ${r.targetQuarter} · ${r.title}: ${currencySym}${r.grossAnnualSalary.toLocaleString('en-IE')}/yr gross → ${currencySym}${c.trueEmployerAnnualCost.toLocaleString('en-IE')}/yr true employer cost`;
          })
        : ['- Lean founder-led execution (no PAYE hires scheduled yet).']),
      ...(contractorY1 + contractorY2 + contractorY3 > 0
        ? [
            `- Non-PAYE contractor budget: Y1 ${formatPlanCurrency(contractorY1, currency)} · Y2 ${formatPlanCurrency(contractorY2, currency)} · Y3 ${formatPlanCurrency(contractorY3, currency)}`,
          ]
        : []),
      `- Monthly payroll curve: M1 ${formatPlanCurrency(compSchedule.months36[0]?.totalCompensationCashOutflow || 0, currency)}/mo → M12 ${formatPlanCurrency(compSchedule.months36[11]?.totalCompensationCashOutflow || 0, currency)}/mo → M36 ${formatPlanCurrency(compSchedule.months36[35]?.totalCompensationCashOutflow || 0, currency)}/mo`,
    ];
    return lines.join('\n');
  };

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
      <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
        <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Team, Governance &amp; Job Creation brief
          </div>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            {plan.title} — team &amp; 3-year hiring plan
          </h1>

          {/* KPI Strip */}
          <div className="avoid-break-inside mt-7 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-emerald-50 p-4">
              <div className="tabular-nums text-xl font-semibold text-slate-900">
                {foundersOnly.length} →{' '}
                {foundersOnly.length +
                  plannedRoles.filter(
                    (r) => r.employmentMode !== 'CONTRACTOR_RETAINER'
                  ).length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                3-Year headcount
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="tabular-nums text-xl font-semibold text-slate-900">
                {formatPlanCurrency(totalSurvivalMonthly, currency)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Survival / mo</div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="tabular-nums text-lg font-semibold text-slate-900 sm:text-xl">
                {runwayBriefMonths}{' '}
                <span className="text-sm font-normal text-slate-500">
                  months
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Personal runway
              </div>
            </div>
          </div>

          {/* 1. Promoters, Commitments, CVs & Photos */}
          <section className="mt-8 border-t border-slate-100 pt-6">
            {/* Cap Table, Vesting & Unassigned Future Hire Pool */}
            {(equitySplitData.allocations.length > 0 || equitySplitData.optionPoolPercent > 0) && (
              <div className="avoid-break-inside mb-6 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                      Cap Table, Vesting &amp; Unassigned Future Hire Option Pool
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-700">
                      <strong>{getVestingScheduleLabel(equitySplitData)}</strong> ·{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {equitySplitData.optionPoolPercent.toFixed(1)}%
                      </span>{' '}
                      Future Hire Pool reserved (
                      <span className="font-mono tabular-nums">
                        {allocatedToHiresPercent.toFixed(1)}%
                      </span>{' '}
                      committed to planned hires ·{' '}
                      <span className="font-mono font-semibold tabular-nums text-emerald-800">
                        {Math.max(0, equitySplitData.optionPoolPercent - allocatedToHiresPercent).toFixed(1)}% unassigned
                      </span>
                      )
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStepChange(4)}
                    className="text-xs font-semibold text-emerald-800 hover:underline print:hidden"
                  >
                    Edit split →
                  </button>
                </div>
                {equitySplitData.allocations.length > 0 && (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full min-w-[380px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-3 py-2">Shareholder / Pool</th>
                          <th className="px-3 py-2 text-right">Day-1 Issued</th>
                          <th className="px-3 py-2 text-right">Fully Diluted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {equitySplitData.allocations.map((a) => (
                          <tr key={a.memberId}>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {a.name}{' '}
                              {a.roleTitle ? (
                                <span className="text-slate-500">({a.roleTitle})</span>
                              ) : null}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                              {a.dayOnePercent.toFixed(1)}%
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {a.fullyDilutedPercent.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-emerald-50/50">
                          <td className="px-3 py-2 font-semibold text-emerald-900">
                            Unassigned Future Hire &amp; Advisor Option Pool
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-400">
                            —
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-emerald-800">
                            {equitySplitData.optionPoolPercent.toFixed(1)}%
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
                {equitySplitData.equityRationaleNotes?.trim() && (
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Notes:</strong> {equitySplitData.equityRationaleNotes.trim()}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                1 · Promoters &amp; 150-word bios
              </h2>
              <div className="tabular-nums text-xs text-slate-500">
                {totalEquityAllocated}% equity allocated
              </div>
            </div>
            <div className="mt-3 space-y-4">
              {teamMembers.map((m, idx) => {
                const cap = getWeeklyCapacityForCommitment(m.weeklyCommitment);
                return (
                  <div
                    key={m.id}
                    className="avoid-break-inside rounded-xl border border-slate-100 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {m.photoUrl ? (
                          <img
                            src={m.photoUrl}
                            alt={m.fullName || 'Founder'}
                            className="h-10 w-10 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold text-slate-600">
                            {getInitials(m.fullName)}
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {m.fullName || `Member ${idx + 1}`}{' '}
                            <span className="font-normal text-slate-500">
                              · {m.jobTitle} ({m.equitySharePercent ?? 0}%)
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                            <span>{cap.shortLabel}</span>
                            {m.priorIndustryExperienceYears ? (
                              <span>
                                · {m.priorIndustryExperienceYears} yrs exp
                              </span>
                            ) : null}
                            {m.cvFileName ? (
                              <span className="font-medium text-emerald-700">
                                · CV attached
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                    {m.relevantEducationAndDegrees ||
                    m.keyPastCompaniesOrTrackRecord ||
                    m.relevantTrainingCourses ? (
                      <div className="mt-2.5 text-xs text-slate-500">
                        {[
                          m.relevantEducationAndDegrees,
                          m.keyPastCompaniesOrTrackRecord,
                          m.relevantTrainingCourses,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    ) : null}
                    {m.compiled150WordNarrative ? (
                      <p className="mt-3 text-sm leading-relaxed text-slate-700">
                        {m.compiled150WordNarrative}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. 7 Startup Hats, Workload & Advisors */}
          <section className="mt-7 border-t border-slate-100 pt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                2 · 7 Startup hats &amp; shared ownership
              </h2>
              <div className="tabular-nums text-xs text-slate-500">
                {hatWorkloadStats.totalWeeklyHrs}h / wk total
              </div>
            </div>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
              {hatAssignments.map((h, i) => {
                const owners = getHatOwnerIds(h).map(resolveOwnerName);
                return (
                  <div
                    key={h.hatKey}
                    className="avoid-break-inside flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-800">
                        {HATS_CONFIG[i]?.name || h.title}
                      </span>
                      {h.confidence === 'SKILL_GAP' ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Gap
                        </span>
                      ) : h.confidence === 'LEARNING_ON_THE_JOB' ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          Learning
                        </span>
                      ) : null}
                    </div>
                    <span className="text-right text-slate-600">
                      {owners.length > 0 ? owners.join(', ') : 'Unassigned'}{' '}
                      <span className="tabular-nums text-slate-400">
                        ({h.weeklyHours}h/wk)
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            {hatWorkloadStats.overloadedMembers.length > 0 ? (
              <div className="avoid-break-inside mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                <strong>Capacity note:</strong>{' '}
                {hatWorkloadStats.overloadedMembers
                  .map(
                    (o) =>
                      `${o.name} is assigned ${o.hrs}h/wk vs ${o.capHours}h ${o.shortLabel.toLowerCase()} cap`
                  )
                  .join('; ')}
                .
              </div>
            ) : null}
            {advisors.length > 0 ? (
              <div className="avoid-break-inside mt-3 rounded-xl bg-surface px-4 py-2.5 text-xs text-slate-600">
                <span className="font-medium text-slate-800">
                  External advisors:
                </span>{' '}
                {advisors
                  .map(
                    (a) =>
                      `${a.name} (${a.roleOrSpecialty}, ${a.cadence.toLowerCase()})`
                  )
                  .join(' · ')}
              </div>
            ) : null}
          </section>

          {/* 3. Personal Survival & Runway */}
          <section className="mt-7 border-t border-slate-100 pt-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              3 · Personal survival &amp; founder runway
            </h2>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
              {syncedBudgets.map((b) => {
                const netMo = computeNetMonthlySurvivalForFounder(b);
                const sav = Number(b.personalSavingsBuffer) || 0;
                return (
                  <div
                    key={b.memberId}
                    className="avoid-break-inside flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {b.memberName || 'Founder'}
                    </span>
                    <span className="tabular-nums text-right text-slate-600">
                      <strong className="text-slate-900">
                        {formatPlanCurrency(netMo, currency)}/mo
                      </strong>{' '}
                      <span className="text-slate-400">
                        · {formatPlanCurrency(sav, currency)} buffer
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Governance & Alignment Summary (High-Level Only — No Q&A Details) */}
          <section className="mt-7 border-t border-slate-100 pt-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              4 · {isCoFounderMode ? 'Co-founder alignment' : 'Founder guardrails'}
            </h2>
            <div className="avoid-break-inside mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-surface/60 px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">
                  {briefGovernanceSummaryLine}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {isCoFounderMode
                    ? 'Individual questionnaire answers are kept private and omitted from this brief.'
                    : 'Personal continuity & burnout rules are recorded privately in your workspace.'}
                </div>
              </div>
              <span className="tabular-nums shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                {isCoFounderMode
                  ? `${briefAlignedCount} / ${COFOUNDER_AWKWARD_QUESTIONS.length}`
                  : `${briefSoloGuardrailsCount} / ${SOLO_GUARDRAIL_QUESTIONS.length}`}
              </span>
            </div>
          </section>

          {/* 5. 3-Year Job Creation & True Employer Cost */}
          <section className="mt-7 border-t border-slate-100 pt-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              5 · 3-Year job creation &amp; true employer cost
            </h2>
            {plannedRoles.length > 0 ? (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {plannedRoles.map((r) => {
                  const c = computeEmployerOnCostForAnnualSalary(
                    r.grossAnnualSalary,
                    selectedCountry
                  );
                  return (
                    <div
                      key={r.id}
                      className="avoid-break-inside flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-medium text-slate-900">
                          {r.title || 'Planned role'}
                        </span>
                        <span className="tabular-nums ml-1.5 text-slate-400">
                          Y{r.yearScheduled} {r.targetQuarter}
                        </span>
                      </div>
                      <div className="tabular-nums text-right">
                        <span className="font-semibold text-slate-900">
                          {currencySym}
                          {c.trueEmployerAnnualCost.toLocaleString('en-IE')}/yr
                        </span>
                        <span className="ml-1 text-slate-400">
                          ({currencySym}
                          {(r.grossAnnualSalary || 0).toLocaleString('en-IE')}{' '}
                          gross)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Lean founder-led plan (no PAYE hires scheduled yet).
              </p>
            )}
            <div className="mt-2.5 space-y-1 text-xs text-slate-500">
              {contractorY1 + contractorY2 + contractorY3 > 0 ? (
                <div className="tabular-nums">
                  Non-PAYE contractor budget: Y1{' '}
                  {formatPlanCurrency(contractorY1, currency)} · Y2{' '}
                  {formatPlanCurrency(contractorY2, currency)} · Y3{' '}
                  {formatPlanCurrency(contractorY3, currency)}
                </div>
              ) : null}
              <div className="tabular-nums">
                Monthly payroll curve: M1{' '}
                {formatPlanCurrency(
                  compSchedule.months36[0]?.totalCompensationCashOutflow || 0,
                  currency
                )}{' '}
                → M12{' '}
                {formatPlanCurrency(
                  compSchedule.months36[11]?.totalCompensationCashOutflow || 0,
                  currency
                )}{' '}
                → M36{' '}
                {formatPlanCurrency(
                  compSchedule.months36[35]?.totalCompensationCashOutflow || 0,
                  currency
                )}
              </div>
              <div className="text-slate-400">{briefCountryOnCostLabel}</div>
            </div>
          </section>

          {/* 6. Grant-Ready Executive Narratives (If Synthesized) */}
          {briefCapabilityNarrative ||
          briefGovernanceNarrative ||
          briefHiringNarrative ? (
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                6 · Grant-ready executive summary (feeds Business Plan &amp; Grants)
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
                {briefCapabilityNarrative ? (
                  <p>{briefCapabilityNarrative}</p>
                ) : null}
                {resolvedBriefGovernanceNarrative ? (
                  <p>{resolvedBriefGovernanceNarrative}</p>
                ) : null}
                {briefHiringNarrative ? <p>{briefHiringNarrative}</p> : null}
              </div>
            </section>
          ) : null}
        </article>
      </div>

      {/* Right Column: Checklist & Continue to Operations */}
      <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
        <FocusHeading
          title="Your team plan is ready"
          subtitle="Now when you move into Operations next, every team member and planned hire is ready to assign to order steps and risks."
        />

        <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
          {[
            'People',
            '7 Hats',
            'Survival',
            isCoFounderMode ? 'Alignment' : 'Guardrails',
            'Equity & Pool',
            'Hiring',
            'Blind spots',
          ].map((l, idx) => (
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
            disabled={isDraftingAuditBrief}
            onClick={() => void handleSynthesizeGrantNarratives()}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 py-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-50"
          >
            <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
            {isDraftingAuditBrief
              ? 'Synthesizing grant narratives…'
              : briefCapabilityNarrative
                ? 'Refresh grant narratives with AI'
                : 'Synthesize grant narratives for Business Plan'}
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
              await navigator.clipboard.writeText(buildTeamBriefMarkdown());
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
          onClick={onContinueToOperations}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
        >
          Continue to Operations
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
