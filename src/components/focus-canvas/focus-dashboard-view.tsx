'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  FileCheck2,
  FileText,
  GitCompare,
  Landmark,
  LayoutGrid,
  Lock,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  Receipt,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import type { ModuleCode, EntitlementSnapshot } from '@/lib/entitlements';
import { canAccessModule } from '@/lib/entitlements';
import {
  FOCUS_MODULES_CONFIG,
  FOCUS_STAGES,
  type FocusActionAlert,
} from './focus-shell';
import { FocusRing } from './focus-primitives';

export interface FocusActivityItem {
  id: string;
  icon: 'survey' | 'pricing' | 'grant' | 'team' | 'plan';
  label: string;
  whenLabel: string;
}

export interface FocusDashboardViewProps {
  founderName: string;
  planTitle: string;
  hqCountryCode: string;
  currencyCode: string;
  isGrantsEnabled: boolean;
  entitlement: EntitlementSnapshot;
  isNewFounderMode: boolean;

  // Progress & Next Step
  overallReadyPercent: number;
  recommendedModuleCode: ModuleCode;
  moduleProgressMap: Record<ModuleCode, number>;

  // Pipeline Metrics
  modulesStartedCount: number;
  masterDocSyncedCount: number;
  masterDocTotalCount: number;
  businessPlanSectionsWritten: number;
  businessPlanSectionsTotal: number;
  grantReadinessPercent: number;
  grantAgencyShortLabel: string;

  // Tool KPIs
  surveyResponsesCount: number;
  surveyDeltaSubtext?: string;
  breakevenLabel: string;
  qualifiedGrantsFormatted: string;
  matchedGrantsCount: number;
  launchpadDoneCount: number;
  supplierQuotesLabel: string;
  openQuestionsCount: number;

  // Right Column
  actionAlerts: FocusActionAlert[];
  recentActivity: FocusActivityItem[];
  collaboratorInitials: string[];
  seatsUsed: number;
  maxSeats: number;

  // Callbacks
  onSelectModule: (code: ModuleCode, step?: number) => void;
  onOpenMasterDocument: () => void;
  onOpenBusinessPlanStudio: () => void;
  onOpenGrantCenter?: () => void;
  onOpenTeamCanvas?: () => void;
  onOpenParkedQuestions: () => void;
  onAskStartup: (prompt: string) => void;
  onInviteCofounder: () => void;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

function getNextStepQuestionAndTime(
  code: ModuleCode,
  planTitle: string
): { headline: string; label: string; minutes: number } {
  const name = planTitle && planTitle !== 'My Startup Plan' ? planTitle : 'your idea';
  switch (code) {
    case 'MOD_A_IDEATION':
      return {
        headline: `What problem does ${name} solve first?`,
        label: 'Idea',
        minutes: 5,
      };
    case 'MOD_B_MARKET':
      return {
        headline: `Who buys from ${name} in month one?`,
        label: 'Market',
        minutes: 4,
      };
    case 'MOD_C_SURVEYS_FEEDBACK':
      return {
        headline: `Will real people pay for ${name}?`,
        label: 'Surveys',
        minutes: 4,
      };
    case 'MOD_D_PRODUCT_BUILD':
      return {
        headline: `What actually goes into ${name} version 1?`,
        label: 'Product',
        minutes: 5,
      };
    case 'MOD_F_COFOUNDER_TEAM':
      return {
        headline: `Who wears the hats and builds ${name}?`,
        label: 'Team',
        minutes: 5,
      };
    case 'MOD_E_OPERATIONS':
      return {
        headline: `How does ${name} deliver every order day-to-day?`,
        label: 'Operations',
        minutes: 5,
      };
    case 'MOD_H_REVENUE':
      return {
        headline: `When does ${name} start making money?`,
        label: 'Pricing',
        minutes: 4,
      };
    case 'MOD_L_BUSINESS_PLAN':
      return {
        headline: `Is ${name} ready to send to assessors?`,
        label: 'Business plan',
        minutes: 5,
      };
    default: {
      const meta = FOCUS_MODULES_CONFIG.find((m) => m.code === code);
      return {
        headline: `Ready for the next step on ${name}?`,
        label: meta?.label || 'Workspace',
        minutes: 4,
      };
    }
  }
}

export function FocusDashboardView({
  founderName,
  planTitle,
  isGrantsEnabled,
  entitlement,
  isNewFounderMode,
  overallReadyPercent,
  recommendedModuleCode,
  moduleProgressMap,
  modulesStartedCount,
  masterDocSyncedCount,
  masterDocTotalCount,
  businessPlanSectionsWritten,
  businessPlanSectionsTotal,
  grantReadinessPercent,
  grantAgencyShortLabel,
  surveyResponsesCount,
  surveyDeltaSubtext,
  breakevenLabel,
  qualifiedGrantsFormatted,
  matchedGrantsCount,
  launchpadDoneCount,
  supplierQuotesLabel,
  openQuestionsCount,
  actionAlerts,
  recentActivity,
  collaboratorInitials,
  seatsUsed,
  maxSeats,
  onSelectModule,
  onOpenMasterDocument,
  onOpenBusinessPlanStudio,
  onOpenGrantCenter,
  onOpenTeamCanvas,
  onOpenParkedQuestions,
  onAskStartup,
  onInviteCofounder,
}: FocusDashboardViewProps) {
  const [askInput, setAskInput] = useState('');
  const [showModulePicker, setShowModulePicker] = useState(false);

  const firstName = (founderName || 'Founder').trim().split(/\s+/)[0] || 'Founder';
  const visibleModules = FOCUS_MODULES_CONFIG.filter(
    (m) => isGrantsEnabled || m.code !== 'MOD_K_GRANTS_FUNDING'
  );

  const doneModulesCount = visibleModules.filter(
    (m) => (moduleProgressMap[m.code] || 0) >= 100
  ).length;
  const nextInfo = getNextStepQuestionAndTime(recommendedModuleCode, planTitle);

  const handleSelectDashboardModule = (code: ModuleCode, step?: number) => {
    if (code === 'MOD_L_BUSINESS_PLAN') {
      const access = canAccessModule(entitlement, 'MOD_L_BUSINESS_PLAN');
      if (access.allowed) {
        onOpenBusinessPlanStudio();
        return;
      }
    }
    onSelectModule(code, step);
  };

  const renderJourney = (newFounder: boolean) => (
    <section className="rounded-2xl border border-line bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold text-slate-900">Your journey</h2>
        <span className="text-sm text-slate-500">
          {newFounder ? (
            'Start with Idea'
          ) : (
            <>
              <span className="num">{doneModulesCount}</span> of{' '}
              <span className="num">12</span> done
            </>
          )}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {FOCUS_STAGES.map((st) => {
          const mods = visibleModules.filter((m) => m.stage === st);
          const avg = newFounder
            ? 0
            : Math.round(
                mods.reduce((a, m) => a + (moduleProgressMap[m.code] || 0), 0) /
                  Math.max(1, mods.length)
              );

          return (
            <div key={st}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900">{st}</span>
                <span className="num text-xs text-slate-400">{avg}%</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-surface">
                <div
                  className="h-1.5 rounded-full bg-emerald-700 transition-all"
                  style={{ width: `${avg}%` }}
                />
              </div>

              <div className="mt-4 space-y-1">
                {mods.map((m) => {
                  const p = newFounder
                    ? m.code === 'MOD_A_IDEATION'
                      ? Math.max(10, moduleProgressMap[m.code] || 0)
                      : 0
                    : moduleProgressMap[m.code] || 0;
                  const isActive = newFounder
                    ? m.code === 'MOD_A_IDEATION'
                    : m.code === recommendedModuleCode;
                  const access = canAccessModule(entitlement, m.code);
                  const IconComp = m.icon;

                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => handleSelectDashboardModule(m.code)}
                      className={`flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-surface ${
                        isActive ? 'bg-emerald-50' : ''
                      }`}
                    >
                      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                        {p >= 100 && access.allowed ? (
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-white">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <>
                            <FocusRing percent={p} size={32} />
                            <IconComp
                              className={`h-3.5 w-3.5 ${
                                p > 0 || isActive
                                  ? 'text-slate-700'
                                  : 'text-slate-300'
                              }`}
                            />
                          </>
                        )}
                      </span>
                      <span
                        className={`flex-1 truncate text-sm ${
                          p > 0 || isActive ? 'text-slate-800' : 'text-slate-400'
                        } ${isActive ? 'font-semibold' : ''}`}
                      >
                        {m.label}
                      </span>
                      {!access.allowed ? (
                        <Lock className="h-3 w-3 shrink-0 text-slate-300" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  /* =========================================================
     NEW FOUNDER VIEW (Matches vNew() in index.html)
     ========================================================= */
  if (isNewFounderMode) {
    const unlocks = [
      { icon: FileCheck2, label: 'A one-page concept brief' },
      {
        icon: Landmark,
        label: isGrantsEnabled
          ? 'Grants you qualify for'
          : 'Market & competitor proof',
      },
      { icon: MessageSquare, label: 'A survey to test demand' },
      {
        icon: FileText,
        label: isGrantsEnabled
          ? 'A grant-ready business plan'
          : 'A bank & investor business plan',
      },
    ];

    return (
      <div className="min-h-full bg-surface">
        <div className="mx-auto max-w-[1080px] space-y-6 px-4 pb-24 pt-8 sm:px-8 sm:pt-10">
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
            <div className="flex flex-col rounded-2xl bg-slate-900 p-8 text-white sm:p-10">
              <div className="text-sm text-emerald-300">
                Welcome, {firstName} · about 5 min
              </div>
              <h1 className="mt-4 text-[30px] font-semibold leading-tight tracking-tight sm:text-[36px]">
                Tell us your idea.
                <br />
                Messy is fine.
              </h1>
              <p className="mt-3 max-w-md text-[15px] text-slate-300">
                We&apos;ll turn it into a clear plan, one question at a time.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectModule('MOD_A_IDEATION', 0)}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  Start
                  <ArrowRight className="h-4 w-4" />
                </button>
                {onOpenTeamCanvas ? (
                  <button
                    type="button"
                    onClick={onOpenTeamCanvas}
                    className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-white/10"
                  >
                    <LayoutGrid className="h-4 w-4 text-emerald-300" />
                    <span>Brainstorm on Team Canvas</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="text-sm font-medium text-slate-900">
                What you&apos;ll get
              </div>
              <div className="mt-5 space-y-4">
                {unlocks.map((u, i) => {
                  const IconComp = u.icon;
                  return (
                    <div key={u.label} className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          i === 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-surface text-slate-400'
                        }`}
                      >
                        <IconComp className="h-4 w-4" />
                      </span>
                      <span
                        className={`text-sm ${
                          i === 0 ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {u.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 rounded-xl bg-surface p-4 text-xs text-slate-500">
                The first module is free. No card needed.
              </div>
            </div>
          </section>

          {renderJourney(true)}
        </div>
      </div>
    );
  }

  /* =========================================================
     RETURNING FOUNDER VIEW (Matches vReturning() in index.html)
     ========================================================= */
  const pipeline = [
    {
      icon: LayoutGrid,
      name: 'Workspace',
      value: `${modulesStartedCount} of 12`,
      desc: 'modules started',
      onClick: () => onSelectModule(recommendedModuleCode),
    },
    {
      icon: BookOpen,
      name: 'Master document',
      value: `${masterDocSyncedCount} / ${masterDocTotalCount}`,
      desc: 'chapters synced',
      onClick: onOpenMasterDocument,
    },
    {
      icon: FileText,
      name: 'Business plan',
      value: `${businessPlanSectionsWritten} / ${businessPlanSectionsTotal}`,
      desc: 'sections written',
      onClick: () => handleSelectDashboardModule('MOD_L_BUSINESS_PLAN'),
    },
    ...(isGrantsEnabled && onOpenGrantCenter
      ? [
          {
            icon: Landmark,
            name: 'Grant application',
            value: `${grantReadinessPercent}%`,
            desc: `ready for ${grantAgencyShortLabel}`,
            onClick: onOpenGrantCenter,
          },
        ]
      : []),
  ];

  const tools = [
    ...(onOpenTeamCanvas
      ? [
          {
            icon: LayoutGrid,
            value: 'Live Wall',
            label: 'Team Canvas',
            sub: 'Share link & sticky notes',
            onClick: onOpenTeamCanvas,
          },
        ]
      : []),
    {
      icon: MessageSquare,
      value: String(surveyResponsesCount),
      label: 'Survey answers',
      sub: surveyDeltaSubtext || '',
      onClick: () => onSelectModule('MOD_C_SURVEYS_FEEDBACK', 4),
    },
    {
      icon: TrendingUp,
      value: breakevenLabel,
      label: 'Breakeven',
      sub: '',
      onClick: () => onSelectModule('MOD_H_REVENUE', 2),
    },
    {
      icon: Landmark,
      value: isGrantsEnabled ? qualifiedGrantsFormatted : 'Commercial',
      label: isGrantsEnabled ? 'Grants found' : 'Funding track',
      sub: isGrantsEnabled ? `${matchedGrantsCount} matches` : 'Bootstrapped / Investor',
      onClick: () =>
        isGrantsEnabled
          ? onSelectModule('MOD_K_GRANTS_FUNDING', 0)
          : onSelectModule('MOD_J_FINANCE', 0),
    },
    {
      icon: Building2,
      value: `${launchpadDoneCount} / 6`,
      label: 'Set up',
      sub: '',
      onClick: () => onSelectModule('MOD_G_LAUNCHPAD'),
    },
    {
      icon: Receipt,
      value: supplierQuotesLabel,
      label: 'Supplier quotes',
      sub: '',
      onClick: () => onSelectModule('MOD_D_PRODUCT_BUILD', 3),
    },
    {
      icon: Bookmark,
      value: String(openQuestionsCount),
      label: 'Parked questions',
      sub: '',
      onClick: onOpenParkedQuestions,
    },
  ];

  const circumference = 2 * Math.PI * 20;
  const ringOffset = (
    circumference *
    (1 - Math.max(0, Math.min(100, overallReadyPercent)) / 100)
  ).toFixed(1);

  return (
    <div className="min-h-full bg-surface">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-4 pb-24 pt-6 sm:px-8 sm:pt-8 xl:grid-cols-[1fr_360px]">
        {/* LEFT MAIN COLUMN */}
        <div className="space-y-6">
          {/* 1. Next Step Hero */}
          <section className="flex flex-col items-stretch gap-6 rounded-2xl bg-slate-900 p-6 text-white sm:flex-row sm:p-8">
            <div className="flex flex-1 flex-col">
              <div className="text-sm text-slate-400">
                {getGreeting()}, {firstName} · next up, about {nextInfo.minutes} min
              </div>
              <h1 className="mt-3 text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">
                {nextInfo.headline}
              </h1>
              <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
                <button
                  type="button"
                  onClick={() => handleSelectDashboardModule(recommendedModuleCode)}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  Continue {nextInfo.label}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowModulePicker((v) => !v)}
                  className="rounded-xl px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10"
                >
                  Pick something else
                </button>
              </div>
              {showModulePicker ? (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/10 pt-4">
                  {visibleModules.map((m) => (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => handleSelectDashboardModule(m.code)}
                      className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/20"
                    >
                      {m.letter} · {m.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex w-full flex-col items-center justify-center rounded-2xl bg-white/5 py-5 sm:w-48 sm:py-0">
              <div className="relative h-28 w-28">
                <svg
                  viewBox="0 0 48 48"
                  className="absolute inset-0 -rotate-90"
                >
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    fill="none"
                    stroke="rgba(255,255,255,.12)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={circumference.toFixed(1)}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="num text-2xl font-semibold">
                    {overallReadyPercent}%
                  </span>
                </div>
              </div>
              <div className="mt-3 text-sm text-slate-300">Plan ready</div>
            </div>
          </section>

          {/* 2. Journey */}
          {renderJourney(false)}

          {/* 3. Outputs Pipeline */}
          <section className="rounded-2xl border border-line bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                From answers to application
              </h2>
              <span className="text-sm text-slate-500">
                Everything flows left to right
              </span>
            </div>

            <div className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:gap-0">
              {pipeline.map((item, i) => {
                const IconComp = item.icon;
                return (
                  <React.Fragment key={item.name}>
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="group flex-1 rounded-2xl border border-line p-5 text-left transition hover:border-emerald-300"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-slate-500 transition group-hover:bg-emerald-50 group-hover:text-emerald-700">
                        <IconComp className="h-5 w-5" />
                      </div>
                      <div className="mt-4 text-sm font-medium text-slate-900">
                        {item.name}
                      </div>
                      <div className="num mt-1 text-2xl font-semibold text-slate-900">
                        {item.value}
                      </div>
                      <div className="text-xs text-slate-500">{item.desc}</div>
                    </button>
                    {i < pipeline.length - 1 ? (
                      <div className="hidden w-8 shrink-0 items-center justify-center text-slate-300 md:flex">
                        <ChevronRight className="h-5 w-5" />
                      </div>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </div>
          </section>

          {/* 4. Tools (One Number Each) */}
          <section>
            <h2 className="mb-3 px-1 text-base font-semibold text-slate-900">
              Tools
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((t) => {
                const IconComp = t.icon;
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={t.onClick}
                    className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-5 text-left transition hover:border-emerald-300"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-slate-500 transition group-hover:bg-emerald-50 group-hover:text-emerald-700">
                      <IconComp className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="num truncate text-xl font-semibold text-slate-900">
                        {t.value}
                      </div>
                      <div className="truncate text-sm text-slate-500">
                        {t.label}
                      </div>
                      <div
                        className={`truncate text-xs ${
                          t.sub ? 'text-emerald-700' : 'text-transparent'
                        }`}
                      >
                        {t.sub || '·'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT TRIAGE COLUMN ("Needs You") */}
        <aside className="space-y-6">
          {/* Ask about your startup */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <MessageCircle className="h-4 w-4 text-slate-400" />
              Ask about your startup
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!askInput.trim()) return;
                onAskStartup(askInput.trim());
                setAskInput('');
              }}
            >
              <input
                type="text"
                value={askInput}
                onChange={(e) => setAskInput(e.target.value)}
                placeholder="What’s my breakeven month?"
                className="mt-3 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base outline-none transition focus:border-emerald-600 focus:bg-white sm:text-sm"
              />
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {(isGrantsEnabled
                ? [`Am I ready for ${grantAgencyShortLabel}?`, 'Biggest risk?', 'What’s missing?']
                : ['Are we investor-ready?', 'Biggest risk?', 'What’s missing?']
              ).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onAskStartup(q)}
                  className="rounded-full border border-line px-3 py-1.5 text-xs text-slate-600 transition hover:bg-surface"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>

          {/* Needs you */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-medium text-slate-900">Needs you</h2>
              <span className="num text-xs text-slate-400">
                {actionAlerts.length}
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {actionAlerts.length === 0 ? (
                <div className="rounded-xl bg-surface p-4 text-xs text-slate-500">
                  No urgent blockers right now. Keep moving through your next module.
                </div>
              ) : (
                actionAlerts.map((al, idx) => (
                  <div
                    key={al.id}
                    className={`rounded-xl p-4 ${
                      al.tone === 'amber' ? 'bg-amber-50' : 'bg-surface'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 text-sm font-medium ${
                        al.tone === 'amber' ? 'text-amber-900' : 'text-slate-900'
                      }`}
                    >
                      {idx === 0 && al.tone === 'amber' ? (
                        <CalendarClock className="h-4 w-4 shrink-0" />
                      ) : al.id.includes('quote') ? (
                        <Receipt className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <GitCompare className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span>{al.title}</span>
                    </div>
                    <div
                      className={`mt-1 text-xs ${
                        al.tone === 'amber' ? 'text-amber-800' : 'text-slate-500'
                      }`}
                    >
                      {al.subtitle}
                    </div>
                    <button
                      type="button"
                      onClick={al.onAction}
                      className={`mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-medium ${
                        al.tone === 'amber' ? 'text-amber-900' : 'text-slate-800'
                      }`}
                    >
                      {al.ctaLabel}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Recent */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-sm font-medium text-slate-900">Recent</h2>
            <div className="mt-4 space-y-3 text-sm">
              {recentActivity.map((ev) => (
                <div key={ev.id} className="flex items-center gap-3">
                  {ev.icon === 'survey' ? (
                    <MessageSquare className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : ev.icon === 'pricing' ? (
                    <TrendingUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : ev.icon === 'grant' ? (
                    <Landmark className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : ev.icon === 'team' ? (
                    <UserCheck className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className="flex-1 truncate text-slate-700">
                    {ev.label}
                  </span>
                  <span className="num text-xs text-slate-400">
                    {ev.whenLabel}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Seats & Invite */}
          <section className="flex items-center justify-between rounded-2xl border border-line bg-white p-5">
            <div className="flex -space-x-2">
              {collaboratorInitials.map((ini, idx) => (
                <div
                  key={`${ini}-${idx}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-semibold ${
                    idx === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {ini}
                </div>
              ))}
            </div>
            <span className="text-sm text-slate-500">
              <span className="num">{seatsUsed}</span> of{' '}
              <span className="num">{maxSeats}</span> seats
            </span>
            <button
              type="button"
              onClick={onInviteCofounder}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
            >
              Invite
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
