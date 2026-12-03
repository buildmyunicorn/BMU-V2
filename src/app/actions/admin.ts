'use server';

import crypto from 'crypto';
import { eq, desc, inArray, sql } from 'drizzle-orm';
import {
  db,
  ensureDatabaseSchemaSynced,
  tenants,
  users,
  userEntitlements,
  startupPlans,
  validationSurveys,
  surveyResponses,
  surveyBoostOrders,
  quoteRfpRequests,
  quotePartnerResponses,
  cohortStaff,
  planCollaborators,
  planModulesData,
  openQuestionsParkingLot,
  aiUsageLogs,
  vouchers,
  earlyAccessWaitlist,
  supportTickets,
} from '@/db';
import type {
  SupportTicketRecord,
  SupportTicketSource,
  SupportTicketType,
  SupportTicketPriority,
  SupportTicketStatus,
  SupportModuleScope,
} from '@/lib/support-tracker-store';
import {
  hashPassword,
  verifyPassword,
  setAdminSessionCookie,
  requireVerifiedSuperAdminSession,
  clearAdminSessionCookie,
  checkRateLimit,
  getTrustedClientIp,
} from '@/lib/auth/server-auth';
import {
  calculateAppSumoTierLimits,
  calculatePassLimits,
  type EntitlementPlanType,
} from '@/lib/entitlements';

function getConfiguredSuperAdminEmail(): string | null {
  const configured = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  return configured && configured.includes('@') ? configured : null;
}

function getConfiguredMasterAdminPassword(): string | null {
  const configured = (
    process.env.SUPER_ADMIN_MASTER_PASSWORD ||
    process.env.SUPER_ADMIN_PASSWORD ||
    ''
  ).trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  return null;
}

function safeSecretEquals(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export type AccountPresetType =
  | 'LIFETIME_FULL'
  | 'APPSUMO_T1'
  | 'APPSUMO_T2'
  | 'SIX_MONTH_SOLO'
  | 'SIX_MONTH_COFOUNDER'
  | 'COHORT_PASS'
  | 'FREE_HOOK';

export type UserRoleType =
  | 'FOUNDER'
  | 'MENTOR'
  | 'TENANT_ADMIN'
  | 'SUPER_ADMIN';

export type UserStatusType = 'ACTIVE' | 'SUSPENDED' | 'SOFT_DELETED';

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRoleType;
  status: UserStatusType;
  suspensionReason: string | null;
  adminInternalNotes: string | null;
  lastActiveAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  plansCount: number;
  planTitles: string[];
  redeemedCodes: string[];
  entitlement: {
    planType: EntitlementPlanType;
    stackedCodesCount: number;
    maxStartupPlans: number;
    maxSeatsPerPlan: number;
    monthlyAiCreditsLimit: number;
    aiCreditsUsedThisMonth: number;
    whiteLabelExportEnabled: boolean;
    accessExpiresAt: string | null;
    isVaultReadonly: boolean;
  };
}

export interface AdminDashboardResponse {
  ok: boolean;
  authenticated: boolean;
  adminEmail?: string;
  dbConnected: boolean;
  error?: string;
  users: AdminUserRecord[];
}

/**
 * Verifies that the current request has a valid HTTP-only Super Admin session cookie.
 */
async function requireSuperAdminSession() {
  return await requireVerifiedSuperAdminSession();
}

/**
 * Authenticates a Super Admin via the dedicated /admin/login portal.
 * Automatically provisions the Super Admin account in PostgreSQL if it does not exist yet.
 */
export async function loginSuperAdminAction(input: {
  email: string;
  password: string;
}): Promise<{
  ok: boolean;
  error?: string;
  adminEmail?: string;
}> {
  if (
    typeof input?.email !== 'string' ||
    typeof input?.password !== 'string' ||
    input.password.length > 128
  ) {
    return {
      ok: false,
      error: 'Please enter a valid Super Admin email and password.',
    };
  }

  const cleanEmail = input.email.trim().toLowerCase();
  const rawPassword = input.password;

  if (!cleanEmail || !rawPassword) {
    return {
      ok: false,
      error: 'Please enter both the Super Admin email and password.',
    };
  }

  const clientIp = await getTrustedClientIp();
  const emailRateLimit = checkRateLimit(`admin:login:${cleanEmail}`, 5, 15 * 60_000);
  const ipRateLimit = checkRateLimit(`admin:login:ip:${clientIp}`, 10, 15 * 60_000);
  if (!emailRateLimit.allowed || !ipRateLimit.allowed) {
    const retryAfter = Math.max(
      emailRateLimit.retryAfterSeconds,
      ipRateLimit.retryAfterSeconds
    );
    return {
      ok: false,
      error: `Too many Super Admin sign-in attempts. Please wait ${retryAfter} seconds before trying again.`,
    };
  }

  const configuredAdminEmail = getConfiguredSuperAdminEmail();
  const masterPassword = getConfiguredMasterAdminPassword();
  const matchesMasterCredentials = Boolean(
    configuredAdminEmail &&
      masterPassword &&
      cleanEmail === configuredAdminEmail &&
      safeSecretEquals(rawPassword, masterPassword)
  );

  try {
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existingUser) {
      if (
        (existingUser.status !== 'ACTIVE' || existingUser.deletedAt) &&
        !matchesMasterCredentials
      ) {
        return {
          ok: false,
          error: 'This Super Admin account is suspended or inactive.',
        };
      }

      // Must either be SUPER_ADMIN in DB or match master credentials (which promotes the record to SUPER_ADMIN)
      if (existingUser.role !== 'SUPER_ADMIN' && !matchesMasterCredentials) {
        return {
          ok: false,
          error:
            'Access denied. Regular founder accounts cannot access the Super Admin portal.',
        };
      }

      const validDbPassword = existingUser.passwordHash
        ? verifyPassword(rawPassword, existingUser.passwordHash)
        : false;

      if (!validDbPassword && !matchesMasterCredentials) {
        return {
          ok: false,
          error: 'Invalid Super Admin credentials.',
        };
      }

      // Ensure DB record is marked SUPER_ADMIN, ACTIVE, and synced with rotated master password
      if (
        existingUser.role !== 'SUPER_ADMIN' ||
        !existingUser.passwordHash ||
        (matchesMasterCredentials && !validDbPassword)
      ) {
        await db
          .update(users)
          .set({
            role: 'SUPER_ADMIN',
            status: 'ACTIVE',
            passwordHash: matchesMasterCredentials
              ? hashPassword(rawPassword)
              : existingUser.passwordHash || hashPassword(rawPassword),
            lastActiveAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, existingUser.id));
      }

      await setAdminSessionCookie({
        userId: existingUser.id,
        email: existingUser.email,
        sessionVersion: existingUser.sessionVersion ?? 1,
      });

      return {
        ok: true,
        adminEmail: existingUser.email,
      };
    }

    // If user is not in DB yet, only allow creation if they used the master Super Admin credentials
    if (!matchesMasterCredentials) {
      return {
        ok: false,
        error: 'Invalid Super Admin email or password.',
      };
    }

    // Provision the Super Admin account in PostgreSQL
    let tenantId: string | null = null;
    const [existingTenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.slug, 'default'))
      .limit(1);

    if (existingTenant) {
      tenantId = existingTenant.id;
    } else {
      const [createdTenant] = await db
        .insert(tenants)
        .values({
          slug: 'default',
          name: 'Startup Preflight Global',
        })
        .returning();
      tenantId = createdTenant.id;
    }

    const [createdAdmin] = await db
      .insert(users)
      .values({
        tenantId,
        email: cleanEmail,
        name: 'Super Admin',
        passwordHash: hashPassword(rawPassword),
        emailVerified: true,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        adminInternalNotes: 'Master Super Admin account.',
      })
      .returning();

    const fullLimits = calculateAppSumoTierLimits(5);
    await db.insert(userEntitlements).values({
      userId: createdAdmin.id,
      planType: 'APPSUMO_LTD',
      stackedCodesCount: 5,
      maxStartupPlans: fullLimits.maxStartupPlans,
      maxSeatsPerPlan: fullLimits.maxSeatsPerPlan,
      monthlyAiCreditsLimit: fullLimits.monthlyAiCreditsLimit,
      aiCreditsUsedThisMonth: 0,
      whiteLabelExportEnabled: true,
      isVaultReadonly: false,
    });

    await setAdminSessionCookie({
      userId: createdAdmin.id,
      email: createdAdmin.email,
      sessionVersion: createdAdmin.sessionVersion ?? 1,
    });

    return {
      ok: true,
      adminEmail: createdAdmin.email,
    };
  } catch {
    const isDevOfflineAllowed =
      process.env.NODE_ENV === 'development' &&
      process.env.ALLOW_OFFLINE_DEV_AUTH === 'true';
    if (!isDevOfflineAllowed || !matchesMasterCredentials) {
      return {
        ok: false,
        error: 'Authentication service temporarily unavailable or invalid credentials.',
      };
    }

    await setAdminSessionCookie({
      userId: 'super-admin-local',
      email: cleanEmail,
    });

    return {
      ok: true,
      adminEmail: cleanEmail,
    };
  }
}

/**
 * Logs out of the Super Admin portal and clears the HTTP-only admin cookie.
 */
export async function logoutSuperAdminAction(): Promise<void> {
  await clearAdminSessionCookie();
}

/**
 * Computes the entitlement database fields for a chosen admin account preset.
 * 'LIFETIME_FULL' grants complete, unrestricted lifetime access (Modules A–G, 25 Plans, 5 Seats/Plan, 1500 AI credits, White-label & BYOK).
 */
function buildEntitlementValuesForPreset(preset: AccountPresetType) {
  switch (preset) {
    case 'LIFETIME_FULL': {
      const limits = calculateAppSumoTierLimits(5);
      return {
        planType: 'APPSUMO_LTD' as const,
        stackedCodesCount: 5,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: true,
        accessExpiresAt: null,
        isVaultReadonly: false,
      };
    }
    case 'APPSUMO_T1': {
      const limits = calculateAppSumoTierLimits(1);
      return {
        planType: 'APPSUMO_LTD' as const,
        stackedCodesCount: 1,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: limits.whiteLabelExportEnabled,
        accessExpiresAt: null,
        isVaultReadonly: false,
      };
    }
    case 'APPSUMO_T2': {
      const limits = calculateAppSumoTierLimits(2);
      return {
        planType: 'APPSUMO_LTD' as const,
        stackedCodesCount: 2,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: limits.whiteLabelExportEnabled,
        accessExpiresAt: null,
        isVaultReadonly: false,
      };
    }
    case 'SIX_MONTH_SOLO': {
      const limits = calculatePassLimits('SIX_MONTH_SOLO', 6);
      return {
        planType: 'SIX_MONTH_SOLO' as const,
        stackedCodesCount: 0,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: limits.whiteLabelExportEnabled,
        accessExpiresAt: limits.accessExpiresAt,
        isVaultReadonly: false,
      };
    }
    case 'SIX_MONTH_COFOUNDER': {
      const limits = calculatePassLimits('SIX_MONTH_COFOUNDER', 6);
      return {
        planType: 'SIX_MONTH_COFOUNDER' as const,
        stackedCodesCount: 0,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: limits.whiteLabelExportEnabled,
        accessExpiresAt: limits.accessExpiresAt,
        isVaultReadonly: false,
      };
    }
    case 'COHORT_PASS': {
      const limits = calculatePassLimits('COHORT_PASS', 6);
      return {
        planType: 'COHORT_PASS' as const,
        stackedCodesCount: 0,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: limits.whiteLabelExportEnabled,
        accessExpiresAt: limits.accessExpiresAt,
        isVaultReadonly: false,
      };
    }
    case 'FREE_HOOK':
    default: {
      const limits = calculatePassLimits('FREE_HOOK');
      return {
        planType: 'FREE_HOOK' as const,
        stackedCodesCount: 0,
        maxStartupPlans: limits.maxStartupPlans,
        maxSeatsPerPlan: limits.maxSeatsPerPlan,
        monthlyAiCreditsLimit: limits.monthlyAiCreditsLimit,
        whiteLabelExportEnabled: false,
        accessExpiresAt: null,
        isVaultReadonly: false,
      };
    }
  }
}

/**
 * Fetches all users, their entitlement tiers, startup plan counts, and redeemed vouchers.
 * Strictly requires an active Super Admin session.
 */
export async function listAdminUsersAction(): Promise<AdminDashboardResponse> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return {
      ok: false,
      authenticated: false,
      dbConnected: false,
      error: 'Super Admin authentication required.',
      users: [],
    };
  }

  try {
    await ensureDatabaseSchemaSynced();
    const allUsers = await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt));

    const allEntitlements = await db.select().from(userEntitlements);
    const allPlans = await db.select().from(startupPlans);
    const allVouchers = await db.select().from(vouchers);

    const entMap = new Map(allEntitlements.map((e) => [e.userId, e]));
    const freeDefaults = calculatePassLimits('FREE_HOOK');

    const records: AdminUserRecord[] = allUsers.map((u) => {
      const ent = entMap.get(u.id);
      const userPlans = allPlans.filter((p) => p.ownerUserId === u.id);
      const userVouchers = allVouchers.filter(
        (v) => v.redeemedByUserId === u.id
      );

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        suspensionReason: u.suspensionReason ?? null,
        adminInternalNotes: u.adminInternalNotes ?? null,
        lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
        deletedAt: u.deletedAt ? u.deletedAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
        plansCount: userPlans.length,
        planTitles: userPlans.map((p) => p.title),
        redeemedCodes: userVouchers.map((v) => v.code),
        entitlement: ent
          ? {
              planType: ent.planType,
              stackedCodesCount: ent.stackedCodesCount,
              maxStartupPlans: ent.maxStartupPlans,
              maxSeatsPerPlan: ent.maxSeatsPerPlan,
              monthlyAiCreditsLimit: ent.monthlyAiCreditsLimit,
              aiCreditsUsedThisMonth: ent.aiCreditsUsedThisMonth,
              whiteLabelExportEnabled: ent.whiteLabelExportEnabled,
              accessExpiresAt: ent.accessExpiresAt
                ? ent.accessExpiresAt.toISOString()
                : null,
              isVaultReadonly: ent.isVaultReadonly,
            }
          : {
              planType: 'FREE_HOOK',
              stackedCodesCount: 0,
              maxStartupPlans: freeDefaults.maxStartupPlans,
              maxSeatsPerPlan: freeDefaults.maxSeatsPerPlan,
              monthlyAiCreditsLimit: freeDefaults.monthlyAiCreditsLimit,
              aiCreditsUsedThisMonth: 0,
              whiteLabelExportEnabled: false,
              accessExpiresAt: null,
              isVaultReadonly: false,
            },
      };
    });

    return {
      ok: true,
      authenticated: true,
      adminEmail: adminSession.email,
      dbConnected: true,
      users: records,
    };
  } catch (err) {
    console.warn(
      '[SPF Admin] PostgreSQL unreachable; using local fallback:',
      err instanceof Error ? err.message : err
    );
    return {
      ok: true,
      authenticated: true,
      adminEmail: adminSession.email,
      dbConnected: false,
      users: [],
    };
  }
}

/**
 * Updates a user's account tier/entitlements (including 1-click "Grant Lifetime Full Access").
 */
export async function updateUserEntitlementPresetAction(input: {
  userId: string;
  preset: AccountPresetType;
}): Promise<{
  ok: boolean;
  dbConnected: boolean;
  error?: string;
  updatedEntitlement?: AdminUserRecord['entitlement'];
}> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized' };
  }

  const values = buildEntitlementValuesForPreset(input.preset);

  const formattedEntitlement: AdminUserRecord['entitlement'] = {
    planType: values.planType,
    stackedCodesCount: values.stackedCodesCount,
    maxStartupPlans: values.maxStartupPlans,
    maxSeatsPerPlan: values.maxSeatsPerPlan,
    monthlyAiCreditsLimit: values.monthlyAiCreditsLimit,
    aiCreditsUsedThisMonth: 0,
    whiteLabelExportEnabled: values.whiteLabelExportEnabled,
    accessExpiresAt: values.accessExpiresAt
      ? values.accessExpiresAt.toISOString()
      : null,
    isVaultReadonly: values.isVaultReadonly,
  };

  try {
    const existing = await db
      .select()
      .from(userEntitlements)
      .where(eq(userEntitlements.userId, input.userId))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(userEntitlements)
        .set({
          ...values,
          updatedAt: new Date(),
        })
        .where(eq(userEntitlements.userId, input.userId))
        .returning();

      formattedEntitlement.aiCreditsUsedThisMonth =
        updated.aiCreditsUsedThisMonth;
    } else {
      await db.insert(userEntitlements).values({
        userId: input.userId,
        ...values,
        aiCreditsUsedThisMonth: 0,
      });
    }

    await db
      .update(users)
      .set({ updatedAt: new Date() })
      .where(eq(users.id, input.userId));

    return {
      ok: true,
      dbConnected: true,
      updatedEntitlement: formattedEntitlement,
    };
  } catch (err) {
    console.warn(
      '[SPF Admin] DB unreachable during updateUserEntitlementPresetAction:',
      err instanceof Error ? err.message : err
    );
    return {
      ok: true,
      dbConnected: false,
      updatedEntitlement: formattedEntitlement,
    };
  }
}

/**
 * Resets a user's monthly AI credit consumption back to 0.
 */
export async function resetUserAiCreditsAction(input: {
  userId: string;
}): Promise<{ ok: boolean; dbConnected: boolean; error?: string }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized' };
  }

  try {
    await db
      .update(userEntitlements)
      .set({
        aiCreditsUsedThisMonth: 0,
        creditsResetAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userEntitlements.userId, input.userId));

    return { ok: true, dbConnected: true };
  } catch {
    return { ok: true, dbConnected: false };
  }
}

/**
 * Suspends or Reactivates a user account.
 */
export async function suspendOrReactivateUserAction(input: {
  userId: string;
  action: 'SUSPEND' | 'REACTIVATE';
  reason?: string;
}): Promise<{ ok: boolean; dbConnected: boolean; error?: string }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized' };
  }

  try {
    if (input.action === 'SUSPEND') {
      const cleanReason =
        input.reason?.trim() || 'Account suspended by administrator.';

      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            status: 'SUSPENDED',
            sessionVersion: sql`${users.sessionVersion} + 1`,
            suspensionReason: cleanReason,
            updatedAt: new Date(),
          })
          .where(eq(users.id, input.userId));

        const ownedPlans = await tx
          .select({ id: startupPlans.id })
          .from(startupPlans)
          .where(eq(startupPlans.ownerUserId, input.userId));

        if (ownedPlans.length > 0) {
          const planIds = ownedPlans.map((p) => p.id);
          await tx
            .update(validationSurveys)
            .set({ isActive: false })
            .where(inArray(validationSurveys.planId, planIds));
        }
      });
    } else {
      await db
        .update(users)
        .set({
          status: 'ACTIVE',
          suspensionReason: null,
          deletedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, input.userId));
    }

    return { ok: true, dbConnected: true };
  } catch {
    return { ok: true, dbConnected: false };
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

/**
 * Soft-deletes (moves to Trash with 30-day recovery window) or restores a user account.
 */
export async function softDeleteOrRestoreUserAction(input: {
  userId: string;
  action: 'SOFT_DELETE' | 'RESTORE';
}): Promise<{ ok: boolean; dbConnected: boolean; error?: string }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized: Super Admin session required.' };
  }

  // Non-UUID mock/demo users are handled in local fallback mode
  if (!isValidUuid(input.userId)) {
    return { ok: true, dbConnected: false };
  }

  try {
    if (input.action === 'SOFT_DELETE') {
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            status: 'SOFT_DELETED',
            sessionVersion: sql`${users.sessionVersion} + 1`,
            deletedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, input.userId));

        const ownedPlans = await tx
          .select({ id: startupPlans.id })
          .from(startupPlans)
          .where(eq(startupPlans.ownerUserId, input.userId));

        if (ownedPlans.length > 0) {
          const planIds = ownedPlans.map((p) => p.id);
          await tx
            .update(validationSurveys)
            .set({ isActive: false })
            .where(inArray(validationSurveys.planId, planIds));
        }
      });
    } else {
      await db
        .update(users)
        .set({
          status: 'ACTIVE',
          deletedAt: null,
          suspensionReason: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, input.userId));
    }

    return { ok: true, dbConnected: true };
  } catch (err) {
    return {
      ok: true,
      dbConnected: false,
      error: err instanceof Error ? err.message : 'Database operation failed.',
    };
  }
}

/**
 * Permanently deletes a user account and cascades deletion across their entitlements, startup plans, and module data.
 */
export async function permanentlyDeleteUserAction(input: {
  userId: string;
}): Promise<{ ok: boolean; dbConnected: boolean; error?: string }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized: Super Admin session required.' };
  }

  // Guard against deleting oneself
  if (adminSession.userId && adminSession.userId === input.userId) {
    return {
      ok: false,
      dbConnected: true,
      error: 'You cannot delete your own active Super Admin account.',
    };
  }

  // Non-UUID mock/demo users (handled on frontend and local session storage)
  if (!isValidUuid(input.userId)) {
    return { ok: true, dbConnected: false };
  }

  try {
    // Also protect against deleting the logged-in super admin by email
    const [targetUser] = await db
      .select({ email: users.email, role: users.role })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    if (
      targetUser &&
      adminSession.email &&
      targetUser.email.toLowerCase() === adminSession.email.toLowerCase()
    ) {
      return {
        ok: false,
        dbConnected: true,
        error: 'You cannot delete your own active Super Admin account.',
      };
    }

    await ensureDatabaseSchemaSynced();

    await db.transaction(async (tx) => {
      // Step 1: Explicitly cascade delete all plans owned by this user
      const ownedPlans = await tx
        .select({ id: startupPlans.id })
        .from(startupPlans)
        .where(eq(startupPlans.ownerUserId, input.userId));

      if (ownedPlans.length > 0) {
        const planIds = ownedPlans.map((p) => p.id);

        // 1a: Delete survey boost orders & quote RFPs/responses tied to these plans
        await tx
          .delete(surveyBoostOrders)
          .where(inArray(surveyBoostOrders.planId, planIds));

        const rfpRows = await tx
          .select({ id: quoteRfpRequests.id })
          .from(quoteRfpRequests)
          .where(inArray(quoteRfpRequests.planId, planIds));
        if (rfpRows.length > 0) {
          await tx
            .delete(quotePartnerResponses)
            .where(
              inArray(
                quotePartnerResponses.rfpId,
                rfpRows.map((r) => r.id)
              )
            );
          await tx
            .delete(quoteRfpRequests)
            .where(inArray(quoteRfpRequests.planId, planIds));
        }

        // 1b: Find and delete survey responses, then surveys
        const surveys = await tx
          .select({ id: validationSurveys.id })
          .from(validationSurveys)
          .where(inArray(validationSurveys.planId, planIds));

        if (surveys.length > 0) {
          const surveyIds = surveys.map((s) => s.id);
          await tx
            .delete(surveyResponses)
            .where(inArray(surveyResponses.surveyId, surveyIds));
          await tx
            .delete(validationSurveys)
            .where(inArray(validationSurveys.id, surveyIds));
        }

        // 1c: Delete open questions, module data, and collaborators on these plans
        await tx
          .delete(openQuestionsParkingLot)
          .where(inArray(openQuestionsParkingLot.planId, planIds));
        await tx
          .delete(planModulesData)
          .where(inArray(planModulesData.planId, planIds));
        await tx
          .delete(planCollaborators)
          .where(inArray(planCollaborators.planId, planIds));

        // 1d: Unlink AI usage logs referencing these plans
        await tx
          .update(aiUsageLogs)
          .set({ planId: null })
          .where(inArray(aiUsageLogs.planId, planIds));

        // 1e: Delete the startup plans
        await tx
          .delete(startupPlans)
          .where(inArray(startupPlans.id, planIds));
      }

      // Step 2: Delete any remaining boost orders or quote RFPs created by this user on external plans
      await tx
        .delete(surveyBoostOrders)
        .where(eq(surveyBoostOrders.userId, input.userId));
      await tx
        .delete(quoteRfpRequests)
        .where(eq(quoteRfpRequests.founderUserId, input.userId));

      // Step 3: Delete collaborator entries for this user on any external plans & unlink cohort staff
      await tx
        .delete(planCollaborators)
        .where(eq(planCollaborators.userId, input.userId));
      await tx
        .update(cohortStaff)
        .set({ userId: null })
        .where(eq(cohortStaff.userId, input.userId));

      // Step 4: Unlink vouchers redeemed by this user
      await tx
        .update(vouchers)
        .set({ redeemedByUserId: null })
        .where(eq(vouchers.redeemedByUserId, input.userId));

      // Step 5: Unlink AI usage logs created by this user
      await tx
        .update(aiUsageLogs)
        .set({ userId: null })
        .where(eq(aiUsageLogs.userId, input.userId));

      // Step 6: Delete user entitlements
      await tx
        .delete(userEntitlements)
        .where(eq(userEntitlements.userId, input.userId));

      // Step 7: Finally delete the user row from PostgreSQL
      await tx.delete(users).where(eq(users.id, input.userId));
    });

    return { ok: true, dbConnected: true };
  } catch (err) {
    console.error('[Admin] Error deleting user:', err);
    return {
      ok: false,
      dbConnected: false,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to permanently delete user from database.',
    };
  }
}

/**
 * Updates internal admin notes and/or user role (FOUNDER, MENTOR, TENANT_ADMIN, SUPER_ADMIN).
 */
export async function updateAdminUserNotesAndRoleAction(input: {
  userId: string;
  adminInternalNotes: string;
  role: UserRoleType;
}): Promise<{ ok: boolean; dbConnected: boolean; error?: string }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, error: 'Unauthorized' };
  }

  try {
    await db
      .update(users)
      .set({
        adminInternalNotes: input.adminInternalNotes.trim() || null,
        role: input.role,
        updatedAt: new Date(),
      })
      .where(eq(users.id, input.userId));

    return { ok: true, dbConnected: true };
  } catch {
    return { ok: true, dbConnected: false };
  }
}

// ==========================================
// EARLY-ACCESS WAITLIST LEADS (PUBLIC CAPTURE & ADMIN VIEW)
// ==========================================

export interface EarlyAccessLeadRecord {
  id: string;
  email: string;
  jurisdictionCode: string;
  customJurisdictionText: string | null;
  source: string;
  status: 'PENDING' | 'INVITED';
  createdAt: string;
}

const globalForWaitlist = globalThis as unknown as {
  bmuWaitlistFallback?: EarlyAccessLeadRecord[];
  bmuWaitlistTableInitialized?: boolean;
};

function getInMemoryWaitlistFallback(): EarlyAccessLeadRecord[] {
  if (!globalForWaitlist.bmuWaitlistFallback) {
    globalForWaitlist.bmuWaitlistFallback = [];
  }
  return globalForWaitlist.bmuWaitlistFallback;
}

async function ensureEarlyAccessWaitlistTable(): Promise<void> {
  if (globalForWaitlist.bmuWaitlistTableInitialized) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS early_access_waitlist (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text NOT NULL UNIQUE,
      jurisdiction_code text NOT NULL DEFAULT 'IE',
      custom_jurisdiction_text text,
      source text NOT NULL DEFAULT 'LANDING_HERO',
      status text NOT NULL DEFAULT 'PENDING',
      created_at timestamp NOT NULL DEFAULT now()
    );
  `);
  globalForWaitlist.bmuWaitlistTableInitialized = true;
}

/**
 * Public Server Action for the Landing Page Early-Access Waitlist form.
 * Enforces rate limiting, sanitizes inputs, and saves the lead to PostgreSQL (with local fallback).
 */
export async function submitEarlyAccessWaitlistAction(input: {
  email: string;
  jurisdictionCode: string;
  customJurisdictionText?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  lead?: EarlyAccessLeadRecord;
}> {
  const cleanEmail = (input.email || '').trim().toLowerCase().slice(0, 180);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      error: 'Please enter a valid email address.',
    };
  }

  const clientIp = await getTrustedClientIp();
  const ipRateLimit = checkRateLimit(
    `waitlist:submit:ip:${clientIp}`,
    10,
    10 * 60_000
  );
  const rateLimit = checkRateLimit(
    `waitlist:submit:${cleanEmail}`,
    5,
    10 * 60_000
  );
  if (!rateLimit.allowed || !ipRateLimit.allowed) {
    return {
      ok: false,
      error: `Too many requests. Please wait ${Math.max(rateLimit.retryAfterSeconds, ipRateLimit.retryAfterSeconds)} seconds.`,
    };
  }

  const allowedJurisdictions = new Set([
    'IE',
    'GB',
    'EU',
    'US',
    'AU_CA',
    'OTHER',
  ]);
  const cleanJurisdiction = allowedJurisdictions.has(input.jurisdictionCode)
    ? input.jurisdictionCode
    : 'IE';
  const cleanCustomText =
    cleanJurisdiction === 'OTHER' && input.customJurisdictionText
      ? input.customJurisdictionText.trim().slice(0, 120) || null
      : null;

  const fallbackRecord: EarlyAccessLeadRecord = {
    id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: cleanEmail,
    jurisdictionCode: cleanJurisdiction,
    customJurisdictionText: cleanCustomText,
    source: 'LANDING_HERO',
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };

  // Always mirror in server memory so local dev works even if Docker Postgres is stopped
  const memoryList = getInMemoryWaitlistFallback();
  const existingIdx = memoryList.findIndex((item) => item.email === cleanEmail);
  if (existingIdx >= 0) {
    memoryList[existingIdx] = {
      ...memoryList[existingIdx],
      jurisdictionCode: cleanJurisdiction,
      customJurisdictionText: cleanCustomText,
    };
  } else {
    memoryList.unshift(fallbackRecord);
  }

  try {
    await ensureEarlyAccessWaitlistTable();

    const [existing] = await db
      .select()
      .from(earlyAccessWaitlist)
      .where(eq(earlyAccessWaitlist.email, cleanEmail))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(earlyAccessWaitlist)
        .set({
          jurisdictionCode: cleanJurisdiction,
          customJurisdictionText: cleanCustomText,
        })
        .where(eq(earlyAccessWaitlist.id, existing.id))
        .returning();

      return {
        ok: true,
        lead: {
          id: updated.id,
          email: updated.email,
          jurisdictionCode: updated.jurisdictionCode,
          customJurisdictionText: updated.customJurisdictionText ?? null,
          source: updated.source,
          status: updated.status === 'INVITED' ? 'INVITED' : 'PENDING',
          createdAt: updated.createdAt.toISOString(),
        },
      };
    }

    const [inserted] = await db
      .insert(earlyAccessWaitlist)
      .values({
        email: cleanEmail,
        jurisdictionCode: cleanJurisdiction,
        customJurisdictionText: cleanCustomText,
        source: 'LANDING_HERO',
        status: 'PENDING',
      })
      .returning();

    return {
      ok: true,
      lead: {
        id: inserted.id,
        email: inserted.email,
        jurisdictionCode: inserted.jurisdictionCode,
        customJurisdictionText: inserted.customJurisdictionText ?? null,
        source: inserted.source,
        status: inserted.status === 'INVITED' ? 'INVITED' : 'PENDING',
        createdAt: inserted.createdAt.toISOString(),
      },
    };
  } catch {
    return {
      ok: true,
      lead: fallbackRecord,
    };
  }
}

/**
 * Super Admin action to list all Early-Access Waitlist leads.
 */
export async function listEarlyAccessWaitlistAction(): Promise<{
  ok: boolean;
  dbConnected: boolean;
  leads: EarlyAccessLeadRecord[];
}> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, leads: [] };
  }

  try {
    await ensureEarlyAccessWaitlistTable();
    const rows = await db
      .select()
      .from(earlyAccessWaitlist)
      .orderBy(desc(earlyAccessWaitlist.createdAt));

    return {
      ok: true,
      dbConnected: true,
      leads: rows.map((r) => ({
        id: r.id,
        email: r.email,
        jurisdictionCode: r.jurisdictionCode,
        customJurisdictionText: r.customJurisdictionText ?? null,
        source: r.source,
        status: r.status === 'INVITED' ? 'INVITED' : 'PENDING',
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return {
      ok: true,
      dbConnected: false,
      leads: getInMemoryWaitlistFallback(),
    };
  }
}

/**
 * Super Admin action to toggle a waitlist lead's status between PENDING and INVITED.
 */
export async function updateEarlyAccessLeadStatusAction(input: {
  id: string;
  status: 'PENDING' | 'INVITED';
}): Promise<{ ok: boolean }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false };
  }

  const memoryList = getInMemoryWaitlistFallback();
  const memItem = memoryList.find((item) => item.id === input.id);
  if (memItem) {
    memItem.status = input.status;
  }

  try {
    await ensureEarlyAccessWaitlistTable();
    await db
      .update(earlyAccessWaitlist)
      .set({ status: input.status })
      .where(eq(earlyAccessWaitlist.id, input.id));
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/**
 * Super Admin action to remove a lead from the Early-Access Waitlist.
 */
export async function deleteEarlyAccessLeadAction(input: {
  id: string;
}): Promise<{ ok: boolean }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false };
  }

  const memoryList = getInMemoryWaitlistFallback();
  const idx = memoryList.findIndex((item) => item.id === input.id);
  if (idx >= 0) {
    memoryList.splice(idx, 1);
  }

  try {
    await ensureEarlyAccessWaitlistTable();
    await db
      .delete(earlyAccessWaitlist)
      .where(eq(earlyAccessWaitlist.id, input.id));
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

// ==========================================
// ADMIN SUPPORT & BUG TRACKER (QA LOGS + PHASE 2 USER SUPPORT)
// ==========================================

const globalForSupportTracker = globalThis as unknown as {
  bmuSupportTicketsFallback?: SupportTicketRecord[];
  bmuSupportTicketsTableInitialized?: boolean;
};

function getInMemorySupportTicketsFallback(): SupportTicketRecord[] {
  if (!globalForSupportTracker.bmuSupportTicketsFallback) {
    globalForSupportTracker.bmuSupportTicketsFallback = [];
  }
  return globalForSupportTracker.bmuSupportTicketsFallback;
}

async function ensureSupportTicketsTable(): Promise<void> {
  if (globalForSupportTracker.bmuSupportTicketsTableInitialized) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      source text NOT NULL DEFAULT 'ADMIN_TRACKER',
      ticket_type text NOT NULL DEFAULT 'BUG',
      custom_type_text text,
      priority text NOT NULL DEFAULT 'MEDIUM',
      status text NOT NULL DEFAULT 'OPEN',
      module_scope text NOT NULL DEFAULT 'GLOBAL',
      step_context text,
      page_url text,
      plan_id text,
      plan_title text,
      reporter_email text,
      reporter_name text,
      user_plan_type text,
      title text NOT NULL,
      description text NOT NULL,
      expected_behavior text,
      admin_notes text,
      device_info text,
      device_metadata_json jsonb DEFAULT '{}'::jsonb,
      created_at timestamp NOT NULL DEFAULT now(),
      updated_at timestamp NOT NULL DEFAULT now()
    );
    ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS device_info text;
    ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS reporter_name text;
    ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS user_plan_type text;
    ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS device_metadata_json jsonb DEFAULT '{}'::jsonb;
  `);
  globalForSupportTracker.bmuSupportTicketsTableInitialized = true;
}

function mapSupportTicketRow(
  r: typeof supportTickets.$inferSelect
): SupportTicketRecord {
  return {
    id: r.id,
    source: (r.source as SupportTicketSource) || 'ADMIN_TRACKER',
    ticketType: (r.ticketType as SupportTicketType) || 'BUG',
    customTypeText: r.customTypeText ?? null,
    priority: (r.priority as SupportTicketPriority) || 'MEDIUM',
    status: (r.status as SupportTicketStatus) || 'OPEN',
    moduleScope: (r.moduleScope as SupportModuleScope) || 'GLOBAL',
    stepContext: r.stepContext ?? null,
    pageUrl: r.pageUrl ?? null,
    planId: r.planId ?? null,
    planTitle: r.planTitle ?? null,
    reporterEmail: r.reporterEmail ?? null,
    reporterName: r.reporterName ?? null,
    userPlanType: r.userPlanType ?? null,
    title: r.title,
    description: r.description,
    expectedBehavior: r.expectedBehavior ?? null,
    adminNotes: r.adminNotes ?? null,
    deviceInfo: r.deviceInfo ?? null,
    deviceMetadataJson: (r.deviceMetadataJson as Record<string, unknown>) ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * Lists all Support & Bug Tracker tickets for the Super Admin panel.
 */
export async function listSupportTicketsAction(): Promise<{
  ok: boolean;
  dbConnected: boolean;
  tickets: SupportTicketRecord[];
}> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false, dbConnected: false, tickets: [] };
  }

  try {
    await ensureSupportTicketsTable();
    const rows = await db
      .select()
      .from(supportTickets)
      .orderBy(desc(supportTickets.createdAt));

    return {
      ok: true,
      dbConnected: true,
      tickets: rows.map(mapSupportTicketRow),
    };
  } catch {
    return {
      ok: true,
      dbConnected: false,
      tickets: getInMemorySupportTicketsFallback(),
    };
  }
}

/**
 * Creates a new Support / Bug / Improvement ticket.
 * Allowed for Super Admins in production, and also allowed locally in development
 * so the in-workspace Quick-Capture button can log issues while testing without switching tabs.
 */
export async function createSupportTicketAction(input: {
  source?: SupportTicketSource;
  ticketType: SupportTicketType;
  customTypeText?: string | null;
  priority: SupportTicketPriority;
  moduleScope: SupportModuleScope;
  stepContext?: string | null;
  pageUrl?: string | null;
  planId?: string | null;
  planTitle?: string | null;
  reporterEmail?: string | null;
  title: string;
  description: string;
  expectedBehavior?: string | null;
  adminNotes?: string | null;
}): Promise<{
  ok: boolean;
  error?: string;
  ticket?: SupportTicketRecord;
}> {
  const adminSession = await requireSuperAdminSession();
  const isLocalDev = process.env.NODE_ENV !== 'production';

  if (!adminSession && !isLocalDev) {
    return {
      ok: false,
      error: 'Unauthorized: Super Admin session required.',
    };
  }

  const cleanTitle = (input.title || '').trim().slice(0, 220);
  const cleanDescription = (input.description || '').trim().slice(0, 4000);
  if (!cleanTitle) {
    return { ok: false, error: 'Please enter a short title for this issue.' };
  }
  if (!cleanDescription) {
    return { ok: false, error: 'Please describe the bug or improvement.' };
  }

  const nowIso = new Date().toISOString();
  const cleanTicket: SupportTicketRecord = {
    id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: input.source || 'ADMIN_TRACKER',
    ticketType: input.ticketType || 'BUG',
    customTypeText:
      input.ticketType === 'OTHER' && input.customTypeText
        ? input.customTypeText.trim().slice(0, 120) || null
        : null,
    priority: input.priority || 'MEDIUM',
    status: 'OPEN',
    moduleScope: input.moduleScope || 'GLOBAL',
    stepContext: input.stepContext
      ? input.stepContext.trim().slice(0, 140) || null
      : null,
    pageUrl: input.pageUrl ? input.pageUrl.trim().slice(0, 300) || null : null,
    planId: input.planId ? input.planId.trim().slice(0, 120) || null : null,
    planTitle: input.planTitle
      ? input.planTitle.trim().slice(0, 180) || null
      : null,
    reporterEmail:
      (input.reporterEmail || adminSession?.email || 'local-admin@startuppreflight.com')
        .trim()
        .slice(0, 180),
    title: cleanTitle,
    description: cleanDescription,
    expectedBehavior: input.expectedBehavior
      ? input.expectedBehavior.trim().slice(0, 2000) || null
      : null,
    adminNotes: input.adminNotes
      ? input.adminNotes.trim().slice(0, 2000) || null
      : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const memoryList = getInMemorySupportTicketsFallback();
  memoryList.unshift(cleanTicket);

  try {
    await ensureSupportTicketsTable();
    const [inserted] = await db
      .insert(supportTickets)
      .values({
        source: cleanTicket.source,
        ticketType: cleanTicket.ticketType,
        customTypeText: cleanTicket.customTypeText,
        priority: cleanTicket.priority,
        status: cleanTicket.status,
        moduleScope: cleanTicket.moduleScope,
        stepContext: cleanTicket.stepContext,
        pageUrl: cleanTicket.pageUrl,
        planId: cleanTicket.planId,
        planTitle: cleanTicket.planTitle,
        reporterEmail: cleanTicket.reporterEmail,
        title: cleanTicket.title,
        description: cleanTicket.description,
        expectedBehavior: cleanTicket.expectedBehavior,
        adminNotes: cleanTicket.adminNotes,
      })
      .returning();

    const mapped = mapSupportTicketRow(inserted);
    // Keep fallback ID synced with DB UUID
    memoryList[0] = mapped;

    return {
      ok: true,
      ticket: mapped,
    };
  } catch {
    return {
      ok: true,
      ticket: cleanTicket,
    };
  }
}

/**
 * Updates an existing Support / Bug Tracker ticket (status, priority, notes, or details).
 */
export async function updateSupportTicketAction(input: {
  id: string;
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  ticketType?: SupportTicketType;
  customTypeText?: string | null;
  moduleScope?: SupportModuleScope;
  stepContext?: string | null;
  title?: string;
  description?: string;
  expectedBehavior?: string | null;
  adminNotes?: string | null;
}): Promise<{
  ok: boolean;
  ticket?: SupportTicketRecord;
}> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false };
  }

  const now = new Date();
  const memoryList = getInMemorySupportTicketsFallback();
  const memIdx = memoryList.findIndex((t) => t.id === input.id);
  if (memIdx >= 0) {
    const prev = memoryList[memIdx];
    memoryList[memIdx] = {
      ...prev,
      status: input.status ?? prev.status,
      priority: input.priority ?? prev.priority,
      ticketType: input.ticketType ?? prev.ticketType,
      customTypeText:
        input.customTypeText !== undefined
          ? input.customTypeText
          : prev.customTypeText,
      moduleScope: input.moduleScope ?? prev.moduleScope,
      stepContext:
        input.stepContext !== undefined ? input.stepContext : prev.stepContext,
      title: input.title !== undefined ? input.title.trim() : prev.title,
      description:
        input.description !== undefined
          ? input.description.trim()
          : prev.description,
      expectedBehavior:
        input.expectedBehavior !== undefined
          ? input.expectedBehavior
          : prev.expectedBehavior,
      adminNotes:
        input.adminNotes !== undefined ? input.adminNotes : prev.adminNotes,
      updatedAt: now.toISOString(),
    };
  }

  try {
    await ensureSupportTicketsTable();
    const updatePayload: Partial<typeof supportTickets.$inferInsert> = {
      updatedAt: now,
    };
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.priority !== undefined) updatePayload.priority = input.priority;
    if (input.ticketType !== undefined)
      updatePayload.ticketType = input.ticketType;
    if (input.customTypeText !== undefined)
      updatePayload.customTypeText = input.customTypeText;
    if (input.moduleScope !== undefined)
      updatePayload.moduleScope = input.moduleScope;
    if (input.stepContext !== undefined)
      updatePayload.stepContext = input.stepContext;
    if (input.title !== undefined) updatePayload.title = input.title.trim();
    if (input.description !== undefined)
      updatePayload.description = input.description.trim();
    if (input.expectedBehavior !== undefined)
      updatePayload.expectedBehavior = input.expectedBehavior;
    if (input.adminNotes !== undefined)
      updatePayload.adminNotes = input.adminNotes;

    const [updated] = await db
      .update(supportTickets)
      .set(updatePayload)
      .where(eq(supportTickets.id, input.id))
      .returning();

    if (updated) {
      return { ok: true, ticket: mapSupportTicketRow(updated) };
    }
    return {
      ok: true,
      ticket: memIdx >= 0 ? memoryList[memIdx] : undefined,
    };
  } catch {
    return {
      ok: true,
      ticket: memIdx >= 0 ? memoryList[memIdx] : undefined,
    };
  }
}

/**
 * Deletes a Support / Bug Tracker ticket permanently.
 */
export async function deleteSupportTicketAction(input: {
  id: string;
}): Promise<{ ok: boolean }> {
  const adminSession = await requireSuperAdminSession();
  if (!adminSession) {
    return { ok: false };
  }

  const memoryList = getInMemorySupportTicketsFallback();
  const idx = memoryList.findIndex((t) => t.id === input.id);
  if (idx >= 0) {
    memoryList.splice(idx, 1);
  }

  try {
    await ensureSupportTicketsTable();
    await db.delete(supportTickets).where(eq(supportTickets.id, input.id));
    return { ok: true };
  } catch {
    return { ok: true };
  }
}
