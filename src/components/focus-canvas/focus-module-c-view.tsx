'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleDot,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Gauge,
  GripVertical,
  HandCoins,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Type,
  Unlock,
  User,
  UserX,
  Users,
  X,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import { buildDynamicModuleCBlindSpots } from '@/lib/ai/module-c-blindspots';
import {
  buildModuleCMarkdownBrief,
  buildModuleCStandaloneHtmlDocument,
  type ModuleCBriefData,
} from '@/lib/export/module-c-brief';
import { generateQrCodeMatrix, generateQrCodeSvgString } from '@/lib/qr-code';
import {
  checkSurveyBoostAvailabilityAction,
  createSurveyBoostCheckoutAction,
  getSurveyBoostOrdersAction,
  getSurveyBoostTiersAction,
  type SurveyBoostTierItem,
} from '@/app/actions/survey-boost';
import { getFounderSurveyResponsesBySlugAction } from '@/app/actions/module-c';
import {
  deduplicateSurveyResponses,
  type ActiveStartupPlan,
  type InterviewChannelType,
  type InterviewCommitmentOutcomeType,
  type InterviewSignalBadgeType,
  type SavedCustomerInterviewLog,
  type SavedSurveyResponse,
  type SavedValidationSurvey,
  type SurveyAiInsightsSummary,
  type SurveyFocusAreaType,
  type SurveyOutreachTemplates,
  type SurveyQuestionItem,
  type SurveyQuestionType,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusBigRing,
  FocusHeading,
  FocusHelpChips,
  mapSchemaBlindSpotsToFocusCards,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
} from './focus-primitives';

const FALLBACK_BOOST_TIERS: SurveyBoostTierItem[] = [
  {
    id: 'starter_25',
    tierName: 'Quick Pulse Pack',
    responseCount: 25,
    priceEurCents: 4900,
    priceGbpCents: 4200,
    priceUsdCents: 5500,
    turnaroundHours: 24,
    targetAudienceType: 'CONSUMER',
    badgeLabel: '24h delivery',
    description: '25 verified respondents to test problem & initial spend.',
    features: ['25 verified human respondents', 'Country, age & employment filter'],
    isActive: true,
    displayOrder: 1,
  },
  {
    id: 'starter_50',
    tierName: 'Assessor Proof Pack',
    responseCount: 50,
    priceEurCents: 8900,
    priceGbpCents: 7900,
    priceUsdCents: 9900,
    turnaroundHours: 48,
    targetAudienceType: 'CONSUMER_OR_B2B',
    badgeLabel: 'Recommended for grants',
    description: '50 verified human answers meeting LEO & Innovate UK sample targets.',
    features: ['50 verified human respondents', 'Auto-syncs to Grant Appendix D'],
    isActive: true,
    displayOrder: 2,
  },
  {
    id: 'grant_ready_100',
    tierName: 'Grant & Seed Ready',
    responseCount: 100,
    priceEurCents: 17900,
    priceGbpCents: 15900,
    priceUsdCents: 19900,
    turnaroundHours: 48,
    targetAudienceType: 'TARGETED_NICHE',
    badgeLabel: 'Statistical proof',
    description: '100 verified respondents for Enterprise Ireland, Innovate UK & Angels.',
    features: ['100 verified human respondents', 'Full demographic targeting'],
    isActive: true,
    displayOrder: 3,
  },
];

/* Instant client-side Mom Test check (Matches momCheck() in survey.html) */
function runInstantMomCheck(text: string): { why: string; fix: string } | null {
  const s = (text || '').toLowerCase();
  if (/\b(would|will) you\b/.test(s)) {
    return {
      why: 'Asks about the future. People are overly optimistic about what they’ll do.',
      fix: 'How many times did you pay for or try a solution like this in the last 3 months?',
    };
  }
  if (/\b(do you like|is this a good idea|love|what do you think of my)\b/.test(s)) {
    return {
      why: 'Asks for an opinion. You’ll get polite compliments instead of facts.',
      fix: 'Tell me about the last time you dealt with this problem — what did you do?',
    };
  }
  return null;
}

export interface FocusModuleCViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  whiteLabelEnabled?: boolean;
  stepIndex: number; // 0 Plan | 1 Build | 2 Share | 3 Boost | 4 Results | 5 Interviews | 6 Blind spots | 7 Brief
  onStepChange: (idx: number) => void;

  onSaveSurvey: (
    survey: SavedValidationSurvey,
    allSurveys: SavedValidationSurvey[]
  ) => Promise<void>;
  onDeleteSurvey: (
    surveyId: string,
    publicSlug: string,
    remainingSurveys: SavedValidationSurvey[]
  ) => Promise<void>;
  onSaveInterviewLogs: (
    interviewLogs: SavedCustomerInterviewLog[],
    activeSurveySlug?: string
  ) => Promise<void>;
  onSaveModuleCBlindSpots?: (
    thingsToConsider: BlindSpotItem[],
    blindSpotDecisions?: Record<string, BlindSpotTriageDecision>
  ) => Promise<void>;
  onExtractMomTestInterviewWithAi: (params: {
    intervieweeNameOrRole: string;
    channel: InterviewChannelType;
    otherChannelText?: string;
    rawNotes: string;
  }) => Promise<{
    keyTakeaway: string;
    verbatimQuote: string;
    workaroundAndSpend: string;
    painScore1To5: number;
    commitmentOutcome: InterviewCommitmentOutcomeType;
    otherCommitmentText?: string;
    signalBadge: InterviewSignalBadgeType;
    momTestCoachingNote: string;
  } | null>;
  onGenerateSurveyWithAi: (params: {
    focusAreas: SurveyFocusAreaType[];
    otherFocusAreaText?: string;
    customAiFocusPrompt?: string;
    questionCount: number;
  }) => Promise<{
    title: string;
    introDescription: string;
    waitlistIncentiveText: string;
    questions: SurveyQuestionItem[];
    engineMode: 'gemini-2.5-flash' | 'smart-synthesizer';
  } | null>;
  onCheckMomTestQuestionWithAi: (params: {
    questionText: string;
    questionType: SurveyQuestionType;
    currentOptions?: string[];
  }) => Promise<{
    momTestPassed: boolean;
    momTestFeedback: string;
    momTestSuggestedRewrite: string;
    suggestedOptions?: string[];
  } | null>;
  onSuggestNextQuestionWithAi: (params: {
    existingQuestions: SurveyQuestionItem[];
    focusAreas?: SurveyFocusAreaType[];
  }) => Promise<SurveyQuestionItem | null>;
  onAnalyzeResultsWithAi: (params: {
    surveyTitle: string;
    questions: SurveyQuestionItem[];
    responses: SavedSurveyResponse[];
    interviewLogs?: SavedCustomerInterviewLog[];
  }) => Promise<SurveyAiInsightsSummary | null>;
  onParkQuestion: (text: string) => Promise<void>;
  onUseSpendInPricing: (spendAmount: number) => void;
  onContinueToModuleD: () => void;
}

function createStarterSurvey(plan: ActiveStartupPlan): SavedValidationSurvey {
  const baseSlug =
    (plan.title || 'startup')
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'my-survey';
  const currencySym =
    plan.baseCurrency === 'GBP' ? '£' : plan.baseCurrency === 'USD' ? '$' : '€';

  const nowIso = new Date().toISOString();
  return {
    id: `survey-${Date.now()}`,
    planId: plan.id,
    publicSlug: baseSlug,
    title: `${plan.title || 'Customer'} Discovery Survey`,
    introDescription: 'Quick 2-minute research survey — honest past experience only.',
    isActive: true,
    isPublished: false,
    collectLeadEmails: true,
    waitlistIncentiveText: 'Want early access when we launch? Leave your email.',
    focusAreas: ['PROBLEM_AND_PAIN', 'PAST_SPENDING_BUDGET', 'WORKFLOW_AND_HABITS'],
    questions: [
      {
        id: 'q-1',
        questionText: 'When did you last deal with this problem or book a similar solution?',
        type: 'MULTIPLE_CHOICE',
        options: ['In the last month', '1–6 months ago', 'Over 6 months ago', 'Never'],
        allowOther: false,
        momTestPassed: true,
      },
      {
        id: 'q-2',
        questionText: 'What did you pay last time?',
        type: 'MULTIPLE_CHOICE',
        options: [
          `Under ${currencySym}20`,
          `${currencySym}20–${currencySym}40`,
          `${currencySym}40–${currencySym}80`,
          `Over ${currencySym}80`,
        ],
        allowOther: false,
        momTestPassed: true,
      },
      {
        id: 'q-3',
        questionText: 'What frustrated you most about how you do it today?',
        type: 'MULTI_SELECT',
        options: ['Price', 'Booking or setup hassle', 'Too slow', 'Lack of local options'],
        allowOther: true,
        momTestPassed: true,
      },
      {
        id: 'q-4',
        questionText: 'How painful is this problem for you right now?',
        type: 'SCALE_1_5',
        scaleMinLabel: 'Not at all',
        scaleMaxLabel: 'Very painful',
        momTestPassed: true,
      },
      {
        id: 'q-5',
        questionText: 'How do you usually discover tools or services like this?',
        type: 'MULTI_SELECT',
        options: ['Instagram / Social', 'Friends or peers', 'Google search', 'Local community'],
        allowOther: true,
        momTestPassed: true,
      },
    ],
    responses: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function FocusModuleCView({
  plan,
  selectedCountry,
  isVaultReadonly,
  founderName,
  whiteLabelEnabled,
  stepIndex,
  onStepChange,
  onSaveSurvey,
  onDeleteSurvey,
  onSaveInterviewLogs,
  onSaveModuleCBlindSpots,
  onExtractMomTestInterviewWithAi,
  onGenerateSurveyWithAi,
  onCheckMomTestQuestionWithAi,
  onSuggestNextQuestionWithAi,
  onAnalyzeResultsWithAi,
  onParkQuestion,
  onUseSpendInPricing,
  onContinueToModuleD,
}: FocusModuleCViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';

  const [surveys, setSurveys] = useState<SavedValidationSurvey[]>(() =>
    Array.isArray(plan.moduleCData?.surveys)
      ? plan.moduleCData.surveys
      : [createStarterSurvey(plan)]
  );
  const [activeSurveyIdx, setActiveSurveyIdx] = useState(0);
  const activeSurvey: SavedValidationSurvey | undefined =
    surveys.length > 0
      ? surveys[Math.min(activeSurveyIdx, surveys.length - 1)]
      : undefined;

  const [interviewLogs, setInterviewLogs] = useState<SavedCustomerInterviewLog[]>(
    () => plan.moduleCData?.interviewLogs || []
  );

  // Step 0 (Studio Home & Live Evidence Collector) State
  const [evidenceScope, setEvidenceScope] = useState<'ALL' | 'SELECTED'>('ALL');
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [lastLiveSyncedAt, setLastLiveSyncedAt] = useState<Date | null>(null);
  const [isNewSurveyModalOpen, setIsNewSurveyModalOpen] = useState(false);
  const [newSurveyTemplate, setNewSurveyTemplate] = useState<
    'PROBLEM_SPEND' | 'PRICING_CHECK' | 'B2B_PULSE' | 'BLANK' | 'OTHER'
  >('PROBLEM_SPEND');
  const [customNewSurveyTitle, setCustomNewSurveyTitle] = useState('');
  const [isQuickInterviewModalOpen, setIsQuickInterviewModalOpen] = useState(false);
  const [quickChatWho, setQuickChatWho] = useState('');
  const [quickChatChannel, setQuickChatChannel] =
    useState<InterviewChannelType>('IN_PERSON_COFFEE');
  const [quickChatOtherChannel, setQuickChatOtherChannel] = useState('');
  const [quickChatNotes, setQuickChatNotes] = useState('');
  const [isSavingQuickChat, setIsSavingQuickChat] = useState(false);

  // Step 1 (Plan) State
  const [planQ, setPlanQ] = useFocusQuestionIndex(stepIndex);
  const [focusAreas, setFocusAreas] = useState<SurveyFocusAreaType[]>(
    activeSurvey?.focusAreas || [
      'PROBLEM_AND_PAIN',
      'PAST_SPENDING_BUDGET',
      'WORKFLOW_AND_HABITS',
    ]
  );
  const [otherFocusText, setOtherFocusText] = useState(
    activeSurvey?.otherFocusAreaText || ''
  );
  const [secondaryAud, setSecondaryAud] = useState<string[]>([]);
  const [otherAudText, setOtherAudText] = useState('');
  const [surveyLengthPreset, setSurveyLengthPreset] = useState<
    '1 min' | '2 min' | '4 min' | 'Other'
  >('2 min');
  const [isGeneratingSurvey, setIsGeneratingSurvey] = useState(false);

  // Step 2 (Build) State
  const [selectedQIdx, setSelectedQIdx] = useState(0);
  const [showSurveyMetaEditor, setShowSurveyMetaEditor] = useState(false);
  const [dismissedFlags, setDismissedFlags] = useState<Record<string, boolean>>({});
  const [isSuggestingQ, setIsSuggestingQ] = useState(false);
  const [isCheckingAiMom, setIsCheckingAiMom] = useState(false);

  // Step 3 (Share) State
  const [shareChannel, setShareChannel] = useState<
    'WhatsApp' | 'LinkedIn' | 'Reddit / FB group' | 'Email' | 'In person (QR)' | 'Other'
  >('WhatsApp');
  const [customShareMsg, setCustomShareMsg] = useState('');
  const [showQrFlyerSettings, setShowQrFlyerSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Step 4 (Boost — Buy Verified Answers) State
  const [boostTiers, setBoostTiers] = useState<SurveyBoostTierItem[]>(
    FALLBACK_BOOST_TIERS
  );
  const [boostOrders, setBoostOrders] = useState<any[]>([]);
  const [selectedTierId, setSelectedTierId] = useState<string>('starter_50');
  const [boostCountry, setBoostCountry] = useState<'IE' | 'GB' | 'ALL' | 'US'>(
    selectedCountry === 'GB' ? 'GB' : selectedCountry === 'US' ? 'US' : 'IE'
  );
  const [boostAge, setBoostAge] = useState<string>('ALL');
  const [boostGender, setBoostGender] = useState<string>('ALL');
  const [boostEmployment, setBoostEmployment] = useState<string>('ALL');
  const [boostScreenerQ, setBoostScreenerQ] = useState<string>('');
  const [poolCheckResult, setPoolCheckResult] = useState<{
    count?: number;
    note?: string;
  } | null>(null);
  const [isCheckingPool, setIsCheckingPool] = useState(false);
  const [isStartingBoostCheckout, setIsStartingBoostCheckout] = useState(false);
  const [boostError, setBoostError] = useState<string | null>(null);
  const [boostSuccessBanner, setBoostSuccessBanner] = useState<string | null>(
    null
  );

  // Step 5 (Results) State
  const [isSynthesizingResults, setIsSynthesizingResults] = useState(false);

  // Step 6 (Interviews) State
  const [logStep, setLogStep] = useState(0);
  const [selectedInterviewId, setSelectedInterviewId] = useState<string | null>(
    null
  );
  const [showCallCheatSheet, setShowCallCheatSheet] = useState(false);
  const [newLogName, setNewLogName] = useState('');
  const [newLogEmail, setNewLogEmail] = useState('');
  const [newLogChannel, setNewLogChannel] =
    useState<InterviewChannelType>('IN_PERSON_COFFEE');
  const [newLogOtherChannel, setNewLogOtherChannel] = useState('');
  const [newLogOutcome, setNewLogOutcome] =
    useState<InterviewCommitmentOutcomeType>('SHARED_DEEP_WORKFLOW_PAIN');
  const [newLogOtherOutcome, setNewLogOtherOutcome] = useState('');
  const [newLogPainScore, setNewLogPainScore] = useState<number>(4);
  const [newLogQuote, setNewLogQuote] = useState('');
  const [newLogRawNotes, setNewLogRawNotes] = useState('');
  const [newLogWorkaroundSpend, setNewLogWorkaroundSpend] = useState('');
  const [newLogCoachingNote, setNewLogCoachingNote] = useState('');
  const [newLogLinkedResponseId, setNewLogLinkedResponseId] = useState<
    string | undefined
  >(undefined);
  const [isExtractingCall, setIsExtractingCall] = useState(false);

  // Step 7 (Blind spots — hydrated from persisted moduleCData)
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => plan.moduleCData?.blindSpotDecisions || {});

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2000);
  };

  // Detect Stripe Checkout return (?boost_success=true / ?boost_canceled=true)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const isSuccess = params.get('boost_success') === 'true';
    const isCanceled = params.get('boost_canceled') === 'true';
    if (!isSuccess && !isCanceled) return;

    if (isSuccess) {
      setBoostSuccessBanner(
        'Payment confirmed. Your survey is being dispatched to verified respondents — answers will stream automatically into Results and your Studio feed.'
      );
      if (activeSurvey) {
        getSurveyBoostOrdersAction(
          activeSurvey.id || activeSurvey.publicSlug,
          plan.id
        )
          .then((res) => {
            if (res.success) setBoostOrders(res.orders || []);
          })
          .catch(() => {});
      }
    } else if (isCanceled) {
      setBoostError('Checkout was canceled — no payment was charged.');
    }

    if (stepIndex !== 4) {
      onStepChange(4);
    }

    params.delete('boost_success');
    params.delete('boost_canceled');
    params.delete('order_id');
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
    window.history.replaceState({}, '', cleanUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const surveysRef = useRef(surveys);
  surveysRef.current = surveys;

  // Live Cloud Evidence Collector Sync (multi-survey + visibility-aware 20s pulse on Studio & Results)
  const syncAllLiveResponses = React.useCallback(
    async (showManualSpinner = false) => {
      const currentList = surveysRef.current;
      if (!currentList.length) return;
      if (showManualSpinner) setIsSyncingLive(true);
      try {
        const results = await Promise.all(
          currentList.map((sv) =>
            sv.publicSlug
              ? getFounderSurveyResponsesBySlugAction({
                  planId: plan.id,
                  publicSlug: sv.publicSlug,
                }).catch(() => null)
              : Promise.resolve(null)
          )
        );
        setSurveys((prev) =>
          prev.map((sv, idx) => {
            const fetched = results[idx]?.survey?.responses;
            if (results[idx]?.found && Array.isArray(fetched)) {
              const merged = deduplicateSurveyResponses([
                ...fetched,
                ...(sv.responses || []),
              ]);
              return { ...sv, responses: merged };
            }
            return sv;
          })
        );
        setLastLiveSyncedAt(new Date());
      } finally {
        if (showManualSpinner) setIsSyncingLive(false);
      }
    },
    [plan.id]
  );

  useEffect(() => {
    void syncAllLiveResponses(false);
  }, [activeSurvey?.publicSlug, syncAllLiveResponses]);

  useEffect(() => {
    if (stepIndex !== 0 && stepIndex !== 5) return;
    const onFocus = () => {
      void syncAllLiveResponses(false);
    };
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void syncAllLiveResponses(false);
      }
    }, 20000);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [stepIndex, syncAllLiveResponses]);

  useEffect(() => {
    if (stepIndex !== 0 && stepIndex !== 4) return;
    if (stepIndex === 4) {
      getSurveyBoostTiersAction()
        .then((res) => {
          if (res.success && res.tiers.length > 0) setBoostTiers(res.tiers);
        })
        .catch(() => {});
    }
    if (activeSurvey) {
      getSurveyBoostOrdersAction(
        activeSurvey.id || activeSurvey.publicSlug,
        plan.id
      )
        .then((res) => {
          if (res.success) setBoostOrders(res.orders || []);
        })
        .catch(() => {});
    }
  }, [stepIndex, activeSurvey, plan.id]);

  const updateCurrentSurvey = async (
    updater: (curr: SavedValidationSurvey) => SavedValidationSurvey,
    persist = true
  ) => {
    if (!activeSurvey) return;
    const updated = updater(activeSurvey);
    const safeCurrentIdx = Math.min(activeSurveyIdx, surveys.length - 1);
    const nextList = surveys.map((s, idx) =>
      idx === safeCurrentIdx ? updated : s
    );
    setSurveys(nextList);
    if (persist && !isVaultReadonly) {
      await onSaveSurvey(updated, nextList);
    }
  };

  const renderEmptySurveyFallback = () => (
    <div className="flex h-full flex-col items-center justify-center bg-white px-6 text-center">
      <div className="max-w-md rounded-2xl border border-line bg-surface p-8">
        <div className="text-lg font-semibold text-slate-900">
          No active survey yet
        </div>
        <p className="mt-1.5 text-sm text-slate-500">
          Create a Mom-Test survey from Survey Studio to start collecting customer answers.
        </p>
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onStepChange(0)}
            className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-surface"
          >
            Back to Studio
          </button>
          {!isVaultReadonly ? (
            <button
              type="button"
              onClick={() => {
                onStepChange(0);
                setIsNewSurveyModalOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Create survey
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  const realResponses = useMemo(
    () => (activeSurvey?.responses || []).filter((r) => !r.isSimulated),
    [activeSurvey?.responses]
  );
  const displayResponses = useMemo(
    () =>
      realResponses.length > 0
        ? realResponses
        : activeSurvey?.responses || [],
    [realResponses, activeSurvey?.responses]
  );

  const liveBlindSpots = useMemo<BlindSpotItem[]>(
    () =>
      buildDynamicModuleCBlindSpots({
        planTitle: plan.title,
        industryCategory: plan.industryCategory,
        hqCountryCode: selectedCountry,
        surveys,
        interviewLogs,
      }),
    [plan.title, plan.industryCategory, selectedCountry, surveys, interviewLogs]
  );

  /* =========================================================
     0. STUDIO HOME VIEW (Option 3: 50/50 Focus Split + Live Evidence Collector)
     ========================================================= */
  const handleCreateSurveyFromTemplate = async () => {
    if (isVaultReadonly) return;
    const nowIso = new Date().toISOString();
    const baseSlug =
      (plan.title || 'startup')
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'survey';
    const suffix = Math.random().toString(36).slice(2, 6);

    const templateConfigs: Record<
      'PROBLEM_SPEND' | 'PRICING_CHECK' | 'B2B_PULSE' | 'BLANK' | 'OTHER',
      {
        title: string;
        focus: SurveyFocusAreaType[];
        questions: SurveyQuestionItem[];
      }
    > = {
      PROBLEM_SPEND: {
        title: `${plan.title || 'Customer'} — Problem & Spend Survey`,
        focus: ['PROBLEM_AND_PAIN', 'PAST_SPENDING_BUDGET', 'WORKFLOW_AND_HABITS'],
        questions: createStarterSurvey(plan).questions,
      },
      PRICING_CHECK: {
        title: `${plan.title || 'Customer'} — Price & Package Survey`,
        focus: ['PAST_SPENDING_BUDGET', 'CURRENT_WORKAROUNDS', 'FEATURE_PRIORITIES'],
        questions: [
          {
            id: `q-${Date.now()}-1`,
            questionText: 'What did you pay the last time you solved this problem or bought an alternative?',
            type: 'MULTIPLE_CHOICE',
            options: [
              `Nothing / DIY`,
              `Under ${currencySym}25`,
              `${currencySym}25–${currencySym}60`,
              `Over ${currencySym}60`,
            ],
            allowOther: false,
            momTestPassed: true,
          },
          {
            id: `q-${Date.now()}-2`,
            questionText: 'How did you pay for that solution?',
            type: 'MULTIPLE_CHOICE',
            options: ['One-off purchase', 'Monthly subscription', 'Bundle / multi-pack', 'Company expensed it'],
            allowOther: true,
            momTestPassed: true,
          },
          {
            id: `q-${Date.now()}-3`,
            questionText: 'What made that price feel worth it — or frustrating?',
            type: 'OPEN_TEXT',
            momTestPassed: true,
          },
        ],
      },
      B2B_PULSE: {
        title: `${plan.title || 'Customer'} — B2B Buyer & Budget Pulse`,
        focus: ['PROBLEM_AND_PAIN', 'WORKFLOW_AND_HABITS', 'PAST_SPENDING_BUDGET'],
        questions: [
          {
            id: `q-${Date.now()}-1`,
            questionText: 'How many hours a week does your team spend handling this today?',
            type: 'MULTIPLE_CHOICE',
            options: ['Under 1 hour', '1–3 hours', '4–8 hours', '8+ hours'],
            allowOther: false,
            momTestPassed: true,
          },
          {
            id: `q-${Date.now()}-2`,
            questionText: 'When your team adopts a tool or service like this, who signs off on the budget?',
            type: 'MULTIPLE_CHOICE',
            options: ['I sign off directly', 'Team lead / manager', 'Finance / procurement', 'Founder / MD'],
            allowOther: true,
            momTestPassed: true,
          },
          {
            id: `q-${Date.now()}-3`,
            questionText: 'What did your company spend on this area over the past 12 months?',
            type: 'MULTIPLE_CHOICE',
            options: [
              `${currencySym}0 (in-house spreadsheet)`,
              `Under ${currencySym}500`,
              `${currencySym}500–${currencySym}2,500`,
              `Over ${currencySym}2,500`,
            ],
            allowOther: false,
            momTestPassed: true,
          },
        ],
      },
      BLANK: {
        title: `${plan.title || 'Customer'} Survey #${surveys.length + 1}`,
        focus: ['PROBLEM_AND_PAIN'],
        questions: [
          {
            id: `q-${Date.now()}-1`,
            questionText: 'Tell me about the last time you dealt with this problem — what happened?',
            type: 'OPEN_TEXT',
            momTestPassed: true,
          },
        ],
      },
      OTHER: {
        title:
          customNewSurveyTitle.trim() ||
          `${plan.title || 'Customer'} Custom Survey`,
        focus: ['PROBLEM_AND_PAIN', 'PAST_SPENDING_BUDGET'],
        questions: createStarterSurvey(plan).questions,
      },
    };

    const chosen = templateConfigs[newSurveyTemplate];
    const freshSurvey: SavedValidationSurvey = {
      id: `survey-${Date.now()}`,
      planId: plan.id,
      publicSlug: `${baseSlug.slice(0, 28)}-${suffix}`,
      title: chosen.title,
      introDescription:
        'Quick 2-minute research survey — honest past experience only.',
      isActive: true,
      isPublished: false,
      collectLeadEmails: true,
      waitlistIncentiveText:
        'Want early access when we launch? Leave your email.',
      focusAreas: chosen.focus,
      questions: chosen.questions,
      responses: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextList = [...surveys, freshSurvey];
    setSurveys(nextList);
    setActiveSurveyIdx(nextList.length - 1);
    setIsNewSurveyModalOpen(false);
    setCustomNewSurveyTitle('');
    await onSaveSurvey(freshSurvey, nextList);
    notify('Created new survey');
    onStepChange(newSurveyTemplate === 'BLANK' ? 2 : 1);
  };

  const handleSaveQuickInterviewFromStudio = async () => {
    if (isVaultReadonly || !quickChatWho.trim() || !quickChatNotes.trim()) return;
    setIsSavingQuickChat(true);
    try {
      let extracted: Awaited<ReturnType<typeof onExtractMomTestInterviewWithAi>> = null;
      if (quickChatNotes.trim().length >= 15) {
        extracted = await onExtractMomTestInterviewWithAi({
          intervieweeNameOrRole: quickChatWho.trim(),
          channel: quickChatChannel,
          otherChannelText:
            quickChatChannel === 'OTHER' ? quickChatOtherChannel : undefined,
          rawNotes: quickChatNotes.trim(),
        }).catch(() => null);
      }

      const newEntry: SavedCustomerInterviewLog = {
        id: `int-${Date.now()}`,
        intervieweeNameOrRole: quickChatWho.trim(),
        date: new Date().toISOString().slice(0, 10),
        channel: quickChatChannel,
        otherChannelText:
          quickChatChannel === 'OTHER' ? quickChatOtherChannel : undefined,
        rawNotes: quickChatNotes.trim(),
        keyTakeaway:
          extracted?.keyTakeaway || quickChatNotes.trim().slice(0, 140),
        verbatimQuote:
          extracted?.verbatimQuote || quickChatNotes.trim().slice(0, 160),
        workaroundAndSpend: extracted?.workaroundAndSpend || '',
        painScore1To5: extracted?.painScore1To5 ?? 4,
        commitmentOutcome:
          extracted?.commitmentOutcome || 'SHARED_DEEP_WORKFLOW_PAIN',
        signalBadge: extracted?.signalBadge || 'STRONG_SIGNAL',
        momTestCoachingNote: extracted?.momTestCoachingNote || '',
        createdAt: new Date().toISOString(),
      };

      const nextLogs = [newEntry, ...interviewLogs];
      setInterviewLogs(nextLogs);
      await onSaveInterviewLogs(nextLogs, activeSurvey?.publicSlug);
      setIsQuickInterviewModalOpen(false);
      setQuickChatWho('');
      setQuickChatNotes('');
      setQuickChatOtherChannel('');
      notify('1-on-1 interview logged');
    } finally {
      setIsSavingQuickChat(false);
    }
  };

  const renderStudioView = () => {
    const targetSurveys =
      evidenceScope === 'SELECTED' && activeSurvey ? [activeSurvey] : surveys;
    const scopedRealResponses = targetSurveys.flatMap((sv) =>
      (sv.responses || []).filter((r) => !r.isSimulated)
    );
    const scopedWaitlistCount = scopedRealResponses.filter(
      (r) => r.joinedWaitlist || Boolean(r.respondentEmail?.includes('@'))
    ).length;
    const boostedResponsesCount = scopedRealResponses.filter(
      (r) => Boolean((r as any).source && (r as any).source !== 'ORGANIC')
    ).length;
    const organicResponsesCount = Math.max(
      0,
      scopedRealResponses.length - boostedResponsesCount
    );
    const hasActiveBoostOrder = boostOrders.some(
      (o) => o.status === 'ACTIVE' || o.status === 'PROCESSING' || o.status === 'PAID'
    );

    // Build live distribution chart from real responses (preferring past-spend / price MC question)
    const chartSurvey = activeSurvey || surveys[0];
    const mcQuestions = (chartSurvey?.questions || []).filter(
      (q) =>
        (q.type === 'MULTIPLE_CHOICE' || q.type === 'MULTI_SELECT') &&
        Array.isArray(q.options) &&
        q.options.length > 0
    );
    const spendQuestion =
      mcQuestions.find((q) =>
        (q.options || []).some((opt) => /[€£$]\s*\d+/.test(opt))
      ) ||
      mcQuestions.find((q) =>
        /pay|paid|spend|spent|price|cost|budget|€|£|\$/i.test(
          `${q.questionText} ${(q.options || []).join(' ')}`
        )
      ) ||
      mcQuestions[0];

    const chartResponses = (chartSurvey?.responses || []).filter(
      (r) => !r.isSimulated
    );

    const chartBars: Array<{ label: string; count: number; pct: number }> = (() => {
      if (!spendQuestion || !spendQuestion.options?.length) return [];
      const counts = spendQuestion.options.map((opt) => {
        let c = 0;
        for (const r of chartResponses) {
          const ans = r.answers?.[spendQuestion.id];
          if (!ans) continue;
          if (ans.selectedOption === opt) c += 1;
          else if (Array.isArray(ans.selectedOptions) && ans.selectedOptions.includes(opt)) {
            c += 1;
          }
        }
        return { label: opt, count: c };
      });
      let otherCount = 0;
      const otherSamples: string[] = [];
      for (const r of chartResponses) {
        const ans = r.answers?.[spendQuestion.id];
        if (!ans) continue;
        const pickedOther =
          ans.selectedOption === 'OTHER' ||
          (Array.isArray(ans.selectedOptions) && ans.selectedOptions.includes('OTHER'));
        if (pickedOther) {
          otherCount += 1;
          if (ans.otherText?.trim()) {
            otherSamples.push(ans.otherText.trim());
          }
        }
      }
      if (otherCount > 0) {
        counts.push({
          label:
            otherSamples.length > 0
              ? `Other (${otherSamples[0]})`
              : 'Other (write-in)',
          count: otherCount,
        });
      }
      const total = Math.max(
        1,
        counts.reduce((sum, x) => sum + x.count, 0)
      );
      return counts.slice(0, 6).map((x) => ({
        label: x.label,
        count: x.count,
        pct: chartResponses.length > 0 ? Math.round((x.count / total) * 100) : 0,
      }));
    })();

    const topBarIdx = chartBars.reduce(
      (bestIdx, cur, idx, arr) =>
        cur.count > (arr[bestIdx]?.count ?? -1) ? idx : bestIdx,
      0
    );
    const topBarOption =
      chartResponses.length > 0 ? chartBars[topBarIdx]?.label : null;

    // Parse a numeric price from the winning spend bracket if present (e.g. "€20–€40" -> 30)
    const detectedSpendNumber = (() => {
      if (!topBarOption) return null;
      const nums = (topBarOption.match(/\d+(?:\.\d+)?/g) || [])
        .map(Number)
        .filter((n) => n > 0);
      if (nums.length >= 2) return Math.round((nums[0] + nums[1]) / 2);
      if (nums.length === 1) return nums[0];
      return null;
    })();

    const syncedTimeLabel = lastLiveSyncedAt
      ? lastLiveSyncedAt.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Live';

    return (
      <>
        <div className="grid h-full grid-cols-1 lg:grid-cols-2">
          {/* LEFT WHITE PANE: Calm Focus Canvas Launcher + Survey Switcher */}
          <div className="flex flex-col overflow-y-auto bg-white px-6 pb-20 pt-8 sm:px-10 lg:px-14 lg:pt-10 scroll-thin">
            <div className="text-sm text-slate-500">Survey Studio</div>
            <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
              What would you like to learn from customers?
            </h1>
            <p className="mt-2 text-[15px] text-slate-500">
              Create a bias-free survey, log a live chat, or top up verified responses.
            </p>

            {/* 3 Tactile Action Cards */}
            <div className="mt-8 space-y-2.5">
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setIsNewSurveyModalOpen(true)}
                className="flex w-full items-center gap-4 rounded-2xl border border-emerald-700 bg-emerald-50/70 p-4 text-left transition hover:bg-emerald-50 disabled:opacity-60"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-2xs">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-900">
                    Create a new survey
                  </span>
                  <span className="block text-xs text-slate-600">
                    Mom-Test questions drafted from your plan in 2 minutes
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700" />
              </button>

              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => setIsQuickInterviewModalOpen(true)}
                className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:bg-surface disabled:opacity-60"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-slate-700">
                  <Mic className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-900">
                    Log a 1-on-1 interview
                  </span>
                  <span className="block text-xs text-slate-500">
                    Paste call or coffee notes · auto-extracts quotes &amp; signal
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onStepChange(4)}
                className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:bg-surface"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-slate-700">
                  <Users className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-900">
                    Buy verified answers (Boost)
                  </span>
                  <span className="block text-xs text-slate-500">
                    25–100 targeted {selectedCountry === 'GB' ? 'UK' : 'IE / UK'} respondents delivered in ~24h
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </div>

            {/* Active & Draft Surveys Switcher */}
            <div className="mt-9">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Active &amp; draft surveys ({surveys.length})
                </span>
                {surveys.length > 0 && (
                  <span className="text-xs text-slate-400">
                    Click a survey to select or edit
                  </span>
                )}
              </div>

              {surveys.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed border-line bg-surface/60 p-6 text-center">
                  <p className="text-sm text-slate-500">
                    You have 0 surveys right now. Click <b>Create a new survey</b> above whenever you’re ready.
                  </p>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
                  {surveys.map((sv, idx) => {
                    const isSelected = idx === activeSurveyIdx;
                    const svAnswers = (sv.responses || []).filter(
                      (r) => !r.isSimulated
                    ).length;
                    const isPaused = sv.isPublished && sv.isActive === false;
                    const isLive = Boolean(
                      (sv.isPublished || svAnswers > 0) && !isPaused
                    );

                    return (
                      <div
                        key={sv.id}
                        onClick={() => setActiveSurveyIdx(idx)}
                        className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition ${
                          isSelected ? 'bg-emerald-50/50' : 'hover:bg-surface'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-700" />
                            ) : null}
                            <span className="truncate text-sm font-medium text-slate-900">
                              {sv.title}
                            </span>
                          </div>
                          <div className="num mt-0.5 truncate text-xs text-slate-400">
                            /v/{sv.publicSlug} · {sv.questions.length} Qs
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isPaused
                                ? 'bg-amber-50 text-amber-800'
                                : isLive
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-surface text-slate-600'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isPaused
                                  ? 'bg-amber-500'
                                  : isLive
                                    ? 'bg-emerald-600'
                                    : 'bg-slate-400'
                              }`}
                            />
                            {isPaused
                              ? 'Paused'
                              : svAnswers > 0
                                ? `${svAnswers} ans`
                                : isLive
                                  ? 'Live'
                                  : 'Draft'}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSurveyIdx(idx);
                              onStepChange(2);
                            }}
                            className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-surface"
                          >
                            Build
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSurveyIdx(idx);
                              onStepChange(svAnswers > 0 ? 5 : 3);
                            }}
                            className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                          >
                            {svAnswers > 0 ? 'Results' : 'Share'}
                          </button>
                          {!isVaultReadonly ? (
                            <button
                              type="button"
                              title="Delete survey"
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (
                                  !window.confirm(
                                    `Delete "${sv.title}"${
                                      svAnswers > 0
                                        ? ` and its ${svAnswers} recorded response(s)`
                                        : ''
                                    }?`
                                  )
                                ) {
                                  return;
                                }
                                const remaining = surveys.filter(
                                  (_, j) => j !== idx
                                );
                                setSurveys(remaining);
                                setActiveSurveyIdx(0);
                                await onDeleteSurvey(
                                  sv.id,
                                  sv.publicSlug,
                                  remaining
                                );
                                notify('Deleted survey');
                              }}
                              className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SURFACE PANE: Live Evidence Collector */}
          <aside className="overflow-y-auto border-t border-line bg-surface px-6 pb-20 pt-8 sm:px-10 lg:border-l lg:border-t-0 lg:pt-10 scroll-thin">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  <span>Live evidence collected</span>
                  <button
                    type="button"
                    onClick={() => void syncAllLiveResponses(true)}
                    title={`Auto-syncs every 20s · Last synced ${syncedTimeLabel}`}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-slate-400 transition hover:bg-white hover:text-slate-700"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isSyncingLive ? 'animate-spin text-emerald-700' : ''}`}
                    />
                    <span className="num text-[11px]">{syncedTimeLabel}</span>
                  </button>
                </div>
                <div className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
                  <span className="num">{scopedRealResponses.length}</span>{' '}
                  answers · <span className="num">{interviewLogs.length}</span>{' '}
                  chats
                </div>
                {(boostedResponsesCount > 0 || hasActiveBoostOrder) && (
                  <div className="mt-1 text-xs text-emerald-800">
                    <span className="num">{organicResponsesCount}</span> organic ·{' '}
                    <span className="num">{boostedResponsesCount}</span> boosted
                    {hasActiveBoostOrder ? ' (Boost order active)' : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {surveys.length > 1 ? (
                  <div className="flex items-center rounded-xl border border-line bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setEvidenceScope('ALL')}
                      className={`rounded-lg px-2.5 py-1 font-medium ${
                        evidenceScope === 'ALL'
                          ? 'bg-surface text-slate-900'
                          : 'text-slate-500'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEvidenceScope('SELECTED')}
                      className={`rounded-lg px-2.5 py-1 font-medium ${
                        evidenceScope === 'SELECTED'
                          ? 'bg-surface text-slate-900'
                          : 'text-slate-500'
                      }`}
                    >
                      Selected
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => onStepChange(5)}
                  className="num rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-emerald-800 transition hover:border-emerald-300"
                >
                  {scopedWaitlistCount} waitlist
                </button>
              </div>
            </div>

            {/* Live Past-Spend / Top-Answer Distribution Card */}
            <div className="mt-6 rounded-2xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="truncate font-medium text-slate-700">
                  {spendQuestion?.questionText || 'What respondents paid last time'}
                </span>
                {detectedSpendNumber ? (
                  <button
                    type="button"
                    onClick={() => onUseSpendInPricing(detectedSpendNumber)}
                    className="num shrink-0 font-semibold text-emerald-700 hover:underline"
                  >
                    Top: {currencySym}
                    {detectedSpendNumber} · Use in Pricing →
                  </button>
                ) : topBarOption ? (
                  <span className="num shrink-0 font-medium text-emerald-800">
                    Top: {topBarOption}
                  </span>
                ) : null}
              </div>

              {chartResponses.length === 0 ? (
                <div className="py-7 text-center">
                  <p className="text-xs text-slate-400">
                    Live answer bars appear automatically as people complete{' '}
                    <span className="num text-slate-600">
                      /v/{chartSurvey?.publicSlug}
                    </span>
                    .
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-3 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onStepChange(3)}
                      className="text-emerald-700 hover:underline"
                    >
                      Share link or QR →
                    </button>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => onStepChange(4)}
                      className="text-slate-600 hover:text-slate-900"
                    >
                      Boost answers
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 flex h-28 items-end gap-3">
                  {chartBars.map((bar, idx) => (
                    <div
                      key={bar.label}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="num text-[10px] text-slate-400">
                        {bar.pct}%
                      </span>
                      <div
                        className={`w-full rounded-t transition-all ${
                          idx === topBarIdx ? 'bg-emerald-700' : 'bg-slate-200'
                        }`}
                        style={{
                          height: `${Math.max(6, Math.round(bar.pct * 0.72))}px`,
                        }}
                      />
                      <span
                        title={bar.label}
                        className="num w-full truncate text-center text-[11px] text-slate-500"
                      >
                        {bar.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Latest 1-on-1 Interviews Stream */}
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Latest 1-on-1 interviews ({interviewLogs.length})</span>
                <button
                  type="button"
                  onClick={() => onStepChange(6)}
                  className="text-emerald-700 hover:underline"
                >
                  {interviewLogs.length > 0 ? 'See all →' : 'Open logger →'}
                </button>
              </div>

              {interviewLogs.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white p-6 text-center">
                  <p className="text-xs text-slate-500">
                    No customer chats logged yet. Even 5 short coffee or phone chats give grant assessors strong proof.
                  </p>
                  <button
                    type="button"
                    disabled={isVaultReadonly}
                    onClick={() => setIsQuickInterviewModalOpen(true)}
                    className="mt-3 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    + Log your first chat
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {interviewLogs.slice(0, 3).map((log) => {
                    const isStrong =
                      log.signalBadge === 'STRONG_SIGNAL' ||
                      log.commitmentOutcome === 'ASKED_TO_PILOT_OR_BUY';
                    const isFluff =
                      log.signalBadge === 'POLITE_FLUFF' ||
                      log.commitmentOutcome === 'POLITE_COMPLIMENTS_ONLY';
                    return (
                      <div
                        key={log.id}
                        onClick={() => onStepChange(6)}
                        className="cursor-pointer rounded-2xl border border-line bg-white p-4 transition hover:border-emerald-300"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-semibold text-slate-900">
                            {log.intervieweeNameOrRole}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                              isStrong
                                ? 'bg-emerald-50 text-emerald-800'
                                : isFluff
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-surface text-slate-600'
                            }`}
                          >
                            {isStrong ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                            ) : isFluff ? (
                              <AlertCircle className="h-3 w-3 text-amber-700" />
                            ) : null}
                            {isStrong
                              ? 'Strong signal'
                              : isFluff
                                ? 'Polite praise'
                                : 'Learning'}
                          </span>
                        </div>
                        <p className="doc mt-1.5 line-clamp-2 text-sm italic text-slate-700">
                          “{log.verbatimQuote || log.keyTakeaway || log.rawNotes}”
                        </p>
                        {log.workaroundAndSpend ? (
                          <div className="num mt-1.5 text-[11px] text-slate-400">
                            {log.workaroundAndSpend}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Module Wrap-Up: Blind Spots & Validation Brief (Synthesizes All Surveys + Interviews) */}
            <div className="mt-7 border-t border-line pt-6">
              <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Wrap up Customer Validation</span>
                <span className="text-slate-400">All surveys &amp; chats</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onStepChange(7)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-emerald-300"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Blind spots</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <span className="num">{liveBlindSpots.length}</span> checks to review
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </button>

                <button
                  type="button"
                  onClick={() => onStepChange(8)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-emerald-300"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Proof brief</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Export &amp; start Product
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700" />
                </button>
              </div>
            </div>
          </aside>
        </div>

        {/* MODAL 1: CREATE NEW SURVEY TEMPLATE PICKER */}
        {isNewSurveyModalOpen ? (
          <div
            onClick={() => setIsNewSurveyModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-2xl sm:p-7"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900">
                  New customer survey
                </h3>
                <button
                  type="button"
                  onClick={() => setIsNewSurveyModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-surface"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Pick a starting point — every question is checked for Mom-Test bias.
              </p>

              <div className="mt-5 space-y-2">
                {(
                  [
                    [
                      'PROBLEM_SPEND',
                      'Problem & past spend',
                      '5 questions · Best first survey for strangers',
                      Compass,
                    ],
                    [
                      'PRICING_CHECK',
                      'Price & package check',
                      '3 questions · Anchors Module H Pricing',
                      TrendingUp,
                    ],
                    [
                      'B2B_PULSE',
                      'B2B / corporate buyer pulse',
                      '3 questions · Team hours & budget sign-off',
                      Building2,
                    ],
                    [
                      'BLANK',
                      'Blank survey',
                      'Start from scratch in the Builder',
                      Plus,
                    ],
                    [
                      'OTHER',
                      'Other (custom topic)',
                      'Name your own custom survey focus',
                      MoreHorizontal,
                    ],
                  ] as const
                ).map(([code, title, sub, IconComp]) => {
                  const on = newSurveyTemplate === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setNewSurveyTemplate(code)}
                      className={`flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                        on
                          ? 'border-emerald-700 bg-emerald-50/70'
                          : 'border-line hover:bg-surface'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          on
                            ? 'bg-white text-emerald-700'
                            : 'bg-surface text-slate-500'
                        }`}
                      >
                        <IconComp className="h-4 w-4" />
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-slate-900">
                          {title}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {sub}
                        </span>
                      </span>
                      {on ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {newSurveyTemplate === 'OTHER' ? (
                <input
                  type="text"
                  value={customNewSurveyTitle}
                  onChange={(e) => setCustomNewSurveyTitle(e.target.value)}
                  placeholder="Custom survey title (e.g. Q4 Gift Buyers Pulse)…"
                  className="mt-3 w-full rounded-xl border border-line px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
                />
              ) : null}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewSurveyModalOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm text-slate-600 hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateSurveyFromTemplate()}
                  className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Create survey
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* MODAL 2: QUICK-LOG 1-ON-1 INTERVIEW */}
        {isQuickInterviewModalOpen ? (
          <div
            onClick={() => setIsQuickInterviewModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-2xl sm:p-7"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900">
                  Log a 1-on-1 chat
                </h3>
                <button
                  type="button"
                  onClick={() => setIsQuickInterviewModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-surface"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Paste rough notes — we’ll extract the quote, past spend, and signal badge onto your live feed.
              </p>

              <input
                type="text"
                value={quickChatWho}
                onChange={(e) => setQuickChatWho(e.target.value)}
                placeholder="Who did you speak with? (e.g. Siobhán · Primary teacher)"
                className="mt-4 w-full rounded-xl border border-line px-3.5 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
              />

              <div className="mt-3 flex flex-wrap gap-1.5">
                {(
                  [
                    ['IN_PERSON_COFFEE', 'In person'],
                    ['ZOOM_VIDEO', 'Video call'],
                    ['PHONE_CALL', 'Phone'],
                    ['LINKEDIN_DM_CHAT', 'DM'],
                    ['OTHER', 'Other'],
                  ] as Array<[InterviewChannelType, string]>
                ).map(([ch, label]) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setQuickChatChannel(ch)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      quickChatChannel === ch
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-line text-slate-600 hover:bg-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {quickChatChannel === 'OTHER' ? (
                <input
                  type="text"
                  value={quickChatOtherChannel}
                  onChange={(e) => setQuickChatOtherChannel(e.target.value)}
                  placeholder="Where did you chat?"
                  className="mt-2.5 w-full rounded-xl border border-line px-3.5 py-2 text-base outline-none focus:border-emerald-700 sm:text-sm"
                />
              ) : null}

              <textarea
                rows={4}
                value={quickChatNotes}
                onChange={(e) => setQuickChatNotes(e.target.value)}
                placeholder="What happened the last time they dealt with this problem? What did they pay or try?"
                className="mt-3 w-full rounded-xl border border-line p-3.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickInterviewModalOpen(false);
                    onStepChange(6);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Open full interview workspace →
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsQuickInterviewModalOpen(false)}
                    className="rounded-xl px-4 py-2.5 text-sm text-slate-600 hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      isSavingQuickChat ||
                      !quickChatWho.trim() ||
                      !quickChatNotes.trim()
                    }
                    onClick={() => void handleSaveQuickInterviewFromStudio()}
                    className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {isSavingQuickChat ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    {isSavingQuickChat ? 'Extracting…' : 'Save chat'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </>
    );
  };

  /* =========================================================
     1. PLAN VIEW (Matches vPlan() in survey.html)
     ========================================================= */
  const renderPlanView = () => {
    if (!activeSurvey) return renderEmptySurveyFallback();
    const qCountTarget =
      surveyLengthPreset === '1 min'
        ? 4
        : surveyLengthPreset === '4 min'
          ? 10
          : 6;

    const focusPills: Array<[SurveyFocusAreaType, string]> = [
      ['PROBLEM_AND_PAIN', 'Pain'],
      ['CURRENT_WORKAROUNDS', 'Workarounds'],
      ['PAST_SPENDING_BUDGET', 'Past spending'],
      ['WORKFLOW_AND_HABITS', 'Habits'],
      ['FEATURE_PRIORITIES', 'Top outcome'],
      ['OTHER', 'Other'],
    ];

    const toggleFocus = (code: SurveyFocusAreaType) => {
      setFocusAreas((prev) =>
        prev.includes(code)
          ? prev.filter((x) => x !== code)
          : prev.length < 3
            ? [...prev, code]
            : prev
      );
    };

    const leftScreens = [
      () => (
        <>
          <FocusHeading
            title={
              <>
                What do you most need
                <br />
                to learn from people?
              </>
            }
            subtitle="Pick up to three."
          />
          <div className="mt-10 flex flex-wrap gap-2">
            {focusPills.map(([code, label]) => {
              const on = focusAreas.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => toggleFocus(code)}
                  className={`rounded-full border px-4 py-2.5 text-[15px] transition ${
                    on
                      ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                      : 'border-line text-slate-600 hover:bg-surface'
                  }`}
                >
                  {on ? '✓ ' : ''}
                  {label}
                </button>
              );
            })}
          </div>
          {focusAreas.includes('OTHER') ? (
            <input
              type="text"
              value={otherFocusText}
              onChange={(e) => setOtherFocusText(e.target.value)}
              placeholder="What else do you want to learn?"
              className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-base outline-none focus:border-emerald-600 sm:text-[15px]"
            />
          ) : null}
          <FocusHelpChips
            why="Good surveys ask about real past behaviour, not opinions about your idea."
            example={`Ask “What did you pay last time?” not “Would you pay ${currencySym}40?”`}
            onParkQuestion={onParkQuestion}
            parkQuestionText="[Module C Plan] Decide top 3 assumptions we must prove with customers."
            disabled={isVaultReadonly}
          />
        </>
      ),
      () => (
        <>
          <FocusHeading
            title="Who should answer?"
            subtitle="From your customer profile."
          />
          <div className="mt-10 flex items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-slate-900">
                {plan.moduleBData?.beachhead?.beachheadSegment ||
                  plan.conceptCanvas?.targetCustomer ||
                  'Primary target customers'}
              </div>
              <div className="text-sm text-slate-600">
                Your month-one buyer group from Market
              </div>
            </div>
          </div>

          <div className="mt-8 text-sm font-medium text-slate-700">Also ask</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {['Students / Early adopters', 'Corporate / Team buyers', 'Gift / Occasional buyers', 'Other'].map(
              (seg) => {
                const on = secondaryAud.includes(seg);
                return (
                  <button
                    key={seg}
                    type="button"
                    onClick={() =>
                      setSecondaryAud((prev) =>
                        prev.includes(seg)
                          ? prev.filter((x) => x !== seg)
                          : [...prev, seg]
                      )
                    }
                    className={`rounded-full border px-4 py-2.5 text-[15px] transition ${
                      on
                        ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                        : 'border-line text-slate-600 hover:bg-surface'
                    }`}
                  >
                    {on ? '✓ ' : ''}
                    {seg}
                  </button>
                );
              }
            )}
          </div>
          {secondaryAud.includes('Other') ? (
            <input
              type="text"
              value={otherAudText}
              onChange={(e) => setOtherAudText(e.target.value)}
              placeholder="Describe secondary group"
              className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-base outline-none focus:border-emerald-600 sm:text-[15px]"
            />
          ) : null}
          <FocusHelpChips
            why="Asking the wrong people gives you confident but misleading answers."
            disabled={isVaultReadonly}
          />
        </>
      ),
      () => (
        <>
          <FocusHeading
            title="How long should it take?"
            subtitle="Shorter surveys get far more answers."
          />
          <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                ['1 min', '4 questions'],
                ['2 min', '6 questions'],
                ['4 min', '10 questions'],
              ] as const
            ).map(([len, sub]) => (
              <button
                key={len}
                type="button"
                onClick={() => setSurveyLengthPreset(len)}
                className={`rounded-2xl border p-5 text-left transition ${
                  surveyLengthPreset === len
                    ? 'border-emerald-700 bg-emerald-50'
                    : 'border-line hover:bg-surface'
                }`}
              >
                <div className="num text-2xl font-semibold text-slate-900">
                  {len}
                </div>
                <div className="mt-1 text-sm text-slate-500">{sub}</div>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSurveyLengthPreset('Other')}
            className={`mt-3 rounded-full border px-4 py-2 text-sm ${
              surveyLengthPreset === 'Other'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                : 'border-line text-slate-600'
            }`}
          >
            Other
          </button>
          <FocusHelpChips
            why="Completion drops sharply after 2 minutes on a phone."
            disabled={isVaultReadonly}
          />
        </>
      ),
    ];

    const isLast = planQ === leftScreens.length - 1;

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="flex flex-col overflow-y-auto bg-white px-6 pb-20 pt-10 sm:px-14 scroll-thin">
          <div className="mb-8 text-sm text-slate-500">
            <span className="num">{planQ + 1}</span> of{' '}
            <span className="num">{leftScreens.length}</span>
          </div>
          <div key={planQ} className="q flex-1">
            {leftScreens[planQ]()}
          </div>
          <div className="mt-10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPlanQ((q) => Math.max(0, q - 1))}
              className={`${
                planQ > 0 ? '' : 'invisible'
              } flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-surface`}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              disabled={isGeneratingSurvey || isVaultReadonly}
              onClick={async () => {
                if (!isLast) {
                  setPlanQ((q) => q + 1);
                  return;
                }
                setIsGeneratingSurvey(true);
                try {
                  const aiRes = await onGenerateSurveyWithAi({
                    focusAreas,
                    otherFocusAreaText: otherFocusText,
                    customAiFocusPrompt: secondaryAud.length
                      ? `Also include relevance for: ${secondaryAud.join(', ')}`
                      : undefined,
                    questionCount: qCountTarget,
                  });
                  if (aiRes && aiRes.questions.length > 0) {
                    await updateCurrentSurvey((curr) => ({
                      ...curr,
                      title: aiRes.title || curr.title,
                      introDescription:
                        aiRes.introDescription || curr.introDescription,
                      waitlistIncentiveText:
                        aiRes.waitlistIncentiveText || curr.waitlistIncentiveText,
                      focusAreas,
                      otherFocusAreaText: otherFocusText,
                      questions: aiRes.questions,
                      updatedAt: new Date().toISOString(),
                    }));
                  }
                  onStepChange(2);
                } finally {
                  setIsGeneratingSurvey(false);
                }
              }}
              className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {isGeneratingSurvey ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              <span>{isLast ? 'Draft my survey' : 'Next'}</span>
              {isLast ? (
                <FileCheck2 className="h-4 w-4" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-20 pt-10 sm:px-10 scroll-thin">
          <div className="text-sm text-slate-500">Your draft</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            <span className="num">{activeSurvey.questions.length}</span> questions ·{' '}
            <span className="num">~{surveyLengthPreset.replace(' min', '')}</span> min
          </div>
          <div className="mt-8 space-y-2">
            {activeSurvey.questions.map((q, i) => {
              const flag = runInstantMomCheck(q.questionText);
              return (
                <div
                  key={q.id}
                  className="flex items-center gap-3 rounded-xl bg-white p-4"
                >
                  <span className="num text-xs text-slate-400">{i + 1}</span>
                  <span className="flex-1 text-sm text-slate-800">
                    {q.questionText}
                  </span>
                  {flag ? (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  ) : null}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    );
  };

  /* =========================================================
     1. BUILD VIEW (3-Pane Studio + Live Phone Frame)
     ========================================================= */
  const renderBuildView = () => {
    if (!activeSurvey) return renderEmptySurveyFallback();
    const questions = activeSurvey.questions || [];
    const safeIdx = Math.min(selectedQIdx, Math.max(0, questions.length - 1));
    const currentQ = questions[safeIdx];
    const isLocked = Boolean(activeSurvey.isPublished);
    const canUnlockZeroResponses =
      isLocked && realResponses.length === 0 && !isVaultReadonly;
    const isAcceptingResponses = activeSurvey.isActive !== false;

    const instantFlag = currentQ
      ? dismissedFlags[currentQ.id]
        ? null
        : runInstantMomCheck(currentQ.questionText) ||
          (!currentQ.momTestPassed && currentQ.momTestFeedback
            ? {
                why: currentQ.momTestFeedback,
                fix:
                  currentQ.momTestSuggestedRewrite ||
                  'Tell me about the last time you faced this problem.',
              }
            : null)
      : null;

    const passingCount = questions.filter(
      (q) => !runInstantMomCheck(q.questionText) && q.momTestPassed !== false
    ).length;

    const answerTypes: Array<[SurveyQuestionType, any, string]> = [
      ['MULTIPLE_CHOICE', CircleDot, 'One answer'],
      ['MULTI_SELECT', ListChecks, 'Several'],
      ['SCALE_1_5', Gauge, '1–5 scale'],
      ['OPEN_TEXT', Type, 'Open text'],
    ];

    const phoneOptions =
      currentQ &&
      (currentQ.type === 'MULTIPLE_CHOICE' || currentQ.type === 'MULTI_SELECT')
        ? [
            ...(currentQ.options || []),
            ...(currentQ.allowOther ? ['Other'] : []),
          ]
        : [];

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-[300px_1fr_400px]">
        {/* Left: Multi-Survey Switcher + Question List */}
        <div className="flex flex-col overflow-y-auto border-r border-line bg-white p-4 pb-20 scroll-thin">
          {/* Survey Switcher & Publish Toggle */}
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-surface p-2">
            <select
              value={activeSurveyIdx}
              onChange={(e) => {
                setActiveSurveyIdx(Number(e.target.value));
                setSelectedQIdx(0);
              }}
              className="min-w-0 flex-1 truncate bg-transparent text-xs font-medium text-slate-800 outline-none"
            >
              {surveys.map((s, idx) => (
                <option key={s.id} value={idx}>
                  {s.title}
                </option>
              ))}
            </select>
            {!isVaultReadonly ? (
              <button
                type="button"
                title="Create another survey"
                onClick={async () => {
                  const fresh = createStarterSurvey(plan);
                  fresh.publicSlug = `${fresh.publicSlug}-${surveys.length + 1}`;
                  fresh.title = `${plan.title} Survey #${surveys.length + 1}`;
                  const next = [...surveys, fresh];
                  setSurveys(next);
                  setActiveSurveyIdx(next.length - 1);
                  await onSaveSurvey(fresh, next);
                }}
                className="rounded-lg bg-white p-1 text-slate-600 hover:text-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="mb-3 flex items-center justify-between px-2">
            <span className="text-sm font-medium text-slate-900">Questions</span>
            <span
              className={`flex items-center gap-1.5 text-xs ${
                passingCount === questions.length
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span className="num">
                {passingCount}/{questions.length}
              </span>{' '}
              pass
            </span>
          </div>

          <div className="space-y-1">
            {questions.map((x, i) => {
              const bad =
                Boolean(runInstantMomCheck(x.questionText)) ||
                x.momTestPassed === false;
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setSelectedQIdx(i)}
                  className={`group flex w-full items-start gap-3 rounded-xl p-3 text-left transition ${
                    i === safeIdx ? 'bg-emerald-50' : 'hover:bg-surface'
                  }`}
                >
                  <span className="num mt-0.5 text-xs text-slate-400">
                    {i + 1}
                  </span>
                  <span
                    className={`flex-1 text-sm leading-snug ${
                      i === safeIdx
                        ? 'font-medium text-slate-900'
                        : 'text-slate-700'
                    }`}
                  >
                    {x.questionText || 'Untitled question'}
                  </span>
                  {bad ? (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {!isLocked && !isVaultReadonly ? (
            <div className="mt-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  const newQ: SurveyQuestionItem = {
                    id: `q-${Date.now()}`,
                    questionText: 'New question',
                    type: 'MULTIPLE_CHOICE',
                    options: ['Option 1', 'Option 2'],
                    allowOther: true,
                    momTestPassed: true,
                  };
                  void updateCurrentSurvey((curr) => ({
                    ...curr,
                    questions: [...curr.questions, newQ],
                  }));
                  setSelectedQIdx(questions.length);
                }}
                className="flex w-full items-center gap-2 rounded-xl p-3 text-sm font-medium text-emerald-800 hover:bg-surface"
              >
                <Plus className="h-4 w-4" />
                Add question
              </button>

              <button
                type="button"
                disabled={isSuggestingQ}
                onClick={async () => {
                  setIsSuggestingQ(true);
                  try {
                    const suggested = await onSuggestNextQuestionWithAi({
                      existingQuestions: questions,
                      focusAreas,
                    });
                    if (suggested) {
                      await updateCurrentSurvey((curr) => ({
                        ...curr,
                        questions: [...curr.questions, suggested],
                      }));
                      setSelectedQIdx(questions.length);
                    }
                  } finally {
                    setIsSuggestingQ(false);
                  }
                }}
                className="flex w-full items-center gap-2 rounded-xl p-3 text-sm font-medium text-slate-600 hover:bg-surface disabled:opacity-50"
              >
                {isSuggestingQ ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                )}
                Suggest 1 with AI
              </button>
            </div>
          ) : null}

          {/* Publish, Pause/Resume & Unlock Controls */}
          <div className="mt-auto space-y-2 border-t border-line pt-4">
            <button
              type="button"
              disabled={isVaultReadonly || isLocked}
              onClick={() => {
                if (
                  !window.confirm(
                    'Publish & lock this survey? Once published, questions and options are locked so customer answers remain consistent.'
                  )
                ) {
                  return;
                }
                void updateCurrentSurvey((curr) => ({
                  ...curr,
                  isPublished: true,
                  isActive: true,
                  publishedAt: curr.publishedAt || new Date().toISOString(),
                })).then(() => {
                  notify('Survey published & locked');
                  onStepChange(3);
                });
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium ${
                activeSurvey.isPublished
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2">
                {activeSurvey.isPublished ? (
                  <Lock className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Unlock className="h-3.5 w-3.5 text-emerald-300" />
                )}
                {activeSurvey.isPublished
                  ? isAcceptingResponses
                    ? 'Published & live'
                    : 'Published (paused)'
                  : 'Publish & lock'}
              </span>
              <span
                className={`num text-[11px] ${
                  activeSurvey.isPublished ? 'text-emerald-800' : 'text-slate-300'
                }`}
              >
                {realResponses.length} ans
              </span>
            </button>

            {activeSurvey.isPublished && !isVaultReadonly ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void updateCurrentSurvey((curr) => ({
                      ...curr,
                      isActive: curr.isActive === false ? true : false,
                    })).then(() =>
                      notify(
                        isAcceptingResponses
                          ? 'Paused public responses'
                          : 'Resumed public responses'
                      )
                    )
                  }
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-surface"
                >
                  {isAcceptingResponses ? (
                    <>
                      <Pause className="h-3 w-3 text-amber-600" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-emerald-700" />
                      Resume
                    </>
                  )}
                </button>
                {canUnlockZeroResponses ? (
                  <button
                    type="button"
                    title="0 real answers collected — unlock to edit questions"
                    onClick={() =>
                      void updateCurrentSurvey((curr) => ({
                        ...curr,
                        isPublished: false,
                        publishedAt: undefined,
                      })).then(() => notify('Survey unlocked (0 real answers)'))
                    }
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-surface"
                  >
                    <Unlock className="h-3 w-3 text-slate-600" />
                    Unlock
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Center: Survey Metadata + Question Editor */}
        <div className="overflow-y-auto bg-white px-6 pb-20 pt-8 sm:px-12 scroll-thin">
          {/* Collapsible Survey Title, Welcome Intro & Custom URL Slug Header */}
          <div className="mb-6 rounded-2xl border border-line bg-surface/60 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {activeSurvey.title}
                </div>
                <div className="num truncate text-xs text-slate-500">
                  /v/{activeSurvey.publicSlug}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSurveyMetaEditor((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                {isLocked ? 'View details' : 'Edit title, intro & URL'}
                {showSurveyMetaEditor ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showSurveyMetaEditor ? (
              <div className="mt-3.5 space-y-3 border-t border-line pt-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Survey title
                  </label>
                  <input
                    type="text"
                    disabled={isLocked || isVaultReadonly}
                    value={activeSurvey.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      void updateCurrentSurvey(
                        (curr) => ({ ...curr, title: val }),
                        false
                      );
                    }}
                    onBlur={() => void updateCurrentSurvey((c) => c, true)}
                    placeholder={`${plan.title}: 2-Minute Customer Check`}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 disabled:bg-surface sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Short welcome intro (shown at top of public survey)
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLocked || isVaultReadonly}
                    value={activeSurvey.introDescription || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      void updateCurrentSurvey(
                        (curr) => ({ ...curr, introDescription: val }),
                        false
                      );
                    }}
                    onBlur={() => void updateCurrentSurvey((c) => c, true)}
                    placeholder="Quick 2-minute research survey — honest past experience only."
                    className="mt-1 w-full resize-y rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 disabled:bg-surface sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Public URL slug
                  </label>
                  <div className="mt-1 flex items-center rounded-xl border border-line bg-white px-3 py-2">
                    <span className="num text-xs text-slate-400">/v/</span>
                    <input
                      type="text"
                      disabled={isLocked || isVaultReadonly}
                      value={activeSurvey.publicSlug}
                      onChange={(e) => {
                        const cleaned = e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-+/, '')
                          .slice(0, 48);
                        void updateCurrentSurvey(
                          (curr) => ({
                            ...curr,
                            publicSlug: cleaned || 'survey',
                          }),
                          false
                        );
                      }}
                      onBlur={() => void updateCurrentSurvey((c) => c, true)}
                      className="num flex-1 bg-transparent text-base text-slate-900 outline-none disabled:text-slate-500 sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {currentQ ? (
            <>
              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-500">
                  Question <span className="num">{safeIdx + 1}</span>
                </div>
                {!isLocked && !isVaultReadonly ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safeIdx === 0}
                      onClick={() => {
                        const copy = [...questions];
                        [copy[safeIdx - 1], copy[safeIdx]] = [
                          copy[safeIdx],
                          copy[safeIdx - 1],
                        ];
                        void updateCurrentSurvey((c) => ({
                          ...c,
                          questions: copy,
                        }));
                        setSelectedQIdx(safeIdx - 1);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-surface disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={safeIdx === questions.length - 1}
                      onClick={() => {
                        const copy = [...questions];
                        [copy[safeIdx + 1], copy[safeIdx]] = [
                          copy[safeIdx],
                          copy[safeIdx + 1],
                        ];
                        void updateCurrentSurvey((c) => ({
                          ...c,
                          questions: copy,
                        }));
                        setSelectedQIdx(safeIdx + 1);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-surface disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    {questions.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const copy = questions.filter((_, i) => i !== safeIdx);
                          void updateCurrentSurvey((c) => ({
                            ...c,
                            questions: copy,
                          }));
                          setSelectedQIdx(Math.max(0, safeIdx - 1));
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <textarea
                rows={2}
                disabled={isLocked || isVaultReadonly}
                value={currentQ.questionText}
                onChange={(e) => {
                  const val = e.target.value;
                  void updateCurrentSurvey(
                    (curr) => ({
                      ...curr,
                      questions: curr.questions.map((q, idx) =>
                        idx === safeIdx
                          ? { ...q, questionText: val, momTestPassed: !runInstantMomCheck(val) }
                          : q
                      ),
                    }),
                    false
                  );
                }}
                onBlur={() => void updateCurrentSurvey((c) => c, true)}
                className="mt-2 w-full resize-none border-0 bg-transparent p-0 text-[24px] font-semibold leading-tight tracking-tight text-slate-900 outline-none sm:text-[26px]"
              />

              {/* Mom-Test Status / Warning Box */}
              {!instantFlag ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Passes the Mom Test
                  </span>
                  <button
                    type="button"
                    disabled={isCheckingAiMom || isVaultReadonly}
                    onClick={async () => {
                      setIsCheckingAiMom(true);
                      try {
                        const res = await onCheckMomTestQuestionWithAi({
                          questionText: currentQ.questionText,
                          questionType: currentQ.type,
                          currentOptions: currentQ.options,
                        });
                        if (res) {
                          await updateCurrentSurvey((curr) => ({
                            ...curr,
                            questions: curr.questions.map((q, idx) =>
                              idx === safeIdx
                                ? {
                                    ...q,
                                    momTestPassed: res.momTestPassed,
                                    momTestFeedback: res.momTestFeedback,
                                    momTestSuggestedRewrite:
                                      res.momTestSuggestedRewrite,
                                  }
                                : q
                            ),
                          }));
                        }
                      } finally {
                        setIsCheckingAiMom(false);
                      }
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-emerald-800"
                  >
                    {isCheckingAiMom ? 'Checking with AI...' : 'Deep check with AI'}
                  </button>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <div className="flex items-center gap-2 text-sm font-medium text-amber-900">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {instantFlag.why}
                  </div>
                  <div className="mt-3 rounded-xl bg-white p-4 text-[15px] text-slate-800">
                    &ldquo;{instantFlag.fix}&rdquo;
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={isLocked || isVaultReadonly}
                      onClick={() => {
                        void updateCurrentSurvey((curr) => ({
                          ...curr,
                          questions: curr.questions.map((q, idx) =>
                            idx === safeIdx
                              ? {
                                  ...q,
                                  questionText: instantFlag.fix,
                                  type: 'MULTIPLE_CHOICE',
                                  options: ['None', '1', '2–3', '4 or more'],
                                  momTestPassed: true,
                                  momTestFeedback: undefined,
                                }
                              : q
                          ),
                        }));
                        notify('Question rewritten');
                      }}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white"
                    >
                      Use this
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedFlags((prev) => ({
                          ...prev,
                          [currentQ.id]: true,
                        }))
                      }
                      className="rounded-xl px-4 py-2 text-sm text-slate-600 hover:bg-white"
                    >
                      Keep mine
                    </button>
                  </div>
                </div>
              )}

              {/* Answer Type Selector */}
              <div className="mt-8 text-sm font-medium text-slate-700">
                Answer type
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {answerTypes.map(([k, IconComp, label]) => (
                  <button
                    key={k}
                    type="button"
                    disabled={isLocked || isVaultReadonly}
                    onClick={() =>
                      void updateCurrentSurvey((curr) => ({
                        ...curr,
                        questions: curr.questions.map((q, idx) =>
                          idx === safeIdx
                            ? {
                                ...q,
                                type: k,
                                options:
                                  (k === 'MULTIPLE_CHOICE' ||
                                    k === 'MULTI_SELECT') &&
                                  (!q.options || q.options.length === 0)
                                    ? ['Answer 1', 'Answer 2']
                                    : q.options,
                              }
                            : q
                        ),
                      }))
                    }
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-sm transition ${
                      currentQ.type === k
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-line text-slate-600 hover:bg-surface'
                    }`}
                  >
                    <IconComp className="h-5 w-5" />
                    {label}
                  </button>
                ))}
              </div>

              {/* Options Editor */}
              {(currentQ.type === 'MULTIPLE_CHOICE' ||
                currentQ.type === 'MULTI_SELECT') && (
                <>
                  <div className="mt-8 text-sm font-medium text-slate-700">
                    Answers
                  </div>
                  <div className="mt-3 space-y-2">
                    {(currentQ.options || []).map((opt, oIdx) => (
                      <div
                        key={oIdx}
                        className="group flex items-center gap-3 rounded-xl border border-line px-4 py-2.5"
                      >
                        <GripVertical className="h-4 w-4 text-slate-300" />
                        <input
                          type="text"
                          disabled={isLocked || isVaultReadonly}
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            void updateCurrentSurvey(
                              (curr) => ({
                                ...curr,
                                questions: curr.questions.map((q, idx) =>
                                  idx === safeIdx
                                    ? {
                                        ...q,
                                        options: (q.options || []).map(
                                          (existing, j) =>
                                            j === oIdx ? val : existing
                                        ),
                                      }
                                    : q
                                ),
                              }),
                              false
                            );
                          }}
                          onBlur={() => void updateCurrentSurvey((c) => c, true)}
                          className="flex-1 bg-transparent text-base outline-none sm:text-[15px]"
                        />
                        {!isLocked && !isVaultReadonly ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateCurrentSurvey((curr) => ({
                                ...curr,
                                questions: curr.questions.map((q, idx) =>
                                  idx === safeIdx
                                    ? {
                                        ...q,
                                        options: (q.options || []).filter(
                                          (_, j) => j !== oIdx
                                        ),
                                      }
                                    : q
                                ),
                              }))
                            }
                            className="text-slate-300 transition hover:text-slate-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    ))}
                    {!isLocked && !isVaultReadonly ? (
                      <button
                        type="button"
                        onClick={() =>
                          void updateCurrentSurvey((curr) => ({
                            ...curr,
                            questions: curr.questions.map((q, idx) =>
                              idx === safeIdx
                                ? {
                                    ...q,
                                    options: [
                                      ...(q.options || []),
                                      'New answer',
                                    ],
                                  }
                                : q
                            ),
                          }))
                        }
                        className="flex items-center gap-2 px-1 py-2 text-sm font-medium text-emerald-800"
                      >
                        <Plus className="h-4 w-4" />
                        Add answer
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={isLocked || isVaultReadonly}
                    onClick={() =>
                      void updateCurrentSurvey((curr) => ({
                        ...curr,
                        questions: curr.questions.map((q, idx) =>
                          idx === safeIdx
                            ? { ...q, allowOther: !q.allowOther }
                            : q
                        ),
                      }))
                    }
                    className="mt-4 flex items-center gap-3 text-sm text-slate-700"
                  >
                    <span
                      className={`relative h-5 w-9 rounded-full transition ${
                        currentQ.allowOther ? 'bg-emerald-700' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                          currentQ.allowOther ? 'left-4' : 'left-0.5'
                        }`}
                      />
                    </span>
                    Let people write “Other”
                  </button>
                </>
              )}

              {currentQ.type === 'SCALE_1_5' ? (
                <div className="mt-8 grid grid-cols-1 gap-3 rounded-xl bg-surface p-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      1 · Low label
                    </label>
                    <input
                      type="text"
                      disabled={isLocked || isVaultReadonly}
                      value={currentQ.scaleMinLabel || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        void updateCurrentSurvey(
                          (curr) => ({
                            ...curr,
                            questions: curr.questions.map((q, idx) =>
                              idx === safeIdx
                                ? { ...q, scaleMinLabel: val }
                                : q
                            ),
                          }),
                          false
                        );
                      }}
                      onBlur={() => void updateCurrentSurvey((c) => c, true)}
                      placeholder="Not at all"
                      className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-700 disabled:bg-surface sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      5 · High label
                    </label>
                    <input
                      type="text"
                      disabled={isLocked || isVaultReadonly}
                      value={currentQ.scaleMaxLabel || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        void updateCurrentSurvey(
                          (curr) => ({
                            ...curr,
                            questions: curr.questions.map((q, idx) =>
                              idx === safeIdx
                                ? { ...q, scaleMaxLabel: val }
                                : q
                            ),
                          }),
                          false
                        );
                      }}
                      onBlur={() => void updateCurrentSurvey((c) => c, true)}
                      placeholder="Very much"
                      className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-700 disabled:bg-surface sm:text-sm"
                    />
                  </div>
                </div>
              ) : null}

              {currentQ.type === 'OPEN_TEXT' ? (
                <div className="mt-8 rounded-xl bg-surface p-4 text-sm text-slate-500">
                  People type a short open answer in their own words.
                </div>
              ) : null}

              {/* Early-Bird Waitlist Toggle */}
              <div className="mt-10 rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800">
                    Early-access waitlist signup at end of survey
                  </span>
                  <button
                    type="button"
                    disabled={isLocked || isVaultReadonly}
                    onClick={() =>
                      void updateCurrentSurvey((c) => ({
                        ...c,
                        collectLeadEmails: !c.collectLeadEmails,
                      }))
                    }
                    className={`relative h-5 w-9 rounded-full transition ${
                      isLocked || isVaultReadonly ? 'cursor-not-allowed opacity-60' : ''
                    } ${
                      activeSurvey.collectLeadEmails
                        ? 'bg-emerald-700'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                        activeSurvey.collectLeadEmails ? 'left-4' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
                {activeSurvey.collectLeadEmails ? (
                  <input
                    type="text"
                    disabled={isLocked || isVaultReadonly}
                    value={activeSurvey.waitlistIncentiveText || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      void updateCurrentSurvey(
                        (c) => ({ ...c, waitlistIncentiveText: val }),
                        false
                      );
                    }}
                    onBlur={() => void updateCurrentSurvey((c) => c, true)}
                    placeholder="Want early access? Leave your email."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-3 py-2 text-base outline-none sm:text-sm"
                  />
                ) : null}
              </div>

              {/* Primary Bottom Publish & Lock Bar in Build */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5">
                {activeSurvey.isPublished ? (
                  <>
                    <div className="flex items-center gap-2.5 text-sm text-emerald-900">
                      <Lock className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        <b>Published &amp; locked</b> —{' '}
                        {isAcceptingResponses
                          ? 'live and accepting answers.'
                          : 'paused (currently not accepting new answers).'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {canUnlockZeroResponses ? (
                        <button
                          type="button"
                          onClick={() =>
                            void updateCurrentSurvey((curr) => ({
                              ...curr,
                              isPublished: false,
                              publishedAt: undefined,
                            })).then(() =>
                              notify('Survey unlocked (0 real answers)')
                            )
                          }
                          className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Unlock to edit
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onStepChange(3)}
                        className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                      >
                        Share link &amp; QR
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Happy with your {questions.length} questions?
                      </div>
                      <div className="text-xs text-slate-500">
                        Publishing locks questions and activates <span className="num">/v/{activeSurvey.publicSlug}</span>.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() => {
                        if (
                          !window.confirm(
                            'Publish & lock this survey? Once published, questions and options are locked so customer answers remain consistent.'
                          )
                        ) {
                          return;
                        }
                        void updateCurrentSurvey((curr) => ({
                          ...curr,
                          isPublished: true,
                          isActive: true,
                          publishedAt: curr.publishedAt || new Date().toISOString(),
                        })).then(() => {
                          notify('Survey published & locked');
                          onStepChange(3);
                        });
                      }}
                      className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" />
                      Publish &amp; lock survey
                    </button>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Right: Live Smartphone Frame ("What people see") */}
        <aside className="flex flex-col items-center overflow-y-auto border-l border-line bg-surface pb-20 pt-10 scroll-thin">
          <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
            <Smartphone className="h-4 w-4" />
            What people see
          </div>

          <div
            className="flex w-[300px] flex-col rounded-[40px] border-[10px] border-slate-900 bg-white p-6 shadow-xs"
            style={{ minHeight: 580 }}
          >
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-[10px] font-bold text-white">
                {(activeSurvey.title || plan.title || 'S')[0]?.toUpperCase()}
              </div>
              <span className="truncate text-sm font-semibold text-slate-900">
                {activeSurvey.title || plan.title}
              </span>
            </div>
            <div className="mt-5 h-1 rounded-full bg-slate-100">
              <div
                className="h-1 rounded-full bg-emerald-600 transition-all"
                style={{
                  width: `${((safeIdx + 1) / Math.max(1, questions.length)) * 100}%`,
                }}
              />
            </div>
            <div className="num mt-6 text-xs text-slate-400">
              {safeIdx + 1} / {questions.length}
            </div>
            <div className="mt-2 text-lg font-semibold leading-snug text-slate-900">
              {currentQ?.questionText || '…'}
            </div>
            {currentQ?.type === 'MULTI_SELECT' ? (
              <div className="mt-1 text-xs text-slate-400">
                Choose all that apply
              </div>
            ) : null}

            <div className="mt-5 flex-1 space-y-2">
              {phoneOptions.slice(0, 5).map((opt, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                    idx === 1
                      ? 'border-emerald-600 bg-emerald-50 text-slate-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center ${
                      currentQ?.type === 'MULTI_SELECT'
                        ? 'rounded'
                        : 'rounded-full'
                    } border ${
                      idx === 1
                        ? 'border-emerald-600 bg-emerald-600'
                        : 'border-slate-300'
                    }`}
                  />
                  <span className="truncate">{opt}</span>
                </div>
              ))}

              {currentQ?.type === 'SCALE_1_5' ? (
                <div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((k) => (
                      <div
                        key={k}
                        className={`num rounded-lg border py-3 text-center text-sm ${
                          k === 4
                            ? 'border-emerald-600 bg-emerald-50 font-medium'
                            : 'border-slate-200'
                        }`}
                      >
                        {k}
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                    <span>{currentQ.scaleMinLabel || 'Not at all'}</span>
                    <span>{currentQ.scaleMaxLabel || 'Very much'}</span>
                  </div>
                </div>
              ) : null}

              {currentQ?.type === 'OPEN_TEXT' ? (
                <div className="rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-400">
                  Type your answer...
                </div>
              ) : null}
            </div>

            <div className="mt-6 rounded-xl bg-slate-900 py-3 text-center text-sm font-medium text-white">
              Next
            </div>
          </div>

          <a
            href={`/v/${encodeURIComponent(activeSurvey.publicSlug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center gap-1.5 text-sm font-medium text-emerald-800 hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open live page
          </a>
        </aside>
      </div>
    );
  };

  /* =========================================================
     2. SHARE VIEW (Matches vShare() in survey.html + Real QR + Printable Flyer)
     ========================================================= */
  const renderShareView = () => {
    if (!activeSurvey) return renderEmptySurveyFallback();
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://startuppreflight.com';
    const chTag = shareChannel
      .toLowerCase()
      .replace(/[^a-z]+/g, '')
      .slice(0, 12);
    const liveUrl = `${origin}/v/${activeSurvey.publicSlug}?ch=${chTag}`;
    const cleanPublicUrl = `${origin}/v/${activeSurvey.publicSlug}`;
    const qLen = activeSurvey.questions.length;
    const isAcceptingResponses = activeSurvey.isActive !== false;
    const canUnlockZeroResponses =
      Boolean(activeSurvey.isPublished) &&
      realResponses.length === 0 &&
      !isVaultReadonly;

    const cleanProblemTopic = (() => {
      const raw = (plan.conceptCanvas?.coreProblem || '').trim().replace(/[.!?]+$/, '');
      if (!raw) return `everyday frustrations around ${plan.title || 'this problem'}`;
      const lower = raw.charAt(0).toLowerCase() + raw.slice(1);
      return lower.length > 72 ? `${lower.slice(0, 69).replace(/\s+\S*$/, '')}…` : lower;
    })();
    const friendlySectorTopic = (() => {
      const cat = plan.industryCategory || '';
      if (/e-commerce|physical|food/i.test(cat)) return plan.title || 'everyday products and shopping habits';
      if (/saas|ai/i.test(cat)) return plan.title || 'everyday work tools and habits';
      if (/local|service|hospitality/i.test(cat)) return plan.title || 'local services in our area';
      return plan.title || 'this topic';
    })();

    const defaultTemplates: Record<typeof shareChannel, string> = {
      WhatsApp: `Quick favour — I’m researching ${plan.title || 'a new idea'} before building anything. ${qLen} questions, takes 2 mins: {{SURVEY_LINK}}`,
      LinkedIn: `Hi — I’m researching people’s experience with ${cleanProblemTopic}. Would you mind answering ${qLen} quick questions? Takes 2 minutes: {{SURVEY_LINK}}`,
      'Reddit / FB group': `Mods, hope this is OK — no selling. Doing local research for ${friendlySectorTopic}. ${qLen}-question anonymous survey (happy to share summary back here): {{SURVEY_LINK}}`,
      Email: `Hi,\nI’m doing early customer research for ${plan.title}. Would you answer ${qLen} short questions about your past experience?\n{{SURVEY_LINK}}\n\nThank you,\n${founderName}`,
      'In person (QR)': `“Hi — I’m researching ${plan.title}. Could you scan this QR code and answer ${qLen} quick questions on your phone? Takes under 2 minutes.”`,
      Other: `Hi — quick ${qLen}-question research check: {{SURVEY_LINK}}`,
    };

    const savedOutreach: SurveyOutreachTemplates =
      activeSurvey.outreachTemplates || {
        whatsappBlurb: defaultTemplates.WhatsApp,
        linkedinDm: defaultTemplates.LinkedIn,
        communityPost: defaultTemplates['Reddit / FB group'],
        coldEmailSubject: 'Quick 2-minute question?',
        coldEmailBody: defaultTemplates.Email,
        inPersonPitch: defaultTemplates['In person (QR)'],
        customChannelName: '',
        customChannelMessage: customShareMsg || defaultTemplates.Other,
      };

    const getChannelTemplateValue = (ch: typeof shareChannel): string => {
      if (ch === 'WhatsApp')
        return savedOutreach.whatsappBlurb || defaultTemplates.WhatsApp;
      if (ch === 'LinkedIn')
        return savedOutreach.linkedinDm || defaultTemplates.LinkedIn;
      if (ch === 'Reddit / FB group')
        return (
          savedOutreach.communityPost || defaultTemplates['Reddit / FB group']
        );
      if (ch === 'Email')
        return savedOutreach.coldEmailBody || defaultTemplates.Email;
      if (ch === 'In person (QR)')
        return (
          savedOutreach.inPersonPitch || defaultTemplates['In person (QR)']
        );
      return (
        savedOutreach.customChannelMessage ||
        customShareMsg ||
        defaultTemplates.Other
      );
    };

    const updateOutreachField = (
      patch: Partial<SurveyOutreachTemplates>,
      persist = false
    ) => {
      void updateCurrentSurvey(
        (curr) => ({
          ...curr,
          outreachTemplates: {
            ...savedOutreach,
            ...(curr.outreachTemplates || {}),
            ...patch,
          },
        }),
        persist
      );
    };

    const currentRawTemplate = getChannelTemplateValue(shareChannel);
    const resolveTemplateWithLink = (raw: string) => {
      if (shareChannel === 'In person (QR)') return raw;
      if (raw.includes('{{SURVEY_LINK}}')) {
        return raw.replace(/\{\{SURVEY_LINK\}\}/g, liveUrl);
      }
      return raw.includes('/v/') ? raw : `${raw.trim()}\n${liveUrl}`;
    };

    const qrUrl = `${origin}/v/${activeSurvey.publicSlug}?ch=qr`;
    const qrSvg = generateQrCodeSvgString(qrUrl, {
      quietZoneModules: 2,
      darkColor: '#0F172A',
      lightColor: '#FFFFFF',
    });

    const handleDownloadQrPng = () => {
      if (typeof document === 'undefined') return;
      const matrix = generateQrCodeMatrix(qrUrl);
      const n = matrix.length;
      const quiet = 4;
      const totalModules = n + quiet * 2;
      const canvasSize = 1024;
      const scale = canvasSize / totalModules;
      const canvas = document.createElement('canvas');
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasSize, canvasSize);
      ctx.fillStyle = '#0f172a';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (matrix[r][c]) {
            ctx.fillRect(
              Math.floor((c + quiet) * scale),
              Math.floor((r + quiet) * scale),
              Math.ceil(scale),
              Math.ceil(scale)
            );
          }
        }
      }
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${activeSurvey.publicSlug}-qr.png`;
      a.click();
      notify('Downloaded high-res PNG');
    };

    const handlePrintQrFlyer = () => {
      if (typeof window === 'undefined') return;
      const flyerSvg = generateQrCodeSvgString(qrUrl, {
        sizePx: 320,
        quietZoneModules: 3,
      });
      const headline =
        savedOutreach.qrFlyerHeadline?.trim() ||
        activeSurvey.title.trim() ||
        'Got 60 Seconds? Share Your Honest Experience';
      const subtext =
        savedOutreach.qrFlyerSubtext?.trim() ||
        `Scan with your phone camera · ${Math.max(
          qLen,
          3
        )} quick questions · No login required`;
      const incentive = activeSurvey.collectLeadEmails
        ? (activeSurvey.waitlistIncentiveText || '').trim()
        : '';
      const esc = (s: string) =>
        s
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

      const win = window.open('', '_blank', 'width=840,height=1040');
      if (!win) {
        notify('Allow pop-ups to print the QR flyer');
        return;
      }
      win.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>${esc(plan.title)} — Survey QR Flyer</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif; color: #0f172a; background: #fff; padding: 36px; display: flex; justify-content: center; }
  .flyer { width: 100%; max-width: 660px; border: 2.5px solid #0f172a; border-radius: 28px; padding: 44px 40px; text-align: center; }
  .badge { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; padding: 6px 16px; border-radius: 999px; margin-bottom: 18px; }
  h1 { font-size: 30px; line-height: 1.2; font-weight: 800; margin-bottom: 12px; }
  .sub { font-size: 16px; line-height: 1.5; color: #475569; max-width: 500px; margin: 0 auto 28px; }
  .qr { display: inline-flex; flex-direction: column; align-items: center; background: #f8fafc; border: 2px dashed #047857; border-radius: 24px; padding: 24px; margin-bottom: 22px; }
  .cta { margin-top: 12px; font-size: 14px; font-weight: 700; }
  .url { display: inline-block; font-family: ui-monospace, Menlo, monospace; font-size: 14px; font-weight: 600; background: #f1f5f9; border: 1px solid #cbd5e1; padding: 9px 18px; border-radius: 10px; margin-bottom: 18px; word-break: break-all; }
  .inc { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 14px; font-weight: 600; padding: 12px 18px; border-radius: 12px; max-width: 500px; margin: 0 auto 14px; }
  .ft { font-size: 12px; color: #64748b; }
  @media print { body { padding: 0; } }
</style></head><body>
  <div class="flyer">
    <div class="badge">${esc(plan.title)} · Customer Research</div>
    <h1>${esc(headline)}</h1>
    <p class="sub">${esc(subtext)}</p>
    <div class="qr">${flyerSvg}<div class="cta">Point phone camera here to open survey</div></div>
    <div><div class="url">${esc(cleanPublicUrl)}</div></div>
    ${incentive ? `<div class="inc">${esc(incentive)}</div>` : ''}
    <div class="ft">Anonymous option · Zero login required · Under 2 minutes</div>
  </div>
  <script>window.onload=function(){setTimeout(function(){window.print();},200);};</script>
</body></html>`);
      win.document.close();
    };

    const countSoFar = realResponses.length;
    const goalPct = Math.min(100, Math.round((countSoFar / 50) * 100));

    // Source breakdown
    const organicCount = realResponses.filter(
      (r) => !(r as any).source || (r as any).source === 'ORGANIC'
    ).length;
    const panelCount = Math.max(0, countSoFar - organicCount);

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="overflow-y-auto bg-white px-6 pb-20 pt-10 sm:px-14 scroll-thin">
          <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
            Get 50 honest answers
          </h2>
          <p className="mt-3 text-[15px] text-slate-500">
            <span className="num">{countSoFar}</span> so far.{' '}
            <span className="num">{Math.max(0, 50 - countSoFar)}</span> to go.
          </p>

          {!activeSurvey.isPublished ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-sm text-amber-950">
                <b>Still in Draft</b> — publish &amp; lock your questions before sending this link out.
              </div>
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => {
                  if (
                    !window.confirm(
                      'Publish & lock this survey? Once published, questions and options are locked so customer answers remain consistent.'
                    )
                  ) {
                    return;
                  }
                  void updateCurrentSurvey((curr) => ({
                    ...curr,
                    isPublished: true,
                    isActive: true,
                    publishedAt: curr.publishedAt || new Date().toISOString(),
                  })).then(() => notify('Survey published & locked'));
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Lock className="h-3.5 w-3.5" />
                Publish &amp; lock now
              </button>
            </div>
          ) : (
            <div
              className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                isAcceptingResponses
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isAcceptingResponses ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                />
                {isAcceptingResponses
                  ? 'Live & accepting responses'
                  : 'Paused — public link is temporarily closed'}
              </span>
              {!isVaultReadonly ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void updateCurrentSurvey((curr) => ({
                        ...curr,
                        isActive: curr.isActive === false ? true : false,
                      })).then(() =>
                        notify(
                          isAcceptingResponses
                            ? 'Paused public responses'
                            : 'Resumed public responses'
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-surface"
                  >
                    {isAcceptingResponses ? (
                      <>
                        <Pause className="h-3 w-3 text-amber-600" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 text-emerald-700" />
                        Resume
                      </>
                    )}
                  </button>
                  {canUnlockZeroResponses ? (
                    <button
                      type="button"
                      onClick={() =>
                        void updateCurrentSurvey((curr) => ({
                          ...curr,
                          isPublished: false,
                          publishedAt: undefined,
                        })).then(() => {
                          notify('Survey unlocked');
                          onStepChange(2);
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-surface"
                    >
                      <Unlock className="h-3 w-3" />
                      Unlock to edit
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          <div className="mt-6 flex items-center gap-2 rounded-2xl border border-line p-2 pl-5">
            <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 truncate text-[15px] text-slate-800">
              /v/<b>{activeSurvey.publicSlug}</b>
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(liveUrl);
                notify('Link copied');
              }}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Copy
            </button>
          </div>

          <div className="mt-8 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Where will you share it?
            </span>
            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={() => {
                  updateOutreachField(
                    {
                      whatsappBlurb: defaultTemplates.WhatsApp,
                      linkedinDm: defaultTemplates.LinkedIn,
                      communityPost: defaultTemplates['Reddit / FB group'],
                      coldEmailSubject: 'Quick 2-minute question?',
                      coldEmailBody: defaultTemplates.Email,
                      inPersonPitch: defaultTemplates['In person (QR)'],
                    },
                    true
                  );
                  notify('Reset outreach messages');
                }}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                Reset defaults
              </button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                'WhatsApp',
                'LinkedIn',
                'Reddit / FB group',
                'Email',
                'In person (QR)',
                'Other',
              ] as const
            ).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setShareChannel(ch)}
                className={`rounded-full border px-4 py-2.5 text-[15px] transition ${
                  shareChannel === ch
                    ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                    : 'border-line text-slate-600 hover:bg-surface'
                }`}
              >
                {shareChannel === ch ? '✓ ' : ''}
                {ch}
              </button>
            ))}
          </div>

          {shareChannel === 'Other' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={savedOutreach.customChannelName || ''}
              onChange={(e) =>
                updateOutreachField({ customChannelName: e.target.value }, false)
              }
              onBlur={() => void updateCurrentSurvey((c) => c, true)}
              placeholder="Channel name (e.g. Substack, Slack community, Local meetup)…"
              className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
          ) : null}

          {shareChannel === 'Email' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={savedOutreach.coldEmailSubject ?? 'Quick 2-minute question?'}
              onChange={(e) =>
                updateOutreachField({ coldEmailSubject: e.target.value }, false)
              }
              onBlur={() => void updateCurrentSurvey((c) => c, true)}
              placeholder="Email subject line…"
              className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base font-medium outline-none focus:border-emerald-700 sm:text-sm"
            />
          ) : null}

          <div className="mt-4 rounded-2xl border border-line bg-white">
            <textarea
              rows={shareChannel === 'Email' ? 6 : 4}
              disabled={isVaultReadonly}
              value={currentRawTemplate}
              onChange={(e) => {
                const val = e.target.value;
                if (shareChannel === 'WhatsApp')
                  updateOutreachField({ whatsappBlurb: val }, false);
                else if (shareChannel === 'LinkedIn')
                  updateOutreachField({ linkedinDm: val }, false);
                else if (shareChannel === 'Reddit / FB group')
                  updateOutreachField({ communityPost: val }, false);
                else if (shareChannel === 'Email')
                  updateOutreachField({ coldEmailBody: val }, false);
                else if (shareChannel === 'In person (QR)')
                  updateOutreachField({ inPersonPitch: val }, false);
                else {
                  setCustomShareMsg(val);
                  updateOutreachField({ customChannelMessage: val }, false);
                }
              }}
              onBlur={() => void updateCurrentSurvey((c) => c, true)}
              placeholder="Write your outreach message..."
              className="w-full resize-none rounded-t-2xl p-5 text-base leading-relaxed text-slate-800 outline-none sm:text-[15px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
              <span className="text-xs text-slate-400">
                Editable · <span className="num">{'{{SURVEY_LINK}}'}</span> inserts your live URL
              </span>
              <button
                type="button"
                onClick={async () => {
                  const body = resolveTemplateWithLink(currentRawTemplate);
                  const fullCopy =
                    shareChannel === 'Email' && savedOutreach.coldEmailSubject
                      ? `Subject: ${savedOutreach.coldEmailSubject}\n\n${body}`
                      : body;
                  await navigator.clipboard.writeText(fullCopy);
                  notify('Message copied with live link');
                }}
                className="flex items-center gap-1.5 text-sm font-medium text-emerald-800"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy message
              </button>
            </div>
          </div>

          <FocusHelpChips
            why="Personal 1-to-1 DMs get 5–10× more answers than public social posts."
            example="One founder got 40 answers in a weekend from 3 local WhatsApp groups."
            disabled={isVaultReadonly}
          />
        </div>

        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-20 pt-10 sm:px-10 scroll-thin">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="flex flex-col items-center justify-between overflow-hidden rounded-2xl bg-white p-6">
              <div
                className="h-40 w-40 shrink-0 overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <div className="mt-4 grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line py-2 text-xs font-medium text-slate-700 hover:bg-surface"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([qrSvg], {
                      type: 'image/svg+xml;charset=utf-8',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeSurvey.publicSlug}-qr.svg`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line py-2 text-xs font-medium text-slate-700 hover:bg-surface"
                >
                  <Download className="h-3.5 w-3.5" />
                  SVG
                </button>
              </div>
              <button
                type="button"
                onClick={handlePrintQrFlyer}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Print 1-page QR flyer
              </button>
              <button
                type="button"
                onClick={() => setShowQrFlyerSettings((v) => !v)}
                className="mt-2 text-[11px] font-medium text-slate-400 hover:text-slate-700"
              >
                {showQrFlyerSettings ? 'Hide flyer text' : 'Customize flyer text'}
              </button>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-white p-6">
              <FocusBigRing
                percent={goalPct}
                displayText={`${goalPct}%`}
                label={`${countSoFar} of 50`}
                size={148}
              />
            </div>
          </div>

          {showQrFlyerSettings ? (
            <div className="mt-4 space-y-2.5 rounded-2xl border border-line bg-white p-4">
              <div className="text-xs font-medium text-slate-700">
                Printable QR flyer text
              </div>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={savedOutreach.qrFlyerHeadline || ''}
                onChange={(e) =>
                  updateOutreachField({ qrFlyerHeadline: e.target.value }, false)
                }
                onBlur={() => void updateCurrentSurvey((c) => c, true)}
                placeholder={
                  activeSurvey.title ||
                  'Got 60 Seconds? Share Your Honest Experience'
                }
                className="w-full rounded-xl border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
              />
              <input
                type="text"
                disabled={isVaultReadonly}
                value={savedOutreach.qrFlyerSubtext || ''}
                onChange={(e) =>
                  updateOutreachField({ qrFlyerSubtext: e.target.value }, false)
                }
                onBlur={() => void updateCurrentSurvey((c) => c, true)}
                placeholder={`Scan with your phone camera · ${Math.max(qLen, 3)} quick questions · No login`}
                className="w-full rounded-xl border border-line px-3 py-2 text-base outline-none focus:border-emerald-700 sm:text-xs"
              />
            </div>
          ) : null}

          <div className="mt-6 rounded-2xl bg-white p-6">
            <div className="text-sm font-medium text-slate-900">
              Where answers came from
            </div>
            <div className="mt-5 space-y-4">
              {[
                ['Direct & outreach', organicCount],
                ['Verified Boost panel', panelCount],
              ].map(([label, val]) => (
                <div key={String(label)} className="flex items-center gap-4 text-sm">
                  <span className="w-36 text-slate-600">{label}</span>
                  <div className="h-2 flex-1 rounded-full bg-surface">
                    <div
                      className="h-2 rounded-full bg-emerald-700"
                      style={{
                        width: `${
                          countSoFar > 0
                            ? (Number(val) / countSoFar) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <span className="num w-8 text-right">{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bridge Card to Dedicated Boost Tab */}
          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div>
              <div className="text-sm font-medium text-emerald-950">
                Short on time or network?
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">
                Buy 25–100 verified human answers in 24–48 hours.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStepChange(4)}
              className="shrink-0 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Buy answers →
            </button>
          </div>
        </aside>
      </div>
    );
  };

  /* =========================================================
     3. BOOST VIEW — DEDICATED "BUY VERIFIED ANSWERS" TAB
     ========================================================= */
  const renderBoostView = () => {
    if (!activeSurvey) return renderEmptySurveyFallback();
    const selectedTier =
      boostTiers.find((t) => t.id === selectedTierId) || boostTiers[1] || boostTiers[0];

    const getTierPriceFormatted = (t: SurveyBoostTierItem) => {
      if (currency === 'GBP') return `£${(t.priceGbpCents / 100).toFixed(0)}`;
      if (currency === 'USD') return `$${(t.priceUsdCents / 100).toFixed(0)}`;
      return `€${(t.priceEurCents / 100).toFixed(0)}`;
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_420px]">
        <div className="overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
          <FocusHeading
            title={
              <>
                Buy verified human
                <br />
                answers
              </>
            }
            subtitle="Real targeted respondents via Prolific — bot-scrubbed and grant-committee ready."
          />

          {boostSuccessBanner ? (
            <div className="mt-6 flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{boostSuccessBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setBoostSuccessBanner(null)}
                className="text-emerald-700 hover:text-emerald-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {boostError ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              {boostError}
            </div>
          ) : null}

          {/* 1. Target Audience Filters */}
          <div className="mt-8 space-y-5">
            <div>
              <div className="text-sm font-medium text-slate-700">Country</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(
                  [
                    ['IE', '🇮🇪 Ireland'],
                    ['GB', '🇬🇧 UK'],
                    ['ALL', '🇮🇪+🇬🇧 Ireland & UK'],
                    ['US', '🇺🇸 United States'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setBoostCountry(code);
                      setPoolCheckResult(null);
                    }}
                    className={`rounded-full border px-4 py-2 text-sm transition ${
                      boostCountry === code
                        ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                        : 'border-line text-slate-600 hover:bg-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Age bracket
                </label>
                <select
                  value={boostAge}
                  onChange={(e) => {
                    setBoostAge(e.target.value);
                    setPoolCheckResult(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none"
                >
                  <option value="ALL">All adult ages (18+)</option>
                  <option value="18-24">18–24</option>
                  <option value="25-34">25–34</option>
                  <option value="35-54">35–54</option>
                  <option value="55+">55+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Gender
                </label>
                <select
                  value={boostGender}
                  onChange={(e) => {
                    setBoostGender(e.target.value);
                    setPoolCheckResult(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none"
                >
                  <option value="ALL">Balanced / All</option>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Employment
                </label>
                <select
                  value={boostEmployment}
                  onChange={(e) => {
                    setBoostEmployment(e.target.value);
                    setPoolCheckResult(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none"
                >
                  <option value="ALL">All employment</option>
                  <option value="FULL_TIME">Full-time employed</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="SELF_EMPLOYED">Self-employed / Business</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500">
                Optional screener question
              </label>
              <input
                type="text"
                value={boostScreenerQ}
                onChange={(e) => setBoostScreenerQ(e.target.value)}
                placeholder="e.g. Have you attended a fitness or craft class in the past 12 months?"
                className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
              />
            </div>

            {/* Live Prolific Pool Check */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isCheckingPool}
                onClick={async () => {
                  setIsCheckingPool(true);
                  setBoostError(null);
                  try {
                    const res = await checkSurveyBoostAvailabilityAction({
                      countryCode: boostCountry,
                      ageBracket: boostAge === 'ALL' ? undefined : boostAge,
                      gender: boostGender === 'ALL' ? undefined : boostGender,
                      employment:
                        boostEmployment === 'ALL' ? undefined : boostEmployment,
                    });
                    if (res.success) {
                      setPoolCheckResult({
                        count: res.availableCount,
                        note: res.recommendation,
                      });
                    } else if (res.error) {
                      setBoostError(res.error);
                    }
                  } finally {
                    setIsCheckingPool(false);
                  }
                }}
                className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-slate-700 hover:bg-surface disabled:opacity-50"
              >
                {isCheckingPool
                  ? 'Checking panel pool...'
                  : 'Check available respondents'}
              </button>

              {poolCheckResult ? (
                <span className="flex items-center gap-1.5 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  {poolCheckResult.count !== undefined ? (
                    <>
                      <span className="num font-semibold">
                        {poolCheckResult.count.toLocaleString()}
                      </span>{' '}
                      verified people match
                    </>
                  ) : (
                    poolCheckResult.note || 'Pool verified'
                  )}
                </span>
              ) : null}
            </div>
          </div>

          {/* 2. Response Pack Selector */}
          <div className="mt-10 text-sm font-medium text-slate-700">
            How many verified answers?
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {boostTiers.map((tier) => {
              const on = selectedTier?.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`flex flex-col rounded-2xl border p-5 text-left transition ${
                    on
                      ? 'border-emerald-700 bg-emerald-50'
                      : 'border-line bg-white hover:bg-surface'
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="num text-3xl font-semibold text-slate-900">
                      {tier.responseCount}
                    </span>
                    <span className="num text-lg font-semibold text-emerald-800">
                      {getTierPriceFormatted(tier)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-800">
                    {tier.tierName}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    ~{tier.turnaroundHours}h turnaround
                  </div>
                </button>
              );
            })}
          </div>

          {/* Checkout CTA */}
          {selectedTier ? (
            <button
              type="button"
              disabled={isStartingBoostCheckout || isVaultReadonly}
              onClick={async () => {
                setIsStartingBoostCheckout(true);
                setBoostError(null);
                try {
                  // Ensure latest survey questions are saved before panel dispatch
                  await onSaveSurvey(activeSurvey, surveys);
                  const res = await createSurveyBoostCheckoutAction({
                    planId: plan.id,
                    surveyId: activeSurvey.id || activeSurvey.publicSlug,
                    tierId: selectedTier.id,
                    currency:
                      currency === 'GBP'
                        ? 'GBP'
                        : currency === 'USD'
                          ? 'USD'
                          : 'EUR',
                    targetCountryCode: boostCountry,
                    ageRanges: boostAge === 'ALL' ? [] : [boostAge],
                    gender: boostGender === 'ALL' ? undefined : boostGender,
                    employmentStatus:
                      boostEmployment === 'ALL' ? [] : [boostEmployment],
                    screenerQuestion: boostScreenerQ.trim() || undefined,
                  });
                  if (res.success && res.checkoutUrl) {
                    window.location.href = res.checkoutUrl;
                  } else {
                    setBoostError(
                      res.error ||
                        'Could not start Stripe checkout. Please make sure your plan is saved to your account.'
                    );
                  }
                } finally {
                  setIsStartingBoostCheckout(false);
                }
              }}
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {isStartingBoostCheckout ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              <span>
                Buy {selectedTier.responseCount} verified answers (
                {getTierPriceFormatted(selectedTier)})
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Right: Active Orders & Assessor Proof Guarantee */}
        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-10 scroll-thin">
          <div className="text-sm text-slate-500">Guaranteed delivery</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            Independent human proof
          </div>

          <div className="mt-6 space-y-3 rounded-2xl bg-white p-6 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                <b>No friends-and-family bias:</b> Grant committees score independent respondents far higher than personal contacts.
              </span>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                <b>Bot &amp; speeder scrubbed:</b> Verified Prolific participants only.
              </span>
            </div>
            <div className="flex items-start gap-3">
              <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                <b>Auto-synced to Business Plan:</b> Answers flow straight into Results and Appendix D.
              </span>
            </div>
          </div>

          {/* Active / Past Boost Orders */}
          <div className="mt-6 rounded-2xl bg-white p-6">
            <div className="flex items-center justify-between text-sm font-medium text-slate-900">
              <span>Your boost orders</span>
              <span className="num text-xs text-slate-400">
                {boostOrders.length}
              </span>
            </div>

            {boostOrders.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No panel orders placed yet for this survey.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {boostOrders.map((ord: any) => {
                  const del = Number(ord.deliveredResponses) || 0;
                  const tgt = Math.max(1, Number(ord.targetResponses) || 50);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-line p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium text-slate-900">
                        <span>{ord.tierName}</span>
                        <span className="num text-emerald-800">
                          {del}/{tgt}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-surface">
                        <div
                          className="h-1.5 rounded-full bg-emerald-700"
                          style={{
                            width: `${Math.min(100, (del / tgt) * 100)}%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-slate-500">
                        Status: {ord.status} · {ord.targetCountryCode}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    );
  };

  /* =========================================================
     4. RESULTS VIEW (All Question Types + Unmasked Waitlist)
     ========================================================= */
  const renderResultsView = () => {
    if (!activeSurvey) return renderEmptySurveyFallback();
    const totalN = displayResponses.length;
    const waitlistLeads = displayResponses.filter(
      (r) => r.joinedWaitlist || Boolean(r.respondentEmail?.includes('@'))
    );

    // Derive typical spend from currency-bearing options or spend/cost/price question
    let inferredSpend = 0;
    const spendQ =
      activeSurvey.questions.find((q) =>
        (q.options || []).some((opt) => /[€£$]\s*\d+/.test(opt))
      ) ||
      activeSurvey.questions.find((q) =>
        /pay|paid|spend|spent|price|cost|budget|€|£|\$/i.test(
          `${q.questionText} ${(q.options || []).join(' ')}`
        )
      );
    if (spendQ && totalN > 0) {
      const nums: number[] = [];
      displayResponses.forEach((r) => {
        const a = r.answers?.[spendQ.id];
        const rawText =
          a?.selectedOption === 'OTHER'
            ? a?.otherText || ''
            : a?.selectedOption ||
              (Array.isArray(a?.selectedOptions)
                ? a.selectedOptions
                    .map((v) => (v === 'OTHER' ? a?.otherText || '' : v))
                    .join(' ')
                : '') ||
              a?.otherText ||
              a?.openText ||
              '';
        const match = (rawText.match(/\d+(?:\.\d+)?/g) || [])
          .map(Number)
          .filter((n) => n > 0);
        if (match.length >= 2) {
          nums.push((match[0] + match[1]) / 2);
        } else if (match.length === 1) {
          nums.push(match[0]);
        }
      });
      if (nums.length > 0) {
        inferredSpend = Math.round(
          nums.reduce((a, b) => a + b, 0) / nums.length
        );
      }
    }

    // Derive #1 top-voted customer friction directly from pain/problem question responses
    const derivedTopFriction = (() => {
      if (totalN === 0) return 'Awaiting answers';
      const aiTop = activeSurvey.aiInsightsSummary?.validatedPainPoints?.[0]?.trim();
      if (aiTop) {
        return aiTop.length > 52 ? `${aiTop.slice(0, 49).replace(/\s+\S*$/, '')}…` : aiTop;
      }
      const frictionQ =
        activeSurvey.questions.find(
          (q) =>
            q.id !== spendQ?.id &&
            (q.type === 'MULTIPLE_CHOICE' || q.type === 'MULTI_SELECT') &&
            /frustrat|annoy|problem|issue|pain|wrong|fail|hard|struggle|disappoint|bother/i.test(
              q.questionText
            )
        ) ||
        activeSurvey.questions.find(
          (q) =>
            q.id !== spendQ?.id &&
            (q.type === 'MULTIPLE_CHOICE' || q.type === 'MULTI_SELECT') &&
            (q.options?.length || 0) > 0
        );
      if (frictionQ && frictionQ.options?.length) {
        let bestLabel = '';
        let bestCount = 0;
        for (const opt of frictionQ.options) {
          const count = displayResponses.filter((r) => {
            const a = r.answers?.[frictionQ.id];
            return (
              a?.selectedOption === opt ||
              Boolean(a?.selectedOptions?.includes(opt))
            );
          }).length;
          if (count > bestCount) {
            bestCount = count;
            bestLabel = opt;
          }
        }
        if (bestLabel) {
          return bestLabel.length > 52
            ? `${bestLabel.slice(0, 49).replace(/\s+\S*$/, '')}…`
            : bestLabel;
        }
      }
      return 'Customer feedback recorded';
    })();

    const startInterviewFromLead = (lead: SavedSurveyResponse) => {
      const answerLines: string[] = [];
      for (const q of activeSurvey.questions) {
        const ans = lead.answers?.[q.id];
        if (!ans) continue;
        if (ans.selectedOption) {
          answerLines.push(
            `• ${q.questionText}: ${
              ans.selectedOption === 'OTHER' && ans.otherText
                ? `Other (${ans.otherText})`
                : ans.selectedOption
            }`
          );
        } else if (ans.selectedOptions?.length) {
          answerLines.push(
            `• ${q.questionText}: ${ans.selectedOptions.join(', ')}${
              ans.otherText ? ` (${ans.otherText})` : ''
            }`
          );
        } else if (typeof ans.scaleValue === 'number') {
          answerLines.push(`• ${q.questionText}: ${ans.scaleValue}/5`);
        } else if (ans.openText?.trim()) {
          answerLines.push(`• ${q.questionText}: “${ans.openText.trim()}”`);
        }
      }
      setSelectedInterviewId(null);
      setLogStep(0);
      setNewLogName(
        lead.respondentNameOrRole || lead.respondentEmail || 'Waitlist Lead'
      );
      setNewLogEmail(lead.respondentEmail || '');
      setNewLogLinkedResponseId(lead.id);
      if (answerLines.length > 0) {
        const summaryNote = `Survey answers prior to call:\n${answerLines.join('\n')}`;
        setNewLogRawNotes(summaryNote);
        setNewLogQuote(summaryNote);
      }
      onStepChange(6);
    };

    return (
      <div className="h-full overflow-y-auto bg-surface scroll-thin">
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-10 sm:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-sm text-slate-500">Results</div>
              <h2 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
                What <span className="num">{totalN}</span>{' '}
                {totalN === 1 ? 'person' : 'people'} told you
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {totalN === 0 && !isVaultReadonly ? (
                <button
                  type="button"
                  onClick={() => {
                    const sim: SavedSurveyResponse[] = Array.from(
                      { length: 5 },
                      (_, k) => {
                        const ansMap: Record<string, any> = {};
                        activeSurvey.questions.forEach((q) => {
                          if (
                            (q.type === 'MULTIPLE_CHOICE' ||
                              q.type === 'MULTI_SELECT') &&
                            q.options?.length
                          ) {
                            const pick =
                              q.options[k % q.options.length] || q.options[0];
                            ansMap[q.id] =
                              q.type === 'MULTI_SELECT'
                                ? { selectedOptions: [pick] }
                                : { selectedOption: pick };
                          } else if (q.type === 'SCALE_1_5') {
                            ansMap[q.id] = { scaleValue: 4 };
                          } else {
                            ansMap[q.id] = {
                              openText:
                                'Hard to find flexible options without booking weeks ahead.',
                            };
                          }
                        });
                        return {
                          id: `sim-${Date.now()}-${k}`,
                          surveyId: activeSurvey.id,
                          answers: ansMap,
                          respondentEmail:
                            k < 2 ? `demo${k + 1}@example.com` : undefined,
                          joinedWaitlist: k < 2,
                          isSimulated: true,
                          submittedAt: new Date().toISOString(),
                        };
                      }
                    );
                    void updateCurrentSurvey((c) => ({
                      ...c,
                      responses: [...(c.responses || []), ...sim],
                    }));
                    notify('Added 5 preview answers');
                  }}
                  className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                >
                  Preview with 5 test answers
                </button>
              ) : null}

              {(activeSurvey.responses || []).some((r) => r.isSimulated) &&
              !isVaultReadonly ? (
                <button
                  type="button"
                  onClick={() =>
                    void updateCurrentSurvey((c) => ({
                      ...c,
                      responses: (c.responses || []).filter(
                        (r) => !r.isSimulated
                      ),
                    }))
                  }
                  className="rounded-xl border border-line bg-white px-3 py-2.5 text-xs text-slate-500 hover:bg-surface"
                >
                  Clear test data
                </button>
              ) : null}

              <button
                type="button"
                disabled={
                  isSynthesizingResults || totalN === 0 || isVaultReadonly
                }
                onClick={async () => {
                  setIsSynthesizingResults(true);
                  try {
                    const summary = await onAnalyzeResultsWithAi({
                      surveyTitle: activeSurvey.title,
                      questions: activeSurvey.questions,
                      responses: displayResponses,
                      interviewLogs,
                    });
                    if (summary) {
                      await updateCurrentSurvey((c) => ({
                        ...c,
                        aiInsightsSummary: summary,
                      }));
                      notify('Evidence synthesized');
                    }
                  } finally {
                    setIsSynthesizingResults(false);
                  }
                }}
                className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {isSynthesizingResults ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Scale className="h-4 w-4" />
                )}
                Synthesize evidence
              </button>
            </div>
          </div>

          {/* 3 Hero Stat Cards */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-white p-6">
              <div className="num text-4xl font-semibold text-slate-900">
                {activeSurvey.aiInsightsSummary?.signalScoreOutOf100
                  ? `${activeSurvey.aiInsightsSummary.signalScoreOutOf100}%`
                  : totalN > 0
                    ? `${Math.min(95, Math.max(35, Math.round(55 + Math.min(20, totalN * 4) + Math.min(15, waitlistLeads.length * 5))))}%`
                    : '—'}
              </div>
              <div className="mt-2 text-[15px] text-slate-600">
                demand &amp; pain signal score
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6">
              <div className="num text-4xl font-semibold text-slate-900">
                {totalN > 0 && inferredSpend > 0
                  ? `${currencySym}${inferredSpend}`
                  : '—'}
              </div>
              <div className="mt-2 text-[15px] text-slate-600">
                typical spend reported
              </div>
              {totalN > 0 && inferredSpend > 0 ? (
                <button
                  type="button"
                  onClick={() => onUseSpendInPricing(inferredSpend)}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800 hover:underline"
                >
                  Use in Pricing
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="rounded-2xl bg-white p-6">
              <div className="text-xl font-semibold leading-snug text-slate-900">
                {derivedTopFriction}
              </div>
              <div className="mt-2 text-[15px] text-slate-600">
                #1 validated customer friction
              </div>
            </div>
          </div>

          {activeSurvey.aiInsightsSummary?.headlineTakeaway ? (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Synthesized evidence takeaway
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {activeSurvey.aiInsightsSummary.headlineTakeaway}
              </p>
            </div>
          ) : null}

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Breakdown Cards across All Question Types */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
              {activeSurvey.questions.map((q) => {
                if (
                  q.type === 'MULTIPLE_CHOICE' ||
                  q.type === 'MULTI_SELECT'
                ) {
                  const opts = q.options || [];
                  const counts = opts.map((opt) => {
                    const c = displayResponses.filter((r) => {
                      const a = r.answers?.[q.id];
                      return (
                        a?.selectedOption === opt ||
                        a?.selectedOptions?.includes(opt)
                      );
                    }).length;
                    return [opt, c] as const;
                  });
                  let otherCount = 0;
                  const otherWriteIns: string[] = [];
                  displayResponses.forEach((r) => {
                    const a = r.answers?.[q.id];
                    if (
                      a?.selectedOption === 'OTHER' ||
                      a?.selectedOptions?.includes('OTHER')
                    ) {
                      otherCount += 1;
                      if (a.otherText?.trim()) {
                        otherWriteIns.push(a.otherText.trim());
                      }
                    }
                  });
                  const maxVal = Math.max(
                    1,
                    ...counts.map((x) => x[1]),
                    otherCount
                  );
                  const topIdx = counts.reduce(
                    (best, curr, idx) =>
                      curr[1] > (counts[best]?.[1] ?? -1) ? idx : best,
                    0
                  );

                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-line bg-white p-6"
                    >
                      <div className="text-sm font-medium text-slate-900">
                        {q.questionText}
                      </div>
                      <div className="mt-5 space-y-3">
                        {counts.map(([label, val], idx) => (
                          <div
                            key={label}
                            className="flex items-center gap-4 text-sm"
                          >
                            <span className="w-32 shrink-0 truncate text-slate-600">
                              {label}
                            </span>
                            <div className="h-2 flex-1 rounded-full bg-surface">
                              <div
                                className={`h-2 rounded-full ${
                                  idx === topIdx && val > 0
                                    ? 'bg-emerald-700'
                                    : 'bg-slate-300'
                                }`}
                                style={{ width: `${(val / maxVal) * 100}%` }}
                              />
                            </div>
                            <span className="num w-10 text-right text-slate-700">
                              {totalN > 0
                                ? `${Math.round((val / totalN) * 100)}%`
                                : '0%'}
                            </span>
                          </div>
                        ))}
                        {otherCount > 0 ? (
                          <div className="border-t border-line pt-2.5">
                            <div className="flex items-center justify-between text-xs text-slate-600">
                              <span>Other (write-in)</span>
                              <span className="num font-medium text-slate-800">
                                {otherCount}
                              </span>
                            </div>
                            {otherWriteIns.length > 0 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {otherWriteIns.map((txt, i) => (
                                  <span
                                    key={i}
                                    className="rounded-lg bg-surface px-2 py-0.5 text-xs text-slate-700"
                                  >
                                    “{txt}”
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                }

                if (q.type === 'SCALE_1_5') {
                  const dist: Record<number, number> = {
                    1: 0,
                    2: 0,
                    3: 0,
                    4: 0,
                    5: 0,
                  };
                  let sum = 0;
                  let count = 0;
                  displayResponses.forEach((r) => {
                    const val = r.answers?.[q.id]?.scaleValue;
                    if (typeof val === 'number' && val >= 1 && val <= 5) {
                      dist[val] = (dist[val] || 0) + 1;
                      sum += val;
                      count += 1;
                    }
                  });
                  const avg = count > 0 ? (sum / count).toFixed(1) : '—';

                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-line bg-white p-6"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-sm font-medium text-slate-900">
                          {q.questionText}
                        </div>
                        <span className="num shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          {avg}/5
                        </span>
                      </div>
                      <div className="mt-5 grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((score) => {
                          const tally = dist[score] || 0;
                          const pct =
                            count > 0 ? Math.round((tally / count) * 100) : 0;
                          return (
                            <div
                              key={score}
                              className="rounded-xl border border-line bg-surface/60 p-2.5 text-center"
                            >
                              <div className="num text-xs text-slate-500">
                                {score}
                              </div>
                              <div className="num mt-1 text-base font-semibold text-slate-900">
                                {tally}
                              </div>
                              <div className="num text-[10px] text-slate-400">
                                {pct}%
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                        <span>1 · {q.scaleMinLabel || 'Not at all'}</span>
                        <span>5 · {q.scaleMaxLabel || 'Very much'}</span>
                      </div>
                    </div>
                  );
                }

                const openQuotes = displayResponses
                  .map((r) => ({
                    text: r.answers?.[q.id]?.openText?.trim() || '',
                    who: r.respondentNameOrRole || 'Respondent',
                  }))
                  .filter((x) => x.text.length > 0);

                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-line bg-white p-6 sm:col-span-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-medium text-slate-900">
                        {q.questionText}
                      </div>
                      <span className="num text-xs text-slate-400">
                        {openQuotes.length} written
                      </span>
                    </div>
                    {openQuotes.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-400">
                        No written answers yet.
                      </p>
                    ) : (
                      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {openQuotes.slice(0, 8).map((qt, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-surface p-3.5 text-xs"
                          >
                            <p className="doc text-sm italic leading-snug text-slate-800">
                              “{qt.text}”
                            </p>
                            <div className="mt-1.5 text-[11px] text-slate-500">
                              — {qt.who}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right Sidebar: Waitlist + Quotes + Sample Warning */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-white p-6">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-slate-900">
                    Waitlist leads
                  </span>
                  <span className="num text-2xl font-semibold text-slate-900">
                    {waitlistLeads.length}
                  </span>
                </div>
                {waitlistLeads.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400">
                    Respondent emails opted into your early-access waitlist appear here.
                  </p>
                ) : (
                  <div className="mt-4 max-h-60 space-y-2.5 overflow-y-auto text-sm scroll-thin">
                    {waitlistLeads.map((w) => {
                      const em = w.respondentEmail || 'lead@email.com';
                      const alreadyLogged = interviewLogs.some(
                        (i) =>
                          i.linkedResponseId === w.id ||
                          (w.respondentEmail &&
                            i.intervieweeEmail?.toLowerCase() ===
                              w.respondentEmail.toLowerCase())
                      );
                      return (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            {w.respondentNameOrRole ? (
                              <div className="truncate text-xs font-medium text-slate-900">
                                {w.respondentNameOrRole}
                              </div>
                            ) : null}
                            <div className="num truncate text-xs text-slate-600">
                              {em}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => startInterviewFromLead(w)}
                            className="shrink-0 text-xs font-medium text-emerald-800 hover:underline"
                          >
                            {alreadyLogged ? '✓ Logged' : 'Log call'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                {waitlistLeads.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const emails = waitlistLeads
                          .map((w) => w.respondentEmail)
                          .filter(Boolean)
                          .join(', ');
                        await navigator.clipboard.writeText(emails);
                        notify('Copied waitlist emails');
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Copy emails
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const csv = [
                          'NameOrRole,Email,SubmittedAt',
                          ...waitlistLeads.map(
                            (w) =>
                              `"${(w.respondentNameOrRole || '').replace(/"/g, '""')}",${w.respondentEmail || ''},${w.submittedAt}`
                          ),
                        ].join('\n');
                        const blob = new Blob([csv], { type: 'text/csv' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${activeSurvey.publicSlug}-waitlist.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 text-xs font-medium text-slate-700 hover:bg-surface"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </div>
                ) : null}
              </div>

              {realResponses.length < 50 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Small sample ({realResponses.length}/50)
                  </div>
                  <div className="mt-1 text-amber-800">
                    Reach 50 real answers before relying on these percentages—or use the Boost tab to fill the gap.
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => onStepChange(0)}
                className="flex w-full items-center justify-between rounded-2xl border border-line bg-white px-5 py-4 text-left text-sm font-medium text-slate-800 transition hover:border-emerald-300"
              >
                <span>Back to Studio &amp; Blind spots</span>
                <ArrowRight className="h-4 w-4 text-emerald-700" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* =========================================================
     5. INTERVIEWS VIEW (3-Step Logger + Cheat Sheet + Full Edit)
     ========================================================= */
  const renderInterviewsView = () => {
    const outcomes: Array<[InterviewCommitmentOutcomeType, string, any]> = [
      ['ASKED_TO_PILOT_OR_BUY', 'Wants to pre-order / pilot', HandCoins],
      ['INTRODUCED_PEERS', 'Introduced others', Users],
      ['SHARED_DEEP_WORKFLOW_PAIN', 'Shared real pain', MessageCircle],
      ['POLITE_COMPLIMENTS_ONLY', 'Just compliments', ThumbsUp],
      ['NOT_TARGET_PERSONA', 'Not a fit', UserX],
      ['OTHER', 'Other', MoreHorizontal],
    ];

    const callCheatSheetPrompts = [
      {
        title: '1. Last occurrence',
        q: '“Tell me about the last time you had to deal with this — walk me through what happened.”',
      },
      {
        title: '2. Hardest part',
        q: '“What was the most frustrating or time-consuming part of doing it that way?”',
      },
      {
        title: '3. Current workaround & spend',
        q: '“What are you using or paying for right now to handle it, and what does it cost?”',
      },
      {
        title: '4. Why not solved yet',
        q: '“Have you looked for something better recently? What put you off the other options?”',
      },
      {
        title: '5. Warm referrals',
        q: '“Who else do you know that deals with this headache every week who I should talk to?”',
      },
    ];

    const strongCount = interviewLogs.filter(
      (l) => l.signalBadge === 'STRONG_SIGNAL'
    ).length;
    const weakCount = interviewLogs.filter(
      (l) => l.signalBadge === 'POLITE_FLUFF'
    ).length;
    const totalCalls = Math.max(1, interviewLogs.length);

    const saveNewConversation = async () => {
      if (!newLogName.trim()) {
        notify('Enter who you spoke with first');
        setLogStep(0);
        return;
      }
      const badge: InterviewSignalBadgeType =
        newLogOutcome === 'ASKED_TO_PILOT_OR_BUY' ||
        newLogOutcome === 'INTRODUCED_PEERS' ||
        newLogOutcome === 'SHARED_DEEP_WORKFLOW_PAIN'
          ? 'STRONG_SIGNAL'
          : newLogOutcome === 'POLITE_COMPLIMENTS_ONLY'
            ? 'POLITE_FLUFF'
            : 'MIXED_SIGNAL';

      const entry: SavedCustomerInterviewLog = {
        id: `call-${Date.now()}`,
        intervieweeNameOrRole: newLogName.trim(),
        intervieweeEmail: newLogEmail.trim() || undefined,
        date: new Date().toISOString().slice(0, 10),
        channel: newLogChannel,
        otherChannelText:
          newLogChannel === 'OTHER' ? newLogOtherChannel.trim() : undefined,
        painScore1To5: newLogPainScore,
        commitmentOutcome: newLogOutcome,
        otherCommitmentText:
          newLogOutcome === 'OTHER' ? newLogOtherOutcome.trim() : undefined,
        rawNotes: newLogRawNotes || newLogQuote,
        keyTakeaway: newLogQuote || newLogName,
        verbatimQuote: newLogQuote,
        workaroundAndSpend: newLogWorkaroundSpend.trim() || undefined,
        momTestCoachingNote: newLogCoachingNote.trim() || undefined,
        linkedSurveyId: activeSurvey?.id,
        linkedResponseId: newLogLinkedResponseId,
        signalBadge: badge,
        createdAt: new Date().toISOString(),
      };

      const next = [entry, ...interviewLogs];
      setInterviewLogs(next);
      await onSaveInterviewLogs(next, activeSurvey?.publicSlug);
      setNewLogName('');
      setNewLogEmail('');
      setNewLogOtherChannel('');
      setNewLogOtherOutcome('');
      setNewLogPainScore(4);
      setNewLogQuote('');
      setNewLogRawNotes('');
      setNewLogWorkaroundSpend('');
      setNewLogCoachingNote('');
      setNewLogLinkedResponseId(undefined);
      setLogStep(0);
      notify('Conversation saved');
    };

    const loggerSteps = [
      () => (
        <>
          <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
            Who did you talk to?
          </h2>
          <input
            type="text"
            disabled={isVaultReadonly}
            value={newLogName}
            onChange={(e) => setNewLogName(e.target.value)}
            placeholder="Name and role (e.g. Niamh O’Connor, HR Manager)"
            className="mt-10 w-full border-b-2 border-line bg-transparent pb-3 text-xl outline-none focus:border-emerald-600 sm:text-2xl"
          />
          <input
            type="email"
            disabled={isVaultReadonly}
            value={newLogEmail}
            onChange={(e) => setNewLogEmail(e.target.value)}
            placeholder="Email (optional, for pilot follow-up)"
            className="mt-4 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
          />
          <div className="mt-8 text-sm font-medium text-slate-700">How?</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                ['IN_PERSON_COFFEE', 'In person'],
                ['ZOOM_VIDEO', 'Video call'],
                ['PHONE_CALL', 'Phone'],
                ['LINKEDIN_DM_CHAT', 'DM'],
                ['OTHER', 'Other'],
              ] as Array<[InterviewChannelType, string]>
            ).map(([ch, label]) => (
              <button
                key={ch}
                type="button"
                onClick={() => setNewLogChannel(ch)}
                className={`rounded-full border px-4 py-2.5 text-[15px] transition ${
                  newLogChannel === ch
                    ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                    : 'border-line text-slate-600 hover:bg-surface'
                }`}
              >
                {newLogChannel === ch ? '✓ ' : ''}
                {label}
              </button>
            ))}
          </div>
          {newLogChannel === 'OTHER' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={newLogOtherChannel}
              onChange={(e) => setNewLogOtherChannel(e.target.value)}
              placeholder="Where did you speak? (e.g. Trade show, WhatsApp call, Slack)"
              className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
            />
          ) : null}
        </>
      ),
      () => (
        <>
          <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
            How did it end?
          </h2>
          <p className="mt-3 text-[15px] text-slate-500">
            Be honest. Compliments don’t count.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {outcomes.map(([code, label, IconComp]) => {
              const on = newLogOutcome === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setNewLogOutcome(code)}
                  className={`flex items-center gap-3 rounded-2xl border p-4 text-left text-[15px] transition ${
                    on
                      ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                      : 'border-line hover:bg-surface'
                  }`}
                >
                  <IconComp
                    className={`h-5 w-5 shrink-0 ${
                      on ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  {label}
                </button>
              );
            })}
          </div>
          {newLogOutcome === 'OTHER' ? (
            <input
              type="text"
              disabled={isVaultReadonly}
              value={newLogOtherOutcome}
              onChange={(e) => setNewLogOtherOutcome(e.target.value)}
              placeholder="Describe outcome (e.g. Invited us to shadow their team next week)…"
              className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
            />
          ) : null}

          <div className="mt-6">
            <div className="text-sm font-medium text-slate-700">
              Observed pain severity (1 = mild, 5 = urgent)
            </div>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => setNewLogPainScore(score)}
                  className={`num rounded-xl border py-2.5 text-sm font-semibold transition ${
                    newLogPainScore === score
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-line text-slate-600 hover:bg-surface'
                  }`}
                >
                  {score}/5
                </button>
              ))}
            </div>
          </div>

          <FocusHelpChips
            why="A commitment (money, time, an intro) is real evidence. Praise is not."
            example="“Can I book the first workshop?” is a strong signal. “Cool idea!” is not."
            disabled={isVaultReadonly}
          />
        </>
      ),
      () => (
        <>
          <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-900">
            Best thing they said?
          </h2>
          <p className="mt-3 text-[15px] text-slate-500">
            Their exact words — or paste rough call notes and let AI extract them.
          </p>
          <textarea
            rows={4}
            disabled={isVaultReadonly}
            value={newLogQuote}
            onChange={(e) => setNewLogQuote(e.target.value)}
            placeholder="“…”"
            className="doc mt-6 w-full resize-none rounded-2xl border border-line p-5 text-lg leading-relaxed outline-none focus:border-emerald-600"
          />
          <input
            type="text"
            disabled={isVaultReadonly}
            value={newLogWorkaroundSpend}
            onChange={(e) => setNewLogWorkaroundSpend(e.target.value)}
            placeholder="Current workaround & spend (e.g. Excel + €140/mo legacy software)"
            className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
          />
          <div className="mt-4">
            <button
              type="button"
              disabled={isExtractingCall || !newLogQuote.trim() || isVaultReadonly}
              onClick={async () => {
                setIsExtractingCall(true);
                try {
                  const res = await onExtractMomTestInterviewWithAi({
                    intervieweeNameOrRole: newLogName || 'Customer',
                    channel: newLogChannel,
                    otherChannelText:
                      newLogChannel === 'OTHER' ? newLogOtherChannel : undefined,
                    rawNotes: newLogQuote,
                  });
                  if (res) {
                    setNewLogRawNotes(newLogQuote);
                    setNewLogQuote(res.verbatimQuote || res.keyTakeaway);
                    setNewLogWorkaroundSpend(
                      res.workaroundAndSpend || newLogWorkaroundSpend
                    );
                    setNewLogPainScore(res.painScore1To5 || newLogPainScore);
                    setNewLogOutcome(res.commitmentOutcome);
                    setNewLogCoachingNote(res.momTestCoachingNote || '');
                    notify('Extracted Mom-Test signal');
                  }
                } finally {
                  setIsExtractingCall(false);
                }
              }}
              className="text-xs font-medium text-emerald-800 hover:underline disabled:opacity-50"
            >
              {isExtractingCall
                ? 'Extracting quote...'
                : 'Pasted rough call notes? Extract clean quote, spend & signal with AI'}
            </button>
          </div>
        </>
      ),
    ];

    const isLast = logStep === loggerSteps.length - 1;

    const selectedInterview = selectedInterviewId
      ? interviewLogs.find((x) => x.id === selectedInterviewId) || null
      : null;

    const CHANNEL_LABELS: Record<string, string> = {
      IN_PERSON_COFFEE: 'In person',
      ZOOM_VIDEO: 'Video call',
      PHONE_CALL: 'Phone',
      LINKEDIN_DM_CHAT: 'DM',
      OTHER: 'Other',
    };

    const updateSelectedInterview = (
      patch: Partial<SavedCustomerInterviewLog>
    ) => {
      if (!selectedInterview) return;
      const nextOutcome =
        patch.commitmentOutcome ?? selectedInterview.commitmentOutcome;
      const nextBadge: InterviewSignalBadgeType =
        nextOutcome === 'ASKED_TO_PILOT_OR_BUY' ||
        nextOutcome === 'INTRODUCED_PEERS' ||
        nextOutcome === 'SHARED_DEEP_WORKFLOW_PAIN'
          ? 'STRONG_SIGNAL'
          : nextOutcome === 'POLITE_COMPLIMENTS_ONLY'
            ? 'POLITE_FLUFF'
            : 'MIXED_SIGNAL';
      setInterviewLogs((prev) =>
        prev.map((item) =>
          item.id === selectedInterview.id
            ? {
                ...item,
                ...patch,
                signalBadge: patch.commitmentOutcome
                  ? nextBadge
                  : item.signalBadge,
              }
            : item
        )
      );
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-[320px_1fr_340px]">
        {/* Left: Logged Conversations */}
        <div className="overflow-y-auto border-r border-line bg-white p-4 pb-20 scroll-thin">
          <div className="mb-3 flex items-center justify-between px-2">
            <span className="text-sm font-medium text-slate-900">
              <span className="num">{interviewLogs.length}</span> conversations
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedInterviewId(null);
                setLogStep(0);
                setNewLogName('');
                setNewLogEmail('');
                setNewLogQuote('');
                setNewLogRawNotes('');
                setNewLogWorkaroundSpend('');
                setNewLogLinkedResponseId(undefined);
              }}
              className="flex items-center gap-1 text-sm font-medium text-emerald-800 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Log
            </button>
          </div>

          <div className="space-y-1">
            {interviewLogs.map((c) => {
              const ini = (c.intervieweeNameOrRole || 'C')
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');
              const isSelected = selectedInterview?.id === c.id;
              return (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedInterviewId(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedInterviewId(c.id);
                    }
                  }}
                  className={`group flex cursor-pointer items-center gap-3 rounded-xl p-3 transition ${
                    isSelected
                      ? 'bg-emerald-50/80 ring-1 ring-emerald-200'
                      : 'hover:bg-surface'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      isSelected
                        ? 'bg-emerald-700 text-white'
                        : 'bg-surface text-slate-600'
                    }`}
                  >
                    {ini}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">
                      {c.intervieweeNameOrRole}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {c.verbatimQuote || c.keyTakeaway}
                    </div>
                  </div>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      c.signalBadge === 'STRONG_SIGNAL'
                        ? 'bg-emerald-600'
                        : c.signalBadge === 'POLITE_FLUFF'
                          ? 'bg-amber-400'
                          : 'bg-slate-300'
                    }`}
                  />
                  {!isVaultReadonly ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const rem = interviewLogs.filter((x) => x.id !== c.id);
                        setInterviewLogs(rem);
                        if (selectedInterviewId === c.id) {
                          setSelectedInterviewId(null);
                        }
                        void onSaveInterviewLogs(rem, activeSurvey?.publicSlug);
                      }}
                      className="hidden text-slate-300 hover:text-rose-600 group-hover:block"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Past Interview Detail OR 3-Step New Conversation Logger */}
        <div className="flex flex-col overflow-y-auto bg-white px-6 pb-20 pt-10 sm:px-14 scroll-thin">
          {selectedInterview ? (
            <div key={selectedInterview.id} className="q flex flex-1 flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                      selectedInterview.signalBadge === 'STRONG_SIGNAL'
                        ? 'bg-emerald-50 text-emerald-800'
                        : selectedInterview.signalBadge === 'POLITE_FLUFF'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-surface text-slate-700'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selectedInterview.signalBadge === 'STRONG_SIGNAL'
                          ? 'bg-emerald-600'
                          : selectedInterview.signalBadge === 'POLITE_FLUFF'
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                      }`}
                    />
                    {selectedInterview.signalBadge === 'STRONG_SIGNAL'
                      ? 'Strong signal'
                      : selectedInterview.signalBadge === 'POLITE_FLUFF'
                        ? 'Polite fluff'
                        : 'Mixed signal'}
                  </span>
                  {selectedInterview.date ? (
                    <span className="num">{selectedInterview.date}</span>
                  ) : null}
                  {selectedInterview.channel ? (
                    <>
                      <span className="text-slate-300">·</span>
                      <span>
                        {selectedInterview.channel === 'OTHER' &&
                        selectedInterview.otherChannelText
                          ? selectedInterview.otherChannelText
                          : CHANNEL_LABELS[selectedInterview.channel] ||
                            selectedInterview.channel}
                      </span>
                    </>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedInterviewId(null);
                    setLogStep(0);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New conversation
                </button>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-slate-500">
                    Who you spoke with
                  </label>
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={selectedInterview.intervieweeNameOrRole}
                    onChange={(e) =>
                      updateSelectedInterview({
                        intervieweeNameOrRole: e.target.value,
                      })
                    }
                    className="mt-1.5 w-full border-b-2 border-line bg-transparent pb-2 text-xl font-semibold text-slate-900 outline-none focus:border-emerald-600 sm:text-2xl"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      disabled={isVaultReadonly}
                      value={selectedInterview.intervieweeEmail || ''}
                      onChange={(e) =>
                        updateSelectedInterview({
                          intervieweeEmail: e.target.value,
                        })
                      }
                      placeholder="contact@email.com"
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Date
                    </label>
                    <input
                      type="date"
                      disabled={isVaultReadonly}
                      value={selectedInterview.date || ''}
                      onChange={(e) =>
                        updateSelectedInterview({ date: e.target.value })
                      }
                      className="num mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Channel
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={selectedInterview.channel}
                      onChange={(e) =>
                        updateSelectedInterview({
                          channel: e.target.value as InterviewChannelType,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                    >
                      {Object.entries(CHANNEL_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedInterview.channel === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={selectedInterview.otherChannelText || ''}
                    onChange={(e) =>
                      updateSelectedInterview({
                        otherChannelText: e.target.value,
                      })
                    }
                    placeholder="Custom channel (e.g. Trade show, WhatsApp call)…"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                ) : null}

                <div>
                  <label className="block text-xs font-medium text-slate-500">
                    Key quote / takeaway
                  </label>
                  <textarea
                    rows={3}
                    disabled={isVaultReadonly}
                    value={
                      selectedInterview.verbatimQuote ||
                      selectedInterview.keyTakeaway ||
                      ''
                    }
                    onChange={(e) =>
                      updateSelectedInterview({
                        verbatimQuote: e.target.value,
                        keyTakeaway: e.target.value,
                      })
                    }
                    placeholder="Exact words they used about their pain or past spend..."
                    className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-white p-4 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500">
                    Current workaround &amp; spend
                  </label>
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={selectedInterview.workaroundAndSpend || ''}
                    onChange={(e) =>
                      updateSelectedInterview({
                        workaroundAndSpend: e.target.value,
                      })
                    }
                    placeholder="e.g. Shared Excel sheet + €140/mo legacy tool"
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500">
                    Full notes
                  </label>
                  <textarea
                    rows={4}
                    disabled={isVaultReadonly}
                    value={selectedInterview.rawNotes || ''}
                    onChange={(e) =>
                      updateSelectedInterview({ rawNotes: e.target.value })
                    }
                    placeholder="Additional context, workflow details, or follow-up notes..."
                    className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-white p-4 text-base leading-relaxed text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Pain severity (1–5)
                    </label>
                    <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          disabled={isVaultReadonly}
                          onClick={() =>
                            updateSelectedInterview({ painScore1To5: sc })
                          }
                          className={`num rounded-xl border py-2 text-xs font-semibold transition ${
                            selectedInterview.painScore1To5 === sc
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                              : 'border-line text-slate-600 hover:bg-surface'
                          }`}
                        >
                          {sc}/5
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Outcome / signal strength
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={selectedInterview.commitmentOutcome}
                      onChange={(e) =>
                        updateSelectedInterview({
                          commitmentOutcome: e.target
                            .value as InterviewCommitmentOutcomeType,
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-600"
                    >
                      {outcomes.map(([val, lbl]) => (
                        <option key={val} value={val}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedInterview.commitmentOutcome === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={selectedInterview.otherCommitmentText || ''}
                    onChange={(e) =>
                      updateSelectedInterview({
                        otherCommitmentText: e.target.value,
                      })
                    }
                    placeholder="Custom outcome or next-step commitment…"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-800 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                ) : null}
              </div>

              <div className="mt-8 flex items-center justify-between gap-3">
                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={() => {
                      const rem = interviewLogs.filter(
                        (x) => x.id !== selectedInterview.id
                      );
                      setInterviewLogs(rem);
                      setSelectedInterviewId(null);
                      void onSaveInterviewLogs(rem, activeSurvey?.publicSlug);
                      notify('Conversation deleted');
                    }}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    Delete
                  </button>
                ) : (
                  <span />
                )}
                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveInterviewLogs(
                        interviewLogs,
                        activeSurvey?.publicSlug
                      );
                      notify('Changes saved');
                    }}
                    className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                  >
                    <Check className="h-4 w-4" />
                    Save changes
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              <div className="mb-8 text-sm text-slate-500">
                New conversation · <span className="num">{logStep + 1}</span> of{' '}
                <span className="num">3</span>
              </div>
              <div key={logStep} className="q flex-1">
                {loggerSteps[logStep]()}
              </div>
              <div className="mt-10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setLogStep((s) => Math.max(0, s - 1))}
                  className={`${
                    logStep > 0 ? '' : 'invisible'
                  } flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-surface`}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() => {
                    if (isLast) void saveNewConversation();
                    else setLogStep((s) => s + 1);
                  }}
                  className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <span>{isLast ? 'Save' : 'Next'}</span>
                  {isLast ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: Signal So Far + Live Call Cheat Sheet */}
        <aside className="overflow-y-auto border-l border-line bg-surface px-8 pb-20 pt-10 scroll-thin">
          <div className="text-sm text-slate-500">Signal so far</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            <span className="num text-emerald-700">{strongCount}</span> strong ·{' '}
            <span className="num text-amber-600">{weakCount}</span> weak
          </div>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-200">
            <div
              className="bg-emerald-600"
              style={{ width: `${(strongCount / totalCalls) * 100}%` }}
            />
            <div
              className="bg-amber-400"
              style={{ width: `${(weakCount / totalCalls) * 100}%` }}
            />
          </div>

          <div className="mt-8 space-y-3">
            <div className="rounded-2xl bg-white p-5">
              <div className="num text-2xl font-semibold text-slate-900">
                {
                  interviewLogs.filter(
                    (l) => l.commitmentOutcome === 'ASKED_TO_PILOT_OR_BUY'
                  ).length
                }
              </div>
              <div className="text-sm text-slate-600">
                want to pre-order or pilot
              </div>
            </div>
            <div className="rounded-2xl bg-white p-5">
              <div className="num text-2xl font-semibold text-slate-900">
                {
                  interviewLogs.filter(
                    (l) => l.commitmentOutcome === 'INTRODUCED_PEERS'
                  ).length
                }
              </div>
              <div className="text-sm text-slate-600">introduced others</div>
            </div>
          </div>

          {/* Collapsible 5 Mom-Test Call Prompts Cheat Sheet */}
          <div className="mt-6 rounded-2xl border border-line bg-white p-4">
            <button
              type="button"
              onClick={() => setShowCallCheatSheet((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-800"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-emerald-700" />
                5 Mom-Test call prompts
              </span>
              {showCallCheatSheet ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {showCallCheatSheet ? (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3">
                {callCheatSheetPrompts.map((p) => (
                  <div key={p.title} className="rounded-xl bg-surface p-3">
                    <div className="text-[11px] font-semibold text-slate-700">
                      {p.title}
                    </div>
                    <p className="doc mt-1 text-xs italic leading-relaxed text-slate-700">
                      {p.q}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    );
  };

  /* =========================================================
     7. BLIND SPOTS & 8. BRIEF
     ========================================================= */
  if (stepIndex === 7) {
    const cards = mapSchemaBlindSpotsToFocusCards(liveBlindSpots, (item) => {
      const cat = (item.category || '').toUpperCase();
      if (cat.includes('SAMPLE') || cat.includes('RESP')) {
        return () => onStepChange(4); // Jump to Boost
      }
      if (cat.includes('INTERVIEW') || cat.includes('CALL')) {
        return () => onStepChange(6);
      }
      return () => onStepChange(2);
    });

    return (
      <BlindSpotTriageDeck
        cards={cards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly && onSaveModuleCBlindSpots) {
            void onSaveModuleCBlindSpots(liveBlindSpots, next);
          }
        }}
        onParkQuestion={onParkQuestion}
        onContinueToBrief={async () => {
          if (!isVaultReadonly && onSaveModuleCBlindSpots) {
            await onSaveModuleCBlindSpots(liveBlindSpots, bsDecisions);
          }
          onStepChange(8);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  if (stepIndex === 8) {
    const briefData: ModuleCBriefData = {
      planTitle: plan.title || 'My Startup Plan',
      founderName,
      industryCategory: plan.industryCategory || 'Startup',
      hqCountryCode: selectedCountry,
      surveys,
      interviewLogs,
      thingsToConsider: liveBlindSpots,
      whiteLabelEnabled,
    };

    const allSurveyRealResponses = surveys.flatMap((sv) =>
      (sv.responses || []).filter((r) => !r.isSimulated)
    );
    const totalWaitlistSignups = allSurveyRealResponses.filter(
      (r) => r.joinedWaitlist || Boolean(r.respondentEmail?.includes('@'))
    ).length;

    const strongInterviews = interviewLogs.filter(
      (l) =>
        l.signalBadge === 'STRONG_SIGNAL' ||
        l.commitmentOutcome === 'ASKED_TO_PILOT_OR_BUY' ||
        l.commitmentOutcome === 'INTRODUCED_PEERS'
    );
    const politeInterviews = interviewLogs.filter(
      (l) =>
        l.signalBadge === 'POLITE_FLUFF' ||
        l.commitmentOutcome === 'POLITE_COMPLIMENTS_ONLY'
    );
    const pilotCount = interviewLogs.filter(
      (l) => l.commitmentOutcome === 'ASKED_TO_PILOT_OR_BUY'
    ).length;
    const avgInterviewPain =
      interviewLogs.length > 0
        ? (
            interviewLogs.reduce((acc, i) => acc + (i.painScore1To5 || 0), 0) /
            interviewLogs.length
          ).toFixed(1)
        : null;

    // Extract top quantitative findings per survey from real (or sample fallback) responses
    const surveyFindings = surveys.map((sv) => {
      const realList = (sv.responses || []).filter((r) => !r.isSimulated);
      const sourceList = realList.length > 0 ? realList : sv.responses || [];
      const topQuestions: string[] = [];
      let scaleTotal = 0;
      let scaleCount = 0;
      const openQuotes: string[] = [];

      for (const q of sv.questions || []) {
        if (q.type === 'MULTIPLE_CHOICE' || q.type === 'MULTI_SELECT') {
          const counts: Record<string, number> = {};
          let answered = 0;
          for (const r of sourceList) {
            const ans = r.answers?.[q.id];
            if (!ans) continue;
            if (ans.selectedOption) {
              answered += 1;
              counts[ans.selectedOption] = (counts[ans.selectedOption] || 0) + 1;
            } else if (
              Array.isArray(ans.selectedOptions) &&
              ans.selectedOptions.length > 0
            ) {
              answered += 1;
              for (const opt of ans.selectedOptions) {
                counts[opt] = (counts[opt] || 0) + 1;
              }
            }
          }
          const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
          if (sorted.length > 0 && answered > 0) {
            const pct = Math.round((sorted[0][1] / answered) * 100);
            topQuestions.push(
              `${pct}% chose “${sorted[0][0]}” on “${q.questionText}”`
            );
          }
        } else if (q.type === 'SCALE_1_5') {
          for (const r of sourceList) {
            const val = r.answers?.[q.id]?.scaleValue;
            if (typeof val === 'number' && val >= 1 && val <= 5) {
              scaleTotal += val;
              scaleCount += 1;
            }
          }
        } else if (q.type === 'OPEN_TEXT') {
          for (const r of sourceList) {
            const txt = r.answers?.[q.id]?.openText?.trim();
            if (txt && txt.length > 6 && openQuotes.length < 2) {
              openQuotes.push(txt);
            }
          }
        }
      }

      return {
        id: sv.id,
        title: sv.title,
        realCount: realList.length,
        waitlistCount: realList.filter(
          (r) => r.joinedWaitlist || Boolean(r.respondentEmail?.includes('@'))
        ).length,
        avgScale:
          scaleCount > 0 ? (scaleTotal / scaleCount).toFixed(1) : null,
        topQuestions,
        openQuotes,
        aiSummary: sv.aiInsightsSummary,
      };
    });

    const latestAiInsights =
      surveys.find((s) => Boolean(s.aiInsightsSummary))?.aiInsightsSummary ||
      activeSurvey?.aiInsightsSummary;

    const autoExecutiveSummary =
      latestAiInsights?.headlineTakeaway ||
      (allSurveyRealResponses.length > 0 || interviewLogs.length > 0
        ? `Across ${allSurveyRealResponses.length} verified survey response${
            allSurveyRealResponses.length === 1 ? '' : 's'
          } and ${interviewLogs.length} 1-on-1 customer conversation${
            interviewLogs.length === 1 ? '' : 's'
          }, ${strongInterviews.length} interviewee${
            strongInterviews.length === 1 ? '' : 's'
          } showed concrete problem urgency${
            pilotCount > 0
              ? ` (${pilotCount} asked to pilot or pre-order)`
              : ''
          }${
            totalWaitlistSignups > 0
              ? ` and ${totalWaitlistSignups} respondent${
                  totalWaitlistSignups === 1 ? '' : 's'
                } left their email for early access`
              : ''
          }.`
        : 'No survey responses or 1-on-1 interviews recorded yet.');

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        {/* Left: Editorial Customer Validation & Demand Brief */}
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Customer validation &amp; demand brief
              </div>
              {!isVaultReadonly &&
              activeSurvey &&
              (allSurveyRealResponses.length > 0 || interviewLogs.length > 0) ? (
                <button
                  type="button"
                  disabled={isSynthesizingResults}
                  onClick={async () => {
                    setIsSynthesizingResults(true);
                    try {
                      const insights = await onAnalyzeResultsWithAi({
                        surveyTitle: activeSurvey.title,
                        questions: activeSurvey.questions,
                        responses:
                          realResponses.length > 0
                            ? realResponses
                            : activeSurvey.responses,
                        interviewLogs,
                      });
                      if (insights) {
                        await updateCurrentSurvey((curr) => ({
                          ...curr,
                          aiInsightsSummary: insights,
                        }));
                        notify('Updated validation summary');
                      }
                    } finally {
                      setIsSynthesizingResults(false);
                    }
                  }}
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50 print:hidden"
                >
                  {isSynthesizingResults ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  {latestAiInsights ? 'Refresh summary' : 'Synthesize findings'}
                </button>
              ) : null}
            </div>

            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title} — customer proof
            </h1>

            {/* 4-Metric Evidence Strip */}
            <div className="avoid-break-inside mt-6 grid grid-cols-2 gap-3 rounded-xl bg-surface p-4 sm:grid-cols-4">
              <div>
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {allSurveyRealResponses.length}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Survey answers</div>
              </div>
              <div>
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {interviewLogs.length}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">1-on-1 chats</div>
              </div>
              <div>
                <div className="tabular-nums text-xl font-semibold text-emerald-800">
                  {strongInterviews.length}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Strong signals</div>
              </div>
              <div>
                <div className="tabular-nums text-xl font-semibold text-emerald-800">
                  {totalWaitlistSignups}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Waitlist leads</div>
              </div>
            </div>

            {/* Section 1: Overall Takeaway */}
            <section className="mt-8 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                1 · Overall takeaway
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-slate-800">
                {autoExecutiveSummary}
              </p>
            </section>

            {/* Section 2: What Surveys Found */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                2 · What surveys found
              </h2>
              <div className="mt-3 space-y-4">
                {surveyFindings.map((sf) => (
                  <div
                    key={sf.id}
                    className="avoid-break-inside rounded-xl border border-line p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {sf.title}
                      </span>
                      <span className="text-xs text-slate-500">
                        <span className="tabular-nums font-medium text-slate-700">
                          {sf.realCount}
                        </span>{' '}
                        verified
                        {sf.avgScale ? (
                          <>
                            {' · '}
                            <span className="tabular-nums font-medium text-slate-700">
                              {sf.avgScale}/5
                            </span>{' '}
                            pain
                          </>
                        ) : null}
                      </span>
                    </div>

                    {sf.aiSummary?.validatedPainPoints?.length ? (
                      <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed text-slate-700">
                        {sf.aiSummary.validatedPainPoints.map((pt, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-emerald-700">•</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    ) : sf.topQuestions.length > 0 ? (
                      <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed text-slate-700">
                        {sf.topQuestions.map((tq, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-emerald-700">•</span>
                            <span>{tq}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">
                        No responses collected for this survey yet.
                      </p>
                    )}

                    {sf.openQuotes.length > 0 ? (
                      <div className="mt-3 border-l-2 border-emerald-200 pl-3 text-sm italic text-slate-600">
                        “{sf.openQuotes[0]}”
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>

            {/* Section 3: What 1-on-1 Interviews Revealed */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  3 · What 1-on-1 interviews revealed
                </h2>
                {avgInterviewPain ? (
                  <span className="text-xs text-slate-500">
                    Avg pain{' '}
                    <span className="tabular-nums font-medium text-slate-700">
                      {avgInterviewPain}/5
                    </span>
                  </span>
                ) : null}
              </div>

              {interviewLogs.length === 0 ? (
                <p className="mt-2.5 text-sm text-slate-400">
                  No 1-on-1 conversations recorded.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-sm leading-relaxed text-slate-700">
                    <span className="tabular-nums font-semibold text-slate-900">
                      {interviewLogs.length}
                    </span>{' '}
                    conversation{interviewLogs.length === 1 ? '' : 's'} logged:{' '}
                    <span className="tabular-nums font-semibold text-emerald-800">
                      {strongInterviews.length}
                    </span>{' '}
                    strong behavioural signal
                    {politeInterviews.length > 0
                      ? `, ${politeInterviews.length} polite praise without past spend`
                      : ''}
                    .
                  </p>

                  <div className="space-y-2.5">
                    {interviewLogs.map((log) => (
                      <div
                        key={log.id}
                        className="avoid-break-inside rounded-xl bg-surface p-3.5"
                      >
                        <blockquote className="text-sm italic leading-relaxed text-slate-800">
                          “{log.verbatimQuote || log.keyTakeaway || log.rawNotes}”
                        </blockquote>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            — {log.intervieweeNameOrRole}
                          </span>
                          {log.workaroundAndSpend ? (
                            <span className="tabular-nums text-slate-500">
                              {log.workaroundAndSpend}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title="Your customer proof is ready"
            subtitle="Next, decide what goes into version 1."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {(
              [
                [
                  `Surveys (${surveys.length})`,
                  `${surveys.reduce(
                    (sum, s) =>
                      sum + (s.responses || []).filter((r) => !r.isSimulated).length,
                    0
                  )} answers`,
                  0,
                ],
                [
                  '1-on-1 Interviews',
                  `${interviewLogs.length} logged`,
                  6,
                ],
                [
                  'Blind spots',
                  `${liveBlindSpots.length} checks`,
                  7,
                ],
              ] as const
            ).map(([l, meta, targetIdx]) => (
              <button
                key={l}
                type="button"
                onClick={() => onStepChange(targetIdx)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[15px] hover:bg-surface"
              >
                <span className="flex items-center gap-3">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  <span>{l}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="num text-xs text-slate-500">{meta}</span>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </span>
              </button>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                const html = buildModuleCStandaloneHtmlDocument(briefData);
                const blob = new Blob([html], {
                  type: 'text/html;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${activeSurvey?.publicSlug || 'startup'}-validation-brief.html`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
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
                const md = buildModuleCMarkdownBrief(briefData);
                await navigator.clipboard.writeText(md);
                notify('Copied to clipboard');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              Copy
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToModuleD}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
          >
            Start Product
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full print:h-auto print:overflow-visible">
      {stepIndex === 0
        ? renderStudioView()
        : stepIndex === 1
          ? renderPlanView()
          : stepIndex === 2
            ? renderBuildView()
            : stepIndex === 3
              ? renderShareView()
              : stepIndex === 4
                ? renderBoostView()
                : stepIndex === 5
                  ? renderResultsView()
                  : renderInterviewsView()}

      {toastMsg ? (
        <div className="fixed bottom-10 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
