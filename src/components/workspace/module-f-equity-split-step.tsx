'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  Lightbulb,
  Loader2,
  Plus,
  Save,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CUSTOM_FACTOR_ID,
  EQUITY_FACTORS,
  WEIGHT_LABELS,
  calculateEquitySplit,
  vestedAtMonth,
  type EquityCalculatorState,
  type EquityFactorDef,
} from '@/lib/equity/equity-split';
import type {
  EquitySplitFounderAllocation,
  EquitySplitStepData,
  OptionPoolPreset,
  PromoterProfilesStep1Data,
  RoleMatrixStep2Data,
  SurvivalBudgetStep3Data,
  VestingScheduleChoice,
} from '@/lib/auth/session-store';

const FOUNDER_COLORS = [
  { bar: 'bg-emerald-700', dot: 'bg-emerald-700' },
  { bar: 'bg-slate-900', dot: 'bg-slate-900' },
  { bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { bar: 'bg-slate-500', dot: 'bg-slate-500' },
  { bar: 'bg-emerald-300', dot: 'bg-emerald-300' },
];

const OPTION_POOL_OPTIONS: Array<{
  value: OptionPoolPreset;
  percent: number;
  label: string;
  tag?: string;
  desc: string;
}> = [
  {
    value: '0',
    percent: 0,
    label: '0% — No Pool',
    desc: 'All shares stay with founders. Only suits solo/lifestyle businesses not offering equity to hires.',
  },
  {
    value: '5',
    percent: 5,
    label: '5% — Lean / Advisors',
    desc: 'Covers 1–2 strategic advisors (0.5%–1% each) and a first key hire.',
  },
  {
    value: '10',
    percent: 10,
    label: '10% — Standard Startup Pool',
    tag: 'Recommended',
    desc: 'Industry standard for seed-stage IE/UK startups. Investors usually ask for a 10% option pool.',
  },
  {
    value: '15',
    percent: 15,
    label: '15% — Senior Tech / Deep-Tech',
    desc: 'Best if you plan to recruit a founding CTO, VP Sales, or multiple senior engineers with equity.',
  },
  {
    value: 'OTHER',
    percent: 12,
    label: 'Other %',
    desc: 'Enter your own custom future-hire option pool reserve (0%–30%).',
  },
];

const VESTING_OPTIONS: Array<{
  value: VestingScheduleChoice;
  label: string;
  tag?: string;
  desc: string;
}> = [
  {
    value: 'STANDARD_4YR_1YR_CLIFF',
    label: '4-Year Vesting + 1-Year Cliff',
    tag: 'Recommended',
    desc: '0% vests if someone leaves in Year 1; 25% vests at Month 12, then monthly over Years 2–4.',
  },
  {
    value: 'MILESTONE_TRANCHES',
    label: 'Milestone-Based Vesting',
    desc: 'Shares unlock upon hitting agreed milestones (MVP launch, first paying customers, going full-time).',
  },
  {
    value: 'NO_VESTING',
    label: 'No Vesting (Immediate Ownership)',
    desc: 'Not recommended for co-founders — a departing founder keeps all shares even if they leave after 3 months.',
  },
  {
    value: 'OTHER',
    label: 'Other Schedule',
    desc: 'Specify your own vesting period, cliff, or reverse-vesting terms.',
  },
];

/** Rounds founder fully-diluted shares so founders + optionPoolPercent sum to exactly 100.0%. */
export function computeFullyDilutedAllocations(
  dayOneList: Array<{ memberId: string; name: string; roleTitle?: string; dayOnePercent: number }>,
  optionPoolPercent: number
): EquitySplitFounderAllocation[] {
  const clampedPool = Math.max(0, Math.min(30, Math.round(optionPoolPercent * 10) / 10));
  const founderBudget = Math.max(0, 100 - clampedPool);
  if (dayOneList.length === 0) return [];

  const rawFd = dayOneList.map((f) => (f.dayOnePercent / 100) * founderBudget);
  const scaled = rawFd.map((v) => v * 10);
  const floors = scaled.map(Math.floor);
  let remaining = Math.round(founderBudget * 10) - floors.reduce((a, b) => a + b, 0);
  const order = scaled
    .map((v, i) => ({ i, rem: v - Math.floor(v) }))
    .sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < order.length && remaining > 0; k++, remaining--) {
    floors[order[k].i] += 1;
  }

  return dayOneList.map((f, i) => ({
    memberId: f.memberId,
    name: f.name,
    roleTitle: f.roleTitle,
    dayOnePercent: Math.round(f.dayOnePercent * 10) / 10,
    fullyDilutedPercent: floors[i] / 10,
  }));
}

/** Auto-seeds initial weights & scores from Steps 1–3 so founders don't start from blank sliders. */
export function buildAutoSeededEquitySplitData(params: {
  step1Data: PromoterProfilesStep1Data;
  step2Data: RoleMatrixStep2Data;
  step3Data: SurvivalBudgetStep3Data;
  existing?: EquitySplitStepData;
}): EquitySplitStepData {
  const { step1Data, step2Data, step3Data, existing } = params;
  const founders = getEligibleFounders(step1Data);

  const weights: Record<string, number> = {
    ...(existing?.weights || {}),
  };
  for (const f of [...EQUITY_FACTORS, { id: CUSTOM_FACTOR_ID, defaultWeight: 2 }]) {
    if (typeof weights[f.id] !== 'number') weights[f.id] = f.defaultWeight;
  }

  const scores: Record<string, Record<string, number>> = {};
  for (const f of [...EQUITY_FACTORS, { id: CUSTOM_FACTOR_ID, kind: 'RATING' as const }]) {
    scores[f.id] = {};
    for (const member of founders) {
      const existingVal = existing?.scores?.[f.id]?.[member.id];
      if (typeof existingVal === 'number' && Number.isFinite(existingVal)) {
        scores[f.id][member.id] = existingVal;
        continue;
      }

      if (f.id === 'time') {
        scores[f.id][member.id] =
          member.weeklyCommitment === 'FULL_TIME_40H_PLUS'
            ? 45
            : member.weeklyCommitment === 'PART_TIME_20_TO_30H'
              ? 25
              : member.weeklyCommitment === 'EVENING_WEEKEND_10_TO_15H'
                ? 12
                : 5;
      } else if (f.id === 'cash') {
        scores[f.id][member.id] = 0;
      } else if (f.id === 'build') {
        const ownsTechOrProduct = step2Data.hatAssignments.some(
          (h) =>
            h.primaryOwnerMemberId === member.id &&
            (h.hatKey === 'PRODUCT_TECH_BUILD' || h.hatKey === 'OPS_LEGAL_COMPLIANCE')
        );
        scores[f.id][member.id] = ownsTechOrProduct ? 8 : 4;
      } else if (f.id === 'sell') {
        const ownsSales = step2Data.hatAssignments.some(
          (h) =>
            h.primaryOwnerMemberId === member.id &&
            (h.hatKey === 'SALES_COMMERCIAL_BD' || h.hatKey === 'MARKETING_GROWTH')
        );
        scores[f.id][member.id] = ownsSales ? 8 : 4;
      } else if (f.id === 'lead') {
        const ownsCeo = step2Data.hatAssignments.some(
          (h) =>
            h.primaryOwnerMemberId === member.id &&
            (h.hatKey === 'VISION_FUNDRAISING' || h.hatKey === 'FINANCE_CASHFLOW_GRANTS')
        );
        scores[f.id][member.id] = ownsCeo ? 8 : 5;
      } else if (f.id === 'expertise') {
        const yrs = Number(member.priorIndustryExperienceYears) || 0;
        scores[f.id][member.id] = Math.min(10, Math.max(3, Math.round(3 + yrs * 0.7)));
      } else if (f.id === 'risk') {
        const budget = step3Data.founderBudgets.find((b) => b.memberId === member.id);
        const monthlyNeed = budget
          ? Math.max(
              0,
              (budget.housingAndUtilities || 0) +
                (budget.groceriesAndEssentials || 0) +
                (budget.transportAndCommute || 0) +
                (budget.debtAndLoanCommitments || 0) +
                (budget.dependentsAndFamily || 0) -
                (budget.incomeOffsetCushion || 0)
            )
          : 0;
        scores[f.id][member.id] = monthlyNeed >= 2500 ? 8 : monthlyNeed >= 1200 ? 6 : 5;
      } else {
        scores[f.id][member.id] = 5;
      }
    }
  }

  const optionPoolPreset: OptionPoolPreset = existing?.optionPoolPreset ?? '10';
  const optionPoolPercent =
    typeof existing?.optionPoolPercent === 'number'
      ? existing.optionPoolPercent
      : optionPoolPreset === 'OTHER'
        ? 12
        : Number(optionPoolPreset);

  return {
    weights,
    scores,
    customFactorEnabled: existing?.customFactorEnabled ?? false,
    customFactorLabel: existing?.customFactorLabel ?? '',
    optionPoolPreset,
    optionPoolPercent,
    vestingSchedule: existing?.vestingSchedule ?? 'STANDARD_4YR_1YR_CLIFF',
    customVestingText: existing?.customVestingText ?? '',
    allocations: existing?.allocations ?? [],
    equityRationaleNotes: existing?.equityRationaleNotes ?? '',
    lastSavedAt: existing?.lastSavedAt,
  };
}

export function getEligibleFounders(step1Data: PromoterProfilesStep1Data) {
  const promoters = step1Data.teamMembers.filter(
    (m) => m.roleClassification === 'FOUNDER_PROMOTER'
  );
  if (promoters.length > 0) return promoters;
  return step1Data.teamMembers.slice(0, 5);
}

export function getVestingScheduleLabel(data?: EquitySplitStepData): string {
  if (!data) return '4-Year Vesting + 1-Year Cliff';
  if (data.vestingSchedule === 'OTHER' && data.customVestingText?.trim()) {
    return data.customVestingText.trim();
  }
  const found = VESTING_OPTIONS.find((v) => v.value === data.vestingSchedule);
  return found?.label || '4-Year Vesting + 1-Year Cliff';
}

interface ModuleFEquitySplitStepProps {
  openStep: number | 'ALL';
  setOpenStep: (step: number | 'ALL') => void;
  isComplete: boolean;
  isVaultReadonly: boolean;
  isSaving: boolean;
  hqCountryCode: string;
  currencySymbol: string;
  step1Data: PromoterProfilesStep1Data;
  step2Data: RoleMatrixStep2Data;
  step3Data: SurvivalBudgetStep3Data;
  allocatedToHiresPercent: number;
  plannedEquityHiresCount: number;
  data: EquitySplitStepData;
  onChange: (next: EquitySplitStepData) => void;
  onSave: (nextData: EquitySplitStepData, advanceToStep6?: boolean) => Promise<void>;
}

export function ModuleFEquitySplitStep({
  openStep,
  setOpenStep,
  isComplete,
  isVaultReadonly,
  isSaving,
  hqCountryCode,
  currencySymbol,
  step1Data,
  step2Data,
  step3Data,
  allocatedToHiresPercent,
  plannedEquityHiresCount,
  data,
  onChange,
  onSave,
}: ModuleFEquitySplitStepProps) {
  const [showWhy, setShowWhy] = useState(false);
  const [showExample, setShowExample] = useState(false);
  const [openFactorHint, setOpenFactorHint] = useState<string | null>(null);

  const founders = useMemo(() => getEligibleFounders(step1Data), [step1Data]);
  const isSoloFounder = founders.length <= 1;
  const region: 'IE' | 'GB' | 'OTHER' =
    hqCountryCode === 'IE' ? 'IE' : hqCountryCode === 'GB' || hqCountryCode === 'UK' ? 'GB' : 'OTHER';

  const calcState: EquityCalculatorState = useMemo(
    () => ({
      founders: founders.map((m, i) => ({
        id: m.id,
        name: m.fullName?.trim() || `Founder ${i + 1}`,
      })),
      weights: data.weights,
      scores: data.scores,
      customFactorEnabled: data.customFactorEnabled,
      customFactorLabel: data.customFactorLabel,
      region,
      regionOther: region === 'OTHER' ? hqCountryCode : '',
    }),
    [founders, data.weights, data.scores, data.customFactorEnabled, data.customFactorLabel, region, hqCountryCode]
  );

  const calcResult = useMemo(() => {
    if (isSoloFounder) return null;
    return calculateEquitySplit(calcState);
  }, [isSoloFounder, calcState]);

  const allocations: EquitySplitFounderAllocation[] = useMemo(() => {
    if (founders.length === 0) return [];
    if (isSoloFounder) {
      const f = founders[0];
      return computeFullyDilutedAllocations(
        [
          {
            memberId: f.id,
            name: f.fullName?.trim() || 'Lead Founder',
            roleTitle: f.jobTitle?.trim() || 'Founder & CEO',
            dayOnePercent: 100,
          },
        ],
        data.optionPoolPercent
      );
    }
    const dayOneList = (calcResult?.founders || []).map((r) => {
      const m = founders.find((f) => f.id === r.founderId);
      return {
        memberId: r.founderId,
        name: r.name,
        roleTitle: m?.jobTitle?.trim() || 'Co-Founder',
        dayOnePercent: r.percent,
      };
    });
    return computeFullyDilutedAllocations(dayOneList, data.optionPoolPercent);
  }, [founders, isSoloFounder, calcResult, data.optionPoolPercent]);

  const remainingUnassignedPool = Math.round((data.optionPoolPercent - allocatedToHiresPercent) * 10) / 10;
  const isPoolOverAllocated = allocatedToHiresPercent > data.optionPoolPercent;

  const activeFactors: EquityFactorDef[] = useMemo(() => {
    if (!data.customFactorEnabled) return EQUITY_FACTORS;
    return [
      ...EQUITY_FACTORS,
      {
        id: CUSTOM_FACTOR_ID,
        label: data.customFactorLabel.trim() || 'Other contribution',
        kind: 'RATING',
        defaultWeight: 2,
        hint: 'Pre-existing IP, patents, premises, licences, or a key customer contract.',
      },
    ];
  }, [data.customFactorEnabled, data.customFactorLabel]);

  const handleAutoSeedFromSteps = () => {
    const fresh = buildAutoSeededEquitySplitData({
      step1Data,
      step2Data,
      step3Data,
      existing: {
        ...data,
        // Reset scores so Steps 1-3 cleanly recalculate them
        scores: {},
      },
    });
    onChange(fresh);
  };

  const handleSaveClick = async (advance: boolean) => {
    const payload: EquitySplitStepData = {
      ...data,
      allocations,
    };
    onChange(payload);
    await onSave(payload, advance);
  };

  const collapsedSummary = useMemo(() => {
    if (allocations.length === 0) {
      return 'Calculate founder equity split, vesting schedule & unassigned future-hire option pool';
    }
    const founderPart = allocations
      .map((a) => `${a.name.split(' ')[0]} ${a.fullyDilutedPercent.toFixed(1)}%`)
      .join(' · ');
    return `${founderPart} · ${data.optionPoolPercent}% Future Hire Pool · ${getVestingScheduleLabel(data)}`;
  }, [allocations, data]);

  // ─── COLLAPSED STATE ──────────────────────────────────────────────────────
  if (openStep !== 'ALL' && openStep !== 5) {
    return (
      <div
        id="mod-f-step-5"
        onClick={() => setOpenStep(5)}
        className="group scroll-mt-24 cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-emerald-300 hover:shadow-sm"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                isComplete ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              {isComplete ? <Check className="h-4 w-4" /> : '5'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                  Equity Split, Vesting &amp; Future Hire Pool
                </h2>
                {isComplete ? (
                  <Badge className="shrink-0 border-emerald-300 bg-emerald-100 text-[10px] font-medium text-emerald-800">
                    Complete
                  </Badge>
                ) : (
                  <Badge variant="outline" className="shrink-0 border-slate-300 text-[10px] font-medium text-slate-600">
                    In Progress
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500">{collapsedSummary}</p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 shrink-0 px-2.5 text-xs font-medium text-emerald-800 group-hover:bg-emerald-50"
          >
            {isComplete ? 'Edit Step' : 'Open Step'}
            <ChevronDown className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  // ─── EXPANDED STATE ───────────────────────────────────────────────────────
  return (
    <Card id="mod-f-step-5" className="scroll-mt-24 rounded-xl border border-slate-200 bg-white shadow-xs">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                isComplete ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              {isComplete ? <Check className="h-4 w-4" /> : '5'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base font-bold text-slate-900">
                  Equity Split, Vesting &amp; Future Hire Pool
                </CardTitle>
                <Badge className="shrink-0 border-emerald-300 bg-emerald-100 text-[10px] font-medium text-emerald-800">
                  Cap Table Ready
                </Badge>
              </div>
              <CardDescription className="mt-1 text-xs text-slate-600">
                Reserve an unassigned share pool for future hires first, then calculate a fair founder split and
                4-year vesting schedule. Saves directly into your Team Brief and Master Document.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setOpenStep(0)}
            className="text-xs text-slate-500 hover:bg-slate-100"
          >
            Collapse Step
            <ChevronUp className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Dedicated 4-Layer Support Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-2 pt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowWhy((p) => !p)}
            className="h-7 border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          >
            <HelpCircle className="mr-1 h-3.5 w-3.5" />
            Why Are We Asking This?
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowExample((p) => !p)}
            className="h-7 border-emerald-200 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
          >
            <Lightbulb className="mr-1 h-3.5 w-3.5" />
            Show Me an Example
          </Button>
          {!isSoloFounder && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isVaultReadonly}
              onClick={handleAutoSeedFromSteps}
              className="h-7 border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
            >
              <SlidersHorizontal className="mr-1 h-3.5 w-3.5 text-emerald-700" />
              Auto-Fill from Steps 1–4
            </Button>
          )}
        </div>

        {showWhy && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-semibold text-slate-900">
                  Why keep shares unassigned for future hires + lock vesting now?
                </p>
                <p>
                  Grant assessors (LEO, Enterprise Ireland, Innovate UK) and seed investors inspect your Cap Table
                  before funding. If founders split 100% with no future-hire option pool, hiring your first senior
                  engineer or advisor forces a messy renegotiation later.
                </p>
                <p>
                  <strong>How it works legally:</strong> On Day 1 at the{' '}
                  {region === 'GB' ? 'Companies House' : 'CRO'}, founders hold 100% of <em>issued</em> shares. In
                  your Shareholders&apos; Agreement, you reserve an <strong>Unallocated Option Pool (typically 10%)</strong>{' '}
                  for future hires—granted as tax-efficient share options ({region === 'GB' ? 'UK EMI' : 'IE KEEP / Unapproved Options'})
                  only as people join and vest.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWhy(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label="Close explanation"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {showExample && (
          <div className="mt-3 rounded-lg border border-emerald-100 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1 leading-relaxed">
                <p className="font-semibold">Example: 2-Founder SaaS Team with 10% Future Hire Pool</p>
                <p>
                  Aoife (full-time product &amp; tech, 45 hrs/wk) and Ciarán (part-time sales, 25 hrs/wk + €15k cash)
                  score a <strong>53.5% / 46.5%</strong> Day-1 founder split. Reserving a{' '}
                  <strong>10% Unassigned Option Pool</strong> gives a clean fully-diluted cap table:{' '}
                  <span className="font-mono font-semibold">Aoife 48.2% · Ciarán 41.8% · Future Hires 10.0%</span>,
                  all on 4-year vesting with a 1-year cliff.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExample(false)}
                className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Close example"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* ─── SECTION A: UNASSIGNED FUTURE HIRE OPTION POOL ─── */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  1. Reserve Unassigned Shares for Future Hires (Option Pool)
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Keep a slice of your fully-diluted cap table unassigned so you can attract key early hires and
                advisors without having to re-split founder equity later.
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-right">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Reserved Pool
              </div>
              <div className="font-mono text-lg font-bold tabular-nums text-emerald-800">
                {data.optionPoolPercent.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {OPTION_POOL_OPTIONS.map((opt) => {
              const selected = data.optionPoolPreset === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isVaultReadonly}
                  onClick={() =>
                    onChange({
                      ...data,
                      optionPoolPreset: opt.value,
                      optionPoolPercent:
                        opt.value === 'OTHER'
                          ? data.optionPoolPreset === 'OTHER'
                            ? data.optionPoolPercent
                            : 12
                          : opt.percent,
                    })
                  }
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-emerald-700 bg-white ring-1 ring-emerald-700'
                      : 'border-slate-200 bg-white/80 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                    {opt.tag && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800">
                        {opt.tag}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-500">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          {data.optionPoolPreset === 'OTHER' && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
              <label className="text-xs font-medium text-slate-700" htmlFor="custom-option-pool-pct">
                Custom Future Hire Pool (%):
              </label>
              <input
                id="custom-option-pool-pct"
                type="number"
                min={0}
                max={30}
                step={0.5}
                disabled={isVaultReadonly}
                value={data.optionPoolPercent}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(30, Number(e.target.value) || 0));
                  onChange({ ...data, optionPoolPercent: val });
                }}
                className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 font-mono text-base tabular-nums text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
              />
              <span className="text-xs text-slate-500">Typical range: 5% – 15% (capped at 30%).</span>
            </div>
          )}

          {/* Live cross-check with Step 6 Hiring Plan */}
          {(plannedEquityHiresCount > 0 || data.optionPoolPercent > 0) && (
            <div
              className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                isPoolOverAllocated
                  ? 'border-amber-300 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {isPoolOverAllocated ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                )}
                <span>
                  {isPoolOverAllocated ? (
                    <>
                      Your Step 6 Hiring Plan currently assigns{' '}
                      <strong className="font-mono tabular-nums">{allocatedToHiresPercent.toFixed(1)}%</strong> across{' '}
                      {plannedEquityHiresCount} hire(s), which exceeds your{' '}
                      <strong className="font-mono tabular-nums">{data.optionPoolPercent.toFixed(1)}%</strong> pool.
                      Increase the pool or trim role equity in Step 6.
                    </>
                  ) : (
                    <>
                      Step 6 Hiring Plan uses{' '}
                      <strong className="font-mono tabular-nums">{allocatedToHiresPercent.toFixed(1)}%</strong> of your{' '}
                      <strong className="font-mono tabular-nums">{data.optionPoolPercent.toFixed(1)}%</strong> pool —{' '}
                      <strong className="font-mono tabular-nums text-emerald-800">
                        {Math.max(0, remainingUnassignedPool).toFixed(1)}% remains unassigned
                      </strong>{' '}
                      for future hires.
                    </>
                  )}
                </span>
              </div>
              <span className="text-[11px] text-slate-500">
                {region === 'GB' ? 'UK EMI-eligible pool' : 'IE KEEP / ESOP pool'}
              </span>
            </div>
          )}
        </div>

        {/* ─── SECTION B: FOUNDER CONTRIBUTION CALCULATOR + LIVE CAP TABLE ─── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Contribution Sliders (or Solo Founder note) */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            {isSoloFounder ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Solo Founder Mode ({founders[0]?.fullName?.trim() || 'Lead Founder'})
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      You have 1 founder logged in Step 1, so you hold{' '}
                      <strong className="font-mono tabular-nums">100.0%</strong> of issued shares on Day 1.
                      {data.optionPoolPercent > 0 ? (
                        <>
                          {' '}
                          With your <strong className="font-mono tabular-nums">{data.optionPoolPercent.toFixed(1)}%</strong>{' '}
                          Future Hire Pool reserved, your fully-diluted stake is{' '}
                          <strong className="font-mono tabular-nums">
                            {(100 - data.optionPoolPercent).toFixed(1)}%
                          </strong>
                          .
                        </>
                      ) : (
                        <>
                          {' '}
                          If you plan to bring on a technical co-founder, early employee, or advisor for equity,
                          consider reserving a 5%–10% pool above.
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Add a co-founder in Step 1 at any time and the weighted multi-founder calculator will unlock here
                      automatically.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      2. Weigh Each Co-Founder&apos;s Contribution ({founders.length} Founders)
                    </h3>
                    <p className="text-xs text-slate-600">
                      Pre-seeded from Steps 1–3. Adjust weights and scores together—founders split the remaining{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {(100 - data.optionPoolPercent).toFixed(1)}%
                      </span>{' '}
                      after the Future Hire Pool.
                    </p>
                  </div>
                </div>

                {activeFactors.map((factor) => {
                  const weight = data.weights[factor.id] ?? 0;
                  const disabled = weight === 0;
                  return (
                    <div
                      key={factor.id}
                      className={`rounded-xl border border-slate-200 p-3.5 transition ${
                        disabled ? 'bg-slate-50/70' : 'bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {factor.id === CUSTOM_FACTOR_ID ? (
                            <input
                              type="text"
                              disabled={isVaultReadonly}
                              value={data.customFactorLabel}
                              onChange={(e) =>
                                onChange({ ...data, customFactorLabel: e.target.value.slice(0, 60) })
                              }
                              placeholder="Name your factor, e.g. Owns the patent"
                              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-600 sm:text-xs"
                            />
                          ) : (
                            <span className="text-xs font-bold text-slate-900">{factor.label}</span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFactorHint((prev) => (prev === factor.id ? null : factor.id))
                            }
                            aria-label={`Explain ${factor.label}`}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                          {factor.id === CUSTOM_FACTOR_ID && (
                            <button
                              type="button"
                              disabled={isVaultReadonly}
                              onClick={() => onChange({ ...data, customFactorEnabled: false })}
                              aria-label="Remove custom factor"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div
                          className="flex w-full flex-wrap gap-1 sm:w-auto"
                          role="radiogroup"
                          aria-label={`${factor.label} importance`}
                        >
                          {WEIGHT_LABELS.map((w) => (
                            <button
                              key={w.value}
                              type="button"
                              disabled={isVaultReadonly}
                              role="radio"
                              aria-checked={weight === w.value}
                              onClick={() =>
                                onChange({
                                  ...data,
                                  weights: { ...data.weights, [factor.id]: w.value },
                                })
                              }
                              className={`h-6 flex-1 rounded px-2 text-[10px] font-medium transition sm:flex-none ${
                                weight === w.value
                                  ? w.value === 0
                                    ? 'bg-slate-300 text-slate-800'
                                    : 'bg-emerald-700 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {w.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {openFactorHint === factor.id && (
                        <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                          {factor.hint}
                        </p>
                      )}

                      {!disabled && (
                        <div className="mt-3 space-y-2.5">
                          {founders.map((founder, idx) => {
                            const val = data.scores[factor.id]?.[founder.id] ?? 0;
                            const label = founder.fullName?.trim() || `Founder ${idx + 1}`;
                            return (
                              <div
                                key={founder.id}
                                className="grid grid-cols-1 gap-1 sm:grid-cols-[135px_1fr] sm:items-center sm:gap-3"
                              >
                                <div className="flex items-center gap-2 text-xs text-slate-700">
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${
                                      FOUNDER_COLORS[idx % FOUNDER_COLORS.length].dot
                                    }`}
                                  />
                                  <span className="truncate font-medium">{label}</span>
                                </div>
                                {factor.kind === 'CASH' ? (
                                  <div className="relative">
                                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                      {currencySymbol}
                                    </span>
                                    <input
                                      type="number"
                                      min={0}
                                      step={500}
                                      disabled={isVaultReadonly}
                                      value={val || ''}
                                      placeholder="0"
                                      onChange={(e) =>
                                        onChange({
                                          ...data,
                                          scores: {
                                            ...data.scores,
                                            [factor.id]: {
                                              ...(data.scores[factor.id] || {}),
                                              [founder.id]: Math.max(0, Number(e.target.value) || 0),
                                            },
                                          },
                                        })
                                      }
                                      className="h-8 w-full rounded-lg border border-slate-200 pl-6 pr-2.5 font-mono text-base tabular-nums outline-none focus:border-emerald-600 sm:text-xs"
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
                                        onChange({
                                          ...data,
                                          scores: {
                                            ...data.scores,
                                            [factor.id]: {
                                              ...(data.scores[factor.id] || {}),
                                              [founder.id]: Number(e.target.value),
                                            },
                                          },
                                        })
                                      }
                                      className="h-2 min-w-0 flex-1 cursor-pointer accent-emerald-700"
                                    />
                                    <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-slate-900">
                                      {factor.kind === 'HOURS' ? `${val} h/wk` : `${val}/10`}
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

                {!data.customFactorEnabled && (
                  <button
                    type="button"
                    disabled={isVaultReadonly}
                    onClick={() => onChange({ ...data, customFactorEnabled: true })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Other: add your own factor
                  </button>
                )}
              </div>
            )}

            {/* Vesting & Cliff selector */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {isSoloFounder ? '2.' : '3.'} Vesting &amp; Leaver Protection Schedule
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Protects the company if a founder or early hire leaves in Year 1.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {VESTING_OPTIONS.map((opt) => {
                  const selected = data.vestingSchedule === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() => onChange({ ...data, vestingSchedule: opt.value })}
                      className={`rounded-xl border p-3 text-left transition ${
                        selected
                          ? 'border-emerald-700 bg-emerald-50/40 ring-1 ring-emerald-700'
                          : 'border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                        {opt.tag && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800">
                            {opt.tag}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-600">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>

              {data.vestingSchedule === 'OTHER' && (
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={data.customVestingText || ''}
                  onChange={(e) => onChange({ ...data, customVestingText: e.target.value.slice(0, 140) })}
                  placeholder="Describe your custom vesting terms (e.g. 3-year vesting, 6-month cliff)"
                  className="mt-3 h-9 w-full rounded-lg border border-slate-200 px-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-xs"
                />
              )}
            </div>
          </div>

          {/* Right: Live Cap Table, Vesting Table & Insights */}
          <div className="min-w-0 space-y-4 lg:col-span-5">
            {/* Dark Sovereign Cap Table Summary Card */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <Scale className="h-4 w-4 text-emerald-400" />
                  Fully-Diluted Cap Table
                </div>
                <span className="rounded border border-slate-700 px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-300">
                  100.0% Total
                </span>
              </div>

              {/* Stacked bar */}
              <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700">
                {allocations.map((a, idx) => (
                  <div
                    key={a.memberId}
                    className={`${FOUNDER_COLORS[idx % FOUNDER_COLORS.length].bar} h-full transition-all duration-300`}
                    style={{ width: `${a.fullyDilutedPercent}%` }}
                  />
                ))}
                {data.optionPoolPercent > 0 && (
                  <div
                    className="h-full bg-amber-400/90 transition-all duration-300"
                    style={{ width: `${data.optionPoolPercent}%` }}
                  />
                )}
              </div>

              {/* Table: Day-1 vs Fully Diluted */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[260px] text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-1.5 pr-2 text-left font-medium">Holder</th>
                      <th className="py-1.5 px-2 text-right font-medium">Day 1 Issued</th>
                      <th className="py-1.5 pl-2 text-right font-medium text-emerald-400">Fully Diluted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {allocations.map((a, idx) => (
                      <tr key={a.memberId}>
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/40 ${
                                FOUNDER_COLORS[idx % FOUNDER_COLORS.length].dot
                              }`}
                            />
                            <span className="truncate font-medium text-slate-100">{a.name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-400">
                          {a.dayOnePercent.toFixed(1)}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-sm font-semibold tabular-nums text-white">
                          {a.fullyDilutedPercent.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
                          <span className="truncate font-medium text-amber-200">
                            Future Hire Pool (Unassigned)
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500">—</td>
                      <td className="py-2 pl-2 text-right font-mono text-sm font-semibold tabular-nums text-amber-300">
                        {data.optionPoolPercent.toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                <strong className="text-slate-200">Day 1 Issued</strong> is what you file at{' '}
                {region === 'GB' ? 'Companies House' : 'CRO'}.{' '}
                <strong className="text-emerald-300">Fully Diluted</strong> reflects ownership once your{' '}
                {data.optionPoolPercent.toFixed(1)}% Future Hire Pool is granted.
              </p>
            </div>

            {/* 4-Year Vesting Preview */}
            {data.vestingSchedule === 'STANDARD_4YR_1YR_CLIFF' && allocations.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h4 className="text-xs font-bold text-slate-900">
                  4-Year Vesting Preview (1-Year Cliff · Fully Diluted)
                </h4>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[300px] text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-[11px] text-slate-500">
                        <th className="py-1.5 pr-2 font-medium">Founder</th>
                        <th className="py-1.5 px-2 text-right font-medium">11 mo</th>
                        <th className="py-1.5 px-2 text-right font-medium">Yr 1</th>
                        <th className="py-1.5 px-2 text-right font-medium">Yr 2</th>
                        <th className="py-1.5 pl-2 text-right font-medium">Yr 4</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {allocations.map((a) => (
                        <tr key={a.memberId}>
                          <td className="max-w-[110px] truncate py-1.5 pr-2 font-medium text-slate-800">
                            {a.name}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-400">0.0%</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                            {vestedAtMonth(a.fullyDilutedPercent, 12).toFixed(1)}%
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                            {vestedAtMonth(a.fullyDilutedPercent, 24).toFixed(1)}%
                          </td>
                          <td className="py-1.5 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {a.fullyDilutedPercent.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Dynamic Insights / Blind-Spot Checks */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="text-xs font-bold text-slate-900">Cap Table &amp; Governance Checks</h4>
              <div className="mt-2.5 space-y-2.5">
                {data.optionPoolPercent === 0 && (
                  <div className="flex gap-2 text-xs">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <p className="text-slate-700">
                      <strong>0% Future Hire Pool:</strong> If you plan to attract a senior engineer, commercial
                      lead, or advisor with sweat equity in Step 6, reserve 5%–10% now so founders don&apos;t have to
                      renegotiate dilution later.
                    </p>
                  </div>
                )}
                {data.vestingSchedule === 'NO_VESTING' && !isSoloFounder && (
                  <div className="flex gap-2 text-xs">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <p className="text-slate-700">
                      <strong>No Vesting Selected:</strong> Investors and grant assessors view unvested co-founder
                      equity as a major &ldquo;dead equity&rdquo; risk. Standard protection is 4-year vesting with a
                      1-year cliff.
                    </p>
                  </div>
                )}
                {(calcResult?.insights || []).slice(0, 3).map((ins) => {
                  const Icon =
                    ins.tone === 'warn' ? AlertTriangle : ins.tone === 'good' ? CheckCircle2 : Info;
                  const cls =
                    ins.tone === 'warn'
                      ? 'text-amber-600'
                      : ins.tone === 'good'
                        ? 'text-emerald-700'
                        : 'text-slate-500';
                  return (
                    <div key={ins.title} className="flex gap-2 text-xs">
                      <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cls}`} />
                      <p className="text-slate-700">
                        <strong>{ins.title}:</strong> {ins.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional Rationale Notes for Shareholders Agreement */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <label
                htmlFor="equity-rationale-notes"
                className="block text-xs font-bold text-slate-900"
              >
                Shareholders&apos; Agreement &amp; Cap Table Notes (Optional)
              </label>
              <textarea
                id="equity-rationale-notes"
                rows={3}
                disabled={isVaultReadonly}
                value={data.equityRationaleNotes || ''}
                onChange={(e) => onChange({ ...data, equityRationaleNotes: e.target.value })}
                placeholder="e.g. Cash injected by Ciarán (€15k) treated as a director's loan; 10% KEEP option pool reserved for Y1–Y2 tech hires."
                className="mt-2 w-full rounded-lg border border-slate-200 p-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-xs"
              />
            </div>
          </div>
        </div>

        {/* ─── BOTTOM STEP TOOLBAR ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-[11px] text-slate-500">
            Saving updates each founder&apos;s equity % across Module F, the Team Brief &amp; Master Document.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSaving || isVaultReadonly}
              onClick={() => handleSaveClick(false)}
              className="border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
              Save Equity Split
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving || isVaultReadonly}
              onClick={() => handleSaveClick(true)}
              className="bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Save &amp; Continue to Step 6 (Hiring Plan)
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
