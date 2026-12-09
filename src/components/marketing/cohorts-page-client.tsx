'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Play, Check, Loader2, AlertCircle } from 'lucide-react';
import { ProductDemoPlayer } from '@/components/marketing/product-demo-player';
import {
  MarketingHeader,
  MarketingFooter,
  type RegionalEdition,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialRule,
  EditorialSectionHeading,
  EditorialClosingBand,
  EditorialFaqAccordion,
} from '@/components/marketing/editorial-kit';
import {
  FocusCohortBatchPreview,
  FocusShootoutPreview,
  FocusTeamCanvasPreview,
} from '@/components/marketing/focus-canvas-previews';
import { submitCohortInquiryAction } from '@/app/actions/cohort-inquiries';

const COHORT_FAQS = [
  {
    question: 'How do founders join?',
    answer:
      'You get a cohort code (for example UCD-SUMMER27). Founders redeem it at sign-up and land straight in your batch with zero card details needed.',
  },
  {
    question: 'Do founders need an account to join Team Lab?',
    answer:
      'No. They scan the QR code in the room, pick a seat colour, and start pitching ideas or adding sticky notes right away.',
  },
  {
    question: 'Can our mentors and co-directors log in?',
    answer:
      'Yes. Invite them by email as a Director or Mentor. They sign in through your cohort’s own staff portal.',
  },
  {
    question: 'Does it replace our mentors?',
    answer:
      'No. It removes the formatting and document chasing, so mentor hours go straight into coaching the business.',
  },
  {
    question: 'Can it export official grant forms?',
    answer:
      'Yes. LEO Feasibility & Priming (plus Appendices A–F), Enterprise Ireland, Innovate UK 9-question IFS, and Start Up Loans formats are built in.',
  },
  {
    question: 'What happens when the batch ends?',
    answer:
      'Founders keep a permanent read-only vault of their plan, surveys, and financials. They can upgrade anytime if they want to keep editing.',
  },
  {
    question: 'Can we try it first?',
    answer:
      'Yes. Send an enquiry above and we will set up a sandbox batch with sample startups for your directors and mentors.',
  },
];

const REGION_OPTIONS = [
  { value: 'IE', label: 'Ireland' },
  { value: 'UK', label: 'UK' },
  { value: 'IE_UK', label: 'Ireland & UK' },
  { value: 'GLOBAL', label: 'Global' },
  { value: 'OTHER', label: 'Other' },
];

export function CohortsPageClient() {
  const [edition, setEdition] = useState<RegionalEdition>(() => {
    if (typeof window !== 'undefined') {
      const match = document.cookie.match(/(?:^|; )spf_region=([^;]*)/);
      const val = match
        ? decodeURIComponent(match[1])
        : window.localStorage.getItem('spf_region');
      if (val === 'GB' || val === 'UK') return 'UK';
      if (val === 'US') return 'GLOBAL';
    }
    return 'IE';
  });

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState('UNIVERSITY');
  const [customOrganizationType, setCustomOrganizationType] = useState('');
  const [cohortSize, setCohortSize] = useState('Up to 25');
  const [regionalFocus, setRegionalFocus] = useState('IE');
  const [customRegionText, setCustomRegionText] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    const handleEditionChange = (e: Event) => {
      const custom = e as CustomEvent<RegionalEdition>;
      if (custom.detail) setEdition(custom.detail);
    };
    window.addEventListener('spf:edition-change', handleEditionChange);
    return () =>
      window.removeEventListener('spf:edition-change', handleEditionChange);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);

    const combinedNotes = [
      regionalFocus === 'OTHER' && customRegionText.trim()
        ? `Region: ${customRegionText.trim()}`
        : null,
      notes.trim() || null,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const res = await submitCohortInquiryAction({
        name,
        email,
        organizationName,
        organizationType,
        customOrganizationType:
          organizationType === 'OTHER' ? customOrganizationType : null,
        cohortSize,
        regionalFocus,
        notes: combinedNotes || null,
      });

      if (!res.ok) {
        setSubmitError(
          res.error || 'Could not send enquiry. Please check your details.'
        );
        return;
      }

      setIsSubmitted(true);
    } catch {
      setSubmitError(
        'A network error occurred while sending your enquiry. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader
        active="cohorts"
        edition={edition}
        onSwitchEdition={setEdition}
      />

      <main className="flex-1">
        {/* 1. HERO */}
        <section
          className={`${FC_CONTAINER} grid items-center gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:pb-24`}
        >
          <div>
            <h1 className="text-[38px] font-semibold leading-[1.06] tracking-tight text-slate-900 sm:text-[52px]">
              Run your whole founder batch from one place.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-500">
              Every founder works through the same 12 modules; you see
              who&rsquo;s moving, who&rsquo;s stuck and who&rsquo;s grant-ready.
            </p>
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
              <a
                href="#enquire"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Enquire about a cohort
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#demo"
                className="inline-flex items-center justify-center gap-2 px-2 py-3 text-sm font-medium text-slate-700 transition hover:text-emerald-800"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                </span>
                Watch 2.5-min demo
              </a>
            </div>
            <p className="mt-8 text-sm text-slate-400">
              Tailored per batch · Sandbox cohort &amp; PO invoicing available
            </p>
          </div>

          <div className="fc-float-frame rounded-2xl">
            <FocusCohortBatchPreview />
          </div>
        </section>

        <EditorialRule />

        {/* 2. FOUR OUTCOMES FOR DIRECTORS */}
        <section className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <EditorialSectionHeading
            title="Less document janitoring. More mentoring."
            subtitle="What changes for programme directors."
          />

          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {[
              [
                'One structure',
                'Every founder submits the same 12 modules, not a 40-page doc.',
              ],
              [
                'Dropout radar',
                'See stalled founders and co-founder friction early.',
              ],
              [
                'Grant pre-screening',
                'Know who fits LEO, EI or Innovate UK before panel day.',
              ],
              [
                'Funder reports',
                'Export batch progress for your board or funder in one click.',
              ],
            ].map(([title, sub], idx) => (
              <div key={title} className="border-t border-slate-900 pt-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-semibold text-slate-900">
                    {title}
                  </span>
                  <span className="fc-num text-xs text-slate-400">
                    0{idx + 1}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {sub}
                </p>
              </div>
            ))}
          </div>
        </section>

        <EditorialRule />

        {/* 2.5 COHORT DIRECTOR DEMO VIDEO */}
        <section id="demo" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <EditorialSectionHeading
              title="Watch the Cohort Command Center in action."
              subtitle="A 2.5-minute walkthrough of live roster filters, Master Documents, private mentor notes, milestone approvals, and CSV reporting."
            />
            <Link
              href="/cohorts/demo"
              className="self-start text-sm font-medium text-emerald-800 hover:underline sm:self-auto"
            >
              Open full demo page →
            </Link>
          </div>
          <div className="mt-10">
            <ProductDemoPlayer
              variant="cohorts"
              quality="web"
              showChapters={true}
              showDownloadActions={false}
            />
          </div>
        </section>

        <EditorialRule />

        {/* 3. TEAM LAB: LIVE MULTIPLAYER WORKSHOPS */}
        <section id="team-lab" className={`${FC_CONTAINER} py-20 sm:py-24`}>
          <EditorialSectionHeading
            title="Team Lab: run the workshop live."
            subtitle="Two multiplayer tools for your sessions. Founders join by QR code, no account needed."
          />

          <div className="mt-16 space-y-20 sm:space-y-28">
            {/* 01 Idea Shootout */}
            <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <div className="fc-num text-xs text-slate-400">
                  01 · Idea Shootout
                </div>
                <h3 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
                  Pick the idea worth building.
                </h3>
                <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-500">
                  Everyone pitches one idea anonymously and scores the rest
                  blind. The leaderboard reveals itself when scoring ends.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
                  {[
                    'No self-scoring, no names until reveal',
                    'Flags where co-founders disagree',
                    'Winner moves straight to the canvas',
                  ].map((bullet) => (
                    <li key={bullet} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <FocusShootoutPreview />
            </div>

            {/* 02 Team Canvas */}
            <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
              <div className="lg:order-2">
                <div className="fc-num text-xs text-slate-400">
                  02 · Team Canvas
                </div>
                <h3 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
                  Build the business model together.
                </h3>
                <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-500">
                  A live 9-block canvas: up to eight people add, move and vote
                  on sticky notes at once.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
                  {[
                    'Each seat gets its own colour',
                    'One-click brief summarises the board',
                    'Stays open beside every module',
                  ].map((bullet) => (
                    <li key={bullet} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:order-1">
                <FocusTeamCanvasPreview />
              </div>
            </div>
          </div>

          <p className="mt-16 border-t border-[#E8EAE8] pt-6 text-sm text-slate-500">
            Mentors launch both from the cohort portal and share the room by QR
            code.
          </p>
        </section>

        {/* 4. BUILT FOR STRIP */}
        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div
            className={`${FC_CONTAINER} grid gap-6 py-10 sm:grid-cols-[200px_1fr] sm:items-center`}
          >
            <div className="text-sm font-medium text-slate-900">Built for</div>
            <div className="flex flex-wrap gap-x-8 gap-y-3 text-[15px] text-slate-600">
              <span>University incubators</span>
              <span>LEOs &amp; Growth Hubs</span>
              <span>Seed accelerators</span>
              <span>Corporate venture studios</span>
            </div>
          </div>
        </section>

        {/* 5. ENQUIRY FORM */}
        <section
          id="enquire"
          className={`${FC_CONTAINER} grid scroll-mt-20 gap-12 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <div>
            <EditorialSectionHeading
              title="Enquire about a cohort."
              subtitle="Tell us about your batch and we’ll come back with tailored pricing and a sandbox cohort."
            />
            <div className="mt-8 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">
                TW
              </div>
              <div className="text-sm">
                <div className="font-medium text-slate-900">Thomas Walsh</div>
                <a
                  href="mailto:tom@startuppreflight.com"
                  className="text-slate-500 hover:text-slate-900"
                >
                  tom@startuppreflight.com
                </a>
              </div>
            </div>
            <ul className="mt-8 space-y-2.5 text-sm text-slate-600">
              {[
                'All 12 modules and Team Lab for every founder',
                'Director dashboard, dropout radar & mentor accounts',
                'Direct reply from Thomas within two working days',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {isSubmitted ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8EAE8] bg-white p-10 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 text-white">
                <Check className="h-5 w-5" />
              </div>
              <div className="mt-4 text-base font-semibold text-slate-900">
                Thanks — enquiry sent.
              </div>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Your details have been emailed to Thomas Walsh, who will reply
                within two working days.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid gap-5 rounded-2xl border border-[#E8EAE8] bg-white p-6 sm:grid-cols-2 sm:p-8"
            >
              <label className="block text-sm">
                <span className="font-medium text-slate-900">Your name</span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Aoife Brennan"
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-900">Work email</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@programme.ie"
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-900">Organisation</span>
                <input
                  required
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="NovaUCD"
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-900">Batch size</span>
                <select
                  value={cohortSize}
                  onChange={(e) => setCohortSize(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                >
                  <option value="Up to 25">Up to 25</option>
                  <option value="26–50">26–50</option>
                  <option value="50–100">50–100</option>
                  <option value="100+">100+</option>
                </select>
              </label>

              <div className="sm:col-span-2">
                <span className="text-sm font-medium text-slate-900">
                  Organisation type
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    ['UNIVERSITY', 'University'],
                    ['LEO_GROWTH_HUB', 'LEO / Growth Hub'],
                    ['ACCELERATOR', 'Accelerator'],
                    ['COWORKING', 'Coworking'],
                    ['OTHER', 'Other'],
                  ].map(([val, label]) => {
                    const selected = organizationType === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setOrganizationType(val)}
                        className={`rounded-full border px-4 py-2 text-sm transition ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50 font-medium text-slate-900'
                            : 'border-[#E8EAE8] text-slate-600 hover:bg-[#F6F7F6]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {organizationType === 'OTHER' && (
                  <input
                    type="text"
                    value={customOrganizationType}
                    onChange={(e) => setCustomOrganizationType(e.target.value)}
                    placeholder="Describe your organisation or programme"
                    className="mt-3 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                )}
              </div>

              <div className="sm:col-span-2">
                <span className="text-sm font-medium text-slate-900">
                  Region
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {REGION_OPTIONS.map((opt) => {
                    const selected = regionalFocus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRegionalFocus(opt.value)}
                        className={`rounded-full border px-4 py-2 text-sm transition ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50 font-medium text-slate-900'
                            : 'border-[#E8EAE8] text-slate-600 hover:bg-[#F6F7F6]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {regionalFocus === 'OTHER' && (
                  <input
                    type="text"
                    value={customRegionText}
                    onChange={(e) => setCustomRegionText(e.target.value)}
                    placeholder="Which country or region?"
                    className="mt-3 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                )}
              </div>

              <label className="block text-sm sm:col-span-2">
                <span className="font-medium text-slate-900">
                  Anything else?
                </span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Start date, goals, funder reporting needs…"
                  className="mt-2 w-full rounded-xl border border-[#E8EAE8] px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              {submitError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 sm:col-span-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    'Send enquiry'
                  )}
                </button>
              </div>
            </form>
          )}
        </section>

        <EditorialRule />

        {/* 6. FAQ + CLOSING */}
        <section
          className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}
        >
          <EditorialSectionHeading title="Programme questions." />
          <EditorialFaqAccordion items={COHORT_FAQS} />
        </section>

        <EditorialClosingBand
          title="See it with your own batch."
          subtitle="A 20-minute walkthrough with a sandbox cohort."
          ctaLabel="Enquire here"
          ctaHref="#enquire"
        />
      </main>

      <MarketingFooter />
    </div>
  );
}
