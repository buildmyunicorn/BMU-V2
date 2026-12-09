'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Play, Check, X } from 'lucide-react';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  FOCUS_JOURNEY_STAGES,
  FOCUS_TWELVE_MODULES,
  EditorialRule,
  EditorialSectionHeading,
  EditorialClosingBand,
  EditorialFaqAccordion,
  type LandingEdition,
} from '@/components/marketing/editorial-kit';
import {
  FocusBreakevenPreview,
  FocusSurveyPreview,
  FocusBusinessPlanPreview,
} from '@/components/marketing/focus-canvas-previews';
import { getFaqsForEdition } from '@/components/marketing/landing-faqs';

interface SchemeRow {
  short: string;
  agency: string;
  amount: string;
  speed: string;
  href: string;
}

const IE_SCHEME_ROWS: SchemeRow[] = [
  {
    short: 'LEO Feasibility',
    agency: 'Local Enterprise Office',
    amount: '€15,000',
    speed: '4–6 weeks',
    href: '/grants/ie/ie-leo-feasibility-study-grant',
  },
  {
    short: 'LEO Priming',
    agency: 'Local Enterprise Office',
    amount: '€150,000',
    speed: '6–8 weeks',
    href: '/grants/ie/ie-leo-priming-grant',
  },
  {
    short: 'New Frontiers & PSSF',
    agency: 'Enterprise Ireland',
    amount: '€15,000 stipend',
    speed: 'Quarterly calls',
    href: '/grants/ie/ie-enterprise-ireland-pssf-new-frontiers',
  },
  {
    short: 'Digital & AI Voucher',
    agency: 'Local Enterprise Office',
    amount: '€2,700 – €5,000',
    speed: '2–3 weeks',
    href: '/grants/ie/ie-leo-digital-for-business',
  },
  {
    short: 'SURE & EII',
    agency: 'Revenue',
    amount: 'Up to 41% refund',
    speed: 'On filing',
    href: '/grants/ie/ie-sure-eii-rd-tax-relief',
  },
];

const UK_SCHEME_ROWS: SchemeRow[] = [
  {
    short: 'Start Up Loans',
    agency: 'British Business Bank',
    amount: '£25,000 per founder',
    speed: '2–4 weeks',
    href: '/grants/gb/uk-british-business-bank-start-up-loans',
  },
  {
    short: 'Innovate UK Smart',
    agency: 'Innovate UK (UKRI)',
    amount: '£100,000 – £500,000',
    speed: '10–12 weeks',
    href: '/grants/gb/uk-innovate-uk-smart-grants',
  },
  {
    short: 'SEIS / EIS',
    agency: 'HMRC',
    amount: '£250k SEIS · £5M EIS',
    speed: '3–6 weeks',
    href: '/grants/gb/uk-hmrc-seis-eis-advance-assurance',
  },
  {
    short: 'R&D Tax Relief',
    agency: 'HMRC',
    amount: 'Up to 27% credit',
    speed: '30–40 days',
    href: '/grants/gb/uk-hmrc-rd-tax-relief-eris',
  },
];

const GLOBAL_FUNDING_COLUMNS = [
  {
    code: 'IE',
    region: 'Ireland',
    href: '/ie',
    items: [
      'LEO Feasibility & Priming',
      'Enterprise Ireland',
      'EII investor relief',
    ],
  },
  {
    code: 'UK',
    region: 'United Kingdom',
    href: '/uk',
    items: ['Innovate UK Smart Grants', 'Start Up Loans', 'SEIS / EIS pack'],
  },
  {
    code: 'Global',
    region: 'Global',
    href: '/grants',
    items: ['Investor-ready plan', 'Bank-ready plan', 'Pitch summary'],
  },
];

const EDITION_COPY: Record<
  LandingEdition,
  {
    h1: string;
    sub: string;
    trust: string;
    fundHeading: string;
    fundSub: string;
    closingHeading: string;
  }
> = {
  GLOBAL: {
    h1: 'Turn a messy idea into a fundable plan.',
    sub: 'Answer one plain question at a time and watch your business plan, numbers and grant pack build themselves.',
    trust: 'No credit card · Built for IE, UK & Global founders',
    fundHeading: 'Built for the funding you’ll actually apply for.',
    fundSub: 'The official formats for your region, filled from your answers.',
    closingHeading: 'Start with the idea you have.',
  },
  IE: {
    h1: 'Turn a messy idea into a LEO-ready plan.',
    sub: 'Plain questions in; a business plan, cashflow and LEO application out — in the format assessors expect.',
    trust: 'No credit card · Built in Ireland for Irish founders',
    fundHeading: 'Irish grants, matched to your plan.',
    fundSub:
      'We check eligibility as you go and compile the official form.',
    closingHeading: 'See which Irish grants you qualify for.',
  },
  UK: {
    h1: 'Turn a messy idea into a lender-ready plan.',
    sub: 'Plain questions in; a Start Up Loans workbook, Innovate UK answers and SEIS pack out.',
    trust: 'No credit card · Built for UK founders',
    fundHeading: 'UK funding, in the official format.',
    fundSub:
      'Start Up Loans, Innovate UK and HMRC — compiled from one set of answers.',
    closingHeading: 'See which UK schemes fit your plan.',
  },
};

export function LandingPageExperience({
  edition,
}: {
  edition: LandingEdition;
}) {
  const router = useRouter();
  const [showModulesModal, setShowModulesModal] = useState(false);

  const copy = EDITION_COPY[edition];
  const faqs = getFaqsForEdition(edition);

  // Sync region cookie + auto-detect browser timezone/locale on first visit
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (edition === 'IE') {
      document.cookie =
        'spf_region=IE; path=/; max-age=7776000; SameSite=Lax';
      window.localStorage.setItem('spf_region', 'IE');
      return;
    }
    if (edition === 'UK') {
      document.cookie =
        'spf_region=GB; path=/; max-age=7776000; SameSite=Lax';
      window.localStorage.setItem('spf_region', 'GB');
      return;
    }

    const manualChoice = window.sessionStorage.getItem('spf_edition_manual');
    if (manualChoice) return;

    try {
      const tz =
        Intl.DateTimeFormat().resolvedOptions().timeZone?.toLowerCase() || '';
      const lang = (navigator.language || '').toLowerCase();

      if (tz === 'europe/dublin' || lang === 'en-ie' || lang === 'ga-ie') {
        document.cookie =
          'spf_region=IE; path=/; max-age=7776000; SameSite=Lax';
        window.localStorage.setItem('spf_region', 'IE');
        router.replace('/ie');
      } else if (
        tz === 'europe/london' ||
        tz === 'europe/belfast' ||
        lang === 'en-gb'
      ) {
        document.cookie =
          'spf_region=GB; path=/; max-age=7776000; SameSite=Lax';
        window.localStorage.setItem('spf_region', 'GB');
        router.replace('/uk');
      }
    } catch {
      // Ignore Intl errors in restricted environments
    }
  }, [edition, router]);

  const handleSwitchEdition = (target: LandingEdition) => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('spf_edition_manual', target);
      if (target === 'IE') {
        document.cookie =
          'spf_region=IE; path=/; max-age=7776000; SameSite=Lax';
        window.localStorage.setItem('spf_region', 'IE');
      } else if (target === 'UK') {
        document.cookie =
          'spf_region=GB; path=/; max-age=7776000; SameSite=Lax';
        window.localStorage.setItem('spf_region', 'GB');
      } else {
        document.cookie =
          'spf_region=US; path=/; max-age=7776000; SameSite=Lax';
        window.localStorage.setItem('spf_region', 'US');
      }
    }
  };

  const pricing =
    edition === 'IE'
      ? { symbol: '€', solo: '79', cofounder: '129' }
      : edition === 'UK'
        ? { symbol: '£', solo: '69', cofounder: '109' }
        : { symbol: '$', solo: '89', cofounder: '139' };

  const programs = [
    {
      name: 'Solo',
      desc: 'For one founder, one idea.',
      price: `${pricing.symbol}${pricing.solo}`,
      featured: false,
      features: [
        '1 venture · 1 seat',
        'All 12 modules',
        'Grant matcher & official formats',
        'Public survey & waitlist page',
        'PDF & Word export',
      ],
    },
    {
      name: 'Co-Founder',
      desc: 'For founding teams of up to three.',
      price: `${pricing.symbol}${pricing.cofounder}`,
      featured: true,
      features: [
        '3 ventures · 3 seats',
        'Everything in Solo',
        'Co-founder alignment survey',
        'Equity split calculator',
        'Clone & pivot ventures',
      ],
    },
  ];

  const spotlights: [string, string, React.ReactNode][] = [
    [
      'Test demand before you build.',
      'Bias-free surveys and a hosted waitlist page, read for you.',
      <FocusSurveyPreview key="survey" edition={edition} />,
    ],
    [
      'See the month you break even.',
      'Move one number and the whole forecast moves with it.',
      <FocusBreakevenPreview key="breakeven" edition={edition} />,
    ],
    [
      'A plan that cites its evidence.',
      'Every claim links back to a real answer, checked before you submit.',
      <FocusBusinessPlanPreview key="plan" edition={edition} />,
    ],
  ];

  const schemeRows = edition === 'IE' ? IE_SCHEME_ROWS : UK_SCHEME_ROWS;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader
        edition={edition}
        onSwitchEdition={handleSwitchEdition}
      />

      <main className="flex-1">
        {/* 1. HERO */}
        <section
          className={`${FC_CONTAINER} grid items-center gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:pb-28 lg:pt-24`}
        >
          <div>
            <h1 className="text-[40px] font-semibold leading-[1.05] tracking-tight text-slate-900 sm:text-[56px]">
              {copy.h1}
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-500">
              {copy.sub}
            </p>
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link
                href="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
              >
                Start Module A Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#demo"
                className="inline-flex items-center justify-center gap-2 px-2 py-3 text-sm font-medium text-slate-700 transition hover:text-emerald-800"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                </span>
                Watch 2-min demo
              </a>
            </div>
            <p className="mt-8 text-sm text-slate-400">{copy.trust}</p>
          </div>

          <div className="fc-float-frame rounded-2xl">
            <FocusBreakevenPreview edition={edition} />
          </div>
        </section>

        <EditorialRule />

        {/* 2. THE 4-STAGE JOURNEY */}
        <section id="journey" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading title="Four stages. Twelve modules. One 6-month program." />
            <button
              type="button"
              onClick={() => setShowModulesModal(true)}
              className="self-start text-sm font-medium text-emerald-800 hover:underline sm:self-auto"
            >
              View all 12 modules
            </button>
          </div>

          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {FOCUS_JOURNEY_STAGES.map((stageItem, idx) => (
              <div
                key={stageItem.stage}
                className="border-t border-slate-900 pt-5"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-semibold text-slate-900">
                    {stageItem.stage}
                  </span>
                  <span className="fc-num text-xs text-slate-400">
                    0{idx + 1}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {stageItem.line}
                </p>
                <div className="mt-5 space-y-2">
                  {stageItem.modules.map((mod) => {
                    const IconComp = mod.icon;
                    return (
                      <div
                        key={mod.code}
                        className="flex items-center gap-2.5 text-sm text-slate-700"
                      >
                        <IconComp className="h-4 w-4 text-slate-400" />
                        <span>{mod.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <EditorialRule />

        {/* 2.5 PRODUCT WALKTHROUGH VIDEO */}
        <section id="demo" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading
              title="See the whole workspace in two minutes."
              subtitle="Watch a live walkthrough from raw idea and Mom Test surveys to 3-year breakeven charts, grants, and a compiled business plan."
            />
            <Link
              href="/demo"
              className="self-start text-sm font-medium text-emerald-800 hover:underline sm:self-auto"
            >
              Open full demo page →
            </Link>
          </div>
          <div className="mt-10">
            <ProductDemoPlayer
              quality="web"
              showChapters={true}
              showDownloadActions={false}
            />
          </div>
        </section>

        <EditorialRule />

        {/* 3. PRODUCT SPOTLIGHT */}
        <section
          id="product"
          className={`${FC_CONTAINER} space-y-20 py-20 sm:space-y-28 sm:py-24`}
        >
          {spotlights.map(([title, sub, preview], idx) => {
            const isOdd = idx % 2 === 1;
            return (
              <div
                key={title}
                className={`grid items-center gap-10 ${
                  isOdd
                    ? 'lg:grid-cols-[1.2fr_0.8fr]'
                    : 'lg:grid-cols-[0.8fr_1.2fr]'
                } lg:gap-16`}
              >
                <div className={isOdd ? 'lg:order-2' : ''}>
                  <div className="fc-num text-xs text-slate-400">
                    0{idx + 1} / 03
                  </div>
                  <h3 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
                    {title}
                  </h3>
                  <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-500">
                    {sub}
                  </p>
                </div>
                <div className={isOdd ? 'lg:order-1' : ''}>{preview}</div>
              </div>
            );
          })}
        </section>

        {/* 4. BUILT FOR REAL FUNDING */}
        <section
          id="funding"
          className="border-y border-[#E8EAE8] bg-[#F6F7F6]"
        >
          <div className={`${FC_CONTAINER} py-20 sm:py-24`}>
            <EditorialSectionHeading
              title={copy.fundHeading}
              subtitle={copy.fundSub}
            />

            {edition === 'GLOBAL' ? (
              <div className="mt-12 grid overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white sm:grid-cols-3">
                {GLOBAL_FUNDING_COLUMNS.map((col, idx) => (
                  <Link
                    key={col.code}
                    href={col.href}
                    className={`group block p-6 transition hover:bg-[#F6F7F6]/60 sm:p-8 ${
                      idx > 0
                        ? 'border-t border-[#E8EAE8] sm:border-l sm:border-t-0'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800">
                        {col.region}
                      </span>
                      <span className="fc-num text-xs text-slate-400">
                        {col.code}
                      </span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
                      {col.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </Link>
                ))}
              </div>
            ) : (
              <>
                <div className="mt-12 overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
                  {schemeRows.map((row, idx) => (
                    <Link
                      key={row.short}
                      href={row.href}
                      className={`group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-6 py-5 transition hover:bg-[#F6F7F6] sm:grid-cols-[1.4fr_1fr_120px_20px] sm:px-8 ${
                        idx > 0 ? 'border-t border-[#E8EAE8]' : ''
                      }`}
                    >
                      <div>
                        <div className="text-[15px] font-medium text-slate-900 group-hover:text-emerald-800">
                          {row.short}
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.agency}
                        </div>
                      </div>
                      <div className="fc-num text-sm text-slate-900">
                        {row.amount}
                      </div>
                      <div className="hidden text-sm text-slate-500 sm:block">
                        {row.speed}
                      </div>
                      <ArrowRight className="hidden h-4 w-4 text-slate-300 transition group-hover:text-slate-900 sm:block" />
                    </Link>
                  ))}
                </div>
                <Link
                  href={`/grants#${edition}`}
                  className="mt-5 inline-block text-sm font-medium text-emerald-800 hover:underline"
                >
                  Browse the full grants directory
                </Link>
              </>
            )}
          </div>
        </section>

        {/* 5. SIMPLE PRICING */}
        <section id="pricing" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <EditorialSectionHeading
                title="A 6-month program. Pay once."
                subtitle="No subscription to start."
              />
              <p className="mt-8 text-sm leading-relaxed text-slate-500">
                Module A is free, always. Running a cohort?{' '}
                <Link
                  href="/cohorts"
                  className="font-medium text-emerald-800 hover:underline"
                >
                  Ask about institutional pricing
                </Link>
                .
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {programs.map((program) => (
                <div
                  key={program.name}
                  className={`flex flex-col rounded-2xl border ${
                    program.featured ? 'border-slate-900' : 'border-[#E8EAE8]'
                  } bg-white p-6 sm:p-8`}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="text-base font-semibold text-slate-900">
                      {program.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      6-month program
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{program.desc}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="fc-num text-4xl font-semibold tracking-tight text-slate-900">
                      {program.price}
                    </span>
                    <span className="text-sm text-slate-500">once</span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {program.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-3">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/register"
                    className={`mt-8 rounded-xl px-4 py-3 text-center text-sm font-semibold transition ${
                      program.featured
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'border border-[#E8EAE8] text-slate-900 hover:bg-[#F6F7F6]'
                    }`}
                  >
                    Join {program.name}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <EditorialRule />

        {/* 6. SHORT FAQ + QUIET CLOSING CTA */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Questions founders ask." />
          <EditorialFaqAccordion items={faqs} />
        </section>

        <EditorialClosingBand title={copy.closingHeading} />
      </main>

      <MarketingFooter />

      {/* Clean All 12 Modules Modal */}
      {showModulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setShowModulesModal(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E8EAE8] pb-4">
              <div>
                <h3 className="text-xl font-semibold tracking-tight text-slate-900">
                  All 12 modules
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Module A is free. Modules B through L unlock with the 6-month
                  program.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModulesModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[#F6F7F6] hover:text-slate-900"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 divide-y divide-[#E8EAE8]">
              {FOCUS_TWELVE_MODULES.map((mod) => (
                <div
                  key={mod.code}
                  className="grid grid-cols-[36px_1fr] gap-3 py-3.5 sm:grid-cols-[36px_140px_1fr] sm:items-baseline"
                >
                  <span className="fc-num text-xs font-semibold text-emerald-800">
                    {mod.code}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {mod.name}
                  </span>
                  <p className="col-start-2 text-sm text-slate-500 sm:col-start-auto">
                    {mod.summary}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col justify-between gap-3 border-t border-[#E8EAE8] pt-5 sm:flex-row sm:items-center">
              <span className="text-xs text-slate-400">
                Start with Module A — no credit card needed.
              </span>
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Start Module A Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
