'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FileText,
  Loader2,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  formatPlanCurrency,
  getPlanTrackCapabilities,
} from '@/lib/localization';
import type { ModuleCode } from '@/lib/entitlements';
import type {
  ActiveStartupPlan,
  BusinessPlanVersionItem,
  BusinessPlanArchetype,
  ModuleLCompiledSectionItem,
  ModuleLContradictionAuditItem,
  SavedModuleLData,
} from '@/lib/auth/session-store';
import {
  saveBusinessPlanStudioVersionsAction,
  compileBusinessPlanSectionAction,
  auditBusinessPlanVersionAction,
  polishBusinessPlanChapterAction,
  compileAllBusinessPlanSectionsAction,
} from '@/app/actions/business-plan-studio';
import { computeModuleBMarketSizingTotals } from '@/lib/finance/cross-module-normalizer';
import {
  buildGroundedPlanFactPackString,
  extractMasterDocumentVerifiedFacts,
} from '@/lib/export/master-document-brief';
import { escapeDocumentHtml } from '@/lib/export/document-shell';
import { formatStudioTargetAudienceLabel } from '@/lib/export/enum-labels';

export interface FocusBusinessPlanStudioViewProps {
  plan: ActiveStartupPlan;
  founderName?: string;
  selectedCountry?: string;
  isVaultReadonly?: boolean;
  whiteLabelEnabled?: boolean;
  onUpdatePlanModuleLData?: (updatedModuleL: SavedModuleLData) => void;
  onJumpToModule?: (
    moduleCode: ModuleCode,
    targetStep?: number,
    highlightId?: string
  ) => void;
  onNavigateToModule?: (
    moduleCode: ModuleCode,
    targetStep?: number,
    highlightId?: string
  ) => void;
}

interface ArchetypeCatalogItem {
  archetype: BusinessPlanArchetype;
  title: string;
  audienceBadge: string;
  targetAudience:
    | 'GRANT_COMMITTEE'
    | 'COMMERCIAL_BANK'
    | 'ANGEL_INVESTOR'
    | 'ADVISOR_BOARD'
    | 'INTERNAL_TEAM';
  targetTone:
    | 'EVIDENCE_LED_ASSESSOR'
    | 'UNDERWRITER_CONSERVATIVE'
    | 'VENTURE_HIGH_GROWTH'
    | 'EXECUTIVE_CRISP';
  defaultAsk: number;
  summary: string;
  sectionsTemplate: {
    sectionNumber: number;
    title: string;
    assessorPrompt: string;
    wordLimit: number;
    scoringWeightPercent: number;
    sourceModules: ModuleCode[];
  }[];
}

const MODULE_SHORT_LABELS: Record<string, string> = {
  MOD_A_IDEATION: 'Idea',
  MOD_A_IDEA: 'Idea',
  MOD_B_MARKET: 'Market',
  MOD_C_SURVEYS_FEEDBACK: 'Surveys',
  MOD_C_SURVEYS: 'Surveys',
  MOD_D_PRODUCT_BUILD: 'Product',
  MOD_D_PRODUCT: 'Product',
  MOD_E_OPERATIONS: 'Operations',
  MOD_E_OPS: 'Operations',
  MOD_F_COFOUNDER_TEAM: 'Team',
  MOD_F_TEAM: 'Team',
  MOD_G_LAUNCHPAD: 'Set up',
  MOD_G_SETUP: 'Set up',
  MOD_H_REVENUE: 'Pricing',
  MOD_H_PRICING: 'Pricing',
  MOD_I_MARKETING: 'Marketing',
  MOD_J_FINANCE: 'Finance',
  MOD_K_GRANTS_FUNDING: 'Grants',
  MOD_K_GRANTS: 'Grants',
  MOD_L_BUSINESS_PLAN: 'Business plan',
};

function normalizeTargetModuleCode(raw?: string): ModuleCode {
  const upper = (raw || '').trim().toUpperCase();
  if (upper.startsWith('MOD_A')) return 'MOD_A_IDEATION';
  if (upper.startsWith('MOD_B')) return 'MOD_B_MARKET';
  if (upper.startsWith('MOD_C')) return 'MOD_C_SURVEYS_FEEDBACK';
  if (upper.startsWith('MOD_D')) return 'MOD_D_PRODUCT_BUILD';
  if (upper.startsWith('MOD_E')) return 'MOD_E_OPERATIONS';
  if (upper.startsWith('MOD_F')) return 'MOD_F_COFOUNDER_TEAM';
  if (upper.startsWith('MOD_G')) return 'MOD_G_LAUNCHPAD';
  if (upper.startsWith('MOD_H')) return 'MOD_H_REVENUE';
  if (upper.startsWith('MOD_I')) return 'MOD_I_MARKETING';
  if (upper.startsWith('MOD_J')) return 'MOD_J_FINANCE';
  if (upper.startsWith('MOD_K')) return 'MOD_K_GRANTS_FUNDING';
  return 'MOD_L_BUSINESS_PLAN';
}

const ARCHETYPE_CATALOG: ArchetypeCatalogItem[] = [
  {
    archetype: 'COMMERCIAL_BANK_LOAN',
    title: 'Commercial Bank & Term Loan Application',
    audienceBadge: 'Commercial Bank Credit Committee',
    targetAudience: 'COMMERCIAL_BANK',
    targetTone: 'UNDERWRITER_CONSERVATIVE',
    defaultAsk: 35000,
    summary:
      'Structured for commercial bank credit officers and business loan underwriters. Focuses on cashflow trough, debt service coverage (DSCR), collateral assets, founder survival budget, and downside buffers.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Executive Summary & Credit Facility Request',
        assessorPrompt:
          'State the exact loan facility requested, purpose of borrowing, promoter commitment, and repayment security sources.',
        wordLimit: 350,
        scoringWeightPercent: 20,
        sourceModules: ['MOD_A_IDEATION', 'MOD_F_COFOUNDER_TEAM', 'MOD_J_FINANCE'],
      },
      {
        sectionNumber: 2,
        title: 'Promoter Track Record & Personal Survival Budget',
        assessorPrompt:
          'Detail promoter background, relevant industry domain expertise, and verified monthly personal survival budget.',
        wordLimit: 400,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_F_COFOUNDER_TEAM'],
      },
      {
        sectionNumber: 3,
        title: 'Commercial Model, Customer Validation & Pricing Predictability',
        assessorPrompt:
          'Demonstrate customer willingness-to-pay, contract visibility, recurring revenue stability, and debtor terms.',
        wordLimit: 400,
        scoringWeightPercent: 20,
        sourceModules: ['MOD_C_SURVEYS_FEEDBACK', 'MOD_H_REVENUE'],
      },
      {
        sectionNumber: 4,
        title: 'Operations, Premises, Assets & Fulfillment Resiliency',
        assessorPrompt:
          'Describe operating premises, leased vs. owned capital equipment, supply chain continuity, and insurance coverage.',
        wordLimit: 400,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_E_OPERATIONS', 'MOD_G_LAUNCHPAD'],
      },
      {
        sectionNumber: 5,
        title: '3-Year Financial Model, Debt Service Coverage & Cashflow Trough',
        assessorPrompt:
          'Provide 36-month P&L and cashflow projections, identifying the lowest cash trough month and stress-tested debt service coverage.',
        wordLimit: 450,
        scoringWeightPercent: 20,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE'],
      },
    ],
  },
  {
    archetype: 'IE_LEO_OFFICIAL_GRANT',
    title: 'Irish LEO & Enterprise Ireland Grant Application',
    audienceBadge: 'Ireland LEO / EI Evaluation Committee',
    targetAudience: 'GRANT_COMMITTEE',
    targetTone: 'EVIDENCE_LED_ASSESSOR',
    defaultAsk: 50000,
    summary:
      'Formatted for Local Enterprise Office (Feasibility, Priming) and Enterprise Ireland evaluation committees. Prioritizes export potential, non-displacement, 3-quote supplier procurement, and 3-year net job creation.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Promoter Background & Track Record',
        assessorPrompt:
          'Outline promoter professional background, domain expertise, Day-1 startup roles, and full-time commitment.',
        wordLimit: 400,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_A_IDEATION', 'MOD_F_COFOUNDER_TEAM'],
      },
      {
        sectionNumber: 2,
        title: 'Product / Service Innovation & Technical Merit',
        assessorPrompt:
          'Explain the product innovation, build architecture, own-vs-rent choices, and work package breakdown (WP1..n).',
        wordLimit: 450,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_D_PRODUCT_BUILD'],
      },
      {
        sectionNumber: 3,
        title: 'Market Sizing, Export Potential & Non-Displacement Defense',
        assessorPrompt:
          'Substantiate TAM/SAM/SOM, target international export markets, and demonstrate zero domestic displacement.',
        wordLimit: 450,
        scoringWeightPercent: 20,
        sourceModules: ['MOD_A_IDEATION', 'MOD_B_MARKET'],
      },
      {
        sectionNumber: 4,
        title: 'Primary Customer Discovery & Validated Pricing',
        assessorPrompt:
          'Detail primary customer discovery proof, unbiased survey statistics, interview findings, and validated pricing appetite.',
        wordLimit: 400,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_C_SURVEYS_FEEDBACK', 'MOD_H_REVENUE'],
      },
      {
        sectionNumber: 5,
        title: 'Operations, 3-Quote Procurement & Risk Controls',
        assessorPrompt:
          'Outline operational mechanics, premises, equipment schedule, 3-quote procurement compliance (items ≥ €1,000), and risk controls.',
        wordLimit: 400,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_E_OPERATIONS', 'MOD_G_LAUNCHPAD'],
      },
      {
        sectionNumber: 6,
        title: '3-Year Job Creation Schedule & Salary Plan',
        assessorPrompt:
          'Detail scheduled headcount growth, employer PRSI payroll costs, and regional economic additionality.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_F_COFOUNDER_TEAM', 'MOD_J_FINANCE'],
      },
      {
        sectionNumber: 7,
        title: '36-Month Financial Projections & Vouched Grant Ask',
        assessorPrompt:
          'Reconcile unit economics, Pocket Profit breakeven month, 36-month cashflow trough, and the matching vouched grant ask.',
        wordLimit: 400,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING'],
      },
    ],
  },
  {
    archetype: 'UK_INNOVATE_UK_9Q',
    title: 'UK Innovate UK Smart Grants Application (9 Questions)',
    audienceBadge: 'UK Innovate UK IFS Assessors',
    targetAudience: 'GRANT_COMMITTEE',
    targetTone: 'EVIDENCE_LED_ASSESSOR',
    defaultAsk: 100000,
    summary:
      'Engineered for Innovate UK (UKRI) independent assessors. Enforces strict 400-word discipline per question covering R&D challenge, technical step-change, work packages, risks, and public funding additionality.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Q1: Need or Challenge',
        assessorPrompt:
          'What is the specific business need or societal challenge addressed, and why have existing solutions failed?',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_A_IDEATION', 'MOD_C_SURVEYS_FEEDBACK'],
      },
      {
        sectionNumber: 2,
        title: 'Q2: Approach & Innovation',
        assessorPrompt:
          'Describe the technical innovation, methodology, freedom-to-operate, and step-change beyond current state-of-the-art.',
        wordLimit: 400,
        scoringWeightPercent: 12,
        sourceModules: ['MOD_B_MARKET', 'MOD_D_PRODUCT_BUILD'],
      },
      {
        sectionNumber: 3,
        title: 'Q3: Team & Resources',
        assessorPrompt:
          'Demonstrate that the team has the technical, commercial, and operational capability to deliver the project.',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_F_COFOUNDER_TEAM', 'MOD_G_LAUNCHPAD'],
      },
      {
        sectionNumber: 4,
        title: 'Q4: Market Awareness & Route to Market',
        assessorPrompt:
          'What is the addressable market size (TAM/SAM/SOM), competitive wedge, and commercial route to market?',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_B_MARKET', 'MOD_I_MARKETING'],
      },
      {
        sectionNumber: 5,
        title: 'Q5: Project Management & Work Packages',
        assessorPrompt:
          'Detail work packages WP1..n, lead responsibilities, milestone deliverables, timings, and technical dependencies.',
        wordLimit: 400,
        scoringWeightPercent: 12,
        sourceModules: ['MOD_D_PRODUCT_BUILD', 'MOD_E_OPERATIONS'],
      },
      {
        sectionNumber: 6,
        title: 'Q6: Risks & Mitigation Matrix',
        assessorPrompt:
          'Detail primary technical, commercial, operational, and regulatory risks, assessing likelihood, impact, and mitigations.',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_E_OPERATIONS'],
      },
      {
        sectionNumber: 7,
        title: 'Q7: Added Value of Public Funding',
        assessorPrompt:
          'Why is public funding required? Prove additionality: why would this project not proceed at the same speed or scale privately?',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_K_GRANTS_FUNDING', 'MOD_L_BUSINESS_PLAN'],
      },
      {
        sectionNumber: 8,
        title: 'Q8: Economic, Environmental & Societal Impact',
        assessorPrompt:
          'What are the wider economic, environmental, societal, and UK job creation impacts of this innovation?',
        wordLimit: 400,
        scoringWeightPercent: 11,
        sourceModules: ['MOD_F_COFOUNDER_TEAM', 'MOD_K_GRANTS_FUNDING'],
      },
      {
        sectionNumber: 9,
        title: 'Q9: Costs & Value for Money',
        assessorPrompt:
          'Explain how project costs represent value for money across labour, materials, capital usage depreciation, and subcontractors.',
        wordLimit: 400,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_E_OPERATIONS', 'MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING'],
      },
    ],
  },
  {
    archetype: 'INVESTOR_ANGEL_MEMO',
    title: 'Angel & Seed Investor Memorandum',
    audienceBadge: 'Angel Syndicate & Seed Investors',
    targetAudience: 'ANGEL_INVESTOR',
    targetTone: 'VENTURE_HIGH_GROWTH',
    defaultAsk: 250000,
    summary:
      'Designed for angel investors, syndicates, and seed funds. Highlights market timing, proprietary competitive wedge, empirical customer traction, unit economics, and round allocation.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Venture Vision, Problem & Market Timing ("Why Now?")',
        assessorPrompt:
          'Define the shift creating this opportunity, acute customer pain, and clear value proposition.',
        wordLimit: 400,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_A_IDEATION', 'MOD_B_MARKET'],
      },
      {
        sectionNumber: 2,
        title: 'Solution Architecture & Unfair Competitive Wedge',
        assessorPrompt:
          'What proprietary wedge or domain moat prevents incumbents from copying the product? Detail V1 scope.',
        wordLimit: 450,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_B_MARKET', 'MOD_D_PRODUCT_BUILD'],
      },
      {
        sectionNumber: 3,
        title: 'Customer Discovery Proof & Willingness-to-Pay',
        assessorPrompt:
          'Present empirical validation metrics from prospective customers, discovery interviews, and waitlist demand.',
        wordLimit: 350,
        scoringWeightPercent: 20,
        sourceModules: ['MOD_C_SURVEYS_FEEDBACK'],
      },
      {
        sectionNumber: 4,
        title: 'Go-to-Market Engine & First Customers Playbook',
        assessorPrompt:
          'Detail unit CAC expectations, distribution channels, positioning, and early customer conversion.',
        wordLimit: 400,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_I_MARKETING'],
      },
      {
        sectionNumber: 5,
        title: 'Unit Economics, 3-Year Scale & Seed Round Terms',
        assessorPrompt:
          'Present contribution margin, breakeven velocity, 36-month revenue trajectory, and proposed round allocation.',
        wordLimit: 450,
        scoringWeightPercent: 15,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE', 'MOD_K_GRANTS_FUNDING'],
      },
    ],
  },
  {
    archetype: 'LEAN_ONE_PAGER',
    title: '2-Page Executive Teaser Brief',
    audienceBadge: 'Advisors, Mentors & Intro Brief',
    targetAudience: 'ADVISOR_BOARD',
    targetTone: 'EXECUTIVE_CRISP',
    defaultAsk: 50000,
    summary:
      'Concise 2-page executive brief built for board advisors, mentors, lender pre-checks, and warm investor introductions.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Venture Snapshot & Core Problem',
        assessorPrompt:
          '1-sentence value proposition, beachhead customer, and validated problem urgency.',
        wordLimit: 200,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_A_IDEATION', 'MOD_B_MARKET'],
      },
      {
        sectionNumber: 2,
        title: 'The Solution & Competitive Wedge',
        assessorPrompt:
          'Core product mechanism, unfair advantage, and primary customer validation proof.',
        wordLimit: 200,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_B_MARKET', 'MOD_D_PRODUCT_BUILD'],
      },
      {
        sectionNumber: 3,
        title: 'Commercial Model & Breakeven Crossover',
        assessorPrompt:
          'Net pricing, contribution margin percentage, breakeven customer volume, and profitability timing.',
        wordLimit: 200,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_H_REVENUE'],
      },
      {
        sectionNumber: 4,
        title: 'The Team & Capital Ask',
        assessorPrompt:
          'Founder background, domain credentials, current capital ask, and target milestones.',
        wordLimit: 200,
        scoringWeightPercent: 25,
        sourceModules: ['MOD_F_COFOUNDER_TEAM', 'MOD_J_FINANCE'],
      },
    ],
  },
  {
    archetype: 'STANDARD_COMPREHENSIVE_PLAN',
    title: 'Comprehensive Master Business Plan (10 Chapters)',
    audienceBadge: 'Comprehensive Stakeholder Plan',
    targetAudience: 'INTERNAL_TEAM',
    targetTone: 'EXECUTIVE_CRISP',
    defaultAsk: 50000,
    summary:
      'Complete 10-chapter business plan covering every strategic, operational, and financial dimension for partners, co-founders, and institutional stakeholders.',
    sectionsTemplate: [
      {
        sectionNumber: 1,
        title: 'Executive Summary',
        assessorPrompt:
          'Synthesize the venture into a clear, authoritative 350-word executive overview.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_A_IDEATION', 'MOD_H_REVENUE'],
      },
      {
        sectionNumber: 2,
        title: 'Company Description, Mission & Structure',
        assessorPrompt:
          'Legal entity status, jurisdiction, founder motivation, and long-term mission.',
        wordLimit: 300,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_A_IDEATION', 'MOD_G_LAUNCHPAD'],
      },
      {
        sectionNumber: 3,
        title: 'Market Analysis & Beachhead Customer',
        assessorPrompt:
          'TAM, SAM, SOM, beachhead customer segment, and primary buyer pains.',
        wordLimit: 400,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_B_MARKET'],
      },
      {
        sectionNumber: 4,
        title: 'Competitive Wedge & State-of-the-Art Analysis',
        assessorPrompt:
          'Direct and indirect alternatives, unfair competitive advantage, and defensibility.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_B_MARKET'],
      },
      {
        sectionNumber: 5,
        title: 'Product Architecture & Build Plan',
        assessorPrompt:
          'Product format, distribution channels, build-vs-buy choices, and V1 work packages.',
        wordLimit: 400,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_D_PRODUCT_BUILD'],
      },
      {
        sectionNumber: 6,
        title: 'Operations, Fulfillment & Premises',
        assessorPrompt:
          'Day-to-day fulfillment flow, premises, equipment schedule, and operational risk controls.',
        wordLimit: 400,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_E_OPERATIONS'],
      },
      {
        sectionNumber: 7,
        title: 'Management Team & Governance',
        assessorPrompt:
          'Founder profiles, Day-1 role allocation, and 3-year hiring roadmap.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_F_COFOUNDER_TEAM'],
      },
      {
        sectionNumber: 8,
        title: 'Go-to-Market & Customer Acquisition',
        assessorPrompt:
          'Brand positioning, acquisition channels, first-10-customers playbook, and marketing budget.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_I_MARKETING'],
      },
      {
        sectionNumber: 9,
        title: '3-Year Financial Plan & Breakeven Analysis',
        assessorPrompt:
          'Unit economics, Pocket Profit crossover point, overheads, and 36-month cashflow trajectory.',
        wordLimit: 450,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_H_REVENUE', 'MOD_J_FINANCE'],
      },
      {
        sectionNumber: 10,
        title: 'Funding Requirements & Milestone Roadmap',
        assessorPrompt:
          'Capital requirement, non-dilutive grants or equity sources, and delivery milestones.',
        wordLimit: 350,
        scoringWeightPercent: 10,
        sourceModules: ['MOD_K_GRANTS_FUNDING'],
      },
    ],
  },
];

function getArchetypeLengthMeta(archetype?: BusinessPlanArchetype): {
  shortBadge: string;
  totalTargetRange: string;
  chapterRangeNote: string;
} {
  switch (archetype) {
    case 'LEAN_ONE_PAGER':
      return {
        shortBadge: '4 ch · ~500–650w',
        totalTargetRange: '500–650w target',
        chapterRangeNote: '110–165w per chapter',
      };
    case 'INVESTOR_ANGEL_MEMO':
      return {
        shortBadge: '5 ch · ~1,100–1,400w',
        totalTargetRange: '1,100–1,400w target',
        chapterRangeNote: '200–290w per chapter',
      };
    case 'COMMERCIAL_BANK_LOAN':
    case 'UK_START_UP_LOANS_WORKBOOK':
      return {
        shortBadge: '5 ch · ~1,200–1,600w',
        totalTargetRange: '1,200–1,600w target',
        chapterRangeNote: '220–320w per chapter',
      };
    case 'IE_LEO_OFFICIAL_GRANT':
      return {
        shortBadge: '7 ch · ~1,800–2,400w',
        totalTargetRange: '1,800–2,400w target',
        chapterRangeNote: '240–340w per chapter',
      };
    case 'UK_INNOVATE_UK_9Q':
      return {
        shortBadge: '9 Qs · 400w/Q cap',
        totalTargetRange: '2,500–3,200w target',
        chapterRangeNote: '260–360w per question (400w max)',
      };
    case 'STANDARD_COMPREHENSIVE_PLAN':
    default:
      return {
        shortBadge: '10 ch · ~2,200–3,000w',
        totalTargetRange: '2,200–3,000w target',
        chapterRangeNote: '210–310w per chapter',
      };
  }
}

function countWords(text?: string): number {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function FocusBusinessPlanStudioView({
  plan,
  founderName = 'Founder',
  selectedCountry = 'IE',
  isVaultReadonly = false,
  whiteLabelEnabled = false,
  onUpdatePlanModuleLData,
  onJumpToModule,
  onNavigateToModule,
}: FocusBusinessPlanStudioViewProps) {
  const jumpHandler = onJumpToModule || onNavigateToModule;
  const effectiveCountry = plan.hqCountryCode || selectedCountry || 'IE';
  const trackCaps = useMemo(
    () => getPlanTrackCapabilities(effectiveCountry, plan.fundingTrackMode),
    [effectiveCountry, plan.fundingTrackMode]
  );
  const isUK = trackCaps.countryCode === 'GB';
  const isIreland = trackCaps.countryCode === 'IE';
  const isGrantsEnabled = trackCaps.isGrantsEnabled;
  const currency =
    plan.baseCurrency || (isUK ? 'GBP' : isIreland ? 'EUR' : 'USD');

  const availableArchetypes = useMemo(() => {
    return ARCHETYPE_CATALOG.filter((cat) => {
      if (cat.archetype === 'IE_LEO_OFFICIAL_GRANT') {
        return isGrantsEnabled && isIreland;
      }
      if (cat.archetype === 'UK_INNOVATE_UK_9Q') {
        return isGrantsEnabled && isUK;
      }
      return true;
    });
  }, [isGrantsEnabled, isIreland, isUK]);

  const defaultArchetypeForPlan: BusinessPlanArchetype = useMemo(() => {
    if (isGrantsEnabled && isIreland) return 'IE_LEO_OFFICIAL_GRANT';
    if (isGrantsEnabled && isUK) return 'COMMERCIAL_BANK_LOAN';
    return 'STANDARD_COMPREHENSIVE_PLAN';
  }, [isGrantsEnabled, isIreland, isUK]);

  const defaultTitleForPlan = useMemo(() => {
    if (isGrantsEnabled && isIreland) {
      return 'LEO Grant & Growth Business Plan';
    }
    if (isGrantsEnabled && isUK) {
      return 'Commercial Bank Credit & Loan Plan';
    }
    return 'Comprehensive Master Business Plan';
  }, [isGrantsEnabled, isIreland, isUK]);

  const normalizeVersionsForTrack = useMemo(() => {
    return (rawVersions: BusinessPlanVersionItem[]): BusinessPlanVersionItem[] => {
      return (rawVersions || [])
        .map((ver) => {
          const stripRoboticTelemetry = (
            secs: ModuleLCompiledSectionItem[]
          ): ModuleLCompiledSectionItem[] =>
            secs.map((sec) => {
              const txt = sec.compiledResponseText || '';
              if (
                txt.includes('Beachhead=') ||
                txt.includes('BlendedNetPrice=') ||
                txt.includes('FixedOverheads=') ||
                txt.includes('Y1BreakevenTarget=') ||
                txt.includes('TargetGrant=') ||
                txt.includes('WhySwitch=') ||
                txt.includes('HatsAssigned=')
              ) {
                return {
                  ...sec,
                  compiledResponseText: '',
                  isCustomEdited: false,
                };
              }
              return sec;
            });

          const resolveSectionsForVersion = (
            v: BusinessPlanVersionItem
          ): ModuleLCompiledSectionItem[] => {
            if (Array.isArray(v.sections) && v.sections.length > 0) {
              return stripRoboticTelemetry(v.sections);
            }
            if (
              Array.isArray(plan.moduleLData?.step3Compiler?.sections) &&
              plan.moduleLData.step3Compiler.sections.length > 0 &&
              (v.isPrimary ||
                v.id === plan.moduleLData?.activeVersionId ||
                v.archetype === plan.moduleLData?.step3Compiler?.modeCompiledFor)
            ) {
              return stripRoboticTelemetry(
                plan.moduleLData.step3Compiler.sections
              );
            }
            const cat =
              ARCHETYPE_CATALOG.find((c) => c.archetype === v.archetype) ||
              ARCHETYPE_CATALOG.find(
                (c) => c.archetype === defaultArchetypeForPlan
              ) ||
              ARCHETYPE_CATALOG[5];
            return cat.sectionsTemplate.map((tpl) => ({
              id: `sec-${tpl.sectionNumber}-${Date.now()}`,
              sectionNumber: tpl.sectionNumber,
              title: tpl.title,
              assessorQuestionPrompt: tpl.assessorPrompt,
              scoringWeightPercent: tpl.scoringWeightPercent,
              wordLimit: tpl.wordLimit,
              sourceModules: tpl.sourceModules,
              compiledResponseText: '',
            }));
          };

          const isForeignOrDisabledGrant =
            (ver.archetype === 'IE_LEO_OFFICIAL_GRANT' &&
              (!isGrantsEnabled || !isIreland)) ||
            (ver.archetype === 'UK_INNOVATE_UK_9Q' &&
              (!isGrantsEnabled || !isUK));

          if (!isForeignOrDisabledGrant) {
            return {
              ...ver,
              sections: resolveSectionsForVersion(ver),
            };
          }

          const hasCompiledContent = (ver.sections || []).some(
            (s) => (s.compiledResponseText || '').trim().length > 20
          );

          const replacementCat =
            ARCHETYPE_CATALOG.find(
              (c) => c.archetype === defaultArchetypeForPlan
            ) || ARCHETYPE_CATALOG[5];

          if (!hasCompiledContent) {
            return {
              ...ver,
              title: defaultTitleForPlan,
              archetype: replacementCat.archetype,
              targetAudience: replacementCat.targetAudience,
              targetTone: replacementCat.targetTone,
              sections: replacementCat.sectionsTemplate.map((tpl) => ({
                id: `sec-${tpl.sectionNumber}-${Date.now()}`,
                sectionNumber: tpl.sectionNumber,
                title: tpl.title,
                assessorQuestionPrompt: tpl.assessorPrompt,
                scoringWeightPercent: tpl.scoringWeightPercent,
                wordLimit: tpl.wordLimit,
                sourceModules: tpl.sourceModules,
                compiledResponseText: '',
              })),
            };
          }
          return null;
        })
        .filter((v): v is BusinessPlanVersionItem => v !== null);
    };
  }, [
    defaultArchetypeForPlan,
    defaultTitleForPlan,
    isGrantsEnabled,
    isIreland,
    isUK,
    plan.moduleLData?.step3Compiler?.sections,
    plan.moduleLData?.activeVersionId,
    plan.moduleLData?.step3Compiler?.modeCompiledFor,
  ]);

  const initialVersions: BusinessPlanVersionItem[] = useMemo(() => {
    if (plan.moduleLData?.versions && plan.moduleLData.versions.length > 0) {
      const cleaned = normalizeVersionsForTrack(plan.moduleLData.versions);
      if (cleaned.length > 0) return cleaned;
    }

    const catalogItem =
      ARCHETYPE_CATALOG.find((c) => c.archetype === defaultArchetypeForPlan) ||
      ARCHETYPE_CATALOG[5];

    return [
      {
        id: `bp-ver-${Date.now()}`,
        title: defaultTitleForPlan,
        archetype: defaultArchetypeForPlan,
        createdAt: new Date().toISOString(),
        lastEditedAt: new Date().toISOString(),
        isPrimary: true,
        targetAudience: catalogItem.targetAudience,
        targetTone: catalogItem.targetTone,
        targetFundingAsk: catalogItem.defaultAsk,
        sections: catalogItem.sectionsTemplate.map((tpl) => ({
          id: `sec-${tpl.sectionNumber}-${Date.now()}`,
          sectionNumber: tpl.sectionNumber,
          title: tpl.title,
          assessorQuestionPrompt: tpl.assessorPrompt,
          scoringWeightPercent: tpl.scoringWeightPercent,
          wordLimit: tpl.wordLimit,
          sourceModules: tpl.sourceModules,
          compiledResponseText: '',
        })),
        executiveHookStatement: `${plan.title} is an evidence-backed venture positioned for sustainable commercial growth in ${trackCaps.countryName}.`,
      },
    ];
  }, [
    plan.moduleLData?.versions,
    normalizeVersionsForTrack,
    defaultArchetypeForPlan,
    defaultTitleForPlan,
    plan.title,
    trackCaps.countryName,
  ]);

  const [versions, setVersions] =
    useState<BusinessPlanVersionItem[]>(initialVersions);
  const [activeVersionId, setActiveVersionId] = useState<string>(
    plan.moduleLData?.activeVersionId || initialVersions[0]?.id || ''
  );

  useEffect(() => {
    if (plan.moduleLData?.versions && plan.moduleLData.versions.length > 0) {
      const cleaned = normalizeVersionsForTrack(plan.moduleLData.versions);
      if (cleaned.length > 0) {
        setVersions(cleaned);
        setActiveVersionId((prevId) =>
          prevId && cleaned.some((v) => v.id === prevId)
            ? prevId
            : cleaned[0]?.id || prevId
        );
      }
    } else {
      setVersions(initialVersions);
      setActiveVersionId(initialVersions[0]?.id || '');
    }
  }, [
    plan.moduleLData?.versions,
    plan.moduleLData?.activeVersionId,
    normalizeVersionsForTrack,
    initialVersions,
  ]);

  const activeVersion = useMemo((): BusinessPlanVersionItem | undefined => {
    const raw = versions.find((v) => v.id === activeVersionId) || versions[0];
    if (!raw) return undefined;
    if (Array.isArray(raw.sections) && raw.sections.length > 0) {
      return raw;
    }
    const cat =
      ARCHETYPE_CATALOG.find((c) => c.archetype === raw.archetype) ||
      ARCHETYPE_CATALOG[5];
    return {
      ...raw,
      sections: cat.sectionsTemplate.map((tpl) => ({
        id: `sec-${tpl.sectionNumber}-${Date.now()}`,
        sectionNumber: tpl.sectionNumber,
        title: tpl.title,
        assessorQuestionPrompt: tpl.assessorPrompt,
        scoringWeightPercent: tpl.scoringWeightPercent,
        wordLimit: tpl.wordLimit,
        sourceModules: tpl.sourceModules,
        compiledResponseText: '',
      })),
    };
  }, [versions, activeVersionId]);

  const catalogMeta = useMemo(() => {
    return (
      availableArchetypes.find((c) => c.archetype === activeVersion?.archetype) ||
      ARCHETYPE_CATALOG.find((c) => c.archetype === activeVersion?.archetype) ||
      availableArchetypes[0] ||
      ARCHETYPE_CATALOG[5]
    );
  }, [activeVersion?.archetype, availableArchetypes]);

  // Editing & AI States
  const [editingSectionNumber, setEditingSectionNumber] = useState<
    number | null
  >(null);
  const [inlineEditText, setInlineEditText] = useState<string>('');
  const [customPolishInstruction, setCustomPolishInstruction] =
    useState<string>('');
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishBanner, setPolishBanner] = useState<string | null>(null);

  const [draftingSectionNumber, setDraftingSectionNumber] = useState<
    number | null
  >(null);
  const [chapterAssessorTips, setChapterAssessorTips] = useState<
    Record<number, string>
  >({});
  const [isCompilingAll, setIsCompilingAll] = useState(false);

  // Version Title & Target Ask Inline Editors
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [draftVersionTitle, setDraftVersionTitle] = useState('');
  const [draftTargetAsk, setDraftTargetAsk] = useState('');

  // Pre-Flight Audit State
  const [showAuditPanel, setShowAuditPanel] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditDefenseSummary, setAuditDefenseSummary] = useState<string | null>(
    null
  );

  // Create New Version Modal State
  const [isCreatingNewVersion, setIsCreatingNewVersion] = useState(false);
  const [newVersionTitle, setNewVersionTitle] = useState('');
  const [newVersionAsk, setNewVersionAsk] = useState('50000');
  const [selectedArchetypeForNew, setSelectedArchetypeForNew] =
    useState<BusinessPlanArchetype>(defaultArchetypeForPlan);
  const [isOtherStakeholder, setIsOtherStakeholder] = useState(false);
  const [otherStakeholderText, setOtherStakeholderText] = useState('');

  // Toast / Export State
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const chapterRefs = useRef<{ [key: number]: HTMLElement | null }>({});

  const verifiedFacts = useMemo(
    () => extractMasterDocumentVerifiedFacts(plan),
    [plan]
  );

  const marketTotals = useMemo(
    () => computeModuleBMarketSizingTotals(plan.moduleBData),
    [plan.moduleBData]
  );

  const headcountSummary = useMemo(() => {
    const foundersFte = Math.max(1, verifiedFacts.teamMembersCount || 1);
    const roles = plan.moduleFData?.step5HiringPlanData?.roles || [];
    const roleFte = (mode?: string) =>
      mode === 'FULL_TIME' ? 1 : mode === 'PART_TIME' ? 0.5 : 0;

    let prodY1 = 0;
    let prodY2 = 0;
    let prodY3 = 0;
    let salesY1 = 0;
    let salesY2 = 0;
    let salesY3 = 0;

    for (const r of roles) {
      const fte = roleFte(r.employmentMode);
      const yr = r.yearScheduled || 1;
      if (r.department === 'SALES_MARKETING') {
        if (yr <= 1) salesY1 += fte;
        if (yr <= 2) salesY2 += fte;
        if (yr <= 3) salesY3 += fte;
      } else {
        if (yr <= 1) prodY1 += fte;
        if (yr <= 2) prodY2 += fte;
        if (yr <= 3) prodY3 += fte;
      }
    }

    return {
      foundersFte,
      prodY1,
      prodY2,
      prodY3,
      salesY1,
      salesY2,
      salesY3,
      totalY1: foundersFte + prodY1 + salesY1,
      totalY2: foundersFte + prodY2 + salesY2,
      totalY3: foundersFte + prodY3 + salesY3,
      netNewHiresFte: prodY3 + salesY3,
    };
  }, [
    plan.moduleFData?.step5HiringPlanData?.roles,
    verifiedFacts.teamMembersCount,
  ]);

  function notify(msg: string) {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  async function persistVersions(
    newVersions: BusinessPlanVersionItem[],
    newActiveId?: string
  ) {
    setIsSaving(true);
    setVersions(newVersions);
    const targetActive = newActiveId ?? activeVersionId;
    setActiveVersionId(targetActive);

    const totalSec =
      newVersions.find((v) => v.id === targetActive)?.sections?.length || 1;
    const doneSec =
      newVersions
        .find((v) => v.id === targetActive)
        ?.sections?.filter((s) => countWords(s.compiledResponseText) > 20)
        .length || 0;
    const computedPct = Math.min(
      100,
      Math.max(
        plan.moduleLData?.completionPercentage || 0,
        doneSec > 0 ? Math.round((doneSec / totalSec) * 100) : 35
      )
    );

    const nowIso = new Date().toISOString();
    onUpdatePlanModuleLData?.({
      ...(plan.moduleLData || {}),
      versions: newVersions,
      activeVersionId: targetActive,
      completionPercentage: computedPct,
      lastSavedAt: nowIso,
    });

    try {
      const res = await saveBusinessPlanStudioVersionsAction({
        planId: plan.id,
        versions: newVersions,
        activeVersionId: targetActive,
        completionPercentage: computedPct,
      });
      if (!res.ok && res.error) {
        notify(res.error);
      }
    } catch {
      // Local optimistic update already preserved
    } finally {
      setIsSaving(false);
    }
  }

  function handleSaveSectionText(sectionNumber: number, text: string) {
    if (!activeVersion) return;
    const updatedSections = (activeVersion.sections || []).map((s) =>
      s.sectionNumber === sectionNumber
        ? { ...s, compiledResponseText: text, isCustomEdited: true }
        : s
    );
    const updatedVer: BusinessPlanVersionItem = {
      ...activeVersion,
      sections: updatedSections,
      lastEditedAt: new Date().toISOString(),
    };
    const nextVersions = versions.map((v) =>
      v.id === activeVersion.id ? updatedVer : v
    );
    void persistVersions(nextVersions);
    setEditingSectionNumber(null);
    setPolishBanner(null);
    notify(`Chapter ${sectionNumber}.0 saved`);
  }

  async function handleDraftSingleChapterWithAi(
    sectionNumber: number,
    fromInlineEditor: boolean = false
  ) {
    if (!activeVersion || isVaultReadonly) return;
    const targetSec = (activeVersion.sections || []).find(
      (s) => s.sectionNumber === sectionNumber
    );
    if (!targetSec) return;

    setDraftingSectionNumber(sectionNumber);
    if (fromInlineEditor) {
      setPolishBanner(null);
    }

    const summaryFactPack = buildGroundedPlanFactPackString(
      plan,
      activeVersion.executiveHookStatement
    );

    try {
      const res = await compileBusinessPlanSectionAction({
        planId: plan.id,
        versionId: activeVersion.id,
        archetype: activeVersion.archetype,
        sectionNumber: targetSec.sectionNumber,
        sectionTitle: targetSec.title,
        assessorPrompt: targetSec.assessorQuestionPrompt,
        wordLimit: targetSec.wordLimit,
        scoringWeightPercent: targetSec.scoringWeightPercent,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: effectiveCountry,
        baseCurrency: currency,
        targetTone: activeVersion.targetTone,
        currentResponseText: fromInlineEditor
          ? inlineEditText
          : targetSec.isCustomEdited
            ? targetSec.compiledResponseText
            : '',
        planContextSummary: summaryFactPack,
      });

      if (!res.allowed) {
        notify(res.aiAssessorTip || 'Unable to draft chapter right now.');
        return;
      }

      if (res.compiledResponseText) {
        if (res.aiAssessorTip) {
          setChapterAssessorTips((prev) => ({
            ...prev,
            [sectionNumber]: res.aiAssessorTip!,
          }));
        }
        if (editingSectionNumber === sectionNumber) {
          setInlineEditText(res.compiledResponseText);
          setPolishBanner(`Drafted with AI (${res.wordCount} words)`);
        }

        const updatedSections = (activeVersion.sections || []).map((s) =>
          s.sectionNumber === sectionNumber
            ? {
                ...s,
                compiledResponseText: res.compiledResponseText,
                isCustomEdited: true,
              }
            : s
        );
        const updatedVer: BusinessPlanVersionItem = {
          ...activeVersion,
          sections: updatedSections,
          lastEditedAt: new Date().toISOString(),
        };
        const nextVersions = versions.map((v) =>
          v.id === activeVersion.id ? updatedVer : v
        );
        await persistVersions(nextVersions);
        notify(`Chapter ${sectionNumber}.0 drafted (${res.wordCount} words)`);
      }
    } catch {
      notify('Network error while drafting chapter.');
    } finally {
      setDraftingSectionNumber(null);
    }
  }

  async function handleApplyPolish(presetInstruction?: string) {
    if (!activeVersion || editingSectionNumber === null || isVaultReadonly)
      return;
    const currentSec = (activeVersion.sections || []).find(
      (s) => s.sectionNumber === editingSectionNumber
    );
    if (!currentSec) return;

    const instruction = (presetInstruction || customPolishInstruction).trim();
    if (!instruction) return;

    setIsPolishing(true);
    setPolishBanner(null);

    const summaryFactPack = buildGroundedPlanFactPackString(
      plan,
      activeVersion.executiveHookStatement
    );

    try {
      const res = await polishBusinessPlanChapterAction({
        planId: plan.id,
        chapterTitle: currentSec.title,
        currentText: inlineEditText || currentSec.compiledResponseText,
        instruction,
        targetTone: activeVersion.targetTone,
        archetype: activeVersion.archetype,
        wordLimit: currentSec.wordLimit,
        assessorPrompt: currentSec.assessorQuestionPrompt,
        planContextSummary: summaryFactPack,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: effectiveCountry,
        baseCurrency: currency,
      });

      if (res.polishedText) {
        setInlineEditText(res.polishedText);
        setPolishBanner(res.summaryOfChanges || 'Chapter refined with AI');
        setCustomPolishInstruction('');
      }
    } catch {
      setPolishBanner('Could not refine text right now.');
    } finally {
      setIsPolishing(false);
    }
  }

  async function handleCompileAllChapters(
    overrideVersion?: BusinessPlanVersionItem,
    overrideVersionsList?: BusinessPlanVersionItem[]
  ) {
    const targetVer = overrideVersion || activeVersion;
    const baseVersions = overrideVersionsList || versions;
    if (!targetVer || isVaultReadonly) return;

    setIsCompilingAll(true);

    const summaryFactPack = buildGroundedPlanFactPackString(
      plan,
      targetVer.executiveHookStatement
    );

    try {
      const res = await compileAllBusinessPlanSectionsAction({
        planId: plan.id,
        versionId: targetVer.id,
        archetype: targetVer.archetype,
        targetTone: targetVer.targetTone,
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: effectiveCountry,
        baseCurrency: currency,
        planContextSummary: summaryFactPack,
        sections: (targetVer.sections || []).map((s) => ({
          sectionNumber: s.sectionNumber,
          title: s.title,
          assessorPrompt: s.assessorQuestionPrompt,
          wordLimit: s.wordLimit,
          scoringWeightPercent: s.scoringWeightPercent,
          currentResponseText: s.isCustomEdited ? s.compiledResponseText : '',
        })),
      });

      if (!res.ok) {
        notify(res.error || 'Could not compile chapters.');
        return;
      }

      if (res.compiledSections.length > 0) {
        const resultMap = new Map(
          res.compiledSections.map((r) => [
            r.sectionNumber,
            r.compiledResponseText,
          ])
        );
        const tipsMap: Record<number, string> = {};
        for (const r of res.compiledSections) {
          if (r.aiAssessorTip) {
            tipsMap[r.sectionNumber] = r.aiAssessorTip;
          }
        }
        if (Object.keys(tipsMap).length > 0) {
          setChapterAssessorTips((prev) => ({ ...prev, ...tipsMap }));
        }

        const updatedSections = (targetVer.sections || []).map((s) => ({
          ...s,
          compiledResponseText:
            resultMap.get(s.sectionNumber) || s.compiledResponseText,
          isCustomEdited: true,
        }));
        const updatedVer: BusinessPlanVersionItem = {
          ...targetVer,
          sections: updatedSections,
          lastEditedAt: new Date().toISOString(),
        };
        const nextVersions = baseVersions.map((v) =>
          v.id === targetVer.id ? updatedVer : v
        );
        await persistVersions(nextVersions, targetVer.id);
        notify(`All ${updatedSections.length} chapters drafted for ${targetVer.title}`);
      }
    } catch {
      notify('Network error while compiling chapters.');
    } finally {
      setIsCompilingAll(false);
    }
  }

  async function handleRunPreFlightAudit() {
    if (!activeVersion) return;
    setShowAuditPanel(true);
    setIsAuditing(true);

    try {
      const res = await auditBusinessPlanVersionAction({
        planId: plan.id,
        planTitle: plan.title,
        hqCountryCode: effectiveCountry,
        baseCurrency: currency,
        industryCategory: plan.industryCategory,
        targetFundingAskAmount: activeVersion.targetFundingAsk || 50000,
        archetype: activeVersion.archetype,
        moduleAExportPotential:
          verifiedFacts.exportScopeLabel || plan.exportPotential,
        moduleBSegments: marketTotals.hasMarketSizingData
          ? `Beachhead: ${verifiedFacts.beachheadSegment || 'Defined'} | SAM: ${formatPlanCurrency(marketTotals.samAnnual, currency)} | SOM: ${formatPlanCurrency(marketTotals.somAnnual, currency)}`
          : 'Market sizing not yet populated',
        moduleCSurveySummary:
          verifiedFacts.realSurveyResponses > 0 ||
          verifiedFacts.interviewsCount > 0
            ? `${verifiedFacts.realSurveyResponses} survey responses, ${verifiedFacts.interviewsCount} interviews, ${verifiedFacts.waitlistOptInsCount} waitlist leads`
            : 'No primary customer survey responses or interviews logged yet',
        moduleDPricingAndQuotes: `V1 scope items: ${verifiedFacts.v1MustHaveTitles.length}, Work packages: ${verifiedFacts.workPackagesCount} (${formatPlanCurrency(verifiedFacts.totalWorkPackagesCost, currency)})`,
        moduleEOperationsEquipment: verifiedFacts.hasModuleE
          ? `Premises: ${verifiedFacts.premisesModeLabel || 'Configured'} (${formatPlanCurrency(verifiedFacts.monthlyPremisesCost, currency)}/mo), Equipment items: ${verifiedFacts.equipmentItemsCount} (${formatPlanCurrency(verifiedFacts.totalEquipmentCapexExVat, currency)} ex-VAT)`
          : 'Operations & equipment schedule not yet completed',
        moduleFTeamAndHeadcount: `Founders: ${headcountSummary.foundersFte} FTE, Scheduled Y1->Y3 total FTE: ${headcountSummary.totalY1.toFixed(1)} -> ${headcountSummary.totalY3.toFixed(1)}`,
        moduleGLaunchpadSetup: `Operations readiness setup: ${verifiedFacts.hasModuleG ? 'Recorded' : 'Pending'}`,
        moduleHRevenueAndPricing:
          verifiedFacts.blendedAveragePriceNet > 0
            ? `Blended net price: ${formatPlanCurrency(verifiedFacts.blendedAveragePriceNet, currency)}, Monthly breakeven sales target: ${verifiedFacts.year1TargetCustomers}/month (~${verifiedFacts.year1TargetCustomers * 12}/year), Y1 projected turnover: ${formatPlanCurrency(verifiedFacts.year1ProjectedNetTurnover, currency)}`
            : 'Pricing & breakeven model not yet completed',
        moduleJFinanceAndCashflow: verifiedFacts.hasModuleJ
          ? `Fixed monthly overheads: ${formatPlanCurrency(verifiedFacts.monthlyFixedOverheadsTotal, currency)}/mo, Starting cash: ${formatPlanCurrency(verifiedFacts.startingCashBalanceDay1, currency)}`
          : '36-month cashflow model not yet completed',
        moduleKFundingStackAndBuffer: `Target ask on this version: ${formatPlanCurrency(activeVersion.targetFundingAsk || 50000, currency)}`,
      });

      if (!res.allowed) {
        setAuditDefenseSummary(
          res.preFlightDefenseSummary ||
            res.aiAssessorTip ||
            'Audit unavailable.'
        );
        return;
      }

      setAuditDefenseSummary(res.preFlightDefenseSummary || null);
      const updatedVer: BusinessPlanVersionItem = {
        ...activeVersion,
        auditScore: res.overallAuditScore,
        auditItems: res.auditItems as ModuleLContradictionAuditItem[],
        lastAuditedAt: new Date().toISOString(),
      };
      const nextVersions = versions.map((v) =>
        v.id === activeVersion.id ? updatedVer : v
      );
      await persistVersions(nextVersions);
      notify(`Pre-Flight Audit complete (${res.overallAuditScore}% readiness)`);
    } catch {
      notify('Could not run Pre-Flight Audit right now.');
    } finally {
      setIsAuditing(false);
    }
  }

  function handleSaveVersionMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVersion) return;
    const cleanTitle = draftVersionTitle.trim() || activeVersion.title;
    const parsedAsk = Number(draftTargetAsk);
    const cleanAsk =
      Number.isFinite(parsedAsk) && parsedAsk >= 0
        ? Math.round(parsedAsk)
        : activeVersion.targetFundingAsk || 50000;

    const updatedVer: BusinessPlanVersionItem = {
      ...activeVersion,
      title: cleanTitle,
      targetFundingAsk: cleanAsk,
      lastEditedAt: new Date().toISOString(),
    };
    const nextVersions = versions.map((v) =>
      v.id === activeVersion.id ? updatedVer : v
    );
    void persistVersions(nextVersions);
    setIsEditingMeta(false);
    notify('Version details updated');
  }

  function handleCreateVersion(andDraftWithAi: boolean = false) {
    const resolvedArchetype: BusinessPlanArchetype = isOtherStakeholder
      ? 'STANDARD_COMPREHENSIVE_PLAN'
      : selectedArchetypeForNew;
    const cat =
      ARCHETYPE_CATALOG.find((c) => c.archetype === resolvedArchetype) ||
      ARCHETYPE_CATALOG[5];

    const fallbackTitle =
      isOtherStakeholder && otherStakeholderText.trim()
        ? `${otherStakeholderText.trim()} Plan`
        : cat.title;
    const finalTitle = newVersionTitle.trim() || fallbackTitle;
    const parsedAsk = Number(newVersionAsk);
    const finalAsk =
      Number.isFinite(parsedAsk) && parsedAsk >= 0
        ? Math.round(parsedAsk)
        : cat.defaultAsk;

    const customAudienceContext =
      isOtherStakeholder && otherStakeholderText.trim()
        ? `Tailored specifically for ${otherStakeholderText.trim()}. `
        : '';

    const newVer: BusinessPlanVersionItem = {
      id: `bp-ver-${Date.now()}`,
      title: finalTitle,
      archetype: resolvedArchetype,
      createdAt: new Date().toISOString(),
      lastEditedAt: new Date().toISOString(),
      isPrimary: false,
      targetAudience: cat.targetAudience,
      targetTone: cat.targetTone,
      targetFundingAsk: finalAsk,
      sections: cat.sectionsTemplate.map((tpl) => ({
        id: `sec-${tpl.sectionNumber}-${Date.now()}`,
        sectionNumber: tpl.sectionNumber,
        title: tpl.title,
        assessorQuestionPrompt: `${customAudienceContext}${tpl.assessorPrompt}`,
        scoringWeightPercent: tpl.scoringWeightPercent,
        wordLimit: tpl.wordLimit,
        sourceModules: tpl.sourceModules,
        compiledResponseText: '',
      })),
      executiveHookStatement: `${customAudienceContext}${plan.title} addresses ${plan.conceptCanvas?.targetCustomer || 'target customers'} with validated commercial demand in ${trackCaps.countryName}.`,
    };

    const next = [...versions, newVer];
    void persistVersions(next, newVer.id);
    setIsCreatingNewVersion(false);
    setNewVersionTitle('');
    setOtherStakeholderText('');
    setIsOtherStakeholder(false);

    if (andDraftWithAi) {
      void handleCompileAllChapters(newVer, next);
    } else {
      notify(`Created "${finalTitle}"`);
    }
  }

  function handleDuplicateVersion(ver: BusinessPlanVersionItem) {
    const dup: BusinessPlanVersionItem = {
      ...ver,
      id: `bp-ver-copy-${Date.now()}`,
      title: `${ver.title} (Copy)`,
      createdAt: new Date().toISOString(),
      lastEditedAt: new Date().toISOString(),
      isPrimary: false,
      sections: (ver.sections || []).map((s) => ({
        ...s,
        id: `sec-${s.sectionNumber}-${Date.now()}`,
      })),
    };
    void persistVersions([...versions, dup], dup.id);
    notify(`Duplicated "${ver.title}"`);
  }

  function handleDeleteVersion(ver: BusinessPlanVersionItem) {
    if (versions.length <= 1) return;
    const ok = window.confirm(
      `Delete version "${ver.title}"? Your other versions and core module data will remain untouched.`
    );
    if (!ok) return;
    const filtered = versions.filter((v) => v.id !== ver.id);
    const nextActive =
      activeVersion?.id === ver.id ? filtered[0].id : activeVersionId;
    void persistVersions(filtered, nextActive);
    notify(`Deleted "${ver.title}"`);
  }

  function cleanChapterTitle(rawTitle: string): string {
    return (rawTitle || '').replace(/^\d+(?:\.\d+)?\.?\s+/, '').trim();
  }

  type WovenExecutiveBlock =
    | {
        kind: 'table';
        caption: string;
        statusBadge: string;
        headers: Array<{ label: string; align?: 'left' | 'right' }>;
        rows: Array<{
          cells: Array<{
            text: string;
            align?: 'left' | 'right';
            mono?: boolean;
            bold?: boolean;
          }>;
          highlight?: boolean;
        }>;
      }
    | {
        kind: 'metrics';
        caption: string;
        statusBadge: string;
        columns: 3 | 4;
        items: Array<{
          label: string;
          value: string;
          mono?: boolean;
          accent?: boolean;
        }>;
      }
    | {
        kind: 'callout';
        title: string;
        body: string;
      };

  function getChapterWovenBlocks(
    sec: ModuleLCompiledSectionItem,
    allSections: ModuleLCompiledSectionItem[]
  ): WovenExecutiveBlock[] {
    const blocks: WovenExecutiveBlock[] = [];
    const titleLower = (sec.title || '').toLowerCase();
    const allLower = allSections.map((s) => (s.title || '').toLowerCase());

    const hasNonGtmMarketChapter = allLower.some(
      (t) => t.includes('market') && !t.includes('go-to-market')
    );
    const hasValidationOrDiscoveryChapter = allLower.some(
      (t) => t.includes('validation') || t.includes('discovery')
    );
    const hasWorkPackageChapter = allLower.some((t) =>
      t.includes('work package')
    );
    const hasTeamOrJobsChapter = allLower.some(
      (t) =>
        t.includes('team') ||
        t.includes('job creation') ||
        t.includes('management')
    );
    const hasGrantAskChapter = allLower.some((t) => t.includes('grant ask'));
    const hasSeedRoundChapter = allLower.some(
      (t) => t.includes('seed round') || t.includes('round terms')
    );

    // 1. Target Market Sizing (TAM / SAM / SOM)
    const isMarketChapter = hasNonGtmMarketChapter
      ? titleLower.includes('market') && !titleLower.includes('go-to-market')
      : titleLower.includes('market');
    if (isMarketChapter) {
      const primarySeg = plan.moduleBData?.marketSizing?.segments?.[0];
      const segPrice = primarySeg?.pricePerCustomerInput
        ? parseFloat(primarySeg.pricePerCustomerInput)
        : 0;
      const samUnits =
        primarySeg?.reachableCustomersInTargetMarketsInput || '';
      const somUnits = primarySeg?.year1To2CustomerGoalInput || '';

      blocks.push({
        kind: 'table',
        caption: 'Table · Target Market Sizing (Synced from Market)',
        statusBadge: marketTotals.hasMarketSizingData
          ? 'Verified figures'
          : 'Awaiting Market inputs',
        headers: [
          { label: 'Scope', align: 'left' },
          { label: 'Segment', align: 'left' },
          { label: 'Units', align: 'right' },
          { label: 'Annual Value', align: 'right' },
        ],
        rows: [
          {
            cells: [
              { text: 'TAM', bold: true },
              {
                text: `Total addressable market (${verifiedFacts.targetMarketsLabel || effectiveCountry})`,
              },
              {
                text:
                  marketTotals.hasMarketSizingData && segPrice > 0
                    ? Math.round(
                        marketTotals.tamAnnual / segPrice
                      ).toLocaleString()
                    : '—',
                align: 'right',
                mono: true,
              },
              {
                text: marketTotals.hasMarketSizingData
                  ? formatPlanCurrency(marketTotals.tamAnnual, currency)
                  : 'Not modeled',
                align: 'right',
                mono: true,
                bold: true,
              },
            ],
          },
          {
            cells: [
              { text: 'SAM', bold: true },
              {
                text:
                  verifiedFacts.beachheadSegment || 'Reachable target segment',
              },
              {
                text: samUnits ? Number(samUnits).toLocaleString() : '—',
                align: 'right',
                mono: true,
              },
              {
                text: marketTotals.hasMarketSizingData
                  ? formatPlanCurrency(marketTotals.samAnnual, currency)
                  : 'Not modeled',
                align: 'right',
                mono: true,
                bold: true,
              },
            ],
          },
          {
            highlight: true,
            cells: [
              { text: 'SOM (Y1–2)', bold: true },
              { text: 'Realistic Year 1–2 beachhead target' },
              {
                text: somUnits ? Number(somUnits).toLocaleString() : '—',
                align: 'right',
                mono: true,
              },
              {
                text: marketTotals.hasMarketSizingData
                  ? formatPlanCurrency(marketTotals.somAnnual, currency)
                  : 'Not modeled',
                align: 'right',
                mono: true,
                bold: true,
              },
            ],
          },
        ],
      });
    }

    // 2. Primary Customer Discovery Evidence
    const isDiscoveryChapter = hasValidationOrDiscoveryChapter
      ? titleLower.includes('validation') || titleLower.includes('discovery')
      : titleLower.includes('target customer') ||
        (titleLower.includes('customer') &&
          !titleLower.includes('acquisition') &&
          !titleLower.includes('first customers'));
    if (isDiscoveryChapter) {
      const hasReal =
        verifiedFacts.realSurveyResponses > 0 ||
        verifiedFacts.interviewsCount > 0;
      blocks.push({
        kind: 'metrics',
        caption: 'Table · Primary Customer Discovery Evidence',
        statusBadge: hasReal
          ? `${verifiedFacts.realSurveyResponses} surveys · ${verifiedFacts.interviewsCount} interviews`
          : 'Pending responses',
        columns: 3,
        items: [
          {
            label: 'Discovery responses',
            value: `${verifiedFacts.realSurveyResponses} surveys · ${verifiedFacts.interviewsCount} interviews`,
            mono: true,
          },
          {
            label: 'Modeled net price',
            value:
              verifiedFacts.blendedAveragePriceNet > 0
                ? formatPlanCurrency(
                    verifiedFacts.blendedAveragePriceNet,
                    currency
                  )
                : 'Pending',
            mono: true,
            accent: true,
          },
          {
            label: 'Early-access waitlist',
            value: `${verifiedFacts.waitlistOptInsCount} leads`,
            mono: true,
          },
        ],
      });
    }

    // 3. Work Packages & Milestone Deliverables (WP1..n)
    const savedWps = plan.moduleDData?.workPackagesAndFlow?.workPackages || [];
    const isWorkPackagesChapter =
      savedWps.length > 0 &&
      (titleLower.includes('work package') ||
        (!hasWorkPackageChapter &&
          (titleLower.includes('product') ||
            titleLower.includes('technical') ||
            titleLower.includes('build plan'))));
    if (isWorkPackagesChapter) {
      blocks.push({
        kind: 'table',
        caption: `Table · Work Packages & Milestone Deliverables (${savedWps.length})`,
        statusBadge: 'Synced from Product',
        headers: [
          { label: 'Code', align: 'left' },
          { label: 'Work Package & Milestone Deliverable', align: 'left' },
          { label: 'Estimated Budget', align: 'right' },
        ],
        rows: savedWps.map((wp) => {
          const milestone =
            wp.deliverableMilestoneProof || wp.deliverableMilestone || '';
          return {
            cells: [
              { text: wp.wpCode || 'WP', mono: true, bold: true },
              {
                text: milestone ? `${wp.title} — ${milestone}` : wp.title,
              },
              {
                text:
                  wp.estimatedCostAmount > 0
                    ? formatPlanCurrency(wp.estimatedCostAmount, currency)
                    : 'In-house',
                align: 'right',
                mono: true,
                bold: true,
              },
            ],
          };
        }),
      });
    }

    // 4. Operations, Premises, Equipment & Insurance Schedule
    if (
      titleLower.includes('operation') ||
      titleLower.includes('fulfillment') ||
      titleLower.includes('premises')
    ) {
      const premisesText = `${verifiedFacts.premisesModeLabel || 'Lean / Remote'}${
        verifiedFacts.monthlyPremisesCost > 0
          ? ` (${formatPlanCurrency(verifiedFacts.monthlyPremisesCost, currency)}/mo)`
          : ''
      }`;
      const capexText =
        verifiedFacts.equipmentItemsCount > 0
          ? `${verifiedFacts.equipmentItemsCount} items · ${formatPlanCurrency(verifiedFacts.totalEquipmentCapexExVat, currency)}`
          : 'Zero CapEx';
      const insuranceText =
        verifiedFacts.insurancesActiveList.length > 0
          ? verifiedFacts.insurancesActiveList.join(', ')
          : 'Planned pre-trading';

      blocks.push({
        kind: 'metrics',
        caption: 'Table · Premises, Equipment & Insurance Schedule',
        statusBadge: 'Synced from Operations',
        columns: 3,
        items: [
          { label: 'Premises', value: premisesText },
          { label: 'Capital equipment', value: capexText, mono: true },
          { label: 'Insurance', value: insuranceText },
        ],
      });
    }

    // 5. 3-Year Headcount Forecast (FTEs)
    const isHeadcountChapter = hasTeamOrJobsChapter
      ? titleLower.includes('team') ||
        titleLower.includes('job creation') ||
        titleLower.includes('management')
      : titleLower.includes('promoter');
    if (isHeadcountChapter) {
      blocks.push({
        kind: 'table',
        caption: 'Table · 3-Year Headcount Forecast (FTEs)',
        statusBadge:
          headcountSummary.netNewHiresFte > 0
            ? `+${headcountSummary.netNewHiresFte.toFixed(1)} net hires`
            : 'Founder-led',
        headers: [
          { label: 'Department', align: 'left' },
          { label: 'Y1', align: 'right' },
          { label: 'Y2', align: 'right' },
          { label: 'Y3', align: 'right' },
        ],
        rows: [
          {
            cells: [
              { text: 'Founders & Promoters' },
              {
                text: headcountSummary.foundersFte.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.foundersFte.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.foundersFte.toFixed(1),
                align: 'right',
                mono: true,
              },
            ],
          },
          {
            cells: [
              { text: 'Product, Technical & Ops' },
              {
                text: headcountSummary.prodY1.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.prodY2.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.prodY3.toFixed(1),
                align: 'right',
                mono: true,
              },
            ],
          },
          {
            cells: [
              { text: 'Sales & Growth' },
              {
                text: headcountSummary.salesY1.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.salesY2.toFixed(1),
                align: 'right',
                mono: true,
              },
              {
                text: headcountSummary.salesY3.toFixed(1),
                align: 'right',
                mono: true,
              },
            ],
          },
          {
            highlight: true,
            cells: [
              { text: 'Total Headcount (FTE)', bold: true },
              {
                text: headcountSummary.totalY1.toFixed(1),
                align: 'right',
                mono: true,
                bold: true,
              },
              {
                text: headcountSummary.totalY2.toFixed(1),
                align: 'right',
                mono: true,
                bold: true,
              },
              {
                text: headcountSummary.totalY3.toFixed(1),
                align: 'right',
                mono: true,
                bold: true,
              },
            ],
          },
        ],
      });
    }

    // 6. Unit Economics & Financial Snapshot
    if (
      titleLower.includes('financial') ||
      titleLower.includes('breakeven') ||
      titleLower.includes('unit economics') ||
      titleLower.includes('costs & value')
    ) {
      const primaryMargin =
        verifiedFacts.pricingTiersSummaries[0]?.pocketProfitMarginPercent;
      blocks.push({
        kind: 'metrics',
        caption: 'Table · Unit Economics & Financial Snapshot',
        statusBadge: 'Synced from Pricing & Finance',
        columns: 4,
        items: [
          {
            label: 'Net selling price',
            value:
              verifiedFacts.blendedAveragePriceNet > 0
                ? formatPlanCurrency(
                    verifiedFacts.blendedAveragePriceNet,
                    currency
                  )
                : 'Not modeled',
            mono: true,
          },
          {
            label: 'Pocket margin',
            value:
              typeof primaryMargin === 'number' && primaryMargin > 0
                ? `${Math.round(primaryMargin)}%`
                : 'Not modeled',
            mono: true,
            accent: true,
          },
          {
            label: 'Y1 projected turnover',
            value:
              verifiedFacts.year1ProjectedNetTurnover > 0
                ? formatPlanCurrency(
                    verifiedFacts.year1ProjectedNetTurnover,
                    currency
                  )
                : 'Not modeled',
            mono: true,
          },
          {
            label: 'Fixed overheads',
            value: verifiedFacts.hasModuleJ
              ? `${formatPlanCurrency(verifiedFacts.monthlyFixedOverheadsTotal, currency)}/mo`
              : 'Not modeled',
            mono: true,
          },
        ],
      });
    }

    // 7A. IE LEO Non-Displacement & 3-Quote Compliance Summary
    if (
      activeVersion?.archetype === 'IE_LEO_OFFICIAL_GRANT' &&
      (titleLower.includes('grant ask') ||
        (!hasGrantAskChapter &&
          (titleLower.includes('financial') || titleLower.includes('funding'))))
    ) {
      blocks.push({
        kind: 'callout',
        title: 'LEO Non-Displacement & 3-Quote Procurement Summary',
        body: `Export posture: ${
          (verifiedFacts.exportScopeLabel || '').includes('(')
            ? verifiedFacts.exportScopeLabel
            : `${verifiedFacts.exportScopeLabel || 'Regional / Export'} (${verifiedFacts.targetMarketsLabel || 'IE'})`
        }. Vouched grant ask of ${formatPlanCurrency(activeVersion.targetFundingAsk || 50000, currency)} paired with ${formatPlanCurrency(verifiedFacts.skinInTheGameCash || verifiedFacts.startingCashBalanceDay1 || 0, currency)} recorded promoter liquidity. Three written quotes required on items ≥ €1,000 (general-purpose consumer laptops excluded).`,
      });
    }

    // 7B. Angel / Seed Round & Investor Tax Relief Summary
    if (
      activeVersion?.archetype === 'INVESTOR_ANGEL_MEMO' &&
      (titleLower.includes('seed round') ||
        titleLower.includes('round terms') ||
        (!hasSeedRoundChapter &&
          (titleLower.includes('financial') ||
            titleLower.includes('viability'))))
    ) {
      const taxScheme =
        effectiveCountry === 'IE'
          ? 'Revenue EII / SURE Relief'
          : effectiveCountry === 'GB'
            ? 'HMRC SEIS / EIS Relief'
            : 'Seed Equity Allocation';
      blocks.push({
        kind: 'metrics',
        caption: 'Table · Proposed Round & Investor Alignment',
        statusBadge: taxScheme,
        columns: 3,
        items: [
          {
            label: 'Target round ask',
            value: formatPlanCurrency(
              activeVersion.targetFundingAsk || 250000,
              currency
            ),
            mono: true,
            accent: true,
          },
          {
            label: 'Promoter Day-1 liquidity',
            value: formatPlanCurrency(
              verifiedFacts.skinInTheGameCash ||
                verifiedFacts.startingCashBalanceDay1 ||
                0,
              currency
            ),
            mono: true,
          },
          {
            label: 'Y3 scheduled scale',
            value: `${headcountSummary.totalY3.toFixed(1)} FTE`,
            mono: true,
          },
        ],
      });
    }

    return blocks;
  }

  function renderWovenBlocksPrintHtml(blocks: WovenExecutiveBlock[]): string {
    if (blocks.length === 0) return '';
    return blocks
      .map((block) => {
        if (block.kind === 'callout') {
          return `
            <div class="exec-callout">
              <div class="exec-callout-title">${escapeDocumentHtml(block.title)}</div>
              <p class="exec-callout-body">${escapeDocumentHtml(block.body)}</p>
            </div>
          `;
        }
        if (block.kind === 'metrics') {
          return `
            <div class="exec-card">
              <div class="exec-card-head">
                <span class="exec-card-title">${escapeDocumentHtml(block.caption)}</span>
                <span class="exec-card-badge">${escapeDocumentHtml(block.statusBadge)}</span>
              </div>
              <table class="exec-metrics-table">
                <tbody>
                  <tr>
                    ${block.items
                      .map(
                        (item) => `
                          <td style="width:${Math.floor(100 / block.columns)}%;">
                            <div class="metric-lbl">${escapeDocumentHtml(item.label)}</div>
                            <div class="metric-val ${item.mono ? 'mono' : ''} ${item.accent ? 'accent' : ''}">${escapeDocumentHtml(item.value)}</div>
                          </td>
                        `
                      )
                      .join('')}
                  </tr>
                </tbody>
              </table>
            </div>
          `;
        }
        return `
          <div class="exec-card">
            <div class="exec-card-head">
              <span class="exec-card-title">${escapeDocumentHtml(block.caption)}</span>
              <span class="exec-card-badge">${escapeDocumentHtml(block.statusBadge)}</span>
            </div>
            <table class="exec-data-table">
              <thead>
                <tr>
                  ${block.headers
                    .map(
                      (h) =>
                        `<th class="${h.align === 'right' ? 'num-right' : ''}">${escapeDocumentHtml(h.label)}</th>`
                    )
                    .join('')}
                </tr>
              </thead>
              <tbody>
                ${block.rows
                  .map(
                    (row) => `
                      <tr class="${row.highlight ? 'row-highlight' : ''}">
                        ${row.cells
                          .map(
                            (cell) =>
                              `<td class="${cell.align === 'right' ? 'num-right' : ''} ${cell.mono ? 'mono' : ''} ${cell.bold ? 'cell-bold' : ''}">${escapeDocumentHtml(cell.text)}</td>`
                          )
                          .join('')}
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      })
      .join('');
  }

  function renderWovenBlocksMarkdown(blocks: WovenExecutiveBlock[]): string {
    if (blocks.length === 0) return '';
    return blocks
      .map((block) => {
        if (block.kind === 'callout') {
          return `> **${block.title}**\n> ${block.body}\n`;
        }
        if (block.kind === 'metrics') {
          const headers = `| ${block.items.map((i) => i.label).join(' | ')} |`;
          const divider = `| ${block.items.map(() => '---').join(' | ')} |`;
          const vals = `| ${block.items.map((i) => i.value).join(' | ')} |`;
          return `**${block.caption}**\n${headers}\n${divider}\n${vals}\n`;
        }
        const headers = `| ${block.headers.map((h) => h.label).join(' | ')} |`;
        const divider = `| ${block.headers.map((h) => (h.align === 'right' ? '---:' : '---')).join(' | ')} |`;
        const rows = block.rows
          .map((r) => `| ${r.cells.map((c) => c.text).join(' | ')} |`)
          .join('\n');
        return `**${block.caption}**\n${headers}\n${divider}\n${rows}\n`;
      })
      .join('\n');
  }

  function handleCopyEntireDocument() {
    if (!activeVersion) return;
    const audienceLabel = formatStudioTargetAudienceLabel(
      activeVersion.targetAudience
    );
    const allSecs = activeVersion.sections || [];
    const fullDoc = [
      `# ${plan.title}`,
      `## ${activeVersion.title}`,
      `Target Stakeholder: ${audienceLabel}`,
      `Jurisdiction: ${trackCaps.countryName} (${currency})`,
      `Target Ask / Facility: ${formatPlanCurrency(activeVersion.targetFundingAsk || 50000, currency)}`,
      `Date: ${new Date().toLocaleDateString('en-GB')}`,
      '',
      '---',
      '',
      ...allSecs.map((sec, idx) => {
        const blocksMd = renderWovenBlocksMarkdown(
          getChapterWovenBlocks(sec, allSecs)
        );
        return `### ${idx + 1}.0 ${cleanChapterTitle(sec.title)}\n\n${
          sec.compiledResponseText?.trim() || '(Chapter not yet drafted)'
        }${blocksMd ? `\n\n${blocksMd}` : ''}\n`;
      }),
      whiteLabelEnabled
        ? ''
        : '---\nCompiled via Startup Preflight Business Plan Studio',
    ]
      .filter(Boolean)
      .join('\n');

    void navigator.clipboard.writeText(fullDoc);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2500);
  }

  function handlePrintPdf() {
    if (!activeVersion) return;
    const audienceLabel = formatStudioTargetAudienceLabel(
      activeVersion.targetAudience
    );
    const allSecs = activeVersion.sections || [];
    const chaptersHtml = allSecs
      .map((sec, idx) => {
        const body = sec.compiledResponseText?.trim()
          ? escapeDocumentHtml(sec.compiledResponseText.trim()).replace(
              /\n\n+/g,
              '</p><p>'
            )
          : '<em>(Chapter narrative not yet drafted)</em>';
        const wovenHtml = renderWovenBlocksPrintHtml(
          getChapterWovenBlocks(sec, allSecs)
        );
        return `
          <section class="chapter">
            <div class="ch-head">
              <span class="ch-num">${idx + 1}.0</span>
              <h2>${escapeDocumentHtml(cleanChapterTitle(sec.title))}</h2>
            </div>
            <p>${body}</p>
            ${wovenHtml}
          </section>
        `;
      })
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    /* Zero @page margins suppresses native browser timestamp, title, and about:blank / URL running headers & footers */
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
      font-family: Georgia, 'Times New Roman', serif;
      line-height: 1.68;
    }
    /* Repeating top & bottom page margin spacers across every printed sheet */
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
      height: 15mm;
      line-height: 15mm;
      font-size: 1px;
    }
    td.print-sheet-cell {
      padding: 0 18mm;
      vertical-align: top;
    }
    .doc-inner {
      max-width: 100%;
      margin: 0 auto;
    }
    header {
      border-bottom: 1.5px solid #0f172a;
      padding-bottom: 16px;
      margin-bottom: 24px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .eyebrow {
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #047857;
    }
    h1 {
      font-size: 26px;
      font-weight: 600;
      margin: 6px 0 4px;
      color: #0f172a;
      line-height: 1.22;
    }
    .sub {
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      font-size: 12.5px;
      color: #475569;
      margin: 0 0 14px;
    }
    .meta {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      font-size: 10.5px;
    }
    .meta-lbl {
      color: #64748b;
      text-transform: uppercase;
      font-size: 9px;
      letter-spacing: 0.05em;
    }
    .meta-val {
      font-weight: 600;
      color: #0f172a;
      margin-top: 2px;
    }
    .chapter {
      margin-bottom: 24px;
    }
    .ch-head {
      display: flex;
      align-items: baseline;
      gap: 8px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 5px;
      margin-bottom: 10px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .ch-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #047857;
    }
    h2 {
      font-size: 17px;
      font-weight: 600;
      margin: 0;
      color: #0f172a;
      break-after: avoid;
      page-break-after: avoid;
    }
    p {
      font-size: 13px;
      margin: 0 0 10px;
      white-space: pre-wrap;
      color: #1e293b;
    }
    /* Woven Executive Data Tables & Schedules */
    .exec-card {
      margin: 14px 0 16px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .exec-card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 7px 12px;
      background: #f6f7f6;
      border-bottom: 1px solid #e2e8f0;
      font-size: 10.5px;
    }
    .exec-card-title {
      font-weight: 600;
      color: #0f172a;
    }
    .exec-card-badge {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10px;
      color: #047857;
      font-weight: 600;
    }
    table.exec-data-table,
    table.exec-metrics-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    table.exec-data-table th {
      text-align: left;
      padding: 7px 12px;
      font-size: 9.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      background: #ffffff;
    }
    table.exec-data-table td {
      padding: 7px 12px;
      color: #334155;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: top;
    }
    table.exec-data-table tbody tr:last-child td {
      border-bottom: 0;
    }
    table.exec-data-table tr.row-highlight td {
      background: #ecfdf5;
      color: #064e3b;
    }
    table.exec-metrics-table td {
      padding: 10px 12px;
      border-right: 1px solid #e2e8f0;
      vertical-align: top;
    }
    table.exec-metrics-table td:last-child {
      border-right: 0;
    }
    .metric-lbl {
      font-size: 9.5px;
      color: #64748b;
      margin-bottom: 3px;
    }
    .metric-val {
      font-size: 11.5px;
      font-weight: 600;
      color: #0f172a;
    }
    .metric-val.accent {
      color: #047857;
    }
    .num-right {
      text-align: right !important;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
    }
    .cell-bold {
      font-weight: 600;
      color: #0f172a;
    }
    .exec-callout {
      margin: 14px 0 16px;
      padding: 11px 14px;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      background: #ecfdf5;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .exec-callout-title {
      font-size: 11px;
      font-weight: 700;
      color: #064e3b;
      margin-bottom: 3px;
    }
    .exec-callout-body {
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      font-size: 10.5px;
      line-height: 1.5;
      color: #1e293b;
      margin: 0;
    }
    footer {
      margin-top: 28px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      font-size: 10px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      break-inside: avoid;
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <table class="print-sheet-frame">
    <thead>
      <tr><td><div class="print-margin-spacer">&nbsp;</div></td></tr>
    </thead>
    <tbody>
      <tr>
        <td class="print-sheet-cell">
          <div class="doc-inner">
            <header>
              <div class="eyebrow">${escapeDocumentHtml(audienceLabel)}</div>
              <h1>${escapeDocumentHtml(plan.title)}</h1>
              <p class="sub">${escapeDocumentHtml(activeVersion.title)}</p>
              <div class="meta">
                <div><div class="meta-lbl">Jurisdiction</div><div class="meta-val">${escapeDocumentHtml(trackCaps.countryName)} (${escapeDocumentHtml(currency)})</div></div>
                <div><div class="meta-lbl">Target Ask</div><div class="meta-val mono">${escapeDocumentHtml(formatPlanCurrency(activeVersion.targetFundingAsk || 50000, currency))}</div></div>
                <div><div class="meta-lbl">Sector</div><div class="meta-val">${escapeDocumentHtml(plan.industryCategory || 'Venture')}</div></div>
                <div><div class="meta-lbl">Prepared By</div><div class="meta-val">${escapeDocumentHtml(founderName)}</div></div>
              </div>
            </header>
            ${chaptersHtml}
            <footer>
              <span>${escapeDocumentHtml(plan.title)} · Confidential</span>
              <span>${whiteLabelEnabled ? escapeDocumentHtml(new Date().toLocaleDateString('en-GB')) : `Startup Preflight · ${escapeDocumentHtml(new Date().toLocaleDateString('en-GB'))}`}</span>
            </footer>
          </div>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr><td><div class="print-margin-spacer">&nbsp;</div></td></tr>
    </tfoot>
  </table>
</body>
</html>`;

    // Print via a hidden same-origin iframe (eliminates popup windows and about:blank URL chrome)
    const existingFrame = document.getElementById(
      'spf-business-plan-print-frame'
    );
    if (existingFrame) {
      existingFrame.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'spf-business-plan-print-frame';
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
          // Fallback title restoration if onafterprint does not fire cleanly
          setTimeout(() => {
            if (document.title === ' ') {
              document.title = previousDocTitle;
            }
          }, 2000);
        }
      }, 180);
    } else {
      restoreAndCleanup();
    }
  }

  // Intercept Cmd+P / Ctrl+P inside Business Plan Studio so keyboard printing also uses the clean A4 frame with all tables
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrintPdf();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  async function handleDownloadWordDocx() {
    if (!activeVersion || isExportingDocx) return;
    setIsExportingDocx(true);
    try {
      const audienceLabel = formatStudioTargetAudienceLabel(
        activeVersion.targetAudience
      );
      const cellBorder = {
        top: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
        left: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
        right: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
      };
      const children: Array<Paragraph | Table> = [
        new Paragraph({
          children: [
            new TextRun({
              text: audienceLabel.toUpperCase(),
              bold: true,
              size: 18,
              color: '047857',
            }),
          ],
          spacing: { after: 80 },
        }),
        new Paragraph({
          text: plan.title,
          heading: HeadingLevel.TITLE,
          spacing: { after: 80 },
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: `${activeVersion.title}  ·  ${trackCaps.countryName} (${currency})  ·  Target Ask: ${formatPlanCurrency(activeVersion.targetFundingAsk || 50000, currency)}`,
              size: 21,
              color: '475569',
            }),
          ],
          spacing: { after: 280 },
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                ['Prepared By', founderName],
                ['Sector', plan.industryCategory || 'Startup Venture'],
                [
                  'Target Ask',
                  formatPlanCurrency(
                    activeVersion.targetFundingAsk || 50000,
                    currency
                  ),
                ],
                ['Date', new Date().toLocaleDateString('en-GB')],
              ].map(
                ([lbl, val]) =>
                  new TableCell({
                    borders: cellBorder,
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: lbl, size: 17, color: '64748B' }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: val,
                            bold: true,
                            size: 20,
                            color: '0F172A',
                          }),
                        ],
                      }),
                    ],
                  })
              ),
            }),
          ],
        }),
        new Paragraph({ text: '', spacing: { after: 240 } }),
      ];

      const allSecs = activeVersion.sections || [];
      for (let i = 0; i < allSecs.length; i += 1) {
        const sec = allSecs[i];
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [
              new TextRun({
                text: `${i + 1}.0  ${cleanChapterTitle(sec.title)}`,
                bold: true,
                color: '0F172A',
              }),
            ],
            spacing: { before: 260, after: 120 },
          })
        );

        const rawBody =
          sec.compiledResponseText?.trim() || '(Chapter narrative not yet drafted)';
        const paragraphs = rawBody.split(/\n\n+/);
        for (const p of paragraphs) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.LEFT,
              children: [
                new TextRun({
                  text: p.trim(),
                  size: 22,
                  color: '1E293B',
                }),
              ],
              spacing: { after: 160 },
            })
          );
        }

        // Include all woven executive tables & schedules in Word (.docx) export too
        const wovenBlocks = getChapterWovenBlocks(sec, allSecs);
        for (const block of wovenBlocks) {
          if (block.kind === 'callout') {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${block.title}: `,
                    bold: true,
                    size: 20,
                    color: '064E3B',
                  }),
                  new TextRun({
                    text: block.body,
                    size: 20,
                    color: '1E293B',
                  }),
                ],
                spacing: { before: 120, after: 180 },
              })
            );
          } else if (block.kind === 'metrics') {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: block.caption,
                    bold: true,
                    size: 19,
                    color: '0F172A',
                  }),
                ],
                spacing: { before: 120, after: 60 },
              }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                  new TableRow({
                    children: block.items.map(
                      (item) =>
                        new TableCell({
                          borders: cellBorder,
                          children: [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: item.label,
                                  size: 17,
                                  color: '64748B',
                                }),
                              ],
                            }),
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: item.value,
                                  bold: true,
                                  size: 20,
                                  color: item.accent ? '047857' : '0F172A',
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  }),
                ],
              }),
              new Paragraph({ text: '', spacing: { after: 160 } })
            );
          } else {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: block.caption,
                    bold: true,
                    size: 19,
                    color: '0F172A',
                  }),
                ],
                spacing: { before: 120, after: 60 },
              }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                  new TableRow({
                    children: block.headers.map(
                      (h) =>
                        new TableCell({
                          borders: cellBorder,
                          children: [
                            new Paragraph({
                              alignment:
                                h.align === 'right'
                                  ? AlignmentType.RIGHT
                                  : AlignmentType.LEFT,
                              children: [
                                new TextRun({
                                  text: h.label.toUpperCase(),
                                  bold: true,
                                  size: 17,
                                  color: '64748B',
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  }),
                  ...block.rows.map(
                    (row) =>
                      new TableRow({
                        children: row.cells.map(
                          (cell) =>
                            new TableCell({
                              borders: cellBorder,
                              children: [
                                new Paragraph({
                                  alignment:
                                    cell.align === 'right'
                                      ? AlignmentType.RIGHT
                                      : AlignmentType.LEFT,
                                  children: [
                                    new TextRun({
                                      text: cell.text,
                                      bold: Boolean(
                                        cell.bold || row.highlight
                                      ),
                                      size: 19,
                                      color: row.highlight
                                        ? '064E3B'
                                        : '1E293B',
                                    }),
                                  ],
                                }),
                              ],
                            })
                        ),
                      })
                  ),
                ],
              }),
              new Paragraph({ text: '', spacing: { after: 160 } })
            );
          }
        }
      }

      if (!whiteLabelEnabled) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Compiled via Startup Preflight Business Plan Studio · ${new Date().toLocaleDateString('en-GB')}`,
                size: 17,
                color: '94A3B8',
              }),
            ],
            spacing: { before: 360 },
          })
        );
      }

      const doc = new Document({
        sections: [{ children }],
      });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = `${plan.title}-${activeVersion.title}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      a.href = url;
      a.download = `${slug || 'business-plan'}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Word document (.docx) downloaded');
    } catch {
      notify('Could not export Word document.');
    } finally {
      setIsExportingDocx(false);
    }
  }

  const totalWords = useMemo(() => {
    if (!activeVersion?.sections) return 0;
    return activeVersion.sections.reduce(
      (acc, sec) => acc + countWords(sec.compiledResponseText),
      0
    );
  }, [activeVersion?.sections]);

  const compiledCount = useMemo(() => {
    if (!activeVersion?.sections) return 0;
    return activeVersion.sections.filter(
      (s) => countWords(s.compiledResponseText) > 20
    ).length;
  }, [activeVersion?.sections]);

  const lengthMeta = getArchetypeLengthMeta(activeVersion?.archetype);

  function scrollToChapter(num: number) {
    const el = chapterRefs.current[num];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-16 text-slate-900 print:max-w-none print:space-y-0 print:pb-0">
      {/* =================================================================== */}
      {/* 1. OPTION 4 MULTI-VERSION STAKEHOLDER SHELF                         */}
      {/* =================================================================== */}
      <section
        aria-label="Business plan versions"
        className="no-print print:hidden"
      >
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              Business Plan Studio
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-xs text-slate-500">
              Tailored stakeholder versions synced from your live plan
            </span>
          </div>
          {statusNotice && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
              ✓ {statusNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {versions.map((ver) => {
            const isActive = ver.id === activeVersion?.id;
            const totalCh = ver.sections?.length || 0;
            const readyCh = (ver.sections || []).filter(
              (s) => countWords(s.compiledResponseText) > 20
            ).length;
            const verCat =
              ARCHETYPE_CATALOG.find((c) => c.archetype === ver.archetype) ||
              ARCHETYPE_CATALOG[5];

            return (
              <div
                key={ver.id}
                onClick={() => {
                  if (ver.id !== activeVersion?.id) {
                    setActiveVersionId(ver.id);
                    setEditingSectionNumber(null);
                    setIsEditingMeta(false);
                    void persistVersions(versions, ver.id);
                  }
                }}
                className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  isActive
                    ? 'border-emerald-700 bg-white ring-1 ring-emerald-700 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
                    : 'border-[#E8EAE8] bg-white/85 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`font-semibold uppercase tracking-wider ${
                        isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {isActive ? '● Active version' : 'Saved version'}
                    </span>
                    <span className="font-mono font-medium tabular-nums text-slate-500">
                      {readyCh}/{totalCh} ch
                    </span>
                  </div>

                  <div className="mt-1.5 truncate text-xs font-semibold text-slate-900">
                    {ver.title}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {verCat.audienceBadge}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#E8EAE8] pt-2 text-[11px]">
                  <span className="font-mono font-medium tabular-nums text-slate-600">
                    Ask:{' '}
                    {formatPlanCurrency(ver.targetFundingAsk || 50000, currency)}
                  </span>

                  {!isVaultReadonly && (
                    <div
                      className="flex items-center gap-1 opacity-80 group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Duplicate this version"
                        onClick={() => handleDuplicateVersion(ver)}
                        className="rounded p-1 text-slate-400 transition hover:bg-[#F6F7F6] hover:text-slate-700"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      {versions.length > 1 && (
                        <button
                          type="button"
                          title="Delete this version"
                          onClick={() => handleDeleteVersion(ver)}
                          className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {!isVaultReadonly && (
            <button
              type="button"
              onClick={() => {
                const defCat =
                  availableArchetypes[0] || ARCHETYPE_CATALOG[5];
                setSelectedArchetypeForNew(defCat.archetype);
                setNewVersionAsk(String(defCat.defaultAsk));
                setIsOtherStakeholder(false);
                setIsCreatingNewVersion(true);
              }}
              className="flex min-h-[108px] flex-col justify-center rounded-2xl border border-dashed border-slate-300 bg-[#F6F7F6]/70 p-4 text-left transition hover:border-emerald-600 hover:bg-white"
            >
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                <Plus className="h-3.5 w-3.5" />
                <span>Create new version</span>
              </div>
              <div className="mt-1 text-[11px] leading-snug text-slate-500">
                Bank loan, grant form, investor memo, 2-pager, or custom reader
              </div>
            </button>
          )}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. ACTION, CALIBRATION & EXPORT STRIP                               */}
      {/* =================================================================== */}
      <div className="no-print rounded-2xl border border-[#E8EAE8] bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:hidden">
        {isEditingMeta && activeVersion ? (
          <form
            onSubmit={handleSaveVersionMeta}
            className="flex flex-wrap items-end gap-3 text-xs"
          >
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Version title
              </label>
              <input
                type="text"
                value={draftVersionTitle}
                onChange={(e) => setDraftVersionTitle(e.target.value)}
                className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-1.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none sm:text-xs"
              />
            </div>
            <div className="w-40">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Target ask ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={draftTargetAsk}
                onChange={(e) => setDraftTargetAsk(e.target.value)}
                className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-1.5 font-mono text-base tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none sm:text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-emerald-800"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsEditingMeta(false)}
                className="rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 font-medium text-slate-600 hover:bg-[#F6F7F6]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-600">
              <span>Editing</span>
              <strong className="font-semibold text-slate-900">
                {activeVersion?.title}
              </strong>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {lengthMeta.totalTargetRange}
              </span>
              {!isVaultReadonly && activeVersion && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftVersionTitle(activeVersion.title);
                    setDraftTargetAsk(
                      String(activeVersion.targetFundingAsk ?? 50000)
                    );
                    setIsEditingMeta(true);
                  }}
                  className="ml-1 inline-flex items-center gap-1 rounded-md border border-[#E8EAE8] bg-[#F6F7F6] px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>Rename / Ask</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isVaultReadonly && (
                <button
                  type="button"
                  onClick={() => void handleCompileAllChapters()}
                  disabled={isCompilingAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isCompilingAll ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Drafting chapters...</span>
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-300" />
                      <span>
                        {compiledCount > 0
                          ? 'Re-draft all with AI'
                          : 'Draft all chapters with AI'}
                      </span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (showAuditPanel && !isAuditing) {
                    setShowAuditPanel(false);
                  } else {
                    void handleRunPreFlightAudit();
                  }
                }}
                disabled={isAuditing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Auditing...</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 className="h-3.5 w-3.5" />
                    <span>
                      Pre-Flight Audit
                      {typeof activeVersion?.auditScore === 'number'
                        ? ` (${activeVersion.auditScore}%)`
                        : ''}
                    </span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-200/60"
                >
                  <Printer className="h-3.5 w-3.5 text-slate-500" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadWordDocx()}
                  disabled={isExportingDocx}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-200/60 disabled:opacity-60"
                >
                  {isExportingDocx ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  <span>Word</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyEntireDocument}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-200/60"
                >
                  {copiedSuccess ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-500" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* 3. COLLAPSIBLE PRE-FLIGHT CONTRADICTION & READINESS AUDIT PANEL     */}
      {/* =================================================================== */}
      {showAuditPanel && (
        <section className="no-print rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAE8] pb-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 font-mono text-sm font-bold tabular-nums text-emerald-800">
                {isAuditing
                  ? '…'
                  : typeof activeVersion?.auditScore === 'number'
                    ? `${activeVersion.auditScore}%`
                    : '—'}
              </span>
              <div>
                <h2 className="text-xs font-semibold text-slate-900">
                  Pre-Flight Assessor &amp; Cross-Module Contradiction Audit
                </h2>
                <p className="text-[11px] text-slate-500">
                  Checks pricing vs. customer discovery, payroll vs. headcount,
                  cashflow vs. capital ask, and word limits.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isAuditing}
                onClick={() => void handleRunPreFlightAudit()}
                className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
              >
                Re-run audit
              </button>
              <button
                type="button"
                onClick={() => setShowAuditPanel(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#F6F7F6] hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {isAuditing ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
              <span>
                Auditing cross-module numbers and stakeholder readiness...
              </span>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {auditDefenseSummary &&
                activeVersion?.auditItems &&
                activeVersion.auditItems.length > 0 && (
                <p className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                  {auditDefenseSummary}
                </p>
              )}

              {activeVersion?.auditItems &&
              activeVersion.auditItems.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeVersion.auditItems.map((item) => {
                    const isCritical = item.status === 'CRITICAL';
                    const isWarn = item.status === 'WARNING';
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 text-xs ${
                          isCritical
                            ? 'border-rose-200 bg-rose-50/50'
                            : isWarn
                              ? 'border-amber-200 bg-amber-50/50'
                              : 'border-emerald-200 bg-emerald-50/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {item.title}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                isCritical
                                  ? 'bg-rose-100 text-rose-800'
                                  : isWarn
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-700">
                            {item.detail}
                          </p>
                        </div>

                        {jumpHandler && item.targetModuleCode && (
                          <div className="mt-2.5 pt-2 border-t border-black/5">
                            <button
                              type="button"
                              onClick={() =>
                                jumpHandler(
                                  normalizeTargetModuleCode(item.targetModuleCode)
                                )
                              }
                              className="text-[11px] font-semibold text-emerald-800 hover:underline"
                            >
                              Open{' '}
                              {MODULE_SHORT_LABELS[
                                normalizeTargetModuleCode(item.targetModuleCode)
                              ] ||
                                MODULE_SHORT_LABELS[item.targetModuleCode] ||
                                item.targetModuleCode}{' '}
                              ↗
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No audit findings recorded yet. Click Re-run audit above to
                  inspect your plan.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* 4. CLEAN EDITORIAL PUBLICATION READER & INLINE WORKBENCH            */}
      {/* =================================================================== */}
      <article
        id="business-plan-document-canvas"
        className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white font-sans shadow-[0_1px_3px_rgba(15,23,42,0.03)] print:overflow-visible print:rounded-none print:border-0 print:shadow-none"
      >
        {/* Editorial Cover Header */}
        <header className="border-b border-[#E8EAE8] bg-[#FAF9F6] p-6 sm:p-10 print:bg-white print:px-0 print:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                {catalogMeta.audienceBadge}
              </span>
              <span className="rounded-full border border-[#E8EAE8] bg-white px-2.5 py-0.5 font-medium text-slate-600">
                {trackCaps.countryName} · {currency}
              </span>
            </div>
            <span className="text-slate-500">
              <span className="tabular-nums font-medium text-slate-700">
                {compiledCount}/{activeVersion?.sections?.length || 0}
              </span>{' '}
              chapters drafted ·{' '}
              <span className="tabular-nums font-medium text-slate-700">
                {totalWords.toLocaleString()}
              </span>{' '}
              words
            </span>
          </div>

          <h1 className="mt-3.5 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[32px]">
            {plan.title}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
            {plan.conceptCanvas?.proposedSolution ||
              activeVersion?.executiveHookStatement ||
              'Evidence-backed commercial business plan'}
          </p>

          {/* 4-Column Tabular Metadata Row */}
          <div className="avoid-break-inside mt-5 grid grid-cols-2 gap-3 border-t border-[#E8EAE8] pt-4 text-xs sm:grid-cols-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Document Version
              </div>
              <div className="mt-0.5 truncate font-semibold text-slate-900">
                {activeVersion?.title}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Target Ask / Facility
              </div>
              <div className="mt-0.5 font-semibold tabular-nums text-emerald-800">
                {formatPlanCurrency(
                  activeVersion?.targetFundingAsk || 50000,
                  currency
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Industry Sector
              </div>
              <div className="mt-0.5 truncate font-medium text-slate-800">
                {plan.industryCategory || 'Startup Venture'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Prepared By
              </div>
              <div className="mt-0.5 truncate font-medium text-slate-800">
                {founderName}
              </div>
            </div>
          </div>

          {/* Compact Quick Chapter Jump Strip */}
          {(activeVersion?.sections?.length || 0) > 0 && (
            <nav
              aria-label="Jump to chapter"
              className="no-print mt-4 flex flex-wrap gap-1.5 border-t border-[#E8EAE8] pt-3.5 print:hidden"
            >
              {(activeVersion?.sections || []).map((sec, idx) => {
                const ready = countWords(sec.compiledResponseText) > 20;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToChapter(sec.sectionNumber)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-emerald-300 hover:text-slate-900"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        ready ? 'bg-emerald-600' : 'bg-amber-400'
                      }`}
                    />
                    <span className="tabular-nums text-[10px] text-slate-400">
                      {idx + 1}.0
                    </span>
                    <span className="max-w-[160px] truncate">
                      {cleanChapterTitle(sec.title)}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </header>

        {/* Continuous Chapters Stream */}
        <div className="divide-y divide-[#E8EAE8] p-6 sm:p-10 print:px-0">
          {(activeVersion?.sections || []).map((sec, idx) => {
            const words = countWords(sec.compiledResponseText);
            const hasProse = words > 0;
            const isEditing = editingSectionNumber === sec.sectionNumber;
            const editWords = countWords(inlineEditText);
            const isOverLimit =
              (isEditing ? editWords : words) > (sec.wordLimit || 400);

            return (
              <section
                key={sec.id}
                ref={(el) => {
                  chapterRefs.current[sec.sectionNumber] = el;
                }}
                className="scroll-mt-24 py-8 first:pt-0 last:pb-0"
              >
                {/* Chapter Heading & Controls */}
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="tabular-nums text-xs font-semibold text-emerald-700">
                      {idx + 1}.0
                    </span>
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                      {cleanChapterTitle(sec.title)}
                    </h2>
                  </div>

                  <div className="no-print flex flex-wrap items-center gap-2 text-[11px] print:hidden">
                    <span
                      className={`font-mono tabular-nums ${
                        isOverLimit
                          ? 'font-semibold text-rose-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {isEditing ? editWords : words}/{sec.wordLimit}w
                      {sec.scoringWeightPercent > 0
                        ? ` · ${sec.scoringWeightPercent}% wt`
                        : ''}
                    </span>

                    {!isVaultReadonly && (
                      <>
                        <button
                          type="button"
                          disabled={
                            draftingSectionNumber === sec.sectionNumber ||
                            isCompilingAll
                          }
                          onClick={() =>
                            void handleDraftSingleChapterWithAi(
                              sec.sectionNumber,
                              isEditing
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {draftingSectionNumber === sec.sectionNumber ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Drafting...</span>
                            </>
                          ) : (
                            <span>{hasProse ? 'Re-draft AI' : 'Draft with AI'}</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingSectionNumber(null);
                              setPolishBanner(null);
                            } else {
                              setEditingSectionNumber(sec.sectionNumber);
                              setInlineEditText(sec.compiledResponseText || '');
                              setPolishBanner(null);
                            }
                          }}
                          className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-200/60"
                        >
                          {isEditing ? 'Close' : 'Edit'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <p className="no-print mt-1 text-[11px] leading-relaxed text-slate-400 print:hidden">
                  Assessor lens: {sec.assessorQuestionPrompt}
                </p>

                {activeVersion?.archetype === 'UK_INNOVATE_UK_9Q' &&
                  isOverLimit && (
                    <div className="no-print mt-2.5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-900 print:hidden">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>
                        <strong>Innovate UK IFS Cap:</strong> Responses over 400
                        words are truncated by the portal (
                        {isEditing ? editWords : words}/400w).
                      </span>
                    </div>
                  )}

                {chapterAssessorTips[sec.sectionNumber] && (
                  <div className="no-print mt-2.5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2 text-xs text-slate-700 print:hidden">
                    <strong className="font-semibold text-emerald-800">
                      Reviewer note:{' '}
                    </strong>
                    {chapterAssessorTips[sec.sectionNumber]}
                  </div>
                )}

                {/* Inline Editor OR Editorial Reader Body */}
                <div className="mt-4">
                  {isEditing ? (
                    <div className="space-y-3 rounded-2xl border border-emerald-300 bg-[#F6F7F6] p-4">
                      <textarea
                        rows={8}
                        value={inlineEditText}
                        onChange={(e) => setInlineEditText(e.target.value)}
                        placeholder="Write your chapter narrative directly or click Draft with AI above..."
                        className="w-full rounded-xl border border-[#E8EAE8] bg-white p-3.5 text-base leading-[1.75] text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-[15px]"
                      />

                      {/* Inline AI Polish Bar */}
                      <div className="space-y-2.5 rounded-xl border border-[#E8EAE8] bg-white p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">
                            Refine &amp; calibrate tone with AI
                          </span>
                          {polishBanner && (
                            <span className="text-[11px] font-medium text-emerald-700">
                              ✓ {polishBanner}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={isPolishing}
                            onClick={() =>
                              void handleApplyPolish(
                                'Make the tone conservative, risk-aware, and institutional for a credit or grant committee.'
                              )
                            }
                            className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
                          >
                            Conservative / Credit-ready
                          </button>
                          <button
                            type="button"
                            disabled={isPolishing}
                            onClick={() =>
                              void handleApplyPolish(
                                'Strengthen empirical customer validation statistics, traction, and willingness-to-pay proof.'
                              )
                            }
                            className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
                          >
                            Highlight proof &amp; numbers
                          </button>
                          <button
                            type="button"
                            disabled={isPolishing}
                            onClick={() =>
                              void handleApplyPolish(
                                `Tighten prose and trim length safely within ${sec.wordLimit} words while keeping every verified figure.`
                              )
                            }
                            className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
                          >
                            Trim to {sec.wordLimit}w cap
                          </button>
                          <button
                            type="button"
                            disabled={isPolishing}
                            onClick={() =>
                              void handleApplyPolish(
                                isGrantsEnabled
                                  ? 'Emphasize regional job creation, export growth, and technical innovation additionality.'
                                  : 'Emphasize unit economics, competitive defensibility, and execution velocity.'
                              )
                            }
                            className="rounded-lg border border-[#E8EAE8] bg-[#F6F7F6] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200/60"
                          >
                            {isGrantsEnabled
                              ? 'Job creation & export lens'
                              : 'Defensibility & unit economics'}
                          </button>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={customPolishInstruction}
                            onChange={(e) =>
                              setCustomPolishInstruction(e.target.value)
                            }
                            placeholder="Or type a custom refinement instruction..."
                            className="flex-1 rounded-lg border border-[#E8EAE8] bg-white px-3 py-1.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                          />
                          <button
                            type="button"
                            disabled={
                              isPolishing || !customPolishInstruction.trim()
                            }
                            onClick={() => void handleApplyPolish()}
                            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {isPolishing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <span>Apply polish</span>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSectionNumber(null);
                            setPolishBanner(null);
                          }}
                          className="rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleSaveSectionText(
                              sec.sectionNumber,
                              inlineEditText
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save chapter</span>
                        </button>
                      </div>
                    </div>
                  ) : hasProse ? (
                    <div className="whitespace-pre-wrap text-[15px] leading-[1.75] text-slate-800">
                      {sec.compiledResponseText}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-[#F6F7F6]/70 p-6 text-center print:border-slate-200 print:bg-white">
                      <p className="text-xs font-medium text-slate-600">
                        Chapter narrative not yet drafted (
                        <span className="tabular-nums">{sec.wordLimit}w</span>{' '}
                        target)
                      </p>
                      {!isVaultReadonly && (
                        <div className="no-print mt-3 flex flex-wrap items-center justify-center gap-2 print:hidden">
                          <button
                            type="button"
                            disabled={
                              draftingSectionNumber === sec.sectionNumber ||
                              isCompilingAll
                            }
                            onClick={() =>
                              void handleDraftSingleChapterWithAi(
                                sec.sectionNumber,
                                false
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {draftingSectionNumber === sec.sectionNumber ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Drafting chapter...</span>
                              </>
                            ) : (
                              <>
                                <span>
                                  Draft Chapter {idx + 1}.0 with AI
                                </span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSectionNumber(sec.sectionNumber);
                              setInlineEditText('');
                            }}
                            className="rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#F6F7F6]"
                          >
                            Write manually
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ========================================================= */}
                {/* WOVEN PLAN-GROUNDED EXECUTIVE DATA TABLES                 */}
                {/* ========================================================= */}
                {getChapterWovenBlocks(
                  sec,
                  activeVersion?.sections || []
                ).map((block, bIdx) => {
                  if (block.kind === 'callout') {
                    return (
                      <div
                        key={`block-${sec.id}-${bIdx}`}
                        data-break-inside="avoid"
                        className="my-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs text-slate-700"
                      >
                        <div className="font-semibold text-emerald-950">
                          {block.title}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed">
                          {block.body}
                        </p>
                      </div>
                    );
                  }

                  if (block.kind === 'metrics') {
                    return (
                      <div
                        key={`block-${sec.id}-${bIdx}`}
                        data-break-inside="avoid"
                        className="my-5 overflow-hidden rounded-xl border border-[#E8EAE8] bg-[#F6F7F6]/40"
                      >
                        <div className="flex items-center justify-between border-b border-[#E8EAE8] bg-[#F6F7F6] px-4 py-2 text-[11px]">
                          <span className="font-semibold text-slate-800">
                            {block.caption}
                          </span>
                          <span className="tabular-nums font-medium text-emerald-700">
                            {block.statusBadge}
                          </span>
                        </div>
                        <div
                          className={`grid bg-white text-xs ${
                            block.columns === 4
                              ? 'grid-cols-2 divide-x divide-y divide-[#E8EAE8] sm:grid-cols-4 sm:divide-y-0'
                              : 'grid-cols-1 divide-y divide-[#E8EAE8] sm:grid-cols-3 sm:divide-x sm:divide-y-0'
                          }`}
                        >
                          {block.items.map((item, mIdx) => (
                            <div key={mIdx} className="p-3.5">
                              <div className="text-[10px] text-slate-400">
                                {item.label}
                              </div>
                              <div
                                className={`mt-0.5 truncate ${
                                  item.mono
                                    ? 'font-semibold tabular-nums'
                                    : 'font-medium'
                                } ${
                                  item.accent
                                    ? 'text-emerald-700'
                                    : 'text-slate-900'
                                }`}
                              >
                                {item.value}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`block-${sec.id}-${bIdx}`}
                      className="my-5 overflow-hidden rounded-xl border border-[#E8EAE8] bg-[#F6F7F6]/40 print:overflow-visible"
                    >
                      <div className="flex items-center justify-between border-b border-[#E8EAE8] bg-[#F6F7F6] px-4 py-2 text-[11px]">
                        <span className="font-semibold text-slate-800">
                          {block.caption}
                        </span>
                        <span className="tabular-nums font-medium text-emerald-700">
                          {block.statusBadge}
                        </span>
                      </div>
                      <div className="overflow-x-auto bg-white print:overflow-visible">
                        <table className="w-full min-w-[480px] text-left text-xs print:min-w-0">
                          <thead className="border-b border-[#E8EAE8] text-[10px] uppercase text-slate-400">
                            <tr>
                              {block.headers.map((h, hIdx) => (
                                <th
                                  key={hIdx}
                                  className={`px-4 py-2 ${
                                    h.align === 'right' ? 'text-right' : ''
                                  }`}
                                >
                                  {h.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E8EAE8]">
                            {block.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className={
                                  row.highlight ? 'bg-emerald-50/40' : ''
                                }
                              >
                                {row.cells.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`px-4 py-2 ${
                                      cell.align === 'right'
                                        ? 'text-right'
                                        : ''
                                    } ${
                                      cell.mono ? 'tabular-nums' : ''
                                    } ${
                                      cell.bold
                                        ? row.highlight
                                          ? 'font-semibold text-emerald-950'
                                          : 'font-semibold text-slate-900'
                                        : row.highlight
                                          ? 'text-emerald-900'
                                          : 'text-slate-700'
                                    }`}
                                  >
                                    {cell.text}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}

                {/* Source Modules Jump Links */}
                {sec.sourceModules && sec.sourceModules.length > 0 && (
                  <div className="no-print mt-3 flex flex-wrap items-center gap-1.5 print:hidden">
                    <span className="text-[10px] text-slate-400">Sources:</span>
                    {sec.sourceModules.map((mod) => {
                      const code = mod as ModuleCode;
                      const label = MODULE_SHORT_LABELS[code] || mod;
                      return jumpHandler ? (
                        <button
                          key={mod}
                          type="button"
                          onClick={() => jumpHandler(code)}
                          className="rounded-md border border-[#E8EAE8] bg-[#F6F7F6] px-2 py-0.5 text-[10px] font-medium text-slate-600 transition hover:border-emerald-300 hover:text-emerald-800"
                        >
                          Edit in {label} ↗
                        </button>
                      ) : (
                        <span
                          key={mod}
                          className="rounded-md border border-[#E8EAE8] bg-[#F6F7F6] px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Publication Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAE8] bg-[#FAF9F6] px-6 py-4 text-[11px] text-slate-500 sm:px-10 print:bg-white print:px-0">
          <span>
            Prepared by <strong className="text-slate-800">{founderName}</strong>{' '}
            ({plan.title})
          </span>
          <span className="tabular-nums">
            Grounded in {verifiedFacts.activeChaptersCount}/12 populated modules
            {!whiteLabelEnabled ? ' · Startup Preflight' : ''}
          </span>
        </footer>
      </article>

      {/* =================================================================== */}
      {/* 5. CREATE NEW STAKEHOLDER VERSION MODAL                             */}
      {/* =================================================================== */}
      {isCreatingNewVersion && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px] print:hidden">
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E8EAE8] pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  New Tailored Version
                </div>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  Create a stakeholder-specific business plan
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pulls from your exact same saved modules, calibrated for your
                  target reader.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreatingNewVersion(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#F6F7F6] hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Version title (optional)
                  </label>
                  <input
                    type="text"
                    value={newVersionTitle}
                    onChange={(e) => setNewVersionTitle(e.target.value)}
                    placeholder="e.g. Seed Investor Memo, Commercial Term Loan..."
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Target ask ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={newVersionAsk}
                    onChange={(e) => setNewVersionAsk(e.target.value)}
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 font-mono text-base tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none sm:text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Select target stakeholder archetype
                </label>
                <div className="space-y-2">
                  {availableArchetypes.map((cat) => {
                    const active =
                      !isOtherStakeholder &&
                      selectedArchetypeForNew === cat.archetype;
                    const meta = getArchetypeLengthMeta(cat.archetype);
                    return (
                      <button
                        key={cat.archetype}
                        type="button"
                        onClick={() => {
                          setIsOtherStakeholder(false);
                          setSelectedArchetypeForNew(cat.archetype);
                          setNewVersionAsk(String(cat.defaultAsk));
                        }}
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left text-xs transition ${
                          active
                            ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                            : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {cat.title}
                            </span>
                            <span className="font-mono text-[10px] font-medium text-emerald-800">
                              {meta.shortBadge}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                            {cat.summary}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {/* Mandatory "Other" Stakeholder Option (GEMINI.md Rule #5) */}
                  <button
                    type="button"
                    onClick={() => setIsOtherStakeholder(true)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left text-xs transition ${
                      isOtherStakeholder
                        ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                        : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        Other / custom stakeholder
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Strategic partner, enterprise buyer, landlord, or custom
                        board pack
                      </p>
                    </div>
                  </button>

                  {isOtherStakeholder && (
                    <input
                      type="text"
                      value={otherStakeholderText}
                      onChange={(e) => setOtherStakeholderText(e.target.value)}
                      placeholder="Who is this version written for? (e.g. Commercial Landlord, Enterprise Pilot Client)..."
                      className="w-full rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E8EAE8] pt-4 text-xs">
              <button
                type="button"
                onClick={() => setIsCreatingNewVersion(false)}
                className="rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2 font-medium text-slate-600 hover:bg-[#F6F7F6]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateVersion(false)}
                className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2 font-semibold text-slate-800 hover:bg-slate-200/60"
              >
                Create blank version
              </button>
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => handleCreateVersion(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5 text-emerald-300" />
                <span>Create &amp; draft with AI</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
