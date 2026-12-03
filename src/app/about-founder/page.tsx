'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Linkedin, Mail } from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialBreadcrumbs,
  EditorialRule,
  EditorialSectionHeading,
  EditorialClosingBand,
} from '@/components/marketing/editorial-kit';

export default function AboutFounderPage() {
  const [imageFailed, setImageFailed] = useState(false);

  const pillars: [string, string[]][] = [
    [
      'Commercial & grants',
      [
        'Mentored and scaled 400+ startups across Ireland, the UK and Europe',
        'Real customer proof built around unbiased discovery interviews and surveys',
        'Co-founder survival checks on the 12 awkward questions before incorporation',
        'Built-in rules for IE LEO, Enterprise Ireland, UK Start Up Loans, Innovate UK and SEIS',
      ],
    ],
    [
      'Technical & architecture',
      [
        '20+ years in software development, cloud engineering and solution architecture',
        'Build-vs-buy guardrails preventing €25k+ custom build mistakes in month one',
        'Product roadmaps structured directly into grant-compliant Work Packages',
        'Founded two companies and helped bring a third from zero to market',
      ],
    ],
  ];

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader active="founder" />

      <main className="flex-1">
        {/* 1. HERO QUOTE + PORTRAIT */}
        <section
          className={`${FC_CONTAINER} grid gap-12 pb-20 pt-12 sm:pt-16 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:pb-24`}
        >
          <div>
            <EditorialBreadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'About the founder' },
              ]}
            />
            <blockquote className="mt-10">
              <p className="fc-doc text-[30px] leading-[1.25] tracking-tight text-slate-900 sm:text-[42px]">
                &ldquo;I watched hundreds of brilliant founders get rejected
                because their great idea was trapped in a messy document or
                broken spreadsheet.&rdquo;
              </p>
            </blockquote>
            <div className="mt-8 text-[15px]">
              <span className="font-medium text-slate-900">Thomas Walsh</span>
              <span className="text-slate-500">
                {' '}
                · Founder, Startup Preflight
              </span>
            </div>
          </div>

          <div className="lg:pt-16">
            <div className="aspect-[4/5] overflow-hidden rounded-2xl border border-[#E8EAE8] bg-[#F6F7F6]">
              {!imageFailed ? (
                <img
                  src="/images/founder-thomas-walsh.jpg"
                  alt="Thomas Walsh — Founder of Startup Preflight"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Thomas Walsh
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. STATS STRIP */}
        <section className="border-y border-[#E8EAE8]">
          <div className={FC_CONTAINER}>
            <div className="grid grid-cols-2 gap-px bg-[#E8EAE8] lg:grid-cols-4">
              {[
                ['20+', 'years in software'],
                ['400+', 'startups supported'],
                ['3', 'companies built'],
                ['IE · UK', 'and across Europe'],
              ].map(([val, label]) => (
                <div key={label} className="bg-white px-2 py-8 sm:px-6">
                  <div className="fc-num text-3xl font-semibold tracking-tight text-slate-900">
                    {val}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. WHY I BUILT IT */}
        <section
          className={`${FC_CONTAINER} grid gap-12 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Why I built it." />
          <div className="max-w-[640px] space-y-5 text-[17px] leading-[1.75] text-slate-700">
            <p>
              Most first-time founders don&rsquo;t lack ideas. They lack a
              structure that turns what&rsquo;s in their head into something an
              assessor, lender or investor can say yes to.
            </p>
            <p>
              A consultant to write that plan costs €3,000 or more. A blank
              template gives you nothing. So I built the thing in between:
              capture the idea first, in your own words, then expand it one
              plain question at a time.
            </p>
            <p>
              Every number links to its evidence, and every plan comes out in
              the format the funder actually asks for.
            </p>
          </div>
        </section>

        <EditorialRule />

        {/* 4. TWO SIDES OF THE SAME PROBLEM */}
        <section
          className={`${FC_CONTAINER} grid gap-12 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Two sides of the same problem." />
          <div className="grid gap-10 sm:grid-cols-2">
            {pillars.map(([heading, items]) => (
              <div key={heading} className="border-t border-slate-900 pt-5">
                <div className="text-lg font-semibold text-slate-900">
                  {heading}
                </div>
                <ul className="mt-5 space-y-3 text-[15px] text-slate-600">
                  {items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 5. COHORT CALLOUT */}
        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div
            className={`${FC_CONTAINER} grid gap-8 py-16 lg:grid-cols-[1fr_auto] lg:items-center`}
          >
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Running a programme or incubator?
              </h2>
              <p className="mt-1 text-[15px] text-slate-500">
                I work directly with every cohort partner.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/cohorts"
                className="rounded-xl border border-[#E8EAE8] bg-white px-5 py-3 text-center text-sm font-semibold text-slate-900 transition hover:bg-[#F6F7F6]"
              >
                Cohort programmes
              </Link>
              <a
                href="https://www.linkedin.com/in/twalsh-start-ups/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-white"
              >
                <Linkedin className="h-4 w-4" />
                LinkedIn
              </a>
              <a
                href="mailto:tom@startuppreflight.com"
                className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-white"
              >
                <Mail className="h-4 w-4" />
                Email
              </a>
            </div>
          </div>
        </section>

        {/* 6. CLOSING CTA */}
        <div className="pt-20 sm:pt-24">
          <EditorialClosingBand
            title="Start with the idea you have."
            subtitle="Concept canvas, storyboard and fit score in Module A. Free."
          />
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
