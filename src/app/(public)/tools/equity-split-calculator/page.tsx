import React from 'react';
import type { Metadata } from 'next';
import { MarketingHeader, MarketingFooter } from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialPageHeader,
  EditorialSectionHeading,
  EditorialFaqAccordion,
  EditorialClosingBand,
} from '@/components/marketing/editorial-kit';
import { EquitySplitCalculatorClient } from '@/components/marketing/equity-split-calculator-client';

const PAGE_URL = 'https://startuppreflight.com/tools/equity-split-calculator';

export const metadata: Metadata = {
  title: 'Free co-founder equity split calculator (Ireland & UK)',
  description:
    'Work out a fair co-founder equity split in 5 minutes. Weigh time, skills, cash and risk, preview 4-year vesting, and send the result to your co-founder. Free, no signup.',
  keywords: [
    'equity split calculator',
    'co-founder equity split',
    'founder equity calculator',
    'how to split equity between co-founders',
    'startup equity calculator Ireland',
    'startup equity calculator UK',
    'vesting calculator',
    'sweat equity calculator',
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: 'Free Co-Founder Equity Split Calculator',
    description:
      'Weigh time, skills, cash and risk to find a fair split, with vesting preview and a shareable link for your co-founder.',
    url: PAGE_URL,
    siteName: 'Startup Preflight',
    type: 'website',
    images: [{ url: '/images/og-image.png', width: 1200, height: 630, alt: 'Co-founder equity split calculator' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Co-Founder Equity Split Calculator',
    description: 'Find a fair co-founder split in 5 minutes. Free, no signup.',
    images: ['/images/og-image.png'],
  },
};

const FAQS = [
  {
    question: 'How should co-founders split equity?',
    answer:
      'Base it on what each person will contribute from here on (time, skills, sales, risk and cash), not just who had the idea. Then protect everyone with vesting, so equity is earned over time rather than handed out on day one.',
  },
  {
    question: 'Is a 50/50 split a bad idea?',
    answer:
      'Not necessarily. An equal split works well when founders contribute similar amounts and want to avoid friction. The risk is deadlock on decisions, which you can solve in a shareholders’ agreement with a casting vote or a named CEO.',
  },
  {
    question: 'What is vesting and do we really need it?',
    answer:
      'Vesting means founders earn their shares over time, usually 4 years with a 1-year cliff. If someone leaves after 6 months, they leave with nothing, instead of walking away with a large stake in a company others are still building. Investors almost always expect it.',
  },
  {
    question: 'Should cash investment get extra equity?',
    answer:
      'Small amounts usually don’t. Larger amounts are often recorded as a director’s loan or convertible note that is repaid or converts at your first funding round. That keeps the effort-based split clean.',
  },
  {
    question: 'How do I issue the shares in Ireland or the UK?',
    answer:
      'In Ireland, shares are allotted by the company and reported to the CRO on Form B5. In the UK, you file form SH01 at Companies House within one month. In both cases, get a solicitor to draft a shareholders’ agreement covering vesting and leavers.',
  },
  {
    question: 'Is this calculator legal advice?',
    answer:
      'No. It gives you a structured starting point for the conversation with your co-founders. Always confirm the final structure with a solicitor and accountant.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Co-Founder Equity Split Calculator',
      url: PAGE_URL,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      publisher: { '@type': 'Organization', name: 'Startup Preflight', url: 'https://startuppreflight.com' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    },
  ],
};

export default function EquitySplitCalculatorPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MarketingHeader active="tools" />

      <main className="flex-1">
        <EditorialPageHeader
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Free tools' },
            { label: 'Equity split calculator' },
          ]}
          title="Co-founder equity split calculator."
          subtitle="Weigh time, skills, cash and risk to find a fair starting split, preview vesting, and send it to your co-founder. Free, no signup."
        />

        <section className={`${FC_CONTAINER} pb-20 sm:pb-24`}>
          <EquitySplitCalculatorClient />
        </section>

        <section className="border-y border-[#E8EAE8] bg-[#F6F7F6]">
          <div className={`${FC_CONTAINER} grid gap-10 py-20 lg:grid-cols-3 lg:gap-12`}>
            {[
              [
                'Score the future, not the past',
                'Equity rewards the work still to come. Whoever had the idea six months ago matters less than who will build and sell for the next four years.',
              ],
              [
                'Fill it in separately',
                'Each co-founder completes the calculator alone, then you compare links. The gaps between your answers are the conversation you need to have.',
              ],
              [
                'Vesting protects everyone',
                'A 4-year schedule with a 1-year cliff means nobody walks away with a big stake after a few months, including you.',
              ],
            ].map(([title, body]) => (
              <div key={title}>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={`${FC_CONTAINER} grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}>
          <EditorialSectionHeading title="Equity split questions." />
          <EditorialFaqAccordion items={FAQS} />
        </section>

        <EditorialClosingBand
          title="Agree on more than the split."
          subtitle="Start your plan free, then run Module F's blind-reveal co-founder alignment survey."
          ctaLabel="Start free"
          ctaHref="/register?ref=equity-split-calculator"
        />
      </main>

      <MarketingFooter />
    </div>
  );
}
