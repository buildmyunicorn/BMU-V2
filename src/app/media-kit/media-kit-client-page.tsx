'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Download,
  Copy,
  Check,
  X,
  Navigation,
  Image as ImageIcon,
  Mail,
} from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialPageHeader,
  EditorialRule,
  EditorialSectionHeading,
} from '@/components/marketing/editorial-kit';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';
import {
  FocusBreakevenPreview,
  FocusSurveyPreview,
  FocusBusinessPlanPreview,
} from '@/components/marketing/focus-canvas-previews';

const BOILERPLATES = {
  '50 words':
    'Startup Preflight is a guided planning platform for first-time founders in Ireland, the UK and beyond. Founders answer plain questions across twelve modules and get a grant-ready business plan, three-year financials and real customer evidence — compiled into official formats for LEO, Enterprise Ireland, Innovate UK and Start Up Loans.',
  '100 words':
    'Startup Preflight is a guided planning platform for first-time founders in Ireland, the UK and beyond. Instead of a blank template, founders answer one plain question at a time across twelve modules — from idea and market to pricing, team and funding. Every answer feeds a live breakeven forecast, a hosted customer survey and a business plan in which each claim links back to its evidence. Plans compile into the official formats for LEO, Enterprise Ireland, Innovate UK, Start Up Loans and HMRC SEIS. Founded in Dublin in 2026 by Thomas Walsh, it is also used by incubators to run whole founder cohorts.',
  'For programmes':
    'Startup Preflight gives incubators, LEOs and accelerators one structure for every founder in a batch. Directors see progress, stalled founders and grant readiness in one dashboard, run live Team Lab workshops by QR code, and export funder reports in a click.',
} as const;

type BoilerKey = keyof typeof BOILERPLATES;

const PALETTE: [string, string, string][] = [
  ['Ink', '#0F172A', 'bg-[#0F172A]'],
  ['Accent', '#047857', 'bg-[#047857]'],
  ['Action', '#10B981', 'bg-[#10B981]'],
  ['Accent soft', '#ECFDF5', 'bg-[#ECFDF5] border border-[#E8EAE8]'],
  ['Surface', '#F6F7F6', 'bg-[#F6F7F6] border border-[#E8EAE8]'],
  ['Line', '#E8EAE8', 'bg-[#E8EAE8]'],
  ['Muted', '#64748B', 'bg-[#64748B]'],
  ['Canvas', '#FFFFFF', 'bg-white border border-[#E8EAE8]'],
];

const FOUNDER_BIO =
  'Thomas Walsh is the founder of Startup Preflight. He has spent more than twenty years in software, cloud and solution architecture, has founded two companies and helped bring a third from zero to market, and has supported over 400 startups across Ireland, the UK and Europe.';

function buildHorizontalSvg(dark: boolean) {
  const bg = dark ? '#0F172A' : '#FFFFFF';
  const markBg = dark ? '#10B981' : '#0F172A';
  const markFg = dark ? '#020617' : '#FFFFFF';
  const textCol = dark ? '#FFFFFF' : '#0F172A';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="64" viewBox="0 0 320 64" fill="none">
  <rect width="320" height="64" rx="16" fill="${bg}"/>
  <rect x="20" y="14" width="36" height="36" rx="10" fill="${markBg}"/>
  <polygon points="44,24 29,31 36,33 38,40" fill="none" stroke="${markFg}" stroke-width="2" stroke-linejoin="round"/>
  <text x="68" y="39" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="600" letter-spacing="-0.02em" fill="${textCol}">Startup Preflight</text>
</svg>`;
}

function buildMarkSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
  <rect width="96" height="96" rx="24" fill="#0F172A"/>
  <polygon points="66,30 30,46 47,51 52,68" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/>
</svg>`;
}

function downloadSvgFile(filename: string, svgString: string) {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function MediaKitClientPage() {
  const [activeBoiler, setActiveBoiler] = useState<BoilerKey>('50 words');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (text: string, id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const wordCount = BOILERPLATES[activeBoiler].split(/\s+/).length;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader />

      <main className="flex-1">
        <EditorialPageHeader
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Media kit' },
          ]}
          title="Media kit"
          subtitle="Logos, colours, copy and product screens for press and partners."
          aside={
            <button
              type="button"
              onClick={() =>
                downloadSvgFile(
                  'startup-preflight-logo.svg',
                  buildHorizontalSvg(false)
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Download logo{' '}
              <span className="fc-num text-xs text-slate-400">.svg</span>
            </button>
          }
        />

        {/* FAST FACTS */}
        <section className="border-y border-[#E8EAE8]">
          <div className={FC_CONTAINER}>
            <div className="grid grid-cols-2 gap-px bg-[#E8EAE8] lg:grid-cols-4">
              {[
                ['Founded', '2026'],
                ['Headquarters', 'Dublin'],
                ['Founder', 'Thomas Walsh'],
                ['Markets', 'IE · UK · Global'],
              ].map(([label, val]) => (
                <div key={label} className="bg-white px-2 py-7 sm:px-6">
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="mt-1.5 text-lg font-semibold tracking-tight text-slate-900">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BOILERPLATE */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading
            title="Boilerplate"
            subtitle="Use as written. Please don’t shorten the name."
          />

          <div className="rounded-2xl border border-[#E8EAE8] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAE8] px-5 py-3">
              <div className="flex items-center rounded-xl bg-[#F6F7F6] p-1">
                {(Object.keys(BOILERPLATES) as BoilerKey[]).map((key) => {
                  const active = activeBoiler === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveBoiler(key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-[0_0_0_1px_#E8EAE8]'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => copyText(BOILERPLATES[activeBoiler], 'boiler')}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-[#F6F7F6] hover:text-slate-900"
              >
                {copiedId === 'boiler' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <p className="fc-doc p-6 text-[17px] leading-[1.7] text-slate-800 sm:p-8">
              {BOILERPLATES[activeBoiler]}
            </p>
            <div className="border-t border-[#E8EAE8] px-6 py-3 text-xs text-slate-400 sm:px-8">
              <span className="fc-num">{wordCount}</span> words
            </div>
          </div>
        </section>

        <EditorialRule />

        {/* LOGOS */}
        <section className={`${FC_CONTAINER} py-20`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading title="Logo" />
            <span className="text-sm text-slate-500">
              Clean Sovereign Emerald &amp; Deep Slate vector marks
            </span>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {/* Horizontal light */}
            <div>
              <div className="flex aspect-[16/9] items-center justify-center rounded-2xl border border-[#E8EAE8] bg-white">
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <Navigation className="h-4 w-4" />
                  </span>
                  <span className="text-xl font-semibold tracking-tight text-slate-900">
                    Startup Preflight
                  </span>
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span>Horizontal</span>
                <span className="flex gap-3 text-xs font-medium text-emerald-800">
                  <button
                    type="button"
                    onClick={() =>
                      downloadSvgFile(
                        'startup-preflight-horizontal.svg',
                        buildHorizontalSvg(false)
                      )
                    }
                    className="hover:underline"
                  >
                    SVG
                  </button>
                  <a
                    href="/appsumo-assets/startup-preflight-logo-horizontal.png"
                    download
                    className="hover:underline"
                  >
                    PNG
                  </a>
                </span>
              </div>
            </div>

            {/* Horizontal reversed */}
            <div>
              <div className="flex aspect-[16/9] items-center justify-center rounded-2xl bg-slate-900">
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                    <Navigation className="h-4 w-4" />
                  </span>
                  <span className="text-xl font-semibold tracking-tight text-white">
                    Startup Preflight
                  </span>
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span>Horizontal, reversed</span>
                <span className="flex gap-3 text-xs font-medium text-emerald-800">
                  <button
                    type="button"
                    onClick={() =>
                      downloadSvgFile(
                        'startup-preflight-horizontal-dark.svg',
                        buildHorizontalSvg(true)
                      )
                    }
                    className="hover:underline"
                  >
                    SVG
                  </button>
                  <a
                    href="/appsumo-assets/startup-preflight-logo-horizontal-white.png"
                    download
                    className="hover:underline"
                  >
                    PNG
                  </a>
                </span>
              </div>
            </div>

            {/* Mark */}
            <div>
              <div className="flex aspect-[16/9] items-center justify-center rounded-2xl border border-[#E8EAE8] bg-[#F6F7F6]">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Navigation className="h-6 w-6" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span>Mark</span>
                <span className="flex gap-3 text-xs font-medium text-emerald-800">
                  <button
                    type="button"
                    onClick={() =>
                      downloadSvgFile(
                        'startup-preflight-mark.svg',
                        buildMarkSvg()
                      )
                    }
                    className="hover:underline"
                  >
                    SVG
                  </button>
                  <a
                    href="/appsumo-assets/startup-preflight-icon-512x512.png"
                    download
                    className="hover:underline"
                  >
                    PNG
                  </a>
                </span>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E8EAE8] p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Check className="h-4 w-4 text-emerald-700" /> Do
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Write{' '}
                <span className="font-medium text-slate-900">
                  Startup Preflight
                </span>{' '}
                — two words, both capitalised. Keep clear space equal to the
                mark&rsquo;s height.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8EAE8] p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <X className="h-4 w-4 text-slate-400" /> Don&rsquo;t
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                StartupPreflight, PreFlight or SPF. Don&rsquo;t recolour the
                mark, add gradients or describe the product as an AI wrapper.
              </p>
            </div>
          </div>
        </section>

        {/* COLOUR & TYPE */}
        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div
            className={`${FC_CONTAINER} grid gap-12 py-20 lg:grid-cols-2 lg:gap-16`}
          >
            <div>
              <EditorialSectionHeading title="Colour" />
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PALETTE.map(([name, hex, swatchCls]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => copyText(hex, hex)}
                    className="group rounded-2xl bg-white p-2 text-left ring-1 ring-[#E8EAE8] transition hover:ring-slate-300"
                  >
                    <div className={`h-16 rounded-xl ${swatchCls}`} />
                    <div className="px-1.5 pb-1 pt-2.5">
                      <div className="text-xs font-medium text-slate-900">
                        {name}
                      </div>
                      <div className="fc-num mt-0.5 text-[11px] text-slate-500">
                        {copiedId === hex ? 'Copied' : hex}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <EditorialSectionHeading title="Type" />
              <div className="mt-8 divide-y divide-[#E8EAE8] rounded-2xl border border-[#E8EAE8] bg-white">
                <div className="p-5">
                  <div className="text-xs text-slate-500">
                    Inter · interface &amp; headings
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                    Turn a messy idea into a plan.
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-500">
                    JetBrains Mono · numbers
                  </div>
                  <div className="fc-num mt-2 text-2xl font-semibold text-slate-900">
                    €38.50 · Month 15
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-500">
                    Source Serif 4 · plan documents
                  </div>
                  <div className="fc-doc mt-2 text-2xl text-slate-900">
                    We surveyed <span className="fc-chip">37 people</span> in
                    Galway.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PRODUCT SCREENS */}
        <section className={`${FC_CONTAINER} py-20`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading title="Product screens" />
            <span className="text-sm text-slate-500">
              <span className="fc-num">1920 × 1080</span> PNG
            </span>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {[
              {
                label: 'Breakeven',
                file: '/appsumo-assets/01-hero-headline-1920x1080.png',
                ui: <FocusBreakevenPreview stacked showTopbar={false} />,
              },
              {
                label: 'Customer survey',
                file: '/appsumo-assets/02-customer-survey-waitlist-1920x1080.png',
                ui: <FocusSurveyPreview bare />,
              },
              {
                label: 'Business plan',
                file: '/appsumo-assets/04-business-plan-compiler-1920x1080.png',
                ui: <FocusBusinessPlanPreview bare showAudit={false} />,
              },
            ].map((screen) => (
              <div key={screen.label}>
                <div className="h-[340px] overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white [&>*]:w-[122%] [&>*]:origin-top-left [&>*]:scale-[.82]">
                  {screen.ui}
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span>{screen.label}</span>
                  <a
                    href={screen.file}
                    download
                    className="text-xs font-medium text-emerald-800 hover:underline"
                  >
                    Download
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        <EditorialRule />

        {/* DEMO VIDEOS */}
        <section id="demo-videos" className={`${FC_CONTAINER} py-20`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading
              title="Product & cohort demo videos"
              subtitle="Ready-to-embed walkthroughs for press, partner marketplaces, and institutional evaluations."
            />
            <span className="text-sm text-slate-500">
              <span className="fc-num">1920 × 1080</span> MP4 · SRT
            </span>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Founder Platform Walkthrough
                </h3>
                <Link
                  href="/demo"
                  className="text-xs font-medium text-emerald-800 hover:underline"
                >
                  Open watch page →
                </Link>
              </div>
              <ProductDemoPlayer
                variant="founder"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Cohort Director Command Center
                </h3>
                <Link
                  href="/cohorts/demo"
                  className="text-xs font-medium text-emerald-800 hover:underline"
                >
                  Open watch page →
                </Link>
              </div>
              <ProductDemoPlayer
                variant="cohorts"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Feature Spotlight: Mom Test Surveys &amp; Waitlist (0:53)
                </h3>
                <span className="text-xs font-medium text-emerald-800">
                  Short social &amp; partner cut
                </span>
              </div>
              <ProductDemoPlayer
                variant="surveys"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Feature Spotlight: 12 Awkward Co-Founder Questions (0:49)
                </h3>
                <span className="text-xs font-medium text-emerald-800">
                  Alignment &amp; equity split cut
                </span>
              </div>
              <ProductDemoPlayer
                variant="cofounders"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Team Lab: Idea Shootout &amp; Live Canvas Board (1:12)
                </h3>
                <span className="text-xs font-medium text-emerald-800">
                  Accelerators &amp; universities cut
                </span>
              </div>
              <ProductDemoPlayer
                variant="teamlab"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Feature Spotlight: Ask My Startup AI (0:50)
                </h3>
                <span className="text-xs font-medium text-emerald-800">
                  5 expert lenses cut
                </span>
              </div>
              <ProductDemoPlayer
                variant="ask"
                quality="web"
                showChapters={false}
                showDownloadActions={true}
              />
            </div>
          </div>
        </section>

        <EditorialRule />

        {/* FOUNDER BIO */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Founder bio" />
          <div>
            <p className="max-w-[640px] text-[17px] leading-[1.75] text-slate-700">
              {FOUNDER_BIO}
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <button
                type="button"
                onClick={() => copyText(FOUNDER_BIO, 'bio')}
                className="flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] px-3 py-2 text-slate-700 transition hover:bg-[#F6F7F6]"
              >
                {copiedId === 'bio' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy bio
                  </>
                )}
              </button>
              <a
                href="/images/founder-thomas-walsh.jpg"
                download
                className="flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] px-3 py-2 text-slate-700 transition hover:bg-[#F6F7F6]"
              >
                <ImageIcon className="h-4 w-4" />
                Headshot
              </a>
              <Link
                href="/about-founder"
                className="flex items-center px-2 py-2 font-medium text-emerald-800 hover:underline"
              >
                Full story
              </Link>
            </div>
          </div>
        </section>

        {/* PRESS ENQUIRIES CLOSING */}
        <section className={`${FC_CONTAINER} pb-20 sm:pb-24`}>
          <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-slate-900 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-white sm:text-[32px]">
                Press enquiries
              </h2>
              <p className="mt-2 text-base text-slate-400">
                tom@startuppreflight.com · replies within one working day.
              </p>
            </div>
            <a
              href="mailto:tom@startuppreflight.com"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 sm:w-auto"
            >
              <Mail className="h-4 w-4" />
              Email Thomas
            </a>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
