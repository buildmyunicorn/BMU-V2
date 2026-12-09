'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gift,
  GraduationCap,
  Layers,
  Link2,
  Loader2,
  Mail,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';
import type {
  CohortPortalData,
  CohortPortalStartup,
} from '@/app/actions/cohort-portal';
import {
  openCohortStartupTeamCanvasAction,
  reviewCohortMilestoneClaimAction,
  updateCohortStartupMentorNoteAction,
} from '@/app/actions/cohort-portal';
import {
  generateStaffMagicLinkAction,
  inviteCohortTeamMemberAction,
  removeCohortTeamMemberAction,
} from '@/app/actions/cohort-staff-auth';

interface CohortPortalDashboardProps {
  initialData: CohortPortalData;
}

type RosterFilter =
  | 'ALL'
  | 'GRANT_READY'
  | 'ON_TRACK'
  | 'NEEDS_ATTENTION'
  | 'MILESTONE_CLAIMED';

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function CohortPortalDashboard({
  initialData,
}: CohortPortalDashboardProps) {
  const [data, setData] = useState<CohortPortalData>(initialData);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const isCohortEmpty = data.startups.length === 0;
  const currentStartups: CohortPortalStartup[] =
    isCohortEmpty && isPreviewMode && data.sampleStartups
      ? data.sampleStartups
      : data.startups;

  const [selectedStartupId, setSelectedStartupId] = useState<string>(
    currentStartups[0]?.id || ''
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [filter, setFilter] = useState<RosterFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Mentor Note state
  const [editingNote, setEditingNote] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Approval & toast state
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Team & Mentors modal state
  const [showTeamModal, setShowTeamModal] = useState(false);

  // Milestone Gate modal state
  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [milestoneGates, setMilestoneGates] = useState<
    Array<{
      id: string;
      label: string;
      requiredProgressPercent: number;
      requiredModules: string[];
    }>
  >(() => [
    {
      id: 'gate-primary',
      label:
        data.cohort.milestoneConfig?.rewardLabel ||
        '$25,000 Cloud Credits & Grant Panel Fast-Track',
      requiredProgressPercent:
        data.cohort.milestoneConfig?.requiredProgressPercent || 65,
      requiredModules: data.cohort.milestoneConfig?.requiredModules || [
        'MOD_A_IDEATION',
        'MOD_B_MARKET',
        'MOD_C_SURVEYS',
      ],
    },
  ]);
  const [newGateLabel, setNewGateLabel] = useState('');
  const [newGatePercent, setNewGatePercent] = useState<number>(40);
  const [newGateModules, setNewGateModules] = useState<string[]>([
    'MOD_A_IDEATION',
    'MOD_B_MARKET',
    'MOD_C_SURVEYS',
  ]);
  const [teamMembers, setTeamMembers] = useState(data.staff || []);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'DIRECTOR' | 'MENTOR'>('MENTOR');
  const [isInviting, setIsInviting] = useState(false);
  const [lastGeneratedInviteUrl, setLastGeneratedInviteUrl] = useState<
    string | null
  >(null);
  const [isRemovingStaffId, setIsRemovingStaffId] = useState<string | null>(
    null
  );

  // Multi-venture badge map
  const founderPlanCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of currentStartups) {
      const key = (s.founderEmail || s.founders || '').toLowerCase().trim();
      if (key) {
        map.set(key, (map.get(key) || 0) + 1);
      }
    }
    return map;
  }, [currentStartups]);

  const effectiveAggregates = useMemo(() => {
    if (isCohortEmpty && isPreviewMode && data.sampleStartups) {
      const list = data.sampleStartups;
      return {
        totalStartups: list.length,
        averageBatchProgress:
          list.length > 0
            ? Math.round(
                list.reduce((sum, s) => sum + s.overallProgress, 0) /
                  list.length
              )
            : 0,
        grantReadyCount: list.filter((s) => s.overallProgress >= 80).length,
        customerSignalsTotal: list.reduce(
          (sum, s) => sum + s.surveyResponsesCount,
          0
        ),
        milestoneClaimsPendingCount: list.filter(
          (s) => s.milestoneStatus === 'CLAIMED_PARTNER_NOTIFIED'
        ).length,
        milestoneClaimsApprovedCount: list.filter(
          (s) => s.milestoneStatus === 'REWARD_ACTIVATED'
        ).length,
        attentionNeededCount: list.filter((s) => s.status === 'NEEDS_ATTENTION')
          .length,
      };
    }
    return data.aggregates;
  }, [isCohortEmpty, isPreviewMode, data]);

  const pendingClaimsList = useMemo(
    () =>
      currentStartups.filter(
        (s) => s.milestoneStatus === 'CLAIMED_PARTNER_NOTIFIED'
      ),
    [currentStartups]
  );

  const filteredStartups = useMemo(() => {
    return currentStartups.filter((s) => {
      if (filter === 'GRANT_READY' && s.status !== 'GRANT_READY') return false;
      if (filter === 'ON_TRACK' && s.status !== 'ON_TRACK') return false;
      if (filter === 'NEEDS_ATTENTION' && s.status !== 'NEEDS_ATTENTION')
        return false;
      if (
        filter === 'MILESTONE_CLAIMED' &&
        s.milestoneStatus !== 'CLAIMED_PARTNER_NOTIFIED' &&
        s.milestoneStatus !== 'REWARD_ACTIVATED'
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          s.name.toLowerCase().includes(q) ||
          s.founders.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.oneLiner.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [currentStartups, filter, searchQuery]);

  const activeStartup = useMemo(
    () =>
      currentStartups.find((s) => s.id === selectedStartupId) ||
      filteredStartups[0] ||
      currentStartups[0],
    [currentStartups, filteredStartups, selectedStartupId]
  );

  const magicOnboardingUrl = `https://startuppreflight.com/register?cohort=${data.cohort.inviteCode}`;
  const initials =
    data.cohort.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'CP';

  function triggerNotify(type: 'success' | 'error', message: string) {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4200);
  }

  function openStartupDrawer(s: CohortPortalStartup) {
    setSelectedStartupId(s.id);
    setNoteText(s.mentorNotes || '');
    setEditingNote(false);
    setDrawerOpen(true);
  }

  function handleCopyInviteCode() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(data.cohort.inviteCode);
    }
    setCopiedInvite(true);
    triggerNotify(
      'success',
      `Copied cohort invite code ${data.cohort.inviteCode}`
    );
    setTimeout(() => setCopiedInvite(false), 1800);
  }

  function handleExportCsv() {
    const headers = [
      'Startup',
      'Founders',
      'Email',
      'Sector',
      'Status',
      'Overall Progress (%)',
      'Survey Responses',
      'Grant Focus',
      'Target Grant',
      'Milestone Status',
      'Mentor Notes',
    ];
    const rows = filteredStartups.map((s) => [
      s.name,
      s.founders,
      s.founderEmail,
      s.category,
      s.status,
      s.overallProgress,
      s.surveyResponsesCount,
      s.grantFocus,
      s.targetGrantAmount,
      s.milestoneStatus,
      s.mentorNotes || '',
    ]);
    const csv = [
      headers.map(csvEscape).join(','),
      ...rows.map((r) => r.map(csvEscape).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.cohort.inviteCode.toLowerCase()}-cohort-roster.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerNotify('success', 'Exported cohort roster CSV.');
  }

  async function handleSaveMentorNote() {
    if (!activeStartup) return;
    setIsSavingNote(true);
    try {
      const res = await updateCohortStartupMentorNoteAction({
        planId: activeStartup.id,
        mentorNote: noteText,
      });
      if (res.success) {
        setData((prev) => ({
          ...prev,
          startups: prev.startups.map((s) =>
            s.id === activeStartup.id ? { ...s, mentorNotes: noteText } : s
          ),
        }));
        setEditingNote(false);
        triggerNotify('success', 'Mentor intelligence note saved.');
      } else {
        triggerNotify('error', res.error || 'Failed to save mentor note.');
      }
    } catch {
      triggerNotify('error', 'Unexpected error saving mentor note.');
    } finally {
      setIsSavingNote(false);
    }
  }

  async function handleApproveMilestone(planId: string) {
    setApprovingId(planId);
    try {
      const res = await reviewCohortMilestoneClaimAction({
        planId,
        decision: 'APPROVE',
        approvalNotes:
          'Approved by Cohort Director via Institutional Command Center.',
      });
      if (res.success) {
        setData((prev) => ({
          ...prev,
          startups: prev.startups.map((s) =>
            s.id === planId
              ? {
                  ...s,
                  milestoneStatus: 'REWARD_ACTIVATED',
                  status: 'MILESTONE_CLAIMED',
                  statusBadge: {
                    label: 'Milestone Activated',
                    bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                    dot: 'bg-emerald-500',
                  },
                }
              : s
          ),
        }));
        triggerNotify(
          'success',
          'Milestone reward approved & activated. Founder notified.'
        );
      } else {
        triggerNotify('error', res.error || 'Failed to approve milestone.');
      }
    } catch {
      triggerNotify('error', 'Unexpected error approving milestone.');
    } finally {
      setApprovingId(null);
    }
  }

  async function handleInviteTeamMember(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      triggerNotify('error', 'Please enter a valid work email.');
      return;
    }
    setIsInviting(true);
    try {
      const res = await inviteCohortTeamMemberAction({
        cohortId: data.cohort.id,
        email: cleanEmail,
        name: inviteName.trim() || undefined,
        role: inviteRole,
        sendEmail: true,
      });
      if (!res.ok || !res.staff) {
        triggerNotify('error', res.error || 'Failed to invite team member.');
        return;
      }
      if (res.inviteUrl) {
        setLastGeneratedInviteUrl(res.inviteUrl);
        navigator.clipboard?.writeText(res.inviteUrl);
      }
      setTeamMembers((prev) => [
        ...prev.filter((m) => m.id !== res.staff!.id),
        {
          id: res.staff!.id,
          name: res.staff!.name,
          email: res.staff!.email,
          role: res.staff!.role,
        },
      ]);
      setInviteEmail('');
      setInviteName('');
      triggerNotify(
        'success',
        `${inviteRole === 'DIRECTOR' ? 'Co-Director' : 'Mentor'} invited & link copied.`
      );
    } catch {
      triggerNotify('error', 'Error inviting team member.');
    } finally {
      setIsInviting(false);
    }
  }

  async function handleCopyStaffLink(staffId: string) {
    try {
      const res = await generateStaffMagicLinkAction({
        cohortId: data.cohort.id,
        staffId,
        sendEmail: false,
      });
      if (res.ok && res.inviteUrl) {
        navigator.clipboard?.writeText(res.inviteUrl);
        setLastGeneratedInviteUrl(res.inviteUrl);
        triggerNotify('success', 'Copied magic login link to clipboard.');
      } else {
        triggerNotify('error', res.error || 'Failed to generate link.');
      }
    } catch {
      triggerNotify('error', 'Error generating magic link.');
    }
  }

  async function handleResendStaffEmail(staffId: string, email: string) {
    try {
      const res = await generateStaffMagicLinkAction({
        cohortId: data.cohort.id,
        staffId,
        sendEmail: true,
      });
      if (res.ok) {
        triggerNotify('success', `Activation email sent to ${email}`);
      } else {
        triggerNotify('error', res.error || 'Failed to send invite email.');
      }
    } catch {
      triggerNotify('error', 'Error sending activation email.');
    }
  }

  async function handleRemoveStaff(staffId: string) {
    setIsRemovingStaffId(staffId);
    try {
      const res = await removeCohortTeamMemberAction({
        cohortId: data.cohort.id,
        staffId,
      });
      if (res.ok) {
        setTeamMembers((prev) => prev.filter((m) => m.id !== staffId));
        triggerNotify('success', 'Team member removed.');
      } else {
        triggerNotify('error', res.error || 'Failed to remove member.');
      }
    } catch {
      triggerNotify('error', 'Error removing member.');
    } finally {
      setIsRemovingStaffId(null);
    }
  }

  function renderStatusPill(s: CohortPortalStartup) {
    if (s.status === 'GRANT_READY') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          Grant-ready
        </span>
      );
    }
    if (s.status === 'NEEDS_ATTENTION') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
          Needs attention
        </span>
      );
    }
    if (s.status === 'MILESTONE_CLAIMED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          Milestone active
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
        {s.status === 'VALIDATING' ? 'Validating' : 'On track'}
      </span>
    );
  }

  function renderMilestoneCell(s: CohortPortalStartup) {
    if (s.milestoneStatus === 'CLAIMED_PARTNER_NOTIFIED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
          ● Claim pending
        </span>
      );
    }
    if (s.milestoneStatus === 'REWARD_ACTIVATED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
          ✓ Reward active
        </span>
      );
    }
    if (s.milestoneStatus === 'ELIGIBLE_TO_CLAIM') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-surface px-2 py-0.5 text-[10.5px] font-medium text-slate-700">
          Eligible
        </span>
      );
    }
    return <span className="text-[11px] text-slate-400">In progress</span>;
  }

  return (
    <div className="min-h-screen bg-surface font-sans text-slate-900">
      {/* TOP HEADER */}
      <header className="sticky top-0 z-30 border-b border-line bg-white px-4 sm:px-8">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {data.cohort.partnerLogoUrl ? (
              <img
                src={data.cohort.partnerLogoUrl}
                alt={data.cohort.organizationName}
                className="h-9 w-9 shrink-0 rounded-xl border border-line object-contain bg-white p-1"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-[15px]">
                  {data.cohort.name}
                </h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 sm:inline-flex">
                  Director Portal
                </span>
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {data.cohort.organizationName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInviteCode}
              className="hidden items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200/60 md:inline-flex"
              title={`Copy founder invite code (${magicOnboardingUrl})`}
            >
              <span className="text-slate-400">Invite:</span>
              <span className="font-mono font-semibold text-slate-900">
                {data.cohort.inviteCode}
              </span>
              <span className="font-semibold text-emerald-700">
                {copiedInvite ? '✓' : 'Copy'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowMilestoneModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
            >
              <Gift className="h-3.5 w-3.5 text-emerald-700" />
              <span className="hidden sm:inline">Milestones</span>
              <span className="font-mono tabular-nums text-slate-500">
                ({milestoneGates.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowTeamModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
            >
              <Users className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Team &amp; Mentors</span>
              <span className="font-mono tabular-nums text-slate-500">
                ({teamMembers.length})
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-8">
        {/* Sample / Empty Cohort Notice */}
        {(data.isSampleData || isCohortEmpty) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs">
            <div className="flex items-center gap-2.5 text-slate-700">
              <GraduationCap className="h-4 w-4 shrink-0 text-emerald-700" />
              {data.isSampleData ? (
                <span>
                  <strong>Interactive Demo Cohort:</strong> Explore how program
                  directors track progress, approve milestone rewards, and
                  inspect 12-chapter Master Documents.
                </span>
              ) : (
                <span>
                  <strong>No startups enrolled yet.</strong> Share invite code{' '}
                  <code className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-slate-900">
                    {data.cohort.inviteCode}
                  </code>{' '}
                  with your batch founders.
                </span>
              )}
            </div>
            {isCohortEmpty && data.sampleStartups ? (
              <button
                type="button"
                onClick={() => setIsPreviewMode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200/70"
              >
                {isPreviewMode ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Exit Sample Preview
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Preview with Sample Startups
                  </>
                )}
              </button>
            ) : null}
          </div>
        )}

        {/* TRIAGE-FIRST: NEEDS YOUR DECISION TODAY */}
        {pendingClaimsList.length > 0 && (
          <section className="rounded-2xl border border-amber-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                <Gift className="h-4 w-4 text-amber-700" />
                <span>
                  Needs your decision today ({pendingClaimsList.length}{' '}
                  milestone reward{' '}
                  {pendingClaimsList.length === 1 ? 'claim' : 'claims'} waiting)
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                One-click approval notifies the founder &amp; activates partner
                credits
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {pendingClaimsList.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => openStartupDrawer(s)}
                    className="min-w-0 text-left hover:underline"
                  >
                    <strong className="text-slate-900">{s.name}</strong>
                    <span className="text-slate-500">
                      {' '}
                      · {s.founders} ({s.overallProgress}%)
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={approvingId === s.id}
                    onClick={() => handleApproveMilestone(s.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {approvingId === s.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : null}
                    Approve
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CLEAN 4-CARD KPI ROW */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Active ventures</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                {effectiveAggregates.totalStartups}
              </span>
              <span className="text-[11px] text-slate-400">
                / {data.cohort.maxSeats} seats
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Batch avg progress</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {effectiveAggregates.averageBatchProgress}%
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Grant-ready (≥80%)</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-800">
              {effectiveAggregates.grantReadyCount}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="text-xs text-slate-500">Customer survey proofs</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {effectiveAggregates.customerSignalsTotal}
            </div>
          </div>
        </section>

        {/* FILTER PILLS + SEARCH */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ALL', `All (${currentStartups.length})`],
                [
                  'NEEDS_ATTENTION',
                  `Needs attention (${effectiveAggregates.attentionNeededCount})`,
                ],
                [
                  'MILESTONE_CLAIMED',
                  `Milestone claims (${effectiveAggregates.milestoneClaimsPendingCount + effectiveAggregates.milestoneClaimsApprovedCount})`,
                ],
                [
                  'GRANT_READY',
                  `Grant-ready (${effectiveAggregates.grantReadyCount})`,
                ],
                [
                  'ON_TRACK',
                  `On track (${currentStartups.filter((s) => s.status === 'ON_TRACK').length})`,
                ],
              ] as Array<[RosterFilter, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  filter === k
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-line bg-white text-slate-600 hover:bg-surface'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search startup, founder, sector..."
              className="w-full rounded-xl border border-line bg-white py-2 pl-8 pr-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
            />
          </div>
        </section>

        {/* FULL-WIDTH EDITORIAL MATRIX TABLE */}
        <section className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-line bg-surface/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Startup &amp; Founder</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Progress</th>
                  <th className="px-4 py-3.5">Customer Proof</th>
                  <th className="px-4 py-3.5">Grant Focus</th>
                  <th className="px-4 py-3.5">Milestone</th>
                  <th className="px-5 py-3.5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStartups.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-sm text-slate-400"
                    >
                      No startups match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredStartups.map((s) => {
                    const founderKey = (s.founderEmail || s.founders || '')
                      .toLowerCase()
                      .trim();
                    const multiCount = founderPlanCounts.get(founderKey) || 1;
                    return (
                      <tr
                        key={s.id}
                        onClick={() => openStartupDrawer(s)}
                        className="cursor-pointer transition hover:bg-emerald-50/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {s.name}
                            </span>
                            {multiCount > 1 ? (
                              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                {multiCount} plans
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {s.founders} · {s.category}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">{renderStatusPill(s)}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="w-9 font-mono font-semibold tabular-nums text-slate-900">
                              {s.overallProgress}%
                            </span>
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${
                                  s.overallProgress >= 80
                                    ? 'bg-emerald-700'
                                    : s.overallProgress < 40
                                      ? 'bg-amber-500'
                                      : 'bg-slate-700'
                                }`}
                                style={{ width: `${s.overallProgress}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-medium tabular-nums text-slate-800">
                            {s.surveyResponsesCount} surveys
                          </div>
                          {s.willingnessToPay ? (
                            <div className="text-[10.5px] text-slate-400">
                              {s.willingnessToPay}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-800">
                            {s.grantFocus || 'Standard Track'}
                          </div>
                          {s.targetGrantAmount ? (
                            <div className="font-mono text-[10.5px] tabular-nums text-emerald-800">
                              {s.targetGrantAmount}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          {renderMilestoneCell(s)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-emerald-800">
                          Open ›
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* SLIDE-OVER INSPECTOR DRAWER */}
      {drawerOpen && activeStartup && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/35"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDrawerOpen(false);
              setEditingNote(false);
            }
          }}
        >
          <aside className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-line bg-surface p-6 shadow-2xl scroll-thin">
            <div className="space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                      {activeStartup.name}
                    </h2>
                    {renderStatusPill(activeStartup)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {activeStartup.founders} · {activeStartup.category}
                    {activeStartup.lastActiveAt
                      ? ` · Active ${formatRelativeTime(activeStartup.lastActiveAt)}`
                      : ''}
                  </div>
                  {activeStartup.founderEmail ? (
                    <a
                      href={`mailto:${activeStartup.founderEmail}`}
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
                    >
                      <Mail className="h-3 w-3" />
                      <span>{activeStartup.founderEmail}</span>
                    </a>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setEditingNote(false);
                  }}
                  className="rounded-lg border border-line bg-white p-1.5 text-slate-500 hover:bg-surface hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {activeStartup.oneLiner ? (
                <p className="text-xs leading-relaxed text-slate-600">
                  {activeStartup.oneLiner}
                </p>
              ) : null}

              {/* Milestone Approval Callout */}
              {activeStartup.milestoneStatus === 'CLAIMED_PARTNER_NOTIFIED' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
                  <div>
                    <div className="font-semibold text-amber-950">
                      Milestone Reward Claimed ({activeStartup.overallProgress}%
                      complete)
                    </div>
                    <div className="mt-0.5 text-amber-900">
                      Founder passed the batch gate and requested reward
                      activation.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={approvingId === activeStartup.id}
                    onClick={() => handleApproveMilestone(activeStartup.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {approvingId === activeStartup.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Approve &amp; Activate
                  </button>
                </div>
              )}

              {/* 3 Metrics */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-line bg-white p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Plan progress
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {activeStartup.overallProgress}%
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-white p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Survey proof
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-800">
                    {activeStartup.surveyResponsesCount}
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-white p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Team alignment
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {activeStartup.coFounderScore}%
                  </div>
                </div>
              </div>

              {/* 6-Track Module Progress */}
              <div className="rounded-2xl border border-line bg-white p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Module Progress Breakdown
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {activeStartup.currentModuleName}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(
                    [
                      ['Ideation & Market', activeStartup.modulesBreakdown.ideation],
                      ['Customer Surveys', activeStartup.modulesBreakdown.surveys],
                      ['Product & Ops', activeStartup.modulesBreakdown.product],
                      ['Team & Equity', activeStartup.modulesBreakdown.team],
                      ['Pricing & Finance', activeStartup.modulesBreakdown.financials],
                      ['Grants & Plan', activeStartup.modulesBreakdown.grantPack],
                    ] as Array<[string, number]>
                  ).map(([lbl, pct]) => (
                    <div key={lbl}>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-600">{lbl}</span>
                        <strong className="font-mono tabular-nums text-slate-900">
                          {pct}%
                        </strong>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 75
                              ? 'bg-emerald-700'
                              : pct >= 40
                                ? 'bg-slate-700'
                                : 'bg-amber-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mentor Flag Warning */}
              {activeStartup.mentorFlag ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    <strong>Watchpoint:</strong> {activeStartup.mentorFlag}
                  </span>
                </div>
              ) : null}

              {/* Private Director & Mentor Note */}
              <div className="rounded-2xl border border-line bg-white p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Director &amp; Mentor Note (Staff Only)
                  </span>
                  {!editingNote ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteText(activeStartup.mentorNotes || '');
                        setEditingNote(true);
                      }}
                      className="font-semibold text-emerald-800 hover:underline"
                    >
                      Edit note
                    </button>
                  ) : null}
                </div>
                {editingNote ? (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      rows={3}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add private mentor notes, blockers, or grant follow-ups..."
                      className="w-full rounded-xl border border-line bg-white p-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingNote(false)}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs text-slate-600 hover:bg-surface"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSavingNote}
                        onClick={handleSaveMentorNote}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {isSavingNote ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : null}
                        Save note
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 leading-relaxed text-slate-600">
                    {activeStartup.mentorNotes ||
                      'No mentor notes recorded yet. Click “Edit note” to log check-in feedback.'}
                  </p>
                )}
              </div>

              {/* Deep Action Links */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Link
                  href={`/cohort-portal/${encodeURIComponent(data.cohort.id)}/startups/${encodeURIComponent(activeStartup.id)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Open Master Document</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <button
                  type="button"
                  onClick={async () => {
                    if (data.isSampleData || isPreviewMode) {
                      triggerNotify(
                        'error',
                        'Live Team Canvas boards open for registered cohort startups.'
                      );
                      return;
                    }
                    const res = await openCohortStartupTeamCanvasAction({
                      cohortId: data.cohort.id,
                      planId: activeStartup.id,
                    });
                    if (!res.ok || !res.canvasUrl) {
                      triggerNotify(
                        'error',
                        res.error || 'Could not open Team Canvas.'
                      );
                      return;
                    }
                    window.open(res.canvasUrl, '_blank', 'noopener');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-surface"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Inspect Team Canvas</span>
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* TEAM & MENTORS MODAL */}
      {showTeamModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowTeamModal(false);
              setLastGeneratedInviteUrl(null);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-6 text-xs shadow-2xl scroll-thin">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Program Leadership &amp; Mentors
                </h3>
                <p className="mt-0.5 text-slate-500">
                  Invite co-directors or mentors to review startups and log
                  private notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowTeamModal(false);
                  setLastGeneratedInviteUrl(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {lastGeneratedInviteUrl && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-950">
                <div className="font-semibold">
                  Magic invite link copied to clipboard:
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-emerald-800">
                  {lastGeneratedInviteUrl}
                </div>
              </div>
            )}

            {/* Existing Staff */}
            <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-line">
              {teamMembers.length === 0 ? (
                <div className="p-4 text-center text-slate-400">
                  No staff assigned yet.
                </div>
              ) : (
                teamMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {m.name || m.email}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {m.email}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-700">
                        {m.role}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyStaffLink(m.id)}
                        title="Copy magic login link"
                        className="rounded-lg border border-line p-1.5 text-slate-500 hover:bg-surface hover:text-slate-900"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResendStaffEmail(m.id, m.email)}
                        title="Resend invite email"
                        className="rounded-lg border border-line p-1.5 text-slate-500 hover:bg-surface hover:text-slate-900"
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isRemovingStaffId === m.id}
                        onClick={() => handleRemoveStaff(m.id)}
                        title="Remove staff member"
                        className="rounded-lg border border-line p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      >
                        {isRemovingStaffId === m.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Invite Form */}
            <form
              onSubmit={handleInviteTeamMember}
              className="mt-5 space-y-3 rounded-xl border border-line bg-surface/60 p-4"
            >
              <div className="font-semibold text-slate-900">
                Invite Co-Director or Mentor
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                />
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Work email"
                  className="rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-full border border-line bg-white p-0.5">
                  {(['MENTOR', 'DIRECTOR'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setInviteRole(r)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        inviteRole === r
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      {r === 'DIRECTOR' ? 'Co-Director' : 'Mentor'}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={isInviting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isInviting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MILESTONE GATE CONFIGURATION MODAL */}
      {showMilestoneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Cohort Milestone Tracker &amp; Gates
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Set progress checkpoints that notify directors and unlock
                  in-person reviews, partner credits, or grant panel sign-offs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMilestoneModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Active Gates List */}
            <div className="mt-5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Active Cohort Checkpoints ({milestoneGates.length})
              </div>
              {milestoneGates.map((gate) => (
                <div
                  key={gate.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {gate.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      Triggers at{' '}
                      <span className="font-mono font-semibold text-emerald-800">
                        {gate.requiredProgressPercent}%
                      </span>{' '}
                      completion · {gate.requiredModules.length} core modules
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                    {gate.requiredProgressPercent}%
                  </span>
                </div>
              ))}
            </div>

            {/* Create New Milestone Gate Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const label = newGateLabel.trim() || 'In-Person Review';
                setMilestoneGates((prev) => [
                  {
                    id: `gate-${Date.now()}`,
                    label,
                    requiredProgressPercent: newGatePercent,
                    requiredModules: newGateModules,
                  },
                  ...prev,
                ]);
                setNewGateLabel('');
                triggerNotify(
                  'success',
                  `Milestone gate saved: ${newGatePercent}% — ${label}`
                );
              }}
              className="mt-5 space-y-3.5 border-t border-slate-100 pt-4"
            >
              <div className="text-xs font-semibold text-slate-900">
                Create New Milestone Gate
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Milestone / Checkpoint Name
                  </label>
                  <input
                    type="text"
                    value={newGateLabel}
                    onChange={(e) => setNewGateLabel(e.target.value)}
                    placeholder="e.g. In-Person Review Session"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Required Progress
                  </label>
                  <select
                    value={newGatePercent}
                    onChange={(e) => setNewGatePercent(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value={25}>25%</option>
                    <option value={40}>40%</option>
                    <option value={50}>50%</option>
                    <option value={65}>65%</option>
                    <option value={80}>80%</option>
                    <option value={100}>100%</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-600">
                  Required Core Modules
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'MOD_A_IDEATION', label: 'Mod A · Idea' },
                    { key: 'MOD_B_MARKET', label: 'Mod B · Market' },
                    { key: 'MOD_C_SURVEYS', label: 'Mod C · Surveys' },
                    { key: 'MOD_D_PRODUCT', label: 'Mod D · Product' },
                    { key: 'MOD_F_TEAM', label: 'Mod F · Team' },
                  ].map((mod) => {
                    const active = newGateModules.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() =>
                          setNewGateModules((prev) =>
                            active
                              ? prev.filter((k) => k !== mod.key)
                              : [...prev, mod.key]
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMilestoneModal(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Done
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save Milestone Gate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {notification && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            notification.type === 'error' ? 'bg-red-700' : 'bg-slate-900'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
    </div>
  );
}
