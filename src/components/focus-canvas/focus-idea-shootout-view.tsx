'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import type { BmcStickyColourKey } from '@/db/schema';
import {
  claimShootoutGuestSeatAction,
  createPlanShootoutBoardAction,
  deleteShootoutBoardAction,
  getShootoutBoardByShareTokenAction,
  listOrEnsurePlanShootoutBoardsAction,
  openShootoutWinnerOnBmcAction,
  pitchShootoutIdeaAction,
  submitShootoutScoreAction,
  updateOrDeleteShootoutIdeaAction,
  updateShootoutOwnerSettingsAction,
  type ShootoutBoardSummaryItem,
  type ShootoutIdeaDto,
  type ShootoutRoomSnapshot,
} from '@/app/actions/shootout';
import { BMC_EIGHT_COLOURS } from '@/components/focus-canvas/focus-team-canvas-view';
import { generateQrCodeSvgString } from '@/lib/qr-code';

const SHOOTOUT_CRITERIA = [
  {
    key: 'painScore' as const,
    label: 'Pain urgency',
    sub: '1 = vitamin · 5 = hair-on-fire',
  },
  {
    key: 'accessScore' as const,
    label: 'Monday access',
    sub: 'Can we reach 10 buyers this week?',
  },
  {
    key: 'speedScore' as const,
    label: 'Ease of V1',
    sub: 'Weeks to test vs heavy R&D',
  },
  {
    key: 'excitementScore' as const,
    label: 'My excitement',
    sub: 'Would I grind on this for 2 yrs?',
  },
];

function getColourStyle(colourKey: BmcStickyColourKey | null | undefined) {
  return (
    BMC_EIGHT_COLOURS.find((c) => c.key === colourKey) || BMC_EIGHT_COLOURS[0]
  );
}

export interface FocusIdeaShootoutViewProps {
  variant: 'workspace' | 'standalone';
  planId?: string;
  planTitle?: string;
  initialSnapshot?: ShootoutRoomSnapshot | null;
  initialShareToken?: string;
  onTriggerPaywall?: (featureLabel: string) => void;
  onSwitchToBmc?: (targetShareToken?: string) => void;
}

export function FocusIdeaShootoutView({
  variant,
  planId,
  initialSnapshot = null,
  initialShareToken,
  onTriggerPaywall,
  onSwitchToBmc,
}: FocusIdeaShootoutViewProps) {
  const [isLoading, setIsLoading] = useState<boolean>(!initialSnapshot);
  const [isLocalPreviewMode, setIsLocalPreviewMode] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [boardsList, setBoardsList] = useState<ShootoutBoardSummaryItem[]>([]);
  const [maxBoardsAllowed, setMaxBoardsAllowed] = useState<number>(1);
  const [snapshot, setSnapshot] = useState<ShootoutRoomSnapshot | null>(
    initialSnapshot
  );

  // Modals
  const [isInviteModalOpen, setIsInviteModalOpen] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState<boolean>(
    Boolean(
      initialSnapshot && initialSnapshot.viewer.role === 'UNCLAIMED_GUEST'
    )
  );
  const [joinName, setJoinName] = useState<string>('');
  const [joinColour, setJoinColour] =
    useState<Exclude<BmcStickyColourKey, 'mentor'>>('mint');
  const [isJoining, setIsJoining] = useState<boolean>(false);

  const [isPitchModalOpen, setIsPitchModalOpen] = useState<boolean>(false);
  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [pitchTitle, setPitchTitle] = useState<string>('');
  const [pitchText, setPitchText] = useState<string>('');
  const [isSubmittingPitch, setIsSubmittingPitch] = useState<boolean>(false);

  const [isNewBoardModalOpen, setIsNewBoardModalOpen] =
    useState<boolean>(false);
  const [newBoardTitle, setNewBoardTitle] = useState<string>('');
  const [isCreatingBoard, setIsCreatingBoard] = useState<boolean>(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isDeletingBoard, setIsDeletingBoard] = useState<boolean>(false);

  const [mentorDraftByIdea, setMentorDraftByIdea] = useState<
    Record<string, string>
  >({});
  const [isOpeningBmcWinner, setIsOpeningBmcWinner] = useState<boolean>(false);

  // Initial load in Workspace mode
  useEffect(() => {
    if (variant !== 'workspace' || !planId) return;
    let cancelled = false;
    async function load(attempt = 0) {
      setIsLoading(true);
      setErrorBanner(null);
      try {
        const res = await Promise.race([
          listOrEnsurePlanShootoutBoardsAction(planId!),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('LOAD_TIMEOUT')), 6000)
          ),
        ]);
        if (cancelled) return;
        if (res.isLocalPreview) {
          setIsLocalPreviewMode(true);
          return;
        }
        if (!res.ok) {
          setErrorBanner(res.error || 'Could not load Idea Shootout.');
          return;
        }
        setIsLocalPreviewMode(false);
        setMaxBoardsAllowed(res.maxBoardsAllowed);
        setBoardsList(res.boards);
        if (res.activeSnapshot) {
          setSnapshot(res.activeSnapshot);
        }
      } catch (err) {
        if (cancelled) return;
        if (attempt < 2) {
          setTimeout(() => {
            if (!cancelled) void load(attempt + 1);
          }, 200);
          return;
        }
        setErrorBanner(
          err instanceof Error && err.message !== 'LOAD_TIMEOUT'
            ? err.message
            : 'Could not load Idea Shootout. Please refresh and try again.'
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    const startTimer = setTimeout(() => {
      if (!cancelled) void load(0);
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [variant, planId]);

  // Auto-open join modal for unclaimed guests & pick first available colour
  useEffect(() => {
    if (!snapshot) return;
    const claimed = new Set(
      snapshot.participants
        .filter((p) => !p.isMentor)
        .map((p) => p.colourKey)
    );
    const openCol = BMC_EIGHT_COLOURS.find((c) => !claimed.has(c.key));
    if (openCol && claimed.has(joinColour)) {
      setJoinColour(openCol.key);
    }
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST' && !snapshot.board.isLocked) {
      setIsJoinModalOpen(true);
    }
  }, [snapshot?.viewer.role, snapshot?.board.id, snapshot?.board.isLocked]);

  // Real-time SSE sync + focus refresh + 3s fallback poll
  const activeShareToken =
    snapshot?.board.shareToken || initialShareToken || '';

  useEffect(() => {
    if (!activeShareToken || isLocalPreviewMode) return;
    let cancelled = false;
    let inFlight = false;
    const pullLatest = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const res = await getShootoutBoardByShareTokenAction(activeShareToken);
        if (!cancelled && res.ok && res.snapshot) {
          setSnapshot(res.snapshot);
        }
      } catch {
        // Silent retry
      } finally {
        inFlight = false;
      }
    };

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource(
        `/api/shootout/${encodeURIComponent(activeShareToken)}/stream`
      );
      es.onmessage = (ev) => {
        if (cancelled) return;
        try {
          const data = JSON.parse(ev.data) as { type?: string };
          if (data.type === 'shootout_updated') {
            void pullLatest();
          }
        } catch {
          void pullLatest();
        }
      };
    }

    const onVisible = () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      void pullLatest();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    const interval = setInterval(() => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      void pullLatest();
    }, 3000);

    return () => {
      cancelled = true;
      if (es) es.close();
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
    };
  }, [activeShareToken, isLocalPreviewMode]);

  // Dismiss any open modal on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isDeleteModalOpen) {
        setIsDeleteModalOpen(false);
      } else if (isNewBoardModalOpen) {
        setIsNewBoardModalOpen(false);
      } else if (isPitchModalOpen) {
        setIsPitchModalOpen(false);
        setEditingIdeaId(null);
      } else if (isInviteModalOpen) {
        setIsInviteModalOpen(false);
      } else if (isJoinModalOpen) {
        setIsJoinModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isDeleteModalOpen,
    isNewBoardModalOpen,
    isPitchModalOpen,
    isInviteModalOpen,
    isJoinModalOpen,
  ]);

  const teammateSeats = useMemo(
    () => (snapshot?.participants || []).filter((p) => !p.isMentor),
    [snapshot?.participants]
  );
  const mentorSeats = useMemo(
    () => (snapshot?.participants || []).filter((p) => p.isMentor),
    [snapshot?.participants]
  );

  const shareUrl = useMemo(() => {
    if (!snapshot) return '';
    if (typeof window === 'undefined') {
      return `/shootout/${snapshot.board.shareToken}`;
    }
    return `${window.location.origin}/shootout/${snapshot.board.shareToken}`;
  }, [snapshot?.board.shareToken]);

  const qrSvgMarkup = useMemo(() => {
    if (!shareUrl || isLocalPreviewMode) return '';
    try {
      return generateQrCodeSvgString(shareUrl, {
        sizePx: 124,
        quietZoneModules: 2,
        darkColor: '#0b1120',
        lightColor: '#ffffff',
      });
    } catch {
      return '';
    }
  }, [shareUrl, isLocalPreviewMode]);

  async function handleSwitchBoard(token: string) {
    if (!token || token === snapshot?.board.shareToken) return;
    setIsLoading(true);
    const res = await getShootoutBoardByShareTokenAction(token);
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    } else if (res.error) {
      setErrorBanner(res.error);
    }
    setIsLoading(false);
  }

  async function handleRequestNewBoard() {
    if (boardsList.length >= maxBoardsAllowed) {
      if (onTriggerPaywall) {
        onTriggerPaywall(
          `Create Multiple Idea Shootouts (Free plan includes ${maxBoardsAllowed} room)`
        );
      } else {
        setErrorBanner(
          `Your current plan includes ${maxBoardsAllowed} Idea Shootout room.`
        );
      }
      return;
    }
    setNewBoardTitle(`Shootout ${boardsList.length + 1}: New Round`);
    setIsNewBoardModalOpen(true);
  }

  async function handleConfirmCreateBoard(e: React.FormEvent) {
    e.preventDefault();
    if (!planId) return;
    setIsCreatingBoard(true);
    const res = await createPlanShootoutBoardAction({
      planId,
      title: newBoardTitle.trim() || undefined,
    });
    setIsCreatingBoard(false);
    if (res.paywallRequired) {
      setIsNewBoardModalOpen(false);
      if (onTriggerPaywall) {
        onTriggerPaywall('Unlock Multiple Idea Shootouts');
      } else if (res.error) {
        setErrorBanner(res.error);
      }
      return;
    }
    if (!res.ok || !res.board || !res.snapshot) {
      setErrorBanner(res.error || 'Could not create shootout.');
      return;
    }
    setBoardsList((prev) => [...prev, res.board!]);
    setSnapshot(res.snapshot);
    setIsNewBoardModalOpen(false);
  }

  async function handleClaimSeat(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot || !joinName.trim()) return;
    setIsJoining(true);
    setErrorBanner(null);
    const res = await claimShootoutGuestSeatAction({
      shareToken: snapshot.board.shareToken,
      displayName: joinName.trim(),
      colourKey: joinColour,
    });
    setIsJoining(false);
    if (!res.ok || !res.snapshot) {
      setErrorBanner(res.error || 'Could not join shootout.');
      return;
    }
    setSnapshot(res.snapshot);
    setIsJoinModalOpen(false);
  }

  async function handleRejoinSeat(participantId: string) {
    if (!snapshot) return;
    setIsJoining(true);
    const res = await claimShootoutGuestSeatAction({
      shareToken: snapshot.board.shareToken,
      displayName: 'Rejoin',
      colourKey: 'canary',
      rejoinParticipantId: participantId,
    });
    setIsJoining(false);
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
      setIsJoinModalOpen(false);
    }
  }

  async function handleSubmitPitch(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot || !pitchTitle.trim()) return;
    setIsSubmittingPitch(true);
    setErrorBanner(null);
    const res = editingIdeaId
      ? await updateOrDeleteShootoutIdeaAction({
          shareToken: snapshot.board.shareToken,
          ideaId: editingIdeaId,
          action: 'UPDATE',
          title: pitchTitle.trim(),
          pitchText: pitchText.trim(),
        })
      : await pitchShootoutIdeaAction({
          shareToken: snapshot.board.shareToken,
          title: pitchTitle.trim(),
          pitchText: pitchText.trim(),
        });
    setIsSubmittingPitch(false);
    if (!res.ok || !res.snapshot) {
      setErrorBanner(
        res.error ||
          (editingIdeaId
            ? 'Could not update pitch.'
            : 'Could not submit pitch.')
      );
      return;
    }
    setSnapshot(res.snapshot);
    setEditingIdeaId(null);
    setPitchTitle('');
    setPitchText('');
    setIsPitchModalOpen(false);
  }

  async function handleSetScore(
    idea: ShootoutIdeaDto,
    critKey: 'painScore' | 'accessScore' | 'speedScore' | 'excitementScore',
    val: number
  ) {
    if (!snapshot || snapshot.board.isLocked || snapshot.board.phase !== 'BLIND')
      return;
    if (idea.isOwnPitch) return;
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST') {
      setIsJoinModalOpen(true);
      return;
    }
    if (snapshot.viewer.participant?.isMentor) return;

    const base = idea.myScore || {
      painScore: 3,
      accessScore: 3,
      speedScore: 3,
      excitementScore: 3,
    };
    const next = { ...base, [critKey]: val };

    // Optimistic local update
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            ideas: prev.ideas.map((it) =>
              it.id === idea.id ? { ...it, myScore: next } : it
            ),
          }
        : prev
    );

    const res = await submitShootoutScoreAction({
      shareToken: snapshot.board.shareToken,
      ideaId: idea.id,
      ...next,
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    } else if (!res.ok && res.error) {
      setErrorBanner(res.error);
    }
  }

  async function handleFlipPhase() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;
    const nextPhase = snapshot.board.phase === 'BLIND' ? 'REVEALED' : 'BLIND';
    const res = await updateShootoutOwnerSettingsAction({
      boardId: snapshot.board.id,
      phase: nextPhase,
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    } else if (res.error) {
      setErrorBanner(res.error);
    }
  }

  async function handleToggleLock() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;
    const res = await updateShootoutOwnerSettingsAction({
      boardId: snapshot.board.id,
      isLocked: !snapshot.board.isLocked,
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    }
  }

  async function handleRegenerateLink() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;
    const res = await updateShootoutOwnerSettingsAction({
      boardId: snapshot.board.id,
      regenerateShareToken: true,
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
      setBoardsList((prev) =>
        prev.map((b) =>
          b.id === snapshot.board.id
            ? { ...b, shareToken: res.snapshot!.board.shareToken }
            : b
        )
      );
    }
  }

  async function handleConfirmDeleteBoard() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;
    setIsDeletingBoard(true);
    const res = await deleteShootoutBoardAction({ boardId: snapshot.board.id });
    setIsDeletingBoard(false);
    setIsDeleteModalOpen(false);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not delete shootout.');
      return;
    }
    if (variant === 'standalone') {
      window.location.href = '/workspace?view=idea_shootout';
      return;
    }
    if (res.boards) setBoardsList(res.boards);
    if (res.nextActiveSnapshot) setSnapshot(res.nextActiveSnapshot);
  }

  async function handleDeletePitch(ideaId: string) {
    if (!snapshot) return;
    const res = await updateOrDeleteShootoutIdeaAction({
      shareToken: snapshot.board.shareToken,
      ideaId,
      action: 'DELETE',
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    } else if (res.error) {
      setErrorBanner(res.error);
    }
  }

  async function handleSaveMentorNote(ideaId: string) {
    if (!snapshot) return;
    const noteText = mentorDraftByIdea[ideaId] ?? '';
    const res = await updateOrDeleteShootoutIdeaAction({
      shareToken: snapshot.board.shareToken,
      ideaId,
      action: 'SET_MENTOR_NOTE',
      mentorNote: noteText,
    });
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
    } else if (res.error) {
      setErrorBanner(res.error);
    }
  }

  async function handleOpenWinnerOnBmc(winner: ShootoutIdeaDto) {
    if (!snapshot) return;
    setIsOpeningBmcWinner(true);
    setErrorBanner(null);
    const res = await openShootoutWinnerOnBmcAction({
      planId: snapshot.board.planId,
      winningTitle: winner.title,
      winningPitch: winner.pitchText,
    });
    setIsOpeningBmcWinner(false);
    if (res.paywallRequired) {
      if (onTriggerPaywall) {
        onTriggerPaywall(
          res.error || 'Unlock Multiple Team Canvas Boards to launch a new BMC'
        );
      } else if (res.error) {
        setErrorBanner(res.error);
      }
      return;
    }
    if (!res.ok || !res.bmcShareToken) {
      setErrorBanner(res.error || 'Could not open 9-Block BMC.');
      return;
    }
    if (onSwitchToBmc) {
      onSwitchToBmc(res.bmcShareToken);
    } else {
      window.location.href = `/canvas/${res.bmcShareToken}`;
    }
  }

  if (isLocalPreviewMode) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-surface p-6">
        <div className="max-w-md space-y-3 rounded-2xl border border-line bg-white p-6 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Create a Free Account to Run Live Idea Shootouts
          </h2>
          <p className="text-xs leading-relaxed text-slate-500">
            Idea Shootouts sync blind ballots across up to 8 teammates in real
            time via a shareable link and QR code.
          </p>
          <Link
            href="/register"
            className="inline-block rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white"
          >
            Create Free Account →
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading && !snapshot) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-surface p-8">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading Team Idea Shootout...</span>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-surface p-8">
        <div className="max-w-md space-y-3 rounded-2xl border border-line bg-white p-6 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Idea Shootout Unavailable
          </h2>
          <p className="text-xs text-slate-500">
            {errorBanner || 'This shootout link could not be loaded.'}
          </p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Startup Preflight
          </Link>
        </div>
      </div>
    );
  }

  const isRevealed = snapshot.board.phase === 'REVEALED';
  const isMentor = Boolean(snapshot.viewer.participant?.isMentor);
  const votersCount = Math.max(1, snapshot.totalVotersCount);
  const ringCircumference = 97.4;
  const ringOffset = Number(
    (
      ringCircumference *
      (1 - Math.min(1, snapshot.ballotsCompletedCount / votersCount))
    ).toFixed(1)
  );

  // Find spiciest disagreement across revealed ideas
  const spiciestSplit = isRevealed
    ? snapshot.ideas
        .filter((it) => it.revealedStats?.maxSpread)
        .sort(
          (a, b) =>
            (b.revealedStats?.maxSpread?.diff || 0) -
            (a.revealedStats?.maxSpread?.diff || 0)
        )[0] || null
    : null;

  return (
    <div className="min-h-full bg-surface text-slate-900">
      {/* Standalone Shared-Link Top Header */}
      {variant === 'standalone' && (
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 border-r border-line pr-3"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Send className="h-3.5 w-3.5" />
              </span>
              <span className="text-sm font-black tracking-tight text-slate-900">
                Startup <span className="text-emerald-800">Preflight</span>
              </span>
            </Link>
            <div className="truncate text-sm font-semibold text-slate-900">
              {snapshot.board.planTitle}
              <span className="ml-2 text-xs font-normal text-slate-400">
                {snapshot.board.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {snapshot.viewer.participant ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-slate-700">
                {snapshot.viewer.participant.isMentor ? (
                  <span className="font-semibold text-emerald-800">
                    🎓 {snapshot.viewer.participant.displayName}
                  </span>
                ) : (
                  <>
                    <span
                      className={`h-2.5 w-2.5 rounded-full border border-black/15 ${
                        getColourStyle(snapshot.viewer.participant.colourKey)
                          .swatchClass
                      }`}
                    />
                    <span>{snapshot.viewer.participant.displayName}</span>
                  </>
                )}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setIsJoinModalOpen(true)}
                className="rounded-xl bg-[#2F6846] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#245237]"
              >
                Claim Teammate Pad
              </button>
            )}
          </div>
        </header>
      )}

      <div className="mx-auto max-w-[1320px] space-y-5 px-4 pb-16 pt-6 sm:px-7">
        {errorBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* DARK HERO BANNER (Exact Port 3001 Focus Canvas Shell) */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#0B1120] p-6 text-white sm:p-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Day-0 Team Lab · 1 pitch per teammate · No self-scoring</span>
              <span>·</span>
              <span
                className={
                  isRevealed
                    ? 'font-medium text-[#6EE7B7]'
                    : 'font-medium text-amber-300'
                }
              >
                {isRevealed
                  ? '🏆 Leaderboard revealed'
                  : '🔒 Blind scoring active (anonymous pitches)'}
              </span>
            </div>

            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
              Pitch anonymously. Score silently. Reveal the winner.
            </h1>

            <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
              Each teammate pitches 1 candidate idea anonymously and privately
              rates everyone else’s ideas 1–5. When ready, the Owner flips the
              Leaderboard to automatically reveal who pitched each idea and your
              #1 bet.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {/* Pitch CTA (1 pitch per teammate, disabled once pitched or when revealed/mentor) */}
              {!isRevealed && !snapshot.board.isLocked && !isMentor && (
                <button
                  type="button"
                  disabled={snapshot.viewer.hasPitchedOwnIdea}
                  onClick={() => {
                    if (snapshot.viewer.role === 'UNCLAIMED_GUEST') {
                      setIsJoinModalOpen(true);
                      return;
                    }
                    setIsPitchModalOpen(true);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                    snapshot.viewer.hasPitchedOwnIdea
                      ? 'cursor-default border border-emerald-800 bg-emerald-950/60 text-[#6EE7B7]'
                      : 'bg-[#52AD78] text-[#052E16] hover:bg-[#449968]'
                  }`}
                >
                  {snapshot.viewer.hasPitchedOwnIdea ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Your 1 Idea Pitched</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Pitch Candidate Idea</span>
                    </>
                  )}
                </button>
              )}

              {/* Owner-Only Flip & Reveal Toggle */}
              {snapshot.viewer.canManageBoardSettings && (
                <button
                  type="button"
                  onClick={() => void handleFlipPhase()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.14] sm:text-sm"
                >
                  {isRevealed ? (
                    <>
                      <EyeOff className="h-4 w-4 text-amber-300" />
                      <span>Back to Blind Scoring</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4 text-[#6EE7B7]" />
                      <span>Flip &amp; Reveal Leaderboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsInviteModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.09]"
              >
                <span>Share Link &amp; QR</span>
              </button>

              {variant === 'workspace' && boardsList.length > 0 && (
                <select
                  value={snapshot.board.shareToken}
                  onChange={(e) => void handleSwitchBoard(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-white/[0.06] px-3 py-2.5 text-xs font-medium text-white focus:border-[#52AD78] focus:outline-none"
                >
                  {boardsList.map((b) => (
                    <option
                      key={b.id}
                      value={b.shareToken}
                      className="text-slate-900"
                    >
                      {b.title}
                    </option>
                  ))}
                </select>
              )}

              {snapshot.viewer.canManageBoardSettings && (
                <>
                  {variant === 'workspace' && (
                    <button
                      type="button"
                      onClick={() => void handleRequestNewBoard()}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/[0.09]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New shootout</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleLock()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/[0.09]"
                  >
                    {snapshot.board.isLocked ? (
                      <>
                        <Unlock className="h-3.5 w-3.5 text-[#6EE7B7]" />
                        <span>Unlock</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Lock</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-900/50 bg-rose-950/30 px-3 py-2.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right Radial Ballot Progress Ring */}
          <div className="flex w-full shrink-0 items-center gap-5 rounded-2xl border border-white/[0.06] bg-white/[0.04] px-6 py-4 lg:w-auto">
            <div className="relative flex h-20 w-20 items-center justify-center">
              <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="3"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#52AD78"
                  strokeWidth="3"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="num absolute text-base font-semibold text-white">
                {snapshot.ballotsCompletedCount}/{snapshot.totalVotersCount}
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-white">
                Ballots complete
              </div>
              <div className="text-[11px] text-slate-400">
                {snapshot.ideas.length} contender
                {snapshot.ideas.length === 1 ? '' : 's'} pitched
              </div>
              <div className="text-[11px] text-[#6EE7B7]">
                {teammateSeats.length}/8 pads · 🎓 {mentorSeats.length} mentor
              </div>
            </div>
          </div>
        </section>

        {/* Room Status & Teammates Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-slate-400">In room:</span>
            {teammateSeats.map((p) => {
              const col = getColourStyle(p.colourKey);
              const isMe = snapshot.viewer.participant?.id === p.id;
              return (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                    isMe
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-line bg-white text-slate-700'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full border border-black/15 ${col.swatchClass}`}
                  />
                  <span>{p.displayName}</span>
                  {p.ballotComplete && (
                    <span className="text-[10px] text-emerald-500">✓</span>
                  )}
                </span>
              );
            })}
            {mentorSeats.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#2F6846] bg-[#0B1120] px-2.5 py-1 text-xs font-medium text-[#6EE7B7]"
              >
                🎓 {m.displayName}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                isRevealed ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
            />
            <span>
              {isRevealed
                ? 'Pitchers and all ballots automatically revealed.'
                : 'Bias shield active: pitcher names & teammates’ scores are hidden until reveal.'}
            </span>
          </div>
        </section>

        {/* EMPTY STATE */}
        {snapshot.ideas.length === 0 ? (
          <section className="rounded-2xl border border-line bg-white p-10 text-center space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              No candidate ideas pitched yet
            </h2>
            <p className="mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
              Share the room link or QR code with your co-founders or classmates.
              Each person pitches 1 idea anonymously, then everyone silently
              scores the other ideas 1–5.
            </p>
            {!isMentor && !snapshot.board.isLocked && (
              <button
                type="button"
                onClick={() => {
                  if (snapshot.viewer.role === 'UNCLAIMED_GUEST') {
                    setIsJoinModalOpen(true);
                    return;
                  }
                  setIsPitchModalOpen(true);
                }}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#245237]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Pitch First Candidate Idea</span>
              </button>
            )}
          </section>
        ) : !isRevealed ? (
          /* =========================================================
             PHASE 1: BLIND SCORING GRID (100% ANONYMOUS PITCHES)
             ========================================================= */
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {snapshot.ideas.map((idea, idx) => {
              const myScore = idea.myScore;
              const myTotal = myScore
                ? myScore.painScore +
                  myScore.accessScore +
                  myScore.speedScore +
                  myScore.excitementScore
                : null;
              const canDelete =
                !snapshot.board.isLocked &&
                (idea.isOwnPitch || snapshot.viewer.canManageBoardSettings);

              return (
                <article
                  key={idea.id}
                  className="flex flex-col justify-between space-y-4 rounded-2xl border border-line bg-white p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {idea.isOwnPitch ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6EE7B7] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                          🔒 Your pitch (Anonymous to team)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          🔒 Anonymous pitch
                        </span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <span className="num text-xs text-slate-400">
                          #{idx + 1}
                        </span>
                        {canDelete && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIdeaId(idea.id);
                                setPitchTitle(idea.title);
                                setPitchText(idea.pitchText);
                                setIsPitchModalOpen(true);
                              }}
                              title="Edit pitch"
                              aria-label="Edit pitch"
                              className="rounded p-1 text-slate-400 hover:bg-surface hover:text-[#2F6846]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeletePitch(idea.id)}
                              title="Remove pitch"
                              aria-label="Remove pitch"
                              className="rounded p-1 text-slate-400 hover:bg-surface hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div>
                      <h2 className="text-base font-semibold leading-snug text-slate-900">
                        {idea.title}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {idea.pitchText}
                      </p>
                    </div>

                    {/* Cohort Mentor Reality-Check Note */}
                    {idea.mentorNote ? (
                      <div className="rounded-xl border-l-4 border-[#52AD78] bg-[#0B1120] p-3 text-xs text-slate-100">
                        <div className="mb-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                          🎓 Cohort Mentor · {idea.mentorAuthorName || 'Mentor'}
                        </div>
                        <p className="leading-relaxed">{idea.mentorNote}</p>
                      </div>
                    ) : null}

                    {isMentor && !snapshot.board.isLocked && (
                      <div className="space-y-1.5 pt-1">
                        <textarea
                          rows={2}
                          value={
                            mentorDraftByIdea[idea.id] ?? idea.mentorNote ?? ''
                          }
                          onChange={(e) =>
                            setMentorDraftByIdea((prev) => ({
                              ...prev,
                              [idea.id]: e.target.value,
                            }))
                          }
                          placeholder="Add a 🎓 Mentor reality-check note (grant fit, market risk)..."
                          className="w-full rounded-xl border border-line bg-surface p-2.5 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveMentorNote(idea.id)}
                          className="rounded-lg bg-[#0B1120] px-3 py-1.5 text-[11px] font-semibold text-[#6EE7B7] hover:bg-slate-800"
                        >
                          Save Mentor Note
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Scoring Section */}
                  {isMentor ? (
                    <div className="rounded-xl border border-line bg-surface p-3 text-center text-xs text-slate-500">
                      Mentors leave reality-check notes above without skewing
                      student scores.
                    </div>
                  ) : idea.isOwnPitch ? (
                    <div className="rounded-xl border border-line bg-surface p-3.5 text-center text-xs text-slate-500">
                      <strong className="text-slate-700">
                        Self-scoring disabled
                      </strong>{' '}
                      — your teammates are scoring this anonymously.
                    </div>
                  ) : (
                    <div className="space-y-2.5 border-t border-line pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          Your private ballot
                        </span>
                        <span
                          className={`num rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            myTotal !== null
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-surface text-slate-400'
                          }`}
                        >
                          {myTotal !== null ? `${myTotal}/20` : 'Not scored'}
                        </span>
                      </div>

                      {SHOOTOUT_CRITERIA.map((c) => {
                        const val = myScore ? myScore[c.key] : 0;
                        return (
                          <div
                            key={c.key}
                            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-900">
                                {c.label}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {c.sub}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  disabled={snapshot.board.isLocked}
                                  onClick={() =>
                                    void handleSetScore(idea, c.key, n)
                                  }
                                  className={`num h-6 w-6 rounded-lg text-xs font-semibold transition ${
                                    n <= val
                                      ? 'bg-[#2F6846] text-white'
                                      : 'border border-line bg-white text-slate-400 hover:border-slate-300'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ) : (
          /* =========================================================
             PHASE 2: REVEALED LEADERBOARD (AUTOMATIC PITCHER REVEAL)
             ========================================================= */
          <section className="space-y-4">
            {spiciestSplit?.revealedStats?.maxSpread && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-amber-950">
                    ⚡ Co-Founder Alignment Split Detected
                  </div>
                  <p className="text-xs text-amber-900">
                    On <strong>&ldquo;{spiciestSplit.title}&rdquo;</strong>,{' '}
                    <strong>
                      {spiciestSplit.revealedStats.maxSpread.highWho}
                    </strong>{' '}
                    rated{' '}
                    <em>
                      {spiciestSplit.revealedStats.maxSpread.criterionLabel}
                    </em>{' '}
                    <strong>
                      {spiciestSplit.revealedStats.maxSpread.highVal}/5
                    </strong>{' '}
                    while{' '}
                    <strong>
                      {spiciestSplit.revealedStats.maxSpread.lowWho}
                    </strong>{' '}
                    rated it{' '}
                    <strong>
                      {spiciestSplit.revealedStats.maxSpread.lowVal}/5
                    </strong>
                    . Worth a 3-minute chat before committing!
                  </p>
                </div>
                <span className="num rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900">
                  {spiciestSplit.revealedStats.maxSpread.diff}-point gap
                </span>
              </div>
            )}

            {snapshot.ideas.map((idea, idx) => {
              const stats = idea.revealedStats;
              const isWinner = idx === 0;
              const pitcherCol = getColourStyle(idea.pitcherColourKey);

              return (
                <div
                  key={idea.id}
                  className={`rounded-2xl border bg-white p-6 ${
                    isWinner
                      ? 'border-[#2F6846] ring-1 ring-[#2F6846]'
                      : 'border-line'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                    <div className="max-w-2xl space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                            isWinner
                              ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]'
                              : 'border-line bg-surface text-slate-600'
                          }`}
                        >
                          {idx === 0
                            ? '🥇 #1 Team Winner'
                            : idx === 1
                              ? '🥈 #2 Runner-Up'
                              : `#${idx + 1} Contender`}
                        </span>
                        {idea.pitcherName && (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 ${pitcherCol.bgClass} ${pitcherCol.borderClass}`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full border border-black/15 ${pitcherCol.swatchClass}`}
                            />
                            Pitched by {idea.pitcherName}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        {idea.title}
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-500">
                        {idea.pitchText}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div
                          className={`num text-3xl font-bold ${
                            isWinner ? 'text-[#065F46]' : 'text-slate-800'
                          }`}
                        >
                          {stats?.convictionPercent ?? 0}%
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {stats?.votersCount || 0} peer ballot
                          {stats?.votersCount === 1 ? '' : 's'}
                        </div>
                      </div>

                      {isWinner && snapshot.viewer.canManageBoardSettings && (
                        <button
                          type="button"
                          disabled={isOpeningBmcWinner}
                          onClick={() => void handleOpenWinnerOnBmc(idea)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#245237] disabled:opacity-60"
                        >
                          <span>
                            {isOpeningBmcWinner
                              ? 'Opening BMC...'
                              : 'Open Winner on 9-Block BMC'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {stats && (
                    <div className="mt-4 grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
                        {[
                          { label: 'Pain urgency', val: stats.avgPain },
                          { label: 'Monday access', val: stats.avgAccess },
                          { label: 'Ease of V1', val: stats.avgSpeed },
                          { label: 'Excitement', val: stats.avgExcitement },
                        ].map((m) => (
                          <div
                            key={m.label}
                            className="rounded-xl border border-line bg-surface p-3"
                          >
                            <div className="text-[11px] text-slate-500">
                              {m.label}
                            </div>
                            <div className="num mt-1 text-base font-semibold text-slate-900">
                              {m.val}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / 5
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                              <div
                                className="h-1.5 rounded-full bg-[#2F6846]"
                                style={{ width: `${(m.val / 5) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2 rounded-xl border border-line bg-surface p-3 lg:col-span-5">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Peer ballots (self-scores excluded)
                        </div>
                        {stats.ballots.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            No teammate ballots submitted for this idea yet.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {stats.ballots.map((b) => {
                              const col = getColourStyle(b.colourKey);
                              return (
                                <div
                                  key={b.participantId}
                                  className="flex items-center justify-between rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <span className="flex items-center gap-1.5 truncate font-medium text-slate-800">
                                    <span
                                      className={`h-2.5 w-2.5 shrink-0 rounded-full border border-black/15 ${col.swatchClass}`}
                                    />
                                    <span className="truncate">
                                      {b.displayName}
                                    </span>
                                  </span>
                                  <span className="num shrink-0 font-semibold text-slate-900">
                                    {b.totalOutOf20}/20
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {idea.mentorNote && (
                    <div className="mt-4 rounded-xl border-l-4 border-[#52AD78] bg-[#0B1120] p-3 text-xs text-slate-100">
                      <span className="font-semibold text-[#6EE7B7]">
                        🎓 Mentor ({idea.mentorAuthorName || 'Cohort Staff'}):
                      </span>{' '}
                      {idea.mentorNote}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>

      {/* =========================================================
          MODAL 1: PITCH CANDIDATE IDEA (1 PER TEAMMATE)
         ========================================================= */}
      {isPitchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitPitch}
            className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                  Anonymous until reveal
                </span>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                  {editingIdeaId
                    ? 'Edit Your Candidate Idea'
                    : 'Pitch Your 1 Candidate Idea'}
                </h3>
                <p className="text-xs text-slate-500">
                  Your name stays hidden while teammates score so everyone
                  evaluates purely on merit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPitchModalOpen(false);
                  setEditingIdeaId(null);
                }}
                className="rounded-lg border border-line p-1.5 text-slate-500 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Idea working title
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={pitchTitle}
                  onChange={(e) => setPitchTitle(e.target.value)}
                  placeholder="e.g., VetScribe — 1-Tap SOAP Notes for Vets"
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Who has the pain &amp; how do we solve it?
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={480}
                  value={pitchText}
                  onChange={(e) => setPitchText(e.target.value)}
                  placeholder="1–2 plain-English sentences on the customer, their frustration, and your wedge..."
                  className="w-full rounded-xl border border-line bg-surface p-3 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsPitchModalOpen(false);
                  setEditingIdeaId(null);
                }}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingPitch || !pitchTitle.trim()}
                className="rounded-xl bg-[#2F6846] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245237] disabled:opacity-50"
              >
                {isSubmittingPitch
                  ? editingIdeaId
                    ? 'Saving...'
                    : 'Submitting...'
                  : editingIdeaId
                    ? 'Save Changes →'
                    : 'Submit Anonymous Pitch →'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================
          MODAL 2: SHARE LINK & DESK QR CODE
         ========================================================= */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
              <div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                  One unified link
                </span>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                  Invite teammates &amp; cohort mentor
                </h3>
                <p className="text-xs text-slate-500">
                  Teammates enter their name, pitch 1 anonymous idea, and score
                  privately. Cohort Mentors unlock their 🎓 badge automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(false)}
                className="rounded-lg border border-line p-1.5 text-slate-500 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-base text-slate-800 sm:text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl).catch(() => {});
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1600);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#245237]"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-12">
              <div className="flex justify-center sm:col-span-4">
                {qrSvgMarkup ? (
                  <div
                    className="overflow-hidden rounded-xl border border-line bg-white p-2"
                    dangerouslySetInnerHTML={{ __html: qrSvgMarkup }}
                  />
                ) : null}
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 sm:col-span-8">
                <div className="font-semibold text-slate-900">
                  Scan across the desk
                </div>
                <p>
                  Teammates scan this QR code on their laptop or phone to join
                  and submit their private 1–5 ballots.
                </p>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="num font-semibold text-slate-800">
                    {teammateSeats.length} of 8 pads claimed
                  </span>
                  {snapshot.viewer.canManageBoardSettings && (
                    <button
                      type="button"
                      onClick={() => void handleRegenerateLink()}
                      className="font-semibold text-slate-700 underline"
                    >
                      Reset link
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: TEAMMATE 8-COLOUR JOIN GATE
         ========================================================= */}
      {isJoinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                  {snapshot.board.planTitle}
                </span>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                  Join Idea Shootout
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your first name and pick a colour pad (max 8 teammates).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsJoinModalOpen(false)}
                className="rounded-lg border border-line p-1.5 text-slate-500 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {teammateSeats.length < 8 ? (
              <form onSubmit={handleClaimSeat} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Your first name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={36}
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="e.g., Aoife"
                    className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BMC_EIGHT_COLOURS.map((c) => {
                    const taken = teammateSeats.find(
                      (s) => s.colourKey === c.key
                    );
                    const isSelected = !taken && joinColour === c.key;
                    if (taken) {
                      return (
                        <div
                          key={c.key}
                          className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-xs opacity-60"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`h-3.5 w-3.5 rounded-full border border-black/15 ${c.swatchClass}`}
                            />
                            <span className="text-slate-400 line-through">
                              {c.label}
                            </span>
                          </span>
                          <span className="max-w-[70px] truncate text-[10px] text-slate-400">
                            {taken.displayName}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setJoinColour(c.key)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          isSelected
                            ? 'border-[#2F6846] bg-[#ECFDF5] font-semibold text-[#065F46]'
                            : 'border-line bg-white text-slate-800 hover:bg-surface'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`h-3.5 w-3.5 rounded-full border border-black/15 ${c.swatchClass}`}
                          />
                          <span>{c.label}</span>
                        </span>
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={isJoining || !joinName.trim()}
                  className="w-full rounded-xl bg-[#2F6846] py-2.5 text-xs font-semibold text-white hover:bg-[#245237] disabled:opacity-50"
                >
                  {isJoining ? 'Joining...' : 'Join Shootout →'}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                All 8 pads are claimed. Rejoin your existing name below if you
                switched devices.
              </div>
            )}

            {teammateSeats.filter((s) => !s.isOwner).length > 0 && (
              <div className="space-y-1.5 border-t border-line pt-3">
                <div className="text-[11px] font-medium text-slate-500">
                  Switched device? Rejoin your pad:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {teammateSeats
                    .filter((s) => !s.isOwner)
                    .map((s) => {
                      const col = getColourStyle(s.colourKey);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => void handleRejoinSeat(s.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white"
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${col.swatchClass}`}
                          />
                          <span>{s.displayName}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-[11px] text-slate-600">
              <span>
                🎓 <strong>Cohort Mentor?</strong> Assigned staff don’t use a
                slot.
              </span>
              <Link
                href={
                  snapshot.board.cohortInfo
                    ? `/accelerator/${snapshot.board.cohortInfo.cohortId}?next=${encodeURIComponent(
                        `/shootout/${snapshot.board.shareToken}`
                      )}`
                    : `/login?next=${encodeURIComponent(
                        `/shootout/${snapshot.board.shareToken}`
                      )}`
                }
                className="shrink-0 font-semibold text-[#065F46] hover:underline"
              >
                Sign in →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: NEW SHOOTOUT */}
      {isNewBoardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleConfirmCreateBoard}
            className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Create New Idea Shootout
              </h3>
              <button
                type="button"
                onClick={() => setIsNewBoardModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              maxLength={80}
              value={newBoardTitle}
              onChange={(e) => setNewBoardTitle(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNewBoardModalOpen(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingBoard}
                className="rounded-xl bg-[#2F6846] px-4 py-2 text-xs font-semibold text-white"
              >
                {isCreatingBoard ? 'Creating...' : 'Create Shootout →'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: OWNER-ONLY DELETE SHOOTOUT */}
      {isDeleteModalOpen && snapshot.viewer.canManageBoardSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Delete Idea Shootout?
              </h3>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Permanently delete{' '}
              <strong className="text-slate-900">{snapshot.board.title}</strong>{' '}
              and all {snapshot.ideas.length} pitched idea
              {snapshot.ideas.length === 1 ? '' : 's'} &amp; ballots?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingBoard}
                onClick={() => void handleConfirmDeleteBoard()}
                className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {isDeletingBoard ? 'Deleting...' : 'Yes, Delete Shootout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
