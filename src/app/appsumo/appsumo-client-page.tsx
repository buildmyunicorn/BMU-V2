'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialRule,
  EditorialSectionHeading,
  EditorialFaqAccordion,
} from '@/components/marketing/editorial-kit';
import { FocusBusinessPlanPreview } from '@/components/marketing/focus-canvas-previews';

const APPSUMO_TIERS = [
  {
    name: 'Tier 1',
    codes: 1,
    price: 59,
    featured: false,
    features: [
      '1 venture · 1 seat',
      'All 12 modules',
      'Hosted survey & waitlist page',
      '150 AI credits / month',
      'Standard, IE & UK grant & plan formats',
    ],
  },
  {
    name: 'Tier 2',
    codes: 2,
    price: 118,
    featured: true,
    features: [
      '3 ventures · 3 seats',
      'Everything in Tier 1',
      'Co-founder alignment survey',
      '450 AI credits / month',
      'Full pre-flight grant audit',
    ],
  },
];

const APPSUMO_FAQS = [
  {
    question: 'How is this different from the 6-month program?',
    answer:
      'The standard 6-month program costs $89–$139 for six months. This deal gives you lifetime access across all 12 modules for a one-off price.',
  },
  {
    question: 'Can I stack codes?',
    answer:
      'Yes. Two codes unlock Tier 2 (3 ventures, 3 seats, and Co-Founder Alignment). Three or more codes unlock 10 ventures, 5 seats, white-label exports, and BYOK.',
  },
  {
    question: 'Do AI credits roll over?',
    answer: 'No. Your monthly AI credit allowance resets on the first of each month.',
  },
  {
    question: 'Where do I redeem?',
    answer:
      'Enter your code below to jump straight to registration with your voucher attached, or visit /redeem anytime inside your account.',
  },
];

export function AppSumoClientPage() {
  const router = useRouter();
  const [voucherCode, setVoucherCode] = useState('');

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = voucherCode.trim().toUpperCase();
    if (!cleaned) {
      router.push('/redeem');
      return;
    }
    router.push(`/register?voucher=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader />

      <main className="flex-1">
        {/* 1. HERO */}
        <section
          className={`${FC_CONTAINER} grid items-center gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:pb-24`}
        >
          <div>
            <div className="text-sm text-slate-500">AppSumo lifetime deal</div>
            <h1 className="mt-4 text-[38px] font-semibold leading-[1.06] tracking-tight text-slate-900 sm:text-[52px]">
              Pay once. Plan every idea you have.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-500">
              Validated business plans and 3-year numbers, with lifetime access
              to all 12 modules.
            </p>
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
              <a
                href="#redeem"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Redeem your code
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#tiers"
                className="inline-flex items-center justify-center px-2 py-3 text-sm font-medium text-slate-700 transition hover:text-slate-900"
              >
                Compare tiers
              </a>
            </div>
            <p className="mt-8 text-sm text-slate-400">
              Supports USD, EUR, GBP, CAD &amp; AUD · Codes stack
            </p>
          </div>

          <div className="fc-float-frame rounded-2xl">
            <FocusBusinessPlanPreview edition="GLOBAL" />
          </div>
        </section>

        <EditorialRule />

        {/* 2. TIERS */}
        <section id="tiers" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <EditorialSectionHeading
                title="Two tiers. No renewals."
                subtitle="Stack a second code to bring your co-founders."
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {APPSUMO_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className={`flex flex-col rounded-2xl border ${
                    tier.featured ? 'border-slate-900' : 'border-[#E8EAE8]'
                  } bg-white p-6 sm:p-8`}
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-base font-semibold text-slate-900">
                      {tier.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      <span className="fc-num">{tier.codes}</span> code
                      {tier.codes > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="fc-num text-4xl font-semibold tracking-tight text-slate-900">
                      ${tier.price}
                    </span>
                    <span className="text-sm text-slate-500">lifetime</span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-3">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <a
                    href="#redeem"
                    className={`mt-8 rounded-xl px-4 py-3 text-center text-sm font-semibold transition ${
                      tier.featured
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'border border-[#E8EAE8] text-slate-900 hover:bg-[#F6F7F6]'
                    }`}
                  >
                    Redeem {tier.name}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. COMPARISON TABLE */}
        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div className={`${FC_CONTAINER} py-20 sm:py-24`}>
            <EditorialSectionHeading
              title="What it replaces."
              subtitle="Over three years, at typical monthly prices."
            />

            <div className="mt-12 overflow-x-auto rounded-2xl border border-[#E8EAE8] bg-white">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-[#E8EAE8] text-left text-xs text-slate-500">
                    <th className="px-6 py-3 font-medium">Option</th>
                    <th className="py-3 font-medium">Grant formats</th>
                    <th className="py-3 font-medium">Evidence linked</th>
                    <th className="px-6 py-3 text-right font-medium">
                      3-year cost
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['Generic AI chat', false, false, '$720+'],
                      ['Plan software + survey tool', false, false, '$2,100+'],
                      ['Startup Preflight', true, true, '$59'],
                    ] as [string, boolean, boolean, string][]
                  ).map(([label, hasFormats, hasEvidence, cost], idx) => (
                    <tr
                      key={label}
                      className={
                        idx < 2
                          ? 'border-b border-[#E8EAE8]'
                          : 'bg-emerald-50/50'
                      }
                    >
                      <td
                        className={`px-6 py-4 ${
                          idx === 2
                            ? 'font-medium text-slate-900'
                            : 'text-slate-600'
                        }`}
                      >
                        {label}
                      </td>
                      {[hasFormats, hasEvidence].map((val, colIdx) => (
                        <td key={colIdx} className="py-4">
                          {val ? (
                            <Check className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                      <td
                        className={`fc-num px-6 py-4 text-right ${
                          idx === 2
                            ? 'font-semibold text-slate-900'
                            : 'text-slate-600'
                        }`}
                      >
                        {cost}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 4. FOUNDER QUOTE */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <div className="flex items-center gap-4 self-start">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-base font-semibold text-emerald-800">
              TW
            </div>
            <div>
              <div className="text-[15px] font-medium text-slate-900">
                Thomas Walsh
              </div>
              <div className="text-sm text-slate-500">
                Founder ·{' '}
                <Link
                  href="/about-founder"
                  className="hover:text-slate-900 hover:underline"
                >
                  About
                </Link>
              </div>
            </div>
          </div>

          <blockquote>
            <p className="fc-doc text-[24px] leading-[1.4] text-slate-900 sm:text-[28px]">
              &ldquo;I watched hundreds of brilliant founders get rejected
              because their great idea was trapped in a messy document or broken
              spreadsheet.&rdquo;
            </p>
            <div className="mt-4 text-sm text-slate-500">
              20+ years in software · 400+ startups supported
            </div>
          </blockquote>
        </section>

        <EditorialRule />

        {/* 5. FAQ */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Deal questions." />
          <EditorialFaqAccordion items={APPSUMO_FAQS} />
        </section>

        {/* 6. REDEEM BAND */}
        <section
          id="redeem"
          className={`${FC_CONTAINER} scroll-mt-20 pb-20 sm:pb-24`}
        >
          <div className="grid gap-8 rounded-2xl bg-slate-900 p-8 text-white sm:p-12 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-white sm:text-[32px]">
                Redeem your code.
              </h2>
              <p className="mt-2 text-base text-slate-400">
                You&rsquo;ll create your account next, or{' '}
                <Link
                  href="/redeem"
                  className="text-emerald-300 underline underline-offset-4 hover:text-emerald-200"
                >
                  apply it to an existing account
                </Link>
                .
              </p>
            </div>

            <form
              onSubmit={handleRedeem}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                required
                type="text"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder="AS-XXXX-XXXX"
                className="fc-num flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 text-base uppercase tracking-wider text-white outline-none placeholder:text-slate-500 focus:border-emerald-400 sm:text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Redeem
              </button>
            </form>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
