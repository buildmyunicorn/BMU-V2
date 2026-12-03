import React from 'react';
import type { Metadata } from 'next';
import { LegalDocumentLayout } from '@/components/marketing/legal-document-layout';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description:
    'EU & UK GDPR Data Protection Notice for Startup Preflight — what we collect, why, and the control you have over it.',
};

export default function PrivacyPolicyPage() {
  const topSummary = (
    <div className="mb-12 grid gap-px overflow-hidden rounded-2xl border border-[#E8EAE8] bg-[#E8EAE8] sm:grid-cols-3">
      {[
        [
          'Your plan is yours',
          'We never sell it or use it to train public AI models.',
        ],
        [
          'Hosted in Dublin',
          'Google Cloud, europe-west1. EU and UK GDPR apply.',
        ],
        [
          'Delete any time',
          'Export or erase your account from settings.',
        ],
      ].map(([heading, desc]) => (
        <div key={heading} className="bg-white p-5">
          <div className="text-sm font-semibold text-slate-900">{heading}</div>
          <div className="mt-1 text-sm leading-relaxed text-slate-500">
            {desc}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <LegalDocumentLayout
      title="Privacy policy"
      updated="Nov 2026"
      intro="What we collect, why, and the control you have over it."
      topSummary={topSummary}
      sections={[
        {
          id: 's1',
          title: 'Who we are',
          content: (
            <>
              <p>
                Startup Preflight (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
                &ldquo;us&rdquo;), founded in 2026 and headquartered in Dublin,
                Ireland, operates the Startup Preflight web application,
                workspace platform, and hosted validation survey engine in
                compliance with the{' '}
                <strong>
                  EU General Data Protection Regulation (GDPR)
                </strong>
                , the <strong>Irish Data Protection Act 2018</strong>, and the{' '}
                <strong>UK GDPR / Data Protection Act 2018</strong>.
              </p>
              <p>
                Depending on your relationship with us, we act as either a{' '}
                <strong>Data Controller</strong> (for founder accounts, billing
                records, and direct support) or a{' '}
                <strong>Data Processor</strong> (when you publish a customer
                validation survey or waitlist page at{' '}
                <code className="fc-num rounded bg-[#F6F7F6] px-1.5 py-0.5 text-xs text-slate-900">
                  startuppreflight.com/v/[slug]
                </code>
                , where you are the controller of your respondents&rsquo;
                answers and we process them solely on your instruction).
              </p>
              <p>This policy took effect on 1 January 2026.</p>
            </>
          ),
        },
        {
          id: 's2',
          title: 'What we collect',
          content: (
            <ul>
              <li>
                <strong>Account data</strong> — name, email address,
                cryptographically salted password hashes (managed via
                Better-Auth), country of residence, preferred currency, and
                cohort affiliation.
              </li>
              <li>
                <strong>Plan and workspace data</strong> — everything you enter
                across the 12 modules (A–L) and Team Lab boards, including
                concept canvases, market research, supplier schedules, survival
                budgets, 36-month cashflows, and compiled plans.
              </li>
              <li>
                <strong>Survey and waitlist responses</strong> — ratings,
                multiple-choice selections, interview notes, and optional
                waitlist email addresses submitted to your public survey page
                (strictly isolated from public unauthenticated endpoints).
              </li>
              <li>
                <strong>Billing</strong> — processed directly by{' '}
                <strong>Stripe Payments Europe, Ltd.</strong> (PCI-DSS Level 1).
                We never store, view, or transmit raw payment card numbers or
                CVV codes.
              </li>
              <li>
                <strong>Security and technical telemetry</strong> — IP address
                (used for DDoS defense, rate-limiting, and geo-IP regional
                pre-selection), browser metadata, and AI token consumption logs.
              </li>
            </ul>
          ),
        },
        {
          id: 's3',
          title: 'How we use AI',
          content: (
            <>
              <p>
                Startup Preflight uses Google Cloud GenAI (Vertex AI / Gemini)
                through a secure server-side router to provide synthesis,
                blind-spot reviews, and grant checks.
              </p>
              <ul>
                <li>
                  <strong>Zero public model training:</strong> Under our
                  enterprise terms with Google Cloud, your business plans, trade
                  secrets, and financial inputs are never used to train or
                  improve public foundation models.
                </li>
                <li>
                  <strong>Server-side isolation:</strong> API keys are never
                  exposed to client browsers, and prompts are sanitized before
                  execution.
                </li>
                <li>
                  <strong>BYOK encryption:</strong> Bring-Your-Own-Key (BYOK)
                  credentials are encrypted at rest using{' '}
                  <strong>AES-256-GCM</strong> and decrypted exclusively in
                  memory during authorized requests.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 's4',
          title: 'Legal bases',
          content: (
            <p>
              Under GDPR Article 6 we rely on:{' '}
              <strong>performance of a contract</strong> (Art. 6(1)(b), to host
              workspaces, surveys, and exports),{' '}
              <strong>legitimate interests</strong> (Art. 6(1)(f), to safeguard
              security and enforce rate limits), <strong>consent</strong> (Art.
              6(1)(a), for optional product updates or waitlist sign-ups), and{' '}
              <strong>legal obligation</strong> (Art. 6(1)(c), to maintain
              statutory VAT, PRSI/NIC, and tax accounting records).
            </p>
          ),
        },
        {
          id: 's5',
          title: 'Sub-processors and location',
          content: (
            <>
              <p>
                Primary databases and application services are hosted in the
                European Union on{' '}
                <strong>
                  Google Cloud Platform (Dublin, Ireland / europe-west1)
                </strong>
                . Key sub-processors bound by GDPR Data Processing Agreements
                include:
              </p>
              <ul>
                <li>
                  <strong>Google Cloud Platform</strong> — Cloud SQL
                  (PostgreSQL), Cloud Run, and Gemini Enterprise AI (Ireland /
                  EU).
                </li>
                <li>
                  <strong>Stripe Payments Europe, Ltd.</strong> — payment
                  processing, subscriptions, and tax compliance (Ireland /
                  Global).
                </li>
                <li>
                  <strong>Prolific Science Ltd</strong> — optional verified
                  survey participant panel fulfillment in Module C (United
                  Kingdom).
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 's6',
          title: 'Cookies',
          content: (
            <p>
              We do not sell personal data or run third-party advertising
              trackers. We use strictly necessary session cookies (
              <code className="fc-num rounded bg-[#F6F7F6] px-1.5 py-0.5 text-xs text-slate-900">
                HttpOnly
              </code>
              ,{' '}
              <code className="fc-num rounded bg-[#F6F7F6] px-1.5 py-0.5 text-xs text-slate-900">
                SameSite=Lax
              </code>
              ) to keep you signed in, and a preference cookie (
              <code className="fc-num rounded bg-[#F6F7F6] px-1.5 py-0.5 text-xs text-slate-900">
                spf_region
              </code>
              ) to remember whether you selected Ireland, the UK, or Global.
            </p>
          ),
        },
        {
          id: 's7',
          title: 'Retention and deletion',
          content: (
            <p>
              We retain workspace plans and account data while your account
              remains active. After a pass ends, your plan stays accessible in a
              read-only vault until you delete it. When you delete an account,
              all associated plans, canvases, financial models, and survey
              responses are purged from our live database within 30 days.
            </p>
          ),
        },
        {
          id: 's8',
          title: 'Your rights',
          content: (
            <p>
              Under EU and UK GDPR you hold the right of{' '}
              <strong>access</strong> (Art. 15),{' '}
              <strong>rectification</strong> (Art. 16),{' '}
              <strong>erasure / &ldquo;be forgotten&rdquo;</strong> (Art. 17),
              and <strong>data portability</strong> (Art. 20, via PDF, Markdown,
              or JSON export). You can exercise these directly in workspace
              settings or by emailing us.
            </p>
          ),
        },
        {
          id: 's9',
          title: 'Contact and complaints',
          content: (
            <>
              <p>
                Email{' '}
                <a href="mailto:hello@startuppreflight.com">
                  hello@startuppreflight.com
                </a>{' '}
                (Dublin, Ireland) with any privacy request or question.
              </p>
              <p>
                You also have the right to lodge a complaint with your local
                supervisory authority: in Ireland, the{' '}
                <strong>Data Protection Commission (DPC)</strong>, 21
                Fitzwilliam Square South, Dublin 2 (
                <a
                  href="https://www.dataprotection.ie"
                  target="_blank"
                  rel="noreferrer"
                >
                  dataprotection.ie
                </a>
                ); in the UK, the{' '}
                <strong>Information Commissioner&rsquo;s Office (ICO)</strong>,
                Wycliffe House, Water Lane, Wilmslow (
                <a href="https://ico.org.uk" target="_blank" rel="noreferrer">
                  ico.org.uk
                </a>
                ).
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
