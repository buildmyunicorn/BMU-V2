'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Link2 } from 'lucide-react';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';

type DemoAudienceFilter = 'ALL' | 'FOUNDERS' | 'COHORTS';

interface DemoVideoCardItem {
  id: string;
  variant: 'cohorts' | 'surveys' | 'cofounders' | 'teamlab' | 'ask';
  audience: 'FOUNDERS' | 'COHORTS';
  badge: string;
  duration: string;
  title: string;
  description: string;
  dedicatedHref?: string;
}

const LIBRARY_VIDEOS: DemoVideoCardItem[] = [
  {
    id: 'ask-my-startup',
    variant: 'ask',
    audience: 'FOUNDERS',
    badge: 'Feature Spotlight · AI Sidekick',
    duration: '0:50',
    title: 'Ask My Startup — 5 Expert Lenses on Your Live Plan',
    description:
      'Switch between Co-Founder, Plain Pitch, Grant Officer, Bank Lender, and Investor DD lenses. Every answer cites your real numbers, surveys, and module gaps.',
  },
  {
    id: 'surveys',
    variant: 'surveys',
    audience: 'FOUNDERS',
    badge: 'Feature Spotlight · Module C',
    duration: '0:53',
    title: 'Validate Before You Build — Mom Test Surveys & Waitlist',
    description:
      'Draft bias-free Mom Test questions in 2 minutes, share a hosted waitlist page with a printable QR code, and turn live willingness-to-pay proof into pricing.',
  },
  {
    id: 'co-founders',
    variant: 'cofounders',
    audience: 'FOUNDERS',
    badge: 'Feature Spotlight · Module F',
    duration: '0:49',
    title: '12 Awkward Co-Founder Questions & Equity Split',
    description:
      'Map the 7 Startup Hats, run a private blind-reveal alignment survey before incorporating, and model a transparent cap table with 4-year vesting.',
  },
  {
    id: 'cohorts',
    variant: 'cohorts',
    audience: 'COHORTS',
    badge: 'Institutional Portal · Full Tour',
    duration: '2:53',
    title: 'Cohort Director Command Center',
    description:
      'Onboard an entire accelerator or university batch with one code, filter stalled founders early, review live 12-chapter Master Documents, approve milestones, and export CSV reports.',
    dedicatedHref: '/cohorts/demo',
  },
  {
    id: 'team-lab',
    variant: 'teamlab',
    audience: 'COHORTS',
    badge: 'Accelerators & Universities · Workshop',
    duration: '1:12',
    title: 'Team Lab: Idea Shootout & Live Team Canvas Board',
    description:
      'Put one QR code on the projector — students and founders pitch anonymously, score blind across 4 criteria, reveal the winner, and collaborate on a live 9-block Business Model Canvas.',
  },
];

export function DemoHubLibrary() {
  const [filter, setFilter] = useState<DemoAudienceFilter>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = LIBRARY_VIDEOS.filter((v) =>
    filter === 'ALL' ? true : v.audience === filter
  );

  const handleCopyLink = (id: string) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/demo#${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  return (
    <section id="library" className="mt-16 border-t border-slate-200 pt-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Feature Spotlights &amp; Institutional Demos
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Short, focused walkthroughs of individual modules and our Cohort
            Director &amp; Team Lab workshop tools.
          </p>
        </div>

        {/* Audience Filter Pills */}
        <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
          {[
            { key: 'ALL' as const, label: 'All (5)' },
            { key: 'FOUNDERS' as const, label: 'For Founders (3)' },
            { key: 'COHORTS' as const, label: 'Cohorts & Unis (2)' },
          ].map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {visible.map((item) => (
          <article
            key={item.id}
            id={item.id}
            className="scroll-mt-24 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {item.badge}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-500">
                    {item.duration}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-emerald-300 hover:text-emerald-800"
                    title="Copy direct link to this demo"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" />
                        Share
                      </>
                    )}
                  </button>
                </div>
              </div>

              <h3 className="mt-3 text-lg font-bold tracking-tight text-slate-900">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {item.description}
              </p>

              <div className="mt-5">
                <ProductDemoPlayer
                  variant={item.variant}
                  quality="web"
                  showChapters={true}
                  showDownloadActions={true}
                />
              </div>
            </div>

            {item.dedicatedHref && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-right">
                <Link
                  href={item.dedicatedHref}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Open dedicated watch page →
                </Link>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
