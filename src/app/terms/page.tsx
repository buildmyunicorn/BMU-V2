import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocumentLayout } from '@/components/marketing/legal-document-layout';

export const metadata: Metadata = {
  title: 'Terms of service',
  description:
    'Terms of Service and Platform Usage Agreement for Startup Preflight.',
};

export default function TermsOfServicePage() {
  return (
    <LegalDocumentLayout
      title="Terms of service"
      updated="Nov 2026"
      intro="The agreement between you and Startup Preflight, in plain English where we can."
      sections={[
        {
          id: 's1',
          title: 'The agreement',
          content: (
            <p>
              By accessing, registering for, or using Startup Preflight,
              operated from Dublin, Ireland, you agree to these Terms of Service
              and our <Link href="/privacy">Privacy Policy</Link>. If you are
              entering into this agreement on behalf of a company, startup
              partnership, or university incubator, you confirm that you have
              authority to bind that organisation. Effective date: 1 January
              2026.
            </p>
          ),
        },
        {
          id: 's2',
          title: 'We’re not your adviser',
          content: (
            <>
              <p>
                <strong>Educational and preparation software only:</strong>{' '}
                Startup Preflight is a software tool that helps founders
                structure ideas, test assumptions, and format funding
                applications.{' '}
                <strong>
                  Startup Preflight is not a law firm, accountancy practice, or
                  regulated financial adviser.
                </strong>
              </p>
              <p>
                <strong>No guarantee of funding:</strong> While our compiler
                formats plans to official standards (including Ireland LEO
                Feasibility &amp; Priming, Enterprise Ireland, UK Innovate UK,
                British Business Bank Start Up Loans, and HMRC SEIS/EIS), final
                awards, loans, and investments remain at the sole, independent
                discretion of each funding body.
              </p>
            </>
          ),
        },
        {
          id: 's3',
          title: 'You own your work',
          content: (
            <ul>
              <li>
                <strong>Founder ownership:</strong> You retain 100% ownership
                and intellectual property rights in all startup ideas, financial
                models, team profiles, survey responses, and exported PDF/DOCX
                business plans created in your workspace. Startup Preflight
                takes zero equity and makes no claim over your venture.
              </li>
              <li>
                <strong>Platform IP:</strong> Startup Preflight retains all
                rights in the 12-module methodology, software interfaces,
                scoring logic, and brand assets.
              </li>
              <li>
                <strong>Confidentiality:</strong> Your business data is never
                sold to third parties or used to train public AI foundation
                models.
              </li>
            </ul>
          ),
        },
        {
          id: 's4',
          title: 'Passes and subscriptions',
          content: (
            <ul>
              <li>
                <strong>Module A:</strong> Free forever, no card required.
              </li>
              <li>
                <strong>6-month passes:</strong> One-off payment unlocking
                Modules B through L, official exports, and grant matching (Solo
                €79 / £69 / $89; Co-Founder €129 / £109 / $139).
              </li>
              <li>
                <strong>Living Vault micro-subscription:</strong> At Month 6,
                workspaces move into read-only vault mode unless you activate
                the optional Living Vault subscription (€7 / £6 / $8 per month)
                to keep all 12 modules editable and receive Grant Radar alerts.
                Cancel anytime in billing settings.
              </li>
              <li>
                <strong>Refunds:</strong> Direct pass purchases carry a 14-day
                refund window provided no deep Module L Pre-Flight Audits or
                document compiler exports have been run. AppSumo purchases
                follow AppSumo&rsquo;s 60-day guarantee; refunded voucher codes
                are revoked automatically.
              </li>
            </ul>
          ),
        },
        {
          id: 's5',
          title: 'Survey Boost Packs',
          content: (
            <p>
              Optional packs of 50, 100, or 250 verified human responses in
              Module C are fulfilled via participant panels including Prolific
              Science Ltd, typically within 24–72 hours. We guarantee the
              delivery of authentic, anti-bot verified human responses (with
              speeders scrubbed and replaced free of charge),{' '}
              <strong>not</strong> that respondents will endorse your idea or
              express willingness to buy. If an ultra-niche demographic cannot
              be fulfilled within 5 business days, a pro-rata refund or credit
              applies.
            </p>
          ),
        },
        {
          id: 's6',
          title: 'Co-founder alignment and Team Lab',
          content: (
            <p>
              In Module F&rsquo;s Blind-Reveal Alignment Survey and Team
              Lab&rsquo;s Idea Shootout, individual submissions stay hidden from
              other participants until scoring or submission concludes. Each
              founder is responsible for their own inputs.
            </p>
          ),
        },
        {
          id: 's7',
          title: 'Partners and referrals',
          content: (
            <p>
              Across Modules D, E, G, and J, Startup Preflight surfaces optional
              partner links and 3-quote supplier introductions (incorporation,
              banking, accounting, insurance, and vetted agencies). We may earn
              a referral fee or bank bounty from these partners; it never
              increases the price you pay, and engagements with any third party
              are governed by that provider&rsquo;s own terms.
            </p>
          ),
        },
        {
          id: 's8',
          title: 'Acceptable use',
          content: (
            <ul>
              <li>
                Do not use hosted survey pages (
                <code className="fc-num rounded bg-[#F6F7F6] px-1.5 py-0.5 text-xs text-slate-900">
                  /v/[slug]
                </code>
                ) for phishing, unlawful data harvesting, or bulk spam.
              </li>
              <li>
                Do not attempt to tamper with the AI router, bypass entitlement
                limits, or scrape the platform.
              </li>
              <li>
                Do not submit deliberately falsified financial statements
                intended to mislead grant assessors or lenders.
              </li>
            </ul>
          ),
        },
        {
          id: 's9',
          title: 'Liability',
          content: (
            <p>
              To the maximum extent permitted by Irish and European law, Startup
              Preflight shall not be liable for indirect, incidental, or
              consequential damages, including rejected grant applications or
              lost funding. Our total aggregate liability under these Terms
              shall not exceed the fees you paid to Startup Preflight in the 12
              months preceding a claim.
            </p>
          ),
        },
        {
          id: 's10',
          title: 'Governing law',
          content: (
            <p>
              These Terms and any dispute arising from them are governed by the
              laws of Ireland, and the courts of Dublin, Ireland have exclusive
              jurisdiction.
            </p>
          ),
        },
        {
          id: 's11',
          title: 'Contact',
          content: (
            <p>
              Questions about these Terms or institutional cohort agreements?
              Email{' '}
              <a href="mailto:hello@startuppreflight.com">
                hello@startuppreflight.com
              </a>{' '}
              (Dublin, Ireland).
            </p>
          ),
        },
      ]}
    />
  );
}
