'use server';

import { db } from '@/db';
import { emailLogs, users, userEntitlements, cohorts } from '@/db/schema';
import { desc, eq, and, isNull } from 'drizzle-orm';
import {
  sendSystemEmail,
  renderEmailHtml,
  EmailTemplateType,
  TemplatePropsMap,
} from '@/lib/email/send';
import { EMAIL_DEFAULTS } from '@/lib/email/resend';
import { requireVerifiedSuperAdminSession } from '@/lib/auth/server-auth';
import {
  PLATFORM_RELEASES,
  getLatestPlatformRelease,
  type PlatformRelease,
  type ReleaseHighlight,
  type ReleaseHighlightTag,
} from '@/lib/changelog/releases';

async function requireSuperAdmin() {
  return await requireVerifiedSuperAdminSession();
}

export interface EmailLogSummary {
  id: string;
  recipient: string;
  template: string;
  subject: string;
  status: string;
  resendId: string | null;
  fromEmail: string;
  replyTo: string | null;
  metadataJson: Record<string, unknown> | null;
  errorMessage: string | null;
  openedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface ListEmailLogsResult {
  ok: boolean;
  logs: EmailLogSummary[];
  stats: {
    totalSent: number;
    delivered: number;
    bouncedOrFailed: number;
    mockDev: number;
  };
  error?: string;
}

/**
 * Lists the most recent transactional email logs for super admin audit.
 */
export async function listAdminEmailLogsAction(
  searchQuery?: string
): Promise<ListEmailLogsResult> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return {
        ok: false,
        logs: [],
        stats: { totalSent: 0, delivered: 0, bouncedOrFailed: 0, mockDev: 0 },
        error: 'Unauthorized: Super Admin session required.',
      };
    }
    const rows = await db
      .select()
      .from(emailLogs)
      .orderBy(desc(emailLogs.createdAt))
      .limit(100);

    const filtered = searchQuery?.trim()
      ? rows.filter(
          (r) =>
            r.recipient.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.template.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : rows;

    const stats = {
      totalSent: rows.length,
      delivered: rows.filter((r) => r.status === 'DELIVERED').length,
      bouncedOrFailed: rows.filter(
        (r) => r.status === 'BOUNCED' || r.status === 'FAILED'
      ).length,
      mockDev: rows.filter((r) => r.status === 'MOCK_DEV').length,
    };

    return {
      ok: true,
      logs: filtered.map((r) => ({
        id: r.id,
        recipient: r.recipient,
        template: r.template,
        subject: r.subject,
        status: r.status,
        resendId: r.resendId,
        fromEmail: r.fromEmail,
        replyTo: r.replyTo,
        metadataJson: (r.metadataJson as Record<string, unknown>) || {},
        errorMessage: r.errorMessage,
        openedAt: r.openedAt ? r.openedAt.toISOString() : null,
        deliveredAt: r.deliveredAt ? r.deliveredAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
      stats,
    };
  } catch (err: unknown) {
    console.error('[listAdminEmailLogsAction Error]:', err);
    return {
      ok: false,
      logs: [],
      stats: { totalSent: 0, delivered: 0, bouncedOrFailed: 0, mockDev: 0 },
      error: 'Failed to retrieve email logs from database.',
    };
  }
}

/**
 * Preview any template rendered as HTML for visual inspection in the admin studio.
 */
export async function previewAdminEmailAction(
  template: EmailTemplateType,
  sampleProps?: Record<string, unknown>
): Promise<{ ok: boolean; html?: string; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return { ok: false, error: 'Unauthorized: Super Admin session required.' };
    }
    const props =
      sampleProps || getDefaultSamplePropsForTemplate(template);
    const html = await renderEmailHtml(
      template,
      props as unknown as TemplatePropsMap[EmailTemplateType]
    );
    return { ok: true, html };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Render failed';
    return { ok: false, error: msg };
  }
}

/**
 * Send a live test email directly to the admin's personal inbox via Resend.
 */
export async function sendAdminTestEmailAction(
  targetEmail: string,
  template: EmailTemplateType
): Promise<{ ok: boolean; resendId?: string; isMockDev?: boolean; error?: string }> {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return { ok: false, error: 'Unauthorized: Super Admin session required.' };
  }
  if (!targetEmail || !targetEmail.includes('@')) {
    return { ok: false, error: 'Please provide a valid destination email address.' };
  }

  const sampleProps = getDefaultSamplePropsForTemplate(template);
  const subjects: Record<EmailTemplateType, string> = {
    WELCOME_FOUNDER: 'Welcome to Startup Preflight — Your Founder Workspace is Ready [TEST]',
    PASSWORD_RESET: 'Reset your Startup Preflight password [TEST]',
    VOUCHER_REDEEMED: 'Pass Activated! [TEST]',
    COFOUNDER_INVITE: 'Co-Founder Workspace Invitation [TEST]',
    QUOTE_RFP_PARTNER_INVITE: '⚡ [New RFP] Quote Request [TEST]',
    QUOTE_RFP_FOUNDER_RECEIPT: '⚡ 3-Quote Request Dispatched [TEST]',
    QUOTE_RECEIVED_FOUNDER: '🎉 Official Supplier Quote Received! [TEST]',
    ADMIN_NEW_SIGNUP: '⚡ New Founder Signup: test.founder@example.com [TEST]',
    PLATFORM_UPDATE: `${getLatestPlatformRelease().subject} [TEST]`,
  };

  const result = await sendSystemEmail({
    to: targetEmail,
    template,
    subject: subjects[template] || 'Startup Preflight Test Notification',
    props: sampleProps as unknown as TemplatePropsMap[EmailTemplateType],
    metadata: { isAdminManualTest: true },
  });

  return result;
}

function getDefaultSamplePropsForTemplate(
  template: EmailTemplateType
): Record<string, unknown> {
  const appUrl = EMAIL_DEFAULTS.appUrl;

  switch (template) {
    case 'WELCOME_FOUNDER':
      return {
        founderName: 'Alex Founder',
        loginEmail: 'founder@example.com',
        loginUrl: `${appUrl}/workspace`,
        tierName: '6-Month Founder Pass (Solo)',
        hqCountry: 'IE',
      };
    case 'PASSWORD_RESET':
      return {
        recipientEmail: 'founder@example.com',
        resetUrl: `${appUrl}/reset-password?token=sample_test_token_123`,
        expiresInMinutes: 60,
      };
    case 'VOUCHER_REDEEMED':
      return {
        founderName: 'Sarah Connors',
        recipientEmail: 'founder@example.com',
        voucherCode: 'PREFLIGHT-SUMO-TIER2',
        tierName: 'AppSumo Tier 2 (Co-Founder Edition)',
        maxPlans: 3,
        maxSeats: 3,
        aiCreditsMonthly: 50,
        loginUrl: `${appUrl}/workspace`,
      };
    case 'COFOUNDER_INVITE':
      return {
        inviterName: 'Thomas Walsh',
        planTitle: 'CleanEnergy Flow AI',
        inviteeEmail: 'cofounder@example.com',
        roleTitle: 'Co-Founder & CTO',
        acceptUrl: `${appUrl}/invite/accept?token=sample_invite_token_456`,
      };
    case 'QUOTE_RFP_PARTNER_INVITE':
      return {
        partnerName: 'Apex Dev Studio',
        projectTitle: 'PulseGuard AI — Remote Patient Monitoring',
        category: 'DEV_AGENCY',
        countryCode: 'IE',
        currency: 'EUR',
        budgetRange: '€10,000 - €25,000',
        targetTimeline: '3 Months',
        scopeSummary: 'Next.js SaaS dashboard with HIPAA-compliant telemetry API and Stripe subscriptions.',
        workPackagesCount: 3,
        magicPortalUrl: `${appUrl}/quotes/submit/test-token-123`,
      };
    case 'QUOTE_RFP_FOUNDER_RECEIPT':
      return {
        founderName: 'Ciarán O’Connor',
        planTitle: 'PulseGuard AI',
        projectTitle: 'PulseGuard AI Software Build',
        category: 'DEV_AGENCY',
        currency: 'EUR',
        budgetRange: '€10,000 - €25,000',
        partnersCount: 3,
        partnerNames: ['Apex Dev Studio', 'Dublin App Lab', 'Celtic Cloud Solutions'],
        workspaceUrl: `${appUrl}/workspace`,
      };
    case 'QUOTE_RECEIVED_FOUNDER':
      return {
        founderName: 'Ciarán O’Connor',
        planTitle: 'PulseGuard AI',
        partnerName: 'Apex Dev Studio',
        partnerLogo: '💻',
        quoteAmountNet: '14,500.00',
        quoteCurrency: 'EUR',
        estimatedWeeks: 8,
        quoteNotes: 'Includes full Figma prototype, Next.js build, and 60 days QA warranty.',
        quoteFileUrl: 'https://example.com/quote.pdf',
        workspaceUrl: `${appUrl}/workspace`,
      };
    case 'ADMIN_NEW_SIGNUP':
      return {
        founderName: 'Maeve Brennan',
        founderEmail: 'maeve.brennan@greentech.ie',
        authMethod: 'GOOGLE_OAUTH',
        tierName: 'Cohort Pass: NovaUCD 2026',
        hqCountry: 'IE',
        registeredAt: new Intl.DateTimeFormat('en-IE', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'UTC',
        }).format(new Date()) + ' (UTC)',
        voucherCode: 'NOVAUCD-SPRING26',
        cohortName: 'NovaUCD Founder Accelerator Batch 4',
        adminDashboardUrl: `${appUrl}/admin`,
      };
    case 'PLATFORM_UPDATE': {
      const latest = getLatestPlatformRelease();
      return {
        recipientName: 'Alex Founder',
        badge: latest.badge,
        version: latest.version,
        headline: latest.headline,
        intro: latest.intro,
        highlights: latest.highlights,
        ctaLabel: latest.ctaLabel,
        ctaUrl: `${appUrl}${latest.ctaPath}`,
        closingNote: latest.closingNote,
      };
    }
    default:
      return {};
  }
}

/**
 * Super Admin Action: Retrieve current Admin Notification Settings
 */
export async function getAdminNotificationSettingsAction(): Promise<{
  ok: boolean;
  settings?: {
    notifyOnNewSignup: boolean;
    recipientEmail: string;
    updatedAt?: string;
  };
  error?: string;
}> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return { ok: false, error: 'Unauthorized: Super Admin session required.' };
    }
    const { getAdminNotificationSettings } = await import('@/lib/email/admin-alerts');
    const settings = await getAdminNotificationSettings();
    return { ok: true, settings };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to load settings',
    };
  }
}

/**
 * Super Admin Action: Save Admin Notification Settings
 */
export async function saveAdminNotificationSettingsAction(payload: {
  notifyOnNewSignup: boolean;
  recipientEmail: string;
}): Promise<{
  ok: boolean;
  settings?: {
    notifyOnNewSignup: boolean;
    recipientEmail: string;
    updatedAt?: string;
  };
  error?: string;
}> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return { ok: false, error: 'Unauthorized: Super Admin session required.' };
    }
    if (!payload.recipientEmail || !payload.recipientEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid recipient email address.' };
    }

    const { saveAdminNotificationSettings } = await import('@/lib/email/admin-alerts');
    const saved = await saveAdminNotificationSettings(payload);
    return { ok: true, settings: saved };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save settings',
    };
  }
}

// ============================================================
// PLATFORM UPDATES & BROADCAST COMPOSER ACTIONS
// ============================================================

export type BroadcastAudienceMode =
  | 'ALL_ACTIVE'
  | 'PLAN_TYPE'
  | 'COHORT'
  | 'CUSTOM_LIST';

export interface BroadcastRecipientRow {
  id: string;
  name: string;
  email: string;
  role: string;
  planType: string;
  cohortId: string | null;
  cohortName: string | null;
}

export interface BroadcastCohortOption {
  id: string;
  name: string;
  userCount: number;
}

export interface EnrichedPlatformRelease extends PlatformRelease {
  sentSummary: {
    sentCount: number;
    lastSentAt: string | null;
  } | null;
}

export interface PlatformUpdateDraftPayload {
  version?: string;
  badge: string;
  subject: string;
  headline: string;
  intro: string;
  highlights: ReleaseHighlight[];
  ctaLabel: string;
  ctaUrl: string;
  closingNote: string;
}

export interface PlatformUpdateBroadcastRequest extends PlatformUpdateDraftPayload {
  audienceMode: BroadcastAudienceMode;
  planTypeFilter?: string;
  cohortIdFilter?: string;
  customEmailsRaw?: string;
}

export interface BroadcastDispatchResult {
  ok: boolean;
  broadcastId?: string;
  totalTargeted: number;
  sentCount: number;
  failedCount: number;
  isMockDev?: boolean;
  failures?: { email: string; error: string }[];
  error?: string;
}

/**
 * Loads active platform users, cohorts, and release notes enriched with
 * past broadcast send counts from `email_logs`.
 */
export async function getBroadcastAudienceAndReleasesAction(): Promise<{
  ok: boolean;
  users: BroadcastRecipientRow[];
  cohorts: BroadcastCohortOption[];
  releases: EnrichedPlatformRelease[];
  appUrl: string;
  error?: string;
}> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return {
        ok: false,
        users: [],
        cohorts: [],
        releases: [],
        appUrl: EMAIL_DEFAULTS.appUrl,
        error: 'Unauthorized: Super Admin session required.',
      };
    }

    const [activeUsersRows, allCohortsRows, updateEmailLogs] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          cohortId: users.cohortId,
          planType: userEntitlements.planType,
        })
        .from(users)
        .leftJoin(userEntitlements, eq(userEntitlements.userId, users.id))
        .where(and(eq(users.status, 'ACTIVE'), isNull(users.deletedAt)))
        .orderBy(desc(users.createdAt)),
      db.select({ id: cohorts.id, name: cohorts.name }).from(cohorts),
      db
        .select({
          status: emailLogs.status,
          metadataJson: emailLogs.metadataJson,
          createdAt: emailLogs.createdAt,
        })
        .from(emailLogs)
        .where(eq(emailLogs.template, 'PLATFORM_UPDATE'))
        .orderBy(desc(emailLogs.createdAt))
        .limit(1000),
    ]);

    const cohortNameById = new Map<string, string>();
    for (const c of allCohortsRows) {
      cohortNameById.set(c.id, c.name);
    }

    const mappedUsers: BroadcastRecipientRow[] = activeUsersRows.map((u) => ({
      id: u.id,
      name: u.name || 'Founder',
      email: u.email,
      role: u.role,
      planType: u.planType || 'FREE_HOOK',
      cohortId: u.cohortId,
      cohortName: u.cohortId ? cohortNameById.get(u.cohortId) || null : null,
    }));

    const cohortCounts = new Map<string, number>();
    for (const u of mappedUsers) {
      if (u.cohortId) {
        cohortCounts.set(u.cohortId, (cohortCounts.get(u.cohortId) || 0) + 1);
      }
    }

    const cohortOptions: BroadcastCohortOption[] = allCohortsRows.map((c) => ({
      id: c.id,
      name: c.name,
      userCount: cohortCounts.get(c.id) || 0,
    }));

    // Build sent summary per release version (excluding manual single-recipient tests)
    const sentByVersion = new Map<string, { sentCount: number; lastSentAt: string | null }>();
    for (const row of updateEmailLogs) {
      if (!['SENT', 'DELIVERED', 'MOCK_DEV'].includes(row.status)) continue;
      const meta = (row.metadataJson || {}) as Record<string, unknown>;
      if (meta.isBroadcast !== true) continue;
      const ver = typeof meta.releaseVersion === 'string' ? meta.releaseVersion : null;
      if (!ver) continue;
      const existing = sentByVersion.get(ver);
      const iso = row.createdAt.toISOString();
      if (!existing) {
        sentByVersion.set(ver, { sentCount: 1, lastSentAt: iso });
      } else {
        existing.sentCount += 1;
        if (!existing.lastSentAt || iso > existing.lastSentAt) {
          existing.lastSentAt = iso;
        }
      }
    }

    const enrichedReleases: EnrichedPlatformRelease[] = PLATFORM_RELEASES.map((rel) => ({
      ...rel,
      sentSummary: sentByVersion.get(rel.version) || null,
    }));

    return {
      ok: true,
      users: mappedUsers,
      cohorts: cohortOptions,
      releases: enrichedReleases,
      appUrl: EMAIL_DEFAULTS.appUrl,
    };
  } catch (err: unknown) {
    console.error('[getBroadcastAudienceAndReleasesAction Error]:', err);
    return {
      ok: false,
      users: [],
      cohorts: [],
      releases: PLATFORM_RELEASES.map((rel) => ({ ...rel, sentSummary: null })),
      appUrl: EMAIL_DEFAULTS.appUrl,
      error: 'Failed to load audience and release feed.',
    };
  }
}

/**
 * Renders live HTML preview for the Platform Update composer.
 */
export async function previewPlatformUpdateBroadcastAction(
  payload: PlatformUpdateDraftPayload
): Promise<{ ok: boolean; html?: string; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return { ok: false, error: 'Unauthorized: Super Admin session required.' };
    }

    const html = await renderEmailHtml('PLATFORM_UPDATE', {
      recipientName: 'Alex Founder',
      badge: payload.badge || 'PLATFORM UPDATE',
      version: payload.version || undefined,
      headline: payload.headline || 'What’s New in Startup Preflight',
      intro: payload.intro || '',
      highlights: (payload.highlights || []).filter(
        (h) => h.title.trim() || h.description.trim()
      ),
      ctaLabel: payload.ctaLabel || 'Open Your Workspace',
      ctaUrl: payload.ctaUrl || `${EMAIL_DEFAULTS.appUrl}/workspace`,
      closingNote: payload.closingNote || undefined,
    });

    return { ok: true, html };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Preview render failed.',
    };
  }
}

/**
 * Sends a single test email of the current Platform Update draft to the admin inbox.
 */
export async function sendPlatformUpdateTestAction(
  targetEmail: string,
  payload: PlatformUpdateDraftPayload
): Promise<{ ok: boolean; resendId?: string; isMockDev?: boolean; error?: string }> {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return { ok: false, error: 'Unauthorized: Super Admin session required.' };
  }
  const cleanEmail = targetEmail?.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid test email address.' };
  }
  if (!payload.subject?.trim() || !payload.headline?.trim()) {
    return { ok: false, error: 'Subject and headline are required.' };
  }

  return await sendSystemEmail({
    to: cleanEmail,
    template: 'PLATFORM_UPDATE',
    subject: `${payload.subject.trim()} [TEST]`,
    props: {
      recipientName: 'Founder',
      badge: payload.badge || 'PLATFORM UPDATE',
      version: payload.version || undefined,
      headline: payload.headline.trim(),
      intro: payload.intro.trim(),
      highlights: (payload.highlights || []).filter(
        (h) => h.title.trim() || h.description.trim()
      ),
      ctaLabel: payload.ctaLabel?.trim() || 'Open Your Workspace',
      ctaUrl: payload.ctaUrl?.trim() || `${EMAIL_DEFAULTS.appUrl}/workspace`,
      closingNote: payload.closingNote?.trim() || undefined,
    },
    metadata: {
      isAdminBroadcastTest: true,
      releaseVersion: payload.version || null,
    },
  });
}

function parseCustomEmailList(raw: string): { email: string; name: string }[] {
  const seen = new Set<string>();
  const results: { email: string; name: string }[] = [];
  const tokens = raw.split(/[\n,;]+/);
  for (const token of tokens) {
    const cleaned = token.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) continue;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      seen.add(cleaned);
      results.push({ email: cleaned, name: 'Founder' });
    }
  }
  return results;
}

/**
 * Dispatches a Platform Update broadcast in rate-limited batches via Resend,
 * recording every delivery in `email_logs`.
 */
export async function dispatchPlatformUpdateBroadcastAction(
  payload: PlatformUpdateBroadcastRequest
): Promise<BroadcastDispatchResult> {
  try {
    const admin = await requireSuperAdmin();
    if (!admin) {
      return {
        ok: false,
        totalTargeted: 0,
        sentCount: 0,
        failedCount: 0,
        error: 'Unauthorized: Super Admin session required.',
      };
    }

    if (!payload.subject?.trim() || !payload.headline?.trim()) {
      return {
        ok: false,
        totalTargeted: 0,
        sentCount: 0,
        failedCount: 0,
        error: 'Subject and headline are required before sending.',
      };
    }

    let recipients: { email: string; name: string }[] = [];

    if (payload.audienceMode === 'CUSTOM_LIST') {
      recipients = parseCustomEmailList(payload.customEmailsRaw || '');
    } else {
      const activeUsersRows = await db
        .select({
          email: users.email,
          name: users.name,
          cohortId: users.cohortId,
          planType: userEntitlements.planType,
        })
        .from(users)
        .leftJoin(userEntitlements, eq(userEntitlements.userId, users.id))
        .where(and(eq(users.status, 'ACTIVE'), isNull(users.deletedAt)));

      const seen = new Set<string>();
      for (const u of activeUsersRows) {
        const emailLower = u.email.trim().toLowerCase();
        if (!emailLower || seen.has(emailLower)) continue;

        if (
          payload.audienceMode === 'PLAN_TYPE' &&
          payload.planTypeFilter &&
          (u.planType || 'FREE_HOOK') !== payload.planTypeFilter
        ) {
          continue;
        }
        if (
          payload.audienceMode === 'COHORT' &&
          payload.cohortIdFilter &&
          u.cohortId !== payload.cohortIdFilter
        ) {
          continue;
        }

        seen.add(emailLower);
        recipients.push({
          email: emailLower,
          name: u.name?.trim() || 'Founder',
        });
      }
    }

    if (recipients.length === 0) {
      return {
        ok: false,
        totalTargeted: 0,
        sentCount: 0,
        failedCount: 0,
        error: 'No valid recipients matched the selected audience.',
      };
    }

    const broadcastId = `bcast_${Date.now()}`;
    const cleanHighlights = (payload.highlights || []).filter(
      (h) => h.title.trim() || h.description.trim()
    );
    const ctaLabel = payload.ctaLabel?.trim() || 'Open Your Workspace';
    const ctaUrl = payload.ctaUrl?.trim() || `${EMAIL_DEFAULTS.appUrl}/workspace`;

    let sentCount = 0;
    let failedCount = 0;
    let isMockDev = false;
    const failures: { email: string; error: string }[] = [];

    // Send in conservative batches of 4 with a 350ms pause to respect Resend rate limits
    const BATCH_SIZE = 4;
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async (recipient) => {
          const res = await sendSystemEmail({
            to: recipient.email,
            template: 'PLATFORM_UPDATE',
            subject: payload.subject.trim(),
            props: {
              recipientName: recipient.name,
              badge: payload.badge?.trim() || 'PLATFORM UPDATE',
              version: payload.version?.trim() || undefined,
              headline: payload.headline.trim(),
              intro: payload.intro.trim(),
              highlights: cleanHighlights,
              ctaLabel,
              ctaUrl,
              closingNote: payload.closingNote?.trim() || undefined,
            },
            metadata: {
              isBroadcast: true,
              broadcastId,
              releaseVersion: payload.version?.trim() || null,
              audienceMode: payload.audienceMode,
              sentByAdmin: admin.email,
            },
          });
          return { recipient, res };
        })
      );

      for (const { recipient, res } of results) {
        if (res.ok) {
          sentCount += 1;
          if (res.isMockDev) isMockDev = true;
        } else {
          failedCount += 1;
          failures.push({
            email: recipient.email,
            error: res.error || 'Dispatch error',
          });
        }
      }

      if (i + BATCH_SIZE < recipients.length) {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }

    return {
      ok: sentCount > 0,
      broadcastId,
      totalTargeted: recipients.length,
      sentCount,
      failedCount,
      isMockDev,
      failures: failures.length > 0 ? failures : undefined,
      error:
        sentCount === 0
          ? failures[0]?.error || 'All broadcast emails failed to send.'
          : undefined,
    };
  } catch (err: unknown) {
    console.error('[dispatchPlatformUpdateBroadcastAction Error]:', err);
    return {
      ok: false,
      totalTargeted: 0,
      sentCount: 0,
      failedCount: 0,
      error: err instanceof Error ? err.message : 'Broadcast failed unexpectedly.',
    };
  }
}

/**
 * Formats pasted bullet points or release notes into structured ReleaseHighlight items.
 */
export async function formatRawNotesToHighlightsAction(
  rawNotes: string
): Promise<{ ok: boolean; highlights: ReleaseHighlight[]; error?: string }> {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return {
      ok: false,
      highlights: [],
      error: 'Unauthorized: Super Admin session required.',
    };
  }

  const lines = rawNotes
    .split('\n')
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length > 2);

  if (lines.length === 0) {
    return {
      ok: false,
      highlights: [],
      error: 'Paste at least one bullet point or note line to format.',
    };
  }

  const highlights: ReleaseHighlight[] = lines.slice(0, 8).map((line) => {
    const lower = line.toLowerCase();
    let tag: ReleaseHighlightTag = 'NEW';
    if (
      /\b(fix|fixed|bug|patch|resolved|issue|crash|error)\b/.test(lower)
    ) {
      tag = 'FIX';
    } else if (
      /\b(improv|faster|better|polish|upgrad|enhanc|updat|smoother|redesign|audit|harden)\b/.test(
        lower
      )
    ) {
      tag = 'IMPROVED';
    }

    // Split into title + description if a separator exists
    const sepMatch = line.match(/^([^:—-]{3,80})\s*[:—-]\s*(.+)$/);
    if (sepMatch) {
      return {
        tag,
        title: sepMatch[1].trim(),
        description: sepMatch[2].trim(),
      };
    }

    return {
      tag,
      title: line.length > 65 ? `${line.slice(0, 62).trim()}...` : line,
      description: line,
    };
  });

  return { ok: true, highlights };
}
