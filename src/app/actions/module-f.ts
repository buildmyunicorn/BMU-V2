'use server';

import { and, eq, sql } from 'drizzle-orm';
import {
  db,
  startupPlans,
  planModulesData,
  openQuestionsParkingLot,
  type BlindSpotItem,
} from '@/db';
import type {
  AwkwardQuestionKey,
  PromoterProfilesStep1Data,
  RoleMatrixStep2Data,
  SurvivalBudgetStep3Data,
  CoFounderAlignmentStep4Data,
  EquitySplitStepData,
  HiringPlanStep5Data,
  SavedModuleFData,
} from '@/lib/auth/session-store';
import { verifyActiveSessionAndPlanOwnership } from '@/lib/auth/server-auth';
import {
  parseCvAndDraftPromoterBioViaRouter,
  generateRoleMatrixSummaryViaRouter,
  generateHiringStrategySummaryViaRouter,
  generateTeamAuditAndBriefViaRouter,
  type ParseCvAndDraftBioResult,
  type GenerateRoleMatrixSummaryResult,
  type GenerateHiringStrategySummaryResult,
  type GenerateTeamAuditAndBriefResult,
} from '@/lib/ai/router';
import type { SupportedCountryCode } from '@/lib/localization';

export type {
  ParseCvAndDraftBioResult,
  GenerateRoleMatrixSummaryResult,
  GenerateHiringStrategySummaryResult,
  GenerateTeamAuditAndBriefResult,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let moduleFEnumEnsured = false;

async function ensureModuleFEnumInPostgres(): Promise<void> {
  if (moduleFEnumEnsured) return;
  try {
    await db.execute(
      sql`ALTER TYPE "public"."module_code" ADD VALUE IF NOT EXISTS 'MOD_F_COFOUNDER_TEAM'`
    );
    moduleFEnumEnsured = true;
  } catch {
    // Non-fatal if enum value already exists
  }
}

/**
 * Persists Module F Step 1 (Promoter & Core Team Profiles) to `plan_modules_data`.
 */
export async function saveModuleFStep1PromoterProfilesAction(input: {
  planId: string;
  promoterProfiles: PromoterProfilesStep1Data;
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      promoterProfiles: {
        ...input.promoterProfiles,
        lastSavedAt: nowIso,
      },
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 20
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_1',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 1 Promoter Profiles to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 2 (7 Startup Hats Matrix & Advisor Roster) to `plan_modules_data`.
 */
export async function saveModuleFStep2RoleMatrixAction(input: {
  planId: string;
  roleMatrix: RoleMatrixStep2Data;
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      step2RoleMatrixData: {
        ...input.roleMatrix,
        lastSavedAt: nowIso,
      },
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 40
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_2',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 2 Role Matrix to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 3 (Founder Survival Budget & Living Runway Analysis) to `plan_modules_data`.
 */
export async function saveModuleFStep3SurvivalBudgetAction(input: {
  planId: string;
  survivalBudget: SurvivalBudgetStep3Data;
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      step3SurvivalBudgetData: {
        ...input.survivalBudget,
        lastSavedAt: nowIso,
      },
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 60
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_3',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 3 Survival Budget to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 4 (Co-Founder Alignment Survey & 20 Awkward Questions) to `plan_modules_data`.
 */
export async function saveModuleFStep4AlignmentAction(input: {
  planId: string;
  step4AlignmentData: CoFounderAlignmentStep4Data;
  completionPercentage?: number;
}): Promise<{
  ok: boolean;
  persistedToCloudSql: boolean;
  step4AlignmentData?: CoFounderAlignmentStep4Data;
}> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requiredFeature: 'COFOUNDER_ALIGNMENT_INTERVIEW',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const existingResponses = existingPayload.step4AlignmentData?.responses || [];
    const incomingResponses = Array.isArray(input.step4AlignmentData?.responses)
      ? input.step4AlignmentData.responses
      : [];

    // Protect blind co-founder answers:
    // 1. If a collaborator saves, match their memberId by email, existing submittedByUserId,
    //    or first unlinked non-owner founder slot (and backfill their email into teamMembers)
    //    while preserving all other co-founders' existing answers.
    // 2. Never wipe an existing co-founder's non-empty answers with an empty or redacted object.
    const teamMembers = [...(existingPayload.promoterProfiles?.teamMembers || [])];
    const callerEmail = (authCheck.email || '').trim().toLowerCase();
    let matchedCallerMember = callerEmail
      ? teamMembers.find((m) => (m.email || '').trim().toLowerCase() === callerEmail)
      : undefined;
    let didBackfillMemberEmail = false;

    if (authCheck.role === 'COLLABORATOR' && !matchedCallerMember) {
      // Fallback 1: match by previously submitted userId
      const existingByUser = existingResponses.find(
        (r) =>
          (r as { submittedByUserId?: string }).submittedByUserId ===
          authCheck.userId
      );
      if (existingByUser) {
        matchedCallerMember = teamMembers.find(
          (m) => m.id === existingByUser.memberId
        );
      }
      // Fallback 2: match the first non-owner founder slot whose email is blank
      // or matches an incoming non-empty response not owned by another user
      if (!matchedCallerMember && teamMembers.length > 1) {
        const candidateIdx = teamMembers.findIndex((m, idx) => {
          if (idx === 0) return false;
          const prevResp = existingResponses.find((r) => r.memberId === m.id);
          const prevAnswerCount = Object.keys(prevResp?.answers || {}).length;
          const prevOwner = (prevResp as { submittedByUserId?: string } | undefined)
            ?.submittedByUserId;
          if (prevAnswerCount > 0 && prevOwner && prevOwner !== authCheck.userId) {
            return false;
          }
          return !(m.email || '').trim();
        });
        if (candidateIdx >= 0) {
          teamMembers[candidateIdx] = {
            ...teamMembers[candidateIdx],
            email: callerEmail || authCheck.email || '',
          };
          matchedCallerMember = teamMembers[candidateIdx];
          didBackfillMemberEmail = true;
        }
      }
    }

    const mergedByMemberId = new Map<string, (typeof incomingResponses)[number]>();
    for (const prev of existingResponses) {
      if (prev?.memberId) {
        mergedByMemberId.set(prev.memberId, prev);
      }
    }

    for (const inc of incomingResponses) {
      if (!inc?.memberId) continue;
      if (authCheck.role === 'COLLABORATOR') {
        if (!matchedCallerMember || inc.memberId !== matchedCallerMember.id) {
          continue;
        }
      }

      const prev = mergedByMemberId.get(inc.memberId);
      const prevAnswerCount = Object.keys(prev?.answers || {}).length;
      const prevOwnerUserId = (prev as { submittedByUserId?: string } | undefined)
        ?.submittedByUserId;
      if (
        prev &&
        prevAnswerCount > 0 &&
        prevOwnerUserId &&
        authCheck.userId &&
        prevOwnerUserId !== authCheck.userId
      ) {
        // Never allow another account (even the Plan Owner) to overwrite another co-founder's non-empty blind responses
        continue;
      }

      const incAnswers = inc.answers || {};
      const incAnswerCount = Object.keys(incAnswers).length;
      const hasLockedPlaceholder = Object.values(incAnswers).some(
        (a) => a?.selectedOption === '[LOCKED_UNTIL_REVEAL]'
      );
      if (hasLockedPlaceholder && prev) {
        continue;
      }
      if (prev && prevAnswerCount > 0 && incAnswerCount === 0) {
        continue;
      }
      // Only stamp submittedByUserId when real non-empty answers are submitted (never on empty placeholders)
      const isOwnMemberSeat =
        authCheck.role === 'COLLABORATOR'
          ? Boolean(matchedCallerMember && inc.memberId === matchedCallerMember.id)
          : !teamMembers[0] || inc.memberId === teamMembers[0].id || matchedCallerMember?.id === inc.memberId;
      mergedByMemberId.set(inc.memberId, {
        ...inc,
        ...(authCheck.userId && incAnswerCount > 0 && isOwnMemberSeat
          ? { submittedByUserId: authCheck.userId }
          : {}),
      } as (typeof incomingResponses)[number]);
    }

    const mergedResponses = Array.from(mergedByMemberId.values());

    // Only allow `isRevealed: true` if already revealed previously, OR if at least 2 distinct
    // participating co-founders have completed all 12 alignment questions.
    const wasRevealed = Boolean(existingPayload.step4AlignmentData?.isRevealed);
    const fullyCompletedResponses = mergedResponses.filter(
      (r) => Object.keys(r.answers || {}).length >= 12
    );
    const distinctSubmitters = new Set(
      fullyCompletedResponses.map(
        (r) => (r as { submittedByUserId?: string }).submittedByUserId || r.memberId
      )
    );
    const safeIsRevealed =
      wasRevealed ||
      (Boolean(input.step4AlignmentData?.isRevealed) &&
        distinctSubmitters.size >= 2);

    const nowIso = new Date().toISOString();
    const savedStep4Data: CoFounderAlignmentStep4Data = {
      ...input.step4AlignmentData,
      responses: mergedResponses,
      isRevealed: safeIsRevealed,
      lastSavedAt: nowIso,
    };
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      ...(didBackfillMemberEmail && existingPayload.promoterProfiles
        ? {
            promoterProfiles: {
              ...existingPayload.promoterProfiles,
              teamMembers,
            },
          }
        : {}),
      step4AlignmentData: savedStep4Data,
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 80
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_4',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    // Return authoritative alignment data: unredacted once revealed, or redacted for other
    // founders' seats while still blind so client state never renders stale placeholders.
    const clientResponses = safeIsRevealed
      ? mergedResponses
      : mergedResponses.map((r) => {
          const isOwnSeat =
            (matchedCallerMember && r.memberId === matchedCallerMember.id) ||
            ((r as { submittedByUserId?: string }).submittedByUserId &&
              (r as { submittedByUserId?: string }).submittedByUserId ===
                authCheck.userId) ||
            (authCheck.role === 'OWNER' &&
              teamMembers[0]?.id === r.memberId &&
              !(r as { submittedByUserId?: string }).submittedByUserId);
          if (isOwnSeat) return r;
          const redactedAnswers: typeof r.answers = {};
          for (const qKey of Object.keys(r.answers || {})) {
            redactedAnswers[qKey] = {
              questionKey: qKey as AwkwardQuestionKey,
              selectedOption: '[LOCKED_UNTIL_REVEAL]',
            };
          }
          return { ...r, answers: redactedAnswers };
        });

    return {
      ok: true,
      persistedToCloudSql: true,
      step4AlignmentData: {
        ...savedStep4Data,
        responses: clientResponses,
      },
    };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 4 Co-Founder Alignment to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 5 (Equity Split, Vesting & Future Hire Option Pool) to `plan_modules_data`
 * and synchronizes `promoterProfiles.teamMembers[].equitySharePercent`.
 */
export async function saveModuleFEquitySplitAction(input: {
  planId: string;
  equitySplit: EquitySplitStepData;
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const allocMap = new Map(
      (input.equitySplit.allocations || []).map((a) => [a.memberId, a])
    );

    const syncedPromoterProfiles = existingPayload.promoterProfiles
      ? {
          ...existingPayload.promoterProfiles,
          teamMembers: (existingPayload.promoterProfiles.teamMembers || []).map(
            (m) => {
              const alloc = allocMap.get(m.id);
              return alloc
                ? { ...m, equitySharePercent: alloc.fullyDilutedPercent }
                : m;
            }
          ),
        }
      : existingPayload.promoterProfiles;

    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      promoterProfiles: syncedPromoterProfiles,
      equitySplitData: {
        ...input.equitySplit,
        lastSavedAt: nowIso,
      },
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 82
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_5_EQUITY',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 5 Equity Split to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 6 (3-Year Hiring Plan & Sweat Equity Architecture) to `plan_modules_data`.
 */
export async function saveModuleFStep5HiringPlanAction(input: {
  planId: string;
  hiringPlan: HiringPlanStep5Data;
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      step5HiringPlanData: {
        ...input.hiringPlan,
        lastSavedAt: nowIso,
      },
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 95
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_5',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 5 Hiring Plan to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Persists Module F Step 6 (Team & Governance Executive Brief & Blind-Spot Audit) to `plan_modules_data`.
 */
export async function saveModuleFStep6BlindSpotAuditAction(input: {
  planId: string;
  blindSpotAudit?: any;
  thingsToConsider?: BlindSpotItem[];
  completionPercentage?: number;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId)) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await ensureModuleFEnumInPostgres();

    const existingMod = await db
      .select()
      .from(planModulesData)
      .where(
        and(
          eq(planModulesData.planId, input.planId),
          eq(planModulesData.moduleCode, 'MOD_F_COFOUNDER_TEAM')
        )
      )
      .limit(1);

    const existingPayload = (existingMod[0]?.structuredInputsJsonb ??
      {}) as SavedModuleFData;

    const nowIso = new Date().toISOString();
    const updatedPayload: SavedModuleFData = {
      ...existingPayload,
      step6BlindSpotAuditData: input.blindSpotAudit ?? existingPayload.step6BlindSpotAuditData,
      thingsToConsider: input.thingsToConsider ?? existingPayload.thingsToConsider,
      lastSavedAt: nowIso,
    };

    const nextProgress = Math.max(
      existingMod[0]?.completionPercentage ?? 0,
      input.completionPercentage ?? 100
    );

    if (existingMod.length > 0) {
      await db
        .update(planModulesData)
        .set({
          structuredInputsJsonb: updatedPayload,
          aiThingsToConsiderJsonb: input.thingsToConsider ?? existingMod[0].aiThingsToConsiderJsonb,
          completionPercentage: nextProgress,
          updatedAt: new Date(),
        })
        .where(eq(planModulesData.id, existingMod[0].id));
    } else {
      await db.insert(planModulesData).values({
        planId: input.planId,
        moduleCode: 'MOD_F_COFOUNDER_TEAM',
        structuredInputsJsonb: updatedPayload,
        aiThingsToConsiderJsonb: input.thingsToConsider ?? [],
        completionPercentage: nextProgress,
      });
    }

    await db
      .update(startupPlans)
      .set({
        currentModuleStep: 'MOD_F_STEP_6',
        updatedAt: new Date(),
      })
      .where(eq(startupPlans.id, input.planId));

    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not persist Step 6 Blind Spot Audit to Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

/**
 * Parks a team/founder/hiring question into `open_questions_parking_lot` under `MOD_F_COFOUNDER_TEAM`.
 */
export async function parkModuleFOpenQuestionAction(input: {
  planId: string;
  questionText: string;
}): Promise<{ ok: boolean; persistedToCloudSql: boolean }> {
  if (!UUID_REGEX.test(input.planId) || !input.questionText.trim()) {
    return { ok: true, persistedToCloudSql: false };
  }

  const authCheck = await verifyActiveSessionAndPlanOwnership(input.planId, {
    requiredModule: 'MOD_F_COFOUNDER_TEAM',
    requireWrite: true,
  });
  if (!authCheck.authorized) {
    return { ok: false, persistedToCloudSql: false };
  }

  try {
    await db.insert(openQuestionsParkingLot).values({
      planId: input.planId,
      sourceModule: 'MOD_F_COFOUNDER_TEAM',
      questionText: input.questionText.trim(),
      status: 'OPEN',
    });
    return { ok: true, persistedToCloudSql: true };
  } catch (err) {
    console.warn(
      '[SPF Module F] Could not park question in Cloud SQL:',
      err instanceof Error ? err.message : err
    );
    return { ok: true, persistedToCloudSql: false };
  }
}

export async function parseCvAndDraftPromoterBioAction(params: {
  planTitle?: string;
  industryCategory?: string;
  hqCountryCode?: SupportedCountryCode;
  fileBase64?: string;
  fileMimeType?: string;
  rawText?: string;
  currentRoleTitle?: string;
  candidateName?: string;
}): Promise<ParseCvAndDraftBioResult> {
  return await parseCvAndDraftPromoterBioViaRouter(params);
}

export async function generateRoleMatrixSummaryAction(params: {
  planTitle?: string;
  industryCategory?: string;
  hqCountryCode?: SupportedCountryCode;
  teamMembers: Array<{
    id: string;
    fullName: string;
    jobTitle: string;
  }>;
  hatAssignments: Array<{
    hatKey: string;
    title: string;
    primaryOwnerMemberId: string;
    backupOwnerMemberId?: string;
    weeklyHours: number;
    confidence: string;
    notes?: string;
  }>;
  advisors?: Array<{
    name: string;
    roleOrSpecialty: string;
    organizationOrAffiliation?: string;
    cadence?: string;
  }>;
}): Promise<GenerateRoleMatrixSummaryResult> {
  return await generateRoleMatrixSummaryViaRouter(params);
}

export async function generateHiringStrategySummaryAction(params: {
  planTitle?: string;
  industryCategory?: string;
  hqCountryCode?: SupportedCountryCode;
  hiringPosture?: string;
  otherHiringPostureText?: string;
  roles: Array<{
    title: string;
    department: string;
    employmentMode: string;
    yearScheduled: number;
    compensationModel: string;
    grossAnnualSalary: number;
    equityGrantPercent?: number;
    vestingYears?: number;
    cliffMonths?: number;
    isGrantReimbursableEligible?: boolean;
    isRdTaxCreditEligible?: boolean;
    sweatEquityMilestoneConditions?: string;
  }>;
  contractorBudgetYear1?: number;
  contractorBudgetYear2?: number;
  contractorBudgetYear3?: number;
}): Promise<GenerateHiringStrategySummaryResult> {
  return await generateHiringStrategySummaryViaRouter(params);
}

export async function generateTeamAuditAndBriefAction(params: {
  planTitle?: string;
  industryCategory?: string;
  hqCountryCode?: SupportedCountryCode;
  teamMembersCount?: number;
  promoters?: Array<{ fullName: string; jobTitle: string; cvReady: boolean }>;
  survivalRunwayMonths?: number;
  monthlySurvivalBurn?: number;
  unassignedHatsCount?: number;
  year1Fte?: number;
  year3Fte?: number;
  equityVestingPlanned?: boolean;
}): Promise<GenerateTeamAuditAndBriefResult> {
  return await generateTeamAuditAndBriefViaRouter(params);
}
