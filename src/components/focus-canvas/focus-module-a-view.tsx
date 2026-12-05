'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Hammer,
  Handshake,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Moon,
  MoreHorizontal,
  Printer,
  Puzzle,
  Rocket,
  Route,
  SlidersHorizontal,
  Trophy,
  User,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import {
  evaluateModuleAGrantEligibility,
  getDefaultGrantEligibilityCheck,
  GRANT_ACTIVITY_TYPE_LABELS,
  GRANT_LEGAL_ENTITY_LABELS,
  GRANT_PAYE_STATUS_LABELS,
  GRANT_REGIONAL_TIER_LABELS,
  isGrantCheckerSupportedForCountry,
  type GrantCommercialActivityType,
  type GrantFounderPayeStatus,
  type GrantLegalEntityStage,
  type GrantRegionalLocationTier,
  type SavedGrantEligibilityCheck,
} from '@/lib/grants/module-a-grant-checker';
import { buildDynamicModuleABlindSpots } from '@/lib/ai/module-a-blindspots';
import {
  buildModuleAMarkdownBrief,
  buildModuleAStandaloneHtmlDocument,
  DEALBREAKER_LABELS,
  formatStartingBudgetBracket,
  GROWTH_TRADEOFF_LABELS,
  INCOME_URGENCY_LABELS,
  INDUSTRY_CONNECTION_LABELS,
  SKILL_COVERAGE_LABELS,
  TEAM_STRUCTURE_LABELS,
  WEEKLY_HOURS_LABELS,
  type ModuleABriefData,
} from '@/lib/export/module-a-brief';
import { PartnerSlot } from '@/components/workspace/partner-slot';
import type {
  ActiveStartupPlan,
  BiggestWorryPreset,
  FounderDealbreakerType,
  FounderMotivationType,
  FounderWeeklyHours,
  GrowthTradeoffPreference,
  IndustryConnectionLevel,
  PersonalIncomeUrgency,
  PlanTeamStructureType,
  SavedConceptCanvas,
  SavedFounderMotivation,
  SavedFounderRealityCheck,
  SavedTeamAndBudget,
  StartingBudgetBracket,
  TeamSkillCoverageType,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusBigRing,
  FocusCards,
  FocusDraftBox,
  FocusHeading,
  FocusHelpChips,
  FocusPills,
  FocusSplitLayout,
  FocusTextQuestion,
  useFocusQuestionIndex,
  mapSchemaBlindSpotsToFocusCards,
  type BlindSpotTriageDecision,
} from './focus-primitives';

export interface FocusModuleAViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  whiteLabelEnabled?: boolean;
  stepIndex: number;
  onStepChange: (idx: number) => void;

  // Controlled / Synced Module A State
  brainDumpText: string;
  onChangeBrainDump: (val: string) => void;
  planTitle: string;
  onChangePlanTitle: (newTitle: string) => void | Promise<void>;
  conceptCanvas: SavedConceptCanvas;
  onChangeConceptCanvas: (next: SavedConceptCanvas) => void;
  founderMotivation: SavedFounderMotivation;
  onChangeMotivation: (next: SavedFounderMotivation) => void;
  teamAndBudget: SavedTeamAndBudget;
  onChangeTeamAndBudget: (next: SavedTeamAndBudget) => void;
  founderRealityCheck: SavedFounderRealityCheck;
  onChangeRealityCheck: (next: SavedFounderRealityCheck) => void;
  grantEligibilityCheck: SavedGrantEligibilityCheck;
  onChangeGrantCheck: (next: SavedGrantEligibilityCheck) => void;

  // Actions
  onSaveModuleA: (
    blindSpotDecisions?: Record<string, BlindSpotTriageDecision>
  ) => Promise<void>;
  onSynthesizeConceptWithAi: () => Promise<SavedConceptCanvas | null>;
  isSynthesizingAi?: boolean;
  onParkQuestion: (text: string) => Promise<void>;
  onContinueToModuleB: () => void;
}

interface DomainChipState {
  tld: string;
  domain: string;
  available: boolean | null;
}

export function computeFounderIdeaFitScore(params: {
  motivation?: SavedFounderMotivation;
  team?: SavedTeamAndBudget;
  reality?: SavedFounderRealityCheck;
}): {
  total: number;
  parts: Array<[string, number]>;
} {
  const hrs = params.motivation?.weeklyHoursAvailable;
  const time =
    hrs === '40_PLUS_HRS'
      ? 100
      : hrs === '15_TO_25_HRS'
        ? 68
        : hrs === '5_TO_10_HRS'
          ? 35
          : 60;

  const sk = params.team?.skillCoverage;
  const skills =
    sk === 'BUILD_IN_HOUSE'
      ? 100
      : sk === 'PARTIAL_SKILLS'
        ? 72
        : sk === 'NEED_EXTERNAL_BUILDER'
          ? 40
          : 60;

  const acc = params.reality?.industryConnection;
  const access =
    acc === 'LIVED_IT_INSIDER'
      ? 100
      : acc === 'WARM_CONNECTIONS'
        ? 76
        : acc === 'STARTING_COLD'
          ? 38
          : 60;

  const drive = params.motivation?.primaryMotivation ? 88 : 50;
  return {
    total: Math.round((drive + time + skills + access) / 4),
    parts: [
      ['Drive', drive],
      ['Time', time],
      ['Skills', skills],
      ['Access', access],
    ],
  };
}

export function FocusModuleAView({
  plan,
  selectedCountry,
  isVaultReadonly,
  founderName,
  whiteLabelEnabled,
  stepIndex,
  onStepChange,
  brainDumpText,
  onChangeBrainDump,
  planTitle,
  onChangePlanTitle,
  conceptCanvas,
  onChangeConceptCanvas,
  founderMotivation,
  onChangeMotivation,
  teamAndBudget,
  onChangeTeamAndBudget,
  founderRealityCheck,
  onChangeRealityCheck,
  grantEligibilityCheck,
  onChangeGrantCheck,
  onSaveModuleA,
  onSynthesizeConceptWithAi,
  isSynthesizingAi = false,
  onParkQuestion,
  onContinueToModuleB,
}: FocusModuleAViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';
  const isGrantsSupported =
    isGrantCheckerSupportedForCountry(selectedCountry) &&
    plan.fundingTrackMode !== 'COMMERCIAL_ONLY';

  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);
  const [aiDrafts, setAiDrafts] = useState<Partial<SavedConceptCanvas>>({});
  const [isListening, setIsListening] = useState(false);
  const [domainChips, setDomainChips] = useState<DomainChipState[]>([]);
  const [showDomainPartner, setShowDomainPartner] = useState(false);
  const [showGrantRulesEditor, setShowGrantRulesEditor] = useState(false);
  const [expandedGrantSlug, setExpandedGrantSlug] = useState<string | null>(null);
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => plan.blindSpotDecisions || {});
  const [copiedToast, setCopiedToast] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Live Domain Availability Check (/api/domains/check)
  useEffect(() => {
    const cleanSlug = (planTitle || '')
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '');
    if (!cleanSlug || cleanSlug === 'mystartupplan' || cleanSlug.length < 2) {
      setDomainChips([]);
      return;
    }

    const tlds =
      selectedCountry === 'GB'
        ? ['.co.uk', '.com', '.uk']
        : ['.ie', '.com', '.co.uk'];

    // Immediate optimistic placeholder while checking RDAP/DNS
    setDomainChips(
      tlds.map((tld) => ({
        tld,
        domain: `${cleanSlug}${tld}`,
        available: null,
      }))
    );

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/domains/check?q=${encodeURIComponent(cleanSlug)}&country=${encodeURIComponent(selectedCountry)}`
        );
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.results)) {
          setDomainChips(
            json.results.slice(0, 3).map((r: any) => ({
              tld: r.tld || '',
              domain: r.domain,
              available:
                typeof r.available === 'boolean' ? r.available : null,
            }))
          );
        }
      } catch {
        // Keep graceful neutral display on offline/timeout
      }
    }, 550);

    return () => clearTimeout(timer);
  }, [planTitle, selectedCountry]);

  // Web Speech API Dictation ("Speak instead")
  const toggleSpeechDictation = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRec) {
      alert(
        'Voice dictation is supported in Chrome, Edge, and Safari. Please check browser microphone support.'
      );
      return;
    }
    const rec = new SpeechRec();
    rec.lang = selectedCountry === 'GB' ? 'en-GB' : 'en-IE';
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + ' ';
        }
      }
      if (transcript.trim()) {
        onChangeBrainDump(
          (brainDumpText ? brainDumpText.trim() + ' ' : '') + transcript.trim()
        );
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  // Fit Score & Blind Spots & Grants
  const fit = useMemo(
    () =>
      computeFounderIdeaFitScore({
        motivation: founderMotivation,
        team: teamAndBudget,
        reality: founderRealityCheck,
      }),
    [founderMotivation, teamAndBudget, founderRealityCheck]
  );

  const effectiveGrantCheck = useMemo<SavedGrantEligibilityCheck>(
    () =>
      grantEligibilityCheck ||
      getDefaultGrantEligibilityCheck({
        hqCountryCode: selectedCountry,
        industryCategory: plan.industryCategory,
        exportPotential: plan.exportPotential || 'DOMESTIC_ONLY',
        founderMotivation,
      }),
    [grantEligibilityCheck, selectedCountry, plan.industryCategory, plan.exportPotential, founderMotivation]
  );

  const grantEval = useMemo(
    () =>
      evaluateModuleAGrantEligibility({
        hqCountryCode: selectedCountry,
        exportPotential: plan.exportPotential || 'DOMESTIC_ONLY',
        industryCategory: plan.industryCategory || 'Startup',
        brainDumpText,
        conceptCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
        grantCheck: effectiveGrantCheck,
      }),
    [
      selectedCountry,
      plan.exportPotential,
      plan.industryCategory,
      brainDumpText,
      conceptCanvas,
      founderMotivation,
      teamAndBudget,
      founderRealityCheck,
      effectiveGrantCheck,
    ]
  );

  const liveBlindSpots = useMemo<BlindSpotItem[]>(
    () =>
      buildDynamicModuleABlindSpots({
        planTitle: plan.title,
        hqCountryCode: selectedCountry,
        industryCategory: plan.industryCategory,
        exportPotential: plan.exportPotential || 'DOMESTIC_ONLY',
        brainDumpText,
        conceptCanvas,
        founderMotivation,
        teamAndBudget,
        founderRealityCheck,
      }),
    [
      plan.title,
      selectedCountry,
      plan.industryCategory,
      plan.exportPotential,
      brainDumpText,
      conceptCanvas,
      founderMotivation,
      teamAndBudget,
      founderRealityCheck,
    ]
  );

  /* =========================================================
     RIGHT PANEL: LIVE CONCEPT CARD + FIT SCORE (idea.html)
     ========================================================= */
  const renderConceptCard = (highlightKey?: keyof SavedConceptCanvas | null) => {
    const rows: Array<[keyof SavedConceptCanvas, string]> = [
      ['coreProblem', 'Problem'],
      ['targetCustomer', 'Customer'],
      ['proposedSolution', 'Solution'],
      ['unfairAdvantage', 'Why you'],
      ['revenueAndGrantFit', 'Money'],
    ];
    const filled = rows.filter(
      ([k]) => ((conceptCanvas[k] as string) || '').trim().length > 5
    ).length;

    return (
      <div>
        <div className="text-sm text-slate-500">Your concept</div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <div className="truncate text-2xl font-semibold text-slate-900">
            {planTitle && planTitle !== 'My Startup Plan'
              ? planTitle
              : 'Untitled idea'}
          </div>
          <span className="num shrink-0 text-sm text-slate-500">
            {filled}/5
          </span>
        </div>

        {/* Live Domain Availability Chips */}
        {domainChips.length > 0 ? (
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {domainChips.map((d) => (
                <button
                  key={d.domain}
                  type="button"
                  onClick={() => setShowDomainPartner((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition ${
                    d.available === false
                      ? 'bg-slate-100 text-slate-400 line-through'
                      : d.available === true
                        ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border border-line bg-surface text-slate-600 hover:bg-white'
                  }`}
                >
                  <span className="num">{d.domain}</span>
                  {d.available === true ? (
                    <Check className="h-3 w-3 text-emerald-700" />
                  ) : null}
                </button>
              ))}
            </div>
            {showDomainPartner ? (
              <div className="mt-3">
                <PartnerSlot
                  slot="OPS_STEP_2_DOMAIN"
                  projectId={plan.id}
                  countryCode={selectedCountry}
                  selectedDomain={domainChips.find((d) => d.available)?.domain}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 5-Row Concept Mirror */}
        <div className="mt-6 divide-y divide-line rounded-2xl bg-white">
          {rows.map(([k, label]) => {
            const val = (conceptCanvas[k] as string) || '';
            const isHi = highlightKey === k;
            return (
              <div
                key={k}
                className={`flex gap-4 px-5 py-4 transition ${
                  isHi ? 'bg-emerald-50/60' : ''
                }`}
              >
                <span className="w-20 shrink-0 pt-0.5 text-xs font-medium text-slate-500">
                  {label}
                </span>
                <span
                  className={`flex-1 text-sm leading-snug ${
                    val.trim() ? 'text-slate-800' : 'text-slate-300'
                  }`}
                >
                  {val.trim() || '—'}
                </span>
                {val.trim().length > 5 ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Founder–Idea Fit Scorecard */}
        <div className="mt-6 flex items-center gap-6 rounded-2xl bg-white p-5">
          <FocusBigRing
            percent={fit.total}
            displayText={fit.total}
            label="fit"
            size={92}
          />
          <div className="flex-1 space-y-2.5">
            <div className="text-sm font-medium text-slate-900">
              Founder–idea fit
            </div>
            {fit.parts.map(([label, val]) => (
              <div key={label} className="flex items-center gap-3 text-xs">
                <span className="w-12 text-slate-500">{label}</span>
                <div className="h-1.5 flex-1 rounded-full bg-surface">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      val >= 70 ? 'bg-emerald-700' : 'bg-amber-500'
                    }`}
                    style={{ width: `${val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  /* =========================================================
     STEP ROUTING INDICES (Grants step present only in IE/UK Grant Track)
     ========================================================= */
  const grantsStepIdx = isGrantsSupported ? 5 : -1;
  const blindSpotsStepIdx = isGrantsSupported ? 6 : 5;
  const briefStepIdx = isGrantsSupported ? 7 : 6;

  /* =========================================================
     GRANTS SCREEN (Matches vGrants in idea.html + Full IE/UK Rules)
     ========================================================= */
  if (stepIndex === grantsStepIdx) {
    const isChecked = Boolean(grantEligibilityCheck?.lastCheckedAt);
    const checksList: Array<[string, boolean]> =
      selectedCountry === 'GB'
        ? [
            ['Based in the United Kingdom', true],
            ['SME (< 250 staff)', true],
            [
              'Founder working full time on it',
              founderMotivation.weeklyHoursAvailable === '40_PLUS_HRS',
            ],
            [
              'UK Limited Company incorporated',
              effectiveGrantCheck.legalEntityStage === 'LTD_UNDER_18M' ||
                effectiveGrantCheck.legalEntityStage === 'LTD_OVER_18M',
            ],
          ]
        : [
            ['Based in Ireland', true],
            ['Fewer than 10 staff', true],
            [
              'Paid PAYE tax in last 6 years (SURE)',
              effectiveGrantCheck.founderPayeStatus ===
                'PAYE_LAST_6_YRS_GOING_FULLTIME' ||
                effectiveGrantCheck.founderPayeStatus ===
                  'PAYE_LAST_6_YRS_PARTTIME',
            ],
            [
              'Founder works full time on it',
              founderMotivation.weeklyHoursAvailable === '40_PLUS_HRS',
            ],
            [
              'Company registered (CRO LTD)',
              effectiveGrantCheck.legalEntityStage === 'LTD_UNDER_18M' ||
                effectiveGrantCheck.legalEntityStage === 'LTD_OVER_18M',
            ],
          ];

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2">
        <div className="flex flex-col overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
          {!isChecked ? (
            <div className="q flex flex-col items-start">
              <FocusHeading
                title={
                  <>
                    Which grants could
                    <br />
                    {planTitle || 'your startup'} get?
                  </>
                }
                subtitle={`We check your answers against official ${
                  selectedCountry === 'GB' ? 'UK' : 'Irish'
                } grant & tax relief rules.`}
              />

              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={async () => {
                  const nextCheck: SavedGrantEligibilityCheck = {
                    ...effectiveGrantCheck,
                    lastCheckedAt: new Date().toISOString(),
                  };
                  onChangeGrantCheck(nextCheck);
                  await onSaveModuleA();
                }}
                className="mt-10 flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-4 text-[15px] font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                <Landmark className="h-4 w-4" />
                Check my grants
              </button>

              <FocusHelpChips
                why="Most founders miss grants because they incorporate or spend money in the wrong order."
                example={
                  selectedCountry === 'GB'
                    ? 'Apply for Start Up Loans or SEIS Advance Assurance before issuing shares.'
                    : 'Apply for LEO Feasibility first, then register your LTD company, then apply for Priming.'
                }
                onParkQuestion={onParkQuestion}
                parkQuestionText="[Module A Grants] Confirm exact sequence for company registration vs grant application."
                disabled={isVaultReadonly}
              />
            </div>
          ) : (
            <div className="q">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-slate-500">You could get up to</div>
                <button
                  type="button"
                  onClick={() => setShowGrantRulesEditor((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-medium text-slate-700 hover:bg-surface"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-700" />
                  {showGrantRulesEditor ? 'Hide criteria' : 'Refine 4 grant rules'}
                </button>
              </div>

              <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                {grantEval.totalCombinedPotentialFormatted}
              </div>

              {/* Optional 4-Question Underwriting Refiner */}
              {showGrantRulesEditor ? (
                <div className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Legal entity stage
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={effectiveGrantCheck.legalEntityStage}
                      onChange={(e) =>
                        onChangeGrantCheck({
                          ...effectiveGrantCheck,
                          legalEntityStage: e.target.value as GrantLegalEntityStage,
                          lastCheckedAt: new Date().toISOString(),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none"
                    >
                      {(Object.keys(GRANT_LEGAL_ENTITY_LABELS) as GrantLegalEntityStage[]).map(
                        (k) => (
                          <option key={k} value={k}>
                            {GRANT_LEGAL_ENTITY_LABELS[k]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Commercial activity &amp; export profile
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={effectiveGrantCheck.commercialActivityType}
                      onChange={(e) =>
                        onChangeGrantCheck({
                          ...effectiveGrantCheck,
                          commercialActivityType: e.target
                            .value as GrantCommercialActivityType,
                          lastCheckedAt: new Date().toISOString(),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none"
                    >
                      {(
                        Object.keys(
                          GRANT_ACTIVITY_TYPE_LABELS
                        ) as GrantCommercialActivityType[]
                      ).map((k) => (
                        <option key={k} value={k}>
                          {GRANT_ACTIVITY_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Founder tax / PAYE history
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={effectiveGrantCheck.founderPayeStatus}
                      onChange={(e) =>
                        onChangeGrantCheck({
                          ...effectiveGrantCheck,
                          founderPayeStatus: e.target.value as GrantFounderPayeStatus,
                          lastCheckedAt: new Date().toISOString(),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none"
                    >
                      {(
                        Object.keys(
                          GRANT_PAYE_STATUS_LABELS
                        ) as GrantFounderPayeStatus[]
                      ).map((k) => (
                        <option key={k} value={k}>
                          {GRANT_PAYE_STATUS_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Region &amp; match rate tier
                    </label>
                    <select
                      disabled={isVaultReadonly}
                      value={effectiveGrantCheck.regionalLocationTier}
                      onChange={(e) =>
                        onChangeGrantCheck({
                          ...effectiveGrantCheck,
                          regionalLocationTier: e.target
                            .value as GrantRegionalLocationTier,
                          lastCheckedAt: new Date().toISOString(),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none"
                    >
                      {(
                        Object.keys(
                          GRANT_REGIONAL_TIER_LABELS
                        ) as GrantRegionalLocationTier[]
                      )
                        .filter((k) =>
                          selectedCountry === 'GB'
                            ? k.startsWith('GB_') || k === 'OTHER'
                            : k.startsWith('IE_') || k === 'OTHER'
                        )
                        .map((k) => (
                          <option key={k} value={k}>
                            {GRANT_REGIONAL_TIER_LABELS[k]}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              ) : null}

              {/* Qualify Now */}
              <div className="mt-8 text-sm font-medium text-emerald-800">
                Qualify now ·{' '}
                <span className="num">
                  {grantEval.immediateQualifiedPoolFormatted}
                </span>
              </div>
              <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
                {grantEval.qualifiesNowGrants.length === 0 ? (
                  <div className="px-5 py-4 text-sm text-slate-500">
                    Adjust your legal stage or export activity above to unlock immediate grants.
                  </div>
                ) : (
                  grantEval.qualifiesNowGrants.map((g) => {
                    const isOpen = expandedGrantSlug === g.slug;
                    return (
                      <div key={g.slug}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGrantSlug(isOpen ? null : g.slug)
                          }
                          className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-surface/40"
                        >
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-medium text-slate-900">
                              {g.grantName}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {g.whyYouMatchOrMiss}
                            </span>
                          </span>
                          <span className="num shrink-0 text-[15px] font-medium text-slate-900">
                            {g.potentialValueNumeric > 0
                              ? formatPlanCurrency(
                                  g.potentialValueNumeric,
                                  grantEval.currency
                                )
                              : g.fundingTypeBadge}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen ? (
                          <div className="space-y-2.5 border-t border-slate-100 bg-surface/50 px-5 py-4 text-xs text-slate-700">
                            <div>
                              <span className="font-semibold text-slate-900">
                                Match &amp; funding rule:{' '}
                              </span>
                              {g.coFundingOrMatchRequirement}
                            </div>
                            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-amber-950">
                              <span className="font-semibold">Watch out: </span>
                              {g.reimbursementAndTrapWarning}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="text-[11px] text-slate-500">
                                {g.providerAgency}
                              </span>
                              <a
                                href={g.officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                              >
                                Official scheme guide
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Unlock Later */}
              {grantEval.unlockableNextGrants.length > 0 ? (
                <>
                  <div className="mt-8 text-sm font-medium text-slate-700">
                    Unlock later ·{' '}
                    <span className="num">
                      {grantEval.unlockableScalePoolFormatted}
                    </span>
                  </div>
                  <div className="mt-3 divide-y divide-line rounded-2xl border border-dashed border-slate-300 bg-white">
                    {grantEval.unlockableNextGrants.map((g) => {
                      const isOpen = expandedGrantSlug === g.slug;
                      return (
                        <div key={g.slug}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGrantSlug(isOpen ? null : g.slug)
                            }
                            className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-surface/40"
                          >
                            <Lock className="h-5 w-5 shrink-0 text-slate-300" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-medium text-slate-700">
                                {g.grantName}
                              </span>
                              <span className="block text-xs text-slate-500">
                                {g.unlockRequirement || g.whyYouMatchOrMiss}
                              </span>
                            </span>
                            <span className="num shrink-0 text-[15px] text-slate-500">
                              {g.potentialValueNumeric > 0
                                ? formatPlanCurrency(
                                    g.potentialValueNumeric,
                                    grantEval.currency
                                  )
                                : g.fundingTypeBadge}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen ? (
                            <div className="space-y-2.5 border-t border-slate-100 bg-surface/50 px-5 py-4 text-xs text-slate-700">
                              <div>
                                <span className="font-semibold text-slate-900">
                                  Match &amp; funding rule:{' '}
                                </span>
                                {g.coFundingOrMatchRequirement}
                              </div>
                              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-amber-950">
                                <span className="font-semibold">Watch out: </span>
                                {g.reimbursementAndTrapWarning}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-slate-500">
                                  {g.providerAgency}
                                </span>
                                <a
                                  href={g.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                                >
                                  Official scheme guide
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}

              {/* Filtered Out / Not Currently Eligible (Always transparent) */}
              {grantEval.notEligibleGrants.length > 0 ? (
                <>
                  <div className="mt-8 flex items-center justify-between gap-2 text-sm font-medium text-slate-500">
                    <span>
                      Not eligible right now · {grantEval.notEligibleGrants.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowGrantRulesEditor(true)}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      Check criteria
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface/60">
                    {grantEval.notEligibleGrants.map((g) => {
                      const isOpen = expandedGrantSlug === g.slug;
                      return (
                        <div key={g.slug}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGrantSlug(isOpen ? null : g.slug)
                            }
                            className="flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-white/60"
                          >
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-medium text-slate-700">
                                {g.grantName}
                              </span>
                              <span className="block text-xs text-slate-500">
                                {g.whyYouMatchOrMiss}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-medium text-slate-400">
                              {g.fundingTypeBadge}
                            </span>
                            <ChevronDown
                              className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen ? (
                            <div className="space-y-2 border-t border-line bg-white px-5 py-3.5 text-xs text-slate-700">
                              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-amber-950">
                                <span className="font-semibold">
                                  Alternative path:{' '}
                                </span>
                                {g.reimbursementAndTrapWarning}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-slate-500">
                                  {g.providerAgency}
                                </span>
                                <a
                                  href={g.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                                >
                                  Official scheme guide
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}

              <div className="mt-10 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveModuleA();
                    onStepChange(blindSpotsStepIdx);
                  }}
                  className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Next: Blind spots
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: What we checked + Best order */}
        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-10 scroll-thin">
          <div className="text-sm text-slate-500">What we checked</div>
          <div className="mt-6 space-y-2">
            {checksList.map(([label, ok]) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl bg-white p-4 text-[15px]"
              >
                {ok ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                ) : (
                  <Circle className="h-5 w-5 text-slate-300" />
                )}
                <span className={ok ? 'text-slate-900' : 'text-slate-500'}>
                  {label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-line bg-white p-5 text-sm text-slate-600">
            <div className="flex items-center gap-2 font-medium text-slate-900">
              <Route className="h-4 w-4 text-slate-400" />
              Best order
            </div>
            <ol className="mt-3 space-y-2">
              {selectedCountry === 'GB' ? (
                <>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">1</span>
                    Start Up Loan / Local Growth Hub
                  </li>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">2</span>
                    Register UK Ltd &amp; SEIS Advance Assurance
                  </li>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">3</span>
                    Innovate UK Smart Grant / R&amp;D Credit
                  </li>
                </>
              ) : (
                <>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">1</span>
                    Feasibility / Digital for Business
                  </li>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">2</span>
                    Register LTD company{' '}
                    <span className="text-slate-400">(Set up)</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">3</span>
                    Claim Revenue SURE{' '}
                    <span className="text-slate-400">(6-yr PAYE refund)</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="num text-slate-400">4</span>
                    LEO Priming / Enterprise Ireland
                  </li>
                </>
              )}
            </ol>
          </div>

          {grantEval.budgetCashflowRealityWarning ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              {grantEval.budgetCashflowRealityWarning}
            </div>
          ) : null}
        </aside>
      </div>
    );
  }

  /* =========================================================
     BLIND SPOTS SCREEN (idea.html step 7)
     ========================================================= */
  if (stepIndex === blindSpotsStepIdx) {
    const cards = mapSchemaBlindSpotsToFocusCards(liveBlindSpots, (item) => {
      const cat = (item.category || '').toUpperCase();
      if (cat.includes('TEAM') || cat.includes('EQUITY')) {
        return () => onStepChange(3);
      }
      if (cat.includes('BUDGET') || cat.includes('CASH') || cat.includes('RUNWAY')) {
        return () => onStepChange(3);
      }
      if (cat.includes('CUSTOMER') || cat.includes('PROBLEM')) {
        return () => onStepChange(1);
      }
      return () => onStepChange(4);
    });

    return (
      <BlindSpotTriageDeck
        cards={cards}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            void onSaveModuleA(next);
          }
        }}
        onParkQuestion={onParkQuestion}
        onContinueToBrief={async () => {
          await onSaveModuleA(bsDecisions);
          onStepChange(briefStepIdx);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  /* =========================================================
     BRIEF SCREEN (Matches vBrief in idea.html)
     ========================================================= */
  if (stepIndex === briefStepIdx) {
    const reviewedCount = Object.keys(bsDecisions).length;
    const briefData: ModuleABriefData = {
      planTitle: planTitle || 'My Startup Plan',
      founderName,
      industryCategory: plan.industryCategory || 'Startup',
      hqCountryCode: selectedCountry,
      exportPotential: plan.exportPotential || 'DOMESTIC_ONLY',
      brainDumpText,
      conceptCanvas,
      founderMotivation,
      teamAndBudget,
      founderRealityCheck,
      grantEligibilityCheck: isGrantsSupported ? effectiveGrantCheck : undefined,
      thingsToConsider: liveBlindSpots,
      openQuestions: plan.openQuestions || [],
      whiteLabelEnabled,
    };

    const handleCopy = async () => {
      const md = buildModuleAMarkdownBrief(briefData);
      await navigator.clipboard.writeText(md);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 1800);
    };

    const handleDownloadHtml = () => {
      const html = buildModuleAStandaloneHtmlDocument(briefData);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(planTitle || 'concept-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-concept-brief.html`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const checklistLabels = isGrantsSupported
      ? ['Raw idea', 'Concept', 'Ambition', 'Team', 'Reality check', 'Grants', 'Blind spots']
      : ['Raw idea', 'Concept', 'Ambition', 'Team', 'Reality check', 'Blind spots'];

    const stripEmoji = (s?: string) =>
      (s || '').replace(/^[^\w€£$0-9]+/, '').trim();

    const hoursLabel =
      founderMotivation.weeklyHoursAvailable === 'OTHER' &&
      founderMotivation.otherWeeklyHoursText?.trim()
        ? founderMotivation.otherWeeklyHoursText.trim()
        : stripEmoji(WEEKLY_HOURS_LABELS[founderMotivation.weeklyHoursAvailable]);

    const teamLabel =
      teamAndBudget.teamStructureType === 'OTHER' &&
      teamAndBudget.otherTeamStructureText?.trim()
        ? teamAndBudget.otherTeamStructureText.trim()
        : stripEmoji(TEAM_STRUCTURE_LABELS[teamAndBudget.teamStructureType]);

    const skillsLabel =
      teamAndBudget.skillCoverage === 'OTHER' &&
      teamAndBudget.otherSkillCoverageText?.trim()
        ? teamAndBudget.otherSkillCoverageText.trim()
        : stripEmoji(SKILL_COVERAGE_LABELS[teamAndBudget.skillCoverage]);

    const budgetLabel = stripEmoji(
      formatStartingBudgetBracket(
        teamAndBudget.startingBudgetBracket,
        grantEval.currency,
        teamAndBudget.otherStartingBudgetText || teamAndBudget.otherBudgetText
      )
    );

    const accessLabel =
      founderRealityCheck.industryConnection === 'OTHER' &&
      founderRealityCheck.otherIndustryConnectionText?.trim()
        ? founderRealityCheck.otherIndustryConnectionText.trim()
        : stripEmoji(
            INDUSTRY_CONNECTION_LABELS[founderRealityCheck.industryConnection]
          );

    const urgencyLabel =
      founderRealityCheck.personalIncomeUrgency === 'OTHER' &&
      founderRealityCheck.otherIncomeUrgencyText?.trim()
        ? founderRealityCheck.otherIncomeUrgencyText.trim()
        : stripEmoji(
            INCOME_URGENCY_LABELS[founderRealityCheck.personalIncomeUrgency]
          );

    const growthLabel =
      founderRealityCheck.growthTradeoff === 'OTHER' &&
      founderRealityCheck.otherGrowthTradeoffText?.trim()
        ? founderRealityCheck.otherGrowthTradeoffText.trim()
        : stripEmoji(
            GROWTH_TRADEOFF_LABELS[founderRealityCheck.growthTradeoff]
          );

    const dealbreakerTags = (founderRealityCheck.dealbreakers || [])
      .map((d) =>
        d === 'OTHER' && founderRealityCheck.otherDealbreakerText?.trim()
          ? founderRealityCheck.otherDealbreakerText.trim()
          : stripEmoji(DEALBREAKER_LABELS[d])
      )
      .filter(Boolean);

    const matchedGrantNames = [
      ...grantEval.qualifiesNowGrants,
      ...grantEval.unlockableNextGrants,
    ]
      .slice(0, 4)
      .map((g) => g.grantName);

    const briefRows: Array<[string, string]> = [
      ['Problem', conceptCanvas.coreProblem || '—'],
      ['Customer', conceptCanvas.targetCustomer || '—'],
      ['Why you', conceptCanvas.unfairAdvantage || '—'],
      ['Money', conceptCanvas.revenueAndGrantFit || '—'],
      [
        '12m goal',
        [founderMotivation.twelveMonthSuccessVision?.trim(), hoursLabel]
          .filter(Boolean)
          .join(' · ') || '—',
      ],
      [
        'Team',
        [teamLabel, budgetLabel, skillsLabel].filter(Boolean).join(' · ') || '—',
      ],
      [
        'Reality',
        [accessLabel, urgencyLabel, growthLabel].filter(Boolean).join(' · ') ||
          '—',
      ],
      ...(isGrantsSupported && matchedGrantNames.length > 0
        ? ([
            [
              'Grants',
              `${matchedGrantNames.join(', ')} (up to ${grantEval.totalCombinedPotentialFormatted} total potential)`,
            ],
          ] as Array<[string, string]>)
        : []),
    ];

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Startup concept &amp; readiness brief
            </div>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {planTitle || 'Untitled idea'}
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
              {conceptCanvas.proposedSolution || brainDumpText || '—'}
            </p>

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
              {dealbreakerTags.length > 0 ? (
                <div className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4 border-t border-slate-100 pt-4 text-sm">
                  <span className="font-medium text-slate-500">Won&apos;t do</span>
                  <div className="flex flex-wrap gap-1.5">
                    {dealbreakerTags.map((tag) => (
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
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {fit.total}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Founder fit</div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums truncate text-xl font-semibold text-slate-900">
                  {isGrantsSupported
                    ? grantEval.immediateQualifiedPoolFormatted
                    : budgetLabel}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {isGrantsSupported
                    ? `Grants now (${grantEval.totalCombinedPotentialFormatted} max)`
                    : 'Starting budget'}
                </div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-xl font-semibold text-slate-900">
                  {reviewedCount}/{liveBlindSpots.length}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Blind spots seen
                </div>
              </div>
            </div>
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title={
              <>
                Your idea is ready
                <br />
                to test
              </>
            }
            subtitle="Next, find out who will really buy it."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {checklistLabels.map((label, i) => {
              const isGrantRow = isGrantsSupported && i === 5;
              const isBsRow = i === checklistLabels.length - 1;
              const done = isGrantRow
                ? Boolean(grantEligibilityCheck?.lastCheckedAt)
                : isBsRow
                  ? reviewedCount >= liveBlindSpots.length
                  : i === 0
                    ? brainDumpText.trim().length >= 15
                    : true;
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
            })}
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
              onClick={() => void handleCopy()}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              {copiedToast ? 'Copied' : 'Copy'}
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToModuleB}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white transition hover:bg-emerald-800"
          >
            Start Market
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEPS 0–4: 18-PROMPT FOCUS ENGINE (Matches idea.html)
     ========================================================= */
  const wordCount = brainDumpText.trim()
    ? brainDumpText.trim().split(/\s+/).length
    : 0;

  const triggerConceptAiDrafts = async () => {
    const res = await onSynthesizeConceptWithAi();
    if (res) {
      setAiDrafts(res);
    }
  };

  const stepGroups: Array<{
    stepLabel: string;
    nextStepLabel: string;
    highlightForQ?: (q: number) => keyof SavedConceptCanvas | null;
    qs: Array<() => React.ReactNode>;
  }> = [
    /* 0. IDEA */
    {
      stepLabel: 'Idea',
      nextStepLabel: 'Concept',
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Tell us your idea
                  <br />
                  in your own words
                </>
              }
              subtitle="Messy is fine. We’ll tidy it up."
            />
            <FocusTextQuestion
              rows={6}
              value={brainDumpText}
              onChange={onChangeBrainDump}
              placeholder="What do you want to build, and for who?"
              disabled={isVaultReadonly}
            />
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400">
              <span>
                <span className="num">{wordCount}</span> words
              </span>
              {!isVaultReadonly ? (
                <button
                  type="button"
                  onClick={toggleSpeechDictation}
                  className={`flex items-center gap-1.5 font-medium transition ${
                    isListening
                      ? 'text-emerald-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5 animate-pulse" />
                      Stop speaking
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Speak instead
                    </>
                  )}
                </button>
              ) : null}
            </div>
            <FocusHelpChips
              why="Getting it all out first stops you editing too early."
              example="“A pay-as-you-throw pottery studio in Galway. People drop in after work and pay per session — no 6-week course.”"
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Step 1] Refine my raw idea description after talking to 3 potential customers."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title="What’s it called?"
              subtitle="You can change this any time."
            />
            <FocusTextQuestion
              rows={1}
              value={planTitle === 'My Startup Plan' ? '' : planTitle}
              onChange={(v) => void onChangePlanTitle(v || 'My Startup Plan')}
              placeholder="Business name"
              disabled={isVaultReadonly}
            />
            <p className="mt-4 text-sm text-slate-500">
              Live domain check on the right.
            </p>
            <FocusHelpChips
              why={`A matching ${selectedCountry === 'GB' ? '.co.uk' : '.ie'} domain and email look much more credible to customers and grant assessors.`}
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Step 1] Pick final business name and secure matching domain."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* 1. CONCEPT */
    {
      stepLabel: 'Concept',
      nextStepLabel: 'Ambition',
      highlightForQ: (q) =>
        (
          [
            'coreProblem',
            'targetCustomer',
            'proposedSolution',
            'unfairAdvantage',
            'revenueAndGrantFit',
          ] as Array<keyof SavedConceptCanvas>
        )[q] || null,
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What problem
                  <br />
                  are you solving?
                </>
              }
              subtitle="One sentence. Their problem, not your product."
            />
            <FocusTextQuestion
              rows={3}
              value={conceptCanvas.coreProblem}
              onChange={(val) =>
                onChangeConceptCanvas({ ...conceptCanvas, coreProblem: val })
              }
              placeholder="People struggle to…"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={conceptCanvas.coreProblem}
              draftText={aiDrafts.coreProblem}
              onUseDraft={(t) =>
                onChangeConceptCanvas({ ...conceptCanvas, coreProblem: t })
              }
              onGenerateWithAi={
                brainDumpText.trim().length > 10
                  ? triggerConceptAiDrafts
                  : undefined
              }
              isGeneratingAi={isSynthesizingAi}
              aiButtonLabel="Draft from my idea"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Assessors and customers pay for problems, not ideas."
              example="“Small cafés throw away 15% of fresh stock every week because date checks are done on paper.”"
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Concept] Quantify how much time or money our customer's problem costs them."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Who has this problem
                  <br />
                  most?
                </>
              }
              subtitle="Be specific. “Everyone” is no one."
            />
            <FocusTextQuestion
              rows={3}
              value={conceptCanvas.targetCustomer}
              onChange={(val) =>
                onChangeConceptCanvas({ ...conceptCanvas, targetCustomer: val })
              }
              placeholder="e.g. Busy parents in Cork, or independent dental clinics"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={conceptCanvas.targetCustomer}
              draftText={aiDrafts.targetCustomer}
              onUseDraft={(t) =>
                onChangeConceptCanvas({ ...conceptCanvas, targetCustomer: t })
              }
              onGenerateWithAi={
                brainDumpText.trim().length > 10
                  ? triggerConceptAiDrafts
                  : undefined
              }
              isGeneratingAi={isSynthesizingAi}
              aiButtonLabel="Draft from my idea"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="A narrow first customer is much easier to find and win."
              example="“Home cooks and wedding gift buyers in Dublin, plus independent artisan food shops.”"
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Concept] Decide which niche customer segment feels this pain most acutely."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="How will you solve it?" />
            <FocusTextQuestion
              rows={3}
              value={conceptCanvas.proposedSolution}
              onChange={(val) =>
                onChangeConceptCanvas({
                  ...conceptCanvas,
                  proposedSolution: val,
                })
              }
              placeholder="We help them by…"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={conceptCanvas.proposedSolution}
              draftText={aiDrafts.proposedSolution}
              onUseDraft={(t) =>
                onChangeConceptCanvas({ ...conceptCanvas, proposedSolution: t })
              }
              onGenerateWithAi={
                brainDumpText.trim().length > 10
                  ? triggerConceptAiDrafts
                  : undefined
              }
              isGeneratingAi={isSynthesizingAi}
              aiButtonLabel="Draft from my idea"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Describe what the customer actually gets and experiences, not how it is built behind the scenes."
              example="“Thick handcrafted Irish oak and walnut chopping boards finished in food-safe beeswax that last 20 years without warping.”"
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Concept] Simplify our 1-sentence solution pitch."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Why are you the one
                  <br />
                  to do this?
                </>
              }
            />
            <FocusTextQuestion
              rows={3}
              value={conceptCanvas.unfairAdvantage}
              onChange={(val) =>
                onChangeConceptCanvas({
                  ...conceptCanvas,
                  unfairAdvantage: val,
                })
              }
              placeholder="What do you have that others don’t?"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={conceptCanvas.unfairAdvantage}
              draftText={aiDrafts.unfairAdvantage}
              onUseDraft={(t) =>
                onChangeConceptCanvas({ ...conceptCanvas, unfairAdvantage: t })
              }
              onGenerateWithAi={
                brainDumpText.trim().length > 10
                  ? triggerConceptAiDrafts
                  : undefined
              }
              isGeneratingAi={isSynthesizingAi}
              aiButtonLabel="Draft from my idea"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Experience, contacts or lived know-how all count as an advantage."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Concept] Articulate our strongest founder advantage."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="How will it make money?" />
            <FocusTextQuestion
              rows={3}
              value={conceptCanvas.revenueAndGrantFit}
              onChange={(val) =>
                onChangeConceptCanvas({
                  ...conceptCanvas,
                  revenueAndGrantFit: val,
                })
              }
              placeholder="Who pays, and roughly how much?"
              disabled={isVaultReadonly}
            />
            <FocusDraftBox
              currentValue={conceptCanvas.revenueAndGrantFit}
              draftText={aiDrafts.revenueAndGrantFit}
              onUseDraft={(t) =>
                onChangeConceptCanvas({
                  ...conceptCanvas,
                  revenueAndGrantFit: t,
                })
              }
              onGenerateWithAi={
                brainDumpText.trim().length > 10
                  ? triggerConceptAiDrafts
                  : undefined
              }
              isGeneratingAi={isSynthesizingAi}
              aiButtonLabel="Draft from my idea"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Name who pays and roughly how much."
              onParkQuestion={onParkQuestion}
              parkQuestionText="[Module A Concept] Test initial price model with first customers."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* 2. AMBITION */
    {
      stepLabel: 'Ambition',
      nextStepLabel: 'Team',
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What do you want
                  <br />
                  this to give you?
                </>
              }
            />
            <FocusCards<FounderMotivationType>
              selected={founderMotivation.primaryMotivation}
              onSelect={(v: FounderMotivationType) =>
                onChangeMotivation({ ...founderMotivation, primaryMotivation: v })
              }
              otherValue={founderMotivation.otherMotivationText || ''}
              onOtherChange={(v) =>
                onChangeMotivation({
                  ...founderMotivation,
                  otherMotivationText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'LEAVE_JOB',
                  label: 'Be my own boss',
                  subtitle: 'Leave my 9-to-5',
                  icon: <Briefcase className="h-5 w-5" />,
                },
                {
                  value: 'SIDE_HUSTLE',
                  label: 'A side income',
                  subtitle: 'Alongside my job',
                  icon: <Moon className="h-5 w-5" />,
                },
                {
                  value: 'SAVE_THE_WORLD',
                  label: 'A mission',
                  subtitle: 'Something I care about',
                  icon: <Globe className="h-5 w-5" />,
                },
                {
                  value: 'SCALE_STARTUP',
                  label: 'Grow big',
                  subtitle: 'High-growth startup',
                  icon: <Rocket className="h-5 w-5" />,
                },
                {
                  value: 'BUILD_TO_SELL',
                  label: 'Build and sell',
                  subtitle: 'Exit one day',
                  icon: <Trophy className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  subtitle: 'Your own goal',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How many hours a week
                  <br />
                  can you give it?
                </>
              }
            />
            <FocusPills<FounderWeeklyHours>
              selected={founderMotivation.weeklyHoursAvailable}
              onSelect={(v: FounderWeeklyHours) =>
                onChangeMotivation({
                  ...founderMotivation,
                  weeklyHoursAvailable: v,
                })
              }
              otherValue={founderMotivation.otherWeeklyHoursText || ''}
              onOtherChange={(v) =>
                onChangeMotivation({
                  ...founderMotivation,
                  otherWeeklyHoursText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: '5_TO_10_HRS', label: '5–10 hrs' },
                { value: '15_TO_25_HRS', label: '15–25 hrs' },
                { value: '40_PLUS_HRS', label: '40+ hrs' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Priming grants and accelerator programmes usually look for founders working full time on the business."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What does success look like
                  <br />
                  in 12 months?
                </>
              }
            />
            <FocusTextQuestion
              rows={3}
              value={founderMotivation.twelveMonthSuccessVision}
              onChange={(v) =>
                onChangeMotivation({
                  ...founderMotivation,
                  twelveMonthSuccessVision: v,
                })
              }
              placeholder="In 12 months I want…"
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="A clear 12-month target makes every later number easier."
              example={`“${currencySym}4,000 a month and 100 paying customers.”`}
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* 3. TEAM */
    {
      stepLabel: 'Team',
      nextStepLabel: 'Reality',
      qs: [
        () => (
          <>
            <FocusHeading title="Who’s building this?" />
            <FocusCards<PlanTeamStructureType>
              selected={teamAndBudget.teamStructureType}
              onSelect={(v: PlanTeamStructureType) =>
                onChangeTeamAndBudget({ ...teamAndBudget, teamStructureType: v })
              }
              otherValue={teamAndBudget.otherTeamStructureText || ''}
              onOtherChange={(v) =>
                onChangeTeamAndBudget({
                  ...teamAndBudget,
                  otherTeamStructureText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'SOLO_FOUNDER',
                  label: 'Just me',
                  icon: <User className="h-5 w-5" />,
                },
                {
                  value: 'SOLO_PLUS_AI',
                  label: 'Me and AI',
                  subtitle: 'Solo with AI tools',
                  icon: <Bot className="h-5 w-5" />,
                },
                {
                  value: 'SEEKING_COFOUNDER',
                  label: 'Me, looking for a co-founder',
                  icon: <UserPlus className="h-5 w-5" />,
                },
                {
                  value: 'COFOUNDER_TEAM',
                  label: 'Two or more founders',
                  icon: <Users className="h-5 w-5" />,
                },
                {
                  value: 'SOLO_PLUS_CONTRACTORS',
                  label: 'Me plus freelancers',
                  icon: <Wrench className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Can your team build
                  <br />
                  version 1 yourselves?
                </>
              }
            />
            <FocusCards<TeamSkillCoverageType>
              selected={teamAndBudget.skillCoverage}
              onSelect={(v: TeamSkillCoverageType) =>
                onChangeTeamAndBudget({ ...teamAndBudget, skillCoverage: v })
              }
              otherValue={teamAndBudget.otherSkillCoverageText || ''}
              onOtherChange={(v) =>
                onChangeTeamAndBudget({
                  ...teamAndBudget,
                  otherSkillCoverageText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'BUILD_IN_HOUSE',
                  label: 'Yes, all of it',
                  icon: <CheckCircle2 className="h-5 w-5" />,
                },
                {
                  value: 'PARTIAL_SKILLS',
                  label: 'Mostly',
                  subtitle: 'Need help with some parts',
                  icon: <Puzzle className="h-5 w-5" />,
                },
                {
                  value: 'NEED_EXTERNAL_BUILDER',
                  label: 'We need a builder',
                  subtitle: 'Hire or partner',
                  icon: <Hammer className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How much can you put in
                  <br />
                  to get started?
                </>
              }
            />
            <FocusPills<StartingBudgetBracket>
              selected={teamAndBudget.startingBudgetBracket}
              onSelect={(v: StartingBudgetBracket) =>
                onChangeTeamAndBudget({
                  ...teamAndBudget,
                  startingBudgetBracket: v,
                })
              }
              otherValue={teamAndBudget.otherStartingBudgetText || ''}
              onOtherChange={(v) =>
                onChangeTeamAndBudget({
                  ...teamAndBudget,
                  otherStartingBudgetText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: 'ZERO_SWEAT_EQUITY', label: `${currencySym}0` },
                { value: 'UNDER_1K', label: `Under ${currencySym}1k` },
                {
                  value: '1K_TO_5K',
                  label: `${currencySym}1k–${currencySym}5k`,
                },
                {
                  value: '5K_TO_25K',
                  label: `${currencySym}5k–${currencySym}25k`,
                },
                { value: 'OVER_25K', label: `${currencySym}25k+` },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Most matching grants reimburse 50%–60% after you spend, so knowing your cash buffer protects you."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* 4. REALITY */
    {
      stepLabel: 'Reality',
      nextStepLabel: isGrantsSupported ? 'Grants' : 'Blind spots',
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How well do you know
                  <br />
                  this industry?
                </>
              }
            />
            <FocusCards<IndustryConnectionLevel>
              selected={founderRealityCheck.industryConnection}
              onSelect={(v: IndustryConnectionLevel) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  industryConnection: v,
                })
              }
              otherValue={founderRealityCheck.otherIndustryConnectionText || ''}
              onOtherChange={(v) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  otherIndustryConnectionText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'LIVED_IT_INSIDER',
                  label: 'Insider',
                  subtitle: 'I’ve lived the problem',
                  icon: <KeyRound className="h-5 w-5" />,
                },
                {
                  value: 'WARM_CONNECTIONS',
                  label: 'Warm contacts',
                  subtitle: 'Can message 5 buyers today',
                  icon: <Handshake className="h-5 w-5" />,
                },
                {
                  value: 'STARTING_COLD',
                  label: 'Starting cold',
                  subtitle: 'Spotted it from outside',
                  icon: <Compass className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  When do you need it
                  <br />
                  to pay you?
                </>
              }
            />
            <FocusPills<PersonalIncomeUrgency>
              selected={founderRealityCheck.personalIncomeUrgency}
              onSelect={(v: PersonalIncomeUrgency) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  personalIncomeUrgency: v,
                })
              }
              otherValue={founderRealityCheck.otherIncomeUrgencyText || ''}
              onOtherChange={(v) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  otherIncomeUrgencyText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: 'NO_RUSH_12M_PLUS', label: 'No rush (12+ months)' },
                { value: 'MEDIUM_6_TO_12M', label: '6–12 months' },
                { value: 'URGENT_1_TO_3M', label: '1–3 months' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="What won’t you do?" subtitle="Pick any." />
            <FocusPills<FounderDealbreakerType>
              multi
              selected={founderRealityCheck.dealbreakers || []}
              onSelect={(arr: FounderDealbreakerType[]) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  dealbreakers: arr,
                })
              }
              otherValue={founderRealityCheck.otherDealbreakerText || ''}
              onOtherChange={(v) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  otherDealbreakerText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: 'NO_BIG_TEAM', label: 'Manage a big team' },
                { value: 'NO_PHYSICAL_PREMISES', label: 'Run a premises' },
                { value: 'NO_COLD_SALES', label: 'Cold sales' },
                { value: 'NO_OUTSIDE_INVESTORS', label: 'Take investors' },
                { value: 'NO_WEEKEND_SUPPORT', label: 'Weekend emergencies' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Knowing your non-negotiables now saves a painful pivot later."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  How do you want to fund
                  <br />
                  and grow it?
                </>
              }
            />
            <FocusPills<GrowthTradeoffPreference>
              selected={founderRealityCheck.growthTradeoff}
              onSelect={(v: GrowthTradeoffPreference) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  growthTradeoff: v,
                })
              }
              otherValue={founderRealityCheck.otherGrowthTradeoffText || ''}
              onOtherChange={(v) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  otherGrowthTradeoffText: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: 'BOOTSTRAP_100_CONTROL', label: 'Customer sales only' },
                ...(isGrantCheckerSupportedForCountry(selectedCountry) &&
                plan.fundingTrackMode !== 'COMMERCIAL_ONLY'
                  ? [
                      {
                        value: 'NON_DILUTIVE_GRANTS' as const,
                        label: 'Sales plus grants',
                      },
                    ]
                  : []),
                {
                  value: 'SHARE_EQUITY_COFOUNDER',
                  label: 'Share with a co-founder',
                },
                { value: 'RAISE_INVESTMENT', label: 'Raise investment' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading title="What worries you most?" />
            <FocusPills<BiggestWorryPreset>
              selected={founderRealityCheck.biggestWorryPreset}
              onSelect={(v: BiggestWorryPreset) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  biggestWorryPreset: v,
                })
              }
              otherValue={founderRealityCheck.biggestWorryNotes || ''}
              onOtherChange={(v) =>
                onChangeRealityCheck({
                  ...founderRealityCheck,
                  biggestWorryNotes: v,
                })
              }
              disabled={isVaultReadonly}
              options={[
                { value: 'WILL_THEY_PAY', label: 'Will anyone pay?' },
                { value: 'FINDING_FIRST_10', label: 'Finding first customers' },
                { value: 'HOW_TO_BUILD', label: 'How to build it' },
                { value: 'COMPETITION_OR_AI', label: 'Competitors' },
                {
                  value: 'TIME_AND_ENERGY',
                  label: 'Running out of time or cash',
                },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="We use this to prioritize your blind-spot review."
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },
  ];

  const activeGroup = stepGroups[Math.min(stepIndex, stepGroups.length - 1)];
  const safeQ = Math.min(qIndex, activeGroup.qs.length - 1);
  const isLastQ = safeQ === activeGroup.qs.length - 1;
  const highlightKey = activeGroup.highlightForQ
    ? activeGroup.highlightForQ(safeQ)
    : null;

  return (
    <FocusSplitLayout
      stepLabel={activeGroup.stepLabel}
      questionIndex={safeQ}
      totalQuestions={activeGroup.qs.length}
      canGoBack={!(stepIndex === 0 && safeQ === 0)}
      nextLabel={!isLastQ ? 'Next' : `Next: ${activeGroup.nextStepLabel}`}
      isSaving={isSaving}
      onBack={() => {
        if (safeQ > 0) setQIndex(safeQ - 1);
        else if (stepIndex > 0) onStepChange(stepIndex - 1);
      }}
      onNext={async () => {
        if (!isLastQ) {
          setQIndex(safeQ + 1);
        } else {
          setIsSaving(true);
          try {
            await onSaveModuleA();
          } finally {
            setIsSaving(false);
          }
          onStepChange(stepIndex + 1);
        }
      }}
      leftContent={activeGroup.qs[safeQ]()}
      rightContent={renderConceptCard(highlightKey)}
      rightTitle="Your concept"
    />
  );
}
