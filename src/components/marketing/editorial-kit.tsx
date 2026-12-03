import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  Lightbulb,
  Compass,
  MessageSquare,
  Wrench,
  Package,
  Users,
  TrendingUp,
  Megaphone,
  LineChart,
  Landmark,
  Building2,
  FileText,
} from 'lucide-react';

export const FC_CONTAINER = 'mx-auto max-w-[1200px] px-5 sm:px-8';

export type LandingEdition = 'GLOBAL' | 'IE' | 'UK';

export interface JourneyStage {
  stage: string;
  line: string;
  modules: {
    code: string;
    name: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

export const FOCUS_JOURNEY_STAGES: JourneyStage[] = [
  {
    stage: 'Idea',
    line: 'Shape the idea, size the market, test demand.',
    modules: [
      { code: 'A', name: 'Idea', icon: Lightbulb },
      { code: 'B', name: 'Market', icon: Compass },
      { code: 'C', name: 'Surveys', icon: MessageSquare },
    ],
  },
  {
    stage: 'Build',
    line: 'Decide what to build, how it runs, who does what.',
    modules: [
      { code: 'D', name: 'Product', icon: Wrench },
      { code: 'E', name: 'Operations', icon: Package },
      { code: 'F', name: 'Team', icon: Users },
    ],
  },
  {
    stage: 'Money',
    line: 'Price it, find customers, see when you break even.',
    modules: [
      { code: 'H', name: 'Pricing', icon: TrendingUp },
      { code: 'I', name: 'Marketing', icon: Megaphone },
      { code: 'J', name: 'Finance', icon: LineChart },
    ],
  },
  {
    stage: 'Launch',
    line: 'Match grants, get set up, compile the plan.',
    modules: [
      { code: 'K', name: 'Grants', icon: Landmark },
      { code: 'G', name: 'Set up', icon: Building2 },
      { code: 'L', name: 'Business plan', icon: FileText },
    ],
  },
];

export const FOCUS_TWELVE_MODULES = [
  { code: 'A', stage: 'Idea', name: 'Idea', summary: 'Concept canvas, storyboard, domain check and founder-idea fit score.' },
  { code: 'B', stage: 'Idea', name: 'Market', summary: 'Beachhead buyer, competitor scout, plain-English market sizing and export wedge.' },
  { code: 'C', stage: 'Idea', name: 'Surveys', summary: 'Bias-free validation questions, hosted survey and waitlist page, and interview notes.' },
  { code: 'D', stage: 'Build', name: 'Product', summary: 'Build-vs-buy options, channel comparison, V1 scope filter and work packages.' },
  { code: 'E', stage: 'Build', name: 'Operations', summary: 'Order flow, equipment and 3-quote supplier schedule, risk register and insurance.' },
  { code: 'F', stage: 'Build', name: 'Team', summary: 'Promoter profiles, survival budget, blind co-founder alignment and 3-year hiring.' },
  { code: 'H', stage: 'Money', name: 'Pricing', summary: 'Prices, written sales assumptions, visual breakeven slider and what-if sandbox.' },
  { code: 'I', stage: 'Money', name: 'Marketing', summary: 'Positioning, digital presence, first 10 customers playbook and marketing budget.' },
  { code: 'J', stage: 'Money', name: 'Finance', summary: '36-month cashflow, localized employer taxes and VAT, sensitivity and funding gap.' },
  { code: 'K', stage: 'Launch', name: 'Grants', summary: 'Non-dilutive grant, loan and investor tax-relief matcher with timing bridge.' },
  { code: 'G', stage: 'Launch', name: 'Set up', summary: 'Incorporation, domain and email, business banking, bookkeeping, insurance and GDPR.' },
  { code: 'L', stage: 'Launch', name: 'Business plan', summary: 'Official LEO, Innovate UK, Start Up Loans, SEIS/EIS and investor plan compiler.' },
];

export function EditorialRule() {
  return (
    <div className={FC_CONTAINER}>
      <div className="h-px bg-[#E8EAE8]" />
    </div>
  );
}

export function EditorialBreadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav
      className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
      aria-label="Breadcrumb"
    >
      {items.map((item, idx) => (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <span className="text-slate-300">/</span>}
          {item.href ? (
            <Link href={item.href} className="transition hover:text-slate-900">
              {item.label}
            </Link>
          ) : (
            <span className="text-slate-600">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function EditorialSectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div>
      <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[34px]">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-500">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export function EditorialPageHeader({
  breadcrumbs,
  meta,
  title,
  subtitle,
  actions,
  aside,
}: {
  breadcrumbs?: { label: string; href?: string }[];
  meta?: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section
      className={`${FC_CONTAINER} grid gap-8 pb-12 pt-12 sm:pb-14 sm:pt-16 lg:grid-cols-[1fr_auto] lg:items-end`}
    >
      <div>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <div className="mb-6">
            <EditorialBreadcrumbs items={breadcrumbs} />
          </div>
        )}
        {meta && <div className="mb-3 text-sm text-slate-500">{meta}</div>}
        <h1 className="max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-[48px]">
          {title}
        </h1>
        {subtitle && (
          <div className="mt-5 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
            {subtitle}
          </div>
        )}
        {actions && (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            {actions}
          </div>
        )}
      </div>
      {aside && <div>{aside}</div>}
    </section>
  );
}

export function EditorialClosingBand({
  title = 'Start with the idea you have.',
  subtitle = 'Module A takes about twenty minutes and costs nothing.',
  ctaLabel = 'Start Module A Free',
  ctaHref = '/register',
  secondaryAction,
}: {
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <section className={`${FC_CONTAINER} pb-20 sm:pb-24 print:hidden`}>
      <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-slate-900 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-white sm:text-[32px]">
            {title}
          </h2>
          <p className="mt-2 max-w-xl text-base text-slate-400">{subtitle}</p>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Link
            href={ctaHref}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 sm:w-auto"
          >
            {ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
          {secondaryAction}
        </div>
      </div>
    </section>
  );
}

export function EditorialFaqAccordion({
  items,
  numbered = false,
}: {
  items: { question: string; answer: string }[];
  numbered?: boolean;
}) {
  return (
    <div className="divide-y divide-[#E8EAE8] border-y border-[#E8EAE8]">
      {items.map((item, idx) => (
        <details key={item.question} className="group py-5">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 [&::-webkit-details-marker]:hidden">
            <span className="flex items-baseline gap-4 text-[15px] font-medium text-slate-900">
              {numbered && (
                <span className="fc-num text-xs text-slate-400">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              )}
              <span>{item.question}</span>
            </span>
            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180" />
          </summary>
          <p
            className={`mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 ${
              numbered ? 'pl-8' : ''
            }`}
          >
            {item.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
