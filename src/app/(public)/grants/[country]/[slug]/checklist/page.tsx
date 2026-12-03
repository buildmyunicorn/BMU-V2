import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/db';
import { grantsDirectory } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  ensureDefaultGrantsSeededInDb,
  getFallbackGrantRecords,
} from '@/lib/grants/ensure-grants';
import {
  GrantChecklistClient,
  type ChecklistItem,
} from '@/components/marketing/grant-checklist-client';

export const revalidate = 3600; // ISR 1 hour

interface GrantChecklistPageProps {
  params: Promise<{
    country: string;
    slug: string;
  }>;
}

const ALLOWED_GRANT_COUNTRIES = new Set(['ie', 'uk', 'gb']);

export async function generateStaticParams() {
  const paramsMap = new Map<string, { country: string; slug: string }>();

  for (const fallback of getFallbackGrantRecords()) {
    const cc = fallback.countryCode.toLowerCase();
    if (ALLOWED_GRANT_COUNTRIES.has(cc)) {
      paramsMap.set(fallback.slug, {
        country: cc,
        slug: fallback.slug,
      });
    }
  }

  try {
    const grants = await db
      .select({
        countryCode: grantsDirectory.countryCode,
        slug: grantsDirectory.slug,
      })
      .from(grantsDirectory)
      .where(eq(grantsDirectory.status, 'ACTIVE'));

    for (const g of grants) {
      const cc = (g.countryCode || 'IE').toLowerCase();
      if (g.slug && ALLOWED_GRANT_COUNTRIES.has(cc)) {
        paramsMap.set(g.slug, {
          country: cc,
          slug: g.slug,
        });
      }
    }
  } catch (err) {
    console.error('[generateStaticParams Checklist] Failed to prefetch routes:', err);
  }

  return Array.from(paramsMap.values());
}

function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export async function generateMetadata({
  params,
}: GrantChecklistPageProps): Promise<Metadata> {
  const { country, slug } = await params;
  const normalizedCountry = (country || '').toLowerCase();
  if (!ALLOWED_GRANT_COUNTRIES.has(normalizedCountry)) {
    return {
      title: 'Grant Checklist Not Found',
      robots: { index: false },
    };
  }
  const countryCodeUpper =
    normalizedCountry === 'uk' ? 'GB' : normalizedCountry.toUpperCase();

  try {
    let grant = await db.query.grantsDirectory.findFirst({
      where: and(
        eq(grantsDirectory.slug, slug),
        eq(grantsDirectory.countryCode, countryCodeUpper),
        eq(grantsDirectory.status, 'ACTIVE')
      ),
    });

    if (!grant) {
      grant = await db.query.grantsDirectory.findFirst({
        where: and(
          eq(grantsDirectory.slug, slug),
          eq(grantsDirectory.status, 'ACTIVE')
        ),
      });
    }

    if (!grant) {
      grant =
        getFallbackGrantRecords().find(
          (g) =>
            g.slug === slug &&
            (g.countryCode === countryCodeUpper || countryCodeUpper === 'UK')
        ) || getFallbackGrantRecords().find((g) => g.slug === slug);
    }

    if (!grant) {
      return {
        title: 'Grant Checklist Not Found',
        robots: { index: false },
      };
    }

    const title = `${grant.grantName} application checklist`;
    const description = `Interactive readiness checklist and required documents schedule for ${grant.grantName} offered by ${grant.providerAgency}.`;

    return {
      title,
      description,
      alternates: {
        canonical: `https://startuppreflight.com/grants/${country.toLowerCase()}/${slug}/checklist`,
      },
      openGraph: {
        title,
        description,
        url: `https://startuppreflight.com/grants/${country.toLowerCase()}/${slug}/checklist`,
        siteName: 'Startup Preflight',
        type: 'article',
      },
    };
  } catch {
    const fallback = getFallbackGrantRecords().find(
      (g) => g.slug === slug && g.countryCode === countryCodeUpper
    );
    if (fallback) {
      return {
        title: `${fallback.grantName} application checklist`,
        description: fallback.summary || '',
      };
    }
    return {
      title: 'Grant Application Checklist',
    };
  }
}

export default async function GrantChecklistPage({
  params,
}: GrantChecklistPageProps) {
  const { country, slug } = await params;
  const normalizedCountry = (country || '').toLowerCase();
  if (!ALLOWED_GRANT_COUNTRIES.has(normalizedCountry)) {
    notFound();
  }
  const countryCodeUpper =
    normalizedCountry === 'uk' ? 'GB' : normalizedCountry.toUpperCase();

  let grant: typeof grantsDirectory.$inferSelect | undefined;

  try {
    await ensureDefaultGrantsSeededInDb();

    grant = await db.query.grantsDirectory.findFirst({
      where: and(
        eq(grantsDirectory.slug, slug),
        eq(grantsDirectory.countryCode, countryCodeUpper),
        eq(grantsDirectory.status, 'ACTIVE')
      ),
    });

    if (!grant) {
      grant = await db.query.grantsDirectory.findFirst({
        where: and(
          eq(grantsDirectory.slug, slug),
          eq(grantsDirectory.status, 'ACTIVE')
        ),
      });
    }
  } catch (error) {
    console.error('[GrantChecklistPage] DB Query Error:', error);
  }

  if (!grant) {
    grant =
      getFallbackGrantRecords().find(
        (g) =>
          g.slug === slug &&
          (g.countryCode === countryCodeUpper || countryCodeUpper === 'UK')
      ) || getFallbackGrantRecords().find((g) => g.slug === slug);
  }

  if (!grant) {
    notFound();
  }

  // Synthesize structured checklist items across 4 practical categories
  const checklistItems: ChecklistItem[] = [];

  // 1. Eligibility
  checklistItems.push({
    id: 'stage-location',
    category: '1. Eligibility',
    title: `Company registered and based in ${
      grant.countryCode === 'IE'
        ? 'Ireland'
        : grant.countryCode === 'GB'
          ? 'the United Kingdom'
          : grant.countryCode
    }`,
    description: `Commercial premises or trading address registered within the jurisdiction of ${grant.providerAgency}.`,
    isCrucial: true,
  });

  if (grant.maxEmployees) {
    checklistItems.push({
      id: 'headcount-cap',
      category: '1. Eligibility',
      title: `Fewer than ${grant.maxEmployees} employees`,
      description: `Official limit of fewer than ${grant.maxEmployees} full-time staff (including active founder-directors).`,
      isCrucial: true,
    });
  }

  if (grant.maxTradingMonths) {
    checklistItems.push({
      id: 'trading-age-cap',
      category: '1. Eligibility',
      title: `Trading for less than ${grant.maxTradingMonths} months`,
      description: `Within the establishment window since commencement of commercial sales or incorporation.`,
      isCrucial: false,
    });
  }

  // 2. Document pack
  if (grant.applicationRequirements && grant.applicationRequirements.length > 0) {
    grant.applicationRequirements.forEach((req, idx) => {
      checklistItems.push({
        id: `doc-req-${idx}`,
        category: '2. Document pack',
        title: req,
        description: '',
        isCrucial:
          idx < 2 ||
          req.toLowerCase().includes('form') ||
          req.toLowerCase().includes('tax'),
      });
    });
  } else {
    checklistItems.push(
      {
        id: 'doc-application-form',
        category: '2. Document pack',
        title: 'Completed official application form',
        description: '',
        isCrucial: true,
      },
      {
        id: 'doc-business-plan',
        category: '2. Document pack',
        title: 'Structured business plan',
        description: '',
        isCrucial: true,
      },
      {
        id: 'doc-financial-projections',
        category: '2. Document pack',
        title: '3-year financial forecast & cashflow',
        description: '',
        isCrucial: true,
      }
    );
  }

  // 3. Procurement
  if (grant.leoThreeQuoteEnforced) {
    checklistItems.push(
      {
        id: 'quotes-three-vetted',
        category: '3. Procurement',
        title: 'Three independent written quotes per supplier cost',
        description:
          'Independent quotations from registered businesses for consultancy, software build, or equipment.',
        isCrucial: true,
      },
      {
        id: 'quotes-arms-length',
        category: '3. Procurement',
        title: 'Confirmation suppliers are not connected to you',
        description:
          'Zero financial, family, or shareholding link between suppliers and any director or founder.',
        isCrucial: false,
      }
    );
  } else {
    checklistItems.push({
      id: 'quotes-standard-spec',
      category: '3. Procurement',
      title: 'Itemised supplier cost breakdown',
      description:
        'Written supplier proposals detailing scope of work, deliverables, and fees.',
    });
  }

  // 4. Budget & match
  if (['GRANT', 'VOUCHER'].includes(grant.fundingType)) {
    if (grant.matchRatePercentage && grant.matchRatePercentage < 100) {
      const founderMatch = 100 - grant.matchRatePercentage;
      checklistItems.push({
        id: 'funding-match-proof',
        category: '4. Budget & match',
        title: `Proof of ${founderMatch}% matching funds`,
        description: `Access to the remaining ${founderMatch}% co-funding verified via bank statement.`,
        isCrucial: true,
      });
    }
    checklistItems.push({
      id: 'funding-no-prior-spend',
      category: '4. Budget & match',
      title: 'No spend before formal approval',
      description:
        'No deposits, invoices, or purchase orders signed or paid before receiving the Letter of Offer.',
      isCrucial: true,
    });
  } else {
    checklistItems.push({
      id: 'funding-records',
      category: '4. Budget & match',
      title: 'Records kept for every claimed cost',
      description:
        'Contemporaneous invoices, payroll records, and receipts retained for audit.',
      isCrucial: true,
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: `How to Apply for ${grant.grantName} — Checklist & Requirements`,
    description: `Complete application readiness checklist and required documents schedule for ${grant.grantName} offered by ${grant.providerAgency}.`,
    step: checklistItems.map((item, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: item.title,
      text: item.description || item.title,
    })),
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(jsonLd) }}
      />

      <MarketingHeader active="grants" />

      <main className="flex-1">
        <GrantChecklistClient
          grant={{
            slug: grant.slug,
            countryCode: grant.countryCode,
            grantName: grant.grantName,
            providerAgency: grant.providerAgency,
            fundingType: grant.fundingType,
            maxAmountFormatted: grant.maxAmountFormatted,
            turnaroundLabel: grant.turnaroundLabel,
            leoThreeQuoteEnforced: grant.leoThreeQuoteEnforced,
            reimbursementWarning: grant.reimbursementWarning,
          }}
          checklistItems={checklistItems}
        />
      </main>

      <MarketingFooter />
    </div>
  );
}
