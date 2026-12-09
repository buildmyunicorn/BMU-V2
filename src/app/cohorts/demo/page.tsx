import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';

export const metadata: Metadata = {
  title: 'Cohort Director Demo — Institutional Command Center | Startup Preflight',
  description:
    'Watch a 2.5-minute live walkthrough of the Startup Preflight Cohort Admin Panel: instant founder onboarding, early-warning filters, live Master Documents, private mentor notes, milestone approvals, and CSV board reporting.',
  keywords: [
    'accelerator cohort management software',
    'university incubator platform',
    'startup cohort tracking dashboard',
    'New Frontiers cohort software',
    'LEO enterprise program software',
    'UK Growth Hub startup portal',
  ],
  alternates: {
    canonical: 'https://startuppreflight.com/cohorts/demo',
  },
  openGraph: {
    type: 'website',
    url: 'https://startuppreflight.com/cohorts/demo',
    siteName: 'Startup Preflight',
    title: 'Startup Preflight for Cohorts — Director Command Center Walkthrough',
    description:
      'See how accelerators, university incubators, LEOs, New Frontiers, and UK Growth Hubs run investor and grant-ready founder batches from one live portal.',
    images: [
      {
        url: 'https://startuppreflight.com/videos/startup-preflight-cohorts-demo-poster.png',
        width: 1920,
        height: 1080,
        alt: 'Startup Preflight Cohort Director Command Center Demo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Startup Preflight for Cohorts — Director Command Center Walkthrough',
    description:
      'Live walkthrough of cohort onboarding, early-warning filters, 12-chapter Master Documents, mentor notes, milestone gates, and CSV reporting.',
    images: [
      'https://startuppreflight.com/videos/startup-preflight-cohorts-demo-poster.png',
    ],
  },
};

const COHORT_DEMO_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: 'Startup Preflight for Cohorts — Institutional Director Command Center Walkthrough',
  description:
    'A 2.5-minute walkthrough showing how accelerators, university incubators, Local Enterprise Offices, New Frontiers, and UK Growth Hubs manage founder batches, review live Master Documents, approve milestone gates, and export board reports.',
  thumbnailUrl: [
    'https://startuppreflight.com/videos/startup-preflight-cohorts-demo-poster.png',
  ],
  uploadDate: '2026-12-09T12:00:00Z',
  duration: 'PT2M53S',
  contentUrl:
    'https://startuppreflight.com/videos/startup-preflight-cohorts-demo-1080p.mp4',
  embedUrl: 'https://startuppreflight.com/cohorts/demo',
  publisher: {
    '@type': 'Organization',
    name: 'Startup Preflight',
    url: 'https://startuppreflight.com',
  },
  hasPart: [
    { '@type': 'Clip', name: 'Overview', startOffset: 0, endOffset: 25, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: 'Cohort Onboarding & KPIs', startOffset: 25, endOffset: 47, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: 'Live Roster & Early-Warning Filters', startOffset: 47, endOffset: 73, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: '12-Chapter Startup Master Document', startOffset: 73, endOffset: 97, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: 'Private Mentor Notes & Staff Invites', startOffset: 97, endOffset: 118, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: 'Milestone Gates & Approvals', startOffset: 118, endOffset: 140, url: 'https://startuppreflight.com/cohorts/demo' },
    { '@type': 'Clip', name: 'Board & Funder CSV Export', startOffset: 140, endOffset: 173, url: 'https://startuppreflight.com/cohorts/demo' },
  ],
};

export default function CohortDemoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(COHORT_DEMO_JSON_LD),
        }}
      />
      <MarketingHeader active="demo" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            Institutional Cohort Portal · 2 min 53 sec
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            See the Cohort Director Command Center in action
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Watch how accelerators, university incubators, Local Enterprise
            Offices, New Frontiers, and UK Growth Hubs onboard an entire batch
            in minutes, spot stalled founders early, review live Master
            Documents, and approve partner milestones.
          </p>
        </div>

        <div className="mt-8">
          <ProductDemoPlayer
            variant="cohorts"
            quality="hd"
            showChapters={true}
            showDownloadActions={true}
          />
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: 'Live Dropout & Readiness Radar',
              desc: 'Filter your entire batch by Needs Attention, Grant Ready, or Milestone Claimed in one click.',
            },
            {
              title: '1-Click Master Documents',
              desc: 'Open any founder’s live brief, customer survey proof, and 3-year financials before mentoring sessions.',
            },
            {
              title: 'Mentors, Milestones & CSV Export',
              desc: 'Invite external mentors via magic links, leave private staff notes, approve rewards, and export board reports.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                {item.title}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">
              Want a sandbox cohort for your directors &amp; mentors?
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              We’ll spin up a private demo batch tailored to your accelerator,
              university hub, or enterprise program.
            </p>
          </div>
          <Link
            href="/cohorts#enquire"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
          >
            Book a Cohort Walkthrough
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
