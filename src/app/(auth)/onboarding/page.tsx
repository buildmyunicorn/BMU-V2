'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { GlobalFeedbackButton } from '@/components/feedback/global-feedback-dialog';
import {
  loadBmuSession,
  saveBmuSession,
  completeFounderOnboarding,
  type FounderStage,
  type TeamStructure,
  type IndustryCategory,
} from '@/lib/auth/session-store';
import {
  completeOnboardingAction,
  getCurrentCloudSessionAction,
} from '@/app/actions/auth';
import {
  getCountryRulePack,
  getGrantsForCountry,
  type SupportedCountryCode,
} from '@/lib/localization';
import type { StartupHat } from '@/db/schema';

const FOUNDER_STAGES: Array<{
  id: FounderStage;
  label: string;
  desc: string;
}> = [
  {
    id: 'IDEA_EXPLORER',
    label: 'Exploring a new idea',
    desc: 'Structuring the concept and checking if it has legs',
  },
  {
    id: 'BUILDING_MVP',
    label: 'Building V1 / side-project',
    desc: 'Validating with early customers before scaling full-time',
  },
  {
    id: 'LAUNCHED_SEEKING_FUNDING',
    label: 'Preparing for grants or investors',
    desc: 'Building a bank-, grant-, or investor-ready plan',
  },
  {
    id: 'ACCELERATOR_COHORT',
    label: 'Accelerator / LEO / university cohort',
    desc: 'Completing structured validation as part of a program',
  },
];

const TEAM_OPTIONS: Array<{ id: TeamStructure; label: string }> = [
  { id: 'SOLO', label: 'Solo founder' },
  { id: 'CO_FOUNDERS', label: 'With co-founders' },
  { id: 'LOOKING_FOR_COFOUNDER', label: 'Seeking co-founder' },
];

const STARTUP_HATS_OPTIONS: Array<{ id: StartupHat; label: string }> = [
  { id: 'PRODUCT_TECH', label: 'Product & build' },
  { id: 'SALES', label: 'Sales & commercial' },
  { id: 'MARKETING', label: 'Marketing & growth' },
  { id: 'OPERATIONS_ADMIN', label: 'Operations & domain' },
  { id: 'VISION_INVESTOR', label: 'Vision & strategy' },
  { id: 'FINANCE_BOOKS', label: 'Finance & numbers' },
];

const INDUSTRY_OPTIONS: IndustryCategory[] = [
  'B2B SaaS / AI App',
  'Consumer App / Marketplace',
  'E-Commerce / Physical Product / Food & Drink',
  'Service / Agency / Consulting',
  'Hardware / MedTech / DeepTech',
  'Brick & Mortar / Hospitality / Local Business',
];

const COUNTRY_TILES: Array<{
  code: SupportedCountryCode;
  flag: string;
  name: string;
  currencyLabel: string;
  defaultCity: string;
}> = [
  {
    code: 'IE',
    flag: '🇮🇪',
    name: 'Ireland',
    currencyLabel: 'EUR (€)',
    defaultCity: 'Dublin',
  },
  {
    code: 'GB',
    flag: '🇬🇧',
    name: 'United Kingdom',
    currencyLabel: 'GBP (£)',
    defaultCity: 'London',
  },
  {
    code: 'US',
    flag: '🇺🇸',
    name: 'United States',
    currencyLabel: 'USD ($)',
    defaultCity: 'Austin, TX',
  },
  {
    code: 'EU',
    flag: '🇪🇺',
    name: 'European Union',
    currencyLabel: 'EUR (€)',
    defaultCity: 'Amsterdam',
  },
  {
    code: 'AU',
    flag: '🇦🇺',
    name: 'Australia',
    currencyLabel: 'AUD ($)',
    defaultCity: 'Sydney',
  },
  {
    code: 'CA',
    flag: '🇨🇦',
    name: 'Canada',
    currencyLabel: 'CAD ($)',
    defaultCity: 'Toronto',
  },
  {
    code: 'ROW',
    flag: '🌍',
    name: 'Global / Other',
    currencyLabel: 'USD ($)',
    defaultCity: 'Global',
  },
];

const WIZARD_STEPS = [
  { num: 1, label: '01 You' },
  { num: 2, label: '02 Location' },
  { num: 3, label: '03 Sector' },
  { num: 4, label: '04 Launch' },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [founderName, setFounderName] = useState('Founder');

  // Step 1: About the Founder
  const [founderStage, setFounderStage] =
    useState<FounderStage>('IDEA_EXPLORER');
  const [isOtherStage, setIsOtherStage] = useState(false);
  const [otherStageText, setOtherStageText] = useState('');

  const [teamStructure, setTeamStructure] = useState<TeamStructure>('SOLO');
  const [isOtherTeam, setIsOtherTeam] = useState(false);
  const [otherTeamText, setOtherTeamText] = useState('');

  const [primaryHat, setPrimaryHat] = useState<StartupHat>('PRODUCT_TECH');
  const [isOtherHat, setIsOtherHat] = useState(false);
  const [otherHatText, setOtherHatText] = useState('');

  // Step 2: Location & Jurisdiction
  const [hqCountryCode, setHqCountryCode] =
    useState<SupportedCountryCode>('IE');
  const [regionOrCounty, setRegionOrCounty] = useState('Dublin');
  const [cityDirty, setCityDirty] = useState(false);
  const [fundingTrackMode, setFundingTrackMode] = useState<
    'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY'
  >('GRANT_AND_INVESTOR');

  // Step 3: Sector & Scope
  const [industryCategory, setIndustryCategory] =
    useState<IndustryCategory>('B2B SaaS / AI App');
  const [isOtherIndustry, setIsOtherIndustry] = useState(false);
  const [otherIndustryText, setOtherIndustryText] = useState('');

  const [exportPotential, setExportPotential] = useState<
    'DOMESTIC_ONLY' | 'EXPORTING_INTERNATIONALLY'
  >('EXPORTING_INTERNATIONALLY');
  const [isOtherExport, setIsOtherExport] = useState(false);
  const [otherExportText, setOtherExportText] = useState('');

  // Step 4: Plan Title & Summary
  const [planTitle, setPlanTitle] = useState('');
  const [oneLinerSummary, setOneLinerSummary] = useState('');
  const [hasExistingWorkspace, setHasExistingWorkspace] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isGrantRegion = hqCountryCode === 'IE' || hqCountryCode === 'GB';
  const effectiveTrackMode: 'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY' =
    isGrantRegion ? fundingTrackMode : 'COMMERCIAL_ONLY';

  useEffect(() => {
    const session = loadBmuSession();
    if (session?.user?.name) {
      setFounderName(session.user.name);
      if (session.user.founderStage) {
        setFounderStage(session.user.founderStage);
        setHasExistingWorkspace(session.plans.length > 0);
      }
      if (session.user.teamStructure) {
        setTeamStructure(session.user.teamStructure);
      }
      if (session.user.primaryHat) {
        setPrimaryHat(session.user.primaryHat);
      }
      if (session.user.regionOrCounty) {
        setRegionOrCounty(session.user.regionOrCounty);
      }
    } else {
      getCurrentCloudSessionAction()
        .then((res) => {
          if (res.authenticated && res.session) {
            saveBmuSession(res.session);
            if (res.session.user.name) {
              setFounderName(res.session.user.name);
            }
            if (res.session.user.founderStage) {
              setFounderStage(res.session.user.founderStage);
              setHasExistingWorkspace(res.session.plans.length > 0);
            }
            if (res.session.user.teamStructure) {
              setTeamStructure(res.session.user.teamStructure);
            }
            if (res.session.user.primaryHat) {
              setPrimaryHat(res.session.user.primaryHat);
            }
          }
        })
        .catch(() => {});
    }

    if (typeof window !== 'undefined') {
      const cookieMatch = document.cookie.match(/(?:^|;\s*)spf_region=([^;]+)/);
      const savedRegion = (
        cookieMatch?.[1] ||
        window.localStorage.getItem('spf_region') ||
        ''
      )
        .trim()
        .toUpperCase();

      const match = COUNTRY_TILES.find((c) => c.code === savedRegion);
      if (match) {
        setHqCountryCode(match.code);
        setRegionOrCounty(match.defaultCity);
      }
    }
  }, []);

  const countryPack = getCountryRulePack(hqCountryCode);
  const countryGrants = getGrantsForCountry(hqCountryCode);
  const activeCountryTile =
    COUNTRY_TILES.find((c) => c.code === hqCountryCode) || COUNTRY_TILES[0];

  function handleSelectCountry(code: SupportedCountryCode) {
    setHqCountryCode(code);
    if (!cityDirty) {
      const tile = COUNTRY_TILES.find((c) => c.code === code);
      if (tile) {
        setRegionOrCounty(tile.defaultCity);
      }
    }
  }

  async function handleCompleteOnboarding(e: React.FormEvent) {
    e.preventDefault();
    if (step < 4) {
      setStep((prev) => Math.min(4, prev + 1) as 1 | 2 | 3 | 4);
      return;
    }

    setIsSubmitting(true);

    const firstWordName = founderName.trim().split(/\s+/)[0];
    const defaultPlanTitle =
      firstWordName && firstWordName.toLowerCase() !== 'founder'
        ? `${firstWordName}'s Startup Plan`
        : 'My First Startup Plan';

    const customNotes: string[] = [];
    if (isOtherStage && otherStageText.trim()) {
      customNotes.push(`Stage: ${otherStageText.trim()}`);
    }
    if (isOtherTeam && otherTeamText.trim()) {
      customNotes.push(`Team setup: ${otherTeamText.trim()}`);
    }
    if (isOtherHat && otherHatText.trim()) {
      customNotes.push(`Primary strength: ${otherHatText.trim()}`);
    }
    if (isOtherExport && otherExportText.trim()) {
      customNotes.push(`Market scope: ${otherExportText.trim()}`);
    }

    const baseOneLiner = oneLinerSummary.trim();
    const combinedSummary =
      customNotes.length > 0
        ? baseOneLiner
          ? `${baseOneLiner} (${customNotes.join(' • ')})`
          : customNotes.join(' • ')
        : baseOneLiner;

    const resolvedIndustry: IndustryCategory =
      isOtherIndustry && otherIndustryText.trim()
        ? (otherIndustryText.trim() as IndustryCategory)
        : industryCategory;

    const payload = {
      founderStage,
      teamStructure,
      primaryHat,
      regionOrCounty: regionOrCounty.trim() || activeCountryTile.defaultCity,
      planTitle: planTitle.trim() || defaultPlanTitle,
      oneLinerSummary: combinedSummary,
      hqCountryCode,
      industryCategory: resolvedIndustry,
      exportPotential,
      fundingTrackMode: effectiveTrackMode,
    };

    let nextPlanId = '';
    try {
      const result = await completeOnboardingAction(payload);
      if (result.session) {
        saveBmuSession(result.session);
        nextPlanId = result.session.activePlanId || '';
      } else {
        const localSess = completeFounderOnboarding(payload);
        nextPlanId = localSess.activePlanId || '';
      }
    } catch {
      const localSess = completeFounderOnboarding(payload);
      nextPlanId = localSess.activePlanId || '';
    }

    const planQuery = nextPlanId ? `planId=${encodeURIComponent(nextPlanId)}&` : '';
    router.push(`/workspace?${planQuery}module=MOD_A_IDEATION&step=1&welcome=true`);
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F6] text-slate-900">
      {/* Top Minimal Utility Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-10">
        <BrandLogo variant="full" size="sm" theme="light" href="/" />
        <div className="flex items-center gap-2.5">
          {hasExistingWorkspace && (
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to workspace</span>
            </Link>
          )}
          <span className="rounded-full border border-[#E8EAE8] bg-white px-3 py-1 font-mono text-[11px] font-medium tabular-nums text-slate-600">
            {activeCountryTile.flag} {countryPack.countryName} ·{' '}
            {countryPack.defaultCurrency}
          </span>
          <GlobalFeedbackButton variant="header-pill" userName={founderName} />
        </div>
      </header>

      {/* Main Centered 4-Step Progressive Wizard */}
      <main className="mx-auto flex w-full max-w-[580px] flex-1 flex-col justify-center px-4 py-6">
        {/* Clickable 4-Step Progress Strip */}
        <nav aria-label="Setup steps" className="mb-4 grid grid-cols-4 gap-2">
          {WIZARD_STEPS.map((s) => {
            const isDone = step > s.num;
            const isCurrent = step === s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className="group text-left focus:outline-none"
              >
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    isDone || isCurrent
                      ? 'bg-emerald-700'
                      : 'bg-slate-200 group-hover:bg-slate-300'
                  }`}
                />
                <div
                  className={`mt-1.5 text-[11px] transition-colors ${
                    isCurrent
                      ? 'font-semibold text-slate-900'
                      : isDone
                        ? 'font-medium text-emerald-700'
                        : 'font-medium text-slate-400 group-hover:text-slate-600'
                  }`}
                >
                  {s.label}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Step Card */}
        <form
          onSubmit={handleCompleteOnboarding}
          className="rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7"
        >
          {/* =============================================================== */}
          {/* STEP 1: ABOUT YOU AS A FOUNDER                                  */}
          {/* =============================================================== */}
          {step === 1 && (
            <div>
              <div className="mb-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Step 01 of 04
                </div>
                <h1 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900">
                  Welcome, {founderName} — tell us about you.
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Tailors your coaching examples and pre-fills your Day-1
                  founder roles across your plan.
                </p>
              </div>

              <div className="space-y-5">
                {/* 1. Stage */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-800">
                    1. Where are you right now?
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {FOUNDER_STAGES.map((stage) => {
                      const active = !isOtherStage && founderStage === stage.id;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => {
                            setIsOtherStage(false);
                            setFounderStage(stage.id);
                          }}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                              : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900">
                            {stage.label}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                            {stage.desc}
                          </div>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setIsOtherStage(true)}
                      className={`rounded-xl border p-3 text-left transition sm:col-span-2 ${
                        isOtherStage
                          ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                          : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Other / custom stage
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Pivoting an existing business, spin-out, or custom path
                      </div>
                    </button>
                  </div>
                  {isOtherStage && (
                    <input
                      type="text"
                      value={otherStageText}
                      onChange={(e) => setOtherStageText(e.target.value)}
                      placeholder="Briefly describe where you are right now..."
                      className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>

                {/* 2. Team Structure */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-800">
                    2. Are you building solo or with co-founders?
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {TEAM_OPTIONS.map((t) => {
                      const active = !isOtherTeam && teamStructure === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setIsOtherTeam(false);
                            setTeamStructure(t.id);
                          }}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setIsOtherTeam(true)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        isOtherTeam
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                      }`}
                    >
                      Other
                    </button>
                  </div>
                  {isOtherTeam && (
                    <input
                      type="text"
                      value={otherTeamText}
                      onChange={(e) => setOtherTeamText(e.target.value)}
                      placeholder="e.g. Studio spin-out, fractional CTO, family partnership..."
                      className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>

                {/* 3. Primary Strength */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-800">
                    3. Your #1 strength{' '}
                    <span className="font-normal text-slate-400">
                      (pre-fills Module F Hats)
                    </span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTUP_HATS_OPTIONS.map((hat) => {
                      const active = !isOtherHat && primaryHat === hat.id;
                      return (
                        <button
                          key={hat.id}
                          type="button"
                          onClick={() => {
                            setIsOtherHat(false);
                            setPrimaryHat(hat.id);
                          }}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                          }`}
                        >
                          {hat.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setIsOtherHat(true)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        isOtherHat
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                      }`}
                    >
                      Other
                    </button>
                  </div>
                  {isOtherHat && (
                    <input
                      type="text"
                      value={otherHatText}
                      onChange={(e) => setOtherHatText(e.target.value)}
                      placeholder="e.g. Clinical research, craft production, community building..."
                      className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 2: LOCATION & JURISDICTION                                 */}
          {/* =============================================================== */}
          {step === 2 && (
            <div>
              <div className="mb-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Step 02 of 04
                </div>
                <h1 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900">
                  Where is this business based?
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Sets your base currency, tax &amp; hiring benchmarks, and
                  country grant eligibility rules.
                </p>
              </div>

              <div className="space-y-5">
                {/* Country Tiles */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Home country &amp; base currency
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {COUNTRY_TILES.map((c) => {
                      const active = hqCountryCode === c.code;
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => handleSelectCountry(c.code)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                              : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                          }`}
                        >
                          <div className="text-lg leading-none">{c.flag}</div>
                          <div className="mt-1.5 truncate text-xs font-semibold text-slate-900">
                            {c.name}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {c.currencyLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* City / Region */}
                <div>
                  <label
                    htmlFor="onb-city"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    {isGrantRegion
                      ? 'City / county / region (for local LEO or Growth Hub matching)'
                      : 'City / state / region'}
                  </label>
                  <input
                    id="onb-city"
                    type="text"
                    value={regionOrCounty}
                    onChange={(e) => {
                      setCityDirty(true);
                      setRegionOrCounty(e.target.value);
                    }}
                    placeholder="e.g. Dublin, Galway, London, Austin"
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-sm"
                  />
                </div>

                {/* Planning Track Mode (IE & GB) */}
                {isGrantRegion && (
                  <div>
                    <label className="mb-2 block text-xs font-medium text-slate-700">
                      Planning track ({countryPack.countryName})
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFundingTrackMode('GRANT_AND_INVESTOR')
                        }
                        className={`rounded-xl border p-3 text-left text-xs transition ${
                          fundingTrackMode === 'GRANT_AND_INVESTOR'
                            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                            : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <div className="font-semibold text-slate-900">
                          Grants, Loans &amp; Investors
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                          Includes{' '}
                          {hqCountryCode === 'IE'
                            ? 'LEO, Enterprise Ireland & EII'
                            : 'Start Up Loans, Innovate UK & SEIS/EIS'}{' '}
                          matching and official forms.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFundingTrackMode('COMMERCIAL_ONLY')}
                        className={`rounded-xl border p-3 text-left text-xs transition ${
                          fundingTrackMode === 'COMMERCIAL_ONLY'
                            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                            : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <div className="font-semibold text-slate-900">
                          Commercial / Self-Funded Only
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                          Skips grant rules and forms; focuses purely on
                          customers, pricing &amp; cashflow.
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Country Defaults Confirmation Strip */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-3 text-xs text-emerald-950">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>{countryPack.countryName} defaults loaded</span>
                    </span>
                    <span className="font-mono text-[11px] font-medium tabular-nums text-emerald-800">
                      {countryPack.defaultCurrency} · {countryPack.taxName}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-emerald-900/80">
                    {effectiveTrackMode === 'GRANT_AND_INVESTOR' ? (
                      <>
                        Grant Radar ready:{' '}
                        <strong className="font-semibold">
                          {countryGrants.length} {countryPack.countryName}{' '}
                          programs
                        </strong>{' '}
                        ({countryGrants[0]?.grantName ?? 'National R&D'}) plus
                        local hiring &amp; tax rules in Module J.
                      </>
                    ) : (
                      <>
                        Commercial &amp; Self-Funded mode active: focused on
                        customers, unit economics, and cashflow in{' '}
                        {countryPack.defaultCurrency}.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 3: SECTOR & MARKET SCOPE                                   */}
          {/* =============================================================== */}
          {step === 3 && (
            <div>
              <div className="mb-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Step 03 of 04
                </div>
                <h1 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900">
                  What sector and market scope?
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Tailors industry benchmarks across Product, Pricing, and
                  Finance.
                </p>
              </div>

              <div className="space-y-5">
                {/* Industry */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Industry / business model
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {INDUSTRY_OPTIONS.map((ind) => {
                      const active =
                        !isOtherIndustry && industryCategory === ind;
                      return (
                        <button
                          key={ind}
                          type="button"
                          onClick={() => {
                            setIsOtherIndustry(false);
                            setIndustryCategory(ind);
                          }}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                          }`}
                        >
                          {ind}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setIsOtherIndustry(true)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition sm:col-span-2 ${
                        isOtherIndustry
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                      }`}
                    >
                      Other / hybrid sector
                    </button>
                  </div>
                  {isOtherIndustry && (
                    <input
                      type="text"
                      value={otherIndustryText}
                      onChange={(e) => setOtherIndustryText(e.target.value)}
                      placeholder="Describe your industry or hybrid model (e.g. AgriTech + Hardware)..."
                      className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>

                {/* Target Customer Geography */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Where will your customers live?
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsOtherExport(false);
                        setExportPotential('DOMESTIC_ONLY');
                      }}
                      className={`rounded-xl border p-3 text-left text-xs transition ${
                        !isOtherExport && exportPotential === 'DOMESTIC_ONLY'
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">
                        Domestic only
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        Serving customers inside {countryPack.countryName}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsOtherExport(false);
                        setExportPotential('EXPORTING_INTERNATIONALLY');
                      }}
                      className={`rounded-xl border p-3 text-left text-xs transition ${
                        !isOtherExport &&
                        exportPotential === 'EXPORTING_INTERNATIONALLY'
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">
                        International potential
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        {effectiveTrackMode === 'GRANT_AND_INVESTOR'
                          ? 'Selling cross-border (unlocks export grants)'
                          : 'Selling across multiple countries or online markets'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsOtherExport(true)}
                      className={`rounded-xl border p-3 text-left text-xs transition ${
                        isOtherExport
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">
                        Other / phased
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        Local in Year 1, expanding internationally in Year 2+
                      </div>
                    </button>
                  </div>

                  {isOtherExport && (
                    <input
                      type="text"
                      value={otherExportText}
                      onChange={(e) => setOtherExportText(e.target.value)}
                      placeholder="e.g. Pilot in Ireland for 6 months, then expand to UK and EU..."
                      className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 4: PLAN TITLE & LAUNCH                                     */}
          {/* =============================================================== */}
          {step === 4 && (
            <div>
              <div className="mb-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Step 04 of 04
                </div>
                <h1 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900">
                  Give your plan a working title.
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  A rough codename is fine — you can rename or create additional
                  plans anytime.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="onb-plan-title"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Working title or codename
                  </label>
                  <input
                    id="onb-plan-title"
                    type="text"
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    placeholder="e.g. West Cork Oat Co., Studio Pulse, or Project Sunrise"
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-one-liner"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Optional 1-sentence summary{' '}
                    <span className="font-normal text-slate-400">
                      (or leave blank to brainstorm in Module A)
                    </span>
                  </label>
                  <textarea
                    id="onb-one-liner"
                    rows={2}
                    value={oneLinerSummary}
                    onChange={(e) => setOneLinerSummary(e.target.value)}
                    placeholder="e.g. Simple shift-swap & compliance scheduling for independent care homes."
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-sm"
                  />
                </div>

                {/* Compact Ready-to-Launch Summary Card */}
                <div className="rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-3.5 text-xs">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Workspace Configuration Summary
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-slate-400">Location: </span>
                      <strong className="font-medium text-slate-900">
                        {regionOrCounty || activeCountryTile.defaultCity},{' '}
                        {countryPack.countryName}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Currency: </span>
                      <strong className="font-mono font-medium text-slate-900">
                        {countryPack.defaultCurrency}
                      </strong>
                    </div>
                    <div className="truncate">
                      <span className="text-slate-400">Sector: </span>
                      <strong className="font-medium text-slate-900">
                        {isOtherIndustry && otherIndustryText.trim()
                          ? otherIndustryText.trim()
                          : industryCategory}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Track: </span>
                      <strong className="font-medium text-emerald-800">
                        {effectiveTrackMode === 'GRANT_AND_INVESTOR'
                          ? 'Grants & Investors'
                          : 'Commercial Only'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="mt-6 flex items-center justify-between border-t border-[#E8EAE8] pt-4">
            {step > 1 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-[#F6F7F6] disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                Takes ~60 seconds
              </span>
            )}

            {step < 4 ? (
              <button
                key="onboarding-continue-btn"
                type="button"
                onClick={(ev) => {
                  ev.preventDefault();
                  setStep((prev) => Math.min(4, prev + 1) as 1 | 2 | 3 | 4);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                key="onboarding-launch-submit-btn"
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Launching workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Launch workspace (Module A)</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </main>

      {/* Quiet Trust Footer */}
      <footer className="px-6 py-4 text-center text-[11px] text-slate-400">
        Click any step bar above to jump back · All settings remain editable in
        Plan Settings
      </footer>
    </div>
  );
}
