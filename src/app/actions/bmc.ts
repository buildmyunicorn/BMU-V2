'use server';

import crypto from 'crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import {
  db,
  ensureDatabaseSchemaSynced,
  bmcBoards,
  bmcParticipants,
  bmcStickyNotes,
  startupPlans,
  planCollaborators,
  users,
  userEntitlements,
  cohorts,
  cohortStaff,
  type BmcBlockKey,
  type BmcStickyColourKey,
  type BmcSynthesizedBrief,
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
import { synthesizeBmcBoardBriefViaRouter } from '@/lib/ai/router';
import { broadcastBmcBoardUpdate } from '@/lib/bmc-events';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_BLOCKS = new Set<BmcBlockKey>([
  'partners',
  'activities',
  'resources',
  'value',
  'relationships',
  'channels',
  'segments',
  'costs',
  'revenue',
]);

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

const MAX_TEAMMATE_PADS_PER_BOARD = 8;
const MAX_NOTES_PER_BOARD = 150;

export interface BmcParticipantDto {
  id: string;
  displayName: string;
  colourKey: BmcStickyColourKey;
  isOwner: boolean;
  isMentor: boolean;
  lastSeenAtIso: string;
}

export interface BmcStickyNoteDto {
  id: string;
  participantId: string | null;
  authorName: string;
  colourKey: BmcStickyColourKey;
  isMentorNote: boolean;
  isAddressed: boolean;
  blockKey: BmcBlockKey;
  content: string;
  votesCount: number;
  voterParticipantIds: string[];
  downvotesCount: number;
  downvoterParticipantIds: string[];
  version: number;
  tiltAngle: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface BmcBoardSummaryItem {
  id: string;
  title: string;
  shareToken: string;
  isLocked: boolean;
  notesCount: number;
  seatsClaimedCount: number;
  hasBrief: boolean;
  updatedAtIso: string;
}

export type BmcViewerRole = 'OWNER' | 'MENTOR' | 'TEAMMATE' | 'UNCLAIMED_GUEST';

export interface BmcBoardRoomSnapshot {
  board: {
    id: string;
    planId: string;
    planTitle: string;
    title: string;
    shareToken: string;
    isLocked: boolean;
    summaryJson: BmcSynthesizedBrief | null;
    cohortInfo: {
      cohortId: string;
      cohortName: string;
      organizationName: string;
    } | null;
    updatedAtIso: string;
  };
  participants: BmcParticipantDto[];
  notes: BmcStickyNoteDto[];
  viewer: {
    role: BmcViewerRole;
    participant: BmcParticipantDto | null;
    canSynthesizeBrief: boolean;
    canManageBoardSettings: boolean;
  };
}

function generateShareToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

function sanitizeShortText(raw: string | undefined, maxLen: number): string {
  return (raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Resolves who is currently viewing a BMC board via its `shareToken`:
 * 1. Verified Plan Owner (or Super Admin) -> `OWNER`
 * 2. Verified Cohort Staff (`cohort_staff` matching plan.cohortId or owner.cohortId) -> `MENTOR` (uses 0 of 8 student pads)
 * 3. Signed `spf_bmc_seats_v1` guest cookie matching an existing non-mentor participant -> `TEAMMATE`
 * 4. Otherwise -> `UNCLAIMED_GUEST` (prompts Join & Colour Picker modal)
 */
function buildWorkshopDemoBmcSnapshot(): BmcBoardRoomSnapshot {
  const nowIso = new Date().toISOString();
  const participants: BmcParticipantDto[] = [
    { id: 'bmc-p1', displayName: 'Aoife', colourKey: 'mint', isOwner: true, isMentor: false, lastSeenAtIso: nowIso },
    { id: 'bmc-p2', displayName: 'Sam', colourKey: 'canary', isOwner: false, isMentor: false, lastSeenAtIso: nowIso },
    { id: 'bmc-p3', displayName: 'Maya', colourKey: 'sky', isOwner: false, isMentor: false, lastSeenAtIso: nowIso },
    { id: 'bmc-p4', displayName: 'Ronan', colourKey: 'coral', isOwner: false, isMentor: false, lastSeenAtIso: nowIso },
    { id: 'bmc-p5', displayName: 'Dr. Niamh (Mentor)', colourKey: 'mentor', isOwner: false, isMentor: true, lastSeenAtIso: nowIso },
  ];

  const mkNote = (
    id: string,
    participantIdx: number,
    blockKey: BmcBlockKey,
    content: string,
    votesCount: number,
    tiltAngle: number
  ): BmcStickyNoteDto => {
    const p = participants[participantIdx];
    return {
      id,
      participantId: p.id,
      authorName: p.displayName,
      colourKey: p.colourKey,
      isMentorNote: p.isMentor,
      isAddressed: false,
      blockKey,
      content,
      votesCount,
      voterParticipantIds: [],
      downvotesCount: 0,
      downvoterParticipantIds: [],
      version: 1,
      tiltAngle,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  };

  const notes: BmcStickyNoteDto[] = [
    mkNote('n1', 1, 'segments', 'University Estates & Campus Facilities Directors (IE & UK)', 4, -1),
    mkNote('n2', 2, 'segments', 'Commercial solar installers managing 50kW–500kW sites', 3, 1),
    mkNote('n3', 0, 'value', 'Cut peak commercial electricity bills by 28% with zero hardware replacement', 5, -1),
    mkNote('n4', 1, 'value', 'Automated grid-tariff forecasting + 1-click ESG carbon reporting', 3, 1),
    mkNote('n5', 4, 'value', 'Mentor Note: Lead with ROI payback (< 3 months) in your Facilities Director pitch!', 4, 0),
    mkNote('n6', 2, 'channels', 'Direct pilot via University Sustainability Office + GreenTech Demo Day', 3, -1),
    mkNote('n7', 3, 'channels', 'Channel partnerships with regional commercial PV installers', 2, 1),
    mkNote('n8', 0, 'relationships', 'Quarterly savings review + automated monthly bill-reduction digest', 2, 0),
    mkNote('n9', 1, 'revenue', '€490/mo per building SaaS license + 10% verified savings share', 4, -1),
    mkNote('n10', 4, 'revenue', 'Mentor Note: Validate €490/mo flat fee vs. savings-share in Module C surveys.', 3, 1),
    mkNote('n11', 3, 'activities', 'Inverter API integration, tariff forecasting model, onboarding', 2, -1),
    mkNote('n12', 2, 'resources', 'Live energy telemetry dataset + founding ML & electrical engineering team', 3, 1),
    mkNote('n13', 0, 'partners', 'Local Enterprise Office, SEAI energy auditors, regional solar EPCs', 2, 0),
    mkNote('n14', 3, 'costs', 'Cloud telemetry hosting, inverter API compliance, 2 founding salaries', 2, -1),
  ];

  return {
    board: {
      id: 'demo-bmc-workshop',
      planId: 'plan-demo-workshop',
      planTitle: 'CampusGrid Solar',
      title: 'CampusGrid Solar — Live Team Canvas',
      shareToken: 'workshop-demo',
      isLocked: false,
      summaryJson: null,
      cohortInfo: {
        cohortId: 'harbour-demo',
        cohortName: 'Harbour Innovation Hub — Spring 2026',
        organizationName: 'Harbour Innovation Hub',
      },
      updatedAtIso: nowIso,
    },
    participants,
    notes,
    viewer: {
      role: 'OWNER',
      participant: participants[0],
      canSynthesizeBrief: true,
      canManageBoardSettings: true,
    },
  };
}

async function resolveBoardAndViewerByShareToken(shareToken: string): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: BmcBoardRoomSnapshot;
}> {
  const cleanToken = sanitizeShortText(shareToken, 80);
  if (cleanToken === 'workshop-demo') {
    return { ok: true, snapshot: buildWorkshopDemoBmcSnapshot() };
  }
  if (!cleanToken) {
    return { ok: false, error: 'Invalid board link.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(bmcBoards)
    .where(eq(bmcBoards.shareToken, cleanToken))
    .limit(1);

  if (!boardRow) {
    return {
      ok: false,
      error:
        'This Team Canvas link was not found or has been reset by the board owner.',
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
  let cohortInfo: BmcBoardRoomSnapshot['board']['cohortInfo'] = null;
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
    .from(bmcParticipants)
    .where(eq(bmcParticipants.boardId, boardRow.id))
    .orderBy(asc(bmcParticipants.createdAt));

  const activeUser = await getVerifiedActiveFounderFromCookie();
  const superAdmin = await requireVerifiedSuperAdminSession();

  let viewerRole: BmcViewerRole = 'UNCLAIMED_GUEST';
  let isAcceptedCofounder = false;
  let activeParticipantRow: (typeof participantRows)[number] | null = null;

  // 1. Check Plan Owner or Super Admin
  if (
    (activeUser && activeUser.userId === planRow.ownerUserId) ||
    (activeUser && activeUser.role === 'SUPER_ADMIN') ||
    Boolean(superAdmin)
  ) {
    viewerRole = 'OWNER';
    const existingOwnerSeat = participantRows.find((p) => p.isOwner);
    if (existingOwnerSeat) {
      activeParticipantRow = existingOwnerSeat;
    } else {
      const takenColours = new Set(
        participantRows.filter((p) => !p.isMentor).map((p) => p.colourKey)
      );
      const ownerColour =
        VALID_TEAMMATE_COLOURS.find((c) => !takenColours.has(c)) || 'canary';
      const [insertedOwner] = await db
        .insert(bmcParticipants)
        .values({
          boardId: boardRow.id,
          userId: ownerRow?.id || activeUser?.userId || null,
          displayName: sanitizeShortText(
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
    // 2. Check Verified Cohort Staff (`cohort_staff` assigned to this startup's cohort)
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
      const staffMember = staffMatches[0];
      const existingMentorRow = participantRows.find(
        (p) => p.isMentor && p.userId === activeUser.userId
      );
      if (existingMentorRow) {
        activeParticipantRow = existingMentorRow;
      } else {
        const mentorDisplayName = sanitizeShortText(
          staffMember.name || activeUser.name || 'Cohort Mentor',
          48
        );
        const [insertedMentor] = await db
          .insert(bmcParticipants)
          .values({
            boardId: boardRow.id,
            userId: activeUser.userId,
            displayName: mentorDisplayName,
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

  // 2B. Check Accepted Co-Founder Collaborator on this Startup Plan
  if (activeUser && viewerRole === 'UNCLAIMED_GUEST') {
    const [collabRow] = await db
      .select({
        id: planCollaborators.id,
        role: planCollaborators.role,
        inviteAccepted: planCollaborators.inviteAccepted,
      })
      .from(planCollaborators)
      .where(
        and(
          eq(planCollaborators.planId, planRow.id),
          eq(planCollaborators.userId, activeUser.userId),
          eq(planCollaborators.role, 'CO_FOUNDER'),
          eq(planCollaborators.inviteAccepted, true)
        )
      )
      .limit(1);

    if (collabRow) {
      isAcceptedCofounder = true;
      viewerRole = 'TEAMMATE';
      const existingSeat = participantRows.find(
        (p) => !p.isMentor && p.userId === activeUser.userId
      );
      if (existingSeat) {
        activeParticipantRow = existingSeat;
      } else {
        const cookieParticipantId = await getBmcParticipantSeatFromCookie(
          boardRow.id
        );
        const cookieSeat = cookieParticipantId
          ? participantRows.find(
              (p) => p.id === cookieParticipantId && !p.isMentor && !p.isOwner
            )
          : undefined;
        if (cookieSeat) {
          activeParticipantRow = cookieSeat;
        } else {
          const takenColours = new Set(
            participantRows.filter((p) => !p.isMentor).map((p) => p.colourKey)
          );
          const nextColour =
            VALID_TEAMMATE_COLOURS.find((c) => !takenColours.has(c)) || 'mint';
          const [insertedCofounder] = await db
            .insert(bmcParticipants)
            .values({
              boardId: boardRow.id,
              userId: activeUser.userId,
              displayName: sanitizeShortText(
                activeUser.name || 'Co-Founder',
                40
              ),
              colourKey: nextColour,
              isOwner: false,
              isMentor: false,
            })
            .returning();
          if (insertedCofounder) {
            participantRows = [...participantRows, insertedCofounder];
            activeParticipantRow = insertedCofounder;
          }
        }
      }
    }
  }

  // 3. Check Signed Guest Seat Cookie if not Owner, Mentor, or Co-Founder
  if (viewerRole === 'UNCLAIMED_GUEST') {
    const cookieParticipantId = await getBmcParticipantSeatFromCookie(
      boardRow.id
    );
    if (cookieParticipantId) {
      const matchedSeat = participantRows.find(
        (p) => p.id === cookieParticipantId && !p.isMentor
      );
      if (matchedSeat) {
        viewerRole = matchedSeat.isOwner ? 'OWNER' : 'TEAMMATE';
        activeParticipantRow = matchedSeat;
      }
    }
  }

  // Touch lastSeenAt lightly if participant resolved
  if (activeParticipantRow) {
    db.update(bmcParticipants)
      .set({ lastSeenAt: new Date() })
      .where(eq(bmcParticipants.id, activeParticipantRow.id))
      .catch(() => {});
  }

  const noteRows = await db
    .select()
    .from(bmcStickyNotes)
    .where(eq(bmcStickyNotes.boardId, boardRow.id))
    .orderBy(asc(bmcStickyNotes.sortOrder), asc(bmcStickyNotes.createdAt));

  const mapParticipant = (
    p: (typeof participantRows)[number]
  ): BmcParticipantDto => ({
    id: p.id,
    displayName: p.displayName,
    colourKey: p.colourKey,
    isOwner: p.isOwner,
    isMentor: p.isMentor,
    lastSeenAtIso: p.lastSeenAt.toISOString(),
  });

  const snapshot: BmcBoardRoomSnapshot = {
    board: {
      id: boardRow.id,
      planId: planRow.id,
      planTitle: planRow.title,
      title: boardRow.title,
      shareToken: boardRow.shareToken,
      isLocked: boardRow.isLocked,
      summaryJson: boardRow.summaryJson ?? null,
      cohortInfo,
      updatedAtIso: boardRow.updatedAt.toISOString(),
    },
    participants: participantRows.map(mapParticipant),
    notes: noteRows.map((n) => ({
      id: n.id,
      participantId: n.participantId,
      authorName: n.authorName,
      colourKey: n.colourKey,
      isMentorNote: n.isMentorNote,
      isAddressed: n.isAddressed,
      blockKey: n.blockKey,
      content: n.content,
      votesCount: n.votesCount,
      voterParticipantIds: Array.isArray(n.voterParticipantIdsJson)
        ? n.voterParticipantIdsJson
        : [],
      downvotesCount: n.downvotesCount ?? 0,
      downvoterParticipantIds: Array.isArray(n.downvoterParticipantIdsJson)
        ? n.downvoterParticipantIdsJson
        : [],
      version: typeof n.version === 'number' ? n.version : 1,
      tiltAngle: n.tiltAngle,
      createdAtIso: n.createdAt.toISOString(),
      updatedAtIso: n.updatedAt.toISOString(),
    })),
    viewer: {
      role: viewerRole,
      participant: activeParticipantRow
        ? mapParticipant(activeParticipantRow)
        : null,
      canSynthesizeBrief:
        viewerRole === 'OWNER' ||
        viewerRole === 'MENTOR' ||
        isAcceptedCofounder,
      canManageBoardSettings: viewerRole === 'OWNER' || isAcceptedCofounder,
    },
  };

  return { ok: true, snapshot };
}

/**
 * 1. Workspace Action: Lists all BMC boards for a startup plan (creating Board 1 automatically if none exist).
 * Strictly enforces `verifyActiveSessionAndPlanOwnership(planId)` (IDOR protection).
 */
export async function listOrEnsurePlanBmcBoardsAction(planId: string): Promise<{
  ok: boolean;
  isLocalPreview?: boolean;
  error?: string;
  maxBoardsAllowed: number;
  boards: BmcBoardSummaryItem[];
  activeBoardSnapshot?: BmcBoardRoomSnapshot;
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

  const [planOwnerRow] = await db
    .select({ ownerUserId: startupPlans.ownerUserId })
    .from(startupPlans)
    .where(eq(startupPlans.id, planId))
    .limit(1);

  const [callerEntRow] = await db
    .select()
    .from(userEntitlements)
    .where(eq(userEntitlements.userId, ownership.userId))
    .limit(1);

  const [ownerEntRow] =
    planOwnerRow?.ownerUserId && planOwnerRow.ownerUserId !== ownership.userId
      ? await db
          .select()
          .from(userEntitlements)
          .where(eq(userEntitlements.userId, planOwnerRow.ownerUserId))
          .limit(1)
      : [undefined];

  const callerMax = getMaxBmcBoardsForEntitlement({
    planType: (callerEntRow?.planType || 'FREE_HOOK') as EntitlementPlanType,
    stackedCodesCount: callerEntRow?.stackedCodesCount || 0,
  });
  const ownerMax = ownerEntRow
    ? getMaxBmcBoardsForEntitlement({
        planType: (ownerEntRow.planType || 'FREE_HOOK') as EntitlementPlanType,
        stackedCodesCount: ownerEntRow.stackedCodesCount || 0,
      })
    : callerMax;
  const maxBoardsAllowed = Math.max(callerMax, ownerMax);

  let existingBoards = await db
    .select()
    .from(bmcBoards)
    .where(eq(bmcBoards.planId, planId))
    .orderBy(asc(bmcBoards.createdAt));

  if (existingBoards.length === 0) {
    const [planRow] = await db
      .select({
        ownerUserId: startupPlans.ownerUserId,
        title: startupPlans.title,
      })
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
        .insert(bmcBoards)
        .values({
          planId,
          ownerUserId: planRow.ownerUserId,
          title: 'Board 1: Team Business Model Canvas',
          shareToken: generateShareToken(),
          isLocked: false,
        })
        .returning();

      if (created) {
        await db.insert(bmcParticipants).values({
          boardId: created.id,
          userId: planRow.ownerUserId,
          displayName: sanitizeShortText(ownerUser?.name || 'Founder', 40),
          colourKey: 'canary',
          isOwner: true,
          isMentor: false,
        });
        existingBoards = [created];
      }
    }
  }

  const summaries: BmcBoardSummaryItem[] = [];
  for (const b of existingBoards) {
    const [noteCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bmcStickyNotes)
      .where(eq(bmcStickyNotes.boardId, b.id));
    const [seatCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bmcParticipants)
      .where(
        and(
          eq(bmcParticipants.boardId, b.id),
          eq(bmcParticipants.isMentor, false)
        )
      );

    summaries.push({
      id: b.id,
      title: b.title,
      shareToken: b.shareToken,
      isLocked: b.isLocked,
      notesCount: Number(noteCountRow?.count ?? 0),
      seatsClaimedCount: Number(seatCountRow?.count ?? 0),
      hasBrief: Boolean(b.summaryJson),
      updatedAtIso: b.updatedAt.toISOString(),
    });
  }

  const firstShareToken = existingBoards[0]?.shareToken;
  const firstResolved = firstShareToken
    ? await resolveBoardAndViewerByShareToken(firstShareToken)
    : null;

  return {
    ok: true,
    maxBoardsAllowed,
    boards: summaries,
    activeBoardSnapshot: firstResolved?.snapshot,
  };
}

/**
 * 2. Workspace Action: Creates an additional BMC board on a plan (gated by entitlement limit: 1 on FREE_HOOK).
 */
export async function createPlanBmcBoardAction(input: {
  planId: string;
  title?: string;
}): Promise<{
  ok: boolean;
  paywallRequired?: boolean;
  maxBoardsAllowed?: number;
  error?: string;
  board?: BmcBoardSummaryItem;
  snapshot?: BmcBoardRoomSnapshot;
}> {
  if (!input.planId || !UUID_REGEX.test(input.planId)) {
    return {
      ok: false,
      error: 'Please sign in to create additional cloud-synced boards.',
    };
  }

  await ensureDatabaseSchemaSynced();

  const ownership = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!ownership.authorized || !ownership.userId) {
    return {
      ok: false,
      error: ownership.reason || 'Unauthorized plan write.',
    };
  }

  const [planRow] = await db
    .select({ ownerUserId: startupPlans.ownerUserId })
    .from(startupPlans)
    .where(eq(startupPlans.id, input.planId))
    .limit(1);

  const [callerEntRow] = await db
    .select()
    .from(userEntitlements)
    .where(eq(userEntitlements.userId, ownership.userId))
    .limit(1);

  const [ownerEntRow] =
    planRow?.ownerUserId && planRow.ownerUserId !== ownership.userId
      ? await db
          .select()
          .from(userEntitlements)
          .where(eq(userEntitlements.userId, planRow.ownerUserId))
          .limit(1)
      : [undefined];

  const callerMax = getMaxBmcBoardsForEntitlement({
    planType: (callerEntRow?.planType || 'FREE_HOOK') as EntitlementPlanType,
    stackedCodesCount: callerEntRow?.stackedCodesCount || 0,
  });
  const ownerMax = ownerEntRow
    ? getMaxBmcBoardsForEntitlement({
        planType: (ownerEntRow.planType || 'FREE_HOOK') as EntitlementPlanType,
        stackedCodesCount: ownerEntRow.stackedCodesCount || 0,
      })
    : callerMax;
  const maxBoardsAllowed = Math.max(callerMax, ownerMax);

  const existing = await db
    .select({ id: bmcBoards.id })
    .from(bmcBoards)
    .where(eq(bmcBoards.planId, input.planId));

  if (existing.length >= maxBoardsAllowed && !ownership.isSuperAdmin) {
    return {
      ok: false,
      paywallRequired: true,
      maxBoardsAllowed,
      error: `Your current plan includes ${maxBoardsAllowed} Team Canvas board${
        maxBoardsAllowed === 1 ? '' : 's'
      }. Upgrade to create multiple side-by-side boards.`,
    };
  }

  if (!planRow) {
    return { ok: false, error: 'Startup plan not found.' };
  }

  const [ownerUser] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, planRow.ownerUserId))
    .limit(1);

  const nextNum = existing.length + 1;
  const cleanTitle =
    sanitizeShortText(input.title, 90) || `Board ${nextNum}: Concept Option`;

  const [created] = await db
    .insert(bmcBoards)
    .values({
      planId: input.planId,
      ownerUserId: planRow.ownerUserId,
      title: cleanTitle,
      shareToken: generateShareToken(),
      isLocked: false,
    })
    .returning();

  await db.insert(bmcParticipants).values({
    boardId: created.id,
    userId: planRow.ownerUserId,
    displayName: sanitizeShortText(ownerUser?.name || 'Founder', 40),
    colourKey: 'canary',
    isOwner: true,
    isMentor: false,
  });

  const resolved = await resolveBoardAndViewerByShareToken(created.shareToken);

  return {
    ok: true,
    maxBoardsAllowed,
    board: {
      id: created.id,
      title: created.title,
      shareToken: created.shareToken,
      isLocked: created.isLocked,
      notesCount: 0,
      seatsClaimedCount: 1,
      hasBrief: false,
      updatedAtIso: created.updatedAt.toISOString(),
    },
    snapshot: resolved.snapshot,
  };
}

/**
 * 3. Public / Shared Room Fetch (`/canvas/[shareToken]` & polling sync).
 */
export async function getBmcBoardByShareTokenAction(
  shareToken: string
): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: BmcBoardRoomSnapshot;
}> {
  return resolveBoardAndViewerByShareToken(shareToken);
}

/**
 * 4. Guest Teammate Claims 1 of the 8 Sticky-Note Colour Pads (or Rejoins Existing Seat).
 */
export async function claimBmcGuestSeatAction(input: {
  shareToken: string;
  displayName: string;
  colourKey: BmcStickyColourKey;
  rejoinParticipantId?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  snapshot?: BmcBoardRoomSnapshot;
}> {
  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`bmc:join:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: 'Too many join attempts. Please wait a moment and try again.',
    };
  }

  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const boardId = resolved.snapshot.board.id;
  const activeUser = await getVerifiedActiveFounderFromCookie();
  const existingCookieSeatId = await getBmcParticipantSeatFromCookie(boardId);

  // Allow rejoining an existing non-owner, non-mentor seat ONLY with proof of seat ownership
  // (matching signed HttpOnly seat cookie OR authenticated userId matching the seat's userId).
  if (input.rejoinParticipantId && UUID_REGEX.test(input.rejoinParticipantId)) {
    const [targetSeat] = await db
      .select({
        id: bmcParticipants.id,
        userId: bmcParticipants.userId,
        isOwner: bmcParticipants.isOwner,
        isMentor: bmcParticipants.isMentor,
      })
      .from(bmcParticipants)
      .where(
        and(
          eq(bmcParticipants.id, input.rejoinParticipantId),
          eq(bmcParticipants.boardId, boardId)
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
        return resolveBoardAndViewerByShareToken(input.shareToken);
      }
      return {
        ok: false,
        error:
          'To protect teammates on this board, you can only rejoin a pad from the original device or while signed into the same account. Please claim a new sticky-note pad instead.',
      };
    }
  }

  const cleanName = sanitizeShortText(input.displayName, 36);
  if (!cleanName) {
    return { ok: false, error: 'Please enter your first name to join.' };
  }

  if (!VALID_TEAMMATE_COLOURS.includes(input.colourKey)) {
    return { ok: false, error: 'Please select a valid sticky-note colour.' };
  }

  const teammateSeats = resolved.snapshot.participants.filter(
    (p) => !p.isMentor
  );
  if (teammateSeats.length >= MAX_TEAMMATE_PADS_PER_BOARD) {
    return {
      ok: false,
      error:
        'All 8 sticky-note pads on this board are claimed. You can view the board or rejoin an existing teammate name below.',
    };
  }

  const colourTaken = teammateSeats.some(
    (p) => p.colourKey === input.colourKey
  );
  const chosenColour = colourTaken
    ? VALID_TEAMMATE_COLOURS.find(
        (c) => !teammateSeats.some((p) => p.colourKey === c)
      )
    : input.colourKey;

  if (!chosenColour) {
    return { ok: false, error: 'All 8 sticky-note colours are claimed.' };
  }

  const [inserted] = await db
    .insert(bmcParticipants)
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
  broadcastBmcBoardUpdate(resolved.snapshot.board.shareToken);

  return resolveBoardAndViewerByShareToken(input.shareToken);
}

/**
 * 5. Atomic Add Sticky Note (Any claimed teammate, owner, or verified cohort mentor when unlocked).
 */
export async function addBmcStickyNoteAction(input: {
  shareToken: string;
  blockKey: BmcBlockKey;
  content?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  note?: BmcStickyNoteDto;
}> {
  if (!VALID_BLOCKS.has(input.blockKey)) {
    return { ok: false, error: 'Invalid Business Model Canvas block.' };
  }

  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`bmc:write:${clientIp}`, 60, 60_000);
  if (!rate.allowed) {
    return { ok: false, error: 'Slow down slightly — rate limit reached.' };
  }

  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const { board, viewer, notes } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'This board is currently locked by the owner.' };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return {
      ok: false,
      error: 'Claim a sticky-note colour pad first to add notes.',
    };
  }
  if (notes.length >= MAX_NOTES_PER_BOARD) {
    return {
      ok: false,
      error: `Maximum of ${MAX_NOTES_PER_BOARD} sticky notes per board reached.`,
    };
  }

  const cleanContent = sanitizeShortText(input.content, 500);
  const randomTilts = [-1, 0, 1];
  const tilt = viewer.participant.isMentor
    ? 0
    : randomTilts[Math.floor(Math.random() * randomTilts.length)];

  const [created] = await db
    .insert(bmcStickyNotes)
    .values({
      boardId: board.id,
      participantId: viewer.participant.id,
      authorName: viewer.participant.displayName,
      colourKey: viewer.participant.isMentor
        ? 'mentor'
        : viewer.participant.colourKey,
      isMentorNote: viewer.participant.isMentor,
      isAddressed: false,
      blockKey: input.blockKey,
      content: cleanContent,
      votesCount: 0,
      voterParticipantIdsJson: [],
      downvotesCount: 0,
      downvoterParticipantIdsJson: [],
      tiltAngle: tilt,
      sortOrder: notes.length + 1,
    })
    .returning();

  await db
    .update(bmcBoards)
    .set({ updatedAt: new Date() })
    .where(eq(bmcBoards.id, board.id));

  broadcastBmcBoardUpdate(board.shareToken);

  return {
    ok: true,
    note: {
      id: created.id,
      participantId: created.participantId,
      authorName: created.authorName,
      colourKey: created.colourKey,
      isMentorNote: created.isMentorNote,
      isAddressed: created.isAddressed,
      blockKey: created.blockKey,
      content: created.content,
      votesCount: created.votesCount,
      voterParticipantIds: [],
      downvotesCount: 0,
      downvoterParticipantIds: [],
      version: created.version ?? 1,
      tiltAngle: created.tiltAngle,
      createdAtIso: created.createdAt.toISOString(),
      updatedAtIso: created.updatedAt.toISOString(),
    },
  };
}

/**
 * 6. Same-Room Atomic Sticky Note Update with Optimistic Concurrency Guard (`expectedVersion`).
 * Prevents two browsers moving the same sticky note simultaneously from diverging.
 */
export async function updateBmcStickyNoteAction(input: {
  shareToken: string;
  noteId: string;
  content?: string;
  blockKey?: BmcBlockKey;
  isAddressed?: boolean;
  expectedVersion?: number;
}): Promise<{
  ok: boolean;
  conflict?: boolean;
  error?: string;
  snapshot?: BmcBoardRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.noteId)) {
    return { ok: false, error: 'Invalid note ID.' };
  }

  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return {
      ok: false,
      error: 'This board is locked.',
      snapshot: resolved.snapshot,
    };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return { ok: false, error: 'Join the board first to edit or move notes.' };
  }

  const setClause: Record<string, unknown> = {
    updatedAt: new Date(),
    version: sql`${bmcStickyNotes.version} + 1`,
  };

  if (typeof input.content === 'string') {
    const cleaned = sanitizeShortText(input.content, 500);
    if (cleaned) setClause.content = cleaned;
  }
  if (input.blockKey && VALID_BLOCKS.has(input.blockKey)) {
    setClause.blockKey = input.blockKey;
  }
  if (typeof input.isAddressed === 'boolean') {
    setClause.isAddressed = input.isAddressed;
  }

  const whereCond =
    typeof input.expectedVersion === 'number' && input.blockKey
      ? and(
          eq(bmcStickyNotes.id, input.noteId),
          eq(bmcStickyNotes.boardId, board.id),
          eq(bmcStickyNotes.version, input.expectedVersion)
        )
      : and(
          eq(bmcStickyNotes.id, input.noteId),
          eq(bmcStickyNotes.boardId, board.id)
        );

  const updatedRows = await db
    .update(bmcStickyNotes)
    .set(setClause)
    .where(whereCond)
    .returning({ id: bmcStickyNotes.id });

  if (updatedRows.length === 0) {
    const fresh = await resolveBoardAndViewerByShareToken(input.shareToken);
    return {
      ok: false,
      conflict: true,
      error:
        'A teammate just moved or updated that note first — synced latest board state.',
      snapshot: fresh.snapshot,
    };
  }

  await db
    .update(bmcBoards)
    .set({ updatedAt: new Date() })
    .where(eq(bmcBoards.id, board.id));

  broadcastBmcBoardUpdate(board.shareToken);

  const fresh = await resolveBoardAndViewerByShareToken(input.shareToken);
  return { ok: true, snapshot: fresh.snapshot };
}

/**
 * 7. Toggle Thumbs-Up / Thumbs-Down on Sticky Note (Mutually exclusive, max 1 per participant; cannot vote on own note).
 */
export async function voteBmcStickyNoteAction(input: {
  shareToken: string;
  noteId: string;
  direction?: 'up' | 'down';
}): Promise<{
  ok: boolean;
  error?: string;
  votesCount?: number;
  voterParticipantIds?: string[];
  downvotesCount?: number;
  downvoterParticipantIds?: string[];
}> {
  if (!UUID_REGEX.test(input.noteId)) {
    return { ok: false, error: 'Invalid note ID.' };
  }

  const direction = input.direction === 'down' ? 'down' : 'up';

  const clientIp = await getTrustedClientIp();
  const rate = checkRateLimit(`bmc:vote:${clientIp}`, 90, 60_000);
  if (!rate.allowed) {
    return { ok: false, error: 'Rate limit reached.' };
  }

  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'Board is locked.' };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return { ok: false, error: 'Claim a sticky pad first to vote.' };
  }

  const [targetNote] = await db
    .select()
    .from(bmcStickyNotes)
    .where(
      and(
        eq(bmcStickyNotes.id, input.noteId),
        eq(bmcStickyNotes.boardId, board.id)
      )
    )
    .limit(1);

  if (!targetNote) {
    return { ok: false, error: 'Sticky note not found.' };
  }

  if (
    targetNote.participantId &&
    targetNote.participantId === viewer.participant.id
  ) {
    return {
      ok: false,
      error: 'You cannot vote on your own sticky note.',
    };
  }

  const currentUpvoters = Array.isArray(targetNote.voterParticipantIdsJson)
    ? targetNote.voterParticipantIdsJson.filter((id) => typeof id === 'string')
    : [];
  const currentDownvoters = Array.isArray(
    targetNote.downvoterParticipantIdsJson
  )
    ? targetNote.downvoterParticipantIdsJson.filter(
        (id) => typeof id === 'string'
      )
    : [];

  const voterId = viewer.participant.id;
  let nextUpvoters = currentUpvoters;
  let nextDownvoters = currentDownvoters;

  if (direction === 'up') {
    const alreadyUp = currentUpvoters.includes(voterId);
    nextUpvoters = alreadyUp
      ? currentUpvoters.filter((id) => id !== voterId)
      : [...currentUpvoters, voterId];
    nextDownvoters = currentDownvoters.filter((id) => id !== voterId);
  } else {
    const alreadyDown = currentDownvoters.includes(voterId);
    nextDownvoters = alreadyDown
      ? currentDownvoters.filter((id) => id !== voterId)
      : [...currentDownvoters, voterId];
    nextUpvoters = currentUpvoters.filter((id) => id !== voterId);
  }

  await db
    .update(bmcStickyNotes)
    .set({
      votesCount: nextUpvoters.length,
      voterParticipantIdsJson: nextUpvoters,
      downvotesCount: nextDownvoters.length,
      downvoterParticipantIdsJson: nextDownvoters,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(bmcStickyNotes.id, input.noteId),
        eq(bmcStickyNotes.boardId, board.id)
      )
    );

  broadcastBmcBoardUpdate(board.shareToken);

  return {
    ok: true,
    votesCount: nextUpvoters.length,
    voterParticipantIds: nextUpvoters,
    downvotesCount: nextDownvoters.length,
    downvoterParticipantIds: nextDownvoters,
  };
}

/**
 * 8. Delete Sticky Note (Same-room rules while unlocked).
 */
export async function deleteBmcStickyNoteAction(input: {
  shareToken: string;
  noteId: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!UUID_REGEX.test(input.noteId)) {
    return { ok: false, error: 'Invalid note ID.' };
  }

  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const { board, viewer } = resolved.snapshot;
  if (board.isLocked) {
    return { ok: false, error: 'Board is locked.' };
  }
  if (!viewer.participant || viewer.role === 'UNCLAIMED_GUEST') {
    return { ok: false, error: 'Join the board first to remove notes.' };
  }

  await db
    .delete(bmcStickyNotes)
    .where(
      and(
        eq(bmcStickyNotes.id, input.noteId),
        eq(bmcStickyNotes.boardId, board.id)
      )
    );

  await db
    .update(bmcBoards)
    .set({ updatedAt: new Date() })
    .where(eq(bmcBoards.id, board.id));

  broadcastBmcBoardUpdate(board.shareToken);

  return { ok: true };
}

/**
 * 9. Owner Board Controls: Lock/Unlock, Rename, or Reset Share Token.
 */
export async function updateBmcBoardOwnerSettingsAction(input: {
  boardId: string;
  title?: string;
  isLocked?: boolean;
  regenerateShareToken?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  shareToken?: string;
  isLocked?: boolean;
  title?: string;
}> {
  if (!UUID_REGEX.test(input.boardId)) {
    return { ok: false, error: 'Invalid board ID.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(bmcBoards)
    .where(eq(bmcBoards.id, input.boardId))
    .limit(1);

  if (!boardRow) {
    return { ok: false, error: 'Board not found.' };
  }

  const ownership = await verifyActiveSessionAndPlanOwnership(boardRow.planId, {
    requireWrite: true,
  });
  if (
    !ownership.authorized ||
    (ownership.role !== 'OWNER' &&
      ownership.role !== 'COLLABORATOR' &&
      !ownership.isSuperAdmin)
  ) {
    return {
      ok: false,
      error: 'Only the Plan Owner or Co-Founder can change board settings.',
    };
  }

  const nextToken = input.regenerateShareToken
    ? generateShareToken()
    : boardRow.shareToken;
  const nextTitle =
    typeof input.title === 'string' && sanitizeShortText(input.title, 90)
      ? sanitizeShortText(input.title, 90)
      : boardRow.title;
  const nextLocked =
    typeof input.isLocked === 'boolean' ? input.isLocked : boardRow.isLocked;

  await db
    .update(bmcBoards)
    .set({
      title: nextTitle,
      isLocked: nextLocked,
      shareToken: nextToken,
      updatedAt: new Date(),
    })
    .where(eq(bmcBoards.id, boardRow.id));

  broadcastBmcBoardUpdate(boardRow.shareToken);

  return {
    ok: true,
    shareToken: nextToken,
    isLocked: nextLocked,
    title: nextTitle,
  };
}

/**
 * 9B. Owner-Only Delete Board Action.
 * Strictly verifies that the caller is the Plan/Board Owner (never guests, collaborators, or mentors).
 * Deletes the board (cascading participants & sticky notes) and returns the remaining boards
 * (or auto-initializes a fresh clean Board 1 if the last board was deleted).
 */
export async function deleteBmcBoardAction(input: {
  boardId: string;
}): Promise<{
  ok: boolean;
  error?: string;
  boards?: BmcBoardSummaryItem[];
  nextActiveSnapshot?: BmcBoardRoomSnapshot;
}> {
  if (!UUID_REGEX.test(input.boardId)) {
    return { ok: false, error: 'Invalid board ID.' };
  }

  await ensureDatabaseSchemaSynced();

  const [boardRow] = await db
    .select()
    .from(bmcBoards)
    .where(eq(bmcBoards.id, input.boardId))
    .limit(1);

  if (!boardRow) {
    return { ok: false, error: 'Board not found.' };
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
      error: 'Only the Board Owner can delete a Team Canvas board.',
    };
  }

  await db.delete(bmcBoards).where(eq(bmcBoards.id, boardRow.id));

  broadcastBmcBoardUpdate(boardRow.shareToken);

  const refreshed = await listOrEnsurePlanBmcBoardsAction(boardRow.planId);
  return {
    ok: true,
    boards: refreshed.boards,
    nextActiveSnapshot: refreshed.activeBoardSnapshot,
  };
}

/**
 * 10. Save & Synthesize Board Brief (Restricted to authenticated Plan Owner or verified Cohort Mentor).
 * Persists `summary_json` strictly on `bmc_boards` — never writes to `plan_modules_data`.
 */
export async function synthesizeBmcBoardBriefAction(input: {
  shareToken: string;
}): Promise<{
  ok: boolean;
  error?: string;
  brief?: BmcSynthesizedBrief;
}> {
  const resolved = await resolveBoardAndViewerByShareToken(input.shareToken);
  if (!resolved.ok || !resolved.snapshot) {
    return { ok: false, error: resolved.error || 'Board not found.' };
  }

  const { board, viewer, notes } = resolved.snapshot;
  if (!viewer.canSynthesizeBrief) {
    return {
      ok: false,
      error:
        'Only the signed-in Board Owner or verified Cohort Mentor can run AI synthesis.',
    };
  }

  const synthResult = await synthesizeBmcBoardBriefViaRouter({
    planId: board.planId,
    boardTitle: board.title,
    planTitle: board.planTitle,
    notes: notes.map((n) => ({
      blockKey: n.blockKey,
      content: n.content,
      authorName: n.authorName,
      votesCount: n.votesCount,
      downvotesCount: n.downvotesCount,
      isMentorNote: n.isMentorNote,
    })),
  });

  if (!synthResult.allowed) {
    return {
      ok: false,
      error: synthResult.reason || 'Monthly AI credit limit reached.',
    };
  }

  await db
    .update(bmcBoards)
    .set({
      summaryJson: synthResult.brief,
      updatedAt: new Date(),
    })
    .where(eq(bmcBoards.id, board.id));

  broadcastBmcBoardUpdate(board.shareToken);

  return {
    ok: true,
    brief: synthResult.brief,
  };
}
