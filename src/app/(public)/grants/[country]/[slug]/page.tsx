import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/db';
import { grantsDirectory } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  ArrowRight,
  ExternalLink,
  Check,
  X,
  AlertCircle,
  CalendarClock,
  ListChecks,
  Printer,
  ChevronRight,
} from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import { ShareGrantButton } from '@/components/marketing/share-grant-button';
import {
  FC_CONTAINER,
  EditorialBreadcrumbs,
  EditorialSectionHeading,
  EditorialClosingBand,
} from '@/components/marketing/editorial-kit';
import {
  ensureDefaultGrantsSeededInDb,
  getFallbackGrantRecords,
} from '@/lib/grants/ensure-grants';

export const revalidate = 3600; // Revalidate every hour (ISR)

interface GrantPageProps {
  params: Promise<{
    country: string;
    slug: string;
  }>;
}

const ALLOWED_GRANT_COUNTRIES = new Set(['ie', 'uk', 'gb']);

const TYPE_LABELS: Record<string, string> = {
  GRANT: 'Grant',
  VOUCHER: 'Voucher',
  EQUITY_MATCH: 'Equity match',
  TAX_RELIEF: 'Tax relief',
  R_AND_D_CREDIT: 'R&D credit',
  STARTUP_LOAN: 'Loan',
};

function formatFundingType(type: string) {
  return (
    TYPE_LABELS[type] ||
    type
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

// Generate static params for supported IE & GB grants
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
    console.error('[generateStaticParams] Failed to prefetch grant routes:', err);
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
}: GrantPageProps): Promise<Metadata> {
  const { country, slug } = await params;
  const normalizedCountry = (country || '').toLowerCase();
  if (!ALLOWED_GRANT_COUNTRIES.has(normalizedCountry)) {
    return {
      title: 'Grant Not Found',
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
        title: 'Grant Not Found',
        robots: { index: false },
      };
    }

    const title = `${grant.grantName} — eligibility, amounts & checklist`;
    const description =
      grant.summary ||
      `Complete guide, caps, and application requirements for ${grant.grantName} offered by ${grant.providerAgency}.`;

    return {
      title,
      description,
      alternates: {
        canonical: `https://startuppreflight.com/grants/${country.toLowerCase()}/${slug}`,
      },
      openGraph: {
        title,
        description,
        url: `https://startuppreflight.com/grants/${country.toLowerCase()}/${slug}`,
        siteName: 'Startup Preflight',
        type: 'article',
        images: [
          {
            url: '/images/og-image.png',
            width: 1200,
            height: 630,
            alt: title,
            type: 'image/png',
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: ['/images/og-image.png'],
      },
    };
  } catch {
    const fallback = getFallbackGrantRecords().find(
      (g) => g.slug === slug && g.countryCode === countryCodeUpper
    );
    if (fallback) {
      return {
        title: `${fallback.grantName} — eligibility, amounts & checklist`,
        description: fallback.summary || '',
      };
    }
    return {
      title: 'Grant Breakdown',
    };
  }
}

export default async function GrantDetailPage({ params }: GrantPageProps) {
  const { country, slug } = await params;
  const normalizedCountry = (country || '').toLowerCase();
  if (!ALLOWED_GRANT_COUNTRIES.has(normalizedCountry)) {
    notFound();
  }
  const countryCodeUpper =
    normalizedCountry === 'uk' ? 'GB' : normalizedCountry.toUpperCase();

  let grant: typeof grantsDirectory.$inferSelect | undefined;
  let relatedGrants: (typeof grantsDirectory.$inferSelect)[] = [];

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

    if (grant) {
      const sameCountry = await db
        .select()
        .from(grantsDirectory)
        .where(
          and(
            eq(grantsDirectory.countryCode, grant.countryCode),
            eq(grantsDirectory.status, 'ACTIVE')
          )
        );
      relatedGrants = sameCountry
        .filter((item) => item.slug !== grant!.slug)
        .slice(0, 3);
    }
  } catch (error) {
    console.error('[GrantDetailPage] DB Query Error:', error);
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

  if (relatedGrants.length === 0) {
    relatedGrants = getFallbackGrantRecords()
      .filter(
        (item) =>
          item.countryCode === grant!.countryCode && item.slug !== grant!.slug
      )
      .slice(0, 3);
  }

  const eligibleExpenses = grant.eligibleCosts || [];
  const ineligibleExpenses = grant.ineligibleCosts || [];
  const applicationRequirements = grant.applicationRequirements || [];
  const disqualificationRedFlags = grant.disqualificationRedFlags || [];

  const countryName =
    grant.countryCode === 'IE'
      ? 'Ireland'
      : grant.countryCode === 'GB'
        ? 'United Kingdom'
        : grant.countryCode;
  const regionHash = grant.countryCode === 'GB' ? 'UK' : 'IE';
  const checklistHref = `/grants/${country.toLowerCase()}/${grant.slug}/checklist`;

  const headlineAmount = grant.maxAmountFormatted.split(' (')[0];
  const cleanTurnaround =
    grant.turnaroundLabel?.replace(/ Evaluation Turnaround| Turnaround/gi, '') ||
    '4–6 weeks';

  // Schema.org Structured Data
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'GovernmentService',
    name: grant.grantName,
    serviceType: 'Startup Grant & Business Funding Support',
    provider: {
      '@type': 'GovernmentOrganization',
      name: grant.providerAgency,
    },
    areaServed: {
      '@type': 'Country',
      name: countryName,
    },
    description: grant.summary,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: grant.currency,
      description: `Funding up to ${grant.maxAmountFormatted} at ${grant.matchRatePercentage}% intervention rate.`,
    },
    url: `https://startuppreflight.com/grants/${country.toLowerCase()}/${slug}`,
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(jsonLd) }}
      />

      <MarketingHeader active="grants" />

      <main className="flex-1">
        {/* HERO + 4 METRICS */}
        <section className={`${FC_CONTAINER} pb-12 pt-12 sm:pt-16`}>
          <EditorialBreadcrumbs
            items={[
              { label: 'Grants', href: '/grants' },
              { label: countryName, href: `/grants#${regionHash}` },
              { label: grant.grantName },
            ]}
          />

          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="text-sm text-slate-500">
                {grant.providerAgency} · {formatFundingType(grant.fundingType)}
                {grant.leoThreeQuoteEnforced ? ' · 3-quote rule' : ''}
              </div>
              <h1 className="mt-3 max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-[48px]">
                {grant.grantName}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-500">
                {grant.summary}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href={checklistHref}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <ListChecks className="h-4 w-4" />
                Open checklist
              </Link>
              <ShareGrantButton
                title={`${grant.grantName} (${grant.countryCode})`}
                description={grant.summary || undefined}
                slug={grant.slug}
                countryCode={grant.countryCode}
                pathType="detail"
                variant="outline"
                className="h-[50px] rounded-xl border-[#E8EAE8] bg-white px-4 text-sm font-medium text-slate-700 hover:bg-[#F6F7F6]"
                buttonText="Share"
              />
            </div>
          </div>

          {/* 4-Cell Metric Strip */}
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#E8EAE8] bg-[#E8EAE8] lg:grid-cols-4">
            <div className="bg-white p-5 sm:p-6">
              <div className="text-xs text-slate-500">Maximum</div>
              <div className="fc-num mt-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                {headlineAmount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {grant.isRepayable ? 'Repayable loan' : 'Non-repayable'}
              </div>
            </div>

            <div className="bg-white p-5 sm:p-6">
              <div className="text-xs text-slate-500">Funding rate</div>
              <div className="fc-num mt-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                {grant.matchRatePercentage
                  ? `${grant.matchRatePercentage}%`
                  : '100%'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                of eligible costs
              </div>
            </div>

            <div className="bg-white p-5 sm:p-6">
              <div className="text-xs text-slate-500">Limits</div>
              <div className="fc-num mt-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                {grant.maxEmployees ? `< ${grant.maxEmployees} staff` : 'SME'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {grant.maxTradingMonths
                  ? `trading < ${grant.maxTradingMonths} months`
                  : 'early-stage'}
              </div>
            </div>

            <div className="bg-white p-5 sm:p-6">
              <div className="text-xs text-slate-500">Decision</div>
              <div className="fc-num mt-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                {cleanTurnaround}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {grant.leoThreeQuoteEnforced
                  ? '3 written quotes'
                  : 'Standard invoicing'}
              </div>
            </div>
          </div>
        </section>

        {/* BODY + STICKY SIDEBAR */}
        <section
          className={`${FC_CONTAINER} grid gap-12 pb-20 lg:grid-cols-[1fr_320px] lg:gap-16`}
        >
          <article className="space-y-10">
            <section
              id="overview"
              className="scroll-mt-24 border-t border-[#E8EAE8] pt-10"
            >
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Who it&rsquo;s for
              </h2>
              <div className="mt-5 max-w-2xl space-y-4 text-[15px] leading-relaxed text-slate-700">
                {grant.descriptionMarkdown ? (
                  grant.descriptionMarkdown
                    .split('\n\n')
                    .map((para: string, idx: number) => {
                      if (para.startsWith('### ')) {
                        return (
                          <h3
                            key={idx}
                            className="pt-2 text-sm font-semibold text-slate-900"
                          >
                            {para.replace('### ', '')}
                          </h3>
                        );
                      }
                      if (para.startsWith('- ')) {
                        const items = para.split('\n- ');
                        return (
                          <ul
                            key={idx}
                            className="list-disc space-y-1.5 pl-5 text-slate-700"
                          >
                            {items.map((it, itemIdx) => (
                              <li key={itemIdx}>{it.replace(/^- /, '')}</li>
                            ))}
                          </ul>
                        );
                      }
                      return <p key={idx}>{para}</p>;
                    })
                ) : (
                  <p>
                    {grant.summary} Best suited to{' '}
                    <strong className="font-medium text-slate-900">
                      {(grant.stageFit || 'early-stage').toLowerCase()}
                    </strong>{' '}
                    companies based in {countryName}
                    {grant.maxEmployees
                      ? ` with fewer than ${grant.maxEmployees} staff`
                      : ''}
                    .
                  </p>
                )}
              </div>
            </section>

            <section
              id="costs"
              className="scroll-mt-24 border-t border-[#E8EAE8] pt-10"
            >
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                What it pays for
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E8EAE8] bg-white p-5">
                  <div className="mb-4 text-sm font-medium text-slate-900">
                    Funded
                  </div>
                  <ul className="space-y-3">
                    {eligibleExpenses.length > 0 ? (
                      eligibleExpenses.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-[15px] text-slate-700"
                        >
                          <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700" />
                          <span>{item}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-sm text-slate-500">
                        Consult official guidelines for eligible costs.
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[#E8EAE8] bg-[#F6F7F6] p-5">
                  <div className="mb-4 text-sm font-medium text-slate-900">
                    Not funded
                  </div>
                  <ul className="space-y-3">
                    {ineligibleExpenses.length > 0 ? (
                      ineligibleExpenses.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-[15px] text-slate-700"
                        >
                          <X className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                          <span>{item}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-sm text-slate-500">
                        Retrospective expenditure prior to formal approval.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </section>

            {applicationRequirements.length > 0 && (
              <section
                id="documents"
                className="scroll-mt-24 border-t border-[#E8EAE8] pt-10"
              >
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  What you&rsquo;ll need
                </h2>
                <ol className="mt-5 divide-y divide-[#E8EAE8] rounded-2xl border border-[#E8EAE8] bg-white">
                  {applicationRequirements.map((doc, idx) => (
                    <li
                      key={idx}
                      className="flex items-center gap-4 px-5 py-4 text-[15px] text-slate-800"
                    >
                      <span className="fc-num text-xs text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="flex-1">{doc}</span>
                    </li>
                  ))}
                </ol>
                <Link
                  href={checklistHref}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800 hover:underline"
                >
                  Track these in the checklist
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </section>
            )}

            {disqualificationRedFlags.length > 0 && (
              <section
                id="flags"
                className="scroll-mt-24 border-t border-[#E8EAE8] pt-10"
              >
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  Common reasons for rejection
                </h2>
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <ul className="space-y-3">
                    {disqualificationRedFlags.map((flag, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-[15px] text-slate-800"
                      >
                        <AlertCircle className="mt-1 h-4 w-4 shrink-0 text-amber-700" />
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <section
              id="timing"
              className="scroll-mt-24 border-t border-[#E8EAE8] pt-10"
            >
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                When the money arrives
              </h2>
              <div className="mt-5 flex items-start gap-4 rounded-2xl bg-[#F6F7F6] p-5">
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                <p className="text-[15px] leading-relaxed text-slate-700">
                  {grant.reimbursementWarning}
                </p>
              </div>
              {grant.leoThreeQuoteEnforced && (
                <p className="mt-4 text-sm text-slate-500">
                  Need three quotes? The 3-Quote Concierge in Modules D and E
                  requests them for you.
                </p>
              )}
            </section>

            <p className="border-t border-[#E8EAE8] pt-6 text-xs text-slate-400">
              Verified against the official source in{' '}
              <span className="fc-num">January 2026</span>. Not financial advice.
            </p>
          </article>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl bg-slate-900 p-6 text-white">
              <div className="text-base font-semibold">
                Check your fit in a minute.
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Module A scores your idea against this scheme. Free.
              </p>
              <Link
                href="/register"
                className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Start Module A Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="mt-3 text-center text-xs text-slate-500">
                No credit card
              </div>
            </div>

            <div className="mt-4 divide-y divide-[#E8EAE8] rounded-2xl border border-[#E8EAE8] bg-white text-sm">
              <Link
                href={checklistHref}
                className="flex items-center justify-between px-5 py-4 transition hover:bg-[#F6F7F6]"
              >
                <span className="flex items-center gap-3 text-slate-700">
                  <Printer className="h-4 w-4 text-slate-400" />
                  Printable checklist
                </span>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
              {grant.officialUrl && /^https?:\/\//i.test(grant.officialUrl) && (
                <a
                  href={grant.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-5 py-4 transition hover:bg-[#F6F7F6]"
                >
                  <span className="flex items-center gap-3 text-slate-700">
                    <ExternalLink className="h-4 w-4 text-slate-400" />
                    Official programme
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </a>
              )}
            </div>

            <nav className="mt-8 hidden lg:block">
              <div className="text-xs text-slate-400">On this page</div>
              <div className="mt-3 space-y-2 text-sm text-slate-500">
                <a href="#overview" className="block hover:text-slate-900">
                  Who it&rsquo;s for
                </a>
                <a href="#costs" className="block hover:text-slate-900">
                  What it pays for
                </a>
                {applicationRequirements.length > 0 && (
                  <a href="#documents" className="block hover:text-slate-900">
                    What you&rsquo;ll need
                  </a>
                )}
                {disqualificationRedFlags.length > 0 && (
                  <a href="#flags" className="block hover:text-slate-900">
                    Rejection reasons
                  </a>
                )}
                <a href="#timing" className="block hover:text-slate-900">
                  Payment timing
                </a>
              </div>
            </nav>
          </aside>
        </section>

        {/* RELATED SCHEMES */}
        {relatedGrants.length > 0 && (
          <section className="border-t border-[#E8EAE8] bg-[#F6F7F6]">
            <div className={`${FC_CONTAINER} py-16 sm:py-20`}>
              <div className="flex items-end justify-between gap-4">
                <EditorialSectionHeading title={`More in ${countryName}`} />
                <Link
                  href={`/grants#${regionHash}`}
                  className="hidden text-sm font-medium text-emerald-800 hover:underline sm:inline"
                >
                  All schemes
                </Link>
              </div>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {relatedGrants.map((rel) => (
                  <Link
                    key={rel.slug}
                    href={`/grants/${rel.countryCode.toLowerCase()}/${rel.slug}`}
                    className="group rounded-2xl border border-[#E8EAE8] bg-white p-6 transition hover:border-slate-300"
                  >
                    <div className="text-xs text-slate-500">
                      {rel.providerAgency}
                    </div>
                    <div className="mt-2 text-[15px] font-medium text-slate-900 group-hover:text-emerald-800">
                      {rel.grantName}
                    </div>
                    <div className="fc-num mt-4 text-sm text-slate-900">
                      {rel.maxAmountFormatted.split(' (')[0]}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="pt-20 sm:pt-24">
          <EditorialClosingBand
            title="Build the plan this assessor wants."
            subtitle={`Module L compiles the ${grant.grantName} format from your answers.`}
          />
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
