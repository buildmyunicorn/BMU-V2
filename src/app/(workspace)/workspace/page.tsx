'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Globe2,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Users,
  Ticket,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  BookmarkPlus,
  Bot,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Plus,
  Check,
  Wand2,
  X,
  Compass,
  BarChart3,
  MessageSquare,
  Briefcase,
  DollarSign,
  Megaphone,
  Scale,
  FileText,
  Info,
  UserCheck,
  User,
  LogOut,
  Wrench,
  Loader2,
  Pencil,
  Save,
  Download,
  Printer,
  Copy,
  Eye,
  CheckCircle2,
  BookOpen,
  Trash2,
  LayoutGrid,
  ArrowLeft,
  Landmark,
  BrainCircuit,
  SlidersHorizontal,
  Settings,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JargonTooltip } from '@/components/workspace/jargon-tooltip';
import { createStripeCheckoutSessionAction } from '@/app/actions/stripe';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PreflightMark, BrandLogo } from '@/components/ui/brand-logo';
import {
  calculateAppSumoTierLimits,
  calculatePassLimits,
  canAccessModule,
  canCreateStartupPlan,
  canInviteCollaborator,
  canConsumeAiCredits,
  getPlanTypeDisplayName,
  getPlanTypeBadgeProps,
  type EntitlementSnapshot,
  type ModuleCode,
} from '@/lib/entitlements';
import {
  DEFAULT_COUNTRY_RULES,
  getCountryRulePack,
  getGrantsForCountry,
  getPlanTrackCapabilities,
  formatPlanCurrency,
  type SupportedCountryCode,
} from '@/lib/localization';
import {
  hasActiveBmuSession,
  clearActiveBmuSession,
  loadBmuSession,
  loadBmuSessionForEmail,
  saveBmuSession,
  getDefaultDemoSession,
  createFreshStartupPlan,
  markPlanAsDeletedInBrowserStorage,
  deduplicateSurveyResponses,
  isSyntheticPersonaPlan,
  exitPersonaPreviewAndRestoreRealPlans,
  type BmuLocalSession,
  type SavedConceptCanvas,
  type ActiveStartupPlan,
  type SavedFounderMotivation,
  type FounderMotivationType,
  type FounderWeeklyHours,
  type SavedTeamAndBudget,
  type PlanTeamStructureType,
  type TeamSkillCoverageType,
  type StartingBudgetBracket,
  type SavedFounderRealityCheck,
  type IndustryConnectionLevel,
  type PersonalIncomeUrgency,
  type FounderDealbreakerType,
  type GrowthTradeoffPreference,
  type BiggestWorryPreset,
  type BeachheadMarketData,
  type CompetitorsAndStatusQuoData,
  type MarketSizingData,
  type CompetitiveWedgeData,
  type BuyerModelType,
  type SavedValidationSurvey,
  type SavedSurveyResponse,
  type SurveyFocusAreaType,
  type SurveyQuestionItem,
  type SavedCustomerInterviewLog,
  type InterviewChannelType,
  type ProductVehicleStep1Data,
  type ProductTrackType,
  type ProductFormFactorType,
  type SalesChannelOptionType,
  type DeliveryFulfillmentModelType,
  type ChannelMatrixStep2Data,
  type ScopeFilterItem,
  type ScopeFilterStep3Data,
  type BuildVsBuyItem,
  type BuildVsBuyStep4Data,
  type ProductWorkPackageItem,
  type ProductFlowStageItem,
  type WorkPackagesStep5Data,
  type V1LaunchTimelineType,
  type ProductBlindSpotItem,
  type BlindSpotAuditStep6Data,
  type OperationsFulfillmentModeType,
  type OrderTurnaroundSlaType,
  type OperationalCapacityConstraintType,
  type OrderLifecycleStageItem,
  type OperationsBlueprintStep1Data,
  type PremisesSetupModeType,
  type PremisesComplianceStatusType,
  type EquipmentAssetItem,
  type PremisesAndEquipmentStep2Data,
  type SupplierRedundancyPostureType,
  type ProjectRiskRegisterItem,
  type RiskRegisterStep3Data,
  type SupportOperatingModelType,
  type SupportResponseSlaType,
  type ReturnsAndWarrantyPolicyType,
  type QcCheckpointItem,
  type SupportReturnsAndQcStep4Data,
  type RegulatorySectorPostureType,
  type DataPrivacyPostureType,
  type InsuranceCoverageBundleType,
  type ComplianceChecklistItem,
  type PermitsComplianceAndInsuranceStep5Data,
  type OperationsReadinessConfidenceType,
  type OperationsBlindSpotItem,
  type OperationsBlindSpotAuditStep6Data,
  type SavedMasterDocumentData,
  type SavedGrantEligibilityCheck,
  type PromoterProfilesStep1Data,
  type RoleMatrixStep2Data,
  type SurvivalBudgetStep3Data,
  type CoFounderAlignmentStep4Data,
  type HiringPlanStep5Data,
  type TeamBlindSpotAuditBriefData,
  type SavedModuleLData,
  type BusinessPlanVersionItem,
} from '@/lib/auth/session-store';
import {
  getCurrentCloudSessionAction,
  logoutFounderAction,
  setActivePlanServerAction,
} from '@/app/actions/auth';
import {
  saveMasterDocumentDataAction,
  weaveMasterDocumentStoryWithAiAction,
} from '@/app/actions/master-document';
import {
  generateModuleAConceptCanvasAction,
  saveModuleACanvasEditsAction,
  parkOpenQuestionAction,
  deleteOpenQuestionAction,
  updateStartupPlanSettingsAction,
  deleteStartupPlanAction,
  cloneStartupPlanAction,
  generateModuleAGrantPositioningAdviceAction,
  type OpenQuestionModuleCode,
} from '@/app/actions/module-a';
import { askStartupPlanAction } from '@/app/actions/ask-startup';
import { ParkOpenQuestionPopover } from '@/components/workspace/park-open-question-popover';
import {
  FieldParkButton,
  scrollAndHighlightElement,
} from '@/components/workspace/field-park-button';
import {
  isGrantCheckerSupportedForCountry,
  getDefaultGrantEligibilityCheck,
  evaluateModuleAGrantEligibility,
} from '@/lib/grants/module-a-grant-checker';
import { ModuleAGrantCheckerStep } from '@/components/workspace/module-a-grant-checker-step';
import {
  saveModuleBStep1BeachheadAction,
  saveModuleBStep2CompetitorsAction,
  scoutModuleBCompetitorsWithAiAction,
  saveModuleBStep3MarketSizingAction,
  estimateModuleBMarketSizingWithAiAction,
  saveModuleBStep4CompetitiveWedgeAction,
  generateModuleBCompetitiveEdgeWithAiAction,
  saveModuleBStep5CompleteAction,
  parkModuleBOpenQuestionAction,
} from '@/app/actions/module-b';
import {
  saveValidationSurveyAction,
  deleteValidationSurveyAction,
  generateModuleCSurveyWithAiAction,
  checkMomTestQuestionWithAiAction,
  suggestNextMomTestQuestionWithAiAction,
  analyzeSurveyResultsWithAiAction,
  saveCustomerInterviewLogsAction,
  extractMomTestInterviewWithAiAction,
  saveModuleCBlindSpotsAction,
  parkModuleCOpenQuestionAction,
} from '@/app/actions/module-c';
import {
  saveModuleDStep1ProductVehicleAction,
  saveModuleDStep2ChannelMatrixAction,
  saveModuleDStep3ScopeFilterAction,
  saveModuleDStep4BuildVsBuyAction,
  saveModuleDStep5WorkPackagesAction,
  saveModuleDStep6BlindSpotAuditAction,
  parkModuleDOpenQuestionAction,
  generateModuleDProductVehicleWithAiAction,
  generateModuleDChannelMatrixWithAiAction,
  generateModuleDScopeFilterWithAiAction,
  generateModuleDBuildVsBuyWithAiAction,
  generateModuleDWorkPackagesWithAiAction,
  generateModuleDBlindSpotAuditWithAiAction,
} from '@/app/actions/module-d';
import {
  saveModuleEStep1OperationsBlueprintAction,
  saveModuleEStep2PremisesEquipmentAction,
  saveModuleEStep3RiskRegisterAction,
  saveModuleEStep4SupportReturnsAndQcAction,
  saveModuleEStep5PermitsAndInsuranceAction,
  saveModuleEStep6BlindSpotAuditAction,
  parkModuleEOpenQuestionAction,
  generateModuleEOperationsBlueprintWithAiAction,
  generateModuleEPremisesEquipmentWithAiAction,
  generateModuleERiskRegisterWithAiAction,
  generateModuleESupportReturnsAndQcWithAiAction,
  generateModuleEPermitsAndInsuranceWithAiAction,
  generateModuleEBlindSpotAuditWithAiAction,
} from '@/app/actions/module-e';
import {
  saveModuleFStep1PromoterProfilesAction,
  saveModuleFStep2RoleMatrixAction,
  saveModuleFStep3SurvivalBudgetAction,
  saveModuleFStep4AlignmentAction,
  saveModuleFEquitySplitAction,
  saveModuleFStep5HiringPlanAction,
  saveModuleFStep6BlindSpotAuditAction,
  parkModuleFOpenQuestionAction,
} from '@/app/actions/module-f';
import { saveModuleGLaunchpadDataAction } from '@/app/actions/module-g';
import { ModuleBWorkspace } from '@/components/workspace/module-b-workspace';
import { ModuleCWorkspace } from '@/components/workspace/module-c-workspace';
import { ModuleDWorkspace } from '@/components/workspace/module-d-workspace';
import { ModuleEWorkspace } from '@/components/workspace/module-e-workspace';
import { ModuleFWorkspace } from '@/components/workspace/module-f-workspace';
import {
  ModuleGWorkspace,
  computeModuleGPillarReadiness,
} from '@/components/workspace/module-g-workspace';
import { ModuleHWorkspace } from '@/components/workspace/module-h-workspace';
import { ModuleIWorkspace } from '@/components/workspace/module-i-workspace';
import { ModuleJWorkspace } from '@/components/workspace/module-j-workspace';
import { ModuleKWorkspace } from '@/components/workspace/module-k-workspace';
import { ModuleLWorkspace } from '@/components/workspace/module-l-workspace';
import { FocusBusinessPlanStudioView } from '@/components/focus-canvas/focus-business-plan-studio-view';
import {
  FocusPlanSettingsModal,
  FocusPaywallModal,
  FocusDeletePlanModal,
} from '@/components/focus-canvas/focus-workspace-modals';
import {
  FocusStepCopilotPanel,
  type StepCopilotTurnItem,
} from '@/components/focus-canvas/focus-step-copilot-panel';
import { ProjectDashboardView } from '@/components/workspace/project-dashboard-view';
import { CohortMilestoneTracker } from '@/components/workspace/cohort-milestone-tracker';
import {
  saveModuleKStep1AuditAction,
  saveModuleKStep2CapitalStackAction,
  saveModuleKStep3ReimbursementBridgeAction,
  saveModuleKStep4TaxReliefAction,
  saveModuleKStep5FundingBriefAction,
} from '@/app/actions/module-k';
import {
  saveModuleLStep1ModeAction,
  saveModuleLPartialDataAction,
} from '@/app/actions/module-l';
import { FocusMasterDocumentView } from '@/components/focus-canvas/focus-master-document-view';
import { FocusGrantCenterView } from '@/components/focus-canvas/focus-grant-center-view';
import { saveGrantCenterDataAction } from '@/app/actions/grant-applications';
import { FocusAskStartupView } from '@/components/focus-canvas/focus-ask-startup-view';
import { evaluatePlanGrantReadiness } from '@/lib/grants/grant-readiness-evaluator';
import type { SavedGrantCenterData } from '@/lib/auth/session-store';
import { GlobalFeedbackButton } from '@/components/feedback/global-feedback-dialog';
import {
  AutosaveStatusIndicator,
  type AutosaveStatus,
} from '@/components/workspace/autosave-status-indicator';
import { buildDynamicModuleABlindSpots } from '@/lib/ai/module-a-blindspots';
import {
  buildModuleAMarkdownBrief,
  buildModuleAStandaloneHtmlDocument,
  formatStartingBudgetBracket,
  MOTIVATION_LABELS,
  WEEKLY_HOURS_LABELS,
  TEAM_STRUCTURE_LABELS,
  SKILL_COVERAGE_LABELS,
  INDUSTRY_CONNECTION_LABELS,
  INCOME_URGENCY_LABELS,
  DEALBREAKER_LABELS,
  GROWTH_TRADEOFF_LABELS,
  BIGGEST_WORRY_LABELS,
  type ModuleABriefData,
} from '@/lib/export/module-a-brief';
import {
  buildDeterministicMasterStory,
  type MasterDocumentVerifiedFacts,
} from '@/lib/export/master-document-brief';
import type { BlindSpotItem } from '@/db/schema';
import {
  FocusShell,
  FOCUS_MODULES_CONFIG,
  type FocusTopbarStep,
  type FocusActionAlert,
} from '@/components/focus-canvas/focus-shell';
import {
  FocusDashboardView,
  type FocusActivityItem,
} from '@/components/focus-canvas/focus-dashboard-view';
import { FocusBlankModuleView } from '@/components/focus-canvas/focus-blank-module-view';
import { FocusModuleAView } from '@/components/focus-canvas/focus-module-a-view';
import { FocusModuleBView } from '@/components/focus-canvas/focus-module-b-view';
import { FocusModuleCView } from '@/components/focus-canvas/focus-module-c-view';
import { FocusModuleDView } from '@/components/focus-canvas/focus-module-d-view';
import { FocusModuleEView } from '@/components/focus-canvas/focus-module-e-view';
import { FocusModuleFView } from '@/components/focus-canvas/focus-module-f-view';
import { FocusModuleGView } from '@/components/focus-canvas/focus-module-g-view';
import { FocusModuleHView } from '@/components/focus-canvas/focus-module-h-view';
import { FocusModuleIView } from '@/components/focus-canvas/focus-module-i-view';
import { FocusModuleJView } from '@/components/focus-canvas/focus-module-j-view';
import { FocusModuleKView } from '@/components/focus-canvas/focus-module-k-view';
import { FocusModuleLView } from '@/components/focus-canvas/focus-module-l-view';
import { FocusTeamCanvasView } from '@/components/focus-canvas/focus-team-canvas-view';
import { FocusTeamInvitesView } from '@/components/focus-canvas/focus-team-invites-view';
import { FocusFieldLockSurface } from '@/components/focus-canvas/field-lock-surface';
import { FocusIdeaShootoutView } from '@/components/focus-canvas/focus-idea-shootout-view';
import { FocusBmcReferencePanel } from '@/components/focus-canvas/focus-bmc-reference-panel';
import {
  saveModuleJStep1OverheadsTaxAction,
  saveModuleJStep2WorkingCapitalAction,
  saveModuleJStep3CashflowGapAction,
  saveModuleJStep4StatementsAction,
  saveModuleJStep5BriefAction,
} from '@/app/actions/module-j';

const MODULES_LIST: Array<{
  code: ModuleCode;
  short: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  progress: number;
}> = [
  {
    code: 'MOD_A_IDEATION',
    short: 'Module A',
    title: 'Ideation & Concept Canvas',
    subtitle: 'Brain Dump → 1-Page Mirror Canvas → Things to Consider',
    icon: Compass,
    progress: 75,
  },
  {
    code: 'MOD_B_MARKET',
    short: 'Module B',
    title: 'Market & Competitive Intelligence',
    subtitle: 'Target Customers, Competitor Habits, Market Size & Edge',
    icon: BarChart3,
    progress: 0,
  },
  {
    code: 'MOD_C_SURVEYS_FEEDBACK',
    short: 'Module C',
    title: 'Customer Surveys & Feedback',
    subtitle: 'Public Validation Surveys, Waitlist & 1-on-1 Interview Log',
    icon: MessageSquare,
    progress: 0,
  },
  {
    code: 'MOD_D_PRODUCT_BUILD',
    short: 'Module D',
    title: 'What Are We Building? (Product)',
    subtitle: 'Product Vehicle, Own vs Rent Channel, Work Packages & Tech Spec',
    icon: Wrench,
    progress: 0,
  },
  {
    code: 'MOD_E_OPERATIONS',
    short: 'Module E',
    title: 'Operations, Equipment & Risk Register',
    subtitle: 'Fulfillment, LEO/Innovate UK Asset Rules & 4-Category Risk Table',
    icon: Briefcase,
    progress: 0,
  },
  {
    code: 'MOD_F_COFOUNDER_TEAM',
    short: 'Module F',
    title: 'Team, Survival Budget & Co-Founder Fit',
    subtitle: 'Promoter CVs, Survival Budget, 7 Hats & Blind-Reveal Alignment',
    icon: Users,
    progress: 0,
  },
  {
    code: 'MOD_H_REVENUE',
    short: 'Module H',
    title: 'Selling, Sales Assumptions & Pocket Profit',
    subtitle: 'Pricing Architect, Written Sales Assumptions & Unit Economics',
    icon: DollarSign,
    progress: 0,
  },
  {
    code: 'MOD_I_MARKETING',
    short: 'Module I',
    title: 'Marketing, 4Ps & First 10 Customers',
    subtitle: '3-Second Hook, 4Ps Strategy, Day-1 Hustle & Reverse Budget',
    icon: Megaphone,
    progress: 0,
  },
  {
    code: 'MOD_J_FINANCE',
    short: 'Module J',
    title: 'Financials, 36-Mo Cashflow & Legal Shield',
    subtitle: 'No-Spreadsheet Builder, Localized Taxes, Cash Trough & IP Shield',
    icon: Scale,
    progress: 0,
  },
  {
    code: 'MOD_K_GRANTS_FUNDING',
    short: 'Module K',
    title: 'Grants, Loans & Tax Relief Hub',
    subtitle: 'IE LEO / EI / SURE & UK Start Up Loans / Innovate UK / SEIS Matcher',
    icon: Landmark,
    progress: 0,
  },
  {
    code: 'MOD_G_LAUNCHPAD',
    short: 'Module G',
    title: 'Getting Set Up (Launchpad & Operations)',
    subtitle: 'Legal Entity, Domain & Email, Banking, VAT/Payroll, Insurance & IP',
    icon: ShieldCheck,
    progress: 0,
  },
  {
    code: 'MOD_L_BUSINESS_PLAN',
    short: 'Module L',
    title: 'Living Business Plan & Grant Compiler',
    subtitle: '5 Official Modes (IE LEO, Innovate UK, Start Up Loans, SEIS, Plan)',
    icon: FileText,
    progress: 0,
  },
];

function resolveModuleFromParam(
  param?: string | null
): ModuleCode | null {
  if (!param) return null;
  const clean = param.trim().toUpperCase();
  const validCodes: ModuleCode[] = [
    'MOD_A_IDEATION',
    'MOD_B_MARKET',
    'MOD_C_SURVEYS_FEEDBACK',
    'MOD_D_PRODUCT_BUILD',
    'MOD_E_OPERATIONS',
    'MOD_F_COFOUNDER_TEAM',
    'MOD_G_LAUNCHPAD',
    'MOD_H_REVENUE',
    'MOD_I_MARKETING',
    'MOD_J_FINANCE',
    'MOD_K_GRANTS_FUNDING',
    'MOD_L_BUSINESS_PLAN',
  ];
  if (validCodes.includes(clean as ModuleCode)) {
    return clean as ModuleCode;
  }
  const aliases: Record<string, ModuleCode> = {
    A: 'MOD_A_IDEATION',
    MOD_A: 'MOD_A_IDEATION',
    IDEATION: 'MOD_A_IDEATION',
    B: 'MOD_B_MARKET',
    MOD_B: 'MOD_B_MARKET',
    MARKET: 'MOD_B_MARKET',
    C: 'MOD_C_SURVEYS_FEEDBACK',
    MOD_C: 'MOD_C_SURVEYS_FEEDBACK',
    SURVEYS: 'MOD_C_SURVEYS_FEEDBACK',
    FEEDBACK: 'MOD_C_SURVEYS_FEEDBACK',
    D: 'MOD_D_PRODUCT_BUILD',
    MOD_D: 'MOD_D_PRODUCT_BUILD',
    PRODUCT: 'MOD_D_PRODUCT_BUILD',
    BUILD: 'MOD_D_PRODUCT_BUILD',
    E: 'MOD_E_OPERATIONS',
    MOD_E: 'MOD_E_OPERATIONS',
    OPERATIONS: 'MOD_E_OPERATIONS',
    F: 'MOD_F_COFOUNDER_TEAM',
    MOD_F: 'MOD_F_COFOUNDER_TEAM',
    TEAM: 'MOD_F_COFOUNDER_TEAM',
    COFOUNDER: 'MOD_F_COFOUNDER_TEAM',
    G: 'MOD_G_LAUNCHPAD',
    MOD_G: 'MOD_G_LAUNCHPAD',
    LAUNCHPAD: 'MOD_G_LAUNCHPAD',
    H: 'MOD_H_REVENUE',
    MOD_H: 'MOD_H_REVENUE',
    REVENUE: 'MOD_H_REVENUE',
    PRICING: 'MOD_H_REVENUE',
    I: 'MOD_I_MARKETING',
    MOD_I: 'MOD_I_MARKETING',
    MARKETING: 'MOD_I_MARKETING',
    J: 'MOD_J_FINANCE',
    MOD_J: 'MOD_J_FINANCE',
    FINANCE: 'MOD_J_FINANCE',
    K: 'MOD_K_GRANTS_FUNDING',
    MOD_K: 'MOD_K_GRANTS_FUNDING',
    GRANTS: 'MOD_K_GRANTS_FUNDING',
    FUNDING: 'MOD_K_GRANTS_FUNDING',
    L: 'MOD_L_BUSINESS_PLAN',
    MOD_L: 'MOD_L_BUSINESS_PLAN',
    PLAN: 'MOD_L_BUSINESS_PLAN',
    BUSINESS_PLAN: 'MOD_L_BUSINESS_PLAN',
  };
  return aliases[clean] || null;
}

function resolveModuleFromStep(step?: string | null): ModuleCode | null {
  if (!step) return null;
  if (step.startsWith('MOD_L')) return 'MOD_L_BUSINESS_PLAN';
  if (step.startsWith('MOD_K')) return 'MOD_K_GRANTS_FUNDING';
  if (step.startsWith('MOD_J')) return 'MOD_J_FINANCE';
  if (step.startsWith('MOD_I')) return 'MOD_I_MARKETING';
  if (step.startsWith('MOD_H')) return 'MOD_H_REVENUE';
  if (step.startsWith('MOD_G')) return 'MOD_G_LAUNCHPAD';
  if (step.startsWith('MOD_F')) return 'MOD_F_COFOUNDER_TEAM';
  if (step.startsWith('MOD_E')) return 'MOD_E_OPERATIONS';
  if (step.startsWith('MOD_D')) return 'MOD_D_PRODUCT_BUILD';
  if (step.startsWith('MOD_C')) return 'MOD_C_SURVEYS_FEEDBACK';
  if (step.startsWith('MOD_B')) return 'MOD_B_MARKET';
  if (step.startsWith('MOD_A')) return 'MOD_A_IDEATION';
  return null;
}

const MODULE_LETTER_TO_CODE: Record<string, ModuleCode> = {
  A: 'MOD_A_IDEATION',
  B: 'MOD_B_MARKET',
  C: 'MOD_C_SURVEYS_FEEDBACK',
  D: 'MOD_D_PRODUCT_BUILD',
  E: 'MOD_E_OPERATIONS',
  F: 'MOD_F_COFOUNDER_TEAM',
  G: 'MOD_G_LAUNCHPAD',
  H: 'MOD_H_REVENUE',
  I: 'MOD_I_MARKETING',
  J: 'MOD_J_FINANCE',
  K: 'MOD_K_GRANTS_FUNDING',
  L: 'MOD_L_BUSINESS_PLAN',
};

export interface ParsedParkedQuestion {
  moduleCode: ModuleCode;
  step?: number;
  targetId?: string;
  cleanText: string;
  badgeLabel: string;
}

/**
 * Parses a parked open question's text or prefix to extract target module, step number, and DOM highlight id.
 */
function parseParkedQuestionTarget(
  qText: string,
  activeModuleFallback: ModuleCode = 'MOD_A_IDEATION'
): ParsedParkedQuestion {
  const text = (qText || '').trim();

  let targetMod: ModuleCode = activeModuleFallback;
  let stepNum: number | undefined;
  let targetId: string | undefined;

  // 1. First priority: Check for structured bracket prefix [Module X Step Y #field-id] or [Module X ...]
  const structuredPrefixMatch = text.match(
    /^\[\s*Module\s*([A-L])(?:\s+Step\s+(\d+))?(?:\s+#([a-zA-Z0-9_-]+))?\s*\]\s*(.*)$/i
  );

  if (structuredPrefixMatch) {
    const letter = structuredPrefixMatch[1].toUpperCase();
    if (MODULE_LETTER_TO_CODE[letter]) {
      targetMod = MODULE_LETTER_TO_CODE[letter];
    }
    if (structuredPrefixMatch[2]) {
      const parsedStep = parseInt(structuredPrefixMatch[2], 10);
      if (!Number.isNaN(parsedStep) && parsedStep >= 1 && parsedStep <= 8) {
        stepNum = parsedStep;
      }
    }
    if (structuredPrefixMatch[3]) {
      targetId = structuredPrefixMatch[3];
    }
  } else {
    // 2. Second priority: check if module letter is stated somewhere (e.g. "[Module B]" or "Module B")
    const modLetterMatch = text.match(/\[?\bModule\s*([A-L])\b\]?/i);
    if (modLetterMatch && modLetterMatch[1]) {
      const letter = modLetterMatch[1].toUpperCase();
      if (MODULE_LETTER_TO_CODE[letter]) {
        targetMod = MODULE_LETTER_TO_CODE[letter];
      }
    }

    // Step number
    const stepMatch = text.match(/step\s*(\d+)/i);
    if (stepMatch && stepMatch[1]) {
      const parsedStep = parseInt(stepMatch[1], 10);
      if (!Number.isNaN(parsedStep) && parsedStep >= 1 && parsedStep <= 8) {
        stepNum = parsedStep;
      }
    }

    // Field ID tagged with `#field-id`
    const fieldMatch = text.match(/#([a-zA-Z0-9_-]+)/);
    if (fieldMatch && fieldMatch[1]) {
      targetId = fieldMatch[1];
    }

    // 3. Third priority: keyword matching only if no explicit module was found
    if (!modLetterMatch) {
      if (
        /beachhead|competitor|rival|status quo|market sizing|\btam\b|\bsam\b|\bsom\b|competitive wedge|buyer model/i.test(
          text
        )
      ) {
        targetMod = 'MOD_B_MARKET';
        if (!stepNum) {
          if (/competitor|rival|status quo/i.test(text)) stepNum = 2;
          else if (/market sizing|\btam\b|\bsam\b|\bsom\b/i.test(text)) stepNum = 3;
          else if (/competitive wedge|unfair advantage|switching/i.test(text)) stepNum = 4;
          else stepNum = 1;
        }
      } else if (/survey|feedback|waitlist|mom test|interview log/i.test(text)) {
        targetMod = 'MOD_C_SURVEYS_FEEDBACK';
      } else if (/product build|vehicle|tech stack|work package|feature filter/i.test(text)) {
        targetMod = 'MOD_D_PRODUCT_BUILD';
      } else if (/premises|equipment|risk register|insurance|supplier quote/i.test(text)) {
        targetMod = 'MOD_E_OPERATIONS';
      } else if (
        /cofounder|co-founder|equity split|survival budget|hiring plan|role matrix/i.test(text)
      ) {
        targetMod = 'MOD_F_COFOUNDER_TEAM';
      } else if (/launchpad|incorporation|bank account|cro|companies house/i.test(text)) {
        targetMod = 'MOD_G_LAUNCHPAD';
      } else if (/pricing|breakeven|pocket profit|sales assumption/i.test(text)) {
        targetMod = 'MOD_H_REVENUE';
      } else if (/marketing|brand positioning|first 10 customers|4ps/i.test(text)) {
        targetMod = 'MOD_I_MARKETING';
      } else if (/cashflow|sensitivity|funding gap|overhead|vat strategy|operating cost|working capital|capital stack|debtor/i.test(text)) {
        targetMod = 'MOD_J_FINANCE';
      } else if (
        /grant|leo|enterprise ireland|innovate uk|seis|eis|reimbursement bridge|capital stack|sure|eii/i.test(text)
      ) {
        targetMod = 'MOD_K_GRANTS_FUNDING';
      } else if (
        /business plan|grant compiler|executive summary|compiler mode|narrative compiler|contradiction audit|appendices binder|submission dossier/i.test(text)
      ) {
        targetMod = 'MOD_L_BUSINESS_PLAN';
      } else if (/brain dump|concept canvas|founder motivations|founder-idea fit/i.test(text)) {
        targetMod = 'MOD_A_IDEATION';
      }
    }
  }

  // Handle blind-spot actions
  if (/blind-spot|things to consider/i.test(text)) {
    if (targetMod === 'MOD_A_IDEATION') stepNum = 7;
    else if (targetMod === 'MOD_B_MARKET') stepNum = 5;
    else if (targetMod === 'MOD_D_PRODUCT_BUILD') stepNum = 6;
    else if (targetMod === 'MOD_E_OPERATIONS') stepNum = 6;
    else if (targetMod === 'MOD_F_COFOUNDER_TEAM') stepNum = 6;
    else if (targetMod === 'MOD_H_REVENUE') stepNum = 5;
    else if (targetMod === 'MOD_I_MARKETING') stepNum = 5;
    else if (targetMod === 'MOD_J_FINANCE') stepNum = 5;
    else if (targetMod === 'MOD_K_GRANTS_FUNDING') stepNum = 5;
    else if (targetMod === 'MOD_L_BUSINESS_PLAN') stepNum = 5;
  }

  // Construct targetId for DOM scroll & attention-highlight fallback
  if (!targetId && stepNum) {
    if (targetMod === 'MOD_A_IDEATION') {
      targetId = `mod-a-step-${stepNum}`;
    } else if (targetMod === 'MOD_G_LAUNCHPAD') {
      targetId = `mod-g-step-${stepNum}`;
    } else {
      const letter = targetMod.replace('MOD_', '').charAt(0).toLowerCase();
      targetId = `module-${letter}-step-${stepNum}`;
    }
  }

  // Human-readable clean text (stripping technical bracket and #field-id tags)
  const cleanText = text
    .replace(/^\[\s*Module\s*[A-L](?:\s+Step\s+\d+)?(?:\s+#[a-zA-Z0-9_-]+)?\s*\]\s*/i, '')
    .replace(/#([a-zA-Z0-9_-]+)/g, '')
    .trim();

  const letterEntry = Object.entries(MODULE_LETTER_TO_CODE).find(([_, code]) => code === targetMod);
  const letter = letterEntry ? letterEntry[0] : 'A';
  const badgeLabel = stepNum ? `Module ${letter} · Step ${stepNum}` : `Module ${letter}`;

  return { moduleCode: targetMod, step: stepNum, targetId, cleanText, badgeLabel };
}

export default function WorkspacePage() {
  const router = useRouter();
  const [session, setSession] = useState<BmuLocalSession>(() =>
    getDefaultDemoSession()
  );

  // Simulator override controls (housed in Footer)
  const [selectedTierPreset, setSelectedTierPreset] = useState<
    | 'SESSION_ACTIVE'
    | 'FREE_HOOK'
    | 'SIX_MONTH_SOLO'
    | 'SIX_MONTH_COFOUNDER'
    | 'APPSUMO_T1'
    | 'APPSUMO_T2'
    | 'APPSUMO_T3'
    | 'VAULT_EXPIRED'
  >('SESSION_ACTIVE');

  const [selectedCountry, setSelectedCountry] =
    useState<SupportedCountryCode>('IE');
  const [showEngineInspector, setShowEngineInspector] = useState(false);

  // Workspace UX Interactive States
  const [isDashboardOpen, setIsDashboardOpen] = useState(true);
  const [dashboardFounderMode, setDashboardFounderMode] = useState<
    'auto' | 'new' | 'returning'
  >('auto');
  const [focusStepByModule, setFocusStepByModule] = useState<
    Partial<Record<ModuleCode, number>>
  >({});
  const [validatedSpendFromSurvey, setValidatedSpendFromSurvey] = useState<
    number | undefined
  >(undefined);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(false);
  const [activeModule, setActiveModule] =
    useState<ModuleCode>('MOD_A_IDEATION');
  const [isMasterDocumentOpen, setIsMasterDocumentOpen] = useState(false);
  const [isBusinessPlanStudioOpen, setIsBusinessPlanStudioOpen] = useState(false);
  const [isGrantCenterOpen, setIsGrantCenterOpen] = useState(false);
  const [isAskStartupOpen, setIsAskStartupOpen] = useState(false);
  const [isTeamCanvasOpen, setIsTeamCanvasOpen] = useState(false);
  const [isTeamInvitesOpen, setIsTeamInvitesOpen] = useState(false);
  const [teamLabTool, setTeamLabTool] = useState<'bmc' | 'shootout'>('bmc');
  const [preferredBmcShareToken, setPreferredBmcShareToken] = useState<string | undefined>(undefined);
  const [isBmcReferenceOpen, setIsBmcReferenceOpen] = useState(false);
  const [askStartupInitialPrompt, setAskStartupInitialPrompt] = useState<string | undefined>(undefined);
  const [hasHydratedLocation, setHasHydratedLocation] = useState(false);
  const hasHydratedLocationRef = useRef(false);
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const [pendingModuleAfterUnlock, setPendingModuleAfterUnlock] =
    useState<ModuleCode | null>(null);
  const [planDropdownOpen, setPlanDropdownOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeletingPlan, setIsDeletingPlan] = useState(false);
  const [deletePlanError, setDeletePlanError] = useState<string | null>(null);
  const [isCloningPlan, setIsCloningPlan] = useState(false);
  const [clonePlanError, setClonePlanError] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [collapsedStages, setCollapsedStages] = useState<Record<number, boolean>>({
    1: false,
    2: true,
    3: true,
    4: true,
  });

  useEffect(() => {
    const stageByModule: Record<ModuleCode, number> = {
      MOD_A_IDEATION: 1,
      MOD_B_MARKET: 1,
      MOD_C_SURVEYS_FEEDBACK: 1,
      MOD_D_PRODUCT_BUILD: 2,
      MOD_E_OPERATIONS: 2,
      MOD_F_COFOUNDER_TEAM: 2,
      MOD_H_REVENUE: 3,
      MOD_I_MARKETING: 3,
      MOD_J_FINANCE: 3,
      MOD_K_GRANTS_FUNDING: 4,
      MOD_G_LAUNCHPAD: 4,
      MOD_L_BUSINESS_PLAN: 4,
    };
    const activeStage = stageByModule[activeModule] || 1;
    setCollapsedStages((prev) =>
      prev[activeStage] ? { ...prev, [activeStage]: false } : prev
    );
  }, [activeModule]);

  function toggleStageCollapse(stageNum: number) {
    setCollapsedStages((prev) => ({
      ...prev,
      [stageNum]: !prev[stageNum],
    }));
  }
  const [showWhyCard, setShowWhyCard] = useState(true);
  const [showExamples, setShowExamples] = useState(false);
  const [showStep2WhyCard, setShowStep2WhyCard] = useState(false);
  const [showStep2Examples, setShowStep2Examples] = useState(false);
  const [showImStuckHelper, setShowImStuckHelper] = useState(false);
  const [askUnicornOpen, setAskUnicornOpen] = useState(false);
  const [askSidekickQuery, setAskSidekickQuery] = useState('');
  const [isSidekickAsking, setIsSidekickAsking] = useState(false);
  const [sidekickTurns, setSidekickTurns] = useState<StepCopilotTurnItem[]>([]);
  const [sidekickError, setSidekickError] = useState<string | null>(null);
  const [isPlanSettingsOpen, setIsPlanSettingsOpen] = useState(false);
  const [settingsTitle, setSettingsTitle] = useState('');
  const [settingsSummary, setSettingsSummary] = useState('');
  const [settingsCountry, setSettingsCountry] = useState<SupportedCountryCode>('IE');
  const [settingsIndustry, setSettingsIndustry] = useState('');
  const [settingsTrackMode, setSettingsTrackMode] = useState<'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY'>('GRANT_AND_INVESTOR');
  const [isSavingPlanSettings, setIsSavingPlanSettings] = useState(false);
  const [planSettingsError, setPlanSettingsError] = useState<string | null>(null);
  const hasAutoOpenedModuleAStepRef = useRef<string | null>(null);
  const [paywallModalFeature, setPaywallModalFeature] = useState<string | null>(
    null
  );
  const [isRedirectingToStripe, setIsRedirectingToStripe] = useState(false);
  const [stripeCheckoutError, setStripeCheckoutError] = useState<string | null>(
    null
  );
  const [openQuestions, setOpenQuestions] = useState<string[]>([]);
  const [showAllOpenQuestions, setShowAllOpenQuestions] = useState(false);
  const [brainDumpText, setBrainDumpText] = useState('');
  const [cloudDbConnected, setCloudDbConnected] = useState<boolean | null>(
    null
  );

  // Global Cloud Autosave Status for workspace header indicator
  const [globalSaveStatus, setGlobalSaveStatus] = useState<AutosaveStatus>('idle');
  const [globalLastSavedAt, setGlobalLastSavedAt] = useState<Date | null>(null);
  const [cloudHydrationEpoch, setCloudHydrationEpoch] = useState(0);
  const isAnyUserEditInSessionRef = useRef(false);
  const skipModuleAAutosaveRef = useRef(false);
  const isModuleAFirstRenderRef = useRef(true);
  const isModuleADirtyRef = useRef(false);

  const markSavingStart = () => {
    isAnyUserEditInSessionRef.current = true;
    setGlobalSaveStatus('saving');
  };
  const markSavingSuccess = () => {
    setGlobalSaveStatus('saved');
    setGlobalLastSavedAt(new Date());
  };
  const markSavingError = () => setGlobalSaveStatus('error');

  const runWithAutosaveTracking = async <T,>(operation: () => Promise<T>): Promise<T> => {
    markSavingStart();
    const startedAtMs = Date.now();
    try {
      const result = await operation();
      const elapsedMs = Date.now() - startedAtMs;
      if (elapsedMs < 280) {
        await new Promise((resolve) => setTimeout(resolve, 280 - elapsedMs));
      }
      markSavingSuccess();
      return result;
    } catch (err) {
      markSavingError();
      throw err;
    }
  };

  // Module A Step Accordion / Dropdown View State (0 = all collapsed, 1..7, or 'ALL')
  const [openStep, setOpenStep] = useState<number | 'ALL'>(0);

  // Deep-link cross-module navigation targeting (step number + element id highlight)
  const [moduleNavTarget, setModuleNavTarget] = useState<{
    step?: number;
    highlightTarget?: string;
    navToken?: number;
  } | null>(null);

  // Floating Park Question Toast State
  const [parkToast, setParkToast] = useState<{
    visible: boolean;
    questionText: string;
  } | null>(null);
  const parkToastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Module A Step 2, Step 3, Step 4 & Step 5 Live State
  const [conceptCanvas, setConceptCanvas] = useState<SavedConceptCanvas | null>(
    null
  );
  const [founderMotivation, setFounderMotivation] =
    useState<SavedFounderMotivation>({
      primaryMotivation: 'LEAVE_JOB',
      weeklyHoursAvailable: '15_TO_25_HRS',
      twelveMonthSuccessVision: '',
    });
  const [teamAndBudget, setTeamAndBudget] = useState<SavedTeamAndBudget>({
    teamStructureType: 'SOLO_FOUNDER',
    skillCoverage: 'BUILD_IN_HOUSE',
    startingBudgetBracket: '1K_TO_5K',
    teamAndFundingNotes: '',
  });
  const [founderRealityCheck, setFounderRealityCheck] =
    useState<SavedFounderRealityCheck>({
      industryConnection: 'WARM_CONNECTIONS',
      personalIncomeUrgency: 'MEDIUM_6_TO_12M',
      dealbreakers: ['NO_PHYSICAL_PREMISES'],
      growthTradeoff: 'NON_DILUTIVE_GRANTS',
      biggestWorryPreset: 'FINDING_FIRST_10',
      biggestWorryNotes: '',
    });
  const [grantEligibilityCheck, setGrantEligibilityCheck] =
    useState<SavedGrantEligibilityCheck>(() =>
      getDefaultGrantEligibilityCheck({
        hqCountryCode: 'IE',
        industryCategory: 'B2B SaaS / AI App',
        exportPotential: 'DOMESTIC_ONLY',
      })
    );
  const [isRunningGrantAdvisor, setIsRunningGrantAdvisor] = useState(false);
  const [thingsToConsider, setThingsToConsider] = useState<BlindSpotItem[]>([]);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isEditingCanvas, setIsEditingCanvas] = useState(false);
  const [isSavingCanvas, setIsSavingCanvas] = useState(false);
  const [synthesisBanner, setSynthesisBanner] = useState<string | null>(null);

  // Hydrate from localStorage first, then sync with Cloud SQL PostgreSQL session cookie if present
  useEffect(() => {
    function applySessionToWorkspace(loaded: BmuLocalSession) {
      let resolvedPlanId = loaded.activePlanId;
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const urlPlanId = searchParams.get('planId');
        const storedPlanId = localStorage.getItem('spf_last_active_plan_id');
        if (urlPlanId && loaded.plans.some((p) => p.id === urlPlanId)) {
          resolvedPlanId = urlPlanId;
        } else if (storedPlanId && loaded.plans.some((p) => p.id === storedPlanId)) {
          resolvedPlanId = storedPlanId;
        }
      }

      const activePlan =
        loaded.plans.find((p) => p.id === resolvedPlanId) ||
        loaded.plans.find((p) => p.id === loaded.activePlanId) ||
        loaded.plans[0];

      if (activePlan) {
        if (loaded.activePlanId !== activePlan.id) {
          loaded = { ...loaded, activePlanId: activePlan.id };
          saveBmuSession(loaded);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('spf_last_active_plan_id', activePlan.id);
            } catch {}
          }
        }
        setSession(loaded);
        skipModuleAAutosaveRef.current = true;
        setTimeout(() => {
          skipModuleAAutosaveRef.current = false;
        }, 0);
        setSelectedCountry(activePlan.hqCountryCode);
        setBrainDumpText(activePlan.brainDumpText ?? '');
        setConceptCanvas(activePlan.conceptCanvas || null);
        if (activePlan.founderMotivation) {
          setFounderMotivation(activePlan.founderMotivation);
        }
        if (activePlan.teamAndBudget) {
          setTeamAndBudget(activePlan.teamAndBudget);
        } else if (loaded.user.teamStructure) {
          setTeamAndBudget((prev) => ({
            ...prev,
            teamStructureType:
              loaded.user.teamStructure === 'CO_FOUNDERS'
                ? 'COFOUNDER_TEAM'
                : loaded.user.teamStructure === 'LOOKING_FOR_COFOUNDER'
                  ? 'SEEKING_COFOUNDER'
                  : 'SOLO_FOUNDER',
          }));
        }
        if (activePlan.founderRealityCheck) {
          setFounderRealityCheck({
            ...activePlan.founderRealityCheck,
            dealbreakers: Array.isArray(activePlan.founderRealityCheck.dealbreakers)
              ? activePlan.founderRealityCheck.dealbreakers
              : [],
          });
        }
        setGrantEligibilityCheck(
          activePlan.grantEligibilityCheck ||
            getDefaultGrantEligibilityCheck({
              hqCountryCode: activePlan.hqCountryCode,
              industryCategory: activePlan.industryCategory,
              exportPotential: activePlan.exportPotential,
            })
        );
        setThingsToConsider(activePlan.thingsToConsider || []);
        setOpenQuestions(activePlan.openQuestions || []);
        // Resolve initial module / view:
        // Default on login (/workspace with no view/module params) is the Project Dashboard.
        let resolvedDashboard = true;
        let resolvedMasterDoc = false;
        let resolvedBpStudio = false;
        let resolvedGrantCenter = false;
        let resolvedAskStartup = false;
        let resolvedTeamCanvas = false;
        let resolvedTeamInvites = false;
        let resolvedInitialMod: ModuleCode | null = null;

        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const welcomeParam = searchParams.get('welcome');
          if (welcomeParam === 'true') {
            setShowWelcomeBanner(true);
          }
          const viewParam = searchParams.get('view');
          const moduleParam = searchParams.get('module');
          const conciergePaidParam = searchParams.get('concierge_paid');

          if (conciergePaidParam === 'true') {
            resolvedDashboard = false;
            resolvedBpStudio = false;
            resolvedMasterDoc = false;
            resolvedGrantCenter = false;
            resolvedAskStartup = false;
            resolvedInitialMod = 'MOD_G_LAUNCHPAD';
            const stepParam = searchParams.get('step');
            const stepNum = stepParam ? parseInt(stepParam, 10) : 1;
            setModuleNavTarget({
              step: !isNaN(stepNum) && stepNum > 0 ? stepNum : 1,
              highlightTarget: 'mod-g-step-1',
            });
          } else if (viewParam === 'dashboard') {
            resolvedDashboard = true;
          } else if (
            viewParam === 'team_invites' ||
            viewParam === 'invites' ||
            moduleParam === 'team_invites'
          ) {
            resolvedDashboard = false;
            resolvedTeamInvites = true;
          } else if (
            viewParam === 'team_canvas' ||
            viewParam === 'canvas' ||
            viewParam === 'idea_shootout' ||
            viewParam === 'shootout' ||
            moduleParam === 'team_canvas'
          ) {
            resolvedDashboard = false;
            resolvedTeamCanvas = true;
            if (viewParam === 'idea_shootout' || viewParam === 'shootout') {
              setTeamLabTool('shootout');
            } else {
              setTeamLabTool('bmc');
              const bmcTokenParam = searchParams.get('bmcToken');
              if (bmcTokenParam) {
                setPreferredBmcShareToken(bmcTokenParam);
              }
            }
          } else if (
            viewParam === 'ask_startup' ||
            viewParam === 'ask_my_startup' ||
            moduleParam === 'ask_startup'
          ) {
            resolvedDashboard = false;
            resolvedAskStartup = true;
            const queryParam = searchParams.get('q');
            if (queryParam) {
              setAskStartupInitialPrompt(queryParam);
            }
          } else if (
            (viewParam === 'grant_center' ||
              viewParam === 'grant-center' ||
              viewParam === 'grants_apply' ||
              moduleParam === 'grant_center') &&
            isGrantCheckerSupportedForCountry(activePlan.hqCountryCode)
          ) {
            resolvedDashboard = false;
            resolvedGrantCenter = true;
          } else if (
            viewParam === 'business_plan_studio' ||
            viewParam === 'bp_studio' ||
            moduleParam === 'business_plan_studio'
          ) {
            resolvedDashboard = false;
            resolvedBpStudio = true;
          } else if (
            viewParam === 'master_doc' ||
            moduleParam === 'master_doc'
          ) {
            resolvedDashboard = false;
            resolvedMasterDoc = true;
          } else if (moduleParam) {
            const fromParam = resolveModuleFromParam(moduleParam);
            if (fromParam) {
              resolvedDashboard = false;
              resolvedInitialMod = fromParam;
              const boostReturn =
                searchParams.get('boost_success') === 'true' ||
                searchParams.get('boost_canceled') === 'true';
              const stepParam = searchParams.get('step');
              if (boostReturn && fromParam === 'MOD_C_SURVEYS_FEEDBACK') {
                setFocusStepByModule((prev) => ({
                  ...prev,
                  MOD_C_SURVEYS_FEEDBACK: 4,
                }));
              } else if (stepParam) {
                const parsedStep = parseInt(stepParam, 10);
                if (!isNaN(parsedStep) && parsedStep > 0) {
                  setModuleNavTarget({ step: parsedStep });
                  setFocusStepByModule((prev) => ({
                    ...prev,
                    [fromParam]: parsedStep - 1,
                  }));
                  if (fromParam === 'MOD_A_IDEATION') {
                    setOpenStep(parsedStep);
                  }
                }
              }
            }
          }

          if (!resolvedInitialMod) {
            const storedModule =
              localStorage.getItem(`spf_active_module_${activePlan.id}`) ||
              localStorage.getItem('spf_last_active_module');
            const fromStorage = resolveModuleFromParam(storedModule);
            if (fromStorage) {
              resolvedInitialMod = fromStorage;
            }
          }
        }

        if (!resolvedInitialMod) {
          resolvedInitialMod =
            resolveModuleFromStep(activePlan.currentModuleStep) ||
            'MOD_A_IDEATION';
        }

        setActiveModule(resolvedInitialMod);

        if (resolvedDashboard) {
          setIsDashboardOpen(true);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamCanvasOpen(false);
          setIsTeamInvitesOpen(false);
        } else if (resolvedTeamInvites) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamCanvasOpen(false);
          setIsTeamInvitesOpen(true);
        } else if (resolvedTeamCanvas) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamCanvasOpen(true);
          setIsTeamInvitesOpen(false);
        } else if (resolvedAskStartup) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(true);
          setIsTeamInvitesOpen(false);
        } else if (resolvedGrantCenter) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(true);
          setIsAskStartupOpen(false);
          setIsTeamInvitesOpen(false);
        } else if (resolvedBpStudio) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(true);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamInvitesOpen(false);
        } else if (resolvedMasterDoc) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(true);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamInvitesOpen(false);
        } else {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setIsAskStartupOpen(false);
          setIsTeamInvitesOpen(false);
        }

        hasHydratedLocationRef.current = true;
        setHasHydratedLocation(true);
      }
    }

    const hasLocalSession = hasActiveBmuSession();
    if (!hasLocalSession) {
      // First attempt hydration from Cloud SQL session cookie (e.g. after Google OAuth or fresh browser)
      getCurrentCloudSessionAction()
        .then((res) => {
          setCloudDbConnected(res.dbConnected);
          if (res.authenticated && res.session) {
            saveBmuSession(res.session);
            applySessionToWorkspace(res.session);
          } else {
            router.replace('/login');
          }
        })
        .catch(() => {
          router.replace('/login');
        });
      return;
    }

    const loaded = loadBmuSession();
    applySessionToWorkspace(loaded);

    getCurrentCloudSessionAction()
      .then((res) => {
        setCloudDbConnected(res.dbConnected);
        if (res.authenticated && res.session) {
          let resolvedMergedActivePlan: ActiveStartupPlan | undefined;

          setSession((prev) => {
            const getItemSavedTs = (val?: unknown): number => {
              if (!val || typeof val !== 'object') return 0;
              const rec = val as Record<string, unknown>;
              const iso =
                (typeof rec.lastSavedAt === 'string' && rec.lastSavedAt) ||
                (typeof rec.updatedAt === 'string' && rec.updatedAt) ||
                (typeof rec.lastAuditedAt === 'string' && rec.lastAuditedAt) ||
                undefined;
              if (!iso) return 0;
              const ts = Date.parse(iso);
              return Number.isNaN(ts) ? 0 : ts;
            };

            const pickNewerBySavedAt = <T,>(
              localVal?: T,
              dbVal?: T
            ): T | undefined => {
              if (localVal && !dbVal) return localVal;
              if (!localVal && dbVal) return dbVal;
              if (!localVal && !dbVal) return undefined;
              const localTs = getItemSavedTs(localVal);
              const dbTs = getItemSavedTs(dbVal);
              return localTs > dbTs ? localVal : dbVal;
            };

            const cloudEmail = res.session!.user.email.trim().toLowerCase();
            const localSourcePlans =
              prev.user.email?.trim().toLowerCase() === cloudEmail
                ? prev.plans
                : loadBmuSessionForEmail(cloudEmail)?.plans || [];

            const mergedPlans = res.session!.plans.map((dbPlan) => {
              const localPlan =
                localSourcePlans.find((lp) => lp.id === dbPlan.id) ||
                (localSourcePlans.length === 1 &&
                (localSourcePlans[0].id === 'plan-default' ||
                  localSourcePlans[0].id === 'plan-greencart-1')
                  ? localSourcePlans[0]
                  : localSourcePlans.find(
                      (lp) =>
                        lp.id === 'plan-default' ||
                        lp.id === 'plan-greencart-1'
                    ));
              if (!localPlan) return dbPlan;

              // Merge moduleCData surveys & responses by publicSlug so neither local nor cloud loses questions or responses
              const dbSurveys = dbPlan.moduleCData?.surveys || [];
              const localSurveys = localPlan.moduleCData?.surveys || [];
              const surveyBySlug = new Map<string, SavedValidationSurvey>();

              for (const s of localSurveys) {
                const key = s.publicSlug || s.id;
                surveyBySlug.set(key, {
                  ...s,
                  responses: deduplicateSurveyResponses(s.responses || []),
                });
              }
              for (const dbS of dbSurveys) {
                const key = dbS.publicSlug || dbS.id;
                const existing = surveyBySlug.get(key);
                if (!existing) {
                  surveyBySlug.set(key, {
                    ...dbS,
                    responses: deduplicateSurveyResponses(dbS.responses || []),
                  });
                } else {
                  const mergedResponses = deduplicateSurveyResponses([
                    ...(dbS.responses || []),
                    ...(existing.responses || []),
                  ]);
                  surveyBySlug.set(key, {
                    ...existing,
                    ...dbS,
                    questions:
                      dbS.questions && dbS.questions.length > 0
                        ? dbS.questions
                        : existing.questions || [],
                    responses: mergedResponses,
                    aiInsightsSummary:
                      dbS.aiInsightsSummary || existing.aiInsightsSummary,
                  });
                }
              }

              const combinedSurveys = Array.from(surveyBySlug.values());
              const hasNonEmpty = combinedSurveys.some(
                (s) => s.questions.length > 0 || s.responses.length > 0
              );
              const cleanedSurveys = hasNonEmpty
                ? combinedSurveys.filter(
                    (s, idx) =>
                      s.questions.length > 0 ||
                      s.responses.length > 0 ||
                      idx === combinedSurveys.length - 1
                  )
                : combinedSurveys.slice(0, 1);

              const mergedModuleBData =
                localPlan.moduleBData || dbPlan.moduleBData
                  ? {
                      ...(dbPlan.moduleBData || {}),
                      ...(localPlan.moduleBData || {}),
                      beachhead: pickNewerBySavedAt(
                        localPlan.moduleBData?.beachhead,
                        dbPlan.moduleBData?.beachhead
                      ),
                      competitorsAndStatusQuo: pickNewerBySavedAt(
                        localPlan.moduleBData?.competitorsAndStatusQuo,
                        dbPlan.moduleBData?.competitorsAndStatusQuo
                      ),
                      marketSizing: pickNewerBySavedAt(
                        localPlan.moduleBData?.marketSizing,
                        dbPlan.moduleBData?.marketSizing
                      ),
                      competitiveWedge: pickNewerBySavedAt(
                        localPlan.moduleBData?.competitiveWedge,
                        dbPlan.moduleBData?.competitiveWedge
                      ),
                      thingsToConsider:
                        dbPlan.moduleBData?.thingsToConsider ||
                        localPlan.moduleBData?.thingsToConsider,
                    }
                  : undefined;

              const mergedModuleDData =
                localPlan.moduleDData || dbPlan.moduleDData
                  ? {
                      ...(dbPlan.moduleDData || {}),
                      ...(localPlan.moduleDData || {}),
                      productVehicle: pickNewerBySavedAt(
                        localPlan.moduleDData?.productVehicle,
                        dbPlan.moduleDData?.productVehicle
                      ),
                      channelMatrix: pickNewerBySavedAt(
                        localPlan.moduleDData?.channelMatrix,
                        dbPlan.moduleDData?.channelMatrix
                      ),
                      scopeFilter: pickNewerBySavedAt(
                        localPlan.moduleDData?.scopeFilter,
                        dbPlan.moduleDData?.scopeFilter
                      ),
                      buildVsBuy: pickNewerBySavedAt(
                        localPlan.moduleDData?.buildVsBuy,
                        dbPlan.moduleDData?.buildVsBuy
                      ),
                      workPackagesAndFlow: pickNewerBySavedAt(
                        localPlan.moduleDData?.workPackagesAndFlow,
                        dbPlan.moduleDData?.workPackagesAndFlow
                      ),
                      blindSpotAudit: pickNewerBySavedAt(
                        localPlan.moduleDData?.blindSpotAudit,
                        dbPlan.moduleDData?.blindSpotAudit
                      ),
                      thingsToConsider:
                        dbPlan.moduleDData?.thingsToConsider ||
                        localPlan.moduleDData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleDData,
                          dbPlan.moduleDData
                        )?.lastSavedAt ||
                        localPlan.moduleDData?.lastSavedAt ||
                        dbPlan.moduleDData?.lastSavedAt,
                    }
                  : undefined;

              const mergedModuleEData =
                localPlan.moduleEData || dbPlan.moduleEData
                  ? {
                      ...(dbPlan.moduleEData || {}),
                      ...(localPlan.moduleEData || {}),
                      operationsBlueprint: pickNewerBySavedAt(
                        localPlan.moduleEData?.operationsBlueprint,
                        dbPlan.moduleEData?.operationsBlueprint
                      ),
                      premisesAndEquipment: pickNewerBySavedAt(
                        localPlan.moduleEData?.premisesAndEquipment,
                        dbPlan.moduleEData?.premisesAndEquipment
                      ),
                      riskRegister: pickNewerBySavedAt(
                        localPlan.moduleEData?.riskRegister,
                        dbPlan.moduleEData?.riskRegister
                      ),
                      supportReturnsAndQc: pickNewerBySavedAt(
                        localPlan.moduleEData?.supportReturnsAndQc,
                        dbPlan.moduleEData?.supportReturnsAndQc
                      ),
                      permitsAndInsurance: pickNewerBySavedAt(
                        localPlan.moduleEData?.permitsAndInsurance,
                        dbPlan.moduleEData?.permitsAndInsurance
                      ),
                      blindSpotAudit: pickNewerBySavedAt(
                        localPlan.moduleEData?.blindSpotAudit,
                        dbPlan.moduleEData?.blindSpotAudit
                      ),
                      thingsToConsider:
                        dbPlan.moduleEData?.thingsToConsider ||
                        localPlan.moduleEData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleEData,
                          dbPlan.moduleEData
                        )?.lastSavedAt ||
                        localPlan.moduleEData?.lastSavedAt ||
                        dbPlan.moduleEData?.lastSavedAt,
                    }
                  : undefined;

              const mergedModuleFData =
                localPlan.moduleFData || dbPlan.moduleFData
                  ? {
                      ...(dbPlan.moduleFData || {}),
                      ...(localPlan.moduleFData || {}),
                      promoterProfiles: pickNewerBySavedAt(
                        localPlan.moduleFData?.promoterProfiles,
                        dbPlan.moduleFData?.promoterProfiles
                      ),
                      step2RoleMatrixData: pickNewerBySavedAt(
                        localPlan.moduleFData?.step2RoleMatrixData,
                        dbPlan.moduleFData?.step2RoleMatrixData
                      ),
                      step3SurvivalBudgetData: pickNewerBySavedAt(
                        localPlan.moduleFData?.step3SurvivalBudgetData,
                        dbPlan.moduleFData?.step3SurvivalBudgetData
                      ),
                      step4AlignmentData: pickNewerBySavedAt(
                        localPlan.moduleFData?.step4AlignmentData,
                        dbPlan.moduleFData?.step4AlignmentData
                      ),
                      equitySplitData: pickNewerBySavedAt(
                        localPlan.moduleFData?.equitySplitData,
                        dbPlan.moduleFData?.equitySplitData
                      ),
                      step5HiringPlanData: pickNewerBySavedAt(
                        localPlan.moduleFData?.step5HiringPlanData,
                        dbPlan.moduleFData?.step5HiringPlanData
                      ),
                      step6BlindSpotAuditData: pickNewerBySavedAt(
                        localPlan.moduleFData?.step6BlindSpotAuditData,
                        dbPlan.moduleFData?.step6BlindSpotAuditData
                      ),
                      completionPercentage:
                        localPlan.moduleFData?.completionPercentage ??
                        dbPlan.moduleFData?.completionPercentage,
                      thingsToConsider:
                        dbPlan.moduleFData?.thingsToConsider ||
                        localPlan.moduleFData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleFData,
                          dbPlan.moduleFData
                        )?.lastSavedAt ||
                        localPlan.moduleFData?.lastSavedAt ||
                        dbPlan.moduleFData?.lastSavedAt,
                    }
                  : undefined;

              const mergedModuleHData =
                localPlan.moduleHData || dbPlan.moduleHData
                  ? {
                      ...(dbPlan.moduleHData || {}),
                      ...(localPlan.moduleHData || {}),
                      step1RevenueModel: pickNewerBySavedAt(
                        localPlan.moduleHData?.step1RevenueModel,
                        dbPlan.moduleHData?.step1RevenueModel
                      ),
                      step2PricingTiers: pickNewerBySavedAt(
                        localPlan.moduleHData?.step2PricingTiers,
                        dbPlan.moduleHData?.step2PricingTiers
                      ),
                      step3BreakevenCalculator: pickNewerBySavedAt(
                        localPlan.moduleHData?.step3BreakevenCalculator,
                        dbPlan.moduleHData?.step3BreakevenCalculator
                      ),
                      step4SalesAssumptions: pickNewerBySavedAt(
                        localPlan.moduleHData?.step4SalesAssumptions,
                        dbPlan.moduleHData?.step4SalesAssumptions
                      ),
                      step5RevenueBrief: pickNewerBySavedAt(
                        localPlan.moduleHData?.step5RevenueBrief,
                        dbPlan.moduleHData?.step5RevenueBrief
                      ),
                      completionPercentage:
                        localPlan.moduleHData?.completionPercentage ??
                        dbPlan.moduleHData?.completionPercentage,
                      thingsToConsider:
                        dbPlan.moduleHData?.thingsToConsider ||
                        localPlan.moduleHData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleHData,
                          dbPlan.moduleHData
                        )?.lastSavedAt ||
                        localPlan.moduleHData?.lastSavedAt ||
                        dbPlan.moduleHData?.lastSavedAt,
                    }
                  : undefined;

              const primaryModuleGData = pickNewerBySavedAt(
                localPlan.moduleGData,
                dbPlan.moduleGData
              );
              const mergedModuleGData = primaryModuleGData
                ? {
                    ...primaryModuleGData,
                    step1: {
                      ...(primaryModuleGData.step1 || {}),
                      incorporationOrder:
                        primaryModuleGData.step1?.incorporationOrder ||
                        dbPlan.moduleGData?.step1?.incorporationOrder ||
                        localPlan.moduleGData?.step1?.incorporationOrder ||
                        null,
                    },
                    completionPercentage:
                      localPlan.moduleGData?.completionPercentage ??
                      dbPlan.moduleGData?.completionPercentage,
                    thingsToConsider:
                      dbPlan.moduleGData?.thingsToConsider ||
                      localPlan.moduleGData?.thingsToConsider,
                    lastSavedAt:
                      primaryModuleGData.lastSavedAt ||
                      localPlan.moduleGData?.lastSavedAt ||
                      dbPlan.moduleGData?.lastSavedAt,
                  }
                : undefined;

              const mergedModuleIData =
                localPlan.moduleIData || dbPlan.moduleIData
                  ? {
                      ...(dbPlan.moduleIData || {}),
                      ...(localPlan.moduleIData || {}),
                      step1Positioning: pickNewerBySavedAt(
                        localPlan.moduleIData?.step1Positioning,
                        dbPlan.moduleIData?.step1Positioning
                      ),
                      step2FourPs: pickNewerBySavedAt(
                        localPlan.moduleIData?.step2FourPs,
                        dbPlan.moduleIData?.step2FourPs
                      ),
                      step3First10: pickNewerBySavedAt(
                        localPlan.moduleIData?.step3First10,
                        dbPlan.moduleIData?.step3First10
                      ),
                      step4Budget: pickNewerBySavedAt(
                        localPlan.moduleIData?.step4Budget,
                        dbPlan.moduleIData?.step4Budget
                      ),
                      step5MarketingBrief: pickNewerBySavedAt(
                        localPlan.moduleIData?.step5MarketingBrief,
                        dbPlan.moduleIData?.step5MarketingBrief
                      ),
                      completionPercentage:
                        localPlan.moduleIData?.completionPercentage ??
                        dbPlan.moduleIData?.completionPercentage,
                      thingsToConsider:
                        dbPlan.moduleIData?.thingsToConsider ||
                        localPlan.moduleIData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleIData,
                          dbPlan.moduleIData
                        )?.lastSavedAt ||
                        localPlan.moduleIData?.lastSavedAt ||
                        dbPlan.moduleIData?.lastSavedAt,
                    }
                  : undefined;

              const mergedModuleJData =
                localPlan.moduleJData || dbPlan.moduleJData
                  ? {
                      ...(dbPlan.moduleJData || {}),
                      ...(localPlan.moduleJData || {}),
                      step1OverheadsTax: pickNewerBySavedAt(
                        localPlan.moduleJData?.step1OverheadsTax,
                        dbPlan.moduleJData?.step1OverheadsTax
                      ),
                      step2WorkingCapital: pickNewerBySavedAt(
                        localPlan.moduleJData?.step2WorkingCapital,
                        dbPlan.moduleJData?.step2WorkingCapital
                      ),
                      step3CashflowGap: pickNewerBySavedAt(
                        localPlan.moduleJData?.step3CashflowGap,
                        dbPlan.moduleJData?.step3CashflowGap
                      ),
                      step4Statements: pickNewerBySavedAt(
                        localPlan.moduleJData?.step4Statements,
                        dbPlan.moduleJData?.step4Statements
                      ),
                      step5FinanceBrief: pickNewerBySavedAt(
                        localPlan.moduleJData?.step5FinanceBrief,
                        dbPlan.moduleJData?.step5FinanceBrief
                      ),
                      completionPercentage:
                        localPlan.moduleJData?.completionPercentage ??
                        dbPlan.moduleJData?.completionPercentage,
                      thingsToConsider:
                        dbPlan.moduleJData?.thingsToConsider ||
                        localPlan.moduleJData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleJData,
                          dbPlan.moduleJData
                        )?.lastSavedAt ||
                        localPlan.moduleJData?.lastSavedAt ||
                        dbPlan.moduleJData?.lastSavedAt,
                    }
                  : undefined;

              const mergedModuleKData =
                localPlan.moduleKData || dbPlan.moduleKData
                  ? {
                      ...(dbPlan.moduleKData || {}),
                      ...(localPlan.moduleKData || {}),
                      step1Audit: pickNewerBySavedAt(
                        localPlan.moduleKData?.step1Audit,
                        dbPlan.moduleKData?.step1Audit
                      ),
                      step2CapitalStack: pickNewerBySavedAt(
                        localPlan.moduleKData?.step2CapitalStack,
                        dbPlan.moduleKData?.step2CapitalStack
                      ),
                      step3ReimbursementBridge: pickNewerBySavedAt(
                        localPlan.moduleKData?.step3ReimbursementBridge,
                        dbPlan.moduleKData?.step3ReimbursementBridge
                      ),
                      step4TaxRelief: pickNewerBySavedAt(
                        localPlan.moduleKData?.step4TaxRelief,
                        dbPlan.moduleKData?.step4TaxRelief
                      ),
                      step5FundingBrief: pickNewerBySavedAt(
                        localPlan.moduleKData?.step5FundingBrief,
                        dbPlan.moduleKData?.step5FundingBrief
                      ),
                      completionPercentage:
                        localPlan.moduleKData?.completionPercentage ??
                        dbPlan.moduleKData?.completionPercentage,
                      thingsToConsider:
                        dbPlan.moduleKData?.thingsToConsider ||
                        localPlan.moduleKData?.thingsToConsider,
                      lastSavedAt:
                        pickNewerBySavedAt(
                          localPlan.moduleKData,
                          dbPlan.moduleKData
                        )?.lastSavedAt ||
                        localPlan.moduleKData?.lastSavedAt ||
                        dbPlan.moduleKData?.lastSavedAt,
                    }
                  : undefined;

              const localModL = localPlan.moduleLData;
              const dbModL = dbPlan.moduleLData;

              // Merge versions by ID: preserve all versions created locally or in the cloud
              const versionsById = new Map<string, BusinessPlanVersionItem>();
              for (const v of dbModL?.versions || []) {
                if (v?.id) versionsById.set(v.id, v);
              }
              for (const v of localModL?.versions || []) {
                if (v?.id) {
                  const existing = versionsById.get(v.id);
                  if (!existing) {
                    versionsById.set(v.id, v);
                  } else {
                    const localTs = v.lastEditedAt ? new Date(v.lastEditedAt).getTime() : 0;
                    const dbTs = existing.lastEditedAt ? new Date(existing.lastEditedAt).getTime() : 0;
                    const localHasSections = Array.isArray(v.sections) && v.sections.length > 0;
                    const dbHasSections = Array.isArray(existing.sections) && existing.sections.length > 0;
                    if (localHasSections && !dbHasSections) {
                      versionsById.set(v.id, v);
                    } else if (!localHasSections && dbHasSections) {
                      versionsById.set(v.id, existing);
                    } else {
                      versionsById.set(v.id, localTs > dbTs ? v : existing);
                    }
                  }
                }
              }

              const fallbackCompilerSections =
                Array.isArray(localModL?.step3Compiler?.sections) && (localModL?.step3Compiler?.sections.length ?? 0) > 0
                  ? localModL.step3Compiler.sections
                  : Array.isArray(dbModL?.step3Compiler?.sections) && (dbModL?.step3Compiler?.sections.length ?? 0) > 0
                    ? dbModL.step3Compiler.sections
                    : undefined;

              const mergedVersions = Array.from(versionsById.values()).map((v) => {
                if (Array.isArray(v.sections) && v.sections.length > 0) return v;
                if (
                  fallbackCompilerSections &&
                  (v.isPrimary || v.id === (localModL?.activeVersionId || dbModL?.activeVersionId))
                ) {
                  return { ...v, sections: fallbackCompilerSections };
                }
                return v;
              });

              const mergedModuleLData: SavedModuleLData | undefined = (localModL || dbModL)
                ? {
                    ...(dbModL || {}),
                    ...(localModL || {}),
                    step1Mode: pickNewerBySavedAt(
                      localModL?.step1Mode,
                      dbModL?.step1Mode
                    ),
                    step2Audit: pickNewerBySavedAt(
                      localModL?.step2Audit,
                      dbModL?.step2Audit
                    ),
                    step3Compiler: pickNewerBySavedAt(
                      localModL?.step3Compiler,
                      dbModL?.step3Compiler
                    ),
                    step4Appendices: pickNewerBySavedAt(
                      localModL?.step4Appendices,
                      dbModL?.step4Appendices
                    ),
                    step5DossierBrief: pickNewerBySavedAt(
                      localModL?.step5DossierBrief,
                      dbModL?.step5DossierBrief
                    ),
                    versions:
                      mergedVersions.length > 0
                        ? mergedVersions
                        : localModL?.versions || dbModL?.versions,
                    activeVersionId:
                      localModL?.activeVersionId ||
                      dbModL?.activeVersionId ||
                      mergedVersions[0]?.id,
                    completionPercentage:
                      localModL?.completionPercentage ?? dbModL?.completionPercentage,
                    thingsToConsider:
                      dbModL?.thingsToConsider || localModL?.thingsToConsider,
                    lastSavedAt:
                      pickNewerBySavedAt(localModL, dbModL)?.lastSavedAt ||
                      localModL?.lastSavedAt ||
                      dbModL?.lastSavedAt,
                  }
                : undefined;

              const resolvedCurrentStep =
                localPlan.currentModuleStep === 'BUSINESS_PLAN_STUDIO'
                  ? 'BUSINESS_PLAN_STUDIO'
                  : localPlan.currentModuleStep?.startsWith('MOD_L') &&
                    !dbPlan.currentModuleStep?.startsWith('MOD_L')
                  ? localPlan.currentModuleStep
                  : localPlan.currentModuleStep?.startsWith('MOD_I') &&
                    !dbPlan.currentModuleStep?.startsWith('MOD_I')
                  ? localPlan.currentModuleStep
                  : localPlan.currentModuleStep?.startsWith('MOD_H') &&
                    !dbPlan.currentModuleStep?.startsWith('MOD_H')
                  ? localPlan.currentModuleStep
                  : localPlan.currentModuleStep?.startsWith('MOD_G') &&
                    !dbPlan.currentModuleStep?.startsWith('MOD_G')
                  ? localPlan.currentModuleStep
                  : localPlan.currentModuleStep?.startsWith('MOD_F') &&
                    !dbPlan.currentModuleStep?.startsWith('MOD_F')
                  ? localPlan.currentModuleStep
                  : localPlan.currentModuleStep?.startsWith('MOD_E') &&
                      !dbPlan.currentModuleStep?.startsWith('MOD_E')
                    ? localPlan.currentModuleStep
                    : localPlan.currentModuleStep?.startsWith('MOD_D') &&
                        !dbPlan.currentModuleStep?.startsWith('MOD_D')
                      ? localPlan.currentModuleStep
                      : dbPlan.currentModuleStep || localPlan.currentModuleStep;

              const localRootTs = localPlan.updatedAtIso
                ? Date.parse(localPlan.updatedAtIso) || 0
                : 0;
              const dbRootTs = dbPlan.updatedAtIso
                ? Date.parse(dbPlan.updatedAtIso) || 0
                : 0;
              const preferLocalRoot = localRootTs > dbRootTs;
              const rootBase = preferLocalRoot
                ? { ...dbPlan, ...localPlan }
                : { ...localPlan, ...dbPlan };

              return {
                ...rootBase,
                currentModuleStep: resolvedCurrentStep,
                moduleBData: mergedModuleBData,
                moduleCData:
                  cleanedSurveys.length > 0
                    ? {
                        ...(dbPlan.moduleCData || {}),
                        ...(localPlan.moduleCData || {}),
                        surveys: cleanedSurveys,
                        activeSurveyId:
                          dbPlan.moduleCData?.activeSurveyId ||
                          localPlan.moduleCData?.activeSurveyId ||
                          cleanedSurveys[0]?.id,
                      }
                    : dbPlan.moduleCData || localPlan.moduleCData,
                moduleDData: mergedModuleDData,
                moduleEData: mergedModuleEData,
                moduleFData: mergedModuleFData,
                moduleGData: mergedModuleGData,
                moduleHData: mergedModuleHData,
                moduleIData: mergedModuleIData,
                moduleJData: mergedModuleJData,
                moduleKData: mergedModuleKData,
                moduleLData: mergedModuleLData,
                masterDocumentData: pickNewerBySavedAt(
                  localPlan.masterDocumentData,
                  dbPlan.masterDocumentData
                ),
              };
            });

            // Determine the intended active plan ID without blindly resetting to the first plan
            let candidatePlanId = prev.activePlanId;
            if (typeof window !== 'undefined') {
              const urlPlanId = new URLSearchParams(window.location.search).get('planId');
              const storedPlanId = localStorage.getItem('spf_last_active_plan_id');
              if (urlPlanId && mergedPlans.some((p) => p.id === urlPlanId)) {
                candidatePlanId = urlPlanId;
              } else if (prev.activePlanId && mergedPlans.some((p) => p.id === prev.activePlanId)) {
                candidatePlanId = prev.activePlanId;
              } else if (storedPlanId && mergedPlans.some((p) => p.id === storedPlanId)) {
                candidatePlanId = storedPlanId;
              }
            }

            if (!candidatePlanId || !mergedPlans.some((p) => p.id === candidatePlanId)) {
              candidatePlanId =
                res.session?.activePlanId && mergedPlans.some((p) => p.id === res.session!.activePlanId)
                  ? res.session.activePlanId
                  : mergedPlans[0]?.id || '';
            }

            resolvedMergedActivePlan =
              mergedPlans.find((p) => p.id === candidatePlanId) ||
              mergedPlans[0];

            const safePlans =
              mergedPlans.length > 0
                ? mergedPlans
                : res.session?.plans && res.session.plans.length > 0
                  ? res.session.plans
                  : prev.plans.length > 0
                    ? prev.plans
                    : [];

            const next: BmuLocalSession = {
              ...res.session!,
              plans: safePlans,
              activePlanId: candidatePlanId || safePlans[0]?.id || '',
            };
            saveBmuSession(next);
            if (typeof window !== 'undefined' && candidatePlanId) {
              try {
                localStorage.setItem('spf_last_active_plan_id', candidatePlanId);
              } catch {}
            }
            return next;
          });

          const hydratedPlan =
            resolvedMergedActivePlan ||
            res.session.plans.find((p) => p.id === res.session?.activePlanId) ||
            res.session.plans[0];

          if (hydratedPlan && !isAnyUserEditInSessionRef.current) {
            skipModuleAAutosaveRef.current = true;
            setTimeout(() => {
              skipModuleAAutosaveRef.current = false;
            }, 0);
            setSelectedCountry(hydratedPlan.hqCountryCode);
            setBrainDumpText(hydratedPlan.brainDumpText ?? '');
            setConceptCanvas(hydratedPlan.conceptCanvas || null);
            if (hydratedPlan.founderMotivation) {
              setFounderMotivation(hydratedPlan.founderMotivation);
            }
            if (hydratedPlan.teamAndBudget) {
              setTeamAndBudget(hydratedPlan.teamAndBudget);
            }
            if (hydratedPlan.founderRealityCheck) {
              setFounderRealityCheck({
                ...hydratedPlan.founderRealityCheck,
                dealbreakers: Array.isArray(hydratedPlan.founderRealityCheck.dealbreakers)
                  ? hydratedPlan.founderRealityCheck.dealbreakers
                  : [],
              });
            }
            if (hydratedPlan.grantEligibilityCheck) {
              setGrantEligibilityCheck(hydratedPlan.grantEligibilityCheck);
            }
            setThingsToConsider(hydratedPlan.thingsToConsider || []);
            setOpenQuestions(hydratedPlan.openQuestions || []);
            setCloudHydrationEpoch((c) => c + 1);
            // Only fall back to cloud currentModuleStep if location wasn't already hydrated from URL/storage
            if (!hasHydratedLocationRef.current) {
              const cloudFromStep = resolveModuleFromStep(
                hydratedPlan.currentModuleStep
              );
              if (cloudFromStep) {
                setIsBusinessPlanStudioOpen(false);
                setIsMasterDocumentOpen(false);
                setActiveModule(cloudFromStep);
              }
            }
          }
        }
      })
      .catch(() => {
        setCloudDbConnected(false);
      });
  }, []);

  // Keep URL search params and localStorage strictly in sync with the active module and view
  useEffect(() => {
    if (!hasHydratedLocation) return;
    if (typeof window === 'undefined') return;

    const url = new URL(window.location.href);
    const activePlanId = session?.activePlanId;
    if (activePlanId) {
      url.searchParams.set('planId', activePlanId);
      try {
        localStorage.setItem('spf_last_active_plan_id', activePlanId);
      } catch {}
    }

    if (isDashboardOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('view');
      url.searchParams.delete('q');
    } else if (isTeamInvitesOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('q');
      url.searchParams.set('view', 'team_invites');
    } else if (isTeamCanvasOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('q');
      url.searchParams.set(
        'view',
        teamLabTool === 'shootout' ? 'idea_shootout' : 'team_canvas'
      );
    } else if (isAskStartupOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'ask_startup');
      if (askStartupInitialPrompt) {
        url.searchParams.set('q', askStartupInitialPrompt);
      } else {
        url.searchParams.delete('q');
      }
    } else if (isGrantCenterOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('q');
      url.searchParams.set('view', 'grant_center');
    } else if (isBusinessPlanStudioOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('q');
      url.searchParams.set('view', 'business_plan_studio');
    } else if (isMasterDocumentOpen) {
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('q');
      url.searchParams.set('view', 'master_doc');
    } else {
      url.searchParams.delete('view');
      url.searchParams.delete('q');
      url.searchParams.set('module', activeModule);
      const focusIdx = focusStepByModule[activeModule];
      if (typeof focusIdx === 'number' && focusIdx >= 0) {
        url.searchParams.set('step', String(focusIdx + 1));
      } else if (activeModule === 'MOD_A_IDEATION' && typeof openStep === 'number' && openStep > 0) {
        url.searchParams.set('step', String(openStep));
      } else if (moduleNavTarget?.step && moduleNavTarget.step > 0) {
        url.searchParams.set('step', String(moduleNavTarget.step));
      } else {
        url.searchParams.delete('step');
      }
    }

    if (url.search !== window.location.search) {
      window.history.replaceState(null, '', url.toString());
    }

    try {
      const activePlanId = session?.activePlanId;
      if (isDashboardOpen) {
        localStorage.setItem('spf_last_active_view', 'dashboard');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'dashboard');
        }
      } else if (isTeamInvitesOpen) {
        localStorage.setItem('spf_last_active_view', 'team_invites');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'team_invites');
        }
      } else if (isTeamCanvasOpen) {
        localStorage.setItem('spf_last_active_view', 'team_canvas');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'team_canvas');
        }
      } else if (isAskStartupOpen) {
        localStorage.setItem('spf_last_active_view', 'ask_startup');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'ask_startup');
        }
      } else if (isGrantCenterOpen) {
        localStorage.setItem('spf_last_active_view', 'grant_center');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'grant_center');
        }
      } else if (isBusinessPlanStudioOpen) {
        localStorage.setItem('spf_last_active_view', 'business_plan_studio');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'business_plan_studio');
        }
      } else if (isMasterDocumentOpen) {
        localStorage.setItem('spf_last_active_view', 'master_doc');
        if (activePlanId) {
          localStorage.setItem(`spf_active_view_${activePlanId}`, 'master_doc');
        }
      } else {
        localStorage.removeItem('spf_last_active_view');
        localStorage.setItem('spf_last_active_module', activeModule);
        if (activePlanId) {
          localStorage.removeItem(`spf_active_view_${activePlanId}`);
          localStorage.setItem(
            `spf_active_module_${activePlanId}`,
            activeModule
          );
        }
      }
    } catch {
      // Storage quota / private mode fallback
    }
  }, [
    hasHydratedLocation,
    isDashboardOpen,
    activeModule,
    openStep,
    moduleNavTarget,
    isMasterDocumentOpen,
    isBusinessPlanStudioOpen,
    isGrantCenterOpen,
    isAskStartupOpen,
    isTeamCanvasOpen,
    isTeamInvitesOpen,
    teamLabTool,
    askStartupInitialPrompt,
    session?.activePlanId,
  ]);

  function handleSelectPlan(planId: string, pushHistory = true) {
    const currentSession = sessionRef.current || session;
    const found =
      currentSession.plans.find((p) => p.id === planId) ||
      session.plans.find((p) => p.id === planId);
    if (!found) return;

    const updated: BmuLocalSession = {
      ...currentSession,
      activePlanId: found.id,
    };
    setSession(updated);
    saveBmuSession(updated);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('spf_last_active_plan_id', found.id);
      } catch {}
    }

    // Persist active plan to user profile in Cloud SQL
    setActivePlanServerAction(found.id).catch(() => {});

    skipModuleAAutosaveRef.current = true;
    setTimeout(() => {
      skipModuleAAutosaveRef.current = false;
    }, 0);
    setSelectedCountry(found.hqCountryCode);
    setBrainDumpText(found.brainDumpText ?? '');
    setConceptCanvas(found.conceptCanvas || null);
    setFounderMotivation(
      found.founderMotivation || {
        primaryMotivation: 'LEAVE_JOB',
        weeklyHoursAvailable: '15_TO_25_HRS',
        twelveMonthSuccessVision: '',
      }
    );
    setTeamAndBudget(
      found.teamAndBudget || {
        teamStructureType:
          session.user.teamStructure === 'CO_FOUNDERS'
            ? 'COFOUNDER_TEAM'
            : session.user.teamStructure === 'LOOKING_FOR_COFOUNDER'
              ? 'SEEKING_COFOUNDER'
              : 'SOLO_FOUNDER',
        skillCoverage: 'BUILD_IN_HOUSE',
        startingBudgetBracket: '1K_TO_5K',
        teamAndFundingNotes: '',
      }
    );
    setFounderRealityCheck(
      found.founderRealityCheck
        ? {
            ...found.founderRealityCheck,
            dealbreakers: Array.isArray(found.founderRealityCheck.dealbreakers)
              ? found.founderRealityCheck.dealbreakers
              : ['NO_PHYSICAL_PREMISES'],
          }
        : {
            industryConnection: 'WARM_CONNECTIONS',
            personalIncomeUrgency: 'MEDIUM_6_TO_12M',
            dealbreakers: ['NO_PHYSICAL_PREMISES'],
            growthTradeoff: 'NON_DILUTIVE_GRANTS',
            biggestWorryPreset: 'FINDING_FIRST_10',
            biggestWorryNotes: '',
          }
    );
    setGrantEligibilityCheck(
      found.grantEligibilityCheck ||
        getDefaultGrantEligibilityCheck({
          hqCountryCode: found.hqCountryCode,
          industryCategory: found.industryCategory,
          exportPotential: found.exportPotential,
        })
    );
    if (!isGrantCheckerSupportedForCountry(found.hqCountryCode) && openStep === 8) {
      setOpenStep(7);
    }
    setThingsToConsider(found.thingsToConsider || []);
    setOpenQuestions(found.openQuestions || []);
    setPlanDropdownOpen(false);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('planId', found.id);

      // Only determine view from storage or step if user explicitly switched plan (pushHistory = true)
      if (pushHistory) {
        const storedPlanView = localStorage.getItem(`spf_active_view_${found.id}`);
        if (storedPlanView === 'master_doc') {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(true);
          setIsGrantCenterOpen(false);
          url.searchParams.delete('module');
          url.searchParams.delete('step');
          url.searchParams.set('view', 'master_doc');
        } else if (
          (storedPlanView === 'grant_center' ||
            storedPlanView === 'grants_apply') &&
          isGrantCheckerSupportedForCountry(found.hqCountryCode)
        ) {
          setIsDashboardOpen(false);
          setIsGrantCenterOpen(true);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          url.searchParams.delete('module');
          url.searchParams.delete('step');
          url.searchParams.set('view', 'grant_center');
        } else if (
          storedPlanView === 'business_plan_studio' ||
          storedPlanView === 'bp_studio'
        ) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(true);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          url.searchParams.delete('module');
          url.searchParams.delete('step');
          url.searchParams.set('view', 'business_plan_studio');
        } else if (storedPlanView === 'dashboard') {
          setIsDashboardOpen(true);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          url.searchParams.delete('module');
          url.searchParams.delete('step');
          url.searchParams.delete('view');
        } else {
          const storedPlanModule = localStorage.getItem(`spf_active_module_${found.id}`);
          const resolvedStored = resolveModuleFromParam(storedPlanModule);
          if (resolvedStored) {
            setIsDashboardOpen(false);
            setIsBusinessPlanStudioOpen(false);
            setIsMasterDocumentOpen(false);
            setIsGrantCenterOpen(false);
            setActiveModule(resolvedStored);
            url.searchParams.delete('view');
            url.searchParams.set('module', resolvedStored);
          } else {
            const fromStep = resolveModuleFromStep(found.currentModuleStep);
            if (fromStep) {
              setIsDashboardOpen(false);
              setIsBusinessPlanStudioOpen(false);
              setIsMasterDocumentOpen(false);
              setIsGrantCenterOpen(false);
              setActiveModule(fromStep);
              url.searchParams.delete('view');
              url.searchParams.set('module', fromStep);
            }
          }
        }
        window.history.pushState(null, '', url.toString());
      } else {
        window.history.replaceState(null, '', url.toString());
      }
    }
  }

  // Handle browser Back / Forward navigation smoothly with step restoration
  useEffect(() => {
    const handlePopState = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const planIdParam = searchParams.get('planId');
      const viewParam = searchParams.get('view');
      const moduleParam = searchParams.get('module');
      const stepParam = searchParams.get('step');
      const parsedStep = stepParam ? parseInt(stepParam, 10) : undefined;
      const validStep = parsedStep && !isNaN(parsedStep) && parsedStep > 0 ? parsedStep : undefined;

      // 1. If planId in URL differs from current activePlanId, switch plan state without pushing new history
      if (planIdParam && planIdParam !== sessionRef.current?.activePlanId) {
        const matchingPlan = sessionRef.current?.plans?.find((p) => p.id === planIdParam);
        if (matchingPlan) {
          handleSelectPlan(matchingPlan.id, false);
        }
      }

      // 2. Synchronize view / module / step with the popped URL state
      const conciergePaidParam = searchParams.get('concierge_paid');
      if (conciergePaidParam === 'true') {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setActiveModule('MOD_G_LAUNCHPAD');
        setModuleNavTarget({ step: validStep || 1, highlightTarget: 'mod-g-step-1' });
      } else if (viewParam === 'dashboard') {
        setIsDashboardOpen(true);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setIsTeamInvitesOpen(false);
        setModuleNavTarget(null);
      } else if (
        viewParam === 'team_invites' ||
        viewParam === 'invites' ||
        moduleParam === 'team_invites'
      ) {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setIsAskStartupOpen(false);
        setIsTeamCanvasOpen(false);
        setIsTeamInvitesOpen(true);
        setModuleNavTarget(null);
      } else if (
        viewParam === 'team_canvas' ||
        viewParam === 'canvas' ||
        moduleParam === 'team_canvas'
      ) {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setIsAskStartupOpen(false);
        setIsTeamCanvasOpen(true);
        setModuleNavTarget(null);
      } else if (
        viewParam === 'ask_startup' ||
        viewParam === 'ask_my_startup' ||
        moduleParam === 'ask_startup'
      ) {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setIsAskStartupOpen(true);
        const qParam = searchParams.get('q');
        if (qParam) {
          setAskStartupInitialPrompt(qParam);
        }
        setModuleNavTarget(null);
      } else if (
        (viewParam === 'grant_center' ||
          viewParam === 'grant-center' ||
          viewParam === 'grants_apply' ||
          moduleParam === 'grant_center') &&
        isGrantCheckerSupportedForCountry(selectedCountry)
      ) {
        setIsDashboardOpen(false);
        setIsGrantCenterOpen(true);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setModuleNavTarget(null);
      } else if (
        viewParam === 'business_plan_studio' ||
        viewParam === 'bp_studio' ||
        moduleParam === 'business_plan_studio'
      ) {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(true);
        setIsMasterDocumentOpen(false);
        setIsGrantCenterOpen(false);
        setModuleNavTarget(null);
      } else if (
        viewParam === 'master_doc' ||
        moduleParam === 'master_doc'
      ) {
        setIsDashboardOpen(false);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(true);
        setIsGrantCenterOpen(false);
        setModuleNavTarget(null);
      } else if (moduleParam) {
        const resolved = resolveModuleFromParam(moduleParam);
        if (resolved) {
          setIsDashboardOpen(false);
          setIsBusinessPlanStudioOpen(false);
          setIsMasterDocumentOpen(false);
          setIsGrantCenterOpen(false);
          setActiveModule(resolved);
          if (validStep) {
            setModuleNavTarget({ step: validStep });
            setFocusStepByModule((prev) => ({
              ...prev,
              [resolved]: validStep - 1,
            }));
            if (resolved === 'MOD_A_IDEATION') {
              setOpenStep(validStep);
            }
          } else {
            setModuleNavTarget(null);
            setFocusStepByModule((prev) => ({ ...prev, [resolved]: 0 }));
            setOpenStep(0);
          }
        }
      } else {
        setIsDashboardOpen(true);
        setIsBusinessPlanStudioOpen(false);
        setIsMasterDocumentOpen(false);
        setModuleNavTarget(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function openProjectDashboardWithHistory() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.delete('view');
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(true);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openTeamInvitesWithHistory() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'team_invites');
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsBmcReferenceOpen(false);
    setIsTeamInvitesOpen(true);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openTeamCanvasWithHistory(
    initialTool: 'bmc' | 'shootout' = 'bmc',
    targetBmcShareToken?: string
  ) {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set(
        'view',
        initialTool === 'shootout' ? 'idea_shootout' : 'team_canvas'
      );
      if (initialTool === 'bmc' && targetBmcShareToken) {
        url.searchParams.set('bmcToken', targetBmcShareToken);
      } else if (initialTool === 'shootout') {
        url.searchParams.delete('bmcToken');
      }
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    if (initialTool === 'bmc' && targetBmcShareToken) {
      setPreferredBmcShareToken(targetBmcShareToken);
    }
    setTeamLabTool(initialTool);
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsBmcReferenceOpen(false);
    setIsTeamCanvasOpen(true);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openMasterDocumentWithHistory() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'master_doc');
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsMasterDocumentOpen(true);
    setIsBusinessPlanStudioOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openBusinessPlanStudioWithHistory() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'business_plan_studio');
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(true);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openGrantCenterWithHistory(preselectedGrant?: string) {
    if (!isGrantCheckerSupportedForCountry(selectedCountry)) {
      return;
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'grant_center');
      if (preselectedGrant) {
        url.searchParams.set('grant', preselectedGrant);
      }
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(true);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openAskStartupWithHistory(initialPrompt?: string) {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      url.searchParams.delete('step');
      url.searchParams.set('view', 'ask_startup');
      if (initialPrompt) {
        url.searchParams.set('q', initialPrompt);
      } else {
        url.searchParams.delete('q');
      }
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(true);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    if (initialPrompt !== undefined) {
      setAskStartupInitialPrompt(initialPrompt);
    }
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToModuleWithHistory(modCode: ModuleCode, stepNum?: number, highlightId?: string) {
    // If Module A has unsaved dirty changes, flush save immediately before switching
    if (
      activeModule === 'MOD_A_IDEATION' &&
      isModuleADirtyRef.current &&
      !activeEntitlement.isVaultReadonly
    ) {
      isModuleADirtyRef.current = false;
      void handleSaveCanvasEdits(undefined, { silent: true });
    }

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.set('module', modCode);
      if (stepNum && stepNum > 0) {
        url.searchParams.set('step', String(stepNum));
      } else {
        url.searchParams.delete('step');
      }
      const activeId = sessionRef.current?.activePlanId || session.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      window.history.pushState(null, '', url.toString());
    }
    setIsDashboardOpen(false);
    setIsGrantCenterOpen(false);
    setIsBusinessPlanStudioOpen(false);
    setIsMasterDocumentOpen(false);
    setIsAskStartupOpen(false);
    setIsTeamCanvasOpen(false);
    setIsTeamInvitesOpen(false);
    setMobileSidebarOpen(false);
    setActiveModule(modCode);

    const navToken = Date.now();
    if (modCode === 'MOD_A_IDEATION') {
      setOpenStep(stepNum || 0);
    }
    setModuleNavTarget(stepNum ? { step: stepNum, highlightTarget: highlightId, navToken } : null);

    // Resolve target element ID for deep-linking
    const targetElementId = highlightId || (stepNum ? (
      modCode === 'MOD_A_IDEATION'
        ? `mod-a-step-${stepNum}`
        : modCode === 'MOD_G_LAUNCHPAD'
        ? `mod-g-step-${stepNum}`
        : `module-${modCode.replace('MOD_', '').charAt(0).toLowerCase()}-step-${stepNum}`
    ) : undefined);

    if (targetElementId) {
      scrollAndHighlightElement(targetElementId);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  useEffect(() => {
    if (!isGrantCheckerSupportedForCountry(selectedCountry) && openStep === 8) {
      setOpenStep(7);
    }
    setGrantEligibilityCheck((prev) => {
      if (selectedCountry === 'IE' && prev.regionalLocationTier.startsWith('GB_')) {
        return { ...prev, regionalLocationTier: 'IE_STANDARD_50_MATCH' };
      }
      if (selectedCountry === 'GB' && prev.regionalLocationTier.startsWith('IE_')) {
        return { ...prev, regionalLocationTier: 'GB_ENGLAND_GROWTH_HUB' };
      }
      return prev;
    });
  }, [selectedCountry, openStep]);

  const currentPlan =
    session.plans.find((p) => p.id === session.activePlanId) ||
    session.plans[0] || {
      id: 'plan-default',
      title: 'My Startup Plan',
      oneLinerSummary: '',
      industryCategory: 'B2B SaaS / AI App' as const,
      hqCountryCode: selectedCountry,
      baseCurrency: 'EUR',
      targetMarketsArray: [selectedCountry],
      exportPotential: 'DOMESTIC_ONLY' as const,
      currentModuleStep: 'MOD_A_STEP_1',
      openQuestions: [],
    };

  // Defensive auto-healing: Ensure session.plans is never empty in workspace state
  useEffect(() => {
    if (session.plans.length === 0 && currentPlan) {
      setSession((prev) => {
        if (prev.plans.length > 0) return prev;
        const next = {
          ...prev,
          plans: [currentPlan],
          activePlanId: currentPlan.id,
        };
        saveBmuSession(next);
        return next;
      });
    }
  }, [session.plans.length, currentPlan]);

  // Build interactive EntitlementSnapshot from either the logged-in user's session (inheriting owner's entitlement on shared ventures) or footer simulator override
  const activeEntitlement: EntitlementSnapshot = (() => {
    if (selectedTierPreset === 'SESSION_ACTIVE') {
      return currentPlan?.ownerEntitlement ?? session.entitlement;
    }
    switch (selectedTierPreset) {
      case 'FREE_HOOK': {
        const limits = calculatePassLimits('FREE_HOOK');
        return {
          userId: session.user.id,
          planType: 'FREE_HOOK',
          stackedCodesCount: 0,
          maxStartupPlans: limits.maxStartupPlans,
          maxSeatsPerPlan: limits.maxSeatsPerPlan,
          monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
          aiCreditsUsedThisMonth: 12,
          whiteLabelExportEnabled: false,
          isVaultReadonly: false,
        };
      }
      case 'SIX_MONTH_SOLO': {
        const limits = calculatePassLimits('SIX_MONTH_SOLO');
        return {
          userId: session.user.id,
          planType: 'SIX_MONTH_SOLO',
          stackedCodesCount: 0,
          maxStartupPlans: limits.maxStartupPlans,
          maxSeatsPerPlan: limits.maxSeatsPerPlan,
          monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
          aiCreditsUsedThisMonth: 35,
          whiteLabelExportEnabled: false,
          accessExpiresAt: limits.accessExpiresAt,
          isVaultReadonly: false,
        };
      }
      case 'SIX_MONTH_COFOUNDER': {
        const limits = calculatePassLimits('SIX_MONTH_COFOUNDER');
        return {
          userId: session.user.id,
          planType: 'SIX_MONTH_COFOUNDER',
          stackedCodesCount: 0,
          maxStartupPlans: limits.maxStartupPlans,
          maxSeatsPerPlan: limits.maxSeatsPerPlan,
          monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
          aiCreditsUsedThisMonth: 60,
          whiteLabelExportEnabled: false,
          accessExpiresAt: limits.accessExpiresAt,
          isVaultReadonly: false,
        };
      }
      case 'APPSUMO_T1':
      case 'APPSUMO_T2':
      case 'APPSUMO_T3': {
        const codeCount =
          selectedTierPreset === 'APPSUMO_T1'
            ? 1
            : selectedTierPreset === 'APPSUMO_T2'
              ? 2
              : 3;
        const sumo = calculateAppSumoTierLimits(codeCount);
        return {
          userId: session.user.id,
          planType: 'APPSUMO_LTD',
          stackedCodesCount: sumo.stackedCodesCount,
          maxStartupPlans: sumo.maxStartupPlans,
          maxSeatsPerPlan: sumo.maxSeatsPerPlan,
          monthlyAiCreditsLimit: sumo.monthlyAiCreditsLimit,
          aiCreditsUsedThisMonth: 45,
          whiteLabelExportEnabled: sumo.whiteLabelExportEnabled,
          customApiKeyEncrypted: codeCount >= 3 ? 'enc_gemini_byok_active' : null,
          accessExpiresAt: null,
          isVaultReadonly: false,
        };
      }
      case 'VAULT_EXPIRED': {
        return {
          userId: session.user.id,
          planType: 'SIX_MONTH_SOLO',
          stackedCodesCount: 0,
          maxStartupPlans: 1,
          maxSeatsPerPlan: 1,
          monthlyAiCreditsLimit: 250,
          aiCreditsUsedThisMonth: 180,
          whiteLabelExportEnabled: false,
          accessExpiresAt: new Date(Date.now() - 86400 * 1000 * 10),
          isVaultReadonly: true,
        };
      }
    }
  })();

  const countryPack = getCountryRulePack(selectedCountry);
  const countryGrants = getGrantsForCountry(selectedCountry);

  const multiPlanCheck = canCreateStartupPlan(
    activeEntitlement,
    session.plans.length || 1
  );
  const coFounderCheck = canInviteCollaborator(activeEntitlement, 1);
  const aiCreditCheck = canConsumeAiCredits(activeEntitlement, 1);



  async function handleConfirmDeletePlan() {
    if (!planToDelete || isDeletingPlan) return;
    setIsDeletingPlan(true);
    setDeletePlanError(null);

    try {
      const planIdToDelete = planToDelete.id;
      // Mark as deleted in localStorage tombstones and remove from browser vault immediately
      markPlanAsDeletedInBrowserStorage(planIdToDelete);

      // Invoke server action to delete from Cloud SQL (with ownership verification)
      const res = await deleteStartupPlanAction({ planId: planIdToDelete });
      if (
        !res.ok &&
        res.error &&
        !res.error.includes('not found') &&
        !res.error.includes('DATABASE_UNAVAILABLE') &&
        !res.error.includes('UNAUTHENTICATED')
      ) {
        setDeletePlanError(res.error);
        setIsDeletingPlan(false);
        return;
      }

      // Filter out deleted plan from current session plans
      const remainingPlans = session.plans.filter((p) => p.id !== planIdToDelete);

      if (remainingPlans.length > 0) {
        // If the active plan was deleted, switch to the first remaining plan
        const nextActivePlan =
          session.activePlanId === planIdToDelete
            ? remainingPlans[0]
            : remainingPlans.find((p) => p.id === session.activePlanId) || remainingPlans[0];

        const nextSession: BmuLocalSession = {
          ...session,
          plans: remainingPlans,
          activePlanId: nextActivePlan.id,
        };
        setSession(nextSession);
        saveBmuSession(nextSession);
        handleSelectPlan(nextActivePlan.id);
      } else {
        // All plans were deleted, generate a fresh clean plan
        const freshPlan = createFreshStartupPlan(selectedCountry || 'IE');
        const nextSession: BmuLocalSession = {
          ...session,
          plans: [freshPlan],
          activePlanId: freshPlan.id,
        };
        setSession(nextSession);
        saveBmuSession(nextSession);
        handleSelectPlan(freshPlan.id);
      }

      setPlanToDelete(null);
      setPlanDropdownOpen(false);
    } catch (err: any) {
      setDeletePlanError(err?.message || 'Failed to delete plan.');
    } finally {
      setIsDeletingPlan(false);
    }
  }

  async function handleClonePlan() {
    if (isCloningPlan) return;

    if (!multiPlanCheck.allowed) {
      setPlanDropdownOpen(false);
      setPaywallModalFeature(
        'Clone & Pivot Plan (Test a B2B vs. B2C variation without losing your original plan)'
      );
      return;
    }

    if (!currentPlan) return;

    setIsCloningPlan(true);
    setClonePlanError(null);

    try {
      const pivotTitle = `${currentPlan.title} (Pivot)`;
      const res = await cloneStartupPlanAction({
        sourcePlanId: currentPlan.id,
        newTitle: pivotTitle,
      });

      if (!res.ok) {
        if (res.limitReached) {
          setPlanDropdownOpen(false);
          setPaywallModalFeature(
            'Clone & Pivot Plan (Test a B2B vs. B2C variation without losing your original plan)'
          );
          return;
        }
        setClonePlanError(res.error || 'Failed to clone plan.');
        return;
      }

      const newPlanId =
        res.newPlanId ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

      const clonedPlan: ActiveStartupPlan = {
        ...JSON.parse(JSON.stringify(currentPlan)),
        id: newPlanId,
        title: res.newPlanTitle || pivotTitle,
        isPivot: true,
      };

      // If survey data exists in module C, reset response data and generate unique survey slugs for the pivot
      if (clonedPlan.moduleCData?.surveys) {
        clonedPlan.moduleCData = {
          ...clonedPlan.moduleCData,
          surveys: clonedPlan.moduleCData.surveys.map((s: SavedValidationSurvey) => ({
            ...s,
            id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            publicSlug: `${s.publicSlug.slice(0, 36)}-pivot-${Math.random().toString(36).slice(2, 6)}`,
            title: `${s.title} (Pivot)`,
            responses: [],
            publishedAt: undefined,
          })),
        };
      }

      const updatedPlans = [clonedPlan, ...session.plans];
      const updatedSession: BmuLocalSession = {
        ...session,
        plans: updatedPlans,
        activePlanId: clonedPlan.id,
      };

      setSession(updatedSession);
      saveBmuSession(updatedSession);
      handleSelectPlan(clonedPlan.id);
      setPlanDropdownOpen(false);
    } catch (err: any) {
      setClonePlanError(err?.message || 'Failed to clone plan.');
    } finally {
      setIsCloningPlan(false);
    }
  }

  function triggerParkToast(questionText: string) {
    if (parkToastTimerRef.current) {
      clearTimeout(parkToastTimerRef.current);
    }
    setParkToast({ visible: true, questionText });
    parkToastTimerRef.current = setTimeout(() => {
      setParkToast(null);
    }, 5500);
  }

  function handleScrollToOpenQuestions() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('spf:open-parking-drawer'));
    }
    setMobileSidebarOpen(true);
  }

  async function handleParkSpecificQuestion(questionText: string) {
    if (questionText.startsWith('__UNPARK__:')) {
      const targetQ = questionText.slice('__UNPARK__:'.length).trim();
      const idx = openQuestions.findIndex((q) => q.trim() === targetQ);
      if (idx >= 0) {
        await handleResolveOpenQuestion(idx);
      }
      return;
    }
    const clean = questionText.trim();
    if (!clean) return;
    triggerParkToast(clean);
    if (!openQuestions.includes(clean)) {
      const next = [...openQuestions, clean];
      setOpenQuestions(next);
      const updatedPlans = session.plans.map((p) =>
        p.id === currentPlan.id ? { ...p, openQuestions: next } : p
      );
      const nextSession = { ...session, plans: updatedPlans };
      setSession(nextSession);
      saveBmuSession(nextSession);
      await parkOpenQuestionAction({
        planId: currentPlan.id,
        questionText: clean,
      });
    }
  }

  async function handleResolveOpenQuestion(indexToRemove: number) {
    const questionToDelete = openQuestions[indexToRemove];
    const next = openQuestions.filter((_, idx) => idx !== indexToRemove);
    setOpenQuestions(next);
    const updatedPlans = session.plans.map((p) =>
      p.id === currentPlan.id ? { ...p, openQuestions: next } : p
    );
    const nextSession = { ...session, plans: updatedPlans };
    setSession(nextSession);
    saveBmuSession(nextSession);

    if (questionToDelete && currentPlan?.id) {
      try {
        await deleteOpenQuestionAction({
          planId: currentPlan.id,
          questionText: questionToDelete,
        });
      } catch (err) {
        console.error('Failed to delete parked question from database:', err);
      }
    }
  }

  function handleParkQuestion() {
    const newQ = `Confirm urgent customer pain point & average unit price (${countryPack.defaultCurrency}) with 3 target buyers in ${countryPack.countryName}.`;
    handleParkSpecificQuestion(newQ);
  }

  async function handleParkModuleBQuestion(questionText: string) {
    const clean = questionText.trim();
    if (!clean) return;
    triggerParkToast(clean);
    if (!openQuestions.includes(clean)) {
      const next = [...openQuestions, clean];
      setOpenQuestions(next);
      const updatedPlans = session.plans.map((p) =>
        p.id === currentPlan.id ? { ...p, openQuestions: next } : p
      );
      const nextSession = { ...session, plans: updatedPlans };
      setSession(nextSession);
      saveBmuSession(nextSession);
      await parkModuleBOpenQuestionAction({
        planId: currentPlan.id,
        questionText: clean,
      });
    }
  }

  async function handleParkModuleCQuestion(questionText: string) {
    const clean = questionText.trim();
    if (!clean) return;
    triggerParkToast(clean);
    if (!openQuestions.includes(clean)) {
      const next = [...openQuestions, clean];
      setOpenQuestions(next);
      const updatedPlans = session.plans.map((p) =>
        p.id === currentPlan.id ? { ...p, openQuestions: next } : p
      );
      const nextSession = { ...session, plans: updatedPlans };
      setSession(nextSession);
      saveBmuSession(nextSession);
      await parkModuleCOpenQuestionAction({
        planId: currentPlan.id,
        questionText: clean,
      });
    }
  }

  function openPlanSettingsModal() {
    setSettingsTitle(currentPlan.title || '');
    setSettingsSummary(currentPlan.oneLinerSummary || '');
    setSettingsCountry(selectedCountry);
    setSettingsIndustry(currentPlan.industryCategory || 'B2B SaaS / AI App');
    setSettingsTrackMode(
      currentPlan.fundingTrackMode === 'COMMERCIAL_ONLY'
        ? 'COMMERCIAL_ONLY'
        : 'GRANT_AND_INVESTOR'
    );
    setPlanSettingsError(null);
    setIsPlanSettingsOpen(true);
  }

  async function handleStartModalCheckout(
    planType: 'SIX_MONTH_SOLO' | 'SIX_MONTH_COFOUNDER' | 'LIVING_VAULT_MONTHLY'
  ) {
    setIsRedirectingToStripe(true);
    setStripeCheckoutError(null);
    const checkoutCurrency: 'EUR' | 'GBP' | 'USD' =
      countryPack.defaultCurrency === 'GBP'
        ? 'GBP'
        : countryPack.defaultCurrency === 'USD'
          ? 'USD'
          : 'EUR';
    try {
      const res = await createStripeCheckoutSessionAction({
        planType,
        currency: checkoutCurrency,
        planId: currentPlan?.id,
      });
      if (res.success && res.url) {
        window.location.href = res.url;
      } else if (res.redirectToRegister) {
        window.location.href = res.redirectToRegister;
      } else {
        setIsRedirectingToStripe(false);
        setStripeCheckoutError(
          res.error || 'Failed to initialize checkout session.'
        );
      }
    } catch {
      setIsRedirectingToStripe(false);
      setStripeCheckoutError('Network error while connecting to checkout.');
    }
  }

  // Support ?modal=plan_settings | paywall | delete_plan and ?copilot=open for direct deep-linking and review
  useEffect(() => {
    if (typeof window === 'undefined' || !currentPlan?.id) return;
    const sp = new URLSearchParams(window.location.search);
    const modalParam = sp.get('modal');
    const copilotParam = sp.get('copilot');
    if (!modalParam && !copilotParam) return;
    if (modalParam === 'plan_settings') {
      openPlanSettingsModal();
    } else if (modalParam === 'paywall') {
      setPaywallModalFeature('Module B — Market & Customer Validation');
    } else if (modalParam === 'delete_plan') {
      setPlanToDelete({ id: currentPlan.id, title: currentPlan.title });
    }
    if (copilotParam === 'open') {
      setAskUnicornOpen(true);
    }
    sp.delete('modal');
    sp.delete('copilot');
    const cleanQuery = sp.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPlan?.id]);

  async function handleSavePlanSettingsInPlace(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = settingsTitle.trim();
    if (!cleanTitle) {
      setPlanSettingsError('Please enter a plan title.');
      return;
    }
    setIsSavingPlanSettings(true);
    setPlanSettingsError(null);
    try {
      const targetRulePack = getCountryRulePack(settingsCountry);
      const nextCurrency = targetRulePack.defaultCurrency;
      const cleanIndustry = settingsIndustry.trim() || 'General Business';
      const cleanSummary = settingsSummary.trim();

      const res = await updateStartupPlanSettingsAction({
        planId: currentPlan.id,
        title: cleanTitle,
        oneLinerSummary: cleanSummary,
        hqCountryCode: settingsCountry,
        baseCurrency: nextCurrency,
        industryCategory: cleanIndustry,
        fundingTrackMode: settingsTrackMode,
      });

      if (!res.ok) {
        setPlanSettingsError(res.error || 'Could not update plan settings.');
        return;
      }

      setSelectedCountry(settingsCountry);
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) =>
          p.id === currentPlan.id
            ? {
                ...p,
                title: cleanTitle,
                oneLinerSummary: cleanSummary,
                hqCountryCode: settingsCountry,
                baseCurrency: nextCurrency,
                industryCategory: (cleanIndustry || p.industryCategory) as typeof p.industryCategory,
                fundingTrackMode: settingsTrackMode,
              }
            : p
        );
        const nextSession = { ...prev, plans: updatedPlans };
        saveBmuSession(nextSession);
        return nextSession;
      });
      setIsPlanSettingsOpen(false);
      setSynthesisBanner(
        `Updated plan settings for "${cleanTitle}" (${targetRulePack.countryName} • ${nextCurrency}).`
      );
    } finally {
      setIsSavingPlanSettings(false);
    }
  }

  async function handleAskPreflightSidekick(promptOverride?: string) {
    const q = (promptOverride ?? askSidekickQuery).trim();
    if (!q || isSidekickAsking) return;
    setIsSidekickAsking(true);
    setSidekickError(null);
    try {
      const activeModLabel =
        MODULES_LIST.find((m) => m.code === activeModule)?.title || activeModule;
      const activeFocusStepNum = focusStepByModule[activeModule] ?? 0;
      const isAnyDocOpen =
        isMasterDocumentOpen ||
        isBusinessPlanStudioOpen ||
        isGrantCenterOpen ||
        isAskStartupOpen;
      const stepSuffix = !isDashboardOpen && !isAnyDocOpen
        ? `, Step ${activeFocusStepNum + 1}`
        : '';
      const contextualQuestion = `[Viewing ${activeModule} — ${activeModLabel}${stepSuffix}] ${q}`;

      const result = await askStartupPlanAction({
        planId: currentPlan.id,
        question: contextualQuestion,
        persona: 'EXECUTIVE_COFOUNDER',
        conversationHistory: sidekickTurns
          .slice(0, 3)
          .reverse()
          .flatMap((t) => [
            { role: 'user' as const, text: t.question },
            { role: 'assistant' as const, text: t.answerMarkdown },
          ]),
        planSnapshot: {
          ...currentPlan,
          hqCountryCode: selectedCountry,
          brainDumpText,
          conceptCanvas: effectiveCanvas,
          founderMotivation,
          teamAndBudget,
          founderRealityCheck,
          thingsToConsider: liveThingsToConsider,
          openQuestions,
        },
      });

      if (!result.success || !result.answer) {
        setSidekickError(
          result.error || 'Unable to generate an answer right now. Please try again.'
        );
        return;
      }
      const nextTurn: StepCopilotTurnItem = {
        id: `copilot-${Date.now()}`,
        question: q,
        answerMarkdown: result.answer.answerMarkdown,
        suggestedFollowUps: result.answer.suggestedFollowUps || [],
      };
      setSidekickTurns((prev) => [nextTurn, ...prev.slice(0, 5)]);
      if (!promptOverride) {
        setAskSidekickQuery('');
      }
    } catch {
      setSidekickError('Temporary connection issue — please try again.');
    } finally {
      setIsSidekickAsking(false);
    }
  }

  async function handleSaveModuleBStep1(
    beachhead: BeachheadMarketData,
    progressPercent: number
  ) {
    const planId = currentPlan.id;
    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      const stampedBeachhead: BeachheadMarketData = {
        ...beachhead,
        lastSavedAt: nowIso,
      };
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          const isExport =
            stampedBeachhead.targetMarketsArray.some((m) => m !== p.hqCountryCode) ||
            stampedBeachhead.targetMarketsArray.includes('EU') ||
            stampedBeachhead.targetMarketsArray.includes('ROW');
          return {
            ...p,
            targetMarketsArray: stampedBeachhead.targetMarketsArray,
            exportPotential: isExport
              ? ('EXPORTING_INTERNATIONALLY' as const)
              : ('DOMESTIC_ONLY' as const),
            currentModuleStep: 'MOD_B_STEP_1',
            updatedAtIso: nowIso,
            moduleBData: {
              ...(p.moduleBData || {}),
              beachhead: stampedBeachhead,
            },
          };
        });

        const nextSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(nextSession);
        return nextSession;
      });

      await saveModuleBStep1BeachheadAction({
        planId,
        beachhead: stampedBeachhead,
        completionPercentage: progressPercent,
      });
    });
  }

  async function handleSaveModuleBStep2(
    competitorsAndStatusQuo: CompetitorsAndStatusQuoData,
    progressPercent: number
  ) {
    const planId = currentPlan.id;
    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      const stampedCompetitors: CompetitorsAndStatusQuoData = {
        ...competitorsAndStatusQuo,
        lastSavedAt: nowIso,
      };
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_B_STEP_2',
            updatedAtIso: nowIso,
            moduleBData: {
              ...(p.moduleBData || {}),
              competitorsAndStatusQuo: stampedCompetitors,
            },
          };
        });

        const nextSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(nextSession);
        return nextSession;
      });

      await saveModuleBStep2CompetitorsAction({
        planId,
        competitorsAndStatusQuo: stampedCompetitors,
        completionPercentage: progressPercent,
      });
    });
  }

  async function handleScoutModuleBCompetitors(params: {
    targetCustomerDescription: string;
    targetMarketsArray: string[];
    buyerTypes: BuyerModelType[];
    existingCompetitorNames?: string[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Market Scout (${aiCreditCheck.reason})`
      );
      return null;
    }

    const result = await scoutModuleBCompetitorsWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      proposedSolution: effectiveCanvas.proposedSolution,
      targetCustomerDescription: params.targetCustomerDescription,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      targetMarketsArray: params.targetMarketsArray,
      buyerTypes: params.buyerTypes,
      existingCompetitorNames: params.existingCompetitorNames,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      competitors: result.competitors,
      suggestedWhySwitchSentence: result.suggestedWhySwitchSentence,
      engineMode: result.engineMode,
    };
  }

  async function handleSaveModuleBStep3(
    marketSizing: MarketSizingData,
    progressPercent: number
  ) {
    const planId = currentPlan.id;
    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      const stampedMarketSizing: MarketSizingData = {
        ...marketSizing,
        lastSavedAt: nowIso,
      };
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_B_STEP_3',
            updatedAtIso: nowIso,
            moduleBData: {
              ...(p.moduleBData || {}),
              marketSizing: stampedMarketSizing,
            },
          };
        });

        const nextSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(nextSession);
        return nextSession;
      });

      await saveModuleBStep3MarketSizingAction({
        planId,
        marketSizing: stampedMarketSizing,
        completionPercentage: progressPercent,
      });
    });
  }

  async function handleEstimateModuleBMarketSizing(params: {
    targetCustomerDescription: string;
    targetMarketsArray: string[];
    buyerTypes: BuyerModelType[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Market Sizing Estimator (${aiCreditCheck.reason})`
      );
      return null;
    }

    const result = await estimateModuleBMarketSizingWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      brainDumpText,
      targetCustomerDescription: params.targetCustomerDescription,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      targetMarketsArray: params.targetMarketsArray,
      buyerTypes: params.buyerTypes,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      segments: result.segments,
      widerMarketMultiplier: result.widerMarketMultiplier,
      sourceAndAssumptionNotes: result.sourceAndAssumptionNotes,
      engineMode: result.engineMode,
    };
  }

  async function handleSaveModuleBStep4(
    competitiveWedge: CompetitiveWedgeData,
    progressPercent: number
  ) {
    const planId = currentPlan.id;
    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      const stampedWedge: CompetitiveWedgeData = {
        ...competitiveWedge,
        lastSavedAt: nowIso,
      };
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_B_STEP_4',
            updatedAtIso: nowIso,
            moduleBData: {
              ...(p.moduleBData || {}),
              competitiveWedge: stampedWedge,
            },
          };
        });

        const nextSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(nextSession);
        return nextSession;
      });

      await saveModuleBStep4CompetitiveWedgeAction({
        planId,
        competitiveWedge: stampedWedge,
        completionPercentage: progressPercent,
      });
    });
  }

  async function handleGenerateModuleBCompetitiveEdge(params: {
    targetCustomerDescription: string;
    targetMarketsArray: string[];
    competitorNames: string[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Competitive Edge Builder (${aiCreditCheck.reason})`
      );
      return null;
    }

    const result = await generateModuleBCompetitiveEdgeWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      brainDumpText,
      targetCustomerDescription: params.targetCustomerDescription,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      targetMarketsArray: params.targetMarketsArray,
      competitorNames: params.competitorNames,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      comparisonRows: result.comparisonRows,
      switchingFrictionReducers: result.switchingFrictionReducers,
      switchingFrictionPlanNotes: result.switchingFrictionPlanNotes,
      unfairAdvantages: result.unfairAdvantages,
      competitiveEdgeSummary: result.competitiveEdgeSummary,
      engineMode: result.engineMode,
    };
  }

  async function handleSaveModuleBStep5(
    thingsToConsider: BlindSpotItem[],
    blindSpotDecisions?: Record<string, 'ok' | 'fix' | 'park'>
  ) {
    if (!session || !currentPlan || activeEntitlement.isVaultReadonly) return;
    const planId = currentPlan.id;

    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          return {
            ...p,
            moduleBData: {
              ...p.moduleBData,
              thingsToConsider,
              ...(blindSpotDecisions ? { blindSpotDecisions } : {}),
            },
            updatedAtIso: nowIso,
          };
        });

        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleBStep5CompleteAction({
        planId,
        thingsToConsider,
        blindSpotDecisions,
      });
    });
  }

  // =========================================================================
  // MODULE C: CUSTOMER VALIDATION SURVEY BUILDER & INSIGHTS HANDLERS
  // =========================================================================
  async function handleSaveModuleCSurvey(
    survey: SavedValidationSurvey,
    allSurveys: SavedValidationSurvey[]
  ) {
    if (!session || !currentPlan || activeEntitlement.isVaultReadonly) return;
    const planId = currentPlan.id;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== planId) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_C_SURVEYS_FEEDBACK',
            moduleCData: {
              ...(p.moduleCData || { surveys: [] }),
              surveys: allSurveys,
              activeSurveyId: survey.id,
            },
            updatedAtIso: new Date().toISOString(),
          };
        });
        const nextSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(nextSession);
        return nextSession;
      });

      await saveValidationSurveyAction({
        planId,
        survey,
        allSurveys,
      });
    });
  }

  async function handleDeleteModuleCSurvey(
    surveyId: string,
    publicSlug: string,
    remainingSurveys: SavedValidationSurvey[]
  ) {
    if (!session || !currentPlan || activeEntitlement.isVaultReadonly) return;
    const planId = currentPlan.id;

    setSession((prev) => {
      const updatedPlans = prev.plans.map((p) => {
        if (p.id !== planId) return p;
        return {
          ...p,
          moduleCData: {
            ...(p.moduleCData || { surveys: [] }),
            surveys: remainingSurveys,
            activeSurveyId: remainingSurveys[0]?.id,
          },
          updatedAtIso: new Date().toISOString(),
        };
      });
      const nextSession: BmuLocalSession = {
        ...prev,
        plans: updatedPlans,
      };
      saveBmuSession(nextSession);
      return nextSession;
    });

    await deleteValidationSurveyAction({
      planId,
      publicSlug,
      remainingSurveys,
    });
  }

  async function handleGenerateModuleCSurveyWithAi(params: {
    focusAreas: SurveyFocusAreaType[];
    otherFocusAreaText?: string;
    customAiFocusPrompt?: string;
    questionCount: number;
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Mom-Test Survey Builder (${aiCreditCheck.reason})`
      );
      return null;
    }

    const targetDesc =
      currentPlan.moduleBData?.beachhead?.beachheadSegment ||
      effectiveCanvas.targetCustomer ||
      'Target customers';

    const result = await generateModuleCSurveyWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      proposedSolution: effectiveCanvas.proposedSolution,
      unfairAdvantage: effectiveCanvas.unfairAdvantage,
      revenueAndGrantFit: effectiveCanvas.revenueAndGrantFit,
      targetCustomer: targetDesc,
      moduleBData: currentPlan.moduleBData,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      focusAreas: params.focusAreas,
      otherFocusAreaText: params.otherFocusAreaText,
      customAiFocusPrompt: params.customAiFocusPrompt,
      questionCount: params.questionCount,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      title: result.title,
      introDescription: result.introDescription,
      waitlistIncentiveText: result.waitlistIncentiveText,
      questions: result.questions,
      engineMode: result.engineMode,
    };
  }

  async function handleCheckMomTestQuestionWithAi(params: {
    questionText: string;
    questionType: SurveyQuestionItem['type'];
    currentOptions?: string[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Mom-Test Question Check (${aiCreditCheck.reason})`
      );
      return null;
    }

    const targetDesc =
      currentPlan.moduleBData?.beachhead?.beachheadSegment ||
      effectiveCanvas.targetCustomer ||
      'Target customers';

    const result = await checkMomTestQuestionWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: targetDesc,
      moduleBData: currentPlan.moduleBData,
      questionText: params.questionText,
      questionType: params.questionType,
      currentOptions: params.currentOptions,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      momTestPassed: result.momTestPassed,
      momTestFeedback: result.momTestFeedback,
      momTestSuggestedRewrite: result.momTestSuggestedRewrite,
      suggestedOptions: result.suggestedOptions,
    };
  }

  async function handleSuggestNextQuestionWithAi(params: {
    existingQuestions: SurveyQuestionItem[];
    focusAreas?: SurveyFocusAreaType[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Next Question Suggestion (${aiCreditCheck.reason})`
      );
      return null;
    }

    const targetDesc =
      currentPlan.moduleBData?.beachhead?.beachheadSegment ||
      effectiveCanvas.targetCustomer ||
      'Target customers';

    const result = await suggestNextMomTestQuestionWithAiAction({
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: targetDesc,
      proposedSolution: effectiveCanvas.proposedSolution,
      unfairAdvantage: effectiveCanvas.unfairAdvantage,
      moduleBData: currentPlan.moduleBData,
      existingQuestions: params.existingQuestions,
      focusAreas: params.focusAreas,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return result.question;
  }

  async function handleAnalyzeSurveyResultsWithAi(params: {
    surveyTitle: string;
    questions: SurveyQuestionItem[];
    responses: SavedSurveyResponse[];
    interviewLogs?: SavedCustomerInterviewLog[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Survey Insights Synthesizer (${aiCreditCheck.reason})`
      );
      return null;
    }

    const result = await analyzeSurveyResultsWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      surveyTitle: params.surveyTitle,
      questions: params.questions,
      responses: params.responses,
      interviewLogs: params.interviewLogs,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return result.insights;
  }

  async function handleSaveModuleCInterviewLogs(
    interviewLogs: SavedCustomerInterviewLog[],
    activeSurveySlug?: string
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          const existingModC = p.moduleCData || {
            surveys: [],
            activeSurveyId: undefined,
          };
          const updatedSurveys = (existingModC.surveys || []).map((s) =>
            activeSurveySlug && s.publicSlug === activeSurveySlug
              ? { ...s, interviewLogs }
              : s
          );
          return {
            ...p,
            moduleCData: {
              ...existingModC,
              surveys: updatedSurveys,
              interviewLogs,
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveCustomerInterviewLogsAction({
        planId: currentPlan.id,
        interviewLogs,
        activeSurveySlug,
      });
    });
  }

  async function handleSaveModuleCBlindSpots(
    modCThingsToConsider: BlindSpotItem[],
    blindSpotDecisions?: Record<string, 'ok' | 'fix' | 'park'>
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          const existingModC = p.moduleCData || {
            surveys: [],
            activeSurveyId: undefined,
            interviewLogs: [],
          };
          const hasValidation =
            (existingModC.surveys || []).some((s) => s.questions.length > 0) ||
            (existingModC.interviewLogs || []).length > 0;
          return {
            ...p,
            moduleCData: {
              ...existingModC,
              thingsToConsider: hasValidation ? modCThingsToConsider : [],
              ...(blindSpotDecisions ? { blindSpotDecisions } : {}),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleCBlindSpotsAction({
        planId: currentPlan.id,
        thingsToConsider: modCThingsToConsider,
        blindSpotDecisions,
      });
    });
  }

  async function handleExtractMomTestInterviewWithAi(params: {
    intervieweeNameOrRole: string;
    channel: InterviewChannelType;
    otherChannelText?: string;
    rawNotes: string;
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Mom-Test Interview Extractor (${aiCreditCheck.reason})`
      );
      return null;
    }

    const targetDesc =
      currentPlan.moduleBData?.beachhead?.beachheadSegment ||
      effectiveCanvas.targetCustomer ||
      'Target customers';

    const result = await extractMomTestInterviewWithAiAction({
      userId: session.user.id,
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      intervieweeName: params.intervieweeNameOrRole,
      intervieweeRoleOrCompany: targetDesc,
      rawNotes: params.rawNotes,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      keyTakeaway: result.keyTakeaway,
      verbatimQuote: result.verbatimQuote,
      workaroundAndSpend: result.workaroundAndSpend,
      painScore1To5: result.painScore1To5,
      commitmentOutcome: result.commitmentOutcome,
      signalBadge: result.signalBadge,
      momTestCoachingNote: result.momTestCoachingNote,
    };
  }

  async function handleSaveModuleDStep1ProductVehicle(
    productVehicle: ProductVehicleStep1Data,
    progress: number
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_1',
            moduleDData: {
              ...(p.moduleDData || {}),
              productVehicle,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep1ProductVehicleAction({
        planId: currentPlan.id,
        productVehicle,
        completionPercentage: progress,
      });
    });
  }

  async function handleSaveModuleDStep2ChannelMatrix(
    channelMatrix: ChannelMatrixStep2Data
  ) {
    const progress =
      (channelMatrix?.rentToOwnBridgeStrategy?.trim()?.length ?? 0) > 10 &&
      (channelMatrix?.channelWhyItFitsNotes?.trim()?.length ?? 0) > 10
        ? 50
        : 35;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_2',
            moduleDData: {
              ...(p.moduleDData || {}),
              channelMatrix,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep2ChannelMatrixAction({
        planId: currentPlan.id,
        channelMatrix,
        completionPercentage: progress,
      });
    });
  }

  async function handleSaveModuleDStep3ScopeFilter(
    scopeFilter: ScopeFilterStep3Data
  ) {
    const v1Count = (scopeFilter?.items || []).filter(
      (i) => i.bucket === 'MUST_HAVE_V1'
    ).length;
    const deferredCount = (scopeFilter?.items || []).filter(
      (i) => i.bucket !== 'MUST_HAVE_V1'
    ).length;
    const progress =
      v1Count > 0 &&
      deferredCount > 0 &&
      (scopeFilter?.whatWeRefuseToBuildInV1Narrative?.trim()?.length ?? 0) > 10 &&
      (scopeFilter?.whyThisLeanV1WinsFasterNarrative?.trim()?.length ?? 0) > 10
        ? 75
        : 60;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_3',
            moduleDData: {
              ...(p.moduleDData || {}),
              scopeFilter,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep3ScopeFilterAction({
        planId: currentPlan.id,
        scopeFilter,
        completionPercentage: progress,
      });
    });
  }

  async function handleSaveModuleDStep4BuildVsBuy(
    buildVsBuy: BuildVsBuyStep4Data
  ) {
    const inHouseCount = (buildVsBuy?.items || []).filter(
      (i) => i.tier === 'BUILD_IN_HOUSE'
    ).length;
    const progress =
      inHouseCount > 0 &&
      (buildVsBuy?.secretSauceInHouseNarrative?.trim()?.length ?? 0) > 10 &&
      (buildVsBuy?.whyBuyAndPartnerSavesTimeNarrative?.trim()?.length ?? 0) > 10
        ? 85
        : 75;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_4',
            moduleDData: {
              ...(p.moduleDData || {}),
              buildVsBuy,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep4BuildVsBuyAction({
        planId: currentPlan.id,
        buildVsBuy,
        completionPercentage: progress,
      });
    });
  }

  async function handleSaveModuleDStep5WorkPackages(
    workPackagesAndFlow: WorkPackagesStep5Data
  ) {
    const wpCount = (workPackagesAndFlow?.workPackages || []).length;
    const progress =
      wpCount > 0 &&
      (workPackagesAndFlow?.technicalMeritAndInnovationNarrative?.trim()?.length ?? 0) > 10 &&
      (workPackagesAndFlow?.bottleneckAndDeRiskingNarrative?.trim()?.length ?? 0) > 10
        ? 95
        : 85;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_5',
            moduleDData: {
              ...(p.moduleDData || {}),
              workPackagesAndFlow,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep5WorkPackagesAction({
        planId: currentPlan.id,
        workPackagesAndFlow,
        completionPercentage: progress,
      });
    });
  }

  async function handleSaveModuleDStep6BlindSpotAudit(
    blindSpotAudit: BlindSpotAuditStep6Data
  ) {
    const progress =
      blindSpotAudit?.readinessConfidence &&
      ((blindSpotAudit?.executiveProductBriefSummary?.trim()?.length ?? 0) > 10 ||
        (blindSpotAudit?.blindSpots || []).length > 0)
        ? 100
        : 95;

    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_D_STEP_6',
            moduleDData: {
              ...(p.moduleDData || {}),
              blindSpotAudit,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleDStep6BlindSpotAuditAction({
        planId: currentPlan.id,
        blindSpotAudit,
        completionPercentage: progress,
      });
    });
  }

  async function handleParkModuleDQuestion(questionText: string) {
    const clean = questionText.trim();
    if (!clean) return;
    triggerParkToast(`[Module D] ${clean}`);
    const nextQuestions = [...openQuestions, `[Module D] ${clean}`];
    setOpenQuestions(nextQuestions);

    setSession((prev) => {
      const updatedPlans = prev.plans.map((p) =>
        p.id === currentPlan.id ? { ...p, openQuestions: nextQuestions } : p
      );
      const updatedSession = { ...prev, plans: updatedPlans };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    await parkModuleDOpenQuestionAction({
      planId: currentPlan.id,
      questionText: `[Module D] ${clean}`,
    });
  }

  async function handleGenerateModuleDProductVehicleWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    validatedPainSummary?: string;
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Product Vehicle & Aha! Moment Draft (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        ahaMomentNarrative: '',
        whyThisVehicleFitsCustomer: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleDProductVehicleWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      unfairAdvantage: effectiveCanvas.unfairAdvantage,
      beachheadSegment: currentPlan.moduleBData?.beachhead?.beachheadSegment,
      validatedPainSummary: params.validatedPainSummary,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      ahaMomentNarrative: res.ahaMomentNarrative,
      whyThisVehicleFitsCustomer: res.whyThisVehicleFitsCustomer,
      engineMode: res.engineMode,
    };
  }

  async function handleGenerateModuleDChannelMatrixWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    formFactor?: ProductFormFactorType;
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Channel Matrix & Rent-to-Own Bridge Draft (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        primaryChannel: 'DIRECT_WEB_STRIPE' as const,
        secondaryChannels: [],
        primaryChannelSharePercent: 100,
        estimatedBlendedFeePercent: 3.5,
        deliveryFulfillmentModel: 'INSTANT_SELF_SERVE_ONBOARDING' as const,
        rentToOwnBridgeStrategy: '',
        channelWhyItFitsNotes: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleDChannelMatrixWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      beachheadSegment: currentPlan.moduleBData?.beachhead?.beachheadSegment,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      formFactor: params.formFactor,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      primaryChannel: res.primaryChannel,
      secondaryChannels: res.secondaryChannels,
      primaryChannelSharePercent: res.primaryChannelSharePercent,
      estimatedBlendedFeePercent: res.estimatedBlendedFeePercent,
      deliveryFulfillmentModel: res.deliveryFulfillmentModel,
      rentToOwnBridgeStrategy: res.rentToOwnBridgeStrategy,
      channelWhyItFitsNotes: res.channelWhyItFitsNotes,
      engineMode: res.engineMode,
    };
  }

  async function handleGenerateModuleDScopeFilterWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    formFactor?: ProductFormFactorType;
    formFactorsSummary?: string;
    productDescription?: string;
    buildMethodsSummary?: string;
    launchTimelineSummary?: string;
    sowSummary?: string;
    primaryChannel?: SalesChannelOptionType;
    channelsSummary?: string;
    onboardingSummary?: string;
    validatedPainSummary?: string;
    currentScopeItems?: ScopeFilterItem[];
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Product Scope & Quote-Ready Parts Estimator (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        scopeDisciplineRule: '' as const,
        items: params.currentScopeItems || [],
        whatWeRefuseToBuildInV1Narrative: '',
        whyThisLeanV1WinsFasterNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    // Gather upstream customer pain & competitor context from Modules B & C automatically
    const latestSurveySynthesis = (currentPlan.moduleCData?.surveys || [])
      .map(
        (sv) =>
          sv.aiInsightsSummary?.headlineTakeaway ||
          sv.aiInsightsSummary?.validatedPainPoints?.join('; ') ||
          ''
      )
      .filter(Boolean)
      .join(' | ');
    const interviewHighlights = (currentPlan.moduleCData?.interviewLogs || [])
      .slice(0, 4)
      .map((iv) => iv.keyTakeaway || iv.workaroundAndSpend || '')
      .filter(Boolean)
      .join(' | ');
    const autoValidatedPain =
      params.validatedPainSummary ||
      [latestSurveySynthesis, interviewHighlights].filter(Boolean).join(' — ');

    const competitorGapsSummary = [
      currentPlan.moduleBData?.competitiveWedge?.competitiveEdgeSummary,
      currentPlan.moduleBData?.competitorsAndStatusQuo?.whySwitchOneSentence,
      ...(currentPlan.moduleBData?.competitorsAndStatusQuo?.competitors || [])
        .slice(0, 3)
        .map((c) => `${c.name}: gap is ${c.whereTheyFallShort || ''}`),
    ]
      .filter(Boolean)
      .join(' | ');

    const res = await generateModuleDScopeFilterWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      uniqueValueProposition: effectiveCanvas.unfairAdvantage,
      beachheadSegment: currentPlan.moduleBData?.beachhead?.beachheadSegment,
      competitorGapsSummary,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      formFactor: params.formFactor,
      formFactorsSummary: params.formFactorsSummary,
      productDescription: params.productDescription,
      buildMethodsSummary: params.buildMethodsSummary,
      launchTimelineSummary: params.launchTimelineSummary,
      sowSummary: params.sowSummary,
      primaryChannel: params.primaryChannel,
      channelsSummary: params.channelsSummary,
      onboardingSummary: params.onboardingSummary,
      validatedPainSummary: autoValidatedPain,
      currentScopeItems: params.currentScopeItems,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      scopeDisciplineRule: res.scopeDisciplineRule,
      items: res.items,
      whatWeRefuseToBuildInV1Narrative: res.whatWeRefuseToBuildInV1Narrative,
      whyThisLeanV1WinsFasterNarrative: res.whyThisLeanV1WinsFasterNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleGenerateModuleDBuildVsBuyWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    formFactor?: ProductFormFactorType;
    productDescription?: string;
    buildMethodsSummary?: string;
    primaryChannel?: SalesChannelOptionType;
    validatedPainSummary?: string;
    v1MustHaveTitles?: string[];
    currentBoardItems?: BuildVsBuyItem[];
    mode?: 'POPULATE_BOARD_AND_CHARTER' | 'CHARTER_ONLY' | 'GUIDE_EXISTING_PARTS';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Build-vs-Buy Advisor & Cost Benchmarks (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        coreIpOwnershipRule: '' as const,
        items: params.currentBoardItems || [],
        guidedParts: [],
        secretSauceInHouseNarrative: '',
        whyBuyAndPartnerSavesTimeNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleDBuildVsBuyWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      beachheadSegment: currentPlan.moduleBData?.beachhead?.beachheadSegment,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      formFactor: params.formFactor,
      productDescription: params.productDescription,
      buildMethodsSummary: params.buildMethodsSummary,
      primaryChannel: params.primaryChannel,
      validatedPainSummary: params.validatedPainSummary,
      v1MustHaveTitles: params.v1MustHaveTitles,
      currentBoardItems: params.currentBoardItems,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      coreIpOwnershipRule: res.coreIpOwnershipRule,
      items: res.items,
      guidedParts: res.guidedParts || [],
      secretSauceInHouseNarrative: res.secretSauceInHouseNarrative,
      whyBuyAndPartnerSavesTimeNarrative: res.whyBuyAndPartnerSavesTimeNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleGenerateModuleDWorkPackagesWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    formFactor?: ProductFormFactorType;
    productDescription?: string;
    buildMethodsSummary?: string;
    launchTimelineSummary?: string;
    sowSummary?: string;
    primaryChannel?: SalesChannelOptionType;
    validatedPainSummary?: string;
    v1MustHaveTitles?: string[];
    currentScopeItems?: ScopeFilterItem[];
    buildVsBuyItems?: BuildVsBuyItem[];
    currentWorkPackages?: ProductWorkPackageItem[];
    currentFlowStages?: ProductFlowStageItem[];
    mode?: 'POPULATE_WPS_AND_FLOW' | 'CHARTER_ONLY' | 'GANTT_FROM_BUILD_OR_BUY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Work Plan & Interactive Gantt Scheduler (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        executionCadenceRule: '' as const,
        workPackages: params.currentWorkPackages || [],
        ganttWorkPackages: [],
        flowStages: params.currentFlowStages || [],
        technicalMeritAndInnovationNarrative: '',
        bottleneckAndDeRiskingNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleDWorkPackagesWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      beachheadSegment: currentPlan.moduleBData?.beachhead?.beachheadSegment,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      formFactor: params.formFactor,
      productDescription: params.productDescription,
      buildMethodsSummary: params.buildMethodsSummary,
      launchTimelineSummary: params.launchTimelineSummary,
      sowSummary: params.sowSummary,
      primaryChannel: params.primaryChannel,
      validatedPainSummary: params.validatedPainSummary,
      v1MustHaveTitles: params.v1MustHaveTitles,
      currentScopeItems: params.currentScopeItems,
      buildVsBuyItems: params.buildVsBuyItems,
      currentBuildVsBuyItems: params.buildVsBuyItems,
      currentWorkPackages: params.currentWorkPackages,
      currentFlowStages: params.currentFlowStages,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      executionCadenceRule: res.executionCadenceRule,
      workPackages: res.workPackages,
      ganttWorkPackages: res.ganttWorkPackages || [],
      flowStages: res.flowStages,
      technicalMeritAndInnovationNarrative:
        res.technicalMeritAndInnovationNarrative,
      bottleneckAndDeRiskingNarrative: res.bottleneckAndDeRiskingNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleGenerateModuleDBlindSpotAuditWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    formFactor?: ProductFormFactorType;
    v1LaunchTimeline?: V1LaunchTimelineType;
    primaryChannel?: SalesChannelOptionType;
    estimatedBlendedFeePercent?: number;
    v1MustHaveCount?: number;
    v1HighEffortCount?: number;
    monthlyBurnTotal?: number;
    onceOffCapExTotal?: number;
    perUnitCogsTotal?: number;
    workPackageCount?: number;
    grantEligibleWpCount?: number;
    currentBlindSpots?: ProductBlindSpotItem[];
    mode?: 'FULL_AUDIT' | 'SUMMARY_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Blind-Spot Audit & Executive Brief (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        blindSpots: params.currentBlindSpots || [],
        readinessConfidence: 'READY_TO_BUILD_V1' as const,
        executiveProductBriefSummary: '',
        keyDeRiskingSignOffNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleDBlindSpotAuditWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      formFactor: params.formFactor,
      v1LaunchTimeline: params.v1LaunchTimeline,
      primaryChannel: params.primaryChannel,
      estimatedBlendedFeePercent: params.estimatedBlendedFeePercent,
      v1MustHaveCount: params.v1MustHaveCount,
      v1HighEffortCount: params.v1HighEffortCount,
      monthlyBurnTotal: params.monthlyBurnTotal,
      onceOffCapExTotal: params.onceOffCapExTotal,
      perUnitCogsTotal: params.perUnitCogsTotal,
      workPackageCount: params.workPackageCount,
      grantEligibleWpCount: params.grantEligibleWpCount,
      currentBlindSpots: params.currentBlindSpots,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      blindSpots: res.blindSpots,
      readinessConfidence: res.readinessConfidence,
      executiveProductBriefSummary: res.executiveProductBriefSummary,
      keyDeRiskingSignOffNarrative: res.keyDeRiskingSignOffNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep1OperationsBlueprint(
    operationsBlueprint: OperationsBlueprintStep1Data,
    progress = 25
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_1',
            moduleEData: {
              ...(p.moduleEData || {}),
              operationsBlueprint,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep1OperationsBlueprintAction({
        planId: currentPlan.id,
        operationsBlueprint,
        completionPercentage: progress,
      });
    });
  }

  async function handleParkModuleEQuestion(questionText: string) {
    const clean = questionText.trim();
    if (!clean) return;
    triggerParkToast(`[Module E] ${clean}`);
    const nextQuestions = [...openQuestions, `[Module E] ${clean}`];
    setOpenQuestions(nextQuestions);

    setSession((prev) => {
      const updatedPlans = prev.plans.map((p) =>
        p.id === currentPlan.id ? { ...p, openQuestions: nextQuestions } : p
      );
      const updatedSession = { ...prev, plans: updatedPlans };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    await parkModuleEOpenQuestionAction({
      planId: currentPlan.id,
      questionText: `[Module E] ${clean}`,
    });
  }

  async function handleGenerateModuleEOperationsBlueprintWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    primaryChannel?: SalesChannelOptionType;
    deliveryFulfillmentModel?: DeliveryFulfillmentModelType;
    weeklyOpsHoursAllocated?: number;
    currentFulfillmentMode?: OperationsFulfillmentModeType | '';
    currentTurnaroundSla?: OrderTurnaroundSlaType | '';
    currentCapacityConstraint?: OperationalCapacityConstraintType | '';
    currentStages?: OrderLifecycleStageItem[];
    mode?: 'POPULATE_STAGES_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Day in the Life of an Order Blueprint (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        fulfillmentMode:
          (params.currentFulfillmentMode as OperationsFulfillmentModeType) ||
          'HYBRID_AUTOMATED_PLUS_HUMAN',
        turnaroundSla:
          (params.currentTurnaroundSla as OrderTurnaroundSlaType) ||
          'INSTANT_UNDER_5_MINS',
        capacityConstraint:
          (params.currentCapacityConstraint as OperationalCapacityConstraintType) ||
          'FOUNDER_MANUAL_HOURS',
        orderLifecycleStages: params.currentStages || [],
        endToEndFulfillmentNarrative: '',
        scalingAndBottleneckDeRiskingNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleEOperationsBlueprintWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      primaryChannel: params.primaryChannel,
      deliveryFulfillmentModel: params.deliveryFulfillmentModel,
      weeklyOpsHoursAllocated: params.weeklyOpsHoursAllocated,
      currentFulfillmentMode: params.currentFulfillmentMode,
      currentTurnaroundSla: params.currentTurnaroundSla,
      currentCapacityConstraint: params.currentCapacityConstraint,
      currentStages: params.currentStages,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      fulfillmentMode: res.fulfillmentMode,
      turnaroundSla: res.turnaroundSla,
      capacityConstraint: res.capacityConstraint,
      orderLifecycleStages: res.orderLifecycleStages,
      endToEndFulfillmentNarrative: res.endToEndFulfillmentNarrative,
      scalingAndBottleneckDeRiskingNarrative:
        res.scalingAndBottleneckDeRiskingNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep2PremisesEquipment(
    premisesAndEquipment: PremisesAndEquipmentStep2Data,
    progress = 45
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_2',
            moduleEData: {
              ...(p.moduleEData || {}),
              premisesAndEquipment,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep2PremisesEquipmentAction({
        planId: currentPlan.id,
        premisesAndEquipment,
        completionPercentage: progress,
      });
    });
  }

  async function handleGenerateModuleEPremisesEquipmentWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentPremisesSetupMode?: PremisesSetupModeType | '';
    currentPremisesLocationSummary?: string;
    currentMonthlyPremisesCost?: number;
    currentPremisesComplianceStatus?: PremisesComplianceStatusType | '';
    currentEquipmentItems?: EquipmentAssetItem[];
    mode?: 'POPULATE_ASSETS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Premises & Equipment Schedule (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        premisesSetupMode:
          (params.currentPremisesSetupMode as PremisesSetupModeType) ||
          'REMOTE_CLOUD_HOME_OFFICE',
        premisesLocationSummary: params.currentPremisesLocationSummary || '',
        monthlyPremisesAndUtilitiesCost:
          params.currentMonthlyPremisesCost ?? 95,
        premisesComplianceStatus:
          (params.currentPremisesComplianceStatus as PremisesComplianceStatusType) ||
          'NO_PERMIT_REQUIRED_REMOTE',
        equipmentItems: params.currentEquipmentItems || [],
        premisesAndLocationJustificationNarrative: '',
        equipmentRoiAndGrantComplianceNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleEPremisesEquipmentWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      currentPremisesSetupMode: params.currentPremisesSetupMode,
      currentPremisesLocationSummary: params.currentPremisesLocationSummary,
      currentMonthlyPremisesCost: params.currentMonthlyPremisesCost,
      currentPremisesComplianceStatus: params.currentPremisesComplianceStatus,
      currentEquipmentItems: params.currentEquipmentItems,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      premisesSetupMode: res.premisesSetupMode,
      premisesLocationSummary: res.premisesLocationSummary,
      monthlyPremisesAndUtilitiesCost: res.monthlyPremisesAndUtilitiesCost,
      premisesComplianceStatus: res.premisesComplianceStatus,
      equipmentItems: res.equipmentItems,
      premisesAndLocationJustificationNarrative:
        res.premisesAndLocationJustificationNarrative,
      equipmentRoiAndGrantComplianceNarrative:
        res.equipmentRoiAndGrantComplianceNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep3RiskRegister(
    riskRegister: RiskRegisterStep3Data,
    progress = 70
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_3',
            moduleEData: {
              ...(p.moduleEData || {}),
              riskRegister,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep3RiskRegisterAction({
        planId: currentPlan.id,
        riskRegister,
        completionPercentage: progress,
      });
    });
  }

  async function handleGenerateModuleERiskRegisterWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentSupplierRedundancyPosture?: SupplierRedundancyPostureType | '';
    currentLeadTimeBufferDays?: number;
    currentPrimarySuppliersSummary?: string;
    currentBackupSuppliersSummary?: string;
    currentRiskItems?: ProjectRiskRegisterItem[];
    mode?: 'POPULATE_RISKS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Risk Register & Supply-Chain Resilience (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        supplierRedundancyPosture:
          (params.currentSupplierRedundancyPosture as SupplierRedundancyPostureType) ||
          'DUAL_SOURCED_VERIFIED',
        leadTimeBufferDays: params.currentLeadTimeBufferDays ?? 7,
        primarySuppliersSummary: params.currentPrimarySuppliersSummary || '',
        backupSuppliersSummary: params.currentBackupSuppliersSummary || '',
        riskItems: params.currentRiskItems || [],
        supplyChainResilienceNarrative: '',
        riskManagementGovernanceNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleERiskRegisterWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      currentSupplierRedundancyPosture: params.currentSupplierRedundancyPosture,
      currentLeadTimeBufferDays: params.currentLeadTimeBufferDays,
      currentPrimarySuppliersSummary: params.currentPrimarySuppliersSummary,
      currentBackupSuppliersSummary: params.currentBackupSuppliersSummary,
      currentRiskItems: params.currentRiskItems,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      supplierRedundancyPosture: res.supplierRedundancyPosture,
      leadTimeBufferDays: res.leadTimeBufferDays,
      primarySuppliersSummary: res.primarySuppliersSummary,
      backupSuppliersSummary: res.backupSuppliersSummary,
      riskItems: res.riskItems,
      supplyChainResilienceNarrative: res.supplyChainResilienceNarrative,
      riskManagementGovernanceNarrative: res.riskManagementGovernanceNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep4SupportReturnsAndQc(
    supportReturnsAndQc: SupportReturnsAndQcStep4Data,
    progress = 80
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_4',
            moduleEData: {
              ...(p.moduleEData || {}),
              supportReturnsAndQc,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep4SupportReturnsAndQcAction({
        planId: currentPlan.id,
        supportReturnsAndQc,
        completionPercentage: progress,
      });
    });
  }

  async function handleGenerateModuleESupportReturnsAndQcWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentSupportOperatingModel?: SupportOperatingModelType | '';
    currentSupportResponseSla?: SupportResponseSlaType | '';
    currentReturnsAndWarrantyPolicy?: ReturnsAndWarrantyPolicyType | '';
    currentEstimatedReturnRatePercent?: number;
    currentCostPerReturnIncident?: number;
    currentWarrantyDurationMonths?: number;
    currentQcCheckpoints?: QcCheckpointItem[];
    mode?: 'POPULATE_QC_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Customer Support, Returns & QC SOP (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        supportOperatingModel:
          (params.currentSupportOperatingModel as SupportOperatingModelType) ||
          'SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2',
        supportResponseSla:
          (params.currentSupportResponseSla as SupportResponseSlaType) ||
          'SAME_BUSINESS_DAY_UNDER_4H',
        returnsAndWarrantyPolicy:
          (params.currentReturnsAndWarrantyPolicy as ReturnsAndWarrantyPolicyType) ||
          'STATUTORY_14_DAY_COOLING_OFF',
        estimatedReturnOrRefundRatePercent:
          params.currentEstimatedReturnRatePercent ?? 2.0,
        costPerReturnOrRemakeIncident:
          params.currentCostPerReturnIncident ?? 20,
        warrantyDurationMonths: params.currentWarrantyDurationMonths ?? 12,
        qcCheckpoints: params.currentQcCheckpoints || [],
        qualityControlAndStandardsNarrative: '',
        customerSupportAndReturnsNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleESupportReturnsAndQcWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      currentSupportOperatingModel: params.currentSupportOperatingModel,
      currentSupportResponseSla: params.currentSupportResponseSla,
      currentReturnsAndWarrantyPolicy: params.currentReturnsAndWarrantyPolicy,
      currentEstimatedReturnRatePercent:
        params.currentEstimatedReturnRatePercent,
      currentCostPerReturnIncident: params.currentCostPerReturnIncident,
      currentWarrantyDurationMonths: params.currentWarrantyDurationMonths,
      currentQcCheckpoints: params.currentQcCheckpoints,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      supportOperatingModel: res.supportOperatingModel,
      supportResponseSla: res.supportResponseSla,
      returnsAndWarrantyPolicy: res.returnsAndWarrantyPolicy,
      estimatedReturnOrRefundRatePercent:
        res.estimatedReturnOrRefundRatePercent,
      costPerReturnOrRemakeIncident: res.costPerReturnOrRemakeIncident,
      warrantyDurationMonths: res.warrantyDurationMonths,
      qcCheckpoints: res.qcCheckpoints,
      qualityControlAndStandardsNarrative:
        res.qualityControlAndStandardsNarrative,
      customerSupportAndReturnsNarrative:
        res.customerSupportAndReturnsNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep5PermitsAndInsurance(
    permitsAndInsurance: PermitsComplianceAndInsuranceStep5Data,
    progress = 90
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_5',
            moduleEData: {
              ...(p.moduleEData || {}),
              permitsAndInsurance,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep5PermitsAndInsuranceAction({
        planId: currentPlan.id,
        permitsAndInsurance,
        completionPercentage: progress,
      });
    });
  }

  async function handleGenerateModuleEPermitsAndInsuranceWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentRegulatorySectorPosture?: RegulatorySectorPostureType | '';
    currentDataPrivacyPosture?: DataPrivacyPostureType | '';
    currentInsuranceCoverageBundle?: InsuranceCoverageBundleType | '';
    currentEstimatedAnnualInsurancePremium?: number;
    currentSelectedInsuranceProviderName?: string;
    currentComplianceItems?: ComplianceChecklistItem[];
    mode?: 'POPULATE_COMPLIANCE_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Regulatory, GDPR & Startup Insurance Matcher (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        regulatorySectorPosture:
          (params.currentRegulatorySectorPosture as RegulatorySectorPostureType) ||
          'STANDARD_COMMERCIAL_UNREGULATED',
        otherRegulatorySectorPostureText: '',
        dataPrivacyPosture:
          (params.currentDataPrivacyPosture as DataPrivacyPostureType) ||
          'B2B_DATA_PROCESSOR_DPA_SCC',
        otherDataPrivacyPostureText: '',
        insuranceCoverageBundle:
          (params.currentInsuranceCoverageBundle as InsuranceCoverageBundleType) ||
          'TECH_SAAS_PI_CYBER',
        otherInsuranceCoverageBundleText: '',
        estimatedAnnualInsurancePremium:
          params.currentEstimatedAnnualInsurancePremium ?? 850,
        selectedInsuranceProviderName:
          params.currentSelectedInsuranceProviderName || '',
        complianceItems: params.currentComplianceItems || [],
        regulatoryAndComplianceNarrative: '',
        insuranceAndLiabilityGovernanceNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleEPermitsAndInsuranceWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      brainDumpText,
      coreProblem: effectiveCanvas.coreProblem,
      targetCustomer: effectiveCanvas.targetCustomer,
      proposedSolution: effectiveCanvas.proposedSolution,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      currentRegulatorySectorPosture: params.currentRegulatorySectorPosture,
      currentDataPrivacyPosture: params.currentDataPrivacyPosture,
      currentInsuranceCoverageBundle: params.currentInsuranceCoverageBundle,
      currentEstimatedAnnualInsurancePremium:
        params.currentEstimatedAnnualInsurancePremium,
      currentSelectedInsuranceProviderName:
        params.currentSelectedInsuranceProviderName,
      currentComplianceItems: params.currentComplianceItems,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      regulatorySectorPosture: res.regulatorySectorPosture,
      otherRegulatorySectorPostureText: res.otherRegulatorySectorPostureText,
      dataPrivacyPosture: res.dataPrivacyPosture,
      otherDataPrivacyPostureText: res.otherDataPrivacyPostureText,
      insuranceCoverageBundle: res.insuranceCoverageBundle,
      otherInsuranceCoverageBundleText: res.otherInsuranceCoverageBundleText,
      estimatedAnnualInsurancePremium: res.estimatedAnnualInsurancePremium,
      selectedInsuranceProviderName: res.selectedInsuranceProviderName,
      complianceItems: res.complianceItems,
      regulatoryAndComplianceNarrative: res.regulatoryAndComplianceNarrative,
      insuranceAndLiabilityGovernanceNarrative:
        res.insuranceAndLiabilityGovernanceNarrative,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveModuleEStep6BlindSpotAudit(
    blindSpotAudit: OperationsBlindSpotAuditStep6Data,
    progress = 100
  ) {
    return runWithAutosaveTracking(async () => {
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            currentModuleStep: 'MOD_E_STEP_6',
            moduleEData: {
              ...(p.moduleEData || {}),
              blindSpotAudit,
              lastSavedAt: new Date().toISOString(),
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleEStep6BlindSpotAuditAction({
        planId: currentPlan.id,
        blindSpotAudit,
        completionPercentage: progress,
      });
    });
  }

  async function handleGenerateModuleEBlindSpotAuditWithAi(params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    fulfillmentMode?: OperationsFulfillmentModeType | '';
    activeMinutesPerOrder?: number;
    directVariableCostPerOrder?: number;
    maxOrdersPerWeekCeiling?: number;
    premisesSetupMode?: PremisesSetupModeType | '';
    monthlyPremisesOverheadCost?: number;
    totalEquipmentCapexExVat?: number;
    supplierRedundancyPosture?: SupplierRedundancyPostureType | '';
    estimatedReturnRatePercent?: number;
    expectedReturnBufferPerOrder?: number;
    estimatedAnnualInsurancePremium?: number;
    selectedInsuranceProviderName?: string;
    currentReadinessConfidence?: OperationsReadinessConfidenceType | '';
    currentBlindSpots?: OperationsBlindSpotItem[];
    mode?: 'POPULATE_BLIND_SPOTS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Operations Blind-Spot Audit & Executive Brief (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        readinessConfidence:
          (params.currentReadinessConfidence as OperationsReadinessConfidenceType) ||
          'READY_FOR_V1_FULFILLMENT',
        blindSpots: params.currentBlindSpots || [],
        executiveOperationsSummaryNarrative: '',
        operationsToFinanceAndTeamHandshakeNarrative: '',
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await generateModuleEBlindSpotAuditWithAiAction({
      planId: currentPlan.id,
      planTitle: currentPlan.title,
      industryCategory: currentPlan.industryCategory,
      hqCountryCode: selectedCountry,
      baseCurrency: currentPlan.baseCurrency,
      selectedTrack: params.selectedTrack,
      otherProductTrackText: params.otherProductTrackText,
      fulfillmentMode: params.fulfillmentMode,
      activeMinutesPerOrder: params.activeMinutesPerOrder,
      directVariableCostPerOrder: params.directVariableCostPerOrder,
      maxOrdersPerWeekCeiling: params.maxOrdersPerWeekCeiling,
      premisesSetupMode: params.premisesSetupMode,
      monthlyPremisesOverheadCost: params.monthlyPremisesOverheadCost,
      totalEquipmentCapexExVat: params.totalEquipmentCapexExVat,
      supplierRedundancyPosture: params.supplierRedundancyPosture,
      estimatedReturnRatePercent: params.estimatedReturnRatePercent,
      expectedReturnBufferPerOrder: params.expectedReturnBufferPerOrder,
      estimatedAnnualInsurancePremium: params.estimatedAnnualInsurancePremium,
      selectedInsuranceProviderName: params.selectedInsuranceProviderName,
      currentReadinessConfidence: params.currentReadinessConfidence,
      currentBlindSpots: params.currentBlindSpots,
      mode: params.mode,
    });

    setSession((prev) => {
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      readinessConfidence: res.readinessConfidence,
      blindSpots: res.blindSpots,
      executiveOperationsSummaryNarrative:
        res.executiveOperationsSummaryNarrative,
      operationsToFinanceAndTeamHandshakeNarrative:
        res.operationsToFinanceAndTeamHandshakeNarrative,
      aiCoachTip: res.aiCoachTip,
      engineMode: res.engineMode,
    };
  }

  async function handleSaveMasterDocumentData(
    masterDocumentData: SavedMasterDocumentData
  ) {
    return runWithAutosaveTracking(async () => {
      const nowIso = new Date().toISOString();
      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) => {
          if (p.id !== currentPlan.id) return p;
          return {
            ...p,
            updatedAtIso: nowIso,
            masterDocumentData: {
              ...masterDocumentData,
              lastSavedAt: nowIso,
            },
          };
        });
        const updatedSession: BmuLocalSession = {
          ...prev,
          plans: updatedPlans,
        };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveMasterDocumentDataAction({
        planId: currentPlan.id,
        masterDocumentData: {
          ...masterDocumentData,
          lastSavedAt: nowIso,
        },
      });
    });
  }

  async function handleWeaveMasterDocumentStoryWithAi(
    facts: MasterDocumentVerifiedFacts
  ) {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Master Document Story Weaver (${aiCreditCheck.reason})`
      );
      return {
        allowed: false,
        reason: aiCreditCheck.reason,
        story: buildDeterministicMasterStory(facts),
        engineMode: 'smart-synthesizer' as const,
      };
    }

    const res = await weaveMasterDocumentStoryWithAiAction({
      planId: currentPlan.id,
      facts,
    });

    setSession((prev) => {
      const updatedPlans = prev.plans.map((p) => {
        if (p.id !== currentPlan.id) return p;
        return {
          ...p,
          masterDocumentData: {
            ...res.story,
            lastSavedAt: new Date().toISOString(),
          },
        };
      });
      const updatedSession: BmuLocalSession = {
        ...prev,
        entitlement: {
          ...prev.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? prev.entitlement.aiCreditsUsedThisMonth + 1,
        },
        plans: updatedPlans,
      };
      saveBmuSession(updatedSession);
      return updatedSession;
    });

    return {
      allowed: res.allowed,
      reason: res.reason,
      story: res.story,
      engineMode: res.engineMode,
    };
  }

  const effectiveCanvas: SavedConceptCanvas = conceptCanvas || {
    coreProblem: '',
    targetCustomer: '',
    proposedSolution: '',
    unfairAdvantage: '',
    revenueAndGrantFit: '',
  };

  // Live-computed 6-card Blind-Spot review that updates immediately as Steps 1-5 change
  const liveThingsToConsider: BlindSpotItem[] = buildDynamicModuleABlindSpots({
    planTitle: currentPlan.title,
    brainDumpText,
    industryCategory: currentPlan.industryCategory,
    hqCountryCode: selectedCountry,
    exportPotential: currentPlan.exportPotential,
    conceptCanvas: effectiveCanvas,
    founderMotivation,
    teamAndBudget,
    founderRealityCheck,
  });

  async function handleTidyUpNotesWithAi() {
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Note Tidying (${aiCreditCheck.reason})`
      );
      return;
    }

    setIsSynthesizing(true);
    setSynthesisBanner(null);

    try {
      const result = await generateModuleAConceptCanvasAction({
        userId: session.user.id,
        planId: currentPlan.id,
        planTitle: currentPlan.title,
        brainDumpText,
        industryCategory: currentPlan.industryCategory,
        hqCountryCode: selectedCountry,
        exportPotential: currentPlan.exportPotential,
        draftCanvas: effectiveCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
      });

      setConceptCanvas(result.canvas);
      setThingsToConsider(result.thingsToConsider);

      // Update local session store as well
      const updatedPlans = session.plans.map((p) =>
        p.id === currentPlan.id
          ? {
              ...p,
              brainDumpText,
              conceptCanvas: result.canvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: result.thingsToConsider,
            }
          : p
      );
      const updatedSession: BmuLocalSession = {
        ...session,
        entitlement: {
          ...session.entitlement,
          aiCreditsUsedThisMonth:
            result.creditsUsedAfter ??
            session.entitlement.aiCreditsUsedThisMonth + 1,
        },
        plans: updatedPlans,
      };
      setSession(updatedSession);
      saveBmuSession(updatedSession);

      setSynthesisBanner('✨ Your notes have been tidied up and saved!');
    } finally {
      setIsSynthesizing(false);
    }
  }

  async function handleSaveCanvasEdits(
    overrideGrantCheck?: SavedGrantEligibilityCheck | React.MouseEvent,
    options?: {
      silent?: boolean;
      blindSpotDecisions?: Record<string, 'ok' | 'fix' | 'park'>;
    }
  ) {
    if (activeEntitlement.isVaultReadonly) return;
    const planId = currentPlan.id;
    isModuleADirtyRef.current = false;
    isAnyUserEditInSessionRef.current = true;
    if (!options?.silent) {
      setIsSavingCanvas(true);
      setSynthesisBanner(null);
    }
    setGlobalSaveStatus('saving');
    try {
      const nowIso = new Date().toISOString();
      const toSave = effectiveCanvas;
      const validOverride =
        overrideGrantCheck &&
        typeof overrideGrantCheck === 'object' &&
        'legalEntityStage' in overrideGrantCheck
          ? (overrideGrantCheck as SavedGrantEligibilityCheck)
          : undefined;
      const grantCheckToSave: SavedGrantEligibilityCheck = validOverride
        ? {
            ...validOverride,
            lastCheckedAt: validOverride.lastCheckedAt || nowIso,
          }
        : grantEligibilityCheck;

      setSession((prev) => {
        const updatedPlans = prev.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                brainDumpText,
                conceptCanvas: toSave,
                founderMotivation,
                teamAndBudget,
                founderRealityCheck,
                grantEligibilityCheck: grantCheckToSave,
                thingsToConsider: liveThingsToConsider,
                ...(options?.blindSpotDecisions
                  ? { blindSpotDecisions: options.blindSpotDecisions }
                  : {}),
                updatedAtIso: nowIso,
              }
            : p
        );
        const updatedSession = { ...prev, plans: updatedPlans };
        saveBmuSession(updatedSession);
        return updatedSession;
      });

      await saveModuleACanvasEditsAction({
        planId,
        brainDumpText,
        exportPotential: currentPlan.exportPotential,
        canvas: toSave,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
        grantEligibilityCheck: grantCheckToSave,
        thingsToConsider: liveThingsToConsider,
        blindSpotDecisions: options?.blindSpotDecisions,
      });
      if (!options?.silent) {
        setConceptCanvas(toSave);
        setGrantEligibilityCheck(grantCheckToSave);
        setThingsToConsider(liveThingsToConsider);
        setIsEditingCanvas(false);
      }

      setGlobalSaveStatus('saved');
      setGlobalLastSavedAt(new Date());

      if (!options?.silent) {
        setSynthesisBanner(
          validOverride
            ? '✅ Your Grant Eligibility Check answers have been saved!'
            : '✅ Your notes and Step 6 Blind-Spot Review have been updated and saved!'
        );
      }
    } catch (err) {
      console.error('Failed to autosave Module A canvas edits:', err);
      setGlobalSaveStatus('error');
    } finally {
      if (!options?.silent) {
        setIsSavingCanvas(false);
      }
    }
  }

  const handleSaveCanvasEditsRef = useRef(handleSaveCanvasEdits);
  handleSaveCanvasEditsRef.current = handleSaveCanvasEdits;

  // Module A Automatic Background Autosave (500ms debounce on keystroke/edits)
  useEffect(() => {
    if (isModuleAFirstRenderRef.current) {
      isModuleAFirstRenderRef.current = false;
      skipModuleAAutosaveRef.current = false;
      return;
    }
    if (skipModuleAAutosaveRef.current) {
      skipModuleAAutosaveRef.current = false;
      return;
    }
    if (!hasHydratedLocationRef.current) return;
    if (activeEntitlement.isVaultReadonly) return;
    if (activeModule !== 'MOD_A_IDEATION') return;

    isModuleADirtyRef.current = true;
    isAnyUserEditInSessionRef.current = true;
    setGlobalSaveStatus('saving');

    const timer = setTimeout(() => {
      if (isModuleADirtyRef.current) {
        isModuleADirtyRef.current = false;
        void handleSaveCanvasEditsRef.current(undefined, { silent: true });
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [
    brainDumpText,
    conceptCanvas,
    founderMotivation,
    teamAndBudget,
    founderRealityCheck,
    grantEligibilityCheck,
  ]);

  // Flush any pending Module A edits if switching modules or unmounting
  useEffect(() => {
    if (activeModule !== 'MOD_A_IDEATION' && isModuleADirtyRef.current) {
      isModuleADirtyRef.current = false;
      void handleSaveCanvasEditsRef.current(undefined, { silent: true });
    }
  }, [activeModule]);

  // Window exit guard if save is actively in flight
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (globalSaveStatus === 'saving' || isModuleADirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [globalSaveStatus]);

  async function handleRunAiGrantPositioning(
    overrideGrantCheck?: SavedGrantEligibilityCheck
  ) {
    const activeCheck = overrideGrantCheck || grantEligibilityCheck;
    if (!aiCreditCheck.allowed) {
      setPaywallModalFeature(
        `AI Grant Positioning Advisor (${aiCreditCheck.reason})`
      );
      return;
    }

    setIsRunningGrantAdvisor(true);
    setSynthesisBanner(null);
    try {
      const res = await generateModuleAGrantPositioningAdviceAction({
        userId: session.user.id,
        planId: currentPlan.id,
        planTitle: currentPlan.title,
        hqCountryCode: selectedCountry,
        industryCategory: currentPlan.industryCategory,
        exportPotential: currentPlan.exportPotential,
        brainDumpText,
        canvas: effectiveCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
        grantCheck: activeCheck,
      });

      const updatedGrantCheck: SavedGrantEligibilityCheck = {
        ...activeCheck,
        aiGrantPositioningAdvice: res.positioningTips,
        aiEngineUsed: res.engineMode,
        lastCheckedAt: new Date().toISOString(),
      };
      const updatedCanvas: SavedConceptCanvas = {
        ...effectiveCanvas,
        revenueAndGrantFit: res.updatedRevenueAndGrantFit,
      };

      setGrantEligibilityCheck(updatedGrantCheck);
      setConceptCanvas(updatedCanvas);

      const updatedPlans = session.plans.map((p) =>
        p.id === currentPlan.id
          ? {
              ...p,
              conceptCanvas: updatedCanvas,
              grantEligibilityCheck: updatedGrantCheck,
            }
          : p
      );
      const updatedSession: BmuLocalSession = {
        ...session,
        entitlement: {
          ...session.entitlement,
          aiCreditsUsedThisMonth:
            res.creditsUsedAfter ?? session.entitlement.aiCreditsUsedThisMonth + 1,
        },
        plans: updatedPlans,
      };
      setSession(updatedSession);
      saveBmuSession(updatedSession);

      setSynthesisBanner(
        '🎯 Revealed your qualified grants, AI Grant Positioning Strategy, and synced Box 5 (Revenue & Grant Fit)!'
      );
    } finally {
      setIsRunningGrantAdvisor(false);
    }
  }

  // Step 7: Live-Synced Startup Concept & Readiness Brief Data + Readiness Checklist
  const [showBriefPreview, setShowBriefPreview] = useState(true);
  const [briefCopied, setBriefCopied] = useState(false);

  const briefGeneratedDate = new Date().toLocaleDateString('en-IE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const canvasBoxValues = [
    effectiveCanvas.coreProblem,
    effectiveCanvas.targetCustomer,
    effectiveCanvas.proposedSolution,
    effectiveCanvas.unfairAdvantage,
    effectiveCanvas.revenueAndGrantFit,
  ];
  const filledCanvasBoxesCount = canvasBoxValues.filter(
    (val) => val.trim().length > 5
  ).length;

  const trackCaps = getPlanTrackCapabilities(
    selectedCountry,
    currentPlan.fundingTrackMode
  );
  const isGrantCheckerSupported =
    trackCaps.isGrantsEnabled &&
    isGrantCheckerSupportedForCountry(selectedCountry);
  const liveGrantEvaluation = isGrantCheckerSupported
    ? evaluateModuleAGrantEligibility({
        hqCountryCode: selectedCountry,
        exportPotential: currentPlan.exportPotential,
        industryCategory: currentPlan.industryCategory,
        brainDumpText,
        conceptCanvas: effectiveCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
        grantCheck: grantEligibilityCheck,
      })
    : null;

  const moduleAReadinessSteps = [
    {
      stepNumber: 1,
      label: 'Raw Idea Capture',
      isComplete: (brainDumpText?.trim()?.length ?? 0) >= 20,
      summary:
        (brainDumpText?.trim()?.length ?? 0) >= 20
          ? `${brainDumpText.trim().split(/\s+/).length} words captured`
          : 'Write your raw idea in Step 1 (at least a sentence)',
    },
    {
      stepNumber: 2,
      label: '1-Page Concept Canvas',
      isComplete: filledCanvasBoxesCount === 5,
      summary:
        filledCanvasBoxesCount === 5
          ? 'All 5/5 concept canvas boxes answered'
          : `${filledCanvasBoxesCount}/5 concept boxes answered in Step 2`,
    },
    {
      stepNumber: 3,
      label: 'Personal Ambition & Weekly Time',
      isComplete: Boolean(
        founderMotivation?.primaryMotivation &&
          founderMotivation?.weeklyHoursAvailable &&
          (founderMotivation?.twelveMonthSuccessVision?.trim()?.length ?? 0) > 5
      ),
      summary:
        (founderMotivation?.twelveMonthSuccessVision?.trim()?.length ?? 0) > 5
          ? `${MOTIVATION_LABELS[founderMotivation.primaryMotivation]?.replace(/^[^\w]+/, '') || 'Vision'} • ${WEEKLY_HOURS_LABELS[founderMotivation.weeklyHoursAvailable] || 'Hours'}`
          : 'Add your 12-month success vision note in Step 3',
    },
    {
      stepNumber: 4,
      label: 'Team Structure & Starting Budget',
      isComplete: Boolean(
        teamAndBudget?.teamStructureType &&
          teamAndBudget?.skillCoverage &&
          teamAndBudget?.startingBudgetBracket
      ),
      summary:
        teamAndBudget?.teamStructureType && teamAndBudget?.startingBudgetBracket
          ? `${TEAM_STRUCTURE_LABELS[teamAndBudget.teamStructureType]?.replace(/^[^\w]+/, '') || 'Team'} • ${formatStartingBudgetBracket(teamAndBudget.startingBudgetBracket, countryPack.defaultCurrency)}`
          : 'Select your team setup & starting budget in Step 4',
    },
    {
      stepNumber: 5,
      label: 'Reality Check & Non-Negotiables',
      isComplete: Boolean(
        founderRealityCheck?.industryConnection &&
          founderRealityCheck?.personalIncomeUrgency &&
          (Array.isArray(founderRealityCheck?.dealbreakers) ? founderRealityCheck.dealbreakers.length : 0) > 0 &&
          founderRealityCheck?.growthTradeoff &&
          founderRealityCheck?.biggestWorryPreset
      ),
      summary:
        founderRealityCheck?.biggestWorryPreset
          ? `${Array.isArray(founderRealityCheck?.dealbreakers) ? founderRealityCheck.dealbreakers.length : 0} dealbreaker(s) • ${GROWTH_TRADEOFF_LABELS[founderRealityCheck?.growthTradeoff]?.replace(/^[^\w]+/, '') || 'Custom Tradeoff'}`
          : 'Select your fit check & #1 worry in Step 5',
    },
    ...(isGrantCheckerSupported && liveGrantEvaluation
      ? [
          {
            stepNumber: 6,
            label: 'Grant & Funding Eligibility Check',
            isComplete: Boolean(grantEligibilityCheck?.lastCheckedAt),
            summary: grantEligibilityCheck?.lastCheckedAt
              ? `${liveGrantEvaluation.qualifiesNowGrants.length} Qualified Now (${liveGrantEvaluation.immediateQualifiedPoolFormatted}) • ${liveGrantEvaluation.unlockableNextGrants.length} Phase 2`
              : 'Click "Check What Grants I Qualify For" in Step 6',
          },
          {
            stepNumber: 7,
            label: 'Co-Founder Blind-Spot Review',
            isComplete:
              (liveThingsToConsider?.length ?? 0) >= 6 && filledCanvasBoxesCount === 5,
            summary:
              filledCanvasBoxesCount === 5
                ? `${liveThingsToConsider?.length ?? 0} tailored blind-spot cards reviewed`
                : `${liveThingsToConsider?.length ?? 0} live cards adapting as you answer Steps 1–6`,
          },
        ]
      : [
          {
            stepNumber: 6,
            label: 'Co-Founder Blind-Spot Review',
            isComplete:
              (liveThingsToConsider?.length ?? 0) >= 6 && filledCanvasBoxesCount === 5,
            summary:
              filledCanvasBoxesCount === 5
                ? `${liveThingsToConsider?.length ?? 0} tailored blind-spot cards reviewed`
                : `${liveThingsToConsider?.length ?? 0} live cards adapting as you answer Steps 1–5`,
          },
        ]),
  ];

  const totalReadinessStepsCount = moduleAReadinessSteps.length;
  const completedReadinessCount = moduleAReadinessSteps.filter(
    (s) => s.isComplete
  ).length;
  const blindSpotStepNumber = isGrantCheckerSupported ? 7 : 6;
  const blindSpotStepId = `mod-a-step-${blindSpotStepNumber}`;
  const briefStepNumber = isGrantCheckerSupported ? 8 : 7;
  const briefStepId = isGrantCheckerSupported ? 'mod-a-step-8' : 'mod-a-step-7';

  // Auto-open the first incomplete step on plan entry instead of leaving all steps collapsed
  useEffect(() => {
    if (
      activeModule === 'MOD_A_IDEATION' &&
      !isDashboardOpen &&
      openStep === 0 &&
      hasAutoOpenedModuleAStepRef.current !== currentPlan.id
    ) {
      hasAutoOpenedModuleAStepRef.current = currentPlan.id;
      const firstIncomplete = moduleAReadinessSteps.find((s) => !s.isComplete);
      setOpenStep(firstIncomplete ? firstIncomplete.stepNumber : briefStepNumber);
    }
  }, [activeModule, isDashboardOpen, openStep, currentPlan.id, briefStepNumber, moduleAReadinessSteps]);

  // Granular live progress percentage across all required inputs in Module A (excluding optional note fields)
  const moduleACheckpoints = [
    (brainDumpText?.trim()?.length ?? 0) >= 20,
    (effectiveCanvas?.coreProblem?.trim()?.length ?? 0) > 5,
    (effectiveCanvas?.targetCustomer?.trim()?.length ?? 0) > 5,
    (effectiveCanvas?.proposedSolution?.trim()?.length ?? 0) > 5,
    (effectiveCanvas?.unfairAdvantage?.trim()?.length ?? 0) > 5,
    (effectiveCanvas?.revenueAndGrantFit?.trim()?.length ?? 0) > 5,
    Boolean(founderMotivation?.primaryMotivation),
    Boolean(founderMotivation?.weeklyHoursAvailable),
    (founderMotivation?.twelveMonthSuccessVision?.trim()?.length ?? 0) > 5,
    Boolean(teamAndBudget?.teamStructureType),
    Boolean(teamAndBudget?.skillCoverage),
    Boolean(teamAndBudget?.startingBudgetBracket),
    Boolean(founderRealityCheck?.industryConnection),
    Boolean(founderRealityCheck?.personalIncomeUrgency),
    (Array.isArray(founderRealityCheck?.dealbreakers) ? founderRealityCheck.dealbreakers.length : 0) > 0,
    Boolean(founderRealityCheck?.growthTradeoff),
    Boolean(founderRealityCheck?.biggestWorryPreset),
    (liveThingsToConsider?.length ?? 0) >= 6,
  ];
  const moduleAProgressPercent = Math.round(
    (moduleACheckpoints.filter(Boolean).length / moduleACheckpoints.length) *
      100
  );

  const savedBeachhead = currentPlan.moduleBData?.beachhead;
  const savedStep2Competitors =
    currentPlan.moduleBData?.competitorsAndStatusQuo;
  const savedStep3MarketSizing = currentPlan.moduleBData?.marketSizing;
  const savedStep4CompetitiveWedge = currentPlan.moduleBData?.competitiveWedge;
  const step1ModBScore = savedBeachhead?.beachheadSegment ? 20 : 0;
  const step2ModBScore =
    (savedStep2Competitors?.competitors || []).length ||
    savedStep2Competitors?.whySwitchOneSentence
      ? 20
      : 0;
  const step3ModBScore = (savedStep3MarketSizing?.segments || []).some(
    (s) => (s?.pricePerCustomerInput?.trim()?.length ?? 0) > 0
  )
    ? 20
    : 0;
  const step4ModBScore =
    savedStep4CompetitiveWedge?.competitiveEdgeSummary?.trim() ||
    (savedStep4CompetitiveWedge?.unfairAdvantages || []).length
      ? 20
      : 0;
  const step5ModBScore =
    (currentPlan.moduleBData?.thingsToConsider?.length ?? 0) > 0 ? 20 : 0;
  const totalModBScore =
    step1ModBScore +
    step2ModBScore +
    step3ModBScore +
    step4ModBScore +
    step5ModBScore;
  const moduleBProgressPercent =
    totalModBScore > 0
      ? totalModBScore
      : activeModule === 'MOD_B_MARKET'
        ? 10
        : 0;

  const savedSurveys = currentPlan.moduleCData?.surveys || [];
  const savedInterviewLogs = currentPlan.moduleCData?.interviewLogs || [];
  const hasSurveyWithQuestions = (savedSurveys || []).some(
    (s) => (s?.questions || []).length > 0 && (s?.title?.trim()?.length ?? 0) > 0
  );
  const hasLoggedInterviews = (savedInterviewLogs || []).length > 0;
  const hasSurveyResponses = (savedSurveys || []).some((s) => (s?.responses || []).length > 0);
  const hasSurveyInsightsOrBlindSpots =
    (savedSurveys || []).some((s) => Boolean(s?.aiInsightsSummary)) ||
    (currentPlan.moduleCData?.thingsToConsider?.length ?? 0) > 0;
  const totalModCScore =
    !hasSurveyWithQuestions && !hasLoggedInterviews
      ? 0
      : (hasSurveyWithQuestions || hasLoggedInterviews ? 50 : 0) +
        (hasSurveyResponses || hasLoggedInterviews ? 25 : 0) +
        (hasSurveyInsightsOrBlindSpots ? 25 : 0);
  const moduleCProgressPercent =
    totalModCScore > 0
      ? totalModCScore
      : activeModule === 'MOD_C_SURVEYS_FEEDBACK'
        ? 10
        : 0;

  const savedModDVehicle = currentPlan.moduleDData?.productVehicle;
  const savedModDChannelMatrix = currentPlan.moduleDData?.channelMatrix;
  const savedModDScopeFilter = currentPlan.moduleDData?.scopeFilter;
  const savedModDBuildVsBuy = currentPlan.moduleDData?.buildVsBuy;
  const savedModDWorkPackages = currentPlan.moduleDData?.workPackagesAndFlow;
  const savedModDBlindSpotAudit = currentPlan.moduleDData?.blindSpotAudit;
  const step1ModDScore = savedModDVehicle
    ? (savedModDVehicle.ahaMomentNarrative?.trim()?.length ?? 0) > 10 &&
      (savedModDVehicle.whyThisVehicleFitsCustomer?.trim()?.length ?? 0) > 10
      ? 18
      : 10
    : 0;
  const step2ModDScore = savedModDChannelMatrix
    ? (savedModDChannelMatrix.rentToOwnBridgeStrategy?.trim()?.length ?? 0) > 10 &&
      (savedModDChannelMatrix.channelWhyItFitsNotes?.trim()?.length ?? 0) > 10
      ? 16
      : 8
    : 0;
  const step3ModDScore = savedModDScopeFilter
    ? (savedModDScopeFilter.items || []).some((i) => i.bucket === 'MUST_HAVE_V1') &&
      (savedModDScopeFilter.whatWeRefuseToBuildInV1Narrative?.trim()?.length ?? 0) > 10 &&
      (savedModDScopeFilter.whyThisLeanV1WinsFasterNarrative?.trim()?.length ?? 0) > 10
      ? 16
      : 8
    : 0;
  const step4ModDScore = savedModDBuildVsBuy
    ? (savedModDBuildVsBuy.items || []).some((i) => i.tier === 'BUILD_IN_HOUSE') &&
      (savedModDBuildVsBuy.secretSauceInHouseNarrative?.trim()?.length ?? 0) > 10 &&
      (savedModDBuildVsBuy.whyBuyAndPartnerSavesTimeNarrative?.trim()?.length ?? 0) > 10
      ? 16
      : 8
    : 0;
  const step5ModDScore = savedModDWorkPackages
    ? (savedModDWorkPackages.workPackages || []).length > 0 &&
      (savedModDWorkPackages.technicalMeritAndInnovationNarrative?.trim()?.length ?? 0) > 10 &&
      (savedModDWorkPackages.bottleneckAndDeRiskingNarrative?.trim()?.length ?? 0) > 10
      ? 18
      : 9
    : 0;
  const step6ModDScore = savedModDBlindSpotAudit
    ? savedModDBlindSpotAudit.readinessConfidence &&
      ((savedModDBlindSpotAudit.executiveProductBriefSummary?.trim()?.length ?? 0) > 10 ||
        (savedModDBlindSpotAudit.blindSpots || []).length > 0)
      ? 16
      : 8
    : 0;
  const totalModDScore =
    step1ModDScore +
    step2ModDScore +
    step3ModDScore +
    step4ModDScore +
    step5ModDScore +
    step6ModDScore;
  const moduleDProgressPercent =
    savedModDBlindSpotAudit &&
    (Boolean(savedModDBlindSpotAudit.executiveProductBriefSummary?.trim()) ||
      (savedModDBlindSpotAudit.blindSpots || []).length > 0) &&
    Boolean(savedModDVehicle) &&
    Boolean(savedModDChannelMatrix) &&
    Boolean(savedModDScopeFilter) &&
    Boolean(savedModDBuildVsBuy) &&
    Boolean(savedModDWorkPackages)
      ? 100
      : totalModDScore > 0
        ? Math.min(100, totalModDScore)
        : activeModule === 'MOD_D_PRODUCT_BUILD'
          ? 10
          : 0;

  const savedModEBlueprint = currentPlan.moduleEData?.operationsBlueprint;
  const savedModEPremisesEquipment =
    currentPlan.moduleEData?.premisesAndEquipment;
  const savedModERiskRegister = currentPlan.moduleEData?.riskRegister;
  const savedModESupport = currentPlan.moduleEData?.supportReturnsAndQc;
  const savedModECompliance = currentPlan.moduleEData?.permitsAndInsurance;
  const savedModEBlindSpotAudit = currentPlan.moduleEData?.blindSpotAudit;
  const step1ModEScore = savedModEBlueprint
    ? (savedModEBlueprint.orderLifecycleStages || []).length >= 3 &&
      (savedModEBlueprint.endToEndFulfillmentNarrative?.trim()?.length ?? 0) > 10 &&
      (savedModEBlueprint.scalingAndBottleneckDeRiskingNarrative?.trim()?.length ?? 0) > 10
      ? 20
      : 12
    : 0;
  const step2ModEScore = savedModEPremisesEquipment
    ? (savedModEPremisesEquipment.equipmentItems || []).length >= 1 &&
      (savedModEPremisesEquipment.equipmentRoiAndGrantComplianceNarrative?.trim()?.length ?? 0) > 10
      ? 20
      : 12
    : 0;
  const step3ModEScore = (savedModERiskRegister?.riskItems || []).length ? 15 : 0;
  const step4ModEScore = (savedModESupport?.qcCheckpoints || []).length ? 15 : 0;
  const step5ModEScore = (savedModECompliance?.complianceItems || []).length ? 15 : 0;
  const step6ModEScore = (savedModEBlindSpotAudit?.blindSpots || []).length ? 15 : 0;
  const totalModEScore =
    step1ModEScore +
    step2ModEScore +
    step3ModEScore +
    step4ModEScore +
    step5ModEScore +
    step6ModEScore;
  const moduleEProgressPercent =
    Boolean(savedModEBlindSpotAudit?.executiveOperationsSummaryNarrative?.trim()) &&
    step1ModEScore > 0 &&
    step2ModEScore > 0 &&
    step3ModEScore > 0
      ? 100
      : totalModEScore > 0
        ? Math.min(100, totalModEScore)
        : activeModule === 'MOD_E_OPERATIONS'
          ? 10
          : 0;

  const savedModFStep1 = currentPlan.moduleFData?.promoterProfiles;
  const savedModFStep2 = currentPlan.moduleFData?.step2RoleMatrixData;
  const savedModFStep3 = currentPlan.moduleFData?.step3SurvivalBudgetData;
  const savedModFStep4 = currentPlan.moduleFData?.step4AlignmentData;
  const savedModFStep5 = currentPlan.moduleFData?.step5HiringPlanData;
  const savedModFStep6 = currentPlan.moduleFData?.step6BlindSpotAuditData;

  const step1ModFScore = savedModFStep1
    ? (savedModFStep1.teamMembers && savedModFStep1.teamMembers.length >= 1) ||
      Boolean(savedModFStep1.teamStructurePosture)
      ? savedModFStep1.teamMembers &&
        savedModFStep1.teamMembers.length >= 1 &&
        savedModFStep1.teamMembers.every(
          (m) => m.fullName?.trim() && m.jobTitle?.trim()
        )
        ? 20
        : 10
      : 0
    : 0;

  const step2ModFScore = savedModFStep2
    ? savedModFStep2.hatAssignments &&
      savedModFStep2.hatAssignments.some(
        (h) => h.primaryOwnerMemberId && h.primaryOwnerMemberId !== 'UNASSIGNED'
      )
      ? savedModFStep2.hatAssignments.filter(
          (h) =>
            h.primaryOwnerMemberId && h.primaryOwnerMemberId !== 'UNASSIGNED'
        ).length === 7
        ? 20
        : 12
      : 0
    : 0;

  const step3ModFScore = savedModFStep3
    ? savedModFStep3.founderBudgets && savedModFStep3.founderBudgets.length > 0
      ? savedModFStep3.founderBudgets.some(
          (b) =>
            (b.housingAndUtilities || 0) +
              (b.groceriesAndEssentials || 0) +
              (b.transportAndCommute || 0) >
            0
        )
        ? 20
        : 12
      : 0
    : 0;

  const step4ModFScore = savedModFStep4
    ? savedModFStep4.responses && savedModFStep4.responses.length > 0
      ? savedModFStep4.responses.some(
          (r) => Object.keys(r.answers || {}).length >= 12
        ) || savedModFStep4.isRevealed
        ? 20
        : 12
      : 0
    : 0;

  const step5ModFScore = savedModFStep5
    ? savedModFStep5.roles && savedModFStep5.roles.length > 0
      ? Boolean(savedModFStep5.hiringPosture) &&
        savedModFStep5.roles.every((r) => r.title?.trim().length > 0)
        ? 20
        : 12
      : 0
    : 0;

  const step6ModFScore = savedModFStep6
    ? savedModFStep6.executiveTeamCapabilityNarrative?.trim().length > 20 ||
      Boolean(savedModFStep6.readinessConfidence) ||
      (savedModFStep6.blindSpots && savedModFStep6.blindSpots.length > 0) ||
      (currentPlan.moduleFData?.thingsToConsider?.length ?? 0) > 0
      ? 20
      : 0
    : 0;

  const totalModFScore =
    step1ModFScore +
    step2ModFScore +
    step3ModFScore +
    step4ModFScore +
    step5ModFScore +
    step6ModFScore;

  const moduleFProgressPercent =
    currentPlan.moduleFData?.completionPercentage &&
    currentPlan.moduleFData.completionPercentage > totalModFScore
      ? currentPlan.moduleFData.completionPercentage
      : totalModFScore > 0
        ? Math.min(100, totalModFScore)
        : activeModule === 'MOD_F_COFOUNDER_TEAM'
          ? 10
          : 0;

  // Module H Progress Calculation (Steps 1–5)
  const savedModHStep1 = currentPlan.moduleHData?.step1RevenueModel;
  const savedModHStep2 = currentPlan.moduleHData?.step2PricingTiers;
  const savedModHStep3 = currentPlan.moduleHData?.step3BreakevenCalculator;
  const savedModHStep4 = currentPlan.moduleHData?.step4SalesAssumptions;
  const savedModHStep5 = currentPlan.moduleHData?.step5RevenueBrief;

  const step1ModHScore = savedModHStep1
    ? Boolean(savedModHStep1.revenueModelVehicle) &&
      Boolean(savedModHStep1.offeringStructure) &&
      Boolean(savedModHStep1.valueMetric?.trim())
      ? 20
      : 10
    : 0;

  const step2ModHScore = savedModHStep2
    ? savedModHStep2.tiers && savedModHStep2.tiers.length > 0
      ? savedModHStep2.tiers.some((t) => (t.priceNetOfTax ?? 0) > 0 || (t.priceGross ?? 0) > 0 || t.name?.trim().length > 0)
        ? 20
        : 10
      : 0
    : 0;

  const step3ModHScore = savedModHStep3
    ? Boolean(
        (savedModHStep3.activePriceSlider ?? 0) > 0 ||
        (savedModHStep3.activeCustomerSlider ?? 0) > 0 ||
        (savedModHStep3.yearTargets && savedModHStep3.yearTargets.length > 0) ||
        (savedModHStep3.breakevenNarrative?.trim().length ?? 0) > 10
      )
      ? 20
      : 10
    : 0;

  const step4ModHScore = savedModHStep4
    ? Boolean(
        (savedModHStep4.expectedConversionRatePercent ?? 0) > 0 ||
        (savedModHStep4.salesCycleDays ?? 0) > 0 ||
        (savedModHStep4.teamMonthlyCapacityCap ?? 0) > 0 ||
        (savedModHStep4.writtenAssumptionsNarrative?.trim().length ?? 0) > 10
      )
      ? 20
      : 10
    : 0;

  const step5ModHScore = savedModHStep5
    ? Boolean(
        (savedModHStep5.executiveCommercialSummaryNarrative?.trim().length ?? 0) > 20 ||
        savedModHStep5.revenueReadinessConfidence ||
        (savedModHStep5.blindSpots && savedModHStep5.blindSpots.length > 0) ||
        (currentPlan.moduleHData?.thingsToConsider?.length ?? 0) > 0
      )
      ? 20
      : 0
    : 0;

  const totalModHScore =
    step1ModHScore +
    step2ModHScore +
    step3ModHScore +
    step4ModHScore +
    step5ModHScore;

  const moduleHProgressPercent =
    currentPlan.moduleHData?.completionPercentage &&
    currentPlan.moduleHData.completionPercentage > totalModHScore
      ? currentPlan.moduleHData.completionPercentage
      : totalModHScore > 0
        ? Math.min(100, totalModHScore)
        : activeModule === 'MOD_H_REVENUE'
          ? 10
          : 0;

  // Module I Progress Calculation (Step 1)
  const savedModIStep1 = currentPlan.moduleIData?.step1Positioning;
  const step1ModIScore = savedModIStep1
    ? Boolean(savedModIStep1.elevatorHook140?.trim()) &&
      Boolean(savedModIStep1.positioningFormula?.targetCustomer?.trim()) &&
      Boolean(savedModIStep1.positioningFormula?.customerProblem?.trim())
      ? 25
      : 15
    : 0;

  const totalModIScore = step1ModIScore;

  const moduleIProgressPercent =
    currentPlan.moduleIData?.completionPercentage &&
    currentPlan.moduleIData.completionPercentage > totalModIScore
      ? currentPlan.moduleIData.completionPercentage
      : totalModIScore > 0
        ? Math.min(100, totalModIScore)
        : activeModule === 'MOD_I_MARKETING'
          ? 10
          : 0;

  const savedModJStep1 = currentPlan.moduleJData?.step1OverheadsTax;
  const step1ModJScore = savedModJStep1
    ? (savedModJStep1.overheadLineItems?.length || 0) >= 2 &&
      Boolean(savedModJStep1.overheadsAndTaxNarrative?.trim())
      ? 20
      : 10
    : 0;

  const savedModJStep2 = currentPlan.moduleJData?.step2WorkingCapital;
  const step2ModJScore = savedModJStep2
    ? Boolean(savedModJStep2.customerCollectionTiming) &&
      Boolean(savedModJStep2.workingCapitalNarrative?.trim())
      ? 20
      : 10
    : 0;

  const savedModJStep3 = currentPlan.moduleJData?.step3CashflowGap;
  const step3ModJScore = savedModJStep3
    ? (savedModJStep3.fundingSources?.length || 0) >= 1 &&
      Boolean(savedModJStep3.fundingGapNarrative?.trim())
      ? 20
      : 10
    : 0;

  const savedModJStep4 = currentPlan.moduleJData?.step4Statements;
  const step4ModJScore = savedModJStep4
    ? Boolean(savedModJStep4.activeStressScenario) &&
      Boolean(savedModJStep4.writtenFinancialAssumptionsBlock?.trim())
      ? 20
      : 10
    : 0;

  const savedModJStep5 = currentPlan.moduleJData?.step5FinanceBrief;
  const step5ModJScore = savedModJStep5
    ? Boolean(savedModJStep5.executiveFinancialSummaryNarrative?.trim()) &&
      Boolean(savedModJStep5.financeReadinessConfidence)
      ? 20
      : 10
    : 0;

  const totalModJScore =
    step1ModJScore +
    step2ModJScore +
    step3ModJScore +
    step4ModJScore +
    step5ModJScore;

  const moduleJProgressPercent =
    currentPlan.moduleJData?.completionPercentage &&
    currentPlan.moduleJData.completionPercentage > totalModJScore
      ? currentPlan.moduleJData.completionPercentage
      : totalModJScore > 0
        ? Math.min(100, totalModJScore)
        : activeModule === 'MOD_J_FINANCE'
          ? 10
          : 0;

  const moduleGProgressPercent =
    currentPlan.moduleGData?.completionPercentage || 0;
  const modK = currentPlan.moduleKData;
  const computedModKScore =
    (modK?.step1Audit ? 25 : 0) +
    (modK?.step2CapitalStack ? 25 : 0) +
    (modK?.step3ReimbursementBridge ? 15 : 0) +
    (modK?.step4TaxRelief ? 15 : 0) +
    (modK?.step5FundingBrief?.executiveSummary?.trim() ? 20 : 0);
  const moduleKProgressPercent = Math.max(
    currentPlan.moduleKData?.completionPercentage || 0,
    computedModKScore,
    activeModule === 'MOD_K_GRANTS_FUNDING' ? 15 : 0
  );
  const hasCompiledStudioVersion = Boolean(
    (currentPlan.moduleLData?.versions || []).some((v) =>
      (v.sections || []).some(
        (s) => (s.compiledResponseText || '').trim().length >= 30
      )
    ) ||
      (currentPlan.moduleLData?.step3Compiler?.sections || []).some(
        (s) => (s.compiledResponseText || '').trim().length >= 30
      )
  );
  const moduleLProgressPercent =
    currentPlan.moduleLData?.completionPercentage ||
    (hasCompiledStudioVersion
      ? 100
      : activeModule === 'MOD_L_BUSINESS_PLAN'
        ? 20
        : 0);

  const masterDocChapterPills: Array<{
    short: string;
    code: ModuleCode;
    progress: number;
  }> = [
    { short: 'A', code: 'MOD_A_IDEATION', progress: moduleAProgressPercent },
    { short: 'B', code: 'MOD_B_MARKET', progress: moduleBProgressPercent },
    {
      short: 'C',
      code: 'MOD_C_SURVEYS_FEEDBACK',
      progress: moduleCProgressPercent,
    },
    {
      short: 'D',
      code: 'MOD_D_PRODUCT_BUILD',
      progress: moduleDProgressPercent,
    },
    { short: 'F', code: 'MOD_F_COFOUNDER_TEAM', progress: moduleFProgressPercent },
    { short: 'E', code: 'MOD_E_OPERATIONS', progress: moduleEProgressPercent },
    { short: 'G', code: 'MOD_G_LAUNCHPAD', progress: moduleGProgressPercent },
    { short: 'H', code: 'MOD_H_REVENUE', progress: moduleHProgressPercent },
    { short: 'I', code: 'MOD_I_MARKETING', progress: moduleIProgressPercent },
    { short: 'J', code: 'MOD_J_FINANCE', progress: moduleJProgressPercent },
    { short: 'K', code: 'MOD_K_GRANTS_FUNDING', progress: moduleKProgressPercent },
    { short: 'L', code: 'MOD_L_BUSINESS_PLAN', progress: moduleLProgressPercent },
  ];
  const syncedChaptersCount = masterDocChapterPills.filter(
    (c) => c.progress > 0
  ).length;
  const overallSyncedProgressPercent = Math.round(
    masterDocChapterPills.reduce((acc, c) => acc + c.progress, 0) /
      masterDocChapterPills.length
  );

  const dashboardGrantReadiness = evaluatePlanGrantReadiness(currentPlan);

  const effectiveModulesList = MODULES_LIST.map((mod) => {
    if (!trackCaps.isGrantsEnabled) {
      if (mod.code === 'MOD_E_OPERATIONS') {
        return {
          ...mod,
          subtitle: 'Fulfillment, Premises & Asset Schedule & 4-Category Risk Table',
        };
      }
      if (mod.code === 'MOD_K_GRANTS_FUNDING') {
        return {
          ...mod,
          title: 'Capital & Funding Strategy Hub',
          subtitle: 'Founder Equity, Bank Loans, Angel Syndicates & Runway Architecture',
        };
      }
      if (mod.code === 'MOD_L_BUSINESS_PLAN') {
        return {
          ...mod,
          title: 'Living Business Plan & Investor Compiler',
          subtitle: 'Commercial Business Plan, Financial Pack & AI Pre-Flight Audit',
        };
      }
    }
    return mod;
  });

  const dashboardModuleProgressList = effectiveModulesList.map((mod) => {
    const access = canAccessModule(activeEntitlement, mod.code);
    const modProgress =
      mod.code === 'MOD_A_IDEATION'
        ? moduleAProgressPercent
        : mod.code === 'MOD_B_MARKET'
          ? moduleBProgressPercent
          : mod.code === 'MOD_C_SURVEYS_FEEDBACK'
            ? moduleCProgressPercent
            : mod.code === 'MOD_D_PRODUCT_BUILD'
              ? moduleDProgressPercent
              : mod.code === 'MOD_E_OPERATIONS'
                ? moduleEProgressPercent
                : mod.code === 'MOD_F_COFOUNDER_TEAM'
                  ? moduleFProgressPercent
                  : mod.code === 'MOD_G_LAUNCHPAD'
                    ? moduleGProgressPercent
                    : mod.code === 'MOD_H_REVENUE'
                      ? moduleHProgressPercent
                      : mod.code === 'MOD_I_MARKETING'
                        ? moduleIProgressPercent
                        : mod.code === 'MOD_J_FINANCE'
                          ? moduleJProgressPercent
                          : mod.code === 'MOD_K_GRANTS_FUNDING'
                            ? moduleKProgressPercent
                            : mod.code === 'MOD_L_BUSINESS_PLAN'
                              ? moduleLProgressPercent
                              : mod.progress;
    return {
      code: mod.code,
      short: mod.short,
      title: mod.title,
      progress: modProgress,
      allowed: access.allowed,
      lockReason: access.reason,
    };
  });

  const activeModuleMeta =
    effectiveModulesList.find((m) => m.code === activeModule) || effectiveModulesList[0];

  const allPlanSurveys = currentPlan.moduleCData?.surveys || [];
  const dashboardSurveyResponsesCount = allPlanSurveys.reduce(
    (sum, s) => sum + (s.responses?.length || 0),
    0
  );
  const dashboardWaitlistLeadsCount = allPlanSurveys.reduce(
    (sum, s) =>
      sum +
      (s.responses?.filter(
        (r) => Boolean(r.respondentEmail?.trim()) || Boolean(r.joinedWaitlist)
      ).length || 0),
    0
  );
  const primaryPublicSurveySlug =
    allPlanSurveys.find((s) => Boolean(s.publicSlug))?.publicSlug ||
    allPlanSurveys[0]?.publicSlug;

  const dashboardLaunchpadCompletedCount = Math.min(
    6,
    Math.round((moduleGProgressPercent / 100) * 6)
  );

  const moduleABriefData: ModuleABriefData = {
    planTitle: currentPlan.title,
    founderName: session.user.name,
    industryCategory: currentPlan.industryCategory,
    hqCountryCode: selectedCountry,
    exportPotential: currentPlan.exportPotential,
    brainDumpText,
    conceptCanvas: effectiveCanvas,
    founderMotivation,
    teamAndBudget,
    founderRealityCheck,
    grantEligibilityCheck,
    thingsToConsider: liveThingsToConsider,
    openQuestions,
    whiteLabelEnabled: activeEntitlement.whiteLabelExportEnabled,
  };

  function handleDownloadBriefHtml() {
    if (!activeEntitlement.isVaultReadonly) {
      handleSaveCanvasEdits().catch(() => {});
    }
    const htmlContent = buildModuleAStandaloneHtmlDocument(moduleABriefData);
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug =
      currentPlan.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'startup';
    link.href = url;
    link.download = `${safeSlug}-concept-readiness-brief.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSynthesisBanner(
      '📄 Downloaded your standalone Startup Concept & Readiness Brief (.html)!'
    );
  }

  function handlePrintBriefPdf() {
    if (!activeEntitlement.isVaultReadonly) {
      handleSaveCanvasEdits().catch(() => {});
    }
    const htmlContent = buildModuleAStandaloneHtmlDocument(moduleABriefData);
    const printWindow = window.open('', '_blank', 'width=960,height=800');
    if (!printWindow) {
      handleDownloadBriefHtml();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }

  async function handleCopyBriefMarkdown() {
    const markdown = buildModuleAMarkdownBrief(moduleABriefData);
    try {
      await navigator.clipboard.writeText(markdown);
      setBriefCopied(true);
      setSynthesisBanner(
        '📋 Copied your complete Module A Startup Concept & Readiness Brief to clipboard!'
      );
      setTimeout(() => setBriefCopied(false), 3000);
    } catch {
      // Fallback if clipboard API is restricted
    }
  }

  const focusModuleProgressMap: Record<ModuleCode, number> = {
    MOD_A_IDEATION: moduleAProgressPercent,
    MOD_B_MARKET: moduleBProgressPercent,
    MOD_C_SURVEYS_FEEDBACK: moduleCProgressPercent,
    MOD_D_PRODUCT_BUILD: moduleDProgressPercent,
    MOD_E_OPERATIONS: moduleEProgressPercent,
    MOD_F_COFOUNDER_TEAM: moduleFProgressPercent,
    MOD_G_LAUNCHPAD: moduleGProgressPercent,
    MOD_H_REVENUE: moduleHProgressPercent,
    MOD_I_MARKETING: moduleIProgressPercent,
    MOD_J_FINANCE: moduleJProgressPercent,
    MOD_K_GRANTS_FUNDING: moduleKProgressPercent,
    MOD_L_BUSINESS_PLAN: moduleLProgressPercent,
  };

  function handleFocusStepChange(code: ModuleCode, nextIdx: number) {
    const safeIdx = Math.max(0, nextIdx);
    setIsTeamInvitesOpen(false);
    setFocusStepByModule((prev) => ({ ...prev, [code]: safeIdx }));
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('q');
      url.searchParams.delete('fq');
      url.searchParams.set('module', code);
      url.searchParams.set('step', String(safeIdx + 1));
      const activeId = sessionRef.current?.activePlanId || session?.activePlanId;
      if (activeId) {
        url.searchParams.set('planId', activeId);
      }
      if (url.search !== window.location.search) {
        window.history.pushState(null, '', url.toString());
      }
    }
  }

  function handleFocusSelectModule(code: ModuleCode, stepIdx?: number) {
    const access = canAccessModule(activeEntitlement, code);
    if (!access.allowed) {
      setPendingModuleAfterUnlock(code);
      setPaywallModalFeature(
        `${code} — ${access.reason || 'Requires an upgraded pass.'}`
      );
      return;
    }
    if (code === 'MOD_L_BUSINESS_PLAN') {
      openBusinessPlanStudioWithHistory();
      return;
    }
    if (typeof stepIdx === 'number' && stepIdx >= 0) {
      setFocusStepByModule((prev) => ({ ...prev, [code]: stepIdx }));
    } else if (code === 'MOD_C_SURVEYS_FEEDBACK') {
      setFocusStepByModule((prev) => ({ ...prev, MOD_C_SURVEYS_FEEDBACK: 0 }));
    }
    navigateToModuleWithHistory(
      code,
      typeof stepIdx === 'number' ? stepIdx + 1 : undefined
    );
  }

  function getTopbarStepsForModule(code: ModuleCode): FocusTopbarStep[] {
    switch (code) {
      case 'MOD_A_IDEATION': {
        const base: FocusTopbarStep[] = [
          { id: 'idea', label: 'Idea', done: Boolean(moduleAReadinessSteps[0]?.isComplete) },
          { id: 'concept', label: 'Concept', done: Boolean(moduleAReadinessSteps[1]?.isComplete) },
          { id: 'ambition', label: 'Ambition', done: Boolean(moduleAReadinessSteps[2]?.isComplete) },
          { id: 'team', label: 'Team', done: Boolean(moduleAReadinessSteps[3]?.isComplete) },
          { id: 'reality', label: 'Reality', done: Boolean(moduleAReadinessSteps[4]?.isComplete) },
        ];
        if (isGrantCheckerSupported) {
          base.push({
            id: 'grants',
            label: 'Grants',
            done: Boolean(grantEligibilityCheck?.lastCheckedAt),
          });
        }
        base.push(
          {
            id: 'blindspots',
            label: 'Blind spots',
            done: filledCanvasBoxesCount === 5,
          },
          {
            id: 'brief',
            label: 'Brief',
            done: moduleAProgressPercent >= 95,
          }
        );
        return base;
      }
      case 'MOD_B_MARKET':
        return [
          { id: 'customer', label: 'Customer', done: Boolean(savedBeachhead?.beachheadSegment) },
          { id: 'competitors', label: 'Competitors', done: (savedStep2Competitors?.competitors?.length || 0) > 0 },
          { id: 'sizing', label: 'Market size', done: step3ModBScore > 0 },
          { id: 'edge', label: 'Edge', done: step4ModBScore > 0 },
          { id: 'blindspots', label: 'Blind spots', done: step5ModBScore > 0 },
          { id: 'brief', label: 'Brief', done: moduleBProgressPercent >= 80 },
        ];
      case 'MOD_C_SURVEYS_FEEDBACK':
        return [
          { id: 'studio', label: 'Studio', done: hasSurveyWithQuestions || hasLoggedInterviews },
          { id: 'plan', label: 'Plan', done: hasSurveyWithQuestions },
          { id: 'build', label: 'Build', done: hasSurveyWithQuestions },
          { id: 'share', label: 'Share', done: Boolean(primaryPublicSurveySlug) },
          { id: 'boost', label: 'Boost' },
          { id: 'results', label: 'Results', done: hasSurveyResponses },
          { id: 'interviews', label: 'Interviews', done: hasLoggedInterviews },
          { id: 'blindspots', label: 'Blind spots', done: hasSurveyInsightsOrBlindSpots },
          { id: 'brief', label: 'Brief', done: moduleCProgressPercent >= 75 },
        ];
      case 'MOD_D_PRODUCT_BUILD':
        return [
          { id: 'format', label: 'Format', done: Boolean(savedModDVehicle) },
          { id: 'channels', label: 'Channels', done: Boolean(savedModDChannelMatrix) },
          { id: 'scope', label: 'Scope', done: Boolean(savedModDScopeFilter) },
          { id: 'makebuy', label: 'Build or buy', done: Boolean(savedModDBuildVsBuy) },
          { id: 'workplan', label: 'Work plan', done: Boolean(savedModDWorkPackages) },
          { id: 'blindspots', label: 'Blind spots', done: Boolean(savedModDBlindSpotAudit) },
          { id: 'brief', label: 'Brief', done: moduleDProgressPercent >= 80 },
        ];
      case 'MOD_F_COFOUNDER_TEAM': {
        const isModFCoFounder =
          savedModFStep1?.teamStructurePosture === 'CO_FOUNDING_DUO_OR_TRIO' ||
          (savedModFStep1?.teamMembers?.filter(
            (m) => m.roleClassification === 'FOUNDER_PROMOTER'
          ).length ?? 0) >= 2 ||
          (!savedModFStep1 &&
            currentPlan.teamAndBudget?.teamStructureType === 'COFOUNDER_TEAM');
        return [
          { id: 'people', label: 'People', done: step1ModFScore > 0 },
          { id: 'hats', label: '7 Hats', done: step2ModFScore > 0 },
          { id: 'survival', label: 'Survival', done: step3ModFScore > 0 },
          {
            id: 'alignment',
            label: isModFCoFounder ? 'Alignment' : 'Guardrails',
            done: step4ModFScore > 0,
          },
          {
            id: 'equity',
            label: 'Equity & Pool',
            done: Boolean(
              currentPlan.moduleFData?.equitySplitData?.lastSavedAt ||
                (currentPlan.moduleFData?.equitySplitData?.allocations?.length ?? 0) > 0
            ),
          },
          { id: 'hiring', label: 'Hiring', done: step5ModFScore > 0 },
          { id: 'blindspots', label: 'Blind spots', done: step6ModFScore > 0 },
          { id: 'brief', label: 'Brief', done: step6ModFScore > 0 },
        ];
      }
      case 'MOD_E_OPERATIONS':
        return [
          { id: 'order', label: 'Order flow', done: step1ModEScore > 0 },
          { id: 'space', label: 'Space & gear', done: step2ModEScore > 0 },
          { id: 'risks', label: 'Risks', done: step3ModEScore > 0 },
          { id: 'quality', label: 'Quality & support', done: step4ModEScore > 0 },
          { id: 'compliance', label: 'Compliance', done: step5ModEScore > 0 },
          { id: 'blindspots', label: 'Blind spots', done: step6ModEScore > 0 },
          { id: 'brief', label: 'Brief', done: step6ModEScore > 0 },
        ];
      case 'MOD_H_REVENUE':
        return [
          { id: 'prices', label: 'Prices', done: step2ModHScore > 0 },
          { id: 'costs', label: 'Costs', done: step3ModHScore > 0 },
          { id: 'sales', label: 'Sales', done: step4ModHScore > 0 },
          { id: 'whatif', label: 'What-if' },
          { id: 'blindspots', label: 'Blind spots', done: step5ModHScore > 0 },
          { id: 'brief', label: 'Brief', done: step5ModHScore > 0 },
        ];
      case 'MOD_I_MARKETING':
        return [
          { id: 'positioning', label: 'Positioning', done: Boolean(currentPlan.moduleIData?.step1Positioning) },
          { id: 'fourps', label: '4Ps & Channels', done: Boolean(currentPlan.moduleIData?.step2FourPs) },
          { id: 'first10', label: 'First 10', done: Boolean(currentPlan.moduleIData?.step3First10) },
          { id: 'budget', label: 'Budget & CAC', done: Boolean(currentPlan.moduleIData?.step4Budget) },
          { id: 'blindspots', label: 'Blind spots', done: Boolean(currentPlan.moduleIData?.step5MarketingBrief) },
          { id: 'brief', label: 'Brief', done: Boolean(currentPlan.moduleIData?.step5MarketingBrief) },
        ];
      case 'MOD_J_FINANCE':
        return [
          { id: 'costs_vat', label: 'Costs & VAT', done: Boolean(currentPlan.moduleJData?.step1OverheadsTax) },
          { id: 'timing', label: 'Cash Timing', done: Boolean(currentPlan.moduleJData?.step2WorkingCapital) },
          { id: 'funding', label: 'Funding Gap', done: Boolean(currentPlan.moduleJData?.step3CashflowGap) },
          { id: 'stress', label: 'Stress Test', done: Boolean(currentPlan.moduleJData?.step4Statements) },
          { id: 'blindspots', label: 'Blind spots', done: Boolean(currentPlan.moduleJData?.step5FinanceBrief) },
          { id: 'brief', label: 'Brief', done: Boolean(currentPlan.moduleJData?.step5FinanceBrief) },
        ];
      case 'MOD_K_GRANTS_FUNDING':
        return [
          { id: 'eligibility', label: 'Eligibility', done: Boolean(currentPlan.moduleKData?.step1Audit) },
          { id: 'roadmap', label: 'Roadmap', done: Boolean(currentPlan.moduleKData?.step2CapitalStack) },
          { id: 'cash_bridge', label: 'Cash Bridge', done: Boolean(currentPlan.moduleKData?.step3ReimbursementBridge) },
          { id: 'tax_relief', label: 'Tax Relief', done: Boolean(currentPlan.moduleKData?.step4TaxRelief) },
          { id: 'blindspots', label: 'Blind spots', done: Boolean(currentPlan.moduleKData?.step5FundingBrief) },
          { id: 'brief', label: 'Brief', done: Boolean(currentPlan.moduleKData?.step5FundingBrief) },
        ];
      case 'MOD_G_LAUNCHPAD':
        return [
          { id: 'company', label: 'Company', done: Boolean(currentPlan.moduleGData?.step1?.registeredEntityName || currentPlan.moduleGData?.step1?.targetFormationTimeline) },
          { id: 'domain', label: 'Domain & Email', done: Boolean(currentPlan.moduleGData?.step2?.primaryDomain) },
          { id: 'bank', label: 'Bank Account', done: Boolean(currentPlan.moduleGData?.step3?.hasDedicatedIban || currentPlan.moduleGData?.step3?.targetOpeningTimeline) },
          { id: 'accounting', label: 'Accounting & Tax', done: Boolean(currentPlan.moduleGData?.step4?.softwareChoice) },
          { id: 'insurance', label: 'Insurance', done: Boolean(currentPlan.moduleGData?.step5?.currentInsurerName || currentPlan.moduleGData?.step5?.targetCoverageTimeline) },
          { id: 'legal', label: 'Legal & GDPR', done: Boolean(currentPlan.moduleGData?.step6?.hasIpAssignmentSigned || currentPlan.moduleGData?.step6?.hasPrivacyPolicy) },
          { id: 'brief', label: 'Brief', done: (currentPlan.moduleGData?.completionPercentage || 0) >= 80 },
        ];
      case 'MOD_L_BUSINESS_PLAN':
        return [
          { id: 'reader', label: 'Reader', done: Boolean(currentPlan.moduleLData?.step1Mode) },
          { id: 'write', label: 'Write', done: Boolean(currentPlan.moduleLData?.step3Compiler) },
          { id: 'audit', label: 'Audit', done: Boolean(currentPlan.moduleLData?.step2Audit) },
          { id: 'appendices', label: 'Appendices', done: Boolean(currentPlan.moduleLData?.step4Appendices) },
          { id: 'export', label: 'Export', done: Boolean(currentPlan.moduleLData?.step5DossierBrief) },
        ];
      default:
        return [];
    }
  }

  const isDocumentViewOpen =
    !isDashboardOpen &&
    (isMasterDocumentOpen ||
      isBusinessPlanStudioOpen ||
      isGrantCenterOpen ||
      isAskStartupOpen ||
      isTeamCanvasOpen ||
      isTeamInvitesOpen);

  const shellMode: 'dashboard' | 'module' | 'document' = isDashboardOpen
    ? 'dashboard'
    : isDocumentViewOpen
      ? 'document'
      : 'module';

  const documentTopbarSteps: FocusTopbarStep[] =
    isTeamCanvasOpen
      ? [
          { id: 'shootout', label: 'Idea Shootout' },
          { id: 'bmc', label: '9-Block Canvas' },
        ]
      : isMasterDocumentOpen || isBusinessPlanStudioOpen
        ? [
            { id: 'studio', label: 'Plan Studio' },
            { id: 'master', label: 'Master Document' },
          ]
        : [];

  const activeDocStepIndex = isTeamCanvasOpen
    ? teamLabTool === 'shootout'
      ? 0
      : 1
    : isMasterDocumentOpen
      ? 1
      : 0;

  const moduleSteps = isDocumentViewOpen
    ? documentTopbarSteps
    : getTopbarStepsForModule(activeModule);

  const currentFocusStepIndex = isDocumentViewOpen
    ? activeDocStepIndex
    : Math.min(
        Math.max(0, focusStepByModule[activeModule] ?? 0),
        Math.max(0, moduleSteps.length - 1)
      );

  const isSurveyStudioHome =
    !isDocumentViewOpen &&
    activeModule === 'MOD_C_SURVEYS_FEEDBACK' &&
    currentFocusStepIndex === 0;
  const isSurveyFlowStep =
    !isDocumentViewOpen &&
    activeModule === 'MOD_C_SURVEYS_FEEDBACK' &&
    currentFocusStepIndex >= 1 &&
    currentFocusStepIndex <= 5;
  const isSurveyInterviewsView =
    !isDocumentViewOpen &&
    activeModule === 'MOD_C_SURVEYS_FEEDBACK' &&
    currentFocusStepIndex === 6;
  const isSurveyWrapUpView =
    !isDocumentViewOpen &&
    activeModule === 'MOD_C_SURVEYS_FEEDBACK' &&
    currentFocusStepIndex >= 7;
  const isSurveySubStep =
    isSurveyFlowStep || isSurveyInterviewsView || isSurveyWrapUpView;

  const shellTopbarSteps = isSurveyStudioHome || isSurveyInterviewsView
    ? []
    : isSurveyFlowStep
      ? moduleSteps.slice(1, 6)
      : isSurveyWrapUpView
        ? moduleSteps.slice(7, 9)
        : moduleSteps;

  const shellCurrentStepIndex = isSurveyFlowStep
    ? currentFocusStepIndex - 1
    : isSurveyWrapUpView
      ? currentFocusStepIndex - 7
      : currentFocusStepIndex;

  const activeFocusModuleMeta = FOCUS_MODULES_CONFIG.find(
    (m) => m.code === activeModule
  );

  const shellTitle = isDocumentViewOpen
    ? isTeamInvitesOpen
      ? 'Team & Invites'
      : isTeamCanvasOpen
        ? 'Team Lab'
        : isAskStartupOpen
          ? 'Ask My Startup'
          : isMasterDocumentOpen
            ? 'Master Document'
            : isBusinessPlanStudioOpen
              ? 'Business Plan Studio'
              : 'Grant Application Center'
    : isSurveyInterviewsView
      ? '1-on-1 Interviews'
      : isSurveyWrapUpView
        ? 'Validation Review'
        : activeFocusModuleMeta?.label || activeModuleMeta.title;

  // Dashboard computed props
  const modulesStartedCount = Object.values(focusModuleProgressMap).filter(
    (p) => p > 0
  ).length;
  const overallReadyPercent = Math.round(
    Object.values(focusModuleProgressMap).reduce((s, p) => s + p, 0) / 12
  );
  const isNewFounderModeResolved =
    dashboardFounderMode === 'new'
      ? true
      : dashboardFounderMode === 'returning'
        ? false
        : modulesStartedCount <= 1 && moduleAProgressPercent < 30;

  const recommendedModuleCode: ModuleCode =
    FOCUS_MODULES_CONFIG.find((m) => (focusModuleProgressMap[m.code] ?? 0) < 100)
      ?.code || 'MOD_L_BUSINESS_PLAN';

  const activeStudioVersion = (() => {
    const vers = currentPlan.moduleLData?.versions || [];
    if (vers.length === 0) return undefined;
    return (
      vers.find((v) => v.id === currentPlan.moduleLData?.activeVersionId) ||
      vers[0]
    );
  })();

  const modLSections =
    activeStudioVersion?.sections && activeStudioVersion.sections.length > 0
      ? activeStudioVersion.sections
      : currentPlan.moduleLData?.step3Compiler?.sections || [];
  const bpSectionsWritten = modLSections.filter(
    (s) =>
      (s.compiledResponseText || '').trim().split(/\s+/).filter(Boolean)
        .length >= 15
  ).length;
  const bpSectionsTotal =
    modLSections.length > 0
      ? modLSections.length
      : selectedCountry === 'GB'
        ? 5
        : 7;

  const breakevenLabel = (() => {
    const step3 = currentPlan.moduleHData?.step3BreakevenCalculator;
    if (step3?.activeCustomerSlider && step3.activeCustomerSlider > 0) {
      return `${step3.activeCustomerSlider}/mo target`;
    }
    return moduleHProgressPercent > 0 ? 'Configured' : 'Set in Pricing';
  })();

  const supplierQuotesLabel = (() => {
    const eq = currentPlan.moduleEData?.premisesAndEquipment?.equipmentItems || [];
    if (eq.length === 0) return '0 items';
    const quoteRequiredItems = eq.filter(
      (i) =>
        (Number(i.totalCostExVat) || 0) >= 1000 &&
        i.quoteComplianceStatus !== 'ALREADY_OWNED_EXEMPT' &&
        i.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE'
    );
    if (quoteRequiredItems.length === 0) {
      return `Exempt (<1k · ${eq.length} items)`;
    }
    const ready = quoteRequiredItems.filter(
      (i) => i.quoteComplianceStatus === 'HAVE_3_WRITTEN_QUOTES'
    ).length;
    return `${ready}/${quoteRequiredItems.length} ready`;
  })();

  const focusActionAlerts: FocusActionAlert[] = [];
  if (
    dashboardSurveyResponsesCount === 0 &&
    canAccessModule(activeEntitlement, 'MOD_C_SURVEYS_FEEDBACK').allowed
  ) {
    focusActionAlerts.push({
      id: 'alert-survey',
      tone: 'amber',
      title: 'Collect your first survey answers',
      subtitle: 'Share your link or boost verified responses in Surveys.',
      ctaLabel: 'Open Surveys',
      onAction: () => handleFocusSelectModule('MOD_C_SURVEYS_FEEDBACK', 3),
    });
  }
  if (openQuestions.length > 0) {
    focusActionAlerts.push({
      id: 'alert-parked',
      tone: 'neutral',
      title: `${openQuestions.length} parked question${openQuestions.length === 1 ? '' : 's'}`,
      subtitle: openQuestions[0] || 'Review parked items.',
      ctaLabel: 'Review',
      onAction: () => handleScrollToOpenQuestions(),
    });
  }
  if (
    moduleHProgressPercent < 40 &&
    canAccessModule(activeEntitlement, 'MOD_H_REVENUE').allowed
  ) {
    focusActionAlerts.push({
      id: 'alert-pricing',
      tone: 'neutral',
      title: 'Check your pocket-profit breakeven',
      subtitle: 'See how many monthly sales cover your costs.',
      ctaLabel: 'Open Pricing',
      onAction: () => handleFocusSelectModule('MOD_H_REVENUE', 2),
    });
  }

  const recentActivityItems: FocusActivityItem[] = [
    ...(moduleAProgressPercent > 0
      ? [
          {
            id: 'act-idea',
            icon: 'plan' as const,
            label: `Idea canvas ${moduleAProgressPercent}% complete`,
            whenLabel: 'Saved',
          },
        ]
      : []),
    ...(dashboardSurveyResponsesCount > 0
      ? [
          {
            id: 'act-survey',
            icon: 'survey' as const,
            label: `${dashboardSurveyResponsesCount} survey response${dashboardSurveyResponsesCount === 1 ? '' : 's'} logged`,
            whenLabel: 'Live',
          },
        ]
      : []),
    ...(moduleHProgressPercent > 0
      ? [
          {
            id: 'act-pricing',
            icon: 'pricing' as const,
            label: `Pricing & breakeven (${breakevenLabel})`,
            whenLabel: 'Synced',
          },
        ]
      : []),
    ...(isGrantCheckerSupported && liveGrantEvaluation
      ? [
          {
            id: 'act-grants',
            icon: 'grant' as const,
            label: `${liveGrantEvaluation.qualifiesNowGrants.length} grants matched`,
            whenLabel: selectedCountry,
          },
        ]
      : []),
  ];

  // Cross-module numbers for Module D & Module H
  const moduleDMonthlyToolCost = (
    currentPlan.moduleDData?.buildVsBuy?.items || []
  ).reduce(
    (sum, it) =>
      sum +
      (it.costModel === 'MONTHLY_SUBSCRIPTION'
        ? Number(it.estimatedCostAmount) || 0
        : 0),
    0
  );
  const moduleFSurvivalMonthly = (
    currentPlan.moduleFData?.step3SurvivalBudgetData?.founderBudgets || []
  ).reduce(
    (sum, b) =>
      sum +
      Math.max(
        0,
        (Number(b.housingAndUtilities) || 0) +
          (Number(b.groceriesAndEssentials) || 0) +
          (Number(b.transportAndCommute) || 0) +
          (Number(b.debtAndLoanCommitments) || 0) +
          (Number(b.dependentsAndFamily) || 0) -
          (Number(b.incomeOffsetCushion) || 0)
      ),
    0
  );

  const topBannerNode = (
    <>
      {isSyntheticPersonaPlan(currentPlan) && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 no-print print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge className="bg-amber-600 text-[10px] text-white">
                Persona Sandbox Preview
              </Badge>
              <span>
                Previewing synthetic persona <strong>{currentPlan.title}</strong>.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                onClick={() => {
                  const restored = exitPersonaPreviewAndRestoreRealPlans();
                  setSession(restored);
                  const realPlan =
                    restored.plans.find((p) => p.id === restored.activePlanId) ||
                    restored.plans[0];
                  if (realPlan) {
                    handleSelectPlan(realPlan.id);
                  }
                  router.replace('/workspace');
                }}
                className="h-7 bg-amber-900 px-3 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Exit Sandbox
              </Button>
              <Link
                href="/admin?tab=persona-lab"
                className="rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Persona Lab
              </Link>
            </div>
          </div>
        </div>
      )}
      {activeEntitlement.isVaultReadonly && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-5 py-2 text-xs text-amber-950 no-print print:hidden">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Read-Only Vault Mode:</strong> Your pass has expired. Viewing and exporting remain unlocked.
            </span>
          </div>
          <Button
            size="sm"
            className="h-7 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
            onClick={() => setPaywallModalFeature('Reactivate Full Founder Workspace')}
          >
            Reactivate Pass
          </Button>
        </div>
      )}
    </>
  );

  return (
    <div className="h-screen overflow-hidden bg-white text-slate-900 print:h-auto print:overflow-visible">
      <FocusShell
        mode={shellMode}
        activeModuleCode={
          isBusinessPlanStudioOpen
            ? 'MOD_L_BUSINESS_PLAN'
            : isDashboardOpen || isDocumentViewOpen
              ? null
              : activeModule
        }
        moduleTitle={shellTitle}
        topbarSteps={shellTopbarSteps}
        currentStepIndex={shellCurrentStepIndex}
        onBackToModuleHome={
          isSurveySubStep
            ? () => handleFocusStepChange('MOD_C_SURVEYS_FEEDBACK', 0)
            : undefined
        }
        backToModuleHomeLabel="Studio"
        onSelectStep={(idx) => {
          if (isDocumentViewOpen) {
            if (isTeamCanvasOpen) {
              openTeamCanvasWithHistory(idx === 0 ? 'shootout' : 'bmc');
              return;
            }
            if (idx === 0) openBusinessPlanStudioWithHistory();
            else if (idx === 1) openMasterDocumentWithHistory();
            return;
          }
          if (isSurveyFlowStep) {
            handleFocusStepChange('MOD_C_SURVEYS_FEEDBACK', idx + 1);
            return;
          }
          if (isSurveyWrapUpView) {
            handleFocusStepChange('MOD_C_SURVEYS_FEEDBACK', idx + 7);
            return;
          }
          handleFocusStepChange(activeModule, idx);
        }}
        userName={session.user.name}
        userEmail={session.user.email}
        entitlement={activeEntitlement}
        plans={session.plans}
        currentPlan={currentPlan}
        selectedCountry={selectedCountry}
        moduleProgressMap={focusModuleProgressMap}
        openQuestions={openQuestions}
        dashboardFounderMode={dashboardFounderMode}
        onChangeDashboardFounderMode={setDashboardFounderMode}
        actionAlerts={focusActionAlerts}
        saveStatus={globalSaveStatus}
        lastSavedAt={globalLastSavedAt}
        onRetrySave={() => {
          if (activeModule === 'MOD_A_IDEATION') {
            void handleSaveCanvasEdits(undefined, { silent: true });
          }
        }}
        onOpenDashboard={openProjectDashboardWithHistory}
        onSelectModule={handleFocusSelectModule}
        onSelectPlan={(planId) => handleSelectPlan(planId)}
        onCreateNewPlan={() => {
          if (!multiPlanCheck.allowed) {
            setPaywallModalFeature(
              `Create a 2nd Startup Plan (${multiPlanCheck.reason})`
            );
          } else {
            window.location.href = '/onboarding';
          }
        }}
        onClonePivotPlan={() => void handleClonePlan()}
        isCloningPlan={isCloningPlan}
        onInviteCofounder={() => {
          const isCollaboratorOnPlan = currentPlan.collaboratorRole === 'CO_FOUNDER';
          if (
            !isCollaboratorOnPlan &&
            (activeEntitlement.maxSeatsPerPlan || 1) <= 1 &&
            !coFounderCheck.allowed
          ) {
            setPaywallModalFeature(
              `Invite Co-Founder Seat (${coFounderCheck.reason})`
            );
          } else {
            openTeamInvitesWithHistory();
          }
        }}
        onOpenPlanSettings={openPlanSettingsModal}
        onDeletePlanRequest={(plan) =>
          setPlanToDelete({ id: plan.id, title: plan.title })
        }
        onSwitchCountryQuick={(code) => {
          const nextRule = getCountryRulePack(code);
          setSelectedCountry(code);
          setSession((prev) => {
            const next = {
              ...prev,
              plans: prev.plans.map((pl) =>
                pl.id === currentPlan.id
                  ? {
                      ...pl,
                      hqCountryCode: code,
                      baseCurrency: nextRule.defaultCurrency,
                    }
                  : pl
              ),
            };
            saveBmuSession(next);
            return next;
          });
        }}
        onOpenMasterDocument={openMasterDocumentWithHistory}
        onOpenBusinessPlanStudio={openBusinessPlanStudioWithHistory}
        onOpenGrantCenter={
          isGrantCheckerSupportedForCountry(selectedCountry)
            ? () => openGrantCenterWithHistory()
            : undefined
        }
        isTeamCanvasActive={isTeamCanvasOpen}
        onOpenTeamCanvas={() => openTeamCanvasWithHistory('bmc')}
        isBmcReferenceOpen={isBmcReferenceOpen && !isTeamCanvasOpen}
        onToggleBmcReference={() => {
          setIsBmcReferenceOpen((prev) => {
            const next = !prev;
            if (next) setAskUnicornOpen(false);
            return next;
          });
        }}
        onOpenAskSidekick={(initialPrompt) => {
          setIsBmcReferenceOpen(false);
          if (initialPrompt) {
            setAskSidekickQuery(initialPrompt);
            setAskUnicornOpen(true);
            void handleAskPreflightSidekick(initialPrompt);
          } else {
            setAskUnicornOpen((v) => !v);
          }
        }}
        isAskSidekickOpen={askUnicornOpen && !isAskStartupOpen}
        rightSplitPanel={
          <>
            <FocusBmcReferencePanel
              isOpen={isBmcReferenceOpen && !isTeamCanvasOpen}
              planId={currentPlan.id}
              activeModuleCode={isDocumentViewOpen ? null : activeModule}
              onOpenFullCanvas={() => openTeamCanvasWithHistory('bmc')}
              onClose={() => setIsBmcReferenceOpen(false)}
            />
            <FocusStepCopilotPanel
              isOpen={askUnicornOpen && !isAskStartupOpen}
              contextLabel={
                isDocumentViewOpen
                  ? shellTitle
                  : `${shellTitle}${
                      shellTopbarSteps[shellCurrentStepIndex]?.label
                        ? ` · ${shellTopbarSteps[shellCurrentStepIndex].label}`
                        : ''
                    }`
              }
              planTitle={currentPlan.title}
              countryName={countryPack.countryName}
              industryCategory={currentPlan.industryCategory}
              isAsking={isSidekickAsking}
              errorMessage={sidekickError}
              turns={sidekickTurns}
              isVaultReadonly={activeEntitlement.isVaultReadonly}
              onAsk={(questionText) =>
                void handleAskPreflightSidekick(questionText)
              }
              onClearHistory={() => {
                setSidekickTurns([]);
                setSidekickError(null);
              }}
              onParkQuestion={handleParkSpecificQuestion}
              onOpenFullAskView={(initialPrompt) =>
                openAskStartupWithHistory(initialPrompt)
              }
              onClose={() => setAskUnicornOpen(false)}
            />
          </>
        }
        onOpenFullAskStartup={(initialPrompt) =>
          openAskStartupWithHistory(initialPrompt)
        }
        onParkNewQuestion={handleParkSpecificQuestion}
        onJumpToParkedQuestion={(rawQ) => {
          const target = parseParkedQuestionTarget(rawQ, activeModule);
          handleFocusSelectModule(
            target.moduleCode,
            target.step ? Math.max(0, target.step - 1) : 0
          );
        }}
        onResolveParkedQuestion={(idx) => void handleResolveOpenQuestion(idx)}
        onSignOut={async () => {
          clearActiveBmuSession();
          try {
            await logoutFounderAction();
          } catch {
            // Non-fatal: still navigate to /login
          }
          window.location.replace('/login');
        }}
        topBanner={topBannerNode}
      >
        {isDashboardOpen ? (
          <div className="h-full overflow-y-auto scroll-thin">
            {(currentPlan.cohortCode || session.user.cohortCode) && (
              <div className="mx-auto max-w-6xl px-6 pt-6">
                <CohortMilestoneTracker
                  planId={currentPlan.id}
                  hqCountryCode={selectedCountry}
                  founderName={session.user.name}
                  founderEmail={session.user.email}
                  cohortCode={
                    currentPlan.cohortCode || session.user.cohortCode || ''
                  }
                  isDashboardOpen={isDashboardOpen}
                  moduleProgressList={dashboardModuleProgressList}
                  prefilledDomainFromLaunchpad={
                    currentPlan.moduleGData?.step2?.primaryDomain
                  }
                  prefilledEmailFromLaunchpad={
                    currentPlan.moduleGData?.step2?.officialBusinessEmail
                  }
                  executiveSummary={{
                    startupTitle: currentPlan.title,
                    oneLiner:
                      currentPlan.oneLinerSummary ||
                      effectiveCanvas?.proposedSolution ||
                      '',
                    industryCategory: currentPlan.industryCategory,
                    hqCountryCode: selectedCountry,
                    coreProblem: effectiveCanvas?.coreProblem,
                    proposedSolution: effectiveCanvas?.proposedSolution,
                    beachheadPersona: savedBeachhead?.beachheadSegment,
                    mvpProductVehicle: savedModDVehicle?.formFactor,
                    surveyRespondentsCount: dashboardSurveyResponsesCount,
                    waitlistLeadsCount: dashboardWaitlistLeadsCount,
                  }}
                  onNavigateToModule={(mod) => handleFocusSelectModule(mod)}
                />
              </div>
            )}
            <FocusDashboardView
              founderName={session.user.name}
              planTitle={currentPlan.title}
              hqCountryCode={selectedCountry}
              currencyCode={countryPack.defaultCurrency}
              isGrantsEnabled={isGrantCheckerSupported}
              entitlement={activeEntitlement}
              isNewFounderMode={isNewFounderModeResolved}
              overallReadyPercent={overallReadyPercent}
              recommendedModuleCode={recommendedModuleCode}
              moduleProgressMap={focusModuleProgressMap}
              modulesStartedCount={modulesStartedCount}
              masterDocSyncedCount={syncedChaptersCount}
              masterDocTotalCount={masterDocChapterPills.length}
              businessPlanSectionsWritten={bpSectionsWritten}
              businessPlanSectionsTotal={bpSectionsTotal}
              grantReadinessPercent={
                typeof currentPlan.moduleKData?.step1Audit
                  ?.overallAssessorReadinessScore === 'number'
                  ? currentPlan.moduleKData.step1Audit.overallAssessorReadinessScore
                  : dashboardGrantReadiness.readinessPercentage
              }
              grantAgencyShortLabel={selectedCountry === 'GB' ? 'Innovate UK' : 'LEO'}
              surveyResponsesCount={dashboardSurveyResponsesCount}
              surveyDeltaSubtext={
                dashboardWaitlistLeadsCount > 0
                  ? `${dashboardWaitlistLeadsCount} waitlist`
                  : undefined
              }
              breakevenLabel={breakevenLabel}
              qualifiedGrantsFormatted={
                typeof currentPlan.moduleKData?.step2CapitalStack
                  ?.totalGrantsAllocated === 'number' &&
                (currentPlan.moduleKData.step2CapitalStack.totalGrantsAllocated +
                  (currentPlan.moduleKData.step2CapitalStack.totalLoansAllocated ||
                    0)) >
                  0
                  ? formatPlanCurrency(
                      currentPlan.moduleKData.step2CapitalStack
                        .totalGrantsAllocated +
                        (currentPlan.moduleKData.step2CapitalStack
                          .totalLoansAllocated || 0),
                      countryPack.defaultCurrency
                    )
                  : liveGrantEvaluation?.immediateQualifiedPoolFormatted ||
                    formatPlanCurrency(25000, countryPack.defaultCurrency)
              }
              matchedGrantsCount={
                currentPlan.moduleKData?.step1Audit?.roadmapPicks
                  ? Object.values(
                      currentPlan.moduleKData.step1Audit.roadmapPicks
                    ).filter(
                      (v) => v === 'NOW' || v === 'NEXT' || v === 'LOAN_ON'
                    ).length || countryGrants.length
                  : countryGrants.length
              }
              launchpadDoneCount={dashboardLaunchpadCompletedCount}
              supplierQuotesLabel={supplierQuotesLabel}
              openQuestionsCount={openQuestions.length}
              actionAlerts={focusActionAlerts}
              recentActivity={recentActivityItems}
              collaboratorInitials={[
                session.user.name
                  ? session.user.name
                      .trim()
                      .split(/\s+/)
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                  : 'SP',
              ]}
              seatsUsed={currentPlan.activeSeatsCount || 1}
              maxSeats={activeEntitlement.maxSeatsPerPlan || 1}
              onSelectModule={handleFocusSelectModule}
              onOpenMasterDocument={openMasterDocumentWithHistory}
              onOpenBusinessPlanStudio={openBusinessPlanStudioWithHistory}
              onOpenGrantCenter={
                isGrantCheckerSupportedForCountry(selectedCountry)
                  ? () => openGrantCenterWithHistory()
                  : undefined
              }
              onOpenTeamCanvas={() => openTeamCanvasWithHistory('shootout')}
              onOpenParkedQuestions={handleScrollToOpenQuestions}
              onAskStartup={(prompt) => openAskStartupWithHistory(prompt)}
              onInviteCofounder={() => {
                const isCollaboratorOnPlan =
                  currentPlan.collaboratorRole === 'CO_FOUNDER';
                if (
                  !isCollaboratorOnPlan &&
                  (activeEntitlement.maxSeatsPerPlan || 1) <= 1 &&
                  !coFounderCheck.allowed
                ) {
                  setPaywallModalFeature(
                    `Invite Co-Founder Seat (${coFounderCheck.reason})`
                  );
                } else {
                  openTeamInvitesWithHistory();
                }
              }}
            />
          </div>
        ) : isTeamInvitesOpen ? (
          <div className="h-full overflow-y-auto bg-surface scroll-thin print:h-auto print:overflow-visible print:bg-white">
            <FocusTeamInvitesView
              key={`team-invites-${currentPlan.id}`}
              planId={currentPlan.id}
              planTitle={currentPlan.title}
              onBackToDashboard={openProjectDashboardWithHistory}
              onOpenUpgradeModal={(reason) => setPaywallModalFeature(reason)}
              onTeamChanged={(nextSeatsUsed) => {
                setSession((prev) => ({
                  ...prev,
                  plans: prev.plans.map((pl) =>
                    pl.id === currentPlan.id
                      ? { ...pl, activeSeatsCount: nextSeatsUsed }
                      : pl
                  ),
                }));
              }}
            />
          </div>
        ) : isTeamCanvasOpen ? (
          <div className="h-full overflow-y-auto bg-surface scroll-thin print:h-auto print:overflow-visible print:bg-white">
            {teamLabTool === 'shootout' ? (
              <FocusIdeaShootoutView
                key={`idea-shootout-${currentPlan.id}`}
                variant="workspace"
                planId={currentPlan.id}
                planTitle={currentPlan.title}
                onTriggerPaywall={(featureLabel) =>
                  setPaywallModalFeature(featureLabel)
                }
                onSwitchToBmc={(targetToken) =>
                  openTeamCanvasWithHistory('bmc', targetToken)
                }
              />
            ) : (
              <FocusTeamCanvasView
                key={`team-canvas-${currentPlan.id}`}
                variant="workspace"
                planId={currentPlan.id}
                planTitle={currentPlan.title}
                founderName={session.user.name}
                preferredShareToken={preferredBmcShareToken}
                onSelectBoardToken={(token) => {
                  setPreferredBmcShareToken(token);
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    if (token) url.searchParams.set('bmcToken', token);
                    else url.searchParams.delete('bmcToken');
                    window.history.replaceState(null, '', url.toString());
                  }
                }}
                onTriggerPaywall={(featureLabel) =>
                  setPaywallModalFeature(featureLabel)
                }
                onBackToDashboard={openProjectDashboardWithHistory}
              />
            )}
          </div>
        ) : isGrantCenterOpen ? (
          <div className="h-full overflow-y-auto bg-white scroll-thin">
            <FocusGrantCenterView
              key={`grant-center-${currentPlan.id}`}
              plan={{
                ...currentPlan,
                hqCountryCode: selectedCountry,
                brainDumpText,
                conceptCanvas: effectiveCanvas,
                founderMotivation,
                teamAndBudget,
                founderRealityCheck,
                thingsToConsider: liveThingsToConsider,
                openQuestions,
              }}
              founderName={session.user.name}
              selectedCountry={selectedCountry}
              isVaultReadonly={activeEntitlement.isVaultReadonly}
              onBackToDashboard={openProjectDashboardWithHistory}
              onNavigateToModule={(modCode, targetStep) => {
                setIsGrantCenterOpen(false);
                handleFocusSelectModule(
                  modCode,
                  targetStep ? Math.max(0, targetStep - 1) : 0
                );
              }}
              onOpenBusinessPlanStudio={() => {
                setIsGrantCenterOpen(false);
                openBusinessPlanStudioWithHistory();
              }}
              onUpdateGrantCenterData={(updatedData: SavedGrantCenterData) => {
                void runWithAutosaveTracking(async () => {
                  const nowIso = new Date().toISOString();
                  setSession((prev) => {
                    const updatedPlans = prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? { ...p, updatedAtIso: nowIso, grantCenterData: updatedData }
                        : p
                    );
                    const updatedSession: BmuLocalSession = {
                      ...prev,
                      plans: updatedPlans,
                    };
                    saveBmuSession(updatedSession);
                    return updatedSession;
                  });
                  await saveGrantCenterDataAction({
                    planId: currentPlan.id,
                    grantCenterData: updatedData,
                  });
                });
              }}
            />
          </div>
        ) : isBusinessPlanStudioOpen ? (
          <div className="h-full overflow-y-auto bg-surface px-4 py-6 sm:px-8 scroll-thin print:h-auto print:overflow-visible print:bg-white print:p-0">
            <div className="mx-auto max-w-6xl print:max-w-none">
              <FocusBusinessPlanStudioView
                key={`bp-studio-${currentPlan.id}`}
                plan={{
                  ...currentPlan,
                  hqCountryCode: selectedCountry,
                  brainDumpText,
                  conceptCanvas: effectiveCanvas,
                  founderMotivation,
                  teamAndBudget,
                  founderRealityCheck,
                  thingsToConsider: liveThingsToConsider,
                  openQuestions,
                }}
                selectedCountry={selectedCountry}
                founderName={session.user.name}
                isVaultReadonly={activeEntitlement.isVaultReadonly}
                whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
                onUpdatePlanModuleLData={(updatedModuleL: SavedModuleLData) => {
                  void runWithAutosaveTracking(async () => {
                    const nowIso = new Date().toISOString();
                    setSession((prev) => {
                      const updatedPlans = prev.plans.map((p) =>
                        p.id === currentPlan.id
                          ? { ...p, updatedAtIso: nowIso, moduleLData: updatedModuleL }
                          : p
                      );
                      const updatedSession: BmuLocalSession = {
                        ...prev,
                        plans: updatedPlans,
                      };
                      saveBmuSession(updatedSession);
                      return updatedSession;
                    });
                  });
                }}
                onJumpToModule={(modCode: ModuleCode, targetStep?: number) => {
                  setIsBusinessPlanStudioOpen(false);
                  handleFocusSelectModule(
                    modCode,
                    targetStep ? Math.max(0, targetStep - 1) : 0
                  );
                }}
              />
            </div>
          </div>
        ) : isMasterDocumentOpen ? (
          <FocusMasterDocumentView
            key={`master-doc-${currentPlan.id}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            founderName={session.user.name}
            brainDumpText={brainDumpText}
            conceptCanvas={effectiveCanvas}
            founderMotivation={founderMotivation}
            teamAndBudget={teamAndBudget}
            founderRealityCheck={founderRealityCheck}
            moduleABlindSpots={liveThingsToConsider}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            onSaveMasterDocumentData={handleSaveMasterDocumentData}
            onWeaveStoryWithAi={handleWeaveMasterDocumentStoryWithAi}
            onJumpToModule={(modCode) => {
              setIsMasterDocumentOpen(false);
              handleFocusSelectModule(modCode);
            }}
          />
        ) : isAskStartupOpen ? (
          <FocusAskStartupView
            key={`ask-startup-${currentPlan.id}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            founderName={session.user.name}
            initialPrompt={askStartupInitialPrompt}
            onNavigateToModule={(modCode, targetStep) => {
              setIsAskStartupOpen(false);
              handleFocusSelectModule(
                modCode,
                targetStep ? Math.max(0, targetStep - 1) : 0
              );
            }}
            onOpenMasterDocument={() => {
              setIsAskStartupOpen(false);
              openMasterDocumentWithHistory();
            }}
            onOpenBusinessPlanStudio={() => {
              setIsAskStartupOpen(false);
              openBusinessPlanStudioWithHistory();
            }}
          />
        ) : (
          <FocusFieldLockSurface
            planId={currentPlan.id}
            moduleCode={activeModule}
            enabled={
              (currentPlan.activeSeatsCount ?? 1) > 1 ||
              currentPlan.collaboratorRole === 'CO_FOUNDER'
            }
          >
            {activeModule === 'MOD_A_IDEATION' ? (
              <FocusModuleAView
            key={`focus-a-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              grantEligibilityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) => handleFocusStepChange('MOD_A_IDEATION', idx)}
            brainDumpText={brainDumpText}
            onChangeBrainDump={setBrainDumpText}
            planTitle={currentPlan.title}
            onChangePlanTitle={async (newTitle) => {
              const clean = newTitle.trim();
              if (!clean || clean === currentPlan.title) return;
              setSession((prev) => {
                const updated = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id ? { ...p, title: clean } : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
              await updateStartupPlanSettingsAction({
                planId: currentPlan.id,
                title: clean,
                oneLinerSummary: currentPlan.oneLinerSummary || '',
                hqCountryCode: selectedCountry,
                baseCurrency: countryPack.defaultCurrency,
                industryCategory: currentPlan.industryCategory,
                fundingTrackMode:
                  currentPlan.fundingTrackMode === 'COMMERCIAL_ONLY'
                    ? 'COMMERCIAL_ONLY'
                    : 'GRANT_AND_INVESTOR',
              });
            }}
            conceptCanvas={effectiveCanvas}
            onChangeConceptCanvas={setConceptCanvas}
            founderMotivation={founderMotivation}
            onChangeMotivation={setFounderMotivation}
            teamAndBudget={teamAndBudget}
            onChangeTeamAndBudget={setTeamAndBudget}
            founderRealityCheck={founderRealityCheck}
            onChangeRealityCheck={setFounderRealityCheck}
            grantEligibilityCheck={grantEligibilityCheck}
            onChangeGrantCheck={(next) => {
              setGrantEligibilityCheck(next);
              void handleSaveCanvasEdits(next, { silent: true });
            }}
            onSaveModuleA={(decisions) =>
              handleSaveCanvasEdits(undefined, {
                silent: true,
                blindSpotDecisions: decisions,
              })
            }
            onSynthesizeConceptWithAi={async () => {
              if (!aiCreditCheck.allowed) {
                setPaywallModalFeature(`AI Concept Draft (${aiCreditCheck.reason})`);
                return null;
              }
              setIsSynthesizing(true);
              try {
                const result = await generateModuleAConceptCanvasAction({
                  userId: session.user.id,
                  planId: currentPlan.id,
                  planTitle: currentPlan.title,
                  brainDumpText,
                  industryCategory: currentPlan.industryCategory,
                  hqCountryCode: selectedCountry,
                  exportPotential: currentPlan.exportPotential,
                  draftCanvas: effectiveCanvas,
                  founderMotivation,
                  teamAndBudget,
                  founderRealityCheck,
                });
                setConceptCanvas(result.canvas);
                setThingsToConsider(result.thingsToConsider);
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    entitlement: {
                      ...prev.entitlement,
                      aiCreditsUsedThisMonth:
                        result.creditsUsedAfter ??
                        prev.entitlement.aiCreditsUsedThisMonth + 1,
                    },
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            brainDumpText,
                            conceptCanvas: result.canvas,
                            thingsToConsider: result.thingsToConsider,
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                return result.canvas;
              } finally {
                setIsSynthesizing(false);
              }
            }}
            isSynthesizingAi={isSynthesizing}
            onParkQuestion={handleParkSpecificQuestion}
            onContinueToModuleB={() => handleFocusSelectModule('MOD_B_MARKET', 0)}
          />
        ) : activeModule === 'MOD_B_MARKET' ? (
          <FocusModuleBView
            key={`focus-b-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) => handleFocusStepChange('MOD_B_MARKET', idx)}
            surveyTotalCount={dashboardSurveyResponsesCount}
            validatedTypicalSpend={validatedSpendFromSurvey}
            onSaveStep1Beachhead={(data) => handleSaveModuleBStep1(data, 25)}
            onSaveStep2Competitors={(data) => handleSaveModuleBStep2(data, 50)}
            onScoutCompetitorsWithAi={async (params) => {
              const res = await handleScoutModuleBCompetitors({
                targetCustomerDescription: params.beachheadSegment,
                targetMarketsArray: params.targetMarkets,
                buyerTypes: [params.buyerType],
                existingCompetitorNames: (params.existingCompetitors || [])
                  .map((c) => c.name)
                  .filter(Boolean),
              });
              return res?.competitors || null;
            }}
            onSaveStep3MarketSizing={(data) => handleSaveModuleBStep3(data, 75)}
            onEstimateMarketSizingWithAi={async (params) => {
              const res = await handleEstimateModuleBMarketSizing({
                targetCustomerDescription: params.beachheadSegment,
                targetMarketsArray: params.targetMarkets,
                buyerTypes: [params.buyerType],
              });
              if (!res) return null;
              return {
                segments: res.segments,
                widerMarketMultiplier: res.widerMarketMultiplier,
                sourceAndAssumptionNotes: res.sourceAndAssumptionNotes,
              };
            }}
            onSaveStep4CompetitiveWedge={(data) => handleSaveModuleBStep4(data, 90)}
            onGenerateCompetitiveEdgeWithAi={async (params) => {
              const res = await handleGenerateModuleBCompetitiveEdge({
                targetCustomerDescription: params.beachheadSegment,
                targetMarketsArray:
                  currentPlan.targetMarketsArray || [selectedCountry],
                competitorNames: params.competitors.map((c) => c.name),
              });
              if (!res) return null;
              return {
                comparisonRows: res.comparisonRows,
                competitiveEdgeSummary: res.competitiveEdgeSummary,
              };
            }}
            onSaveStep5Complete={handleSaveModuleBStep5}
            onParkQuestion={handleParkModuleBQuestion}
            onOpenSurveysResults={() =>
              handleFocusSelectModule('MOD_C_SURVEYS_FEEDBACK', 5)
            }
            onContinueToModuleC={() =>
              handleFocusSelectModule('MOD_C_SURVEYS_FEEDBACK', 0)
            }
          />
        ) : activeModule === 'MOD_C_SURVEYS_FEEDBACK' ? (
          <FocusModuleCView
            key={`focus-c-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_C_SURVEYS_FEEDBACK', idx)
            }
            onSaveSurvey={handleSaveModuleCSurvey}
            onDeleteSurvey={handleDeleteModuleCSurvey}
            onSaveInterviewLogs={handleSaveModuleCInterviewLogs}
            onSaveModuleCBlindSpots={handleSaveModuleCBlindSpots}
            onExtractMomTestInterviewWithAi={handleExtractMomTestInterviewWithAi}
            onGenerateSurveyWithAi={handleGenerateModuleCSurveyWithAi}
            onCheckMomTestQuestionWithAi={handleCheckMomTestQuestionWithAi}
            onSuggestNextQuestionWithAi={handleSuggestNextQuestionWithAi}
            onAnalyzeResultsWithAi={handleAnalyzeSurveyResultsWithAi}
            onParkQuestion={handleParkModuleCQuestion}
            onUseSpendInPricing={(spendAmount) => {
              setValidatedSpendFromSurvey(spendAmount);
              handleFocusSelectModule('MOD_H_REVENUE', 0);
            }}
            onContinueToModuleD={() =>
              handleFocusSelectModule('MOD_D_PRODUCT_BUILD', 0)
            }
          />
        ) : activeModule === 'MOD_D_PRODUCT_BUILD' ? (
          <FocusModuleDView
            key={`focus-d-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_D_PRODUCT_BUILD', idx)
            }
            onSaveStep1ProductVehicle={handleSaveModuleDStep1ProductVehicle}
            onSaveStep2ChannelMatrix={(data) => handleSaveModuleDStep2ChannelMatrix(data)}
            onSaveStep3ScopeFilter={(data) => handleSaveModuleDStep3ScopeFilter(data)}
            onSaveStep4BuildVsBuy={(data) => handleSaveModuleDStep4BuildVsBuy(data)}
            onSaveStep5WorkPackages={(data) => handleSaveModuleDStep5WorkPackages(data)}
            onSaveStep6BlindSpotAudit={(data) => handleSaveModuleDStep6BlindSpotAudit(data)}
            onGenerateAiScopeFilter={handleGenerateModuleDScopeFilterWithAi}
            onGenerateAiBuildVsBuy={handleGenerateModuleDBuildVsBuyWithAi}
            onGenerateAiWorkPackages={handleGenerateModuleDWorkPackagesWithAi}
            onParkOpenQuestion={handleParkModuleDQuestion}
            onOpenPricing={() => handleFocusSelectModule('MOD_H_REVENUE', 0)}
            onContinueToModuleE={() => handleFocusSelectModule('MOD_F_COFOUNDER_TEAM', 0)}
          />
        ) : activeModule === 'MOD_F_COFOUNDER_TEAM' ? (
          <FocusModuleFView
            key={`focus-f-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            founderEmail={session.user.email}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_F_COFOUNDER_TEAM', idx)
            }
            onSaveStep1PromoterProfiles={async (step1Data, progress = 20) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_1_PROMOTERS',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              promoterProfiles: step1Data,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep2RoleMatrix={async (step2Data, progress = 40) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_2_HATS',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              step2RoleMatrixData: step2Data,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep3SurvivalBudget={async (step3Data, progress = 60) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_3_SURVIVAL',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              step3SurvivalBudgetData: step3Data,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep4Alignment={async (step4Data, progress = 75) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_4_ALIGNMENT',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              step4AlignmentData: step4Data,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveEquitySplit={async (equityData, progress = 82) => {
              return runWithAutosaveTracking(async () => {
                const allocMap = new Map(
                  (equityData.allocations || []).map((a) => [a.memberId, a])
                );
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) => {
                      if (p.id !== currentPlan.id) return p;
                      const syncedPromoterProfiles = p.moduleFData?.promoterProfiles
                        ? {
                            ...p.moduleFData.promoterProfiles,
                            teamMembers: (
                              p.moduleFData.promoterProfiles.teamMembers || []
                            ).map((m) => {
                              const alloc = allocMap.get(m.id);
                              return alloc
                                ? { ...m, equitySharePercent: alloc.fullyDilutedPercent }
                                : m;
                            }),
                          }
                        : p.moduleFData?.promoterProfiles;

                      return {
                        ...p,
                        currentModuleStep: 'MOD_F_STEP_5_EQUITY',
                        moduleFData: {
                          ...(p.moduleFData || {}),
                          promoterProfiles: syncedPromoterProfiles,
                          equitySplitData: {
                            ...equityData,
                            lastSavedAt: new Date().toISOString(),
                          },
                          completionPercentage: Math.max(
                            p.moduleFData?.completionPercentage || 0,
                            progress
                          ),
                          lastSavedAt: new Date().toISOString(),
                        },
                      };
                    }),
                  };
                  saveBmuSession(updated);
                  return updated;
                });

                await saveModuleFEquitySplitAction({
                  planId: currentPlan.id,
                  equitySplit: equityData,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep5HiringPlan={async (step5Data, progress = 90) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_5_HIRING',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              step5HiringPlanData: step5Data,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep6BlindSpotAudit={async (
              step6Data,
              thingsToConsiderList = [],
              progress = 100
            ) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_F_STEP_6_BRIEF',
                            moduleFData: {
                              ...(p.moduleFData || {}),
                              step6BlindSpotAuditData: step6Data,
                              thingsToConsider: thingsToConsiderList,
                              completionPercentage: Math.max(
                                p.moduleFData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToOperations={() =>
              handleFocusSelectModule('MOD_E_OPERATIONS', 0)
            }
          />
        ) : activeModule === 'MOD_E_OPERATIONS' ? (
          <FocusModuleEView
            key={`focus-e-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_E_OPERATIONS', idx)
            }
            onSaveStep1Blueprint={handleSaveModuleEStep1OperationsBlueprint}
            onSaveStep2PremisesEquipment={handleSaveModuleEStep2PremisesEquipment}
            onSaveStep3RiskRegister={handleSaveModuleEStep3RiskRegister}
            onSaveStep4SupportReturnsQc={handleSaveModuleEStep4SupportReturnsAndQc}
            onSaveStep5PermitsInsurance={handleSaveModuleEStep5PermitsAndInsurance}
            onSaveStep6BlindSpotAudit={handleSaveModuleEStep6BlindSpotAudit}
            onGenerateAiBlueprint={handleGenerateModuleEOperationsBlueprintWithAi}
            onGenerateAiPremisesEquipment={handleGenerateModuleEPremisesEquipmentWithAi}
            onGenerateAiRiskRegister={handleGenerateModuleERiskRegisterWithAi}
            onGenerateAiSupportReturnsQc={handleGenerateModuleESupportReturnsAndQcWithAi}
            onGenerateAiPermitsInsurance={handleGenerateModuleEPermitsAndInsuranceWithAi}
            onGenerateAiBlindSpotAudit={handleGenerateModuleEBlindSpotAuditWithAi}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToPricing={() =>
              handleFocusSelectModule('MOD_H_REVENUE', 0)
            }
          />
        ) : activeModule === 'MOD_H_REVENUE' ? (
          <FocusModuleHView
            key={`focus-h-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              conceptCanvas: effectiveCanvas,
            }}
            selectedCountry={selectedCountry}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            founderName={session.user.name}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) => handleFocusStepChange('MOD_H_REVENUE', idx)}
            validatedSurveySpend={validatedSpendFromSurvey}
            moduleDChannelFeePercent={
              currentPlan.moduleDData?.channelMatrix?.estimatedBlendedFeePercent
            }
            moduleDMonthlyToolCost={moduleDMonthlyToolCost}
            moduleFMonthlyPayroll={moduleFSurvivalMonthly}
            onSaveStep1RevenueModel={async (step1Data, progress = 20) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_H_STEP_1_REVENUE_MODEL',
                            moduleHData: {
                              ...(p.moduleHData || {}),
                              step1RevenueModel: step1Data,
                              completionPercentage: Math.max(
                                p.moduleHData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep2PricingTiers={async (step2Data, progress = 40) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_H_STEP_2_PRICING_TIERS',
                            moduleHData: {
                              ...(p.moduleHData || {}),
                              step2PricingTiers: step2Data,
                              completionPercentage: Math.max(
                                p.moduleHData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep3BreakevenCalculator={async (step3Data, progress = 65) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_H_STEP_3_BREAKEVEN_ENGINE',
                            moduleHData: {
                              ...(p.moduleHData || {}),
                              step3BreakevenCalculator: step3Data,
                              completionPercentage: Math.max(
                                p.moduleHData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep4SalesAssumptions={async (step4Data, progress = 85) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_H_STEP_4_SALES_ASSUMPTIONS',
                            moduleHData: {
                              ...(p.moduleHData || {}),
                              step4SalesAssumptions: step4Data,
                              completionPercentage: Math.max(
                                p.moduleHData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onSaveStep5RevenueBrief={async (
              step5Data,
              thingsToConsider,
              progress = 100
            ) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_H_STEP_5_REVENUE_BRIEF',
                            moduleHData: {
                              ...(p.moduleHData || {}),
                              step5RevenueBrief: step5Data,
                              thingsToConsider:
                                thingsToConsider ?? p.moduleHData?.thingsToConsider,
                              completionPercentage: Math.max(
                                p.moduleHData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
              });
            }}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToNextModule={() =>
              handleFocusSelectModule('MOD_I_MARKETING', 0)
            }
          />
        ) : activeModule === 'MOD_I_MARKETING' ? (
          <FocusModuleIView
            key={`focus-i-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_I_MARKETING', idx)
            }
            onSaveStep1Positioning={(step1Data, progress) => {
              setSession((prev) => {
                const updated: BmuLocalSession = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id
                      ? {
                          ...p,
                          currentModuleStep: 'MOD_I_STEP_1_POSITIONING',
                          moduleIData: {
                            ...(p.moduleIData || {}),
                            step1Positioning: step1Data,
                            completionPercentage: Math.max(
                              p.moduleIData?.completionPercentage || 0,
                              progress
                            ),
                            lastSavedAt: new Date().toISOString(),
                          },
                        }
                      : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
            }}
            onSaveStep2FourPs={(step2Data, progress) => {
              setSession((prev) => {
                const updated: BmuLocalSession = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id
                      ? {
                          ...p,
                          currentModuleStep: 'MOD_I_STEP_2_FOUR_PS',
                          moduleIData: {
                            ...(p.moduleIData || {}),
                            step2FourPs: step2Data,
                            completionPercentage: Math.max(
                              p.moduleIData?.completionPercentage || 0,
                              progress
                            ),
                            lastSavedAt: new Date().toISOString(),
                          },
                        }
                      : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
            }}
            onSaveStep3First10={(step3Data, progress) => {
              setSession((prev) => {
                const updated: BmuLocalSession = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id
                      ? {
                          ...p,
                          currentModuleStep: 'MOD_I_STEP_3_FIRST_10',
                          moduleIData: {
                            ...(p.moduleIData || {}),
                            step3First10: step3Data,
                            completionPercentage: Math.max(
                              p.moduleIData?.completionPercentage || 0,
                              progress
                            ),
                            lastSavedAt: new Date().toISOString(),
                          },
                        }
                      : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
            }}
            onSaveStep4Budget={(step4Data, progress) => {
              setSession((prev) => {
                const updated: BmuLocalSession = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id
                      ? {
                          ...p,
                          currentModuleStep: 'MOD_I_STEP_4_BUDGET',
                          moduleIData: {
                            ...(p.moduleIData || {}),
                            step4Budget: step4Data,
                            completionPercentage: Math.max(
                              p.moduleIData?.completionPercentage || 0,
                              progress
                            ),
                            lastSavedAt: new Date().toISOString(),
                          },
                        }
                      : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
            }}
            onSaveStep5Brief={(step5Data, progress) => {
              setSession((prev) => {
                const updated: BmuLocalSession = {
                  ...prev,
                  plans: prev.plans.map((p) =>
                    p.id === currentPlan.id
                      ? {
                          ...p,
                          currentModuleStep: 'MOD_I_STEP_5_BRIEF',
                          moduleIData: {
                            ...(p.moduleIData || {}),
                            step5MarketingBrief: step5Data,
                            completionPercentage: Math.max(
                              p.moduleIData?.completionPercentage || 0,
                              progress
                            ),
                            lastSavedAt: new Date().toISOString(),
                          },
                        }
                      : p
                  ),
                };
                saveBmuSession(updated);
                return updated;
              });
            }}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToFinance={() =>
              handleFocusSelectModule('MOD_J_FINANCE', 0)
            }
          />
        ) : activeModule === 'MOD_J_FINANCE' ? (
          <FocusModuleJView
            key={`focus-j-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            founderName={session.user.name}
            founderEmail={session.user.email}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_J_FINANCE', idx)
            }
            onSaveStep1OverheadsTax={async (step1Data, progress = 25) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_J_STEP_1_OVERHEADS_TAX',
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step1OverheadsTax: step1Data,
                              completionPercentage: Math.max(
                                p.moduleJData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep1OverheadsTaxAction({
                  planId: currentPlan.id,
                  step1OverheadsTax: step1Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep2WorkingCapital={async (step2Data, progress = 50) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_J_STEP_2_WORKING_CAPITAL',
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step2WorkingCapital: step2Data,
                              completionPercentage: Math.max(
                                p.moduleJData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep2WorkingCapitalAction({
                  planId: currentPlan.id,
                  step2WorkingCapital: step2Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep3CashflowGap={async (step3Data, progress = 75) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_J_STEP_3_CASHFLOW_TROUGH',
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step3CashflowGap: step3Data,
                              completionPercentage: Math.max(
                                p.moduleJData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep3CashflowGapAction({
                  planId: currentPlan.id,
                  step3CashflowGap: step3Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep4Statements={async (step4Data, progress = 85) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_J_STEP_4_STATEMENTS_STRESS',
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step4Statements: step4Data,
                              completionPercentage: Math.max(
                                p.moduleJData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep4StatementsAction({
                  planId: currentPlan.id,
                  step4Statements: step4Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep5Brief={async (step5Data, progress = 100) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_J_STEP_5_FINANCE_BRIEF',
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step5FinanceBrief: step5Data,
                              completionPercentage: Math.max(
                                p.moduleJData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep5BriefAction({
                  planId: currentPlan.id,
                  step5FinanceBrief: step5Data,
                  completionPercentage: progress,
                });
              });
            }}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToGrants={() =>
              handleFocusSelectModule('MOD_K_GRANTS_FUNDING', 0)
            }
          />
        ) : activeModule === 'MOD_K_GRANTS_FUNDING' ? (
          <FocusModuleKView
            key={`focus-k-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            founderName={session.user.name}
            founderEmail={session.user.email}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_K_GRANTS_FUNDING', idx)
            }
            onSaveStep1Audit={async (step1Data, progress = 25) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_K_STEP_1_AUDIT',
                            moduleKData: {
                              ...(p.moduleKData || {}),
                              step1Audit: step1Data,
                              completionPercentage: Math.max(
                                p.moduleKData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleKStep1AuditAction({
                  planId: currentPlan.id,
                  step1Audit: step1Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep2CapitalStack={async (step2Data, progress = 50) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_K_STEP_2_CAPITAL_STACK',
                            moduleKData: {
                              ...(p.moduleKData || {}),
                              step2CapitalStack: step2Data,
                              completionPercentage: Math.max(
                                p.moduleKData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleKStep2CapitalStackAction({
                  planId: currentPlan.id,
                  step2CapitalStack: step2Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep3Bridge={async (step3Data, progress = 70) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_K_STEP_3_BRIDGE',
                            moduleKData: {
                              ...(p.moduleKData || {}),
                              step3ReimbursementBridge: step3Data,
                              completionPercentage: Math.max(
                                p.moduleKData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleKStep3ReimbursementBridgeAction({
                  planId: currentPlan.id,
                  step3Bridge: step3Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep4TaxRelief={async (step4Data, progress = 85) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_K_STEP_4_TAX_RELIEF',
                            moduleKData: {
                              ...(p.moduleKData || {}),
                              step4TaxRelief: step4Data,
                              completionPercentage: Math.max(
                                p.moduleKData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleKStep4TaxReliefAction({
                  planId: currentPlan.id,
                  step4TaxRelief: step4Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep5Brief={async (step5Data, progress = 100) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_K_STEP_5_FUNDING_BRIEF',
                            moduleKData: {
                              ...(p.moduleKData || {}),
                              step5FundingBrief: step5Data,
                              completionPercentage: Math.max(
                                p.moduleKData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleKStep5FundingBriefAction({
                  planId: currentPlan.id,
                  step5FundingBrief: step5Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSyncGrantsToFinanceStack={async (updatedFundingSources) => {
              return runWithAutosaveTracking(async () => {
                const existingStep3 = currentPlan.moduleJData?.step3CashflowGap;
                const mergedStep3 = {
                  startingCashBalanceDay1:
                    existingStep3?.startingCashBalanceDay1 ?? 5000,
                  safetyBufferPercent:
                    existingStep3?.safetyBufferPercent ?? 20,
                  fundingSources: updatedFundingSources,
                  loanInterestRatePercent:
                    existingStep3?.loanInterestRatePercent ?? 6,
                  loanTermMonths: existingStep3?.loanTermMonths ?? 36,
                  fundingGapNarrative:
                    existingStep3?.fundingGapNarrative ||
                    'Synced from Module K Grants & Loans Roadmap.',
                  ...existingStep3,
                };
                mergedStep3.fundingSources = updatedFundingSources;
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            moduleJData: {
                              ...(p.moduleJData || {}),
                              step3CashflowGap: mergedStep3,
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleJStep3CashflowGapAction({
                  planId: currentPlan.id,
                  step3CashflowGap: mergedStep3,
                  completionPercentage:
                    currentPlan.moduleJData?.completionPercentage || 75,
                });
              });
            }}
            onOpenGrantCenter={
              isGrantCheckerSupportedForCountry(selectedCountry)
                ? (slug) => openGrantCenterWithHistory(slug)
                : undefined
            }
            onContinueToSetUp={() =>
              handleFocusSelectModule('MOD_G_LAUNCHPAD', 0)
            }
            onParkOpenQuestion={handleParkSpecificQuestion}
          />
        ) : activeModule === 'MOD_G_LAUNCHPAD' ? (
          <FocusModuleGView
            key={`focus-g-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_G_LAUNCHPAD', idx)
            }
            onSaveData={async (moduleGPayload, progress = 50) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_G_LAUNCHPAD',
                            moduleGData: {
                              ...moduleGPayload,
                              completionPercentage: Math.max(
                                p.moduleGData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleGLaunchpadDataAction({
                  planId: currentPlan.id,
                  data: moduleGPayload,
                  completionPercentage: progress,
                });
              });
            }}
            onParkOpenQuestion={handleParkSpecificQuestion}
            onContinueToBusinessPlan={() =>
              openBusinessPlanStudioWithHistory()
            }
          />
        ) : activeModule === 'MOD_L_BUSINESS_PLAN' ? (
          <FocusModuleLView
            key={`focus-l-${currentPlan.id}-${cloudHydrationEpoch}`}
            plan={{
              ...currentPlan,
              hqCountryCode: selectedCountry,
              brainDumpText,
              conceptCanvas: effectiveCanvas,
              founderMotivation,
              teamAndBudget,
              founderRealityCheck,
              thingsToConsider: liveThingsToConsider,
              openQuestions,
            }}
            selectedCountry={selectedCountry}
            founderName={session.user.name}
            founderEmail={session.user.email}
            whiteLabelEnabled={activeEntitlement.whiteLabelExportEnabled}
            isVaultReadonly={activeEntitlement.isVaultReadonly}
            stepIndex={currentFocusStepIndex}
            onStepChange={(idx) =>
              handleFocusStepChange('MOD_L_BUSINESS_PLAN', idx)
            }
            onSaveStep1Mode={async (step1Data, progress = 25) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_L_STEP_1_MODE',
                            moduleLData: {
                              ...(p.moduleLData || {}),
                              step1Mode: step1Data,
                              completionPercentage: Math.max(
                                p.moduleLData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleLStep1ModeAction({
                  planId: currentPlan.id,
                  step1Mode: step1Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep2Audit={async (step2Data, progress = 50) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_L_STEP_2_AUDIT',
                            moduleLData: {
                              ...(p.moduleLData || {}),
                              step2Audit: step2Data,
                              completionPercentage: Math.max(
                                p.moduleLData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleLPartialDataAction({
                  planId: currentPlan.id,
                  stepKey: 'step2Audit',
                  payload: step2Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep3Compiler={async (step3Data, progress = 65) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_L_STEP_3_COMPILER',
                            moduleLData: {
                              ...(p.moduleLData || {}),
                              step3Compiler: step3Data,
                              completionPercentage: Math.max(
                                p.moduleLData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleLPartialDataAction({
                  planId: currentPlan.id,
                  stepKey: 'step3Compiler',
                  payload: step3Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep4Appendices={async (step4Data, progress = 85) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_L_STEP_4_APPENDICES',
                            moduleLData: {
                              ...(p.moduleLData || {}),
                              step4Appendices: step4Data,
                              completionPercentage: Math.max(
                                p.moduleLData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleLPartialDataAction({
                  planId: currentPlan.id,
                  stepKey: 'step4Appendices',
                  payload: step4Data,
                  completionPercentage: progress,
                });
              });
            }}
            onSaveStep5Brief={async (step5Data, progress = 100) => {
              return runWithAutosaveTracking(async () => {
                setSession((prev) => {
                  const updated: BmuLocalSession = {
                    ...prev,
                    plans: prev.plans.map((p) =>
                      p.id === currentPlan.id
                        ? {
                            ...p,
                            currentModuleStep: 'MOD_L_STEP_5_BRIEF',
                            moduleLData: {
                              ...(p.moduleLData || {}),
                              step5DossierBrief: step5Data,
                              completionPercentage: Math.max(
                                p.moduleLData?.completionPercentage || 0,
                                progress
                              ),
                              lastSavedAt: new Date().toISOString(),
                            },
                          }
                        : p
                    ),
                  };
                  saveBmuSession(updated);
                  return updated;
                });
                await saveModuleLPartialDataAction({
                  planId: currentPlan.id,
                  stepKey: 'step5DossierBrief',
                  payload: step5Data,
                  completionPercentage: progress,
                });
              });
            }}
            onNavigateToModule={(mod, step) =>
              handleFocusSelectModule(mod, step ? Math.max(0, step - 1) : 0)
            }
            onOpenMasterDocument={openMasterDocumentWithHistory}
            onOpenBusinessPlanStudio={openBusinessPlanStudioWithHistory}
            onOpenGrantCenter={
              isGrantCheckerSupportedForCountry(selectedCountry)
                ? () => openGrantCenterWithHistory()
                : undefined
            }
            onOpenAskSidekick={(prompt) => {
              if (prompt) {
                setAskSidekickQuery(prompt);
                setAskUnicornOpen(true);
                void handleAskPreflightSidekick(prompt);
              } else {
                setAskUnicornOpen(true);
              }
            }}
            onParkQuestionInSession={handleParkSpecificQuestion}
          />
        ) : (
          <FocusBlankModuleView
            moduleCode={activeModule}
            onBackToDashboard={openProjectDashboardWithHistory}
            onSelectModule={(mod) => handleFocusSelectModule(mod, 0)}
          />
        )}
          </FocusFieldLockSurface>
        )}
      </FocusShell>

      {/* ========================================================= */}
      {/* FOCUS CANVAS WORKSPACE MODALS (SETTINGS, PAYWALL, DELETE) */}
      {/* ========================================================= */}
      <FocusPlanSettingsModal
        isOpen={isPlanSettingsOpen}
        planTitle={currentPlan.title}
        isVaultReadonly={activeEntitlement.isVaultReadonly}
        isSaving={isSavingPlanSettings}
        errorMessage={planSettingsError}
        settingsTitle={settingsTitle}
        onChangeTitle={setSettingsTitle}
        settingsSummary={settingsSummary}
        onChangeSummary={setSettingsSummary}
        settingsCountry={settingsCountry}
        onChangeCountry={setSettingsCountry}
        settingsIndustry={settingsIndustry}
        onChangeIndustry={setSettingsIndustry}
        settingsTrackMode={settingsTrackMode}
        onChangeTrackMode={setSettingsTrackMode}
        onSubmit={handleSavePlanSettingsInPlace}
        onClose={() => setIsPlanSettingsOpen(false)}
        onRequestDeleteCurrentPlan={() => {
          setDeletePlanError(null);
          setPlanToDelete({ id: currentPlan.id, title: currentPlan.title });
        }}
      />

      <FocusPaywallModal
        requestedFeature={paywallModalFeature}
        currency={countryPack.defaultCurrency}
        entitlement={activeEntitlement}
        isRedirecting={isRedirectingToStripe}
        checkoutError={stripeCheckoutError}
        onStartCheckout={(tier) => void handleStartModalCheckout(tier)}
        onClose={() => {
          setPaywallModalFeature(null);
          setStripeCheckoutError(null);
        }}
      />

      <FocusDeletePlanModal
        planToDelete={planToDelete}
        totalPlansCount={session.plans.length}
        isDeleting={isDeletingPlan}
        errorMessage={deletePlanError}
        onConfirmDelete={() => void handleConfirmDeletePlan()}
        onClose={() => {
          setPlanToDelete(null);
          setDeletePlanError(null);
        }}
      />

      {/* ========================================================= */}
      {/* FLOATING PARK QUESTION TOAST NOTIFICATION                 */}
      {/* ========================================================= */}
      {parkToast?.visible && (
        <aside
          aria-live="polite"
          className="fixed bottom-5 right-4 z-50 flex max-w-md animate-in fade-in slide-in-from-bottom-3 duration-200 items-start gap-3 rounded-xl border border-emerald-500/40 bg-slate-900/95 p-3.5 text-white shadow-2xl backdrop-blur-md sm:right-6"
        >
          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-600/30 text-emerald-400">
            <BookmarkPlus className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <span>Question Saved to Parking Lot</span>
              <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-300">
                Momentum Saved
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">
              &ldquo;{parkToast.questionText}&rdquo;
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  handleScrollToOpenQuestions();
                  setParkToast(null);
                }}
                className="h-6 border-slate-700 bg-slate-800/80 px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-slate-700 hover:text-white"
              >
                View in Parking Lot
                <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
              <button
                type="button"
                onClick={() => setParkToast(null)}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setParkToast(null)}
            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            title="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </aside>
      )}
    </div>
  );
}
