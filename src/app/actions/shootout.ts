'use server';

import crypto from 'crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import {
  db,
  ensureDatabaseSchemaSynced,
  shootoutBoards,
  shootoutParticipants,
  shootoutIdeas,
  shootoutScores,
  bmcBoards,
  bmcParticipants,
  bmcStickyNotes,
  startupPlans,
  users,
  userEntitlements,
  cohorts,
  cohortStaff,
  type BmcStickyColourKey,
  type ShootoutPhase,
} from '@/db';
import {
  verifyActiveSessionAndPlanOwnership,
  getVerifiedActiveFounderFromCookie,
  requireVerifiedSuperAdminSession,
  getBmcParticipantSeatFromCookie,
  setBmcParticipantSeatCookie,
  checkRateLimit,
  getTrustedClientIp,
} from '@/lib/auth/server-auth';
import {
  getMaxBmcBoardsForEntitlement,
  type EntitlementPlanType,
} from '@/lib/entitlements';
import { broadcastBmcBoardUpdate } from '@/lib/bmc-events';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_TEAMMATE_COLOURS: BmcStickyColourKey[] = [
  'canary',
  'mint',
  'sky',
  'coral',
  'peach',
  'teal',
  'sand',
  'lime',
];

const MAX_TEAMMATE_PADS = 8;

export interface ShootoutParticipantDto {
  id: string;
  displayName: string;
  colourKey: BmcStickyColourKey;
  isOwner: boolean;
  isMentor: boolean;
  hasPitched: boolean;
  scoredIdeasCount: number;
  requiredScoresCount: number;
  ballotComplete: boolean;
}

export interface ShootoutScoreSet {
  painScore: number;
  accessScore: number;
  speedScore: number;
  excitementScore: number;
}

export interface ShootoutRevealedBallot {
  participantId: string;
  displayName: string;
  colourKey: BmcStickyColourKey;
  painScore: number;
  accessScore: number;
  speedScore: number;
  excitementScore: number;
  totalOutOf20: number;
}

export interface ShootoutIdeaDto {
  id: string;
  title: string;
  pitchText: string;
  mentorNote: string | null;
  mentorAuthorName: string | null;
  isOwnPitch: boolean;
  /** Strictly null during BLIND phase to guarantee zero bias */
  pitcherName: string | null;
  pitcherColourKey: BmcStickyColourKey | null;
  /** Caller's private ballot for this idea (null if own pitch or not yet scored) */
  myScore: ShootoutScoreSet | null;
  /** Populated ONLY when phase === 'REVEALED' */
  revealedStats: {
    convictionPercent: number;
    votersCount: number;
    avgPain: number;
    avgAccess: number;
    avgSpeed: number;
    avgExcitement: number;
    ballots: ShootoutRevealedBallot[];
    maxSpread: {
      criterionLabel: string;
      diff: number;
      highWho: string;
      highVal: number;
      lowWho: string;
      lowVal: number;
    } | null;
  } | null;
  createdAtIso: string;
}

export interface ShootoutBoardSummaryItem {
  id: string;
  title: string;
  shareToken: string;
  phase: ShootoutPhase;
  isLocked: boolean;
  ideasCount: number;
  seatsClaimedCount: number;
  updatedAtIso: string;
}

export type ShootoutViewerRole =
  | 'OWNER'
  | 'MENTOR'
  | 'TEAMMATE'
  | 'UNCLAIMED_GUEST';

export interface ShootoutRoomSnapshot {
  board: {
    id: string;
    planId: string;
    planTitle: string;
    title: string;
    shareToken: string;
    phase: ShootoutPhase;
    isLocked: boolean;
    cohortInfo: {
      cohortId: string;
      cohortName: string;
      organizationName: string;
    } | null;
    updatedAtIso: string;
  };
  participants: ShootoutParticipantDto[];
  ideas: ShootoutIdeaDto[];
  ballotsCompletedCount: number;
  totalVotersCount: number;
  viewer: {
    role: ShootoutViewerRole;
    participant: ShootoutParticipantDto | null;
    hasPitchedOwnIdea: boolean;
    canManageBoardSettings: boolean;
  };
}

function generateShareToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

function sanitizeText(raw: string | undefined, maxLen: number): string {
  return (raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function clampScore(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, n));
}

function broadcastShootout(shareToken: string) {
  broadcastBmcBoardUpdate(`shootout:${shareToken}`);
}

function buildWorkshopDemoShootoutSnapshot(
  phase: ShootoutPhase
): ShootoutRoomSnapshot {
  const nowIso = new Date().toISOString();
  const revealed = phase === 'REVEALED';
  const participants: ShootoutParticipantDto[] = [
    {
      id: 'demo-p1',
      displayName: 'Aoife (Facilitator)',
      colourKey: 'mint',
      isOwner: true,
      isMentor: false,
      hasPitched: true,
      scoredIdeasCount: 3,
      requiredScoresCount: 3,
      ballotComplete: true,
    },
    {
      id: 'demo-p2',
      displayName: 'Sam',
      colourKey: 'canary',
      isOwner: false,
      isMentor: false,
      hasPitched: true,
      scoredIdeasCount: 3,
      requiredScoresCount: 3,
      ballotComplete: true,
    },
    {
      id: 'demo-p3',
      displayName: 'Maya',
      colourKey: 'sky',
      isOwner: false,
      isMentor: false,
      hasPitched: true,
      scoredIdeasCount: 3,
      requiredScoresCount: 3,
      ballotComplete: true,
    },
    {
      id: 'demo-p4',
      displayName: 'Ronan',
      colourKey: 'coral',
      isOwner: false,
      isMentor: false,
      hasPitched: true,
      scoredIdeasCount: 3,
      requiredScoresCount: 3,
      ballotComplete: true,
    },
    {
      id: 'demo-p5',
      displayName: 'Dr. Niamh (Mentor)',
      colourKey: 'mentor',
      isOwner: false,
      isMentor: true,
      hasPitched: false,
      scoredIdeasCount: 4,
      requiredScoresCount: 4,
      ballotComplete: true,
    },
  ];

  const ideas: ShootoutIdeaDto[] = [
    {
      id: 'demo-idea-1',
      title: 'CampusGrid Solar',
      pitchText:
        'AI battery scheduling for university & commercial rooftops that cuts peak tariff bills by 28% with zero hardware swap.',
      mentorNote:
        'Strongest commercial pain + immediate campus pilot access with Facilities.',
      mentorAuthorName: 'Dr. Niamh (Mentor)',
      isOwnPitch: false,
      pitcherName: revealed ? 'Sam' : null,
      pitcherColourKey: revealed ? 'canary' : null,
      myScore: { painScore: 5, accessScore: 5, speedScore: 4, excitementScore: 5 },
      revealedStats: revealed
        ? {
            convictionPercent: 93,
            votersCount: 4,
            avgPain: 4.8,
            avgAccess: 4.5,
            avgSpeed: 4.3,
            avgExcitement: 4.9,
            ballots: [
              { participantId: 'demo-p1', displayName: 'Aoife', colourKey: 'mint', painScore: 5, accessScore: 5, speedScore: 4, excitementScore: 5, totalOutOf20: 19 },
              { participantId: 'demo-p3', displayName: 'Maya', colourKey: 'sky', painScore: 5, accessScore: 4, speedScore: 5, excitementScore: 5, totalOutOf20: 19 },
              { participantId: 'demo-p4', displayName: 'Ronan', colourKey: 'coral', painScore: 4, accessScore: 5, speedScore: 4, excitementScore: 5, totalOutOf20: 18 },
            ],
            maxSpread: null,
          }
        : null,
      createdAtIso: nowIso,
    },
    {
      id: 'demo-idea-2',
      title: 'MediTrack ColdChain',
      pitchText:
        'Low-cost cellular temperature tags alerting biobanks and clinics before dry-ice shipments spoil in transit.',
      mentorNote: 'High urgency in pharma logistics; hardware certification adds 4–6 months.',
      mentorAuthorName: 'Dr. Niamh (Mentor)',
      isOwnPitch: false,
      pitcherName: revealed ? 'Maya' : null,
      pitcherColourKey: revealed ? 'sky' : null,
      myScore: { painScore: 5, accessScore: 4, speedScore: 3, excitementScore: 4 },
      revealedStats: revealed
        ? {
            convictionPercent: 81,
            votersCount: 4,
            avgPain: 4.8,
            avgAccess: 3.8,
            avgSpeed: 3.2,
            avgExcitement: 4.4,
            ballots: [
              { participantId: 'demo-p1', displayName: 'Aoife', colourKey: 'mint', painScore: 5, accessScore: 4, speedScore: 3, excitementScore: 4, totalOutOf20: 16 },
              { participantId: 'demo-p2', displayName: 'Sam', colourKey: 'canary', painScore: 5, accessScore: 4, speedScore: 3, excitementScore: 5, totalOutOf20: 17 },
            ],
            maxSpread: null,
          }
        : null,
      createdAtIso: nowIso,
    },
    {
      id: 'demo-idea-3',
      title: 'CrateSwap Packaging',
      pitchText:
        'Reusable returnable delivery crates for local farm-to-cafe food distributors replacing single-use cardboard.',
      mentorNote: null,
      mentorAuthorName: null,
      isOwnPitch: false,
      pitcherName: revealed ? 'Ronan' : null,
      pitcherColourKey: revealed ? 'coral' : null,
      myScore: { painScore: 4, accessScore: 4, speedScore: 4, excitementScore: 3 },
      revealedStats: revealed
        ? {
            convictionPercent: 72,
            votersCount: 4,
            avgPain: 3.8,
            avgAccess: 4.0,
            avgSpeed: 3.8,
            avgExcitement: 3.5,
            ballots: [
              { participantId: 'demo-p1', displayName: 'Aoife', colourKey: 'mint', painScore: 4, accessScore: 4, speedScore: 4, excitementScore: 3, totalOutOf20: 15 },
            ],
            maxSpread: null,
          }
        : null,
      createdAtIso: nowIso,
    },
    {
      id: 'demo-idea-4',
      title: 'RentEase Deposit AI',
      pitchText:
        'Timestamped move-in inspection app that resolves student & landlord deposit disputes in 5 minutes.',
      mentorNote: null,
      mentorAuthorName: null,
      isOwnPitch: true,
      pitcherName: revealed ? 'Aoife (Facilitator)' : null,
      pitcherColourKey: revealed ? 'mint' : null,
      myScore: null,
      revealedStats: revealed
        ? {
            convictionPercent: 66,
            votersCount: 3,
            avgPain: 4.0,
            avgAccess: 3.3,
            avgSpeed: 3.7,
            avgExcitement: 3.2,
            ballots: [
              { participantId: 'demo-p2', displayName: 'Sam', colourKey: 'canary', painScore: 4, accessScore: 3, speedScore: 4, excitementScore: 3, totalOutOf20: 14 },
            ],
            maxSpread: null,
          }
        : null,
      createdAtIso: nowIso,
    },
  ];

  return {
    board: {
      id: 'demo-shootout-workshop',
      planId: 'plan-demo-workshop',
      planTitle: 'Harbour Hub — Week 1 Workshop',
      title: 'Week 1 Idea Shootout',
      shareToken: revealed ? 'workshop-demo-revealed' : 'workshop-demo',
      phase,
      isLocked: false,
      cohortInfo: {
        cohortId: 'harbour-demo',
        cohortName: 'Harbour Innovation Hub — Spring 2026',
        organizationName: 'Harbour Innovation Hub',
      },
      updatedAtIso: nowIso,
    },
    participants,
    ideas,
    ballotsCompletedCount: 5,
    totalVotersCount: 5,
    viewer: {
      role: 'OWNER',
      participant: participants[0],
      hasPitchedOwnIdea: true,
      canManageBoardSettings: true,
    },
  };
}

async function resolveShootoutRoomByShareToken(shareToken: string): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  const cleanToken = sanitizeText(shareToken, 80);
  if (cleanToken === 'workshop-demo') {
    return { ok: true, snapshot: buildWorkshopDemoShootoutSnapshot('BLIND') };
  }
  if (cleanToken === 'workshop-demo-revealed') {
    return { ok: true, snapshot: buildWorkshopDemoShootoutSnapshot('REVEALED') };
  }
  if (!cleanToken) {
    return { ok: false, error: 'Invalid shootout link.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(shootoutBoards)
    .where(eq(shootoutBoards.shareToken, cleanToken))
    .limit(1);

  if (!boardRow) {
    return {
      ok: false,
      error:
        'This Idea Shootout link was not found or has been reset by the owner.',
    };
  }

  const [planRow] = await db
    .select({
      id: startupPlans.id,
      title: startupPlans.title,
      ownerUserId: startupPlans.ownerUserId,
      cohortId: startupPlans.cohortId,
    })
    .from(startupPlans)
    .where(eq(startupPlans.id, boardRow.planId))
    .limit(1);

  if (!planRow) {
    return { ok: false, error: 'Associated startup plan no longer exists.' };
  }

  const [ownerRow] = await db
    .select({
      id: users.id,
      name: users.name,
      cohortId: users.cohortId,
    })
    .from(users)
    .where(eq(users.id, planRow.ownerUserId))
    .limit(1);

  const effectiveCohortId = planRow.cohortId || ownerRow?.cohortId || null;
  let cohortInfo: ShootoutRoomSnapshot['board']['cohortInfo'] = null;
  if (effectiveCohortId) {
    const [cRow] = await db
      .select({
        id: cohorts.id,
        name: cohorts.name,
        organizationName: cohorts.organizationName,
      })
      .from(cohorts)
      .where(eq(cohorts.id, effectiveCohortId))
      .limit(1);
    if (cRow) {
      cohortInfo = {
        cohortId: cRow.id,
        cohortName: cRow.name,
        organizationName: cRow.organizationName || cRow.name,
      };
    }
  }

  let participantRows = await db
    .select()
    .from(shootoutParticipants)
    .where(eq(shootoutParticipants.boardId, boardRow.id))
    .orderBy(asc(shootoutParticipants.createdAt));

  const activeUser = await getVerifiedActiveFounderFromCookie();
  const superAdmin = await requireVerifiedSuperAdminSession();

  let viewerRole: ShootoutViewerRole = 'UNCLAIMED_GUEST';
  let activeParticipantRow: (typeof participantRows)[number] | null = null;

  // 1. Plan Owner or Super Admin
  if (
    (activeUser && activeUser.userId === planRow.ownerUserId) ||
    (activeUser && activeUser.role === 'SUPER_ADMIN') ||
    Boolean(superAdmin)
  ) {
    viewerRole = 'OWNER';
    const existingOwner = participantRows.find((p) => p.isOwner);
    if (existingOwner) {
      activeParticipantRow = existingOwner;
    } else {
      const takenColours = new Set(
        participantRows.filter((p) => !p.isMentor).map((p) => p.colourKey)
      );
      const ownerColour =
        VALID_TEAMMATE_COLOURS.find((c) => !takenColours.has(c)) || 'canary';
      const [insertedOwner] = await db
        .insert(shootoutParticipants)
        .values({
          boardId: boardRow.id,
          userId: ownerRow?.id || activeUser?.userId || null,
          displayName: sanitizeText(
            activeUser?.name || ownerRow?.name || 'Founder',
            40
          ),
          colourKey: ownerColour,
          isOwner: true,
          isMentor: false,
        })
        .returning();
      if (insertedOwner) {
        participantRows = [...participantRows, insertedOwner];
        activeParticipantRow = insertedOwner;
      }
    }
  } else if (activeUser && effectiveCohortId) {
    // 2. Auto-Verified Cohort Staff (`cohort_staff`)
    const staffMatches = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, effectiveCohortId),
          activeUser.emailVerified
            ? sql`(${cohortStaff.userId} = ${activeUser.userId} OR LOWER(${cohortStaff.email}) = LOWER(${activeUser.email}))`
            : eq(cohortStaff.userId, activeUser.userId)
        )
      )
      .limit(1);

    if (staffMatches.length > 0) {
      viewerRole = 'MENTOR';
      const staff = staffMatches[0];
      const existingMentor = participantRows.find(
        (p) => p.isMentor && p.userId === activeUser.userId
      );
      if (existingMentor) {
        activeParticipantRow = existingMentor;
      } else {
        const [insertedMentor] = await db
          .insert(shootoutParticipants)
          .values({
            boardId: boardRow.id,
            userId: activeUser.userId,
            displayName: sanitizeText(
              staff.name || activeUser.name || 'Cohort Mentor',
              48
            ),
            colourKey: 'mentor',
            isOwner: false,
            isMentor: true,
          })
          .returning();
        if (insertedMentor) {
          participantRows = [...participantRows, insertedMentor];
          activeParticipantRow = insertedMentor;
        }
      }
    }
  }

  // 3. Guest Seat Cookie
  if (viewerRole === 'UNCLAIMED_GUEST') {
    const cookieSeatId = await getBmcParticipantSeatFromCookie(boardRow.id);
    if (cookieSeatId) {
      const matched = participantRows.find(
        (p) => p.id === cookieSeatId && !p.isMentor
      );
      if (matched) {
        viewerRole = matched.isOwner ? 'OWNER' : 'TEAMMATE';
        activeParticipantRow = matched;
      }
    }
  }

  if (activeParticipantRow) {
    db.update(shootoutParticipants)
      .set({ lastSeenAt: new Date() })
      .where(eq(shootoutParticipants.id, activeParticipantRow.id))
      .catch(() => {});
  }

  const ideaRows = await db
    .select()
    .from(shootoutIdeas)
    .where(eq(shootoutIdeas.boardId, boardRow.id))
    .orderBy(asc(shootoutIdeas.createdAt));

  const scoreRows = await db
    .select()
    .from(shootoutScores)
    .where(eq(shootoutScores.boardId, boardRow.id));

  const participantMap = new Map(participantRows.map((p) => [p.id, p]));
  const isRevealed = boardRow.phase === 'REVEALED';
  const viewerParticipantId = activeParticipantRow?.id || null;

  const participantDtos: ShootoutParticipantDto[] = participantRows.map((p) => {
    const pitchedByMe = ideaRows.some((i) => i.participantId === p.id);
    const eligibleIdeas = p.isMentor
      ? []
      : ideaRows.filter((i) => i.participantId !== p.id);
    const scoredCount = p.isMentor
      ? 0
      : scoreRows.filter(
          (s) =>
            s.participantId === p.id &&
            eligibleIdeas.some((e) => e.id === s.ideaId)
        ).length;
    const reqCount = eligibleIdeas.length;
    return {
      id: p.id,
      displayName: p.displayName,
      colourKey: p.colourKey,
      isOwner: p.isOwner,
      isMentor: p.isMentor,
      hasPitched: pitchedByMe,
      scoredIdeasCount: scoredCount,
      requiredScoresCount: reqCount,
      ballotComplete: !p.isMentor && reqCount > 0 && scoredCount >= reqCount,
    };
  });

  const nonMentorVoters = participantDtos.filter((p) => !p.isMentor);
  const ballotsCompletedCount = nonMentorVoters.filter(
    (p) => p.ballotComplete
  ).length;

  const CRITERIA_META = [
    { key: 'painScore' as const, label: 'Pain urgency' },
    { key: 'accessScore' as const, label: 'Monday access' },
    { key: 'speedScore' as const, label: 'Ease of V1' },
    { key: 'excitementScore' as const, label: 'Excitement' },
  ];

  const ideaDtos: ShootoutIdeaDto[] = ideaRows.map((idea) => {
    const isOwnPitch = Boolean(
      viewerParticipantId && idea.participantId === viewerParticipantId
    );
    const myScoreRow =
      viewerParticipantId && !isOwnPitch
        ? scoreRows.find(
            (s) =>
              s.ideaId === idea.id && s.participantId === viewerParticipantId
          )
        : undefined;

    let revealedStats: ShootoutIdeaDto['revealedStats'] = null;
    if (isRevealed) {
      // Strictly exclude any self-score if one ever existed
      const validScores = scoreRows.filter(
        (s) => s.ideaId === idea.id && s.participantId !== idea.participantId
      );
      const votersCount = validScores.length;
      const ballots: ShootoutRevealedBallot[] = validScores.map((s) => {
        const p = participantMap.get(s.participantId);
        return {
          participantId: s.participantId,
          displayName: p?.displayName || 'Teammate',
          colourKey: p?.colourKey || 'canary',
          painScore: s.painScore,
          accessScore: s.accessScore,
          speedScore: s.speedScore,
          excitementScore: s.excitementScore,
          totalOutOf20:
            s.painScore + s.accessScore + s.speedScore + s.excitementScore,
        };
      });

      const avg = (fn: (b: ShootoutRevealedBallot) => number) =>
        votersCount === 0
          ? 0
          : Number(
              (ballots.reduce((acc, b) => acc + fn(b), 0) / votersCount).toFixed(
                1
              )
            );

      const totalPoints = ballots.reduce((acc, b) => acc + b.totalOutOf20, 0);
      const convictionPercent =
        votersCount === 0
          ? 0
          : Math.round((totalPoints / (votersCount * 20)) * 100);

      let maxSpread: NonNullable<ShootoutIdeaDto['revealedStats']>['maxSpread'] =
        null;
      if (ballots.length >= 2) {
        for (const crit of CRITERIA_META) {
          const sorted = [...ballots].sort((a, b) => b[crit.key] - a[crit.key]);
          const diff = sorted[0][crit.key] - sorted[sorted.length - 1][crit.key];
          if (diff >= 3 && (!maxSpread || diff > maxSpread.diff)) {
            maxSpread = {
              criterionLabel: crit.label,
              diff,
              highWho: sorted[0].displayName,
              highVal: sorted[0][crit.key],
              lowWho: sorted[sorted.length - 1].displayName,
              lowVal: sorted[sorted.length - 1][crit.key],
            };
          }
        }
      }

      revealedStats = {
        convictionPercent,
        votersCount,
        avgPain: avg((b) => b.painScore),
        avgAccess: avg((b) => b.accessScore),
        avgSpeed: avg((b) => b.speedScore),
        avgExcitement: avg((b) => b.excitementScore),
        ballots,
        maxSpread,
      };
    }

    return {
      id: idea.id,
      title: idea.title,
      pitchText: idea.pitchText,
      mentorNote: idea.mentorNote,
      mentorAuthorName: idea.mentorAuthorName,
      isOwnPitch,
      // AUTOMATIC REVEAL when phase === 'REVEALED'; STRICTLY NULL during 'BLIND'
      pitcherName: isRevealed ? idea.pitcherName : null,
      pitcherColourKey: isRevealed ? idea.pitcherColourKey : null,
      myScore: myScoreRow
        ? {
            painScore: myScoreRow.painScore,
            accessScore: myScoreRow.accessScore,
            speedScore: myScoreRow.speedScore,
            excitementScore: myScoreRow.excitementScore,
          }
        : null,
      revealedStats,
      createdAtIso: idea.createdAt.toISOString(),
    };
  });

  // Sort ranked ideas highest conviction first when REVEALED
  if (isRevealed) {
    ideaDtos.sort(
      (a, b) =>
        (b.revealedStats?.convictionPercent ?? 0) -
        (a.revealedStats?.convictionPercent ?? 0)
    );
  }

  const viewerDto = viewerParticipantId
    ? participantDtos.find((p) => p.id === viewerParticipantId) || null
    : null;

  return {
    ok: true,
    snapshot: {
      board: {
        id: boardRow.id,
        planId: planRow.id,
        planTitle: planRow.title,
        title: boardRow.title,
        shareToken: boardRow.shareToken,
        phase: boardRow.phase,
        isLocked: boardRow.isLocked,
        cohortInfo,
        updatedAtIso: boardRow.updatedAt.toISOString(),
      },
      participants: participantDtos,
      ideas: ideaDtos,
      ballotsCompletedCount,
      totalVotersCount: nonMentorVoters.length,
      viewer: {
        role: viewerRole,
        participant: viewerDto,
        hasPitchedOwnIdea: Boolean(viewerDto?.hasPitched),
        canManageBoardSettings: viewerRole === 'OWNER',
      },
    },
  };
}

/**
 * 1. Workspace Action: Lists or initializes Shootout 1 for a plan.
 */
export async function listOrEnsurePlanShootoutBoardsAction(
  planId: string
): Promise<{
  ok: boolean;
  isLocalPreview?: boolean;
  error?: string;
  maxBoardsAllowed: number;
  boards: ShootoutBoardSummaryItem[];
  activeSnapshot?: ShootoutRoomSnapshot;
}> {
  if (!planId || !UUID_REGEX.test(planId)) {
    return {
      ok: true,
      isLocalPreview: true,
      maxBoardsAllowed: 1,
      boards: [],
    };
  }

  await ensureDatabaseSchemaSynced();

  const ownership = await verifyActiveSessionAndPlanOwnership(planId);
  if (!ownership.authorized || !ownership.userId) {
    return {
      ok: false,
      error: ownership.reason || 'Unauthorized plan access.',
      maxBoardsAllowed: 1,
      boards: [],
    };
  }

  const [entRow] = await db
    .select()
    .from(userEntitlements)
    .where(eq(userEntitlements.userId, ownership.userId))
    .limit(1);

  const maxBoardsAllowed = getMaxBmcBoardsForEntitlement({
    planType: (entRow?.planType || 'FREE_HOOK') as EntitlementPlanType,
    stackedCodesCount: entRow?.stackedCodesCount || 0,
  });

  let existing = await db
    .select()
    .from(shootoutBoards)
    .where(eq(shootoutBoards.planId, planId))
    .orderBy(asc(shootoutBoards.createdAt));

  if (existing.length === 0) {
    const [planRow] = await db
      .select({ ownerUserId: startupPlans.ownerUserId })
      .from(startupPlans)
      .where(eq(startupPlans.id, planId))
      .limit(1);

    if (planRow) {
      const [ownerUser] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, planRow.ownerUserId))
        .limit(1);

      const [created] = await db
        .insert(shootoutBoards)
        .values({
          planId,
          ownerUserId: planRow.ownerUserId,
          title: 'Shootout 1: Pick Our Winning Idea',
          shareToken: generateShareToken(),
          phase: 'BLIND',
          isLocked: false,
        })
        .returning();

      if (created) {
        await db.insert(shootoutParticipants).values({
          boardId: created.id,
          userId: planRow.ownerUserId,
          displayName: sanitizeText(ownerUser?.name || 'Founder', 40),
          colourKey: 'canary',
          isOwner: true,
          isMentor: false,
        });
        existing = [created];
      }
    }
  }

  const summaries: ShootoutBoardSummaryItem[] = [];
  for (const b of existing) {
    const [iCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(shootoutIdeas)
      .where(eq(shootoutIdeas.boardId, b.id));
    const [pCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(shootoutParticipants)
      .where(
        and(
          eq(shootoutParticipants.boardId, b.id),
          eq(shootoutParticipants.isMentor, false)
        )
      );
    summaries.push({
      id: b.id,
      title: b.title,
      shareToken: b.shareToken,
      phase: b.phase,
      isLocked: b.isLocked,
      ideasCount: Number(iCount?.count ?? 0),
      seatsClaimedCount: Number(pCount?.count ?? 0),
      updatedAtIso: b.updatedAt.toISOString(),
    });
  }

  const firstToken = existing[0]?.shareToken;
  const resolved = firstToken
    ? await resolveShootoutRoomByShareToken(firstToken)
    : null;

  return {
    ok: true,
    maxBoardsAllowed,
    boards: summaries,
    activeSnapshot: resolved?.snapshot,
  };
}

/**
 * 2. Create an additional Shootout Board (1 free on FREE_HOOK, multi-board on Paid/Cohort).
 */
export async function createPlanShootoutBoardAction(input: {
  planId: string;
  title?: string;
}): Promise<{
  ok: boolean;
  paywallRequired?: boolean;
  maxBoardsAllowed?: number;
  error?: string;
  board?: ShootoutBoardSummaryItem;
  snapshot?: ShootoutRoomSnapshot;
}> {
  if (!input.planId || !UUID_REGEX.test(input.planId)) {
    return { ok: false, error: 'Sign in to create additional shootouts.' };
  }

  await ensureDatabaseSchemaSynced();

  const ownership = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!ownership.authorized || !ownership.userId) {
    return { ok: false, error: ownership.reason || 'Unauthorized.' };
  }

  const [entRow] = await db
    .select()
    .from(userEntitlements)
    .where(eq(userEntitlements.userId, ownership.userId))
    .limit(1);

  const maxBoardsAllowed = getMaxBmcBoardsForEntitlement({
    planType: (entRow?.planType || 'FREE_HOOK') as EntitlementPlanType,
    stackedCodesCount: entRow?.stackedCodesCount || 0,
  });

  const existing = await db
    .select({ id: shootoutBoards.id })
    .from(shootoutBoards)
    .where(eq(shootoutBoards.planId, input.planId));

  if (existing.length >= maxBoardsAllowed && !ownership.isSuperAdmin) {
    return {
      ok: false,
      paywallRequired: true,
      maxBoardsAllowed,
      error: `Your current plan includes ${maxBoardsAllowed} Idea Shootout room. Upgrade to run multiple shootouts.`,
    };
  }

  const [planRow] = await db
    .select({ ownerUserId: startupPlans.ownerUserId })
    .from(startupPlans)
    .where(eq(startupPlans.id, input.planId))
    .limit(1);

  if (!planRow) {
    return { ok: false, error: 'Plan not found.' };
  }

  const [ownerUser] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, planRow.ownerUserId))
    .limit(1);

  const nextNum = existing.length + 1;
  const cleanTitle =
    sanitizeText(input.title, 90) || `Shootout ${nextNum}: Round ${nextNum}`;

  const [created] = await db
    .insert(shootoutBoards)
    .values({
      planId: input.planId,
      ownerUserId: planRow.ownerUserId,
      title: cleanTitle,
      shareToken: generateShareToken(),
      phase: 'BLIND',
      isLocked: false,
    })
    .returning();

  await db.insert(shootoutParticipants).values({
    boardId: created.id,
    userId: planRow.ownerUserId,
    displayName: sanitizeText(ownerUser?.name || 'Founder', 40),
    colourKey: 'canary',
    isOwner: true,
    isMentor: false,
  });

  const resolved = await resolveShootoutRoomByShareToken(created.shareToken);

  return {
    ok: true,
    maxBoardsAllowed,
    board: {
      id: created.id,
      title: created.title,
      shareToken: created.shareToken,
      phase: created.phase,
      isLocked: created.isLocked,
      ideasCount: 0,
      seatsClaimedCount: 1,
      updatedAtIso: created.updatedAt.toISOString(),
    },
    snapshot: resolved.snapshot,
  };
}

/**
 * 3. Public / Shared Room Fetch (`/shootout/[shareToken]`).
 */
export async function getShootoutBoardByShareTokenAction(shareToken: string) {
  return resolveShootoutRoomByShareToken(shareToken);
}

/**
 * 4. Guest Teammate Claims 1 of the 8 Sticky Pads (or Rejoins).
 */
export async function claimShootoutGuestSeatAction(input: {
  shareToken: string;
  displayName: string;
  colourKey: BmcStickyColourKey;
  rejoinParticipantId?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`shootout:join:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return { ok: false, error: 'Too many join attempts. Please wait a moment.' };
  }

  const resolved = await resolveShootoutRoomByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Shootout not found.' };
  }

  const boardId = resolved.snapshot.board.id;
  const activeUser = await getVerifiedActiveFounderFromCookie();
  const existingCookieSeatId = await getBmcParticipantSeatFromCookie(boardId);

  // Prevent blind-ballot deanonymization and seat hijacking: only allow rejoining a seat
  // with a matching signed HttpOnly seat cookie or matching authenticated userId.
  if (input.rejoinParticipantId && UUID_REGEX.test(input.rejoinParticipantId)) {
    const [targetSeat] = await db
      .select({
        id: shootoutParticipants.id,
        userId: shootoutParticipants.userId,
        isOwner: shootoutParticipants.isOwner,
        isMentor: shootoutParticipants.isMentor,
      })
      .from(shootoutParticipants)
      .where(
        and(
          eq(shootoutParticipants.id, input.rejoinParticipantId),
          eq(shootoutParticipants.boardId, boardId)
        )
      )
      .limit(1);

    if (targetSeat && !targetSeat.isMentor && !targetSeat.isOwner) {
      const ownsViaCookie = existingCookieSeatId === targetSeat.id;
      const ownsViaAccount = Boolean(
        activeUser?.userId && targetSeat.userId === activeUser.userId
      );
      if (ownsViaCookie || ownsViaAccount) {
        await setBmcParticipantSeatCookie(boardId, targetSeat.id);
        return resolveShootoutRoomByShareToken(input.shareToken);
      }
      return {
        ok: false,
        error:
          'To keep blind ballots private, you can only rejoin a seat from the original device or while signed into the same account. Please claim a new pad instead.',
      };
    }
  }

  const cleanName = sanitizeText(input.displayName, 36);
  if (!cleanName) {
    return { ok: false, error: 'Please enter your first name.' };
  }

  if (!VALID_TEAMMATE_COLOURS.includes(input.colourKey)) {
    return { ok: false, error: 'Please choose a valid colour.' };
  }

  const teammateSeats = resolved.snapshot.participants.filter(
    (p) => !p.isMentor
  );
  if (teammateSeats.length >= MAX_TEAMMATE_PADS) {
    return {
      ok: false,
      error: 'All 8 teammate pads on this shootout are claimed.',
    };
  }

  const taken = teammateSeats.some((p) => p.colourKey === input.colourKey);
  const chosenColour = taken
    ? VALID_TEAMMATE_COLOURS.find(
        (c) => !teammateSeats.some((p) => p.colourKey === c)
      )
    : input.colourKey;

  if (!chosenColour) {
    return { ok: false, error: 'All 8 colours are taken.' };
  }

  const [inserted] = await db
    .insert(shootoutParticipants)
    .values({
      boardId,
      userId: activeUser?.userId ?? null,
      displayName: cleanName,
      colourKey: chosenColour,
      isOwner: false,
      isMentor: false,
    })
    .returning();

  await setBmcParticipantSeatCookie(boardId, inserted.id);
  broadcastShootout(resolved.snapshot.board.shareToken);

  return resolveShootoutRoomByShareToken(input.shareToken);
}

/**
 * 5. Pitch Candidate Idea (Strictly 1 idea per teammate; Mentors leave notes, not competing pitches).
 */
export async function pitchShootoutIdeaAction(input: {
  shareToken: string;
  title: string;
  pitchText: string;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`shootout:pitch:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return { ok: false, error: 'Rate limit reached.' };
  }

  const resolved = await resolveShootoutRoomByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Shootout not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'This shootout is locked.' };
  }
  if (board.phase === 'REVEALED') {
    return {
      ok: false,
      error:
        'Scores are already revealed. Switch back to Blind Scoring to pitch new ideas.',
    };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return { ok: false, error: 'Claim a teammate pad first to pitch an idea.' };
  }
  if (viewer.participant.isMentor) {
    return {
      ok: false,
      error: 'Cohort Mentors leave reality-check notes on student ideas rather than pitching competing ideas.',
    };
  }

  // Strictly enforce MAX 1 PITCH PER TEAMMATE
  const existingPitch = await db
    .select({ id: shootoutIdeas.id })
    .from(shootoutIdeas)
    .where(
      and(
        eq(shootoutIdeas.boardId, board.id),
        eq(shootoutIdeas.participantId, viewer.participant.id)
      )
    )
    .limit(1);

  if (existingPitch.length > 0) {
    return {
      ok: false,
      error:
        'Each teammate can pitch 1 idea per shootout. You can edit or remove your existing pitch if you want to swap it.',
    };
  }

  const cleanTitle = sanitizeText(input.title, 120);
  const cleanPitch = sanitizeText(input.pitchText, 480);
  if (!cleanTitle) {
    return { ok: false, error: 'Please enter a short working title.' };
  }

  await db.insert(shootoutIdeas).values({
    boardId: board.id,
    participantId: viewer.participant.id,
    pitcherName: viewer.participant.displayName,
    pitcherColourKey: viewer.participant.colourKey,
    title: cleanTitle,
    pitchText:
      cleanPitch || 'Candidate startup idea submitted for blind team scoring.',
  });

  await db
    .update(shootoutBoards)
    .set({ updatedAt: new Date() })
    .where(eq(shootoutBoards.id, board.id));

  broadcastShootout(board.shareToken);
  return resolveShootoutRoomByShareToken(input.shareToken);
}

/**
 * 6. Delete Own Pitch (or Owner delete any) / Mentor Add Reality-Check Note.
 */
export async function updateOrDeleteShootoutIdeaAction(input: {
  shareToken: string;
  ideaId: string;
  action: 'DELETE' | 'SET_MENTOR_NOTE' | 'UPDATE';
  mentorNote?: string;
  title?: string;
  pitchText?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.ideaId)) {
    return { ok: false, error: 'Invalid idea ID.' };
  }

  const resolved = await resolveShootoutRoomByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Shootout not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'Board is locked.' };
  }
  if (!viewer.participant) {
    return { ok: false, error: 'Join the shootout first.' };
  }

  const [ideaRow] = await db
    .select()
    .from(shootoutIdeas)
    .where(
      and(
        eq(shootoutIdeas.id, input.ideaId),
        eq(shootoutIdeas.boardId, board.id)
      )
    )
    .limit(1);

  if (!ideaRow) {
    return { ok: false, error: 'Idea not found.' };
  }

  if (input.action === 'SET_MENTOR_NOTE') {
    if (!viewer.participant.isMentor) {
      return {
        ok: false,
        error: 'Only verified Cohort Mentors can post mentor reality-check notes.',
      };
    }
    const cleanNote = sanitizeText(input.mentorNote, 400);
    await db
      .update(shootoutIdeas)
      .set({
        mentorNote: cleanNote || null,
        mentorAuthorName: cleanNote ? viewer.participant.displayName : null,
        updatedAt: new Date(),
      })
      .where(eq(shootoutIdeas.id, ideaRow.id));
  } else if (input.action === 'UPDATE') {
    if (board.phase !== 'BLIND') {
      return {
        ok: false,
        error: 'Pitches can only be edited during the Blind Scoring phase.',
      };
    }
    const isOwner = viewer.role === 'OWNER';
    const isPitcher = ideaRow.participantId === viewer.participant.id;
    if (!isOwner && !isPitcher) {
      return {
        ok: false,
        error: 'You can only edit your own pitch.',
      };
    }
    const cleanTitle = sanitizeText(input.title, 120);
    const cleanPitch = sanitizeText(input.pitchText, 480);
    if (cleanTitle.length < 3) {
      return { ok: false, error: 'Idea title must be at least 3 characters.' };
    }
    if (cleanPitch.length < 10) {
      return {
        ok: false,
        error: 'Please add a short pitch description (at least 10 characters).',
      };
    }
    await db
      .update(shootoutIdeas)
      .set({
        title: cleanTitle,
        pitchText: cleanPitch,
        updatedAt: new Date(),
      })
      .where(eq(shootoutIdeas.id, ideaRow.id));
  } else if (input.action === 'DELETE') {
    const isOwner = viewer.role === 'OWNER';
    const isPitcher = ideaRow.participantId === viewer.participant.id;
    if (!isOwner && !isPitcher) {
      return {
        ok: false,
        error: 'You can only remove your own pitch (or the Owner can remove any pitch).',
      };
    }
    await db.delete(shootoutIdeas).where(eq(shootoutIdeas.id, ideaRow.id));
  }

  await db
    .update(shootoutBoards)
    .set({ updatedAt: new Date() })
    .where(eq(shootoutBoards.id, board.id));

  broadcastShootout(board.shareToken);
  return resolveShootoutRoomByShareToken(input.shareToken);
}

/**
 * 7. Submit / Update Private Blind Score (1–5 across 4 criteria).
 * STRICTLY BLOCKS SELF-SCORING (`idea.participantId === viewer.participant.id`)!
 */
export async function submitShootoutScoreAction(input: {
  shareToken: string;
  ideaId: string;
  painScore: number;
  accessScore: number;
  speedScore: number;
  excitementScore: number;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.ideaId)) {
    return { ok: false, error: 'Invalid idea ID.' };
  }

  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`shootout:score:${clientIp}`, 120, 60_000);
  if (!rate.allowed) {
    return { ok: false, error: 'Rate limit reached.' };
  }

  const resolved = await resolveShootoutRoomByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Shootout not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'This shootout is locked.' };
  }
  if (board.phase === 'REVEALED') {
    return { ok: false, error: 'Ballots are locked while Leaderboard is revealed.' };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return { ok: false, error: 'Claim a teammate pad first to score ideas.' };
  }
  if (viewer.participant.isMentor) {
    return {
      ok: false,
      error: 'Cohort Mentors leave reality-check notes rather than casting student votes.',
    };
  }

  const [ideaRow] = await db
    .select()
    .from(shootoutIdeas)
    .where(
      and(
        eq(shootoutIdeas.id, input.ideaId),
        eq(shootoutIdeas.boardId, board.id)
      )
    )
    .limit(1);

  if (!ideaRow) {
    return { ok: false, error: 'Idea not found.' };
  }

  // STRICT ANTI-BIAS RULE: Cannot score your own pitch
  if (ideaRow.participantId && ideaRow.participantId === viewer.participant.id) {
    return {
      ok: false,
      error: 'You cannot score your own pitch.',
    };
  }

  const pain = clampScore(input.painScore);
  const access = clampScore(input.accessScore);
  const speed = clampScore(input.speedScore);
  const excitement = clampScore(input.excitementScore);

  const existing = await db
    .select({ id: shootoutScores.id })
    .from(shootoutScores)
    .where(
      and(
        eq(shootoutScores.ideaId, ideaRow.id),
        eq(shootoutScores.participantId, viewer.participant.id)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(shootoutScores)
      .set({
        painScore: pain,
        accessScore: access,
        speedScore: speed,
        excitementScore: excitement,
        updatedAt: new Date(),
      })
      .where(eq(shootoutScores.id, existing[0].id));
  } else {
    await db.insert(shootoutScores).values({
      boardId: board.id,
      ideaId: ideaRow.id,
      participantId: viewer.participant.id,
      painScore: pain,
      accessScore: access,
      speedScore: speed,
      excitementScore: excitement,
    });
  }

  broadcastShootout(board.shareToken);
  return resolveShootoutRoomByShareToken(input.shareToken);
}

/**
 * 8. Owner-Only Phase Flip (`BLIND` <-> `REVEALED`), Lock, or Share Token Reset.
 */
export async function updateShootoutOwnerSettingsAction(input: {
  boardId: string;
  phase?: ShootoutPhase;
  isLocked?: boolean;
  regenerateShareToken?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: ShootoutRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.boardId)) {
    return { ok: false, error: 'Invalid shootout ID.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(shootoutBoards)
    .where(eq(shootoutBoards.id, input.boardId))
    .limit(1);

  if (!boardRow) {
    return { ok: false, error: 'Shootout board not found.' };
  }

  const ownership = await verifyActiveSessionAndPlanOwnership(boardRow.planId, {
    requireWrite: true,
  });
  if (
    !ownership.authorized ||
    (!ownership.isSuperAdmin && ownership.userId !== boardRow.ownerUserId)
  ) {
    return { ok: false, error: 'Only the Board Owner can change shootout settings.' };
  }

  const nextToken = input.regenerateShareToken
    ? generateShareToken()
    : boardRow.shareToken;
  const nextPhase = input.phase || boardRow.phase;
  const nextLocked =
    typeof input.isLocked === 'boolean' ? input.isLocked : boardRow.isLocked;

  await db
    .update(shootoutBoards)
    .set({
      phase: nextPhase,
      isLocked: nextLocked,
      shareToken: nextToken,
      updatedAt: new Date(),
    })
    .where(eq(shootoutBoards.id, boardRow.id));

  broadcastShootout(boardRow.shareToken);
  return resolveShootoutRoomByShareToken(nextToken);
}

/**
 * 9. Owner-Only Delete Shootout Board.
 */
export async function deleteShootoutBoardAction(input: {
  boardId: string;
}): Promise<{
  ok: boolean;
  error?: string;
  boards?: ShootoutBoardSummaryItem[];
  nextActiveSnapshot?: ShootoutRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.boardId)) {
    return { ok: false, error: 'Invalid shootout ID.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(shootoutBoards)
    .where(eq(shootoutBoards.id, input.boardId))
    .limit(1);

  if (!boardRow) {
    return { ok: false, error: 'Shootout board not found.' };
  }

  const ownership = await verifyActiveSessionAndPlanOwnership(boardRow.planId, {
    requireWrite: true,
  });
  if (
    !ownership.authorized ||
    (!ownership.isSuperAdmin && ownership.userId !== boardRow.ownerUserId)
  ) {
    return {
      ok: false,
      error: 'Only the Board Owner can delete an Idea Shootout.',
    };
  }

  await db.delete(shootoutBoards).where(eq(shootoutBoards.id, boardRow.id));
  broadcastShootout(boardRow.shareToken);

  const refreshed = await listOrEnsurePlanShootoutBoardsAction(boardRow.planId);
  return {
    ok: true,
    boards: refreshed.boards,
    nextActiveSnapshot: refreshed.activeSnapshot,
  };
}

/**
 * 10. Bridge Winner -> 9-Block Team BMC Board (Air-Gapped Sandbox Handoff).
 * If Board 1 exists and has 0 sticky notes, titles Board 1 after the winning idea;
 * otherwise creates a new BMC board (if within entitlement limit) and seeds a single Value Prop sticky!
 */
export async function openShootoutWinnerOnBmcAction(input: {
  planId: string;
  winningTitle: string;
  winningPitch: string;
}): Promise<{
  ok: boolean;
  paywallRequired?: boolean;
  error?: string;
  bmcShareToken?: string;
}> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: false, error: 'Sign in to open a cloud-synced 9-Block Canvas.' };
  }

  await ensureDatabaseSchemaSynced();

  const ownership = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!ownership.authorized || !ownership.userId) {
    return { ok: false, error: 'Only the Plan Owner can launch a BMC board.' };
  }

  const [entRow] = await db
    .select()
    .from(userEntitlements)
    .where(eq(userEntitlements.userId, ownership.userId))
    .limit(1);

  const maxBmc = getMaxBmcBoardsForEntitlement({
    planType: (entRow?.planType || 'FREE_HOOK') as EntitlementPlanType,
    stackedCodesCount: entRow?.stackedCodesCount || 0,
  });

  const existingBmc = await db
    .select()
    .from(bmcBoards)
    .where(eq(bmcBoards.planId, input.planId))
    .orderBy(asc(bmcBoards.createdAt));

  const cleanTitle = sanitizeText(input.winningTitle, 80) || 'Winning Concept';
  const cleanPitch = sanitizeText(input.winningPitch, 450);

  // If the first BMC board exists and is completely empty (0 notes), reuse & title it cleanly
  if (existingBmc.length > 0) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bmcStickyNotes)
      .where(eq(bmcStickyNotes.boardId, existingBmc[0].id));
    if (Number(countRow?.count ?? 0) === 0) {
      await db
        .update(bmcBoards)
        .set({ title: `BMC: ${cleanTitle}`, updatedAt: new Date() })
        .where(eq(bmcBoards.id, existingBmc[0].id));
      if (cleanPitch) {
        const [ownerSeat] = await db
          .select()
          .from(bmcParticipants)
          .where(
            and(
              eq(bmcParticipants.boardId, existingBmc[0].id),
              eq(bmcParticipants.isOwner, true)
            )
          )
          .limit(1);
        await db.insert(bmcStickyNotes).values({
          boardId: existingBmc[0].id,
          participantId: ownerSeat?.id || null,
          authorName: ownerSeat?.displayName || 'Shootout Winner',
          colourKey: ownerSeat?.colourKey || 'canary',
          isMentorNote: false,
          isAddressed: false,
          blockKey: 'value',
          content: `${cleanTitle} — ${cleanPitch}`,
          votesCount: 0,
          voterParticipantIdsJson: [],
          downvotesCount: 0,
          downvoterParticipantIdsJson: [],
          version: 1,
          tiltAngle: 0,
          sortOrder: 1,
        });
      }
      return { ok: true, bmcShareToken: existingBmc[0].shareToken };
    }
  }

  if (existingBmc.length >= maxBmc && !ownership.isSuperAdmin) {
    return {
      ok: false,
      paywallRequired: true,
      error: `Your plan includes ${maxBmc} Team Canvas board. Upgrade to spin up a new board for this winner (or delete/reuse Board 1).`,
    };
  }

  const [ownerUser] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, ownership.userId))
    .limit(1);

  const [created] = await db
    .insert(bmcBoards)
    .values({
      planId: input.planId,
      ownerUserId: ownership.userId,
      title: `BMC: ${cleanTitle}`,
      shareToken: generateShareToken(),
      isLocked: false,
    })
    .returning();

  const [ownerSeat] = await db
    .insert(bmcParticipants)
    .values({
      boardId: created.id,
      userId: ownership.userId,
      displayName: sanitizeText(ownerUser?.name || 'Founder', 40),
      colourKey: 'canary',
      isOwner: true,
      isMentor: false,
    })
    .returning();

  if (cleanPitch) {
    await db.insert(bmcStickyNotes).values({
      boardId: created.id,
      participantId: ownerSeat?.id || null,
      authorName: ownerSeat?.displayName || 'Shootout Winner',
      colourKey: 'canary',
      isMentorNote: false,
      isAddressed: false,
      blockKey: 'value',
      content: `${cleanTitle} — ${cleanPitch}`,
      votesCount: 0,
      voterParticipantIdsJson: [],
      downvotesCount: 0,
      downvoterParticipantIdsJson: [],
      version: 1,
      tiltAngle: 0,
      sortOrder: 1,
    });
  }

  return { ok: true, bmcShareToken: created.shareToken };
}
