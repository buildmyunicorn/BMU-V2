import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';

export const metadata: Metadata = {
  title: 'Cohort Director Demo — Institutional Command Center | Startup Preflight',
  description:
    'Watch a 2.5-minute live walkthrough of the Startup Preflight Cohort Admin Panel: instant founder onboarding, early-warning filters, live Master Documents, private mentor notes, milestone approvals, and CSV board reporting.',
  openGraph: {
    title: 'Startup Preflight for Cohorts — Director Command Center Walkthrough',
    description:
      'See how accelerators, university incubators, LEOs, New Frontiers, and UK Growth Hubs run investor and grant-ready founder batches from one live portal.',
    images: ['/videos/startup-preflight-cohorts-demo-poster.png'],
  },
};

export default function CohortDemoPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2">
            <BrandLogo size="sm" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/cohorts"
              className="hidden text-sm font-medium text-slate-600 transition hover:text-slate-900 sm:inline-block"
            >
              Cohorts Overview
            </Link>
            <Link
              href="/cohorts#enquire"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
            >
              Enquire About a Cohort
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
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
    </div>
  );
}
