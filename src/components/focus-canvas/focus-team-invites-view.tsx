'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  AlertCircle,
} from 'lucide-react';
import {
  getPlanCollaboratorsAction,
  resendCofounderInviteAction,
  revokeOrRemoveCollaboratorAction,
  sendCofounderInviteAction,
  type PlanCollaboratorSummary,
  type PlanTeamSummary,
} from '@/app/actions/collaborators';

export interface FocusTeamInvitesViewProps {
  planId: string;
  planTitle: string;
  onBackToDashboard: () => void;
  onOpenUpgradeModal?: (reason: string) => void;
  onTeamChanged?: (seatsUsed: number) => void;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-IE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function FocusTeamInvitesView({
  planId,
  planTitle,
  onBackToDashboard,
  onOpenUpgradeModal,
  onTeamChanged,
}: FocusTeamInvitesViewProps) {
  const [team, setTeam] = useState<PlanTeamSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [latestInviteEmail, setLatestInviteEmail] = useState<string | null>(
    null
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await getPlanCollaboratorsAction(planId);
    if (!res.ok || !res.team) {
      setLoadError(res.error || 'Could not load team & invites.');
      setLoading(false);
      return;
    }
    setTeam(res.team);
    onTeamChanged?.(res.team.seatsUsed);
    setLoading(false);
  }, [planId, onTeamChanged]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail) {
      setFormError('Please enter your co-founder’s email address.');
      return;
    }

    setIsSending(true);
    const res = await sendCofounderInviteAction({
      planId,
      email: trimmedEmail,
      note: noteInput.trim() || undefined,
    });
    setIsSending(false);

    if (!res.ok) {
      setFormError(res.error || 'Could not send invite.');
      return;
    }

    setEmailInput('');
    setNoteInput('');
    if (res.inviteUrl) {
      setLatestInviteUrl(res.inviteUrl);
      setLatestInviteEmail(trimmedEmail);
    }
    await loadTeam();
  };

  const handleResend = async (collab: PlanCollaboratorSummary) => {
    setBusyRowId(collab.id);
    setFormError(null);
    const res = await resendCofounderInviteAction({
      planId,
      collaboratorId: collab.id,
    });
    setBusyRowId(null);

    if (!res.ok) {
      setFormError(res.error || 'Could not resend invite.');
      return;
    }
    if (res.inviteUrl) {
      setLatestInviteUrl(res.inviteUrl);
      setLatestInviteEmail(collab.invitedEmail);
    }
    await loadTeam();
  };

  const handleDeleteOrRemove = async (collab: PlanCollaboratorSummary) => {
    setBusyRowId(collab.id);
    setFormError(null);
    const res = await revokeOrRemoveCollaboratorAction({
      planId,
      collaboratorId: collab.id,
    });
    setBusyRowId(null);
    setConfirmDeleteId(null);

    if (!res.ok) {
      setFormError(res.error || 'Could not remove invite.');
      return;
    }
    if (latestInviteEmail === collab.invitedEmail) {
      setLatestInviteUrl(null);
      setLatestInviteEmail(null);
    }
    await loadTeam();
  };

  const seatsUsed = team?.seatsUsed ?? 1;
  const maxSeats = team?.maxSeats ?? 1;
  const seatsPct = Math.min(100, Math.round((seatsUsed / maxSeats) * 100));
  const pendingCount =
    team?.collaborators.filter((c) => c.status === 'PENDING').length ?? 0;
  const joinedCount =
    team?.collaborators.filter((c) => c.status === 'ACCEPTED').length ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to dashboard
        </button>

        <button
          type="button"
          onClick={() => void loadTeam()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Header Banner */}
      <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              <Users className="h-3 w-3" />
              Team &amp; Invites
            </div>
            <h1 className="mt-2.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
              {team?.planTitle || planTitle}
            </h1>
            <p className="mt-1 max-w-xl text-xs text-slate-300 sm:text-sm">
              Invite co-founders to collaborate with full edit access, live
              field-level locking, and their own private Module F profile &amp;
              alignment survey.
            </p>
          </div>

          <div className="min-w-[180px] rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-medium text-slate-400">
                Seats used
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-white">
                {seatsUsed} / {maxSeats}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  seatsUsed >= maxSeats ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
                style={{ width: `${seatsPct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              1 owner · {joinedCount} joined · {pendingCount} pending
            </p>
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>{loadError}</div>
        </div>
      ) : null}

      {/* Latest Invite Link Banner */}
      {latestInviteUrl ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <Check className="h-4 w-4 text-emerald-700" />
                Invite created for {latestInviteEmail}
              </div>
              <p className="mt-1 text-xs text-emerald-800">
                We emailed the invitation. You can also copy and share this
                single-use link directly (valid for 7 days — they can sign up
                with any email address).
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              value={latestInviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl(latestInviteUrl)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy invite link
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {/* Send Invite Form (Owner Only) */}
      {team?.isOwner ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Invite a co-founder
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pending invites reserve a seat until accepted, revoked, or
                expired.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
              <ShieldCheck className="h-3 w-3" />
              Co-Founder · Edit Access
            </span>
          </div>

          {!team.canInviteMore ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs text-amber-950">
                <p className="font-semibold">
                  All {maxSeats} seat{maxSeats > 1 ? 's are' : ' is'} currently
                  used or reserved.
                </p>
                <p className="mt-0.5 text-amber-800">
                  {maxSeats === 1
                    ? 'Upgrade to the Co-Founder 6-Month Program to unlock up to 3 seats.'
                    : 'Delete a pending invite or remove a member below to free a seat.'}
                </p>
              </div>
              {maxSeats === 1 && onOpenUpgradeModal ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenUpgradeModal(
                      'Upgrade to the Co-Founder 6-Month Program to invite up to 3 co-founders.'
                    )
                  }
                  className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  Upgrade to Co-Founder Program
                </button>
              ) : null}
            </div>
          ) : (
            <form onSubmit={handleSendInvite} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cofounder-invite-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Co-founder email address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="cofounder-invite-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="alex@company.com"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cofounder-invite-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Personal note{' '}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="cofounder-invite-note"
                    type="text"
                    maxLength={280}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Jump in and review our Module B market sizing!"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                  />
                </div>
              </div>

              {formError ? (
                <p className="text-xs font-medium text-rose-700">{formError}</p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  They can create an account with any email address once they
                  open the link.
                </p>
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50 sm:w-auto"
                >
                  <UserPlus className="h-4 w-4" />
                  {isSending ? 'Sending invite...' : 'Send Invite'}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {/* Team Members & Invites Table */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Members &amp; Pending Invites
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {1 + (team?.collaborators.length ?? 0)} total
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {/* Owner Row */}
          {team ? (
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {team.owner.name}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    Owner
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {team.owner.email}
                </p>
              </div>
              <span className="text-xs font-medium text-emerald-700">
                Active seat
              </span>
            </div>
          ) : null}

          {/* Collaborator & Invite Rows */}
          {loading && !team ? (
            <div className="px-6 py-8 text-center text-xs text-slate-400">
              Loading team &amp; invites...
            </div>
          ) : team && team.collaborators.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-slate-500">
              No co-founders invited yet. Send your first invite above to
              collaborate on this venture.
            </div>
          ) : (
            team?.collaborators.map((collab) => {
              const isBusy = busyRowId === collab.id;
              const isSelf = collab.userId === team.currentUserId;
              const isConfirming = confirmDeleteId === collab.id;

              return (
                <div
                  key={collab.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {collab.joinedName || collab.invitedEmail}
                      </span>
                      {collab.status === 'ACCEPTED' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <Check className="h-2.5 w-2.5" />
                          Joined
                        </span>
                      ) : collab.status === 'PENDING' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Clock className="h-2.5 w-2.5" />
                          Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Expired
                        </span>
                      )}
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        Co-Founder · Edit
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>
                        {collab.joinedEmail &&
                        collab.joinedEmail.toLowerCase() !==
                          collab.invitedEmail.toLowerCase()
                          ? `${collab.joinedEmail} (invited as ${collab.invitedEmail})`
                          : collab.invitedEmail}
                      </span>
                      <span>·</span>
                      {collab.status === 'ACCEPTED' && collab.acceptedAt ? (
                        <span>Joined {formatShortDate(collab.acceptedAt)}</span>
                      ) : collab.status === 'PENDING' && collab.expiresAt ? (
                        <span>Expires {formatShortDate(collab.expiresAt)}</span>
                      ) : (
                        <span>Sent {formatShortDate(collab.invitedAt)}</span>
                      )}
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex shrink-0 items-center gap-2">
                    {team.isOwner && collab.status !== 'ACCEPTED' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResend(collab)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                        />
                        Resend &amp; Copy Link
                      </button>
                    ) : null}

                    {team.isOwner || isSelf ? (
                      isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteOrRemove(collab)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                          >
                            {isBusy
                              ? 'Removing...'
                              : collab.status === 'ACCEPTED'
                                ? isSelf
                                  ? 'Confirm Leave'
                                  : 'Confirm Remove'
                                : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(collab.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {collab.status === 'ACCEPTED'
                            ? isSelf
                              ? 'Leave'
                              : 'Remove'
                            : 'Delete Invite'}
                        </button>
                      )
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* How Collaboration Works Footer Note */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            Live field-level locking
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            When two founders open the same module, active fields lock
            automatically while someone is typing so nobody overwrites each
            other&rsquo;s work.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Covered by your 6-month program
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Invited co-founders never hit a paywall on this venture. Deleting a
            pending invite or removing a member frees the seat immediately.
          </p>
        </div>
      </div>
    </div>
  );
}
