'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { db, ensureDatabaseSchemaSynced } from '@/db';
import {
  planCollaborators,
  planFieldLocks,
  planModulesData,
  startupPlans,
  userEntitlements,
  users,
} from '@/db/schema';
import {
  getVerifiedActiveFounderFromCookie,
  verifyActiveSessionAndPlanOwnership,
} from '@/lib/auth/server-auth';
import { sendSystemEmail } from '@/lib/email/send';

const INVITE_TTL_DAYS = 7;
const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashInviteToken(rawToken: string): string {
  return crypto
    .createHash('sha256')
    .update(rawToken.trim())
    .digest('hex');
}

async function resolveAppOrigin(): Promise<string> {
  // In local dev or when serving from localhost/127.0.0.1, prefer the live incoming
  // Host header so invite links always match the active dev port (e.g. :3000 vs :3001).
  let liveOrigin = '';
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') || h.get('host');
    const isLocalHost =
      Boolean(host) &&
      (host!.startsWith('localhost') || host!.startsWith('127.0.0.1'));
    const proto = h.get('x-forwarded-proto') || (isLocalHost ? 'http' : 'https');
    if (host) {
      liveOrigin = `${proto}://${host}`.replace(/\/+$/, '');
      if (isLocalHost || process.env.NODE_ENV !== 'production') {
        return liveOrigin;
      }
    }
  } catch {
    // Ignore header errors outside request scope
  }
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    '';
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (liveOrigin) {
    return liveOrigin;
  }
  return 'https://startuppreflight.com';
}

export type CollaboratorInviteStatus = 'ACCEPTED' | 'PENDING' | 'EXPIRED';

export interface PlanCollaboratorSummary {
  id: string;
  invitedEmail: string;
  joinedEmail: string | null;
  joinedName: string | null;
  userId: string | null;
  role: 'OWNER' | 'CO_FOUNDER' | 'ADVISOR_READONLY';
  status: CollaboratorInviteStatus;
  inviteNote: string | null;
  invitedAt: string;
  expiresAt: string | null;
  acceptedAt: string | null;
}

export interface PlanTeamSummary {
  planId: string;
  planTitle: string;
  owner: {
    userId: string;
    name: string;
    email: string;
  };
  collaborators: PlanCollaboratorSummary[];
  seatsUsed: number;
  maxSeats: number;
  isOwner: boolean;
  canInviteMore: boolean;
  currentUserId: string;
}

function computeStatus(row: {
  inviteAccepted: boolean;
  inviteExpiresAt: Date | null;
}): CollaboratorInviteStatus {
  if (row.inviteAccepted) return 'ACCEPTED';
  if (row.inviteExpiresAt && row.inviteExpiresAt.getTime() < Date.now()) {
    return 'EXPIRED';
  }
  return 'PENDING';
}

/**
 * Loads the owner, collaborators, pending/expired invites, and seat counts for a venture.
 */
export async function getPlanCollaboratorsAction(planId: string): Promise<{
  ok: boolean;
  error?: string;
  team?: PlanTeamSummary;
}> {
  const auth = await verifyActiveSessionAndPlanOwnership(planId);
  if (!auth.authorized || !auth.userId) {
    return { ok: false, error: auth.reason || 'Unauthorized' };
  }
  if (auth.isLocalPreview) {
    return {
      ok: false,
      error: 'Please save your venture to the cloud before inviting co-founders.',
    };
  }

  try {
    await ensureDatabaseSchemaSynced();

    const [planRow] = await db
      .select({
        id: startupPlans.id,
        title: startupPlans.title,
        ownerUserId: startupPlans.ownerUserId,
      })
      .from(startupPlans)
      .where(eq(startupPlans.id, planId))
      .limit(1);

    if (!planRow) {
      return { ok: false, error: 'Venture not found.' };
    }

    const [ownerRow] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(eq(users.id, planRow.ownerUserId))
      .limit(1);

    const [ownerEnt] = await db
      .select({
        maxSeatsPerPlan: userEntitlements.maxSeatsPerPlan,
      })
      .from(userEntitlements)
      .where(eq(userEntitlements.userId, planRow.ownerUserId))
      .limit(1);

    const collabRows = await db
      .select({
        id: planCollaborators.id,
        invitedEmail: planCollaborators.invitedEmail,
        inviteAccepted: planCollaborators.inviteAccepted,
        inviteExpiresAt: planCollaborators.inviteExpiresAt,
        inviteNote: planCollaborators.inviteNote,
        acceptedAt: planCollaborators.acceptedAt,
        createdAt: planCollaborators.createdAt,
        role: planCollaborators.role,
        userId: planCollaborators.userId,
        joinedName: users.name,
        joinedEmail: users.email,
      })
      .from(planCollaborators)
      .leftJoin(users, eq(planCollaborators.userId, users.id))
      .where(eq(planCollaborators.planId, planId));

    const mapped: PlanCollaboratorSummary[] = collabRows.map((r) => ({
      id: r.id,
      invitedEmail: r.invitedEmail,
      joinedEmail: r.joinedEmail || null,
      joinedName: r.joinedName || null,
      userId: r.userId || null,
      role: r.role,
      status: computeStatus(r),
      inviteNote: r.inviteNote || null,
      invitedAt: r.createdAt.toISOString(),
      expiresAt: r.inviteExpiresAt ? r.inviteExpiresAt.toISOString() : null,
      acceptedAt: r.acceptedAt ? r.acceptedAt.toISOString() : null,
    }));

    // Owner (1) + accepted + non-expired pending invites count toward seat limit
    const activeOrPendingCount = mapped.filter(
      (c) => c.status === 'ACCEPTED' || c.status === 'PENDING'
    ).length;
    const seatsUsed = 1 + activeOrPendingCount;
    const maxSeats = Math.max(1, ownerEnt?.maxSeatsPerPlan ?? 1);
    const isOwner = planRow.ownerUserId === auth.userId || auth.isSuperAdmin;

    return {
      ok: true,
      team: {
        planId: planRow.id,
        planTitle: planRow.title,
        owner: {
          userId: ownerRow?.id || planRow.ownerUserId,
          name: ownerRow?.name || 'Venture Owner',
          email: ownerRow?.email || '',
        },
        collaborators: mapped,
        seatsUsed,
        maxSeats,
        isOwner,
        canInviteMore: isOwner && seatsUsed < maxSeats,
        currentUserId: auth.userId,
      },
    };
  } catch (err) {
    console.error('[Collaborators] Failed to load team:', err);
    return { ok: false, error: 'Could not load team members right now.' };
  }
}

/**
 * Creates a single-use co-founder invite link, locks a seat, and sends an invite email.
 */
export async function sendCofounderInviteAction(input: {
  planId: string;
  email: string;
  note?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  inviteUrl?: string;
  emailSent?: boolean;
  isMockDev?: boolean;
}> {
  const cleanEmail = (input.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const cleanNote = (input.note || '').trim().slice(0, 280);

  const auth = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!auth.authorized) {
    return { ok: false, error: auth.reason || 'Unauthorized' };
  }
  if (auth.isLocalPreview) {
    return {
      ok: false,
      error: 'Please save your venture to the cloud before sending invites.',
    };
  }
  if (auth.role !== 'OWNER' && !auth.isSuperAdmin) {
    return {
      ok: false,
      error: 'Only the venture owner can invite co-founders.',
    };
  }

  try {
    await ensureDatabaseSchemaSynced();

    const [planRow] = await db
      .select({
        id: startupPlans.id,
        title: startupPlans.title,
        ownerUserId: startupPlans.ownerUserId,
      })
      .from(startupPlans)
      .where(eq(startupPlans.id, input.planId))
      .limit(1);

    if (!planRow) {
      return { ok: false, error: 'Venture not found.' };
    }

    const [ownerRow] = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, planRow.ownerUserId))
      .limit(1);

    if (ownerRow && ownerRow.email.toLowerCase() === cleanEmail) {
      return {
        ok: false,
        error: 'You are already the owner of this venture.',
      };
    }

    const [ownerEnt] = await db
      .select({ maxSeatsPerPlan: userEntitlements.maxSeatsPerPlan })
      .from(userEntitlements)
      .where(eq(userEntitlements.userId, planRow.ownerUserId))
      .limit(1);

    const maxSeats = Math.max(1, ownerEnt?.maxSeatsPerPlan ?? 1);
    const now = new Date();

    const existingRows = await db
      .select()
      .from(planCollaborators)
      .where(eq(planCollaborators.planId, input.planId));

    const duplicate = existingRows.find(
      (r) => r.invitedEmail.toLowerCase() === cleanEmail
    );
    if (duplicate && duplicate.inviteAccepted) {
      return {
        ok: false,
        error: `${cleanEmail} has already joined this venture.`,
      };
    }
    if (
      duplicate &&
      (!duplicate.inviteExpiresAt || duplicate.inviteExpiresAt > now)
    ) {
      return {
        ok: false,
        error: `An active invite is already pending for ${cleanEmail}. You can resend or revoke it below.`,
      };
    }

    // Seat check: Owner (1) + accepted + active pending (excluding expired rows)
    const activeSeatsOther = existingRows.filter((r) => {
      if (duplicate && r.id === duplicate.id) return false;
      if (r.inviteAccepted) return true;
      return !r.inviteExpiresAt || r.inviteExpiresAt > now;
    }).length;

    if (1 + activeSeatsOther >= maxSeats) {
      return {
        ok: false,
        error:
          maxSeats === 1
            ? 'Your current program includes 1 founder seat. Upgrade to the Co-Founder 6-Month Program to invite up to 3 seats.'
            : `All ${maxSeats} seats are currently used or reserved by pending invites. Revoke a pending invite to free a seat.`,
      };
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashInviteToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

    if (duplicate) {
      // Refresh expired invite row in place
      await db
        .update(planCollaborators)
        .set({
          inviteTokenHash: tokenHash,
          inviteExpiresAt: expiresAt,
          invitedByUserId: auth.userId,
          inviteNote: cleanNote || null,
          role: 'CO_FOUNDER',
        })
        .where(eq(planCollaborators.id, duplicate.id));
    } else {
      await db.insert(planCollaborators).values({
        planId: input.planId,
        invitedEmail: cleanEmail,
        inviteAccepted: false,
        inviteTokenHash: tokenHash,
        inviteExpiresAt: expiresAt,
        invitedByUserId: auth.userId,
        inviteNote: cleanNote || null,
        role: 'CO_FOUNDER',
      });
    }

    const origin = await resolveAppOrigin();
    const inviteUrl = `${origin}/invite/${rawToken}`;
    const inviterName = ownerRow?.name || 'Your co-founder';

    const emailRes = await sendSystemEmail({
      to: cleanEmail,
      template: 'COFOUNDER_INVITE',
      subject: `${inviterName} invited you to collaborate on "${planRow.title}"`,
      props: {
        inviterName,
        planTitle: planRow.title,
        inviteeEmail: cleanEmail,
        roleTitle: 'Co-Founder',
        acceptUrl: inviteUrl,
        personalNote: cleanNote || undefined,
      },
      metadata: {
        planId: input.planId,
        invitedByUserId: auth.userId,
      },
    });

    return {
      ok: true,
      inviteUrl,
      emailSent: emailRes.ok,
      isMockDev: emailRes.isMockDev,
    };
  } catch (err) {
    console.error('[Collaborators] Failed to send invite:', err);
    return { ok: false, error: 'Could not send invite right now. Please try again.' };
  }
}

/**
 * Rotates the invite token, extends expiry by 7 days, and resends the invite email.
 */
export async function resendCofounderInviteAction(input: {
  planId: string;
  collaboratorId: string;
}): Promise<{
  ok: boolean;
  error?: string;
  inviteUrl?: string;
  emailSent?: boolean;
}> {
  const auth = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!auth.authorized) {
    return { ok: false, error: auth.reason || 'Unauthorized' };
  }
  if (auth.role !== 'OWNER' && !auth.isSuperAdmin) {
    return { ok: false, error: 'Only the venture owner can resend invites.' };
  }

  try {
    await ensureDatabaseSchemaSynced();

    const [collabRow] = await db
      .select()
      .from(planCollaborators)
      .where(
        and(
          eq(planCollaborators.id, input.collaboratorId),
          eq(planCollaborators.planId, input.planId)
        )
      )
      .limit(1);

    if (!collabRow) {
      return { ok: false, error: 'Invite not found.' };
    }
    if (collabRow.inviteAccepted) {
      return { ok: false, error: 'This co-founder has already joined.' };
    }

    const [planRow] = await db
      .select({ title: startupPlans.title, ownerUserId: startupPlans.ownerUserId })
      .from(startupPlans)
      .where(eq(startupPlans.id, input.planId))
      .limit(1);

    const [ownerRow] = planRow
      ? await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, planRow.ownerUserId))
          .limit(1)
      : [undefined];

    // If the invite had expired, verify seat capacity before re-activating it
    const now = new Date();
    const wasExpired =
      collabRow.inviteExpiresAt && collabRow.inviteExpiresAt <= now;
    if (wasExpired && planRow) {
      const [ownerEnt] = await db
        .select({ maxSeatsPerPlan: userEntitlements.maxSeatsPerPlan })
        .from(userEntitlements)
        .where(eq(userEntitlements.userId, planRow.ownerUserId))
        .limit(1);
      const maxSeats = Math.max(1, ownerEnt?.maxSeatsPerPlan ?? 1);
      const activeRows = await db
        .select({ id: planCollaborators.id })
        .from(planCollaborators)
        .where(
          and(
            eq(planCollaborators.planId, input.planId),
            or(
              eq(planCollaborators.inviteAccepted, true),
              gt(planCollaborators.inviteExpiresAt, now),
              isNull(planCollaborators.inviteExpiresAt)
            )
          )
        );
      if (1 + activeRows.length >= maxSeats) {
        return {
          ok: false,
          error: `All ${maxSeats} seats are currently occupied. Revoke another invite first.`,
        };
      }
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashInviteToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

    await db
      .update(planCollaborators)
      .set({
        inviteTokenHash: tokenHash,
        inviteExpiresAt: expiresAt,
      })
      .where(eq(planCollaborators.id, collabRow.id));

    const origin = await resolveAppOrigin();
    const inviteUrl = `${origin}/invite/${rawToken}`;
    const inviterName = ownerRow?.name || 'Your co-founder';
    const planTitle = planRow?.title || 'Startup Venture';

    const emailRes = await sendSystemEmail({
      to: collabRow.invitedEmail,
      template: 'COFOUNDER_INVITE',
      subject: `Reminder: ${inviterName} invited you to "${planTitle}"`,
      props: {
        inviterName,
        planTitle,
        inviteeEmail: collabRow.invitedEmail,
        roleTitle: 'Co-Founder',
        acceptUrl: inviteUrl,
        personalNote: collabRow.inviteNote || undefined,
      },
      metadata: {
        planId: input.planId,
        resentByUserId: auth.userId,
      },
    });

    return {
      ok: true,
      inviteUrl,
      emailSent: emailRes.ok,
    };
  } catch (err) {
    console.error('[Collaborators] Failed to resend invite:', err);
    return { ok: false, error: 'Could not resend invite right now.' };
  }
}

/**
 * Deletes a pending/expired invite or removes an accepted co-founder, immediately freeing the seat.
 */
export async function revokeOrRemoveCollaboratorAction(input: {
  planId: string;
  collaboratorId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const auth = await verifyActiveSessionAndPlanOwnership(input.planId);
  if (!auth.authorized) {
    return { ok: false, error: auth.reason || 'Unauthorized' };
  }

  try {
    await ensureDatabaseSchemaSynced();

    const [collabRow] = await db
      .select()
      .from(planCollaborators)
      .where(
        and(
          eq(planCollaborators.id, input.collaboratorId),
          eq(planCollaborators.planId, input.planId)
        )
      )
      .limit(1);

    if (!collabRow) {
      return { ok: false, error: 'Collaborator or invite not found.' };
    }

    const isSelfLeave = collabRow.userId === auth.userId;
    const isOwnerOrAdmin = auth.role === 'OWNER' || auth.isSuperAdmin;

    if (!isOwnerOrAdmin && !isSelfLeave) {
      return {
        ok: false,
        error: 'Only the venture owner can revoke invites or remove co-founders.',
      };
    }

    await db
      .delete(planCollaborators)
      .where(eq(planCollaborators.id, collabRow.id));

    if (collabRow.userId) {
      await db
        .delete(planFieldLocks)
        .where(
          and(
            eq(planFieldLocks.planId, input.planId),
            eq(planFieldLocks.lockedByUserId, collabRow.userId)
          )
        );
    }

    return { ok: true };
  } catch (err) {
    console.error('[Collaborators] Failed to revoke/remove:', err);
    return { ok: false, error: 'Could not remove collaborator right now.' };
  }
}

export interface PublicInviteInspection {
  status: 'VALID' | 'EXPIRED' | 'ALREADY_ACCEPTED' | 'INVALID';
  planTitle?: string;
  inviterName?: string;
  invitedEmail?: string;
  inviteNote?: string | null;
  expiresAt?: string | null;
  isSignedIn: boolean;
  currentUserEmail?: string;
  currentUserName?: string;
}

/**
 * Public lookup for /invite/[token] so the invitee can see who invited them before signing up/in.
 */
export async function getPublicInviteDetailsAction(
  rawToken: string
): Promise<PublicInviteInspection> {
  const session = await getVerifiedActiveFounderFromCookie();
  let currentUserName: string | undefined;

  try {
    await ensureDatabaseSchemaSynced();

    if (session?.userId) {
      const [u] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);
      currentUserName = u?.name || undefined;
    }

    const cleaned = (rawToken || '').trim();
    if (!cleaned || cleaned.length < 16) {
      return {
        status: 'INVALID',
        isSignedIn: Boolean(session),
        currentUserEmail: session?.email,
        currentUserName,
      };
    }

    const tokenHash = hashInviteToken(cleaned);

    const [collabRow] = await db
      .select({
        id: planCollaborators.id,
        planId: planCollaborators.planId,
        invitedEmail: planCollaborators.invitedEmail,
        inviteAccepted: planCollaborators.inviteAccepted,
        inviteExpiresAt: planCollaborators.inviteExpiresAt,
        inviteNote: planCollaborators.inviteNote,
        planTitle: startupPlans.title,
        ownerUserId: startupPlans.ownerUserId,
      })
      .from(planCollaborators)
      .innerJoin(startupPlans, eq(planCollaborators.planId, startupPlans.id))
      .where(eq(planCollaborators.inviteTokenHash, tokenHash))
      .limit(1);

    if (!collabRow) {
      return {
        status: 'INVALID',
        isSignedIn: Boolean(session),
        currentUserEmail: session?.email,
        currentUserName,
      };
    }

    const [ownerRow] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, collabRow.ownerUserId))
      .limit(1);

    if (collabRow.inviteAccepted) {
      return {
        status: 'ALREADY_ACCEPTED',
        planTitle: collabRow.planTitle,
        inviterName: ownerRow?.name || 'Venture Owner',
        invitedEmail: collabRow.invitedEmail,
        isSignedIn: Boolean(session),
        currentUserEmail: session?.email,
        currentUserName,
      };
    }

    if (
      collabRow.inviteExpiresAt &&
      collabRow.inviteExpiresAt.getTime() < Date.now()
    ) {
      return {
        status: 'EXPIRED',
        planTitle: collabRow.planTitle,
        inviterName: ownerRow?.name || 'Venture Owner',
        invitedEmail: collabRow.invitedEmail,
        expiresAt: collabRow.inviteExpiresAt.toISOString(),
        isSignedIn: Boolean(session),
        currentUserEmail: session?.email,
        currentUserName,
      };
    }

    return {
      status: 'VALID',
      planTitle: collabRow.planTitle,
      inviterName: ownerRow?.name || 'Venture Owner',
      invitedEmail: collabRow.invitedEmail,
      inviteNote: collabRow.inviteNote || null,
      expiresAt: collabRow.inviteExpiresAt
        ? collabRow.inviteExpiresAt.toISOString()
        : null,
      isSignedIn: Boolean(session),
      currentUserEmail: session?.email,
      currentUserName,
    };
  } catch (err) {
    console.error('[Collaborators] Failed to inspect invite token:', err);
    return {
      status: 'INVALID',
      isSignedIn: Boolean(session),
      currentUserEmail: session?.email,
      currentUserName,
    };
  }
}

/**
 * Accepts a single-use co-founder invite for the currently authenticated user
 * (regardless of which email address they registered or signed in with)
 * and sets the shared venture as their active dashboard plan.
 */
export async function acceptCofounderInviteAction(rawToken: string): Promise<{
  ok: boolean;
  error?: string;
  planId?: string;
  planTitle?: string;
}> {
  const session = await getVerifiedActiveFounderFromCookie();
  if (!session?.userId) {
    return {
      ok: false,
      error: 'Please sign in or create an account to accept this invite.',
    };
  }

  const cleaned = (rawToken || '').trim();
  if (!cleaned || cleaned.length < 16) {
    return { ok: false, error: 'This invite link is invalid.' };
  }

  try {
    await ensureDatabaseSchemaSynced();

    const tokenHash = hashInviteToken(cleaned);

    const [collabRow] = await db
      .select({
        id: planCollaborators.id,
        planId: planCollaborators.planId,
        inviteAccepted: planCollaborators.inviteAccepted,
        inviteExpiresAt: planCollaborators.inviteExpiresAt,
        planTitle: startupPlans.title,
        ownerUserId: startupPlans.ownerUserId,
      })
      .from(planCollaborators)
      .innerJoin(startupPlans, eq(planCollaborators.planId, startupPlans.id))
      .where(eq(planCollaborators.inviteTokenHash, tokenHash))
      .limit(1);

    if (!collabRow) {
      return {
        ok: false,
        error: 'This invite link is invalid or has been revoked.',
      };
    }

    if (collabRow.inviteAccepted) {
      return {
        ok: false,
        error: 'This invite link has already been used.',
      };
    }

    if (
      collabRow.inviteExpiresAt &&
      collabRow.inviteExpiresAt.getTime() < Date.now()
    ) {
      return {
        ok: false,
        error: 'This invite link has expired. Ask the venture owner to resend it.',
      };
    }

    // If the venture owner accidentally clicks their own invite link, just take them to their venture
    if (collabRow.ownerUserId === session.userId) {
      return {
        ok: true,
        planId: collabRow.planId,
        planTitle: collabRow.planTitle,
      };
    }

    // Check if this user is already an accepted collaborator on this plan
    const [existingMembership] = await db
      .select({ id: planCollaborators.id })
      .from(planCollaborators)
      .where(
        and(
          eq(planCollaborators.planId, collabRow.planId),
          eq(planCollaborators.userId, session.userId),
          eq(planCollaborators.inviteAccepted, true)
        )
      )
      .limit(1);

    if (existingMembership) {
      // Remove the redundant pending invite row and drop them into the venture
      await db
        .delete(planCollaborators)
        .where(eq(planCollaborators.id, collabRow.id));
    } else {
      await db
        .update(planCollaborators)
        .set({
          userId: session.userId,
          inviteAccepted: true,
          acceptedAt: new Date(),
          inviteTokenHash: null, // Single-use token invalidated immediately
          role: 'CO_FOUNDER',
        })
        .where(eq(planCollaborators.id, collabRow.id));
    }

    // Set lastActivePlanId so /workspace drops them directly on the shared venture's main dashboard
    const [userRow] = await db
      .select({
        name: users.name,
        email: users.email,
        founderProfileJson: users.founderProfileJson,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    const existingProfile = (userRow?.founderProfileJson || {}) as Record<
      string,
      unknown
    >;

    await db
      .update(users)
      .set({
        founderProfileJson: {
          ...existingProfile,
          lastActivePlanId: collabRow.planId,
        },
        updatedAt: new Date(),
      })
      .where(eq(users.id, session.userId));

    // Link accepted co-founder's email into MOD_F_COFOUNDER_TEAM promoterProfiles.teamMembers
    // so Module F Step 4 Blind-Reveal Alignment can authenticate & persist their private responses.
    try {
      const joinedEmail = (userRow?.email || session.email || '').trim().toLowerCase();
      const joinedName = (userRow?.name || session.name || '').trim();
      if (joinedEmail) {
        const [modFRow] = await db
          .select()
          .from(planModulesData)
          .where(
            and(
              eq(planModulesData.planId, collabRow.planId),
              eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
            )
          )
          .limit(1);
        if (modFRow) {
          const payload = (modFRow.structuredInputsJsonb || {}) as Record<string, unknown>;
          const promoterProfiles = (payload.promoterProfiles || {}) as {
            teamMembers?: Array<Record<string, unknown>>;
            [k: string]: unknown;
          };
          const teamMembers = Array.isArray(promoterProfiles.teamMembers)
            ? [...promoterProfiles.teamMembers]
            : [];
          const alreadyMatched = teamMembers.some(
            (m) => String(m?.email || '').trim().toLowerCase() === joinedEmail
          );
          if (!alreadyMatched && teamMembers.length > 0) {
            const byNameIdx = teamMembers.findIndex(
              (m, idx) =>
                idx > 0 &&
                joinedName &&
                String(m?.fullName || '').trim().toLowerCase() ===
                  joinedName.toLowerCase()
            );
            const emptyCoFounderIdx = teamMembers.findIndex(
              (m, idx) => idx > 0 && !String(m?.email || '').trim()
            );
            const targetIdx = byNameIdx >= 0 ? byNameIdx : emptyCoFounderIdx;
            if (targetIdx >= 0) {
              teamMembers[targetIdx] = {
                ...teamMembers[targetIdx],
                email: joinedEmail,
                ...(joinedName && !String(teamMembers[targetIdx]?.fullName || '').trim()
                  ? { fullName: joinedName }
                  : {}),
              };
            } else {
              teamMembers.push({
                id: `member-cofounder-${session.userId.slice(0, 8)}`,
                fullName: joinedName || 'Co-Founder',
                email: joinedEmail,
                roleTitle: 'Co-Founder',
                memberType: 'CO_FOUNDER',
                weeklyHoursCommitment: 'FULL_TIME',
                equitySplitPercent: 0,
                bio150Words: '',
              });
            }
            await db
              .update(planModulesData)
              .set({
                structuredInputsJsonb: {
                  ...payload,
                  promoterProfiles: {
                    ...promoterProfiles,
                    teamMembers,
                  },
                },
                updatedAt: new Date(),
              })
              .where(eq(planModulesData.id, modFRow.id));
          }
        }
      }
    } catch {
      // Non-fatal: saveModuleFStep4AlignmentAction also performs fallback linking
    }

    return {
      ok: true,
      planId: collabRow.planId,
      planTitle: collabRow.planTitle,
    };
  } catch (err) {
    console.error('[Collaborators] Failed to accept invite:', err);
    return {
      ok: false,
      error: 'Could not accept this invite right now. Please try again.',
    };
  }
}
