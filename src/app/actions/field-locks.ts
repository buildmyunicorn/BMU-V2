'use server';

import { and, eq, gt, lte } from 'drizzle-orm';
import { db, ensureDatabaseSchemaSynced } from '@/db';
import { planFieldLocks, users } from '@/db/schema';
import { verifyActiveSessionAndPlanOwnership } from '@/lib/auth/server-auth';

const LOCK_LEASE_MS = 30_000; // 30-second renewable lease

export interface ActiveFieldLock {
  fieldKey: string;
  lockedByUserId: string;
  lockedByName: string;
  expiresAt: string;
}

/**
 * Acquires or renews a 30-second field-level edit lock for a specific module field.
 * If another collaborator holds an unexpired lock, returns `ok: false` with their name.
 */
export async function acquireOrRenewFieldLockAction(input: {
  planId: string;
  moduleCode: string;
  fieldKey: string;
}): Promise<{
  ok: boolean;
  lockedByOther?: boolean;
  lockedByName?: string;
  lockedByUserId?: string;
  expiresAt?: string;
  error?: string;
}> {
  const fieldKey = (input.fieldKey || '').trim().slice(0, 120);
  const moduleCode = (input.moduleCode || '').trim().slice(0, 64);
  if (!fieldKey || !moduleCode) {
    return { ok: false, error: 'Missing field key or module code.' };
  }

  const auth = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requireWrite: true,
  });
  if (!auth.authorized || !auth.userId) {
    return { ok: false, error: auth.reason || 'Unauthorized' };
  }
  const userId = auth.userId;
  if (auth.isLocalPreview) {
    return { ok: true, expiresAt: new Date(Date.now() + LOCK_LEASE_MS).toISOString() };
  }

  try {
    await ensureDatabaseSchemaSynced();
    const now = new Date();
    const nextExpiry = new Date(now.getTime() + LOCK_LEASE_MS);

    // Purge any expired lock on this exact field first
    await db
      .delete(planFieldLocks)
      .where(
        and(
          eq(planFieldLocks.planId, input.planId),
          eq(planFieldLocks.moduleCode, moduleCode),
          eq(planFieldLocks.fieldKey, fieldKey),
          lte(planFieldLocks.expiresAt, now)
        )
      );

    const [existing] = await db
      .select()
      .from(planFieldLocks)
      .where(
        and(
          eq(planFieldLocks.planId, input.planId),
          eq(planFieldLocks.moduleCode, moduleCode),
          eq(planFieldLocks.fieldKey, fieldKey)
        )
      )
      .limit(1);

    if (existing && existing.lockedByUserId !== userId) {
      return {
        ok: false,
        lockedByOther: true,
        lockedByName: existing.lockedByName,
        lockedByUserId: existing.lockedByUserId,
        expiresAt: existing.expiresAt.toISOString(),
      };
    }

    const [userRow] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const displayName =
      userRow?.name?.trim() || (auth.email || '').split('@')[0] || 'Co-Founder';

    if (existing) {
      await db
        .update(planFieldLocks)
        .set({
          lockedByName: displayName,
          lockedAt: now,
          expiresAt: nextExpiry,
        })
        .where(eq(planFieldLocks.id, existing.id));
    } else {
      await db
        .insert(planFieldLocks)
        .values({
          planId: input.planId,
          moduleCode,
          fieldKey,
          lockedByUserId: userId,
          lockedByName: displayName,
          lockedAt: now,
          expiresAt: nextExpiry,
        })
        .onConflictDoUpdate({
          target: [
            planFieldLocks.planId,
            planFieldLocks.moduleCode,
            planFieldLocks.fieldKey,
          ],
          set: {
            lockedByUserId: userId,
            lockedByName: displayName,
            lockedAt: now,
            expiresAt: nextExpiry,
          },
        });
    }

    return {
      ok: true,
      expiresAt: nextExpiry.toISOString(),
    };
  } catch (err) {
    console.warn('[FieldLocks] Non-fatal lock acquire warning:', err);
    return { ok: true };
  }
}

/**
 * Releases a field-level lock held by the current user.
 */
export async function releaseFieldLockAction(input: {
  planId: string;
  moduleCode: string;
  fieldKey: string;
}): Promise<{ ok: boolean }> {
  const fieldKey = (input.fieldKey || '').trim().slice(0, 120);
  const moduleCode = (input.moduleCode || '').trim().slice(0, 64);
  if (!fieldKey || !moduleCode) return { ok: true };

  const auth = await verifyActiveSessionAndPlanOwnership(input.planId);
  if (!auth.authorized || !auth.userId || auth.isLocalPreview) {
    return { ok: true };
  }

  try {
    await ensureDatabaseSchemaSynced();
    await db
      .delete(planFieldLocks)
      .where(
        and(
          eq(planFieldLocks.planId, input.planId),
          eq(planFieldLocks.moduleCode, moduleCode),
          eq(planFieldLocks.fieldKey, fieldKey),
          eq(planFieldLocks.lockedByUserId, auth.userId)
        )
      );
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/**
 * Fetches all currently active (non-expired) field locks for a module on a venture.
 */
export async function getModuleFieldLocksAction(input: {
  planId: string;
  moduleCode: string;
}): Promise<{
  ok: boolean;
  currentUserId?: string;
  locks: ActiveFieldLock[];
}> {
  const auth = await verifyActiveSessionAndPlanOwnership(input.planId);
  if (!auth.authorized || auth.isLocalPreview) {
    return { ok: false, locks: [] };
  }

  try {
    await ensureDatabaseSchemaSynced();
    const now = new Date();

    const rows = await db
      .select({
        fieldKey: planFieldLocks.fieldKey,
        lockedByUserId: planFieldLocks.lockedByUserId,
        lockedByName: planFieldLocks.lockedByName,
        expiresAt: planFieldLocks.expiresAt,
      })
      .from(planFieldLocks)
      .where(
        and(
          eq(planFieldLocks.planId, input.planId),
          eq(planFieldLocks.moduleCode, input.moduleCode),
          gt(planFieldLocks.expiresAt, now)
        )
      );

    return {
      ok: true,
      currentUserId: auth.userId || undefined,
      locks: rows.map((r) => ({
        fieldKey: r.fieldKey,
        lockedByUserId: r.lockedByUserId,
        lockedByName: r.lockedByName,
        expiresAt: r.expiresAt.toISOString(),
      })),
    };
  } catch {
    return { ok: false, locks: [] };
  }
}
