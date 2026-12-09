import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';
import { DemoHubLibrary } from '@/components/marketing/demo-hub-client';

export const metadata: Metadata = {
  title: 'Product Demos & Interactive Walkthroughs | Startup Preflight',
  description:
    'Watch live walkthroughs of Startup Preflight: the 12-module business plan builder, Ask My Startup AI, Mom Test customer validation surveys, co-founder alignment, Cohort Director Command Center, and Team Lab workshops.',
  keywords: [
    'Startup Preflight demo',
    'business plan software walkthrough',
    'Mom Test survey builder demo',
    'co-founder alignment survey',
    'accelerator cohort management software',
    'AI business plan builder',
    'LEO and Innovate UK grant software',
  ],
  alternates: {
    canonical: 'https://startuppreflight.com/demo',
  },
  openGraph: {
    type: 'website',
    url: 'https://startuppreflight.com/demo',
    siteName: 'Startup Preflight',
    title: 'Startup Preflight — Product Demos & Feature Spotlights',
    description:
      'See how founders, accelerators, and universities go from raw idea to validated, investor and grant-ready business plans.',
    images: [
      {
        url: 'https://startuppreflight.com/videos/startup-preflight-demo-poster.png',
        width: 1920,
        height: 1080,
        alt: 'Startup Preflight Product Walkthrough Video',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Startup Preflight — Product Demos & Feature Spotlights',
    description:
      'Watch live walkthroughs of our 12-module founder workspace, Ask My Startup AI, Mom Test surveys, and Cohort Director portal.',
    images: [
      'https://startuppreflight.com/videos/startup-preflight-demo-poster.png',
    ],
  },
};

const DEMO_HUB_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'VideoObject',
      name: 'Startup Preflight — Full 12-Module Founder Platform Walkthrough',
      description:
        'A 2-minute interactive walkthrough showing how founders go from raw idea to Mom Test customer validation, co-founder alignment, 3-year visual financials, equity-free grants, and a compiled investor or grant-ready business plan.',
      thumbnailUrl: [
        'https://startuppreflight.com/videos/startup-preflight-demo-poster.png',
      ],
      uploadDate: '2026-12-09T12:00:00Z',
      duration: 'PT2M43S',
      contentUrl:
        'https://startuppreflight.com/videos/startup-preflight-demo-1080p.mp4',
      embedUrl: 'https://startuppreflight.com/demo',
      publisher: {
        '@type': 'Organization',
        name: 'Startup Preflight',
        url: 'https://startuppreflight.com',
      },
      hasPart: [
        { '@type': 'Clip', name: 'Overview', startOffset: 0, endOffset: 23, url: 'https://startuppreflight.com/demo' },
        { '@type': 'Clip', name: 'Idea & Concept Canvas', startOffset: 23, endOffset: 45, url: 'https://startuppreflight.com/demo' },
        { '@type': 'Clip', name: 'Mom Test Surveys & Waitlist', startOffset: 45, endOffset: 68, url: 'https://startuppreflight.com/demo#surveys' },
        { '@type': 'Clip', name: 'Co-Founder Alignment & Equity Split', startOffset: 68, endOffset: 87, url: 'https://startuppreflight.com/demo#co-founders' },
        { '@type': 'Clip', name: '3-Year Visual Financials', startOffset: 87, endOffset: 108, url: 'https://startuppreflight.com/demo' },
        { '@type': 'Clip', name: 'Grants & Tax Reliefs', startOffset: 108, endOffset: 130, url: 'https://startuppreflight.com/demo' },
        { '@type': 'Clip', name: 'Business Plan Compiler & Audit', startOffset: 130, endOffset: 163, url: 'https://startuppreflight.com/demo' },
      ],
    },
    {
      '@type': 'VideoObject',
      name: 'Ask My Startup — 5 Expert AI Lenses Grounded in Your Plan',
      description:
        'See how Ask My Startup answers tough Grant Officer, Investor DD, Bank Lender, and Co-Founder questions grounded strictly in your saved Master Document with clickable module citations.',
      thumbnailUrl: [
        'https://startuppreflight.com/videos/startup-preflight-ask-demo-poster.png',
      ],
      uploadDate: '2026-12-09T12:00:00Z',
      duration: 'PT50S',
      contentUrl:
        'https://startuppreflight.com/videos/startup-preflight-ask-demo-1080p.mp4',
      embedUrl: 'https://startuppreflight.com/demo#ask-my-startup',
    },
    {
      '@type': 'VideoObject',
      name: 'Validate Before You Build — Mom Test Surveys & Waitlist Engine',
      description:
        'Draft bias-free Mom Test customer discovery surveys in 2 minutes, publish a hosted waitlist page with a printable QR code, and turn live willingness-to-pay proof into pricing.',
      thumbnailUrl: [
        'https://startuppreflight.com/videos/startup-preflight-surveys-demo-poster.png',
      ],
      uploadDate: '2026-12-09T12:00:00Z',
      duration: 'PT53S',
      contentUrl:
        'https://startuppreflight.com/videos/startup-preflight-surveys-demo-1080p.mp4',
      embedUrl: 'https://startuppreflight.com/demo#surveys',
    },
    {
      '@type': 'VideoObject',
      name: '12 Awkward Co-Founder Questions & Equity Split Calculator',
      description:
        'Map the 7 Startup Hats, run a private blind-reveal alignment survey, and model a fair cap table with 4-year vesting before incorporating.',
      thumbnailUrl: [
        'https://startuppreflight.com/videos/startup-preflight-cofounders-demo-poster.png',
      ],
      uploadDate: '2026-12-09T12:00:00Z',
      duration: 'PT49S',
      contentUrl:
        'https://startuppreflight.com/videos/startup-preflight-cofounders-demo-1080p.mp4',
      embedUrl: 'https://startuppreflight.com/demo#co-founders',
    },
    {
      '@type': 'VideoObject',
      name: 'Team Lab — Idea Shootout & Live Multiplayer Team Canvas Board',
      description:
        'Live workshop toolkit for accelerators and universities: QR code room join with zero accounts, anonymous Idea Shootout with blind 4-axis scoring, and a live 9-block Business Model Canvas.',
      thumbnailUrl: [
        'https://startuppreflight.com/videos/startup-preflight-teamlab-demo-poster.png',
      ],
      uploadDate: '2026-12-09T12:00:00Z',
      duration: 'PT1M12S',
      contentUrl:
        'https://startuppreflight.com/videos/startup-preflight-teamlab-demo-1080p.mp4',
      embedUrl: 'https://startuppreflight.com/demo#team-lab',
    },
  ],
};

export default function PublicDemoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(DEMO_HUB_JSON_LD) }}
      />
      <MarketingHeader active="demo" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8 sm:py-16">
        {/* Featured Full Platform Walkthrough */}
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            Featured Walkthrough · 2 min 43 sec
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            See Startup Preflight in action
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Start with our full 12-module founder walkthrough below, or explore
            focused spotlights on Mom Test surveys, co-founder alignment, our
            Cohort Director portal, and live Team Lab workshops.
          </p>
        </div>

        <div className="mt-8">
          <ProductDemoPlayer
            variant="founder"
            quality="hd"
            showChapters={true}
            showDownloadActions={true}
          />
        </div>

        {/* Concise highlights strip */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: 'Capture First, Expand Second',
              desc: 'Turn plain-English answers into a 1-page Concept Canvas, customer proof, and blind-spot checks.',
            },
            {
              title: 'No-Spreadsheet Financials',
              desc: 'Interactive 3-year breakeven charts, What-If stress tests, and 36-month cashflow localized for IE, UK & Global.',
            },
            {
              title: 'Grant & Investor Ready',
              desc: 'Compile live financials and survey evidence into official grant packs or standard investor plans with a contradiction audit.',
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

        {/* Filterable Video Library (All Spotlights + Cohorts + Team Lab) */}
        <DemoHubLibrary />

        {/* Bottom CTA */}
        <div className="mt-16 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">
              Ready to try Module A free — or book a cohort sandbox?
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Founders can build their Concept Canvas free in 10 minutes;
              accelerators and universities can request a live sandbox cohort.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/cohorts#enquire"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Enquire About Cohorts
            </Link>
            <Link
              href="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Start Module A Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
