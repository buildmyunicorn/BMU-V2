'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  Bug,
  Building2,
  Check,
  ChevronDown,
  Compass,
  FileText,
  GitBranch,
  HelpCircle,
  Landmark,
  LayoutGrid,
  Lightbulb,
  LineChart,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Search,
  Send,
  Settings,
  Ticket,
  Trash2,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { ModuleCode, EntitlementSnapshot } from '@/lib/entitlements';
import { isGrantCheckerSupportedForCountry } from '@/lib/grants/module-a-grant-checker';
import { canAccessModule } from '@/lib/entitlements';
import type { SupportedCountryCode } from '@/lib/localization';
import type { ActiveStartupPlan } from '@/lib/auth/session-store';
import { GlobalFeedbackModal } from '@/components/feedback/global-feedback-dialog';
import type { AutosaveStatus } from '@/components/workspace/autosave-status-indicator';
import { GlobalFeedbackButton } from '@/components/feedback/global-feedback-dialog';

export interface FocusModuleMeta {
  stage: 'Idea' | 'Build' | 'Money' | 'Launch';
  letter: string;
  code: ModuleCode;
  label: string;
  hasMockup: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const FOCUS_MODULES_CONFIG: FocusModuleMeta[] = [
  { stage: 'Idea', letter: 'A', code: 'MOD_A_IDEATION', label: 'Idea', hasMockup: true, icon: Lightbulb },
  { stage: 'Idea', letter: 'B', code: 'MOD_B_MARKET', label: 'Market', hasMockup: true, icon: Compass },
  { stage: 'Idea', letter: 'C', code: 'MOD_C_SURVEYS_FEEDBACK', label: 'Surveys', hasMockup: true, icon: MessageSquare },
  { stage: 'Build', letter: 'D', code: 'MOD_D_PRODUCT_BUILD', label: 'Product', hasMockup: true, icon: Wrench },
  { stage: 'Build', letter: 'F', code: 'MOD_F_COFOUNDER_TEAM', label: 'Team', hasMockup: true, icon: Users },
  { stage: 'Build', letter: 'E', code: 'MOD_E_OPERATIONS', label: 'Operations', hasMockup: true, icon: Package },
  { stage: 'Money', letter: 'H', code: 'MOD_H_REVENUE', label: 'Pricing', hasMockup: true, icon: TrendingUp },
  { stage: 'Money', letter: 'I', code: 'MOD_I_MARKETING', label: 'Marketing', hasMockup: true, icon: Megaphone },
  { stage: 'Money', letter: 'J', code: 'MOD_J_FINANCE', label: 'Finance', hasMockup: true, icon: LineChart },
  { stage: 'Launch', letter: 'K', code: 'MOD_K_GRANTS_FUNDING', label: 'Grants', hasMockup: true, icon: Landmark },
  { stage: 'Launch', letter: 'G', code: 'MOD_G_LAUNCHPAD', label: 'Set up', hasMockup: true, icon: Building2 },
  { stage: 'Launch', letter: 'L', code: 'MOD_L_BUSINESS_PLAN', label: 'Business plan', hasMockup: true, icon: FileText },
];

export const FOCUS_STAGES: Array<'Idea' | 'Build' | 'Money' | 'Launch'> = [
  'Idea',
  'Build',
  'Money',
  'Launch',
];

export interface FocusTopbarStep {
  id: string;
  label: string;
  done?: boolean;
}

export interface FocusActionAlert {
  id: string;
  tone: 'amber' | 'neutral';
  title: string;
  subtitle: string;
  ctaLabel: string;
  onAction: () => void;
}

export interface FocusShellProps {
  mode: 'dashboard' | 'module' | 'document';
  activeModuleCode?: ModuleCode | null;
  moduleTitle?: string;
  topbarSteps?: FocusTopbarStep[];
  currentStepIndex?: number;
  onSelectStep?: (index: number) => void;
  onBackToModuleHome?: () => void;
  backToModuleHomeLabel?: string;

  // Plan & Session
  userName: string;
  userEmail: string;
  entitlement: EntitlementSnapshot;
  plans: ActiveStartupPlan[];
  currentPlan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  moduleProgressMap: Record<ModuleCode, number>;
  openQuestions: string[];

  // Dashboard Mode Preview Switch
  dashboardFounderMode?: 'auto' | 'new' | 'returning';
  onChangeDashboardFounderMode?: (m: 'auto' | 'new' | 'returning') => void;
  actionAlerts?: FocusActionAlert[];

  // Autosave
  saveStatus: AutosaveStatus;
  lastSavedAt?: Date | null;
  onRetrySave?: () => void;

  // Navigation & Actions
  onOpenDashboard: () => void;
  onSelectModule: (code: ModuleCode, step?: number) => void;
  onSelectPlan: (planId: string) => void;
  onCreateNewPlan: () => void;
  onClonePivotPlan: () => void;
  isCloningPlan?: boolean;
  onInviteCofounder: () => void;
  onOpenPlanSettings: () => void;
  onDeletePlanRequest: (plan: ActiveStartupPlan) => void;
  onSwitchCountryQuick: (code: 'IE' | 'GB') => void;
  onOpenMasterDocument: () => void;
  onOpenBusinessPlanStudio: () => void;
  onOpenGrantCenter?: () => void;
  isTeamCanvasActive?: boolean;
  onOpenTeamCanvas?: () => void;
  isBmcReferenceOpen?: boolean;
  onToggleBmcReference?: () => void;
  onOpenAskSidekick: (initialPrompt?: string) => void;
  isAskSidekickOpen?: boolean;
  rightSplitPanel?: React.ReactNode;
  onOpenFullAskStartup: (initialPrompt?: string) => void;
  onParkNewQuestion: (text: string) => void | Promise<void>;
  onJumpToParkedQuestion: (rawQuestion: string, index: number) => void;
  onResolveParkedQuestion: (index: number) => void;
  onSignOut: () => void;

  // Optional Top Banners (Vault ReadOnly / Persona Preview)
  topBanner?: React.ReactNode;
  children: React.ReactNode;
}

function getInitials(name?: string): string {
  if (!name?.trim()) return 'SP';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export function FocusShell({
  mode,
  activeModuleCode,
  moduleTitle,
  topbarSteps = [],
  currentStepIndex = 0,
  onSelectStep,
  onBackToModuleHome,
  backToModuleHomeLabel = 'Studio',
  userName,
  userEmail,
  entitlement,
  plans,
  currentPlan,
  selectedCountry,
  moduleProgressMap,
  openQuestions,
  dashboardFounderMode = 'auto',
  onChangeDashboardFounderMode,
  actionAlerts = [],
  saveStatus,
  onRetrySave,
  onOpenDashboard,
  onSelectModule,
  onSelectPlan,
  onCreateNewPlan,
  onClonePivotPlan,
  isCloningPlan,
  onInviteCofounder,
  onOpenPlanSettings,
  onDeletePlanRequest,
  onSwitchCountryQuick,
  onOpenMasterDocument,
  onOpenBusinessPlanStudio,
  onOpenGrantCenter,
  isTeamCanvasActive = false,
  onOpenTeamCanvas,
  isBmcReferenceOpen = false,
  onToggleBmcReference,
  onOpenAskSidekick,
  isAskSidekickOpen = false,
  rightSplitPanel,
  onOpenFullAskStartup,
  onParkNewQuestion,
  onJumpToParkedQuestion,
  onResolveParkedQuestion,
  onSignOut,
  topBanner,
  children,
}: FocusShellProps) {
  const [planMenuOpen, setPlanMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [parkingDrawerOpen, setParkingDrawerOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [newParkDraft, setNewParkDraft] = useState('');
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugStepContext, setBugStepContext] = useState('');

  function openBugLogger() {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const stepLabel = topbarSteps[currentStepIndex]?.label;
      const stepParam = sp.get('step');
      const fqParam = sp.get('fq');
      const headingEl =
        document.querySelector('main .q h2') ||
        document.querySelector('.q h2') ||
        document.querySelector('main h2') ||
        document.querySelector('main h1');
      const heading = headingEl?.textContent?.replace(/\s+/g, ' ').trim() || '';
      const parts = [
        moduleTitle || activeModuleCode || 'Workspace',
        stepLabel
          ? `Step ${currentStepIndex + 1}: ${stepLabel}`
          : stepParam
            ? `Step ${stepParam}`
            : '',
        fqParam ? `Q${fqParam}` : '',
        heading ? `"${heading.slice(0, 80)}"` : '',
      ].filter(Boolean);
      setBugStepContext(parts.join(' › '));
    }
    setBugModalOpen(true);
  }

  const planMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  // Cmd+K / Ctrl+K shortcut + Parking drawer custom event
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setPlanMenuOpen(false);
        setUserMenuOpen(false);
        setBellOpen(false);
      }
    };
    let savedPrintTitle = '';
    const onBeforePrint = () => {
      savedPrintTitle = document.title;
      document.title = ' ';
    };
    const onAfterPrint = () => {
      if (savedPrintTitle) document.title = savedPrintTitle;
    };
    const onOpenParking = () => setParkingDrawerOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('spf:open-parking-drawer', onOpenParking);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('spf:open-parking-drawer', onOpenParking);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  // Outside click handler for popovers
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (planMenuRef.current && !planMenuRef.current.contains(target)) {
        setPlanMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const initials = getInitials(userName);
  const isGrantsEnabled =
    isGrantCheckerSupportedForCountry(currentPlan.hqCountryCode) &&
    currentPlan.fundingTrackMode !== 'COMMERCIAL_ONLY';
  const visibleModules = FOCUS_MODULES_CONFIG.filter(
    (m) => isGrantsEnabled || m.code !== 'MOD_K_GRANTS_FUNDING'
  );

  const renderPlanMenuDropdown = () =>
    planMenuOpen ? (
      <div className="absolute left-0 top-11 z-50 w-76 rounded-2xl border border-line bg-white p-2 shadow-xl">
        <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-400">
          <span>Your plans</span>
          <span className="num">
            {plans.length}/{entitlement.maxStartupPlans}
          </span>
        </div>
        <div className="max-h-52 space-y-0.5 overflow-y-auto">
          {plans.map((pl) => {
            const isCurr = pl.id === currentPlan.id;
            return (
              <div
                key={pl.id}
                className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                  isCurr
                    ? 'bg-emerald-50 font-medium text-slate-900'
                    : 'text-slate-700 hover:bg-surface'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPlanMenuOpen(false);
                    onSelectPlan(pl.id);
                  }}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                >
                  <span className="truncate">{pl.title}</span>
                  {pl.isPivot ? (
                    <span className="shrink-0 text-xs text-slate-400">
                      Pivot
                    </span>
                  ) : null}
                </button>
                <div className="ml-2 flex shrink-0 items-center gap-1">
                  {isCurr ? (
                    <Check className="h-4 w-4 text-emerald-700" />
                  ) : null}
                  {plans.length > 1 && !entitlement.isVaultReadonly ? (
                    <button
                      type="button"
                      title="Delete plan"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlanMenuOpen(false);
                        onDeletePlanRequest(pl);
                      }}
                      className="rounded p-1 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="my-2 h-px bg-line" />

        <button
          type="button"
          onClick={() => {
            setPlanMenuOpen(false);
            onCreateNewPlan();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
        >
          <Plus className="h-4 w-4 text-emerald-700" />
          New plan
        </button>
        <button
          type="button"
          disabled={isCloningPlan}
          onClick={() => {
            setPlanMenuOpen(false);
            onClonePivotPlan();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 hover:bg-surface disabled:opacity-50"
        >
          <GitBranch className="h-4 w-4 text-slate-400" />
          {isCloningPlan ? 'Copying pivot...' : 'Copy as a pivot'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlanMenuOpen(false);
            onInviteCofounder();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 hover:bg-surface"
        >
          <UserPlus className="h-4 w-4 text-slate-400" />
          Invite co-founder
        </button>
        <button
          type="button"
          onClick={() => {
            setPlanMenuOpen(false);
            onOpenPlanSettings();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 hover:bg-surface"
        >
          <Settings className="h-4 w-4 text-slate-400" />
          Plan settings &amp; region
        </button>
      </div>
    ) : null;

  const renderUserMenuDropdown = () =>
    userMenuOpen ? (
      <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-line bg-white p-2 shadow-xl">
        <div className="border-b border-line px-3 py-2.5">
          <div className="truncate text-sm font-semibold text-slate-900">
            {userName || 'Founder'}
          </div>
          <div className="truncate text-xs text-slate-500">{userEmail}</div>
        </div>
        <div className="py-1">
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              onCreateNewPlan();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            <Plus className="h-4 w-4 text-emerald-700" />
            New startup plan
          </button>
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              onOpenPlanSettings();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
          >
            <Settings className="h-4 w-4 text-slate-400" />
            Plan settings ({currentPlan.hqCountryCode} · {currentPlan.baseCurrency})
          </button>
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              onOpenMasterDocument();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
          >
            <BookOpen className="h-4 w-4 text-slate-400" />
            Master document
          </button>
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              onOpenBusinessPlanStudio();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
          >
            <FileText className="h-4 w-4 text-slate-400" />
            Business Plan Studio
          </button>
          {onOpenGrantCenter ? (
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                onOpenGrantCenter();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
            >
              <Landmark className="h-4 w-4 text-slate-400" />
              Grant Application Center
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              window.location.assign('/account');
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
          >
            <User className="h-4 w-4 text-slate-400" />
            Account &amp; Billing
          </button>
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              window.location.assign('/redeem');
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
          >
            <Ticket className="h-4 w-4 text-slate-400" />
            Redeem code
          </button>
        </div>
        <div className="border-t border-line pt-1">
          <div className="px-2 py-1">
            <GlobalFeedbackButton
              variant="header-pill"
              activeModule={activeModuleCode || 'MOD_A_IDEATION'}
              activeStepContext={currentPlan.currentModuleStep}
              planId={currentPlan.id}
              planTitle={currentPlan.title}
              userEmail={userEmail}
              userName={userName}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen(false);
              void onSignOut();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    ) : null;

  return (
    <div className="flex h-screen overflow-hidden bg-surface text-slate-900 print:block print:h-auto print:overflow-visible print:bg-white">
      {/* =========================================================
          LEFT 82PX ICON + 1-WORD LABEL RAIL (Option 2 from menu-options.html)
         ========================================================= */}
      <nav
        aria-label="Venture modules"
        className="hidden h-full w-[82px] shrink-0 flex-col items-center border-r border-line bg-white py-3 md:flex no-print print:hidden"
      >
        <button
          type="button"
          onClick={onOpenDashboard}
          title="Home"
          className={`mb-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
            mode === 'dashboard'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-900/90 text-white hover:bg-slate-900'
          }`}
        >
          <Send className="h-4 w-4" />
        </button>

        <div className="flex w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto px-1.5 py-1 scroll-thin">
          {onOpenTeamCanvas ? (
            <>
                <button
                type="button"
                onClick={onOpenTeamCanvas}
                title="Team Lab — Idea Shootout & 9-Block Business Model Canvas"
                className={`relative flex w-full shrink-0 flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
                  isTeamCanvasActive
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'hover:bg-surface'
                }`}
              >
                <span
                  className={`relative flex h-7 w-7 items-center justify-center rounded-lg ${
                    isTeamCanvasActive
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                </span>
                <span
                  className={`text-[11px] leading-tight ${
                    isTeamCanvasActive
                      ? 'font-semibold text-emerald-900'
                      : 'text-slate-600'
                  }`}
                >
                  Team Lab
                </span>
                {isTeamCanvasActive ? (
                  <span className="absolute -left-1.5 bottom-2.5 top-2.5 w-1 rounded-r bg-emerald-700" />
                ) : null}
              </button>
              <div className="my-1.5 h-px w-8 shrink-0 bg-line" />
            </>
          ) : null}

          {visibleModules.map((m, idx) => {
            const prev = idx > 0 ? visibleModules[idx - 1] : null;
            const showSep = prev && prev.stage !== m.stage;
            const isActive = mode === 'module' && activeModuleCode === m.code;
            const pct = moduleProgressMap[m.code] || 0;
            const isDone = pct >= 100;
            const access = canAccessModule(entitlement, m.code);
            const IconComp = m.icon;
            const shortLabel =
              m.label === 'Business plan'
                ? 'Plan'
                : m.label === 'Operations'
                  ? 'Ops'
                  : m.label;

            return (
              <React.Fragment key={m.code}>
                {showSep ? (
                  <div className="my-1.5 h-px w-8 shrink-0 bg-line" />
                ) : null}
                <button
                  type="button"
                  onClick={() => onSelectModule(m.code)}
                  title={`${m.letter} · ${m.label}${
                    !access.allowed
                      ? ' (Locked)'
                      : pct > 0
                        ? ` · ${pct}%`
                        : ''
                  }`}
                  className={`relative flex w-full shrink-0 flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'hover:bg-surface'
                  }`}
                >
                  <span
                    className={`relative flex h-7 w-7 items-center justify-center rounded-lg ${
                      isActive
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : !access.allowed
                          ? 'text-slate-300'
                          : isDone
                            ? 'text-emerald-700'
                            : pct > 0
                              ? 'text-slate-700'
                              : 'text-slate-300'
                    }`}
                  >
                    <IconComp className="h-4 w-4" />
                    {!access.allowed ? (
                      <Lock className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 text-amber-500" />
                    ) : isDone ? (
                      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-700 text-white ring-2 ring-white">
                        <svg
                          viewBox="0 0 12 12"
                          className="h-2 w-2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="2.5 6.5 5 9 9.5 3.5" />
                        </svg>
                      </span>
                    ) : pct > 0 ? (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                    ) : null}
                  </span>

                  <span
                    className={`text-[11px] leading-tight ${
                      isActive
                        ? 'font-semibold text-emerald-900'
                        : !access.allowed
                          ? 'text-slate-400'
                          : isDone
                            ? 'font-medium text-slate-700'
                            : pct > 0
                              ? 'text-slate-600'
                              : 'text-slate-400'
                    }`}
                  >
                    {shortLabel}
                  </span>

                  {isActive ? (
                    <span className="absolute -left-1.5 bottom-2.5 top-2.5 w-1 rounded-r bg-emerald-700" />
                  ) : null}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Parked Questions Trigger */}
        <div className="w-full shrink-0 px-1.5">
          <button
            type="button"
            onClick={() => setParkingDrawerOpen(true)}
            title={`${openQuestions.length} parked questions`}
            className="relative mt-1 flex w-full flex-col items-center gap-0.5 rounded-xl py-1.5 transition hover:bg-surface"
          >
            <span className="relative">
              <Bookmark className="h-4 w-4 text-amber-700" />
            </span>
            <span className="num text-[10px] font-medium text-amber-800">
              {openQuestions.length} parked
            </span>
          </button>
        </div>
      </nav>

      {/* =========================================================
          MAIN COLUMN (TOPBAR + ACTIVE VIEW)
         ========================================================= */}
      <div className="flex min-w-0 flex-1 flex-col print:block print:h-auto print:overflow-visible">
        {topBanner ? (
          <div className="no-print print:hidden">{topBanner}</div>
        ) : null}

        {mode === 'dashboard' ? (
          /* DASHBOARD HEADER (Matches index.html) */
          <header className="relative flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8 no-print print:hidden">
            <div className="flex items-center gap-2">
              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setMobileRailOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-slate-600 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Plan Switcher Dropdown */}
              <div ref={planMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPlanMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 transition hover:bg-surface"
                >
                  <span className="max-w-[160px] truncate text-[15px] font-semibold text-slate-900 sm:max-w-[240px]">
                    {currentPlan.title || 'My Startup Plan'}
                  </span>
                  <span className="text-sm text-slate-400">
                    {selectedCountry} · {currentPlan.baseCurrency}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {renderPlanMenuDropdown()}
              </div>

              {/* Compact IE / UK Country Switcher */}
              <div className="hidden items-center rounded-xl bg-surface p-1 text-xs lg:flex">
                {(['IE', 'GB'] as const).map((c) => {
                  const active = selectedCountry === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSwitchCountryQuick(c)}
                      className={`rounded-lg px-2.5 py-1 font-medium transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {c === 'IE' ? '🇮🇪 IE' : '🇬🇧 UK'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Center Cmd+K Search / Jump Bar */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden w-[340px] items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm text-slate-400 transition hover:border-slate-300 md:flex xl:w-[420px]"
            >
              <Search className="h-4 w-4" />
              <span>Ask or jump to anything</span>
              <span className="num ml-auto text-xs">⌘K</span>
            </button>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5">
              {onChangeDashboardFounderMode ? (
                <div className="hidden items-center rounded-xl bg-surface p-1 text-xs sm:flex">
                  {(
                    [
                      ['new', 'New founder'],
                      ['returning', 'Returning'],
                    ] as const
                  ).map(([val, label]) => {
                    const isSelected =
                      dashboardFounderMode === val ||
                      (dashboardFounderMode === 'auto' &&
                        ((val === 'new' && (moduleProgressMap.MOD_A_IDEATION || 0) < 100) ||
                          (val === 'returning' &&
                            (moduleProgressMap.MOD_A_IDEATION || 0) >= 100)));
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onChangeDashboardFounderMode(val)}
                        className={`rounded-lg px-3 py-1.5 transition ${
                          isSelected
                            ? 'bg-white font-medium text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* Notification Bell */}
              <div ref={bellRef} className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl transition hover:bg-surface"
                >
                  <Bell className="h-4 w-4 text-slate-500" />
                  {actionAlerts.length > 0 ? (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-500" />
                  ) : null}
                </button>
                {bellOpen ? (
                  <div className="absolute right-0 top-11 z-50 w-80 rounded-2xl border border-line bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between text-sm font-medium text-slate-900">
                      <span>Needs you</span>
                      <span className="num text-xs text-slate-400">
                        {actionAlerts.length}
                      </span>
                    </div>
                    {actionAlerts.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">
                        You&apos;re all caught up right now.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {actionAlerts.map((al) => (
                          <div
                            key={al.id}
                            className={`rounded-xl p-3 ${
                              al.tone === 'amber' ? 'bg-amber-50' : 'bg-surface'
                            }`}
                          >
                            <div className="text-xs font-medium text-slate-900">
                              {al.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {al.subtitle}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setBellOpen(false);
                                al.onAction();
                              }}
                              className="mt-2 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-2xs"
                            >
                              {al.ctaLabel}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              {/* User Avatar */}
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800 transition hover:ring-2 hover:ring-emerald-200"
                >
                  {initials}
                </button>
                {renderUserMenuDropdown()}
              </div>
            </div>
          </header>
        ) : (
          /* MODULE / DOCUMENT TOPBAR (Matches renderTopbar in shared.js) */
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 sm:px-8 no-print print:hidden">
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setMobileRailOpen(true)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line text-slate-600 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex shrink-0 items-center gap-2.5">
                {onBackToModuleHome ? (
                  <button
                    type="button"
                    onClick={onBackToModuleHome}
                    className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface hover:text-slate-900"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 text-emerald-700" />
                    <span>{backToModuleHomeLabel}</span>
                  </button>
                ) : null}
                <span className="text-[15px] font-semibold text-slate-900">
                  {moduleTitle || 'Workspace'}
                </span>
                <div ref={planMenuRef} className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setPlanMenuOpen((v) => !v)}
                    title="Switch plan or create a new plan"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
                  >
                    <span className="max-w-[140px] truncate">{currentPlan.title}</span>
                    <span className="text-slate-400">· {selectedCountry}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  {renderPlanMenuDropdown()}
                </div>
              </div>

              {topbarSteps.length > 0 && onSelectStep ? (
                <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto rounded-xl bg-surface p-1">
                  {topbarSteps.map((st, idx) => {
                    const isCurr = idx === currentStepIndex;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelectStep(idx)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
                          isCurr
                            ? 'bg-white font-medium text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {st.done ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <span
                            className={`num text-xs ${
                              isCurr ? 'text-slate-400' : 'text-slate-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                        )}
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-3 text-sm text-slate-500">
              {/* Autosave Status */}
              {saveStatus === 'saving' ? (
                <span className="hidden items-center gap-1.5 text-slate-500 sm:flex">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                  Saving
                </span>
              ) : saveStatus === 'error' ? (
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="flex items-center gap-1.5 text-amber-700 hover:underline"
                >
                  <AlertTriangle className="h-4 w-4" />
                  Retry save
                </button>
              ) : (
                <span className="hidden items-center gap-1.5 sm:flex">
                  <Check className="h-4 w-4 text-emerald-700" />
                  Saved
                </span>
              )}

              {/* Log Bug / Feedback Trigger */}
              <button
                type="button"
                onClick={openBugLogger}
                title="Log a bug or feedback to return to later"
                className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-slate-600 transition hover:bg-surface hover:text-slate-900"
              >
                <Bug className="h-4 w-4 text-rose-600" />
                <span className="hidden lg:inline">Log bug</span>
              </button>

              {/* Team Canvas Read-Only Reference Split Panel Trigger */}
              {onToggleBmcReference && !isTeamCanvasActive ? (
                <button
                  type="button"
                  aria-pressed={isBmcReferenceOpen}
                  onClick={onToggleBmcReference}
                  title="Peek at your Team Business Model Canvas side-by-side (reference only)"
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 transition ${
                    isBmcReferenceOpen
                      ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-900'
                      : 'border-line bg-white text-slate-700 hover:bg-surface'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4 text-emerald-700" />
                  <span className="hidden lg:inline">Canvas Ref</span>
                </button>
              ) : null}

              {/* Ask Co-Pilot Trigger */}
              <button
                type="button"
                aria-pressed={isAskSidekickOpen}
                onClick={() => onOpenAskSidekick()}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition ${
                  isAskSidekickOpen
                    ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-900'
                    : 'border-line bg-white text-slate-700 hover:bg-surface'
                }`}
              >
                <MessageCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>

              {/* User Avatar */}
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800 transition hover:ring-2 hover:ring-emerald-200"
                >
                  {initials}
                </button>
                {renderUserMenuDropdown()}
              </div>
            </div>
          </header>
        )}

        <div className="no-print print:hidden">
          <GlobalFeedbackModal
            isOpen={bugModalOpen}
            onClose={() => setBugModalOpen(false)}
            activeModule={activeModuleCode || 'GLOBAL'}
            activeStepContext={bugStepContext || currentPlan.currentModuleStep}
            planId={currentPlan.id}
            planTitle={currentPlan.title}
            userEmail={userEmail}
            userName={userName}
          />
        </div>

        {/* Active View Content + Optional Option 3 Docked Side-by-Side Co-Pilot */}
        <div className="flex min-h-0 flex-1 overflow-hidden print:block print:h-auto print:overflow-visible">
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-white print:block print:h-auto print:overflow-visible scroll-thin">
            {children}
          </main>
          {rightSplitPanel ? (
            <div className="contents no-print print:hidden">{rightSplitPanel}</div>
          ) : null}
        </div>
      </div>

      {/* =========================================================
          MOBILE NAVIGATION DRAWER (< md)
         ========================================================= */}
      {mobileRailOpen ? (
        <div className="fixed inset-0 z-50 flex bg-slate-900/50 md:hidden no-print print:hidden">
          <div className="flex h-full w-72 flex-col bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <button
                type="button"
                onClick={() => {
                  setMobileRailOpen(false);
                  onOpenDashboard();
                }}
                className="flex items-center gap-2.5 text-sm font-semibold text-slate-900"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Send className="h-3.5 w-3.5" />
                </span>
                Home · {currentPlan.title}
              </button>
              <button
                type="button"
                onClick={() => setMobileRailOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
              {onOpenTeamCanvas ? (
                <div>
                  <div className="px-2 text-xs font-medium text-slate-400">
                    Sandbox
                  </div>
                  <div className="mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileRailOpen(false);
                        onOpenTeamCanvas();
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                        isTeamCanvasActive
                          ? 'bg-emerald-50 font-medium text-emerald-900'
                          : 'text-slate-700 hover:bg-surface'
                      }`}
                    >
                      <LayoutGrid className="h-4 w-4 text-emerald-700" />
                      <span className="flex-1">Team Lab (Shootout &amp; Canvas)</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {FOCUS_STAGES.map((st) => (
                <div key={st}>
                  <div className="px-2 text-xs font-medium text-slate-400">
                    {st}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {visibleModules.filter((m) => m.stage === st).map(
                      (m) => {
                        const IconComp = m.icon;
                        const active =
                          mode === 'module' && activeModuleCode === m.code;
                        const pct = moduleProgressMap[m.code] || 0;
                        const access = canAccessModule(entitlement, m.code);
                        return (
                          <button
                            key={m.code}
                            type="button"
                            onClick={() => {
                              setMobileRailOpen(false);
                              onSelectModule(m.code);
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                              active
                                ? 'bg-emerald-50 font-medium text-emerald-900'
                                : 'text-slate-700 hover:bg-surface'
                            }`}
                          >
                            <IconComp className="h-4 w-4 text-slate-500" />
                            <span className="flex-1">
                              {m.letter} · {m.label}
                            </span>
                            {!access.allowed ? (
                              <Lock className="h-3.5 w-3.5 text-amber-500" />
                            ) : pct > 0 ? (
                              <span className="num text-xs text-slate-400">
                                {pct}%
                              </span>
                            ) : null}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileRailOpen(false);
                setParkingDrawerOpen(true);
              }}
              className="mt-3 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900"
            >
              <span className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-amber-700" />
                Parked questions
              </span>
              <span className="num text-xs">{openQuestions.length}</span>
            </button>
          </div>
          <div
            className="flex-1"
            onClick={() => setMobileRailOpen(false)}
          />
        </div>
      ) : null}

      {/* =========================================================
          PARKED QUESTIONS SLIDE-OVER DRAWER
         ========================================================= */}
      {parkingDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 no-print print:hidden">
          <div
            className="flex-1"
            onClick={() => setParkingDrawerOpen(false)}
          />
          <div className="flex h-full w-full max-w-md flex-col border-l border-line bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div className="flex items-center gap-2.5">
                <Bookmark className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Parked questions
                  </h3>
                  <p className="text-xs text-slate-500">
                    <span className="num">{openQuestions.length}</span> saved so you keep moving
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setParkingDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newParkDraft.trim()) return;
                void onParkNewQuestion(newParkDraft.trim());
                setNewParkDraft('');
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                disabled={entitlement.isVaultReadonly}
                value={newParkDraft}
                onChange={(e) => setNewParkDraft(e.target.value)}
                placeholder="Park a question for later..."
                className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-emerald-600 focus:bg-white sm:text-sm"
              />
              <button
                type="submit"
                disabled={entitlement.isVaultReadonly || !newParkDraft.trim()}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                Park
              </button>
            </form>

            <div className="mt-5 flex-1 space-y-2.5 overflow-y-auto scroll-thin">
              {openQuestions.length === 0 ? (
                <div className="rounded-2xl bg-surface p-6 text-center text-sm text-slate-500">
                  Nothing parked right now. Click <b>Not sure yet</b> on any question to save it here.
                </div>
              ) : (
                openQuestions.map((q, idx) => {
                  const cleaned = q.replace(/^\[[^\]]+\]\s*/, '');
                  return (
                    <div
                      key={`${idx}-${q.slice(0, 16)}`}
                      className="group flex items-start justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-emerald-300"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setParkingDrawerOpen(false);
                          onJumpToParkedQuestion(q, idx);
                        }}
                        className="flex-1 text-left text-sm leading-relaxed text-slate-800"
                      >
                        {cleaned}
                      </button>
                      {!entitlement.isVaultReadonly ? (
                        <button
                          type="button"
                          title="Resolve and remove"
                          onClick={() => onResolveParkedQuestion(idx)}
                          className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* =========================================================
          CMD+K OMNIBOX / JUMP PALETTE MODAL
         ========================================================= */}
      {cmdOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-20 no-print print:hidden"
          onClick={() => setCmdOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && cmdQuery.trim()) {
                    const q = cmdQuery.trim();
                    setCmdOpen(false);
                    setCmdQuery('');
                    onOpenFullAskStartup(q);
                  }
                }}
                placeholder="Ask a question about your startup, or jump to a module..."
                className="flex-1 bg-transparent text-base text-slate-900 outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded-md bg-surface px-2 py-0.5 text-xs text-slate-500"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {cmdQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => {
                    const q = cmdQuery.trim();
                    setCmdOpen(false);
                    setCmdQuery('');
                    onOpenFullAskStartup(q);
                  }}
                  className="mb-2 flex w-full items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5 text-left text-sm font-medium text-emerald-900"
                >
                  <span className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    Ask AI: &ldquo;{cmdQuery.trim()}&rdquo;
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : null}

              <div className="px-3 py-1.5 text-xs text-slate-400">Jump to</div>
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  onOpenDashboard();
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-surface"
              >
                <span>Home (Today Dashboard)</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
              </button>

              {visibleModules.filter(
                (m) =>
                  !cmdQuery.trim() ||
                  m.label.toLowerCase().includes(cmdQuery.toLowerCase()) ||
                  m.letter.toLowerCase() === cmdQuery.trim().toLowerCase()
              ).map((m) => {
                const IconComp = m.icon;
                const access = canAccessModule(entitlement, m.code);
                return (
                  <button
                    key={m.code}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      onSelectModule(m.code);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-surface"
                  >
                    <IconComp className="h-4 w-4 text-slate-400" />
                    <span className="flex-1">
                      Module {m.letter} · {m.label}
                    </span>
                    {!access.allowed ? (
                      <Lock className="h-3.5 w-3.5 text-amber-500" />
                    ) : (
                      <span className="num text-xs text-slate-400">
                        {moduleProgressMap[m.code] || 0}%
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="my-1.5 h-px bg-line" />
              {onOpenTeamCanvas ? (
                <button
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    onOpenTeamCanvas();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-surface"
                >
                  <LayoutGrid className="h-4 w-4 text-emerald-700" />
                  <span>Team Lab — Idea Shootout &amp; 9-Block Canvas</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  onOpenMasterDocument();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-surface"
              >
                <BookOpen className="h-4 w-4 text-slate-400" />
                <span>Master Document</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  onOpenBusinessPlanStudio();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-surface"
              >
                <FileText className="h-4 w-4 text-slate-400" />
                <span>Business Plan Studio</span>
              </button>
              {onOpenGrantCenter ? (
                <button
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    onOpenGrantCenter();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-surface"
                >
                  <Landmark className="h-4 w-4 text-slate-400" />
                  <span>Grant Application Center</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
