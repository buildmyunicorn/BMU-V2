import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';

export const metadata: Metadata = {
  title: 'Product Demo — 2-Minute Walkthrough | Startup Preflight',
  description:
    'Watch a 2-minute interactive walkthrough of Startup Preflight: 12 guided modules from raw idea to customer validation, 3-year visual financials, equity-free grants, and investor-ready business plans.',
  openGraph: {
    title: 'Startup Preflight — 2-Minute Product Walkthrough',
    description:
      'See how founders go from raw idea to validated, investor and grant-ready business plans in one guided 12-module workspace.',
    images: ['/videos/startup-preflight-demo-poster.png'],
  },
};

export default function PublicDemoPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Minimal editorial header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2">
            <BrandLogo size="sm" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden text-sm font-medium text-slate-600 transition hover:text-slate-900 sm:inline-block"
            >
              Home
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
            >
              Start Module A Free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            Product Walkthrough · 2 min 43 sec
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            See Startup Preflight in action
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            A quick tour through our 12-module founder workspace — from raw idea
            and Mom Test customer validation to 3-year visual financials,
            equity-free grant matching, and one-click business plan exports.
          </p>
        </div>

        <div className="mt-8">
          <ProductDemoPlayer
            quality="hd"
            showChapters={true}
            showDownloadActions={true}
          />
        </div>

        {/* Concise highlights strip */}
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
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

        {/* Bottom CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">
              Ready to try Module A free?
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Build your 1-Page Concept Canvas and Founder-Idea Fit score in 10
              minutes — no credit card required.
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
          >
            Start Module A Free
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
