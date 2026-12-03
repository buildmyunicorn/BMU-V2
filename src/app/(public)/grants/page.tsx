import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { db } from '@/db';
import { grantsDirectory } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';
import { GrantsDirectoryClient } from '@/components/marketing/grants-directory-client';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialPageHeader,
  EditorialSectionHeading,
  EditorialFaqAccordion,
} from '@/components/marketing/editorial-kit';
import type { GrantDirectoryRecord } from '@/app/actions/admin-grants';
import {
  ensureDefaultGrantsSeededInDb,
  getFallbackGrantRecords,
} from '@/lib/grants/ensure-grants';

export const revalidate = 3600; // Revalidate every hour (ISR)

export const metadata: Metadata = {
  title: 'Startup grants, loans & tax relief — Ireland & UK',
  description:
    'Plain-English limits, amounts, eligible expenditure schedules, and assessor checklists for LEO, Enterprise Ireland, Innovate UK, Start Up Loans, and SEIS.',
  keywords: [
    'startup grants',
    'Irish startup grants',
    'LEO feasibility grant',
    'Enterprise Ireland PSSF',
    'UK startup loans',
    'Innovate UK Smart Grant',
    'SEIS tax relief',
    'government grant funding',
    'founder grants directory',
  ],
  alternates: {
    canonical: 'https://startuppreflight.com/grants',
  },
  openGraph: {
    title: 'Startup Grants, Loans & Tax Relief — Ireland & UK',
    description:
      'Plain-English limits, amounts, and assessor checklists for Ireland and the UK.',
    url: 'https://startuppreflight.com/grants',
    siteName: 'Startup Preflight',
    type: 'website',
    images: [
      {
        url: '/images/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Startup Grants & Funding Directory (Ireland & UK)',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Startup Grants, Loans & Tax Relief — Ireland & UK',
    description:
      'Plain-English limits, amounts, and assessor checklists for Ireland and the UK.',
    images: ['/images/og-image.png'],
  },
};

const DIRECTORY_FAQS = [
  {
    question: 'How often is it updated?',
    answer:
      'Each scheme is checked against the official source at least quarterly. The verified date is shown on every page.',
  },
  {
    question: 'Do you submit applications for me?',
    answer:
      'No. We help you prepare the plan, documents, and checklist. You submit through the official portal.',
  },
  {
    question: 'Is a grant guaranteed if I qualify?',
    answer:
      'No. Assessors score every application independently. Meeting the limits only means you are eligible to apply.',
  },
];

export default async function GrantsDirectoryPage() {
  let grants: GrantDirectoryRecord[] = [];

  try {
    await ensureDefaultGrantsSeededInDb();

    grants = await db
      .select()
      .from(grantsDirectory)
      .where(eq(grantsDirectory.status, 'ACTIVE'))
      .orderBy(desc(grantsDirectory.updatedAt));
  } catch (error) {
    console.error('[GrantsDirectoryPage] Database read error:', error);
  }

  if (!grants || grants.length === 0) {
    grants = getFallbackGrantRecords();
  }

  const supportedCount = grants.filter(
    (g) => g.countryCode === 'IE' || g.countryCode === 'GB'
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader active="grants" />

      <main className="flex-1">
        <EditorialPageHeader
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Grants' },
          ]}
          title="Grants, loans and tax relief for founders."
          subtitle="Plain-English limits, amounts and assessor checklists for Ireland and the UK."
          aside={
            <div className="text-sm text-slate-500">
              <span className="fc-num text-slate-900">{supportedCount}</span>{' '}
              schemes · verified{' '}
              <span className="fc-num text-slate-900">Jan 2026</span>
            </div>
          }
        />

        <section className={`${FC_CONTAINER} pb-20 sm:pb-24`}>
          <GrantsDirectoryClient initialGrants={grants} />
        </section>

        {/* Eligibility Hook */}
        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div
            className={`${FC_CONTAINER} grid gap-10 py-20 lg:grid-cols-2 lg:items-center lg:gap-16`}
          >
            <div>
              <EditorialSectionHeading
                title="Not sure which ones fit?"
                subtitle="Module A checks your idea against every scheme here, free."
              />
              <div className="mt-8">
                <Link
                  href="/register"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
                >
                  Start Module A Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EAE8] bg-white p-6 sm:p-7">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-slate-900">
                  Kiln &amp; Co. · Galway
                </span>
                <span className="text-slate-500">
                  <span className="fc-num font-semibold text-slate-900">4</span>{' '}
                  matches
                </span>
              </div>
              <div className="mt-5 divide-y divide-[#E8EAE8]">
                {(
                  [
                    ['LEO Feasibility', 'Likely', 92],
                    ['Digital & AI Voucher', 'Likely', 88],
                    ['SURE & EII', 'Possible', 64],
                    ['New Frontiers', 'Unlikely', 22],
                  ] as [string, string, number][]
                ).map(([name, label, pct]) => (
                  <div key={name} className="flex items-center gap-4 py-3">
                    <span className="flex-1 text-sm text-slate-900">{name}</span>
                    <span
                      className={`w-20 text-xs ${
                        pct > 80
                          ? 'text-emerald-700'
                          : pct > 50
                            ? 'text-slate-600'
                            : 'text-slate-400'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="h-1.5 w-24 rounded-full bg-[#F6F7F6]">
                      <span
                        className={`block h-1.5 rounded-full ${
                          pct > 50 ? 'bg-emerald-700' : 'bg-slate-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="fc-num w-10 text-right text-xs text-slate-500">
                      {pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="About this directory." />
          <EditorialFaqAccordion items={DIRECTORY_FAQS} />
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
