'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  FileCheck2,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import type {
  BmcBlockKey,
  BmcStickyColourKey,
  BmcSynthesizedBrief,
} from '@/db/schema';
import {
  addBmcStickyNoteAction,
  claimBmcGuestSeatAction,
  createPlanBmcBoardAction,
  deleteBmcBoardAction,
  deleteBmcStickyNoteAction,
  getBmcBoardByShareTokenAction,
  listOrEnsurePlanBmcBoardsAction,
  synthesizeBmcBoardBriefAction,
  updateBmcBoardOwnerSettingsAction,
  updateBmcStickyNoteAction,
  voteBmcStickyNoteAction,
  type BmcBoardRoomSnapshot,
  type BmcBoardSummaryItem,
  type BmcParticipantDto,
  type BmcStickyNoteDto,
} from '@/app/actions/bmc';
import { generateQrCodeSvgString } from '@/lib/qr-code';

export const BMC_EIGHT_COLOURS: Array<{
  key: Exclude<BmcStickyColourKey, 'mentor'>;
  label: string;
  bgClass: string;
  borderClass: string;
  swatchClass: string;
}> = [
  {
    key: 'canary',
    label: 'Canary',
    bgClass: 'bg-[#FEF3C7]',
    borderClass: 'border-[#FCD34D]',
    swatchClass: 'bg-[#FCD34D]',
  },
  {
    key: 'mint',
    label: 'Mint',
    bgClass: 'bg-[#D1FAE5]',
    borderClass: 'border-[#6EE7B7]',
    swatchClass: 'bg-[#6EE7B7]',
  },
  {
    key: 'sky',
    label: 'Sky',
    bgClass: 'bg-[#E0F2FE]',
    borderClass: 'border-[#7DD3FC]',
    swatchClass: 'bg-[#7DD3FC]',
  },
  {
    key: 'coral',
    label: 'Coral',
    bgClass: 'bg-[#FFE4E6]',
    borderClass: 'border-[#FDA4AF]',
    swatchClass: 'bg-[#FDA4AF]',
  },
  {
    key: 'peach',
    label: 'Peach',
    bgClass: 'bg-[#FFEDD5]',
    borderClass: 'border-[#FDBA74]',
    swatchClass: 'bg-[#FDBA74]',
  },
  {
    key: 'teal',
    label: 'Seafoam',
    bgClass: 'bg-[#CCFBF1]',
    borderClass: 'border-[#5EEAD4]',
    swatchClass: 'bg-[#5EEAD4]',
  },
  {
    key: 'sand',
    label: 'Sand',
    bgClass: 'bg-[#F5F5F4]',
    borderClass: 'border-[#D6D3D1]',
    swatchClass: 'bg-[#D6D3D1]',
  },
  {
    key: 'lime',
    label: 'Lime',
    bgClass: 'bg-[#ECFCCB]',
    borderClass: 'border-[#BEF264]',
    swatchClass: 'bg-[#BEF264]',
  },
];

export const BMC_BLOCKS_META: Record<
  BmcBlockKey,
  { title: string; hint: string }
> = {
  partners: {
    title: 'Key Partners',
    hint: 'Who are our key partners & suppliers?',
  },
  activities: {
    title: 'Key Activities',
    hint: 'What key activities does our value prop require?',
  },
  resources: {
    title: 'Key Resources',
    hint: 'Physical, IP, human, or financial assets?',
  },
  value: {
    title: 'Value Propositions',
    hint: 'What core problem do we solve & why pick us?',
  },
  relationships: {
    title: 'Customer Relationships',
    hint: 'Self-serve, community, personal?',
  },
  channels: {
    title: 'Channels',
    hint: 'How do buyers discover, buy & receive?',
  },
  segments: {
    title: 'Customer Segments',
    hint: 'For whom are we creating value first?',
  },
  costs: {
    title: 'Cost Structure',
    hint: 'Main fixed overheads & variable unit costs?',
  },
  revenue: {
    title: 'Revenue Streams',
    hint: 'What are customers truly willing to pay for?',
  },
};

function getColourStyle(colourKey: BmcStickyColourKey) {
  return (
    BMC_EIGHT_COLOURS.find((c) => c.key === colourKey) || BMC_EIGHT_COLOURS[0]
  );
}

function buildLocalDemoSnapshot(
  planId: string,
  planTitle: string,
  founderName: string
): BmcBoardRoomSnapshot {
  const storageKey = `spf_local_bmc_${planId || 'demo'}`;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        return JSON.parse(raw) as BmcBoardRoomSnapshot;
      }
    } catch {
      // Ignore storage read error
    }
  }

  const nowIso = new Date().toISOString();
  const ownerParticipant: BmcParticipantDto = {
    id: 'local-owner-1',
    displayName: founderName || 'Founder',
    colourKey: 'canary',
    isOwner: true,
    isMentor: false,
    lastSeenAtIso: nowIso,
  };

  return {
    board: {
      id: 'local-board-1',
      planId: planId || 'local-plan',
      planTitle: planTitle || 'My Startup Plan',
      title: 'Board 1: Team Business Model Canvas',
      shareToken: 'local-demo-preview',
      isLocked: false,
      summaryJson: null,
      cohortInfo: null,
      updatedAtIso: nowIso,
    },
    participants: [ownerParticipant],
    notes: [],
    viewer: {
      role: 'OWNER',
      participant: ownerParticipant,
      canSynthesizeBrief: true,
      canManageBoardSettings: true,
    },
  };
}

export interface FocusTeamCanvasViewProps {
  variant: 'workspace' | 'standalone';
  planId?: string;
  planTitle?: string;
  founderName?: string;
  initialSnapshot?: BmcBoardRoomSnapshot | null;
  initialShareToken?: string;
  preferredShareToken?: string;
  onSelectBoardToken?: (token: string) => void;
  onTriggerPaywall?: (featureDescription: string) => void;
  onBackToDashboard?: () => void;
}

export function FocusTeamCanvasView({
  variant,
  planId,
  planTitle = 'My Startup Plan',
  founderName = 'Founder',
  initialSnapshot = null,
  initialShareToken,
  preferredShareToken,
  onSelectBoardToken,
  onTriggerPaywall,
}: FocusTeamCanvasViewProps) {
  const [isLoading, setIsLoading] = useState<boolean>(!initialSnapshot);
  const [isLocalPreviewMode, setIsLocalPreviewMode] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [boardsList, setBoardsList] = useState<BmcBoardSummaryItem[]>([]);
  const [maxBoardsAllowed, setMaxBoardsAllowed] = useState<number>(1);
  const [snapshot, setSnapshot] = useState<BmcBoardRoomSnapshot | null>(
    initialSnapshot
  );

  const [activeTab, setActiveTab] = useState<'board' | 'brief'>('board');
  const [sortByVotes, setSortByVotes] = useState<boolean>(false);
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [dropTargetBlock, setDropTargetBlock] = useState<BmcBlockKey | null>(
    null
  );
  const [syncStatusLabel, setSyncStatusLabel] = useState<string>('Saved · Live sync');
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);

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
  const [isNewBoardModalOpen, setIsNewBoardModalOpen] =
    useState<boolean>(false);
  const [newBoardTitle, setNewBoardTitle] = useState<string>('');
  const [isCreatingBoard, setIsCreatingBoard] = useState<boolean>(false);
  const [isDeleteBoardModalOpen, setIsDeleteBoardModalOpen] =
    useState<boolean>(false);
  const [isDeletingBoard, setIsDeletingBoard] = useState<boolean>(false);

  const editingNoteIdRef = useRef<string | null>(null);

  // Save local preview snapshot when running without a cloud UUID plan
  const persistLocalSnapshot = useCallback(
    (nextSnap: BmcBoardRoomSnapshot) => {
      setSnapshot(nextSnap);
      if (typeof window !== 'undefined' && planId) {
        try {
          localStorage.setItem(
            `spf_local_bmc_${planId}`,
            JSON.stringify(nextSnap)
          );
        } catch {
          // Ignore quota error
        }
      }
    },
    [planId]
  );

  const loadedShareTokenRef = useRef<string | null>(
    initialSnapshot?.board.shareToken ?? null
  );
  useEffect(() => {
    loadedShareTokenRef.current = snapshot?.board.shareToken ?? null;
  }, [snapshot?.board.shareToken]);

  // Initial load for Workspace mode
  useEffect(() => {
    if (variant !== 'workspace' || !planId) return;
    const normalizedPreferred = preferredShareToken?.trim() || '';
    if (
      normalizedPreferred &&
      loadedShareTokenRef.current === normalizedPreferred
    ) {
      return;
    }

    let cancelled = false;

    async function loadWorkspaceBoards(attempt = 0) {
      setIsLoading(true);
      setErrorBanner(null);
      try {
        const res = await Promise.race([
          listOrEnsurePlanBmcBoardsAction(planId!),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('LOAD_TIMEOUT')), 6000)
          ),
        ]);
        if (cancelled) return;

        if (res.isLocalPreview) {
          setIsLocalPreviewMode(true);
          const demoSnap = buildLocalDemoSnapshot(planId!, planTitle, founderName);
          setSnapshot(demoSnap);
          setBoardsList([
            {
              id: demoSnap.board.id,
              title: demoSnap.board.title,
              shareToken: demoSnap.board.shareToken,
              isLocked: demoSnap.board.isLocked,
              notesCount: demoSnap.notes.length,
              seatsClaimedCount: 1,
              hasBrief: Boolean(demoSnap.board.summaryJson),
              updatedAtIso: demoSnap.board.updatedAtIso,
            },
          ]);
          return;
        }

        if (!res.ok) {
          setErrorBanner(res.error || 'Could not load Team Canvas boards.');
          return;
        }

        setIsLocalPreviewMode(false);
        setMaxBoardsAllowed(res.maxBoardsAllowed);
        setBoardsList(res.boards);

        const targetToken = preferredShareToken?.trim();
        if (
          targetToken &&
          res.boards.some((b) => b.shareToken === targetToken) &&
          res.activeBoardSnapshot?.board.shareToken !== targetToken
        ) {
          const targetRes = await getBmcBoardByShareTokenAction(targetToken);
          if (cancelled) return;
          if (targetRes.ok && targetRes.snapshot) {
            setSnapshot(targetRes.snapshot);
            return;
          }
        }

        if (res.activeBoardSnapshot) {
          setSnapshot(res.activeBoardSnapshot);
        }
      } catch (err) {
        if (cancelled) return;
        if (attempt < 2) {
          setTimeout(() => {
            if (!cancelled) void loadWorkspaceBoards(attempt + 1);
          }, 200);
          return;
        }
        setErrorBanner(
          err instanceof Error && err.message !== 'LOAD_TIMEOUT'
            ? err.message
            : 'Could not load Team Canvas boards. Please refresh and try again.'
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    const startTimer = setTimeout(() => {
      if (!cancelled) void loadWorkspaceBoards(0);
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [variant, planId, planTitle, founderName, preferredShareToken]);

  // Open Join Modal automatically if visitor is an unclaimed guest on an unlocked board
  useEffect(() => {
    if (!snapshot) return;
    const claimedKeys = new Set(
      snapshot.participants
        .filter((p) => !p.isMentor)
        .map((p) => p.colourKey)
    );
    const firstAvailable = BMC_EIGHT_COLOURS.find(
      (c) => !claimedKeys.has(c.key)
    );
    if (firstAvailable && claimedKeys.has(joinColour)) {
      setJoinColour(firstAvailable.key);
    }
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST' && !snapshot.board.isLocked) {
      setIsJoinModalOpen(true);
    }
  }, [snapshot?.viewer.role, snapshot?.board.id, snapshot?.board.isLocked]);

  // Real-time Server-Sent Events (SSE) push + visibility/focus sync + fallback poll
  const activeShareToken =
    snapshot?.board.shareToken || initialShareToken || '';

  useEffect(() => {
    if (
      !activeShareToken ||
      activeShareToken === 'local-demo-preview' ||
      isLocalPreviewMode
    ) {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const pullLatestBoard = async () => {
      if (cancelled || inFlight || editingNoteIdRef.current) return;
      inFlight = true;
      try {
        const res = await getBmcBoardByShareTokenAction(activeShareToken);
        if (!cancelled && res.ok && res.snapshot && !editingNoteIdRef.current) {
          setSnapshot(res.snapshot);
        }
      } catch {
        // Silent retry on next event/tick
      } finally {
        inFlight = false;
      }
    };

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource(
        `/api/bmc/${encodeURIComponent(activeShareToken)}/stream`
      );
      es.onmessage = (ev) => {
        if (cancelled) return;
        try {
          const data = JSON.parse(ev.data) as { type?: string };
          if (data.type === 'board_updated') {
            void pullLatestBoard();
          }
        } catch {
          void pullLatestBoard();
        }
      };
    }

    const onFocusOrVisible = () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      void pullLatestBoard();
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    const interval = setInterval(() => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      void pullLatestBoard();
    }, 3000);

    return () => {
      cancelled = true;
      if (es) es.close();
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(interval);
    };
  }, [activeShareToken, isLocalPreviewMode]);

  // Dismiss any open modal on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isDeleteBoardModalOpen) {
        setIsDeleteBoardModalOpen(false);
      } else if (isNewBoardModalOpen) {
        setIsNewBoardModalOpen(false);
      } else if (isInviteModalOpen) {
        setIsInviteModalOpen(false);
      } else if (isJoinModalOpen) {
        setIsJoinModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isDeleteBoardModalOpen,
    isNewBoardModalOpen,
    isInviteModalOpen,
    isJoinModalOpen,
  ]);

  const teammateSeats = useMemo(
    () => (snapshot?.participants || []).filter((p) => !p.isMentor),
    [snapshot?.participants]
  );
  const mentorParticipants = useMemo(
    () => (snapshot?.participants || []).filter((p) => p.isMentor),
    [snapshot?.participants]
  );

  const shareUrl = useMemo(() => {
    if (!snapshot) return '';
    if (typeof window === 'undefined') {
      return `/canvas/${snapshot.board.shareToken}`;
    }
    return `${window.location.origin}/canvas/${snapshot.board.shareToken}`;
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

  async function handleSwitchBoard(targetToken: string) {
    if (!targetToken || targetToken === snapshot?.board.shareToken) return;
    setIsLoading(true);
    const res = await getBmcBoardByShareTokenAction(targetToken);
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot);
      setActiveTab('board');
      onSelectBoardToken?.(res.snapshot.board.shareToken);
    } else if (res.error) {
      setErrorBanner(res.error);
    }
    setIsLoading(false);
  }

  async function handleRequestNewBoard() {
    if (isLocalPreviewMode) {
      if (onTriggerPaywall) {
        onTriggerPaywall('Sign in or upgrade to create multiple Team Canvas boards');
      } else {
        setErrorBanner('Sign in to create cloud-synced multiplayer boards.');
      }
      return;
    }
    if (boardsList.length >= maxBoardsAllowed) {
      if (onTriggerPaywall) {
        onTriggerPaywall(
          `Create Multiple Team Canvas Boards (Free plan includes ${maxBoardsAllowed} board)`
        );
      } else {
        setErrorBanner(
          `Your current plan includes ${maxBoardsAllowed} board. Upgrade your pass to create up to 10 boards.`
        );
      }
      return;
    }
    setNewBoardTitle(`Board ${boardsList.length + 1}: Concept Option`);
    setIsNewBoardModalOpen(true);
  }

  async function handleConfirmCreateBoard(e: React.FormEvent) {
    e.preventDefault();
    if (!planId) return;
    setIsCreatingBoard(true);
    const res = await createPlanBmcBoardAction({
      planId,
      title: newBoardTitle.trim() || undefined,
    });
    setIsCreatingBoard(false);

    if (res.paywallRequired) {
      setIsNewBoardModalOpen(false);
      if (onTriggerPaywall) {
        onTriggerPaywall('Unlock Multiple Team Canvas Boards');
      } else if (res.error) {
        setErrorBanner(res.error);
      }
      return;
    }

    if (!res.ok || !res.board || !res.snapshot) {
      setErrorBanner(res.error || 'Could not create board.');
      return;
    }

    setBoardsList((prev) => [...prev, res.board!]);
    setSnapshot(res.snapshot);
    onSelectBoardToken?.(res.snapshot.board.shareToken);
    setActiveTab('board');
    setIsNewBoardModalOpen(false);
  }

  async function handleToggleBoardLock() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;
    const nextLocked = !snapshot.board.isLocked;

    if (isLocalPreviewMode) {
      persistLocalSnapshot({
        ...snapshot,
        board: { ...snapshot.board, isLocked: nextLocked },
      });
      return;
    }

    setSnapshot((prev) =>
      prev
        ? { ...prev, board: { ...prev.board, isLocked: nextLocked } }
        : prev
    );
    const res = await updateBmcBoardOwnerSettingsAction({
      boardId: snapshot.board.id,
      isLocked: nextLocked,
    });
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not update lock status.');
    }
  }

  async function handleConfirmDeleteBoard() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings) return;

    if (isLocalPreviewMode) {
      if (typeof window !== 'undefined' && planId) {
        try {
          localStorage.removeItem(`spf_local_bmc_${planId}`);
        } catch {
          // Ignore
        }
      }
      const resetSnap = buildLocalDemoSnapshot(
        planId || 'local-plan',
        planTitle,
        founderName
      );
      setSnapshot(resetSnap);
      setIsDeleteBoardModalOpen(false);
      return;
    }

    setIsDeletingBoard(true);
    setErrorBanner(null);
    const res = await deleteBmcBoardAction({ boardId: snapshot.board.id });
    setIsDeletingBoard(false);

    if (!res.ok) {
      setErrorBanner(res.error || 'Could not delete board.');
      setIsDeleteBoardModalOpen(false);
      return;
    }

    setIsDeleteBoardModalOpen(false);

    if (variant === 'standalone') {
      window.location.href = '/workspace?view=team_canvas';
      return;
    }

    if (res.boards) {
      setBoardsList(res.boards);
    }
    if (res.nextActiveSnapshot) {
      setSnapshot(res.nextActiveSnapshot);
      onSelectBoardToken?.(res.nextActiveSnapshot.board.shareToken);
      setActiveTab('board');
    }
  }

  async function handleRegenerateShareLink() {
    if (!snapshot || !snapshot.viewer.canManageBoardSettings || isLocalPreviewMode)
      return;
    const res = await updateBmcBoardOwnerSettingsAction({
      boardId: snapshot.board.id,
      regenerateShareToken: true,
    });
    if (res.ok && res.shareToken) {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              board: { ...prev.board, shareToken: res.shareToken! },
            }
          : prev
      );
      setBoardsList((prev) =>
        prev.map((b) =>
          b.id === snapshot.board.id ? { ...b, shareToken: res.shareToken! } : b
        )
      );
    }
  }

  async function handleClaimSeat(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    if (!joinName.trim()) {
      setErrorBanner('Please enter your first name to claim a sticky pad.');
      return;
    }
    setIsJoining(true);
    setErrorBanner(null);
    const res = await claimBmcGuestSeatAction({
      shareToken: snapshot.board.shareToken,
      displayName: joinName.trim(),
      colourKey: joinColour,
    });
    setIsJoining(false);
    if (!res.ok || !res.snapshot) {
      setErrorBanner(res.error || 'Could not join board.');
      return;
    }
    setSnapshot(res.snapshot);
    setIsJoinModalOpen(false);
  }

  async function handleRejoinSeat(participantId: string) {
    if (!snapshot) return;
    setIsJoining(true);
    const res = await claimBmcGuestSeatAction({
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

  async function handleAddSticky(blockKey: BmcBlockKey) {
    if (!snapshot || snapshot.board.isLocked) return;
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST' || !snapshot.viewer.participant) {
      setIsJoinModalOpen(true);
      return;
    }

    if (isLocalPreviewMode) {
      const nowIso = new Date().toISOString();
      const newNote: BmcStickyNoteDto = {
        id: `local-note-${Date.now()}`,
        participantId: snapshot.viewer.participant.id,
        authorName: snapshot.viewer.participant.displayName,
        colourKey: snapshot.viewer.participant.colourKey,
        isMentorNote: snapshot.viewer.participant.isMentor,
        isAddressed: false,
        blockKey,
        content: '',
        votesCount: 0,
        voterParticipantIds: [],
        downvotesCount: 0,
        downvoterParticipantIds: [],
        version: 1,
        tiltAngle: [-1, 0, 1][Math.floor(Math.random() * 3)],
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      persistLocalSnapshot({
        ...snapshot,
        notes: [...snapshot.notes, newNote],
      });
      return;
    }

    setSyncStatusLabel('Saving...');
    const res = await addBmcStickyNoteAction({
      shareToken: snapshot.board.shareToken,
      blockKey,
    });
    if (!res.ok || !res.note) {
      setErrorBanner(res.error || 'Could not add sticky note.');
      setSyncStatusLabel('Saved · Live sync');
      return;
    }
    setSnapshot((prev) =>
      prev ? { ...prev, notes: [...prev.notes, res.note!] } : prev
    );
    setSyncStatusLabel('Saved · Just now');
  }

  async function handleSaveNoteText(noteId: string, rawText: string) {
    editingNoteIdRef.current = null;
    if (!snapshot || snapshot.board.isLocked) return;
    const cleaned = rawText.trim();
    if (!cleaned) return;

    const existing = snapshot.notes.find((n) => n.id === noteId);
    if (!existing || existing.content === cleaned) return;

    if (isLocalPreviewMode) {
      persistLocalSnapshot({
        ...snapshot,
        notes: snapshot.notes.map((n) =>
          n.id === noteId ? { ...n, content: cleaned } : n
        ),
      });
      return;
    }

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === noteId ? { ...n, content: cleaned } : n
            ),
          }
        : prev
    );
    setSyncStatusLabel('Saving...');
    const res = await updateBmcStickyNoteAction({
      shareToken: snapshot.board.shareToken,
      noteId,
      content: cleaned,
    });
    if (res.snapshot) {
      setSnapshot(res.snapshot);
    }
    setSyncStatusLabel('Saved · Just now');
  }

  async function handleDropNoteOnBlock(targetBlock: BmcBlockKey) {
    editingNoteIdRef.current = null;
    setDropTargetBlock(null);
    if (!snapshot || snapshot.board.isLocked || !draggedNoteId) return;
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST') {
      setIsJoinModalOpen(true);
      return;
    }

    const note = snapshot.notes.find((n) => n.id === draggedNoteId);
    setDraggedNoteId(null);
    if (!note || note.blockKey === targetBlock) return;

    if (isLocalPreviewMode) {
      persistLocalSnapshot({
        ...snapshot,
        notes: snapshot.notes.map((n) =>
          n.id === note.id
            ? { ...n, blockKey: targetBlock, version: (n.version || 1) + 1 }
            : n
        ),
      });
      return;
    }

    const expectedVersion = note.version || 1;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === note.id
                ? { ...n, blockKey: targetBlock, version: expectedVersion + 1 }
                : n
            ),
          }
        : prev
    );
    setSyncStatusLabel('Saving...');
    const res = await updateBmcStickyNoteAction({
      shareToken: snapshot.board.shareToken,
      noteId: note.id,
      blockKey: targetBlock,
      expectedVersion,
    });

    if (res.snapshot) {
      setSnapshot(res.snapshot);
    }
    if (!res.ok && res.conflict) {
      setErrorBanner(
        res.error ||
          'Another teammate moved that note first — synced latest board position.'
      );
    }
    setSyncStatusLabel('Saved · Just now');
  }

  async function handleVoteNote(
    noteId: string,
    direction: 'up' | 'down' = 'up'
  ) {
    if (!snapshot || snapshot.board.isLocked) return;
    if (
      snapshot.viewer.role === 'UNCLAIMED_GUEST' ||
      !snapshot.viewer.participant
    ) {
      setIsJoinModalOpen(true);
      return;
    }

    const myId = snapshot.viewer.participant.id;
    const target = snapshot.notes.find((n) => n.id === noteId);
    if (!target) return;

    if (target.participantId && target.participantId === myId) {
      return;
    }

    const existingUp = Array.isArray(target.voterParticipantIds)
      ? target.voterParticipantIds
      : [];
    const existingDown = Array.isArray(target.downvoterParticipantIds)
      ? target.downvoterParticipantIds
      : [];

    let nextUp = existingUp;
    let nextDown = existingDown;

    if (direction === 'up') {
      const hasUp = existingUp.includes(myId);
      nextUp = hasUp
        ? existingUp.filter((id) => id !== myId)
        : [...existingUp, myId];
      nextDown = existingDown.filter((id) => id !== myId);
    } else {
      const hasDown = existingDown.includes(myId);
      nextDown = hasDown
        ? existingDown.filter((id) => id !== myId)
        : [...existingDown, myId];
      nextUp = existingUp.filter((id) => id !== myId);
    }

    if (isLocalPreviewMode) {
      persistLocalSnapshot({
        ...snapshot,
        notes: snapshot.notes.map((n) =>
          n.id === noteId
            ? {
                ...n,
                votesCount: nextUp.length,
                voterParticipantIds: nextUp,
                downvotesCount: nextDown.length,
                downvoterParticipantIds: nextDown,
              }
            : n
        ),
      });
      return;
    }

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === noteId
                ? {
                    ...n,
                    votesCount: nextUp.length,
                    voterParticipantIds: nextUp,
                    downvotesCount: nextDown.length,
                    downvoterParticipantIds: nextDown,
                  }
                : n
            ),
          }
        : prev
    );
    const res = await voteBmcStickyNoteAction({
      shareToken: snapshot.board.shareToken,
      noteId,
      direction,
    });
    if (!res.ok && res.error) {
      setErrorBanner(res.error);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!snapshot || snapshot.board.isLocked) return;
    if (snapshot.viewer.role === 'UNCLAIMED_GUEST') {
      setIsJoinModalOpen(true);
      return;
    }

    const targetNote = snapshot.notes.find((n) => n.id === noteId);
    if (
      targetNote &&
      snapshot.viewer.participant &&
      targetNote.participantId !== snapshot.viewer.participant.id &&
      typeof window !== 'undefined'
    ) {
      const confirmed = window.confirm(
        `Delete ${targetNote.authorName}'s sticky note?`
      );
      if (!confirmed) return;
    }

    if (isLocalPreviewMode) {
      persistLocalSnapshot({
        ...snapshot,
        notes: snapshot.notes.filter((n) => n.id !== noteId),
      });
      return;
    }

    setSnapshot((prev) =>
      prev
        ? { ...prev, notes: prev.notes.filter((n) => n.id !== noteId) }
        : prev
    );
    setSyncStatusLabel('Saving...');
    await deleteBmcStickyNoteAction({
      shareToken: snapshot.board.shareToken,
      noteId,
    });
    setSyncStatusLabel('Saved · Just now');
  }

  async function handleToggleMentorAddressed(
    noteId: string,
    currentVal: boolean
  ) {
    if (!snapshot || snapshot.board.isLocked) return;
    const nextVal = !currentVal;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === noteId ? { ...n, isAddressed: nextVal } : n
            ),
          }
        : prev
    );
    if (!isLocalPreviewMode) {
      await updateBmcStickyNoteAction({
        shareToken: snapshot.board.shareToken,
        noteId,
        isAddressed: nextVal,
      });
    }
  }

  async function handleSynthesizeBrief() {
    if (!snapshot) return;
    if (!snapshot.viewer.canSynthesizeBrief) {
      setActiveTab('brief');
      return;
    }

    if (isLocalPreviewMode) {
      const teamNotes = snapshot.notes;
      const top = [...teamNotes].sort((a, b) => b.votesCount - a.votesCount);
      const localBrief: BmcSynthesizedBrief = {
        conceptSummary:
          teamNotes.length === 0
            ? 'Add sticky notes across your 9 blocks to generate a distilled summary.'
            : `Based on ${teamNotes.length} sticky note(s) on "${snapshot.board.title}", top team conviction centers on "${top[0]?.content}".`,
        consensusBets: top.slice(0, 4).map((n) => ({
          blockKey: n.blockKey,
          blockTitle: BMC_BLOCKS_META[n.blockKey].title,
          text: n.content,
          authorName: n.authorName,
          votesCount: n.votesCount,
        })),
        competingDebates: [],
        blindSpots: [
          'Verify customer willingness-to-pay in 5 direct buyer interviews before locking pricing.',
          'Check that every operational activity on the left side has a matching cost driver in Cost Structure.',
        ],
        synthesizedFromNotesCount: teamNotes.length,
        engineMode: 'smart-synthesizer',
        synthesizedAtIso: new Date().toISOString(),
      };
      persistLocalSnapshot({
        ...snapshot,
        board: { ...snapshot.board, summaryJson: localBrief },
      });
      setActiveTab('brief');
      return;
    }

    setIsSynthesizing(true);
    setErrorBanner(null);
    const res = await synthesizeBmcBoardBriefAction({
      shareToken: snapshot.board.shareToken,
    });
    setIsSynthesizing(false);

    if (!res.ok || !res.brief) {
      setErrorBanner(res.error || 'Could not synthesize board brief.');
      return;
    }

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            board: { ...prev.board, summaryJson: res.brief! },
          }
        : prev
    );
    setActiveTab('brief');
  }

  function renderZone(blockKey: BmcBlockKey, minHeightClass: string) {
    if (!snapshot) return null;
    const meta = BMC_BLOCKS_META[blockKey];
    const blockNotes = snapshot.notes
      .filter((n) => n.blockKey === blockKey)
      .sort((a, b) =>
        sortByVotes
          ? b.votesCount -
              (b.downvotesCount || 0) -
              (a.votesCount - (a.downvotesCount || 0)) ||
            b.votesCount - a.votesCount
          : 0
      );
    const isDropOver = dropTargetBlock === blockKey;
    const isWideBottom = blockKey === 'costs' || blockKey === 'revenue';

    return (
      <div
        key={blockKey}
        onDragOver={(e) => {
          if (snapshot.board.isLocked) return;
          e.preventDefault();
          if (dropTargetBlock !== blockKey) setDropTargetBlock(blockKey);
        }}
        onDragLeave={() => {
          if (dropTargetBlock === blockKey) setDropTargetBlock(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          void handleDropNoteOnBlock(blockKey);
        }}
        className={`flex flex-col justify-between bg-white p-3.5 transition ${minHeightClass} ${
          isDropOver ? 'bg-emerald-50/80 ring-2 ring-inset ring-emerald-700' : ''
        }`}
      >
        <div>
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                {meta.title}
              </h3>
              <p className="text-[11px] leading-tight text-slate-400">
                {meta.hint}
              </p>
            </div>
            {!snapshot.board.isLocked && (
              <button
                type="button"
                onClick={() => void handleAddSticky(blockKey)}
                className="no-print shrink-0 rounded-lg border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                + Note
              </button>
            )}
          </div>

          <div
            className={`mt-2 grid grid-cols-1 gap-2.5 ${
              isWideBottom ? 'sm:grid-cols-2' : ''
            }`}
          >
            {blockNotes.map((note) => {
              const myId = snapshot.viewer.participant?.id || null;
              const isOwnNote = Boolean(
                myId && note.participantId && note.participantId === myId
              );
              const hasVoted = Boolean(
                myId && (note.voterParticipantIds || []).includes(myId)
              );
              const hasDownvoted = Boolean(
                myId && (note.downvoterParticipantIds || []).includes(myId)
              );
              const tiltClass =
                note.tiltAngle < 0
                  ? '-rotate-[0.8deg]'
                  : note.tiltAngle > 0
                    ? 'rotate-[0.8deg]'
                    : 'rotate-0';

              if (note.isMentorNote) {
                return (
                  <div
                    key={note.id}
                    draggable={!snapshot.board.isLocked}
                    onDragStart={() => {
                      editingNoteIdRef.current = null;
                      if (document.activeElement instanceof HTMLElement) {
                        document.activeElement.blur();
                      }
                      setDraggedNoteId(note.id);
                    }}
                    onDragEnd={() => {
                      editingNoteIdRef.current = null;
                      setDraggedNoteId(null);
                      setDropTargetBlock(null);
                    }}
                    className={`rounded-xl border-l-4 border-[#52AD78] bg-[#0B1120] p-3 text-xs text-white shadow-sm transition ${
                      snapshot.board.isLocked ? '' : 'cursor-grab'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold text-[#6EE7B7]">
                        🎓 Mentor · {note.authorName}
                      </span>
                      {!snapshot.board.isLocked && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.id)}
                          className="no-print px-1 text-xs text-slate-400 hover:text-white"
                          title="Remove note"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <div
                      contentEditable={
                        !snapshot.board.isLocked &&
                        snapshot.viewer.role !== 'UNCLAIMED_GUEST'
                      }
                      suppressContentEditableWarning
                      onFocus={() => {
                        editingNoteIdRef.current = note.id;
                      }}
                      onDrop={(e) => {
                        if (draggedNoteId) e.preventDefault();
                      }}
                      onBlur={(e) =>
                        void handleSaveNoteText(
                          note.id,
                          e.currentTarget.innerText
                        )
                      }
                      data-placeholder="Type mentor feedback..."
                      className="min-h-[1.25rem] rounded px-0.5 text-base leading-relaxed text-slate-100 outline-none focus:bg-white/10 empty:before:pointer-events-none empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)] sm:text-xs"
                    >
                      {note.content}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Cohort Staff</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isOwnNote}
                          title={
                            isOwnNote
                              ? 'You cannot vote on your own note'
                              : hasVoted
                                ? 'Click to remove your thumbs-up'
                                : 'Thumbs-up this note (1 per person)'
                          }
                          onClick={() => void handleVoteNote(note.id, 'up')}
                          className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
                            isOwnNote
                              ? 'cursor-not-allowed bg-white/5 text-slate-500'
                              : hasVoted
                                ? 'bg-[#2F6846] text-white font-semibold'
                                : 'bg-white/10 text-[#6EE7B7] hover:bg-emerald-800'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>{note.votesCount}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isOwnNote}
                          title={
                            isOwnNote
                              ? 'You cannot vote on your own note'
                              : hasDownvoted
                                ? 'Click to remove your thumbs-down'
                                : 'Thumbs-down this note (1 per person)'
                          }
                          onClick={() => void handleVoteNote(note.id, 'down')}
                          className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
                            isOwnNote
                              ? 'cursor-not-allowed bg-white/5 text-slate-500'
                              : hasDownvoted
                                ? 'bg-rose-700 text-white font-semibold'
                                : 'bg-white/10 text-slate-300 hover:bg-rose-900/60'
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                          <span>{note.downvotesCount || 0}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              const style = getColourStyle(note.colourKey);
              return (
                <div
                  key={note.id}
                  draggable={!snapshot.board.isLocked}
                  onDragStart={() => {
                    editingNoteIdRef.current = null;
                    if (document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur();
                    }
                    setDraggedNoteId(note.id);
                  }}
                  onDragEnd={() => {
                    editingNoteIdRef.current = null;
                    setDraggedNoteId(null);
                    setDropTargetBlock(null);
                  }}
                  className={`rounded-lg border p-2.5 text-slate-900 shadow-2xs transition hover:rotate-0 hover:shadow-sm ${tiltClass} ${
                    style.bgClass
                  } ${style.borderClass} ${
                    snapshot.board.isLocked ? '' : 'cursor-grab'
                  }`}
                >
                  <div
                    contentEditable={
                      !snapshot.board.isLocked &&
                      snapshot.viewer.role !== 'UNCLAIMED_GUEST'
                    }
                    suppressContentEditableWarning
                    onFocus={() => {
                      editingNoteIdRef.current = note.id;
                    }}
                    onDrop={(e) => {
                      if (draggedNoteId) e.preventDefault();
                    }}
                    onBlur={(e) =>
                      void handleSaveNoteText(
                        note.id,
                        e.currentTarget.innerText
                      )
                    }
                    data-placeholder="Type your sticky note..."
                    className="min-h-[1.25rem] rounded px-0.5 text-base font-medium leading-snug outline-none focus:bg-white/60 empty:before:pointer-events-none empty:before:text-slate-500/75 empty:before:content-[attr(data-placeholder)] sm:text-xs"
                  >
                    {note.content}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 pt-1.5 text-[11px] text-slate-700">
                    <span className="truncate font-semibold">
                      {note.authorName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={isOwnNote}
                        title={
                          isOwnNote
                            ? 'You cannot vote on your own note'
                            : hasVoted
                              ? 'Click to remove your thumbs-up'
                              : 'Thumbs-up this note (1 per person)'
                        }
                        onClick={() => void handleVoteNote(note.id, 'up')}
                        className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold transition ${
                          isOwnNote
                            ? 'cursor-not-allowed bg-black/5 text-slate-400'
                            : hasVoted
                              ? 'bg-[#2F6846] text-white'
                              : 'bg-white/70 text-slate-800 hover:bg-white'
                        }`}
                      >
                        <ThumbsUp className="h-2.5 w-2.5" />
                        <span>{note.votesCount}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isOwnNote}
                        title={
                          isOwnNote
                            ? 'You cannot vote on your own note'
                            : hasDownvoted
                              ? 'Click to remove your thumbs-down'
                              : 'Thumbs-down this note (1 per person)'
                        }
                        onClick={() => void handleVoteNote(note.id, 'down')}
                        className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold transition ${
                          isOwnNote
                            ? 'cursor-not-allowed bg-black/5 text-slate-400'
                            : hasDownvoted
                              ? 'bg-rose-700 text-white'
                              : 'bg-white/70 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <ThumbsDown className="h-2.5 w-2.5" />
                        <span>{note.downvotesCount || 0}</span>
                      </button>
                      {!snapshot.board.isLocked && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.id)}
                          className="no-print px-1 font-bold opacity-45 hover:opacity-100"
                          title="Remove note"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="no-print mt-3 flex items-center justify-between pt-1.5 text-[11px] text-slate-400">
          <span className="num">
            {blockNotes.length} note{blockNotes.length === 1 ? '' : 's'}
          </span>
          <span>
            {snapshot.board.isLocked
              ? 'Locked'
              : snapshot.viewer.participant?.displayName || 'Join to add'}
          </span>
        </div>
      </div>
    );
  }

  if (isLoading && !snapshot) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-surface p-8">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading Team Business Model Canvas...</span>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-surface p-8">
        <div className="max-w-md rounded-2xl border border-line bg-white p-6 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Team Canvas Unavailable
          </h2>
          <p className="text-xs text-slate-500">
            {errorBanner ||
              'This board link could not be loaded or may have been reset.'}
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

  const seatsCount = Math.min(8, teammateSeats.length);
  const ringCircumference = 97.4;
  const ringOffset = Number(
    (ringCircumference * (1 - seatsCount / 8)).toFixed(1)
  );
  const brief = snapshot.board.summaryJson;
  const mentorNotesList = snapshot.notes.filter((n) => n.isMentorNote);

  return (
    <div className="min-h-full bg-surface text-slate-900">
      {/* Standalone Shared-Link Top Header (Only rendered on `/canvas/[shareToken]`, omitting User 1's private left rail) */}
      {variant === 'standalone' && (
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-2 pr-3 border-r border-line">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Send className="h-3.5 w-3.5" />
              </span>
              <span className="text-sm font-black tracking-tight text-slate-900">
                Startup <span className="text-emerald-800">Preflight</span>
              </span>
            </Link>
            <div className="truncate text-sm font-semibold text-slate-900">
              {snapshot.board.planTitle}
              <span className="ml-2 font-normal text-xs text-slate-400">
                {snapshot.board.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {snapshot.viewer.participant ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-slate-700">
                {snapshot.viewer.participant.isMentor ? (
                  <span className="text-emerald-800 font-semibold">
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
                Claim Sticky Pad
              </button>
            )}
          </div>
        </header>
      )}

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1360px] space-y-5 px-4 pb-16 pt-6 sm:px-7">
        {errorBanner && (
          <div className="no-print flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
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

        {/* Top Dark Hero Card (Matches Port 3001 Focus Canvas Hero + Radial Progress Ring) */}
        <section className="no-print flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#0B1120] p-6 text-white sm:p-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Team Brainstorm Sandbox · Air-gapped reference board</span>
              <span>·</span>
              <span
                className={
                  snapshot.board.isLocked
                    ? 'font-medium text-amber-300'
                    : 'font-medium text-[#6EE7B7]'
                }
              >
                {snapshot.board.isLocked
                  ? '🔒 Locked (View-only)'
                  : '● Live room open'}
              </span>
            </div>

            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
              Map your business model together on one wall.
            </h1>

            <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
              {snapshot.viewer.role === 'MENTOR'
                ? `Verified Cohort Staff (${snapshot.viewer.participant?.displayName}) · Your dark Mentor feedback notes never consume one of the team’s 8 sticky pads.`
                : snapshot.viewer.role === 'OWNER'
                  ? 'Share one link with up to 8 teammates (and your Cohort Mentor). Everyone gets their own sticky-note colour and can move notes freely.'
                  : snapshot.viewer.role === 'TEAMMATE'
                    ? `Joined as ${snapshot.viewer.participant?.displayName} · Add notes in your pad colour, edit inline, or drag any sticky across blocks.`
                    : 'Claim an available sticky-note colour pad to brainstorm alongside the team.'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {!isLocalPreviewMode ? (
                <button
                  type="button"
                  onClick={() => setIsInviteModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#52AD78] px-4 py-2.5 text-xs font-semibold text-[#052E16] shadow-xs transition hover:bg-[#449968] sm:text-sm"
                >
                  <span>Share Team Link &amp; QR</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#52AD78] px-4 py-2.5 text-xs font-semibold text-[#052E16] shadow-xs transition hover:bg-[#449968] sm:text-sm"
                >
                  <span>Create Free Account for Live Team Link</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              {variant === 'workspace' && boardsList.length > 0 && (
                <select
                  value={snapshot.board.shareToken}
                  onChange={(e) => void handleSwitchBoard(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-white/[0.06] px-3.5 py-2.5 text-xs font-medium text-white focus:border-[#52AD78] focus:outline-none"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.09]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New board</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleToggleBoardLock()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.09]"
                  >
                    {snapshot.board.isLocked ? (
                      <>
                        <Unlock className="h-3.5 w-3.5 text-[#6EE7B7]" />
                        <span>Unlock board</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Lock board</span>
                      </>
                    )}
                  </button>

                  {snapshot.viewer.role === 'OWNER' && (
                    <button
                      type="button"
                      onClick={() => setIsDeleteBoardModalOpen(true)}
                      title="Delete this board (Owner only)"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-900/50 bg-rose-950/30 px-3 py-2.5 text-xs font-medium text-rose-300 transition hover:bg-rose-900/50 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete board</span>
                    </button>
                  )}
                </>
              )}

              {snapshot.viewer.role === 'UNCLAIMED_GUEST' &&
                !snapshot.board.isLocked && (
                  <button
                    type="button"
                    onClick={() => setIsJoinModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/15"
                  >
                    <Users className="h-3.5 w-3.5 text-[#6EE7B7]" />
                    <span>Claim Sticky Pad</span>
                  </button>
                )}
            </div>
          </div>

          {/* Right Radial Ring Box (Exact Port 3001 Focus Canvas Ring Pattern) */}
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
                {seatsCount}/8
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-white">
                Sticky pads claimed
              </div>
              <div className="text-[11px] text-slate-400">
                {mentorParticipants.length > 0
                  ? `🎓 ${mentorParticipants.length} Cohort Mentor active`
                  : '🎓 Cohort Mentors use 0 slots'}
              </div>
              {snapshot.viewer.role === 'UNCLAIMED_GUEST' &&
                seatsCount < 8 &&
                !snapshot.board.isLocked && (
                  <button
                    type="button"
                    onClick={() => setIsJoinModalOpen(true)}
                    className="mt-1 inline-block text-xs font-medium text-[#6EE7B7] hover:underline"
                  >
                    + Claim an open colour pad
                  </button>
                )}
            </div>
          </div>
        </section>

        {/* Toolbar Card: [ Sticky Board | Synthesized Brief ] + Active Room Sticky Pads */}
        <section className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-full border border-line bg-surface p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('board')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                  activeTab === 'board'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Sticky Board ({snapshot.notes.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('brief')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                  activeTab === 'brief'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Synthesized Brief
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSortByVotes((v) => !v)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                sortByVotes
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold'
                  : 'border-line bg-white text-slate-700 hover:bg-surface'
              }`}
            >
              👍 Sort by votes: {sortByVotes ? 'On' : 'Off'}
            </button>
          </div>

          {/* Room Presence Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-slate-400">Room pads:</span>
            {teammateSeats.map((seat) => {
              const col = getColourStyle(seat.colourKey);
              const isMe = snapshot.viewer.participant?.id === seat.id;
              return (
                <span
                  key={seat.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                    isMe
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-line bg-white text-slate-700'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full border border-black/15 ${col.swatchClass}`}
                  />
                  <span>{seat.displayName}</span>
                </span>
              );
            })}
            {mentorParticipants.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#2F6846] bg-[#0B1120] px-2.5 py-1 text-xs font-medium text-[#6EE7B7]"
              >
                <span>🎓 {m.displayName}</span>
              </span>
            ))}
          </div>
        </section>

        {/* =========================================================
            TAB 1: LIVE 9-BLOCK STRATEGYZER STICKY BOARD
           ========================================================= */}
        {activeTab === 'board' ? (
          <section className="space-y-4">
            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-slate-900">
                    {snapshot.board.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Same-room whiteboard: click any sticky note to edit text, or
                    drag notes freely across the 9 blocks.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-line bg-surface px-3 py-1 text-slate-600">
                    Venture:{' '}
                    <strong className="text-slate-900">
                      {snapshot.board.planTitle}
                    </strong>
                  </span>
                  <span className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-3 py-1 font-medium text-[#065F46]">
                    ✓ {syncStatusLabel}
                  </span>
                </div>
              </div>

              {/* Authentic 5-Column Strategyzer Top Grid */}
              <div className="grid grid-cols-1 gap-[1px] overflow-hidden rounded-t-xl border border-line bg-line lg:grid-cols-5">
                {renderZone('partners', 'min-h-[370px]')}

                <div className="grid grid-rows-2 gap-[1px] bg-line">
                  {renderZone('activities', 'min-h-[184px]')}
                  {renderZone('resources', 'min-h-[184px]')}
                </div>

                {renderZone('value', 'min-h-[370px]')}

                <div className="grid grid-rows-2 gap-[1px] bg-line">
                  {renderZone('relationships', 'min-h-[184px]')}
                  {renderZone('channels', 'min-h-[184px]')}
                </div>

                {renderZone('segments', 'min-h-[370px]')}
              </div>

              {/* Bottom 2-Column Row: Cost Structure + Revenue Streams */}
              <div className="grid grid-cols-1 gap-[1px] overflow-hidden rounded-b-xl border-x border-b border-line bg-line lg:grid-cols-2">
                {renderZone('costs', 'min-h-[175px]')}
                {renderZone('revenue', 'min-h-[175px]')}
              </div>
            </div>

            {/* Bottom Footer Bar: Print + "Save & Synthesize Brief ->" */}
            <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-4">
              <div className="flex items-center gap-2.5 text-xs text-slate-500">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-600" />
                <span>
                  Reference-only sandbox — sticky notes never overwrite your
                  financial model or grant answers.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-surface"
                >
                  <Printer className="h-3.5 w-3.5 text-slate-500" />
                  <span>Print 1-Page Poster</span>
                </button>

                {snapshot.viewer.canSynthesizeBrief ? (
                  <button
                    type="button"
                    disabled={isSynthesizing}
                    onClick={() => void handleSynthesizeBrief()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#245237] disabled:opacity-60"
                  >
                    {isSynthesizing ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Synthesizing Brief...</span>
                      </>
                    ) : (
                      <>
                        <FileCheck2 className="h-3.5 w-3.5" />
                        <span>
                          {brief
                            ? 'Re-synthesize Brief'
                            : 'Save & Synthesize Brief'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('brief')}
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-white"
                  >
                    <span>View Synthesized Brief</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          /* =========================================================
             TAB 2: SYNTHESIZED BOARD BRIEF & MENTOR ACTION LIST
             ========================================================= */
          <section className="space-y-4">
            <div className="space-y-5 rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                      Board Readout
                    </span>
                    {brief && (
                      <span className="num text-xs text-slate-400">
                        {brief.synthesizedFromNotesCount} notes ·{' '}
                        {brief.engineMode}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-slate-900">
                    Synthesized Team Canvas Brief
                  </h2>
                  <p className="text-xs text-slate-500">
                    Distilled from your 9 blocks and weighted by team 👍 votes.
                    Saved strictly on this board for reference.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('board')}
                    className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-surface"
                  >
                    ← Back to Sticky Board
                  </button>
                  {snapshot.viewer.canSynthesizeBrief && (
                    <button
                      type="button"
                      disabled={isSynthesizing}
                      onClick={() => void handleSynthesizeBrief()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6846] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#245237] disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          isSynthesizing ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {brief ? 'Re-synthesize Brief' : 'Generate Brief Now'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {!brief ? (
                <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-800">
                    No board summary has been generated yet.
                  </p>
                  <p className="mx-auto max-w-md text-xs text-slate-500">
                    {snapshot.viewer.canSynthesizeBrief
                      ? 'Click "Generate Brief Now" to turn your team’s sticky notes and votes into a structured 1-page readout.'
                      : 'Ask the Board Owner or Cohort Mentor to click "Save & Synthesize Brief" once the team finishes placing sticky notes.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-line bg-surface p-4">
                    <div className="mb-1 text-xs font-semibold text-slate-500">
                      Concept summary
                    </div>
                    <p className="text-sm leading-relaxed text-slate-900">
                      {brief.conceptSummary}
                    </p>
                  </div>

                  {brief.competingDebates.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-1.5">
                      <div className="text-xs font-semibold text-amber-950">
                        Open team debates to resolve
                      </div>
                      <ul className="space-y-1 text-xs text-amber-900">
                        {brief.competingDebates.map((d, idx) => (
                          <li key={idx}>• {d}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Top-voted team bets
                        </h3>
                        <span className="num text-xs text-slate-400">
                          By 👍 votes
                        </span>
                      </div>
                      <ul className="space-y-2 text-xs text-slate-700">
                        {brief.consensusBets.map((bet, idx) => (
                          <li
                            key={idx}
                            className="flex items-start justify-between gap-2 rounded-xl border border-line bg-surface p-3"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">
                                {bet.blockTitle}:
                              </span>{' '}
                              {bet.text}
                              <span className="mt-0.5 block text-[11px] text-slate-400">
                                Sticky by {bet.authorName}
                              </span>
                            </div>
                            <span className="num shrink-0 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#065F46]">
                              👍 {bet.votesCount}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Things to consider
                        </h3>
                        <span className="text-xs font-medium text-[#065F46]">
                          Cross-block check
                        </span>
                      </div>
                      <ul className="space-y-2 text-xs text-slate-700">
                        {brief.blindSpots.map((bs, idx) => (
                          <li
                            key={idx}
                            className="rounded-xl border border-line bg-surface p-3 leading-relaxed"
                          >
                            {bs}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </>
              )}

              {/* Cohort Mentor Action Checklist */}
              <div className="space-y-3 rounded-2xl bg-[#0B1120] p-5 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-medium text-[#6EE7B7]">
                      Assigned Cohort Mentor Feedback
                    </div>
                    <h3 className="text-sm font-semibold text-white">
                      🎓 Mentor action checklist
                    </h3>
                  </div>
                  <span className="num rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] text-slate-300">
                    {mentorNotesList.length} note
                    {mentorNotesList.length === 1 ? '' : 's'}
                  </span>
                </div>
                {mentorNotesList.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No Cohort Mentor sticky notes placed on this board yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {mentorNotesList.map((m) => (
                      <label
                        key={m.id}
                        className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs transition hover:border-[#52AD78]"
                      >
                        <input
                          type="checkbox"
                          checked={m.isAddressed}
                          onChange={() =>
                            void handleToggleMentorAddressed(
                              m.id,
                              m.isAddressed
                            )
                          }
                          className="mt-0.5 h-4 w-4 rounded accent-[#52AD78]"
                        />
                        <div className="flex-1">
                          <span className="font-semibold text-[#6EE7B7]">
                            {BMC_BLOCKS_META[m.blockKey].title} ({m.authorName}):
                          </span>
                          <span
                            className={`ml-1.5 ${
                              m.isAddressed
                                ? 'text-slate-400 line-through'
                                : 'text-slate-100'
                            }`}
                          >
                            {m.content}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* =========================================================
          MODAL 1: SHARE TEAM LINK & QR CODE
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
                  Teammates enter their name and claim 1 of 8 sticky colours.
                  Assigned Cohort Mentors unlock their 🎓 badge automatically on
                  this same link.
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

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Shareable board link
              </label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-base text-slate-800 focus:outline-none sm:text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl).catch(() => {});
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1600);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2F6846] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#245237]"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
              </div>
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
                  Sitting together in a lecture hall or cafe? Teammates can scan
                  this QR code to claim their sticky-note colour pad right away.
                </p>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="num font-semibold text-slate-800">
                    {seatsCount} of 8 pads claimed
                  </span>
                  {snapshot.viewer.canManageBoardSettings && (
                    <button
                      type="button"
                      onClick={() => void handleRegenerateShareLink()}
                      className="font-semibold text-slate-700 underline hover:text-slate-950"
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
          MODAL 2: TEAMMATE 8-COLOUR STICKY PAD JOIN GATE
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
                  Join Team Canvas
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your first name and pick an available sticky-note colour
                  (max 8 teammates).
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

            {seatsCount < 8 ? (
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

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Choose your sticky note colour
                    </label>
                    <span className="num text-[11px] font-semibold text-[#065F46]">
                      {8 - seatsCount} of 8 open
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {BMC_EIGHT_COLOURS.map((c) => {
                      const takenSeat = teammateSeats.find(
                        (s) => s.colourKey === c.key
                      );
                      const isSelected = !takenSeat && joinColour === c.key;
                      if (takenSeat) {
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
                            <span className="max-w-[70px] truncate text-[10px] font-medium text-slate-400">
                              {takenSeat.displayName}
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
                </div>

                <button
                  type="submit"
                  disabled={isJoining || !joinName.trim()}
                  className="w-full rounded-xl bg-[#2F6846] py-2.5 text-xs font-semibold text-white transition hover:bg-[#245237] disabled:opacity-50"
                >
                  {isJoining ? 'Joining room...' : 'Claim Sticky Pad & Enter →'}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                All 8 sticky-note pads on this board have been claimed. You can
                view the board live, or click your name below if you switched
                devices.
              </div>
            )}

            {/* Device Switch Rejoin Helper */}
            {teammateSeats.filter((s) => !s.isOwner).length > 0 && (
              <div className="space-y-1.5 border-t border-line pt-3">
                <div className="text-[11px] font-medium text-slate-500">
                  Switched laptop or phone? Rejoin your existing pad:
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

            {/* Cohort Mentor Sign-In Redirect */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-[11px] text-slate-600">
              <span>
                🎓 <strong>Cohort Mentor?</strong> Assigned staff don’t use a
                student slot.
              </span>
              <Link
                href={
                  snapshot.board.cohortInfo
                    ? `/accelerator/${snapshot.board.cohortInfo.cohortId}?next=${encodeURIComponent(
                        `/canvas/${snapshot.board.shareToken}`
                      )}`
                    : `/login?next=${encodeURIComponent(
                        `/canvas/${snapshot.board.shareToken}`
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

      {/* =========================================================
          MODAL 3: CREATE NEW BOARD (MULTI-BOARD PAID PERK)
         ========================================================= */}
      {isNewBoardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleConfirmCreateBoard}
            className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Create New Team Canvas Board
              </h3>
              <button
                type="button"
                onClick={() => setIsNewBoardModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Spin up a fresh 9-block sticky board to explore an alternative
              customer segment, pricing model, or pivot ({boardsList.length} of{' '}
              {maxBoardsAllowed} used).
            </p>
            <input
              type="text"
              required
              maxLength={80}
              value={newBoardTitle}
              onChange={(e) => setNewBoardTitle(e.target.value)}
              placeholder="e.g., Board 2: B2B SaaS Angle"
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base text-slate-900 focus:border-[#2F6846] focus:bg-white focus:outline-none sm:text-sm"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsNewBoardModalOpen(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingBoard}
                className="rounded-xl bg-[#2F6846] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245237] disabled:opacity-50"
              >
                {isCreatingBoard ? 'Creating...' : 'Create Board →'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================
          MODAL 4: OWNER-ONLY DELETE BOARD CONFIRMATION
         ========================================================= */}
      {isDeleteBoardModalOpen && snapshot.viewer.canManageBoardSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Delete Team Canvas Board?
              </h3>
              <button
                type="button"
                onClick={() => setIsDeleteBoardModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Permanently delete{' '}
              <strong className="text-slate-900">{snapshot.board.title}</strong>
              {snapshot.notes.length > 0
                ? ` and all ${snapshot.notes.length} sticky note${
                    snapshot.notes.length === 1 ? '' : 's'
                  } on it`
                : ''}
              ? Its shared team link will also be revoked immediately.
              {boardsList.length <= 1
                ? ' A fresh empty Board 1 will be created for you automatically.'
                : ''}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingBoard}
                onClick={() => setIsDeleteBoardModalOpen(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingBoard}
                onClick={() => void handleConfirmDeleteBoard()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {isDeletingBoard ? 'Deleting...' : 'Yes, Delete Board'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
