'use server';

import { eq, and, sql, desc } from 'drizzle-orm';
import {
  db,
  ensureDatabaseSchemaSynced,
  cohorts,
  cohortStaff,
  users,
  userEntitlements,
  emailLogs,
} from '@/db';
import {
  hashPassword,
  verifyPassword,
  setServerSessionCookie,
  getVerifiedActiveFounderFromCookie,
  requireVerifiedSuperAdminSession,
  createCohortStaffInviteToken,
  verifyCohortStaffInviteToken,
  ensureDefaultTenantId,
  checkRateLimit,
  getTrustedClientIp,
} from '@/lib/auth/server-auth';
import { resend, EMAIL_DEFAULTS } from '@/lib/email/resend';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CohortPublicBrand {
  id: string;
  name: string;
  organizationName: string;
  partnerLogoUrl: string | null;
  intakeType: 'FIXED_BATCH' | 'ROLLING';
  inviteCode?: string;
}

export interface StaffAuthResult {
  ok: boolean;
  error?: string;
  cohort?: CohortPublicBrand;
  staff?: {
    id: string;
    email: string;
    name: string | null;
    role: 'DIRECTOR' | 'MENTOR';
  };
  inviteUrl?: string;
}

/**
 * 1. Fetch Cohort for Accelerator Login (By UUID or Invite Code)
 */
export async function getCohortForAcceleratorLoginAction(
  cohortIdOrCode: string
): Promise<{
  ok: boolean;
  error?: string;
  cohort?: CohortPublicBrand;
}> {
  try {
    await ensureDatabaseSchemaSynced();
    const cleanInput = (cohortIdOrCode || '').trim();
    if (!cleanInput) {
      return { ok: false, error: 'Cohort identifier is required.' };
    }

    let foundCohort: any = null;
    if (UUID_REGEX.test(cleanInput)) {
      const [res] = await db
        .select()
        .from(cohorts)
        .where(eq(cohorts.id, cleanInput))
        .limit(1);
      foundCohort = res;
    }

    if (!foundCohort) {
      const cleanAlpha = cleanInput.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const [res] = await db
        .select()
        .from(cohorts)
        .where(
          sql`UPPER(${cohorts.inviteCode}) = ${cleanInput.toUpperCase()} OR UPPER(REPLACE(${cohorts.inviteCode}, '-', '')) = ${cleanAlpha}`
        )
        .limit(1);
      foundCohort = res;
    }

    // Demo Mode handling
    if (!foundCohort && cleanInput.toLowerCase() === 'demo') {
      return {
        ok: true,
        cohort: {
          id: 'demo-cohort-novaucd',
          name: 'NovaUCD & Tangent Venture Batch 2027',
          organizationName: 'NovaUCD & Trinity Tangent',
          partnerLogoUrl: null,
          intakeType: 'FIXED_BATCH',
        },
      };
    }

    if (!foundCohort) {
      return {
        ok: false,
        error: `Could not find an institutional cohort matching "${cleanInput}".`,
      };
    }

    return {
      ok: true,
      cohort: {
        id: foundCohort.id,
        name: foundCohort.name,
        organizationName: foundCohort.organizationName,
        partnerLogoUrl: foundCohort.partnerLogoUrl,
        intakeType: foundCohort.intakeType,
      },
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error getting cohort brand:', err);
    return { ok: false, error: 'Failed to retrieve cohort information.' };
  }
}

/**
 * 2. Verify Staff Invite Token
 */
export async function verifyStaffInviteTokenAction(
  token: string,
  cohortIdOrCode: string
): Promise<StaffAuthResult> {
  try {
    await ensureDatabaseSchemaSynced();

    const decoded = verifyCohortStaffInviteToken(token);
    if (!decoded) {
      return {
        ok: false,
        error: 'This invitation or magic link is invalid or has expired. Please request a new one.',
      };
    }

    const cohortRes = await getCohortForAcceleratorLoginAction(cohortIdOrCode);
    if (!cohortRes.ok || !cohortRes.cohort) {
      return { ok: false, error: 'Associated cohort could not be found.' };
    }

    // Ensure token cohort matches resolved cohort
    if (decoded.cohortId !== cohortRes.cohort.id) {
      return {
        ok: false,
        error: 'This invitation token does not match the active cohort program.',
      };
    }

    // Verify staff record in cohort_staff
    const [staff] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, cohortRes.cohort.id),
          sql`LOWER(${cohortStaff.email}) = ${decoded.email.toLowerCase()}`
        )
      )
      .limit(1);

    if (!staff) {
      return {
        ok: false,
        error: 'Staff member assignment could not be verified in this cohort.',
      };
    }

    return {
      ok: true,
      cohort: cohortRes.cohort,
      staff: {
        id: staff.id,
        email: staff.email,
        name: staff.name,
        role: staff.role as 'DIRECTOR' | 'MENTOR',
      },
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error verifying staff invite token:', err);
    return { ok: false, error: 'Verification failed. Please try again.' };
  }
}

/**
 * 3. Activate Staff Account with Password (from Magic Link)
 */
export async function activateStaffAccountWithPasswordAction(input: {
  token: string;
  cohortIdOrCode: string;
  password: string;
}): Promise<{
  ok: boolean;
  error?: string;
  cohortId?: string;
}> {
  try {
    if (!input.password || input.password.length < 8) {
      return {
        ok: false,
        error: 'Password must be at least 8 characters long.',
      };
    }

    const verified = await verifyStaffInviteTokenAction(
      input.token,
      input.cohortIdOrCode
    );
    if (!verified.ok || !verified.staff || !verified.cohort) {
      return {
        ok: false,
        error: verified.error || 'Invalid or expired invitation.',
      };
    }

    const staff = verified.staff;
    const cohort = verified.cohort;
    const cleanEmail = staff.email.trim().toLowerCase();
    const cleanPasswordHash = hashPassword(input.password);

    await ensureDatabaseSchemaSynced();
    const tenantId = await ensureDefaultTenantId();

    // Check if user already exists in users table
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    let finalUserId: string;
    let finalSessionVersion = 1;

    if (existingUser) {
      if (existingUser.role === 'SUPER_ADMIN') {
        return {
          ok: false,
          error:
            'Platform administrator accounts cannot be modified via cohort staff activation links. Please sign in directly.',
        };
      }
      if (existingUser.status !== 'ACTIVE' || existingUser.deletedAt) {
        return {
          ok: false,
          error: 'This account is suspended or inactive. Please contact support.',
        };
      }
      if (existingUser.emailVerified && existingUser.passwordHash) {
        return {
          ok: false,
          error:
            'An account with this email already exists. Please sign in using your existing password or Google account to access this cohort portal.',
        };
      }

      finalUserId = existingUser.id;
      const [updatedUser] = await db
        .update(users)
        .set({
          passwordHash: cleanPasswordHash,
          emailVerified: true,
          cohortId: existingUser.cohortId || cohort.id,
          role: 'MENTOR',
          sessionVersion: sql`${users.sessionVersion} + 1`,
          lastActiveAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingUser.id))
        .returning({ sessionVersion: users.sessionVersion });
      finalSessionVersion =
        updatedUser?.sessionVersion ?? (existingUser.sessionVersion ?? 1) + 1;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          tenantId,
          cohortId: cohort.id,
          email: cleanEmail,
          name: staff.name || 'Cohort Staff',
          passwordHash: cleanPasswordHash,
          emailVerified: true,
          role: 'MENTOR',
          status: 'ACTIVE',
          sessionVersion: 1,
          founderProfileJson: {
            termsAcceptedAt: new Date().toISOString(),
            termsVersion: '2026-04',
          },
        })
        .returning({ id: users.id, sessionVersion: users.sessionVersion });

      finalUserId = created.id;
      finalSessionVersion = created.sessionVersion ?? 1;

      // Also ensure baseline entitlement row so they can navigate seamlessly
      try {
        await db.insert(userEntitlements).values({
          userId: finalUserId,
          planType: 'COHORT_PASS',
          maxStartupPlans: 10,
          maxSeatsPerPlan: 5,
        });
      } catch (entErr) {
        console.warn('[CohortStaffAuth] Entitlement upsert non-fatal:', entErr);
      }
    }

    // Link user to cohort_staff record
    await db
      .update(cohortStaff)
      .set({ userId: finalUserId })
      .where(eq(cohortStaff.id, staff.id));

    // Sign in the staff member
    await setServerSessionCookie({
      userId: finalUserId,
      email: cleanEmail,
      sessionVersion: finalSessionVersion,
    });

    return {
      ok: true,
      cohortId: cohort.id,
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error activating staff account:', err);
    return {
      ok: false,
      error: 'Failed to activate staff account. Please try again.',
    };
  }
}

/**
 * 4. Login Cohort Staff with Password (for returning visits)
 */
export async function loginCohortStaffWithPasswordAction(input: {
  cohortIdOrCode: string;
  email: string;
  password: string;
}): Promise<{
  ok: boolean;
  error?: string;
  cohortId?: string;
}> {
  try {
    const cleanEmail = (input.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!input.password) {
      return { ok: false, error: 'Please enter your password.' };
    }

    const clientIp = await getTrustedClientIp();
    const ipRateLimit = checkRateLimit(
      `auth:staff-login-ip:${clientIp}`,
      20,
      10 * 60_000
    );
    if (!ipRateLimit.allowed) {
      return {
        ok: false,
        error: `Too many sign-in attempts. Please wait ${ipRateLimit.retryAfterSeconds} seconds.`,
      };
    }
    const rateLimit = checkRateLimit(
      `auth:staff-login:${cleanEmail}`,
      8,
      10 * 60_000
    );
    if (!rateLimit.allowed) {
      return {
        ok: false,
        error: `Too many sign-in attempts. Please wait ${rateLimit.retryAfterSeconds} seconds.`,
      };
    }

    const cohortRes = await getCohortForAcceleratorLoginAction(
      input.cohortIdOrCode
    );
    if (!cohortRes.ok || !cohortRes.cohort) {
      return { ok: false, error: 'Cohort could not be resolved.' };
    }

    const cohort = cohortRes.cohort;

    // Check if email is in cohort_staff for this cohort
    const [staff] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, cohort.id),
          sql`LOWER(${cohortStaff.email}) = ${cleanEmail}`
        )
      )
      .limit(1);

    if (!staff) {
      return {
        ok: false,
        error: `The email "${cleanEmail}" is not registered as an authorized director or mentor for ${cohort.name}. Please contact your program administrator.`,
      };
    }

    // Check user record
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (!user || !user.passwordHash) {
      return {
        ok: false,
        error:
          'Your account has not set a password yet. Please use the activation link sent to your email or request a new one.',
      };
    }

    if (user.status !== 'ACTIVE' || user.deletedAt) {
      return {
        ok: false,
        error: 'This account has been suspended. Please contact support.',
      };
    }

    if (!user.emailVerified && staff.userId !== user.id) {
      return {
        ok: false,
        error:
          'Please verify your email via your staff invitation link or Google Sign-In before accessing this cohort portal.',
      };
    }

    const isValidPassword = verifyPassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      return {
        ok: false,
        error: 'Invalid password. Please check your credentials and try again.',
      };
    }

    // Ensure cohort_staff.userId is linked
    if (!staff.userId) {
      await db
        .update(cohortStaff)
        .set({ userId: user.id })
        .where(eq(cohortStaff.id, staff.id));
    }

    await db
      .update(users)
      .set({ lastActiveAt: new Date() })
      .where(eq(users.id, user.id));

    await setServerSessionCookie({
      userId: user.id,
      email: user.email,
      sessionVersion: user.sessionVersion ?? 1,
    });

    return {
      ok: true,
      cohortId: cohort.id,
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error logging in staff:', err);
    return { ok: false, error: 'Sign in failed. Please try again.' };
  }
}

/**
 * Helper: Authorize Caller (Must be Super Admin OR an active DIRECTOR in cohortStaff)
 */
async function authorizeCohortDirector(cohortId: string): Promise<{
  authorized: boolean;
  isSuperAdmin: boolean;
  callerEmail?: string;
  callerName?: string;
}> {
  const adminSession = await requireVerifiedSuperAdminSession();
  if (adminSession && adminSession.role === 'SUPER_ADMIN') {
    return { authorized: true, isSuperAdmin: true };
  }

  const founderSession = await getVerifiedActiveFounderFromCookie();
  if (!founderSession) {
    return { authorized: false, isSuperAdmin: false };
  }

  const lowerEmail = founderSession.email.toLowerCase().trim();
  const [directorRecord] = await db
    .select()
    .from(cohortStaff)
    .where(
      and(
        eq(cohortStaff.cohortId, cohortId),
        eq(cohortStaff.role, 'DIRECTOR'),
        founderSession.emailVerified
          ? sql`(${cohortStaff.userId} = ${founderSession.userId} OR LOWER(${cohortStaff.email}) = ${lowerEmail})`
          : eq(cohortStaff.userId, founderSession.userId)
      )
    )
    .limit(1);

  if (directorRecord) {
    return {
      authorized: true,
      isSuperAdmin: false,
      callerEmail: founderSession.email,
      callerName: founderSession.name || directorRecord.name || 'Program Director',
    };
  }

  return { authorized: false, isSuperAdmin: false };
}

/**
 * 5. Invite Cohort Team Member (Director or Mentor)
 * Can be called by Super Admin OR an Initial Director of that cohort!
 */
export async function inviteCohortTeamMemberAction(params: {
  cohortId: string;
  email: string;
  name?: string;
  role: 'DIRECTOR' | 'MENTOR';
  sendEmail?: boolean;
}): Promise<StaffAuthResult> {
  try {
    await ensureDatabaseSchemaSynced();

    const auth = await authorizeCohortDirector(params.cohortId);
    if (!auth.authorized) {
      return {
        ok: false,
        error: 'Unauthorized: Only program directors can invite team members.',
      };
    }

    const cleanEmail = (params.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'A valid email address is required.' };
    }

    const cleanName = params.name?.trim() || null;
    const cleanRole = params.role === 'DIRECTOR' ? 'DIRECTOR' : 'MENTOR';

    // Fetch cohort
    const [cohort] = await db
      .select()
      .from(cohorts)
      .where(eq(cohorts.id, params.cohortId))
      .limit(1);

    if (!cohort) {
      return { ok: false, error: 'Cohort could not be found.' };
    }

    // Check if staff already exists
    const [existingStaff] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, params.cohortId),
          sql`LOWER(${cohortStaff.email}) = ${cleanEmail}`
        )
      )
      .limit(1);

    // Check if user exists in users table
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    let targetStaffRecord: typeof cohortStaff.$inferSelect;

    if (existingStaff) {
      const [updated] = await db
        .update(cohortStaff)
        .set({
          name: cleanName || existingStaff.name,
          role: cleanRole,
          userId:
            (existingUser?.emailVerified ? existingUser.id : null) ||
            existingStaff.userId ||
            null,
        })
        .where(eq(cohortStaff.id, existingStaff.id))
        .returning();
      targetStaffRecord = updated;
    } else {
      const [inserted] = await db
        .insert(cohortStaff)
        .values({
          cohortId: params.cohortId,
          userId: existingUser?.emailVerified ? existingUser.id : null,
          email: cleanEmail,
          name: cleanName,
          role: cleanRole,
        })
        .returning();
      targetStaffRecord = inserted;
    }

    // Generate Token
    const inviteToken = createCohortStaffInviteToken({
      staffId: targetStaffRecord.id,
      cohortId: cohort.id,
      email: cleanEmail,
      role: cleanRole,
      expiresInDays: 7,
    });

    const inviteUrl = `${EMAIL_DEFAULTS.appUrl}/accelerator/${encodeURIComponent(cohort.id)}?token=${inviteToken}`;

    // Always email activation links when invoked by non-Super-Admin directors so inbox ownership is enforced
    if (params.sendEmail !== false || !auth.isSuperAdmin) {
      await sendStaffInviteEmail({
        to: cleanEmail,
        name: cleanName || 'Team Member',
        cohortName: cohort.name,
        organizationName: cohort.organizationName || cohort.name,
        role: cleanRole,
        inviteUrl,
        inviterName: auth.callerName || 'Program Leadership',
      });
    }

    return {
      ok: true,
      staff: {
        id: targetStaffRecord.id,
        email: targetStaffRecord.email,
        name: targetStaffRecord.name,
        role: targetStaffRecord.role as 'DIRECTOR' | 'MENTOR',
      },
      inviteUrl: auth.isSuperAdmin ? inviteUrl : undefined,
      cohort: {
        id: cohort.id,
        name: cohort.name,
        organizationName: cohort.organizationName || cohort.name,
        partnerLogoUrl: cohort.partnerLogoUrl,
        intakeType: (cohort.intakeType === 'ROLLING' ? 'ROLLING' : 'FIXED_BATCH') as 'FIXED_BATCH' | 'ROLLING',
      },
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error inviting team member:', err);
    return { ok: false, error: 'Failed to invite team member.' };
  }
}

/**
 * 6. Generate Magic Link / Invite URL on Demand
 */
export async function generateStaffMagicLinkAction(params: {
  cohortId: string;
  staffId: string;
  sendEmail?: boolean;
}): Promise<StaffAuthResult> {
  try {
    await ensureDatabaseSchemaSynced();

    const auth = await authorizeCohortDirector(params.cohortId);
    if (!auth.authorized) {
      return { ok: false, error: 'Unauthorized.' };
    }

    const [cohort] = await db
      .select()
      .from(cohorts)
      .where(eq(cohorts.id, params.cohortId))
      .limit(1);

    if (!cohort) {
      return { ok: false, error: 'Cohort not found.' };
    }

    const [staff] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.id, params.staffId),
          eq(cohortStaff.cohortId, params.cohortId)
        )
      )
      .limit(1);

    if (!staff) {
      return { ok: false, error: 'Staff member record not found.' };
    }

    const inviteToken = createCohortStaffInviteToken({
      staffId: staff.id,
      cohortId: cohort.id,
      email: staff.email,
      role: staff.role as 'DIRECTOR' | 'MENTOR',
      expiresInDays: 7,
    });

    const inviteUrl = `${EMAIL_DEFAULTS.appUrl}/accelerator/${encodeURIComponent(cohort.id)}?token=${inviteToken}`;

    // Always dispatch via email for non-Super-Admin callers; never return raw activation tokens to directors
    if (params.sendEmail || !auth.isSuperAdmin) {
      await sendStaffInviteEmail({
        to: staff.email,
        name: staff.name || 'Team Member',
        cohortName: cohort.name,
        organizationName: cohort.organizationName || cohort.name,
        role: staff.role as 'DIRECTOR' | 'MENTOR',
        inviteUrl,
        inviterName: auth.callerName || 'Program Leadership',
      });
    }

    return {
      ok: true,
      inviteUrl: auth.isSuperAdmin ? inviteUrl : undefined,
      staff: {
        id: staff.id,
        email: staff.email,
        name: staff.name,
        role: staff.role as 'DIRECTOR' | 'MENTOR',
      },
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error generating magic link:', err);
    return { ok: false, error: 'Could not generate magic link.' };
  }
}

/**
 * 7. Remove Cohort Team Member
 */
export async function removeCohortTeamMemberAction(params: {
  cohortId: string;
  staffId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await ensureDatabaseSchemaSynced();

    const auth = await authorizeCohortDirector(params.cohortId);
    if (!auth.authorized) {
      return { ok: false, error: 'Unauthorized.' };
    }

    // Safety: Verify not removing the last remaining DIRECTOR if non-admin
    const allDirectors = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, params.cohortId),
          eq(cohortStaff.role, 'DIRECTOR')
        )
      );

    const [target] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.id, params.staffId),
          eq(cohortStaff.cohortId, params.cohortId)
        )
      )
      .limit(1);

    if (!target) {
      return { ok: false, error: 'Staff member not found.' };
    }

    if (
      target.role === 'DIRECTOR' &&
      allDirectors.length <= 1 &&
      !auth.isSuperAdmin
    ) {
      return {
        ok: false,
        error:
          'Cannot remove the only program director. Please designate another director first.',
      };
    }

    await db
      .delete(cohortStaff)
      .where(
        and(
          eq(cohortStaff.id, params.staffId),
          eq(cohortStaff.cohortId, params.cohortId)
        )
      );

    return { ok: true };
  } catch (err) {
    console.error('[CohortStaffAuth] Error removing team member:', err);
    return { ok: false, error: 'Failed to remove team member.' };
  }
}

/**
 * 8. Request Magic Link for Returning Staff (e.g. Forgot Password)
 */
export async function requestStaffMagicLinkAction(params: {
  cohortIdOrCode: string;
  email: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const cleanEmail = (params.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return {
        ok: true,
        message:
          'If an authorized account exists for this email, an activation link has been sent.',
      };
    }

    const cohortRes = await getCohortForAcceleratorLoginAction(
      params.cohortIdOrCode
    );
    if (!cohortRes.ok || !cohortRes.cohort) {
      return {
        ok: true,
        message:
          'If an authorized account exists for this email, an activation link has been sent.',
      };
    }

    const cohort = cohortRes.cohort;
    const [staff] = await db
      .select()
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, cohort.id),
          sql`LOWER(${cohortStaff.email}) = ${cleanEmail}`
        )
      )
      .limit(1);

    if (staff) {
      const inviteToken = createCohortStaffInviteToken({
        staffId: staff.id,
        cohortId: cohort.id,
        email: staff.email,
        role: staff.role as 'DIRECTOR' | 'MENTOR',
        expiresInDays: 7,
      });

      const routeIdentifier = cohort.inviteCode || cohort.id;
      const inviteUrl = `${EMAIL_DEFAULTS.appUrl}/accelerator/${encodeURIComponent(routeIdentifier)}?token=${inviteToken}`;

      await sendStaffInviteEmail({
        to: staff.email,
        name: staff.name || 'Team Member',
        cohortName: cohort.name,
        organizationName: cohort.organizationName,
        role: staff.role as 'DIRECTOR' | 'MENTOR',
        inviteUrl,
        inviterName: 'Program Administration',
      });
    }

    return {
      ok: true,
      message:
        'If an authorized account exists for this email, an activation link has been sent.',
    };
  } catch (err) {
    console.error('[CohortStaffAuth] Error in requestStaffMagicLinkAction:', err);
    return {
      ok: true,
      message:
        'If an authorized account exists for this email, an activation link has been sent.',
    };
  }
}

/**
 * Internal Email Dispatcher
 */
async function sendStaffInviteEmail(params: {
  to: string;
  name: string;
  cohortName: string;
  organizationName: string;
  role: 'DIRECTOR' | 'MENTOR';
  inviteUrl: string;
  inviterName: string;
}) {
  const roleTitle =
    params.role === 'DIRECTOR' ? 'Program Director' : 'Venture Mentor';
  const subject = `Institutional Command Center Access — ${params.cohortName}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #020617; color: #f8fafc; margin: 0; padding: 40px 20px;">
  <div style="max-width: 560px; margin: 0 auto; background-color: #0f172a; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
    <div style="padding: 32px 32px 24px; border-bottom: 1px solid #1e293b; background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%);">
      <div style="display: inline-block; padding: 4px 10px; background-color: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.4); border-radius: 9999px; color: #34d399; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px;">
        Institutional Portal Invitation
      </div>
      <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #ffffff; letter-spacing: -0.02em;">
        ${params.cohortName}
      </h1>
      <p style="margin: 6px 0 0; font-size: 13px; color: #94a3b8;">
        ${params.organizationName}
      </p>
    </div>
    
    <div style="padding: 32px;">
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
        Hello <strong>${params.name}</strong>,
      </p>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #94a3b8;">
        You have been designated as a <strong style="color: #34d399;">${roleTitle}</strong> for <strong>${params.cohortName}</strong> by ${params.inviterName}.
      </p>
      <p style="margin: 0 0 28px; font-size: 13px; line-height: 1.6; color: #94a3b8;">
        You now have access to the live batch command center to review real-time founder validation signals, inspect customer survey feedback, track 12-module grant milestones, and leave mentor coaching intelligence.
      </p>

      <div style="text-align: center; margin: 32px 0;">
        <a href="${params.inviteUrl}" style="display: inline-block; background-color: #047857; color: #ffffff; font-weight: 600; font-size: 14px; text-decoration: none; padding: 13px 28px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(4, 120, 87, 0.4);">
          Activate Command Center Access &rarr;
        </a>
      </div>

      <p style="margin: 28px 0 0; font-size: 11px; line-height: 1.5; color: #64748b; border-top: 1px solid #1e293b; pt: 16px;">
        If the button above does not work, copy and paste this link into your browser:<br>
        <a href="${params.inviteUrl}" style="color: #34d399; word-break: break-all;">${params.inviteUrl}</a>
      </p>
    </div>

    <div style="padding: 16px 32px; background-color: #020617; border-top: 1px solid #1e293b; text-align: center; font-size: 11px; color: #475569;">
      Startup Preflight &bull; Institutional Batch Command Center &bull; Authorized Personnel Only
    </div>
  </div>
</body>
</html>
  `;

  if (!resend) {
    console.log(
      `[Email Mock Dev] Staff Invite Email to ${params.to} (${roleTitle}): ${params.inviteUrl}`
    );
    try {
      await db.insert(emailLogs).values({
        recipient: params.to,
        template: 'STAFF_INVITE' as any,
        subject,
        status: 'MOCK_DEV',
        fromEmail: EMAIL_DEFAULTS.from,
        replyTo: EMAIL_DEFAULTS.replyTo,
        metadataJson: { inviteUrl: params.inviteUrl, role: params.role },
        resendId: `mock_${Date.now()}`,
      });
    } catch {
      // non-fatal
    }
    return;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: EMAIL_DEFAULTS.from,
      to: [params.to],
      replyTo: EMAIL_DEFAULTS.replyTo,
      subject,
      html,
    });

    if (error) {
      console.error('[Resend Staff Invite Error]', error);
      try {
        await db.insert(emailLogs).values({
          recipient: params.to,
          template: 'STAFF_INVITE' as any,
          subject,
          status: 'FAILED',
          fromEmail: EMAIL_DEFAULTS.from,
          errorMessage: error.message,
        });
      } catch {
        // non-fatal
      }
    } else {
      try {
        await db.insert(emailLogs).values({
          recipient: params.to,
          template: 'STAFF_INVITE' as any,
          subject,
          status: 'SENT',
          resendId: data?.id,
          fromEmail: EMAIL_DEFAULTS.from,
        });
      } catch {
        // non-fatal
      }
    }
  } catch (err) {
    console.error('[Resend Staff Invite Exception]', err);
  }
}
