'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileText,
  Loader2,
  Upload,
} from 'lucide-react';
import { PreflightMark } from '@/components/ui/brand-logo';
import {
  getQuoteRfpByTokenAction,
  submitQuoteResponseAction,
} from '@/app/actions/quote-concierge';

function formatRfpCategoryLabel(raw: string): string {
  const map: Record<string, string> = {
    SOFTWARE_DEV_AGENCY: 'Software & Product Build',
    ECOMMERCE_WEB_BUILD: 'Web & E-Commerce Build',
    BRANDING_UX_DESIGN: 'Design & Prototyping',
    COMMERCIAL_EQUIPMENT: 'Commercial Equipment & Machinery',
    MANUFACTURING_PACKAGING: 'Manufacturing & Tooling',
    SPECIALIST_CONSULTING: 'Specialist Technical Advisory',
  };
  return (
    map[raw] ||
    raw
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function getCurrencySymbol(curr: string): string {
  if (curr === 'GBP') return '£';
  if (curr === 'USD' || curr === 'AUD' || curr === 'CAD') return '$';
  return '€';
}

export default function QuoteSubmitPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [token, setToken] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<
    Awaited<ReturnType<typeof getQuoteRfpByTokenAction>> | null
  >(null);

  // Form State
  const [quoteAmountNet, setQuoteAmountNet] = useState('');
  const [estimatedWeeks, setEstimatedWeeks] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteFileUrl, setQuoteFileUrl] = useState('');
  const [quoteFileName, setQuoteFileName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    params.then((p) => {
      setToken(p.token);

      if (p.token === 'demo-preview') {
        setData({
          ok: true,
          rfp: {
            id: 'demo-rfp-001',
            projectTitle: 'RotaFlow Care — V1 Scheduling & Compliance Web App',
            rfpCategory: 'SOFTWARE_DEV_AGENCY',
            targetCountryCode: 'IE',
            currency: 'EUR',
            budgetRange: '€10,000 – €20,000',
            targetDeliveryTimeline: '8 – 10 Weeks',
            scopeSummary:
              'Design and build V1 multi-site staff scheduling web application with shift-swap approval workflows, statutory care-ratio alerts, and CSV payroll export.',
            workPackages: [
              {
                id: 'wp-1',
                name: 'Core Staff Roster & Role Auth',
                description:
                  'Secure manager/staff login, home locations, and weekly shift calendar.',
                targetDays: 12,
              },
              {
                id: 'wp-2',
                name: 'Shift-Swap & Ratio Compliance Engine',
                description:
                  'Mobile-friendly swap requests with automated minimum staffing guardrails.',
                targetDays: 15,
              },
              {
                id: 'wp-3',
                name: 'Payroll Export & Handover',
                description:
                  'Timesheet CSV export, QA testing, and production deployment.',
                targetDays: 8,
              },
            ],
            founderName: 'Thomas Walsh',
            founderCompany: 'RotaFlow Care Systems Ltd',
            equipmentItemName: null,
          },
          partner: {
            id: 'demo-partner-001',
            name: 'Harbour Digital Studio Ltd',
            logoEmoji: '🏢',
            category: 'Software & Product Development',
          },
          response: {
            id: 'demo-resp-001',
            status: 'OPENED',
            quoteCurrency: 'EUR',
          },
        });
        setIsLoading(false);
        return;
      }

      getQuoteRfpByTokenAction(p.token).then((res) => {
        setIsLoading(false);
        if (!res.ok) {
          setError(res.error || 'Invalid quotation link.');
        } else {
          setData(res);
          if (res.response?.status === 'QUOTE_SUBMITTED') {
            setIsSuccess(true);
            setQuoteAmountNet(res.response.quoteAmountNet || '');
            setQuoteFileName(res.response.quoteFileName || '');
            setQuoteFileUrl(res.response.quoteFileUrl || '');
            if (res.response.estimatedWeeks) {
              setEstimatedWeeks(String(res.response.estimatedWeeks));
            }
            if (res.response.quoteNotes) {
              setQuoteNotes(res.response.quoteNotes);
            }
          }
        }
      });
    });
  }, [params]);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setFormError('Please upload a PDF document (.pdf).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setFormError('PDF file size must be under 15 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setQuoteFileUrl(reader.result as string);
      setQuoteFileName(file.name);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!quoteAmountNet || Number(quoteAmountNet) <= 0) {
      setFormError('Please enter a valid net quotation amount.');
      return;
    }

    if (!quoteFileUrl) {
      setFormError('Please attach your official quotation PDF letter.');
      return;
    }

    if (token === 'demo-preview') {
      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitQuoteResponseAction({
        magicToken: token,
        quoteAmountNet: parseFloat(quoteAmountNet),
        estimatedWeeks: estimatedWeeks
          ? parseInt(estimatedWeeks, 10)
          : undefined,
        quoteNotes,
        quoteFileUrl,
        quoteFileName: quoteFileName || 'Official_Supplier_Quotation.pdf',
      });

      if (res.ok) {
        setIsSuccess(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setFormError(res.error || 'Failed to submit quotation.');
      }
    } catch {
      setFormError('Network error while uploading quotation. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F6] p-6">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading project quotation brief...</span>
        </div>
      </div>
    );
  }

  if (error || !data || !data.rfp || !data.partner) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F6] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E8EAE8] bg-white p-7 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-medium text-slate-900">
            Quotation link unavailable
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            {error || 'This quotation invitation link is invalid or has expired.'}
          </p>
        </div>
      </div>
    );
  }

  const { rfp, partner, isExpired } = data;
  const currencySymbol = getCurrencySymbol(rfp.currency);
  const formattedNetAmount = quoteAmountNet
    ? Number(quoteAmountNet).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '';

  const trackLabel =
    rfp.targetCountryCode === 'IE'
      ? '🇮🇪 Ireland Grant Track'
      : rfp.targetCountryCode === 'GB'
        ? '🇬🇧 UK Grant Track'
        : `${rfp.targetCountryCode} Procurement`;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F6] text-slate-900">
      {/* Top Minimal Supplier Portal Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E8EAE8] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900">
              <PreflightMark size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Supplier Quotation Portal
                </span>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  Verified Invite
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Invited supplier:{' '}
                <strong className="font-medium text-slate-800">
                  {partner.name}
                </strong>
              </div>
            </div>
          </div>

          <span className="rounded-full border border-[#E8EAE8] bg-[#F6F7F6] px-3 py-1 text-[11px] font-medium text-slate-700">
            {trackLabel}
          </span>
        </div>
      </header>

      {/* Main Two-Column Split: Editorial RFP Brief Left + Sticky Quote Form Right */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-4 py-7 sm:px-8 lg:grid-cols-12">
        {/* =============================================================== */}
        {/* LEFT COLUMN: EDITORIAL STATEMENT OF WORK & RFP BRIEF            */}
        {/* =============================================================== */}
        <section className="space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            {/* Editorial Header Block */}
            <div className="border-b border-[#E8EAE8] bg-[#FAF9F6] p-6">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-emerald-800">
                {formatRfpCategoryLabel(rfp.rfpCategory)} · Request for Quotation
              </div>
              <h1 className="mt-1.5 font-serif text-2xl font-medium leading-snug text-slate-900">
                {rfp.projectTitle}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Client:{' '}
                <strong className="font-medium text-slate-800">
                  {rfp.founderCompany || rfp.founderName}
                </strong>
                {rfp.founderCompany && rfp.founderName
                  ? ` (${rfp.founderName})`
                  : ''}
              </p>

              {rfp.equipmentItemName && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                  <span className="text-slate-400">Item:</span>
                  <span>{rfp.equipmentItemName}</span>
                </div>
              )}

              {/* 3 Tabular Summary Tiles */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#E8EAE8] pt-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E8EAE8] bg-white p-2.5">
                  <div className="text-[10px] text-slate-400">
                    Indicative budget
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {rfp.budgetRange}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E8EAE8] bg-white p-2.5">
                  <div className="text-[10px] text-slate-400">
                    Target timeline
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {rfp.targetDeliveryTimeline}
                  </div>
                </div>
                <div className="col-span-2 rounded-xl border border-[#E8EAE8] bg-white p-2.5 sm:col-span-1">
                  <div className="text-[10px] text-slate-400">
                    Work packages
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-700">
                    {rfp.workPackages?.length || 0} defined
                  </div>
                </div>
              </div>
            </div>

            {/* Scope & Work Packages Body */}
            <div className="space-y-5 p-6">
              <div>
                <h2 className="mb-1.5 text-xs font-semibold text-slate-800">
                  Project scope summary
                </h2>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                  {rfp.scopeSummary}
                </p>
              </div>

              {rfp.workPackages && rfp.workPackages.length > 0 && (
                <div>
                  <h2 className="mb-2 text-xs font-semibold text-slate-800">
                    Defined work packages ({rfp.workPackages.length})
                  </h2>
                  <div className="divide-y divide-[#E8EAE8] overflow-hidden rounded-xl border border-[#E8EAE8] bg-white">
                    {rfp.workPackages.map((wp, idx) => (
                      <div
                        key={wp.id || idx}
                        className="flex items-start justify-between gap-3 p-3.5 text-xs"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0 rounded-md border border-[#E8EAE8] bg-[#F6F7F6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            WP{String(idx + 1).padStart(2, '0')}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {wp.name}
                            </div>
                            {wp.description && (
                              <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                                {wp.description}
                              </div>
                            )}
                          </div>
                        </div>
                        {wp.targetDays && (
                          <span className="shrink-0 rounded-md bg-[#F6F7F6] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-600">
                            ~{wp.targetDays}d
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Government Grant Letterhead Compliance Checklist */}
              <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-4 text-xs text-slate-800">
                <div className="font-semibold text-amber-950">
                  Grant quotation checklist (required on your PDF)
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-950/80">
                  To satisfy government 3-quote grant rules, please upload a
                  formal PDF on company letterhead showing your{' '}
                  <strong>legal trading name</strong>,{' '}
                  <strong>company registration &amp; VAT number</strong>,{' '}
                  <strong>milestone itemization</strong>, and{' '}
                  <strong>net amount ex-VAT</strong>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* RIGHT COLUMN: STICKY OFFICIAL QUOTATION SUBMISSION CARD         */}
        {/* =============================================================== */}
        <aside className="lg:sticky lg:top-20 lg:col-span-5">
          {isSuccess ? (
            <div className="rounded-2xl border border-[#E8EAE8] bg-white p-7 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Check className="h-5 w-5" />
              </div>
              <div className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Quotation Delivered
              </div>
              <h2 className="mt-1 font-serif text-2xl font-medium text-slate-900">
                Thank you — your quote is on file.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Your net quotation of{' '}
                <strong className="font-mono font-semibold text-slate-900">
                  {rfp.currency} {formattedNetAmount || quoteAmountNet}
                </strong>{' '}
                (excl. VAT) and PDF have been delivered to{' '}
                <strong className="font-medium text-slate-800">
                  {rfp.founderName}
                </strong>{' '}
                and attached to their official grant pack.
              </p>

              {quoteFileName && (
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2.5 font-mono text-[11px] text-slate-700">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span className="truncate">{quoteFileName}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-5 border-b border-[#E8EAE8] pb-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Supplier Response
                </div>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  Submit your official quotation
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Sent directly to {rfp.founderName}&apos;s grant &amp;
                  procurement folder.
                </p>
              </div>

              {isExpired && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    This quotation invitation link has expired. Please contact
                    the founder if you need a fresh link.
                  </span>
                </div>
              )}

              {formError && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitQuote} className="space-y-4">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="quote-net-amount"
                      className="mb-1.5 block text-xs font-medium text-slate-700"
                    >
                      Net price ({rfp.currency} ex-VAT) *
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 font-mono text-xs font-semibold text-slate-400">
                        {currencySymbol}
                      </span>
                      <input
                        id="quote-net-amount"
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        disabled={Boolean(isExpired)}
                        value={quoteAmountNet}
                        onChange={(e) => setQuoteAmountNet(e.target.value)}
                        placeholder="12500.00"
                        className="w-full rounded-xl border border-[#E8EAE8] bg-white py-2.5 pl-8 pr-3.5 font-mono text-base font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 disabled:opacity-60 sm:text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quote-weeks"
                      className="mb-1.5 block text-xs font-medium text-slate-700"
                    >
                      Est. delivery (weeks)
                    </label>
                    <input
                      id="quote-weeks"
                      type="number"
                      min="1"
                      max="104"
                      disabled={Boolean(isExpired)}
                      value={estimatedWeeks}
                      onChange={(e) => setEstimatedWeeks(e.target.value)}
                      placeholder="e.g. 8"
                      className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 disabled:opacity-60 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quote-notes"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Scope inclusions &amp; assumptions
                  </label>
                  <textarea
                    id="quote-notes"
                    rows={3}
                    disabled={Boolean(isExpired)}
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="Briefly state key inclusions (e.g. UX prototyping, API integration, 30 days post-launch support)..."
                    className="w-full rounded-xl border border-[#E8EAE8] bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10 disabled:opacity-60 sm:text-xs"
                  />
                </div>

                {/* Official PDF Upload */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Official quotation PDF letter *
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileUpload}
                    disabled={Boolean(isExpired)}
                    className="hidden"
                  />

                  <div className="rounded-xl border border-dashed border-slate-300 bg-[#F6F7F6] p-4 text-center transition hover:border-emerald-600">
                    {quoteFileName ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2 font-medium text-slate-800">
                          <FileText className="h-4 w-4 shrink-0 text-emerald-700" />
                          <span className="truncate">{quoteFileName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="shrink-0 text-[11px] font-medium text-slate-500 hover:text-slate-900"
                        >
                          Replace
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(isExpired)}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-full flex-col items-center justify-center py-1 disabled:opacity-50"
                      >
                        <Upload className="mb-1.5 h-5 w-5 text-slate-400" />
                        <span className="text-xs font-semibold text-emerald-700 hover:underline">
                          Click to upload official PDF
                        </span>
                        <span className="mt-0.5 text-[10px] text-slate-400">
                          PDF on company letterhead · Max 15 MB
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(isExpired)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50 sm:text-sm"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Uploading quotation...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit official quotation</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </aside>
      </main>

      {/* Quiet Footer */}
      <footer className="px-6 py-5 text-center text-[11px] text-slate-400">
        Standardized 3-Quote Grant Procurement · Powered by{' '}
        <span className="font-medium text-slate-600">Startup Preflight</span>
      </footer>
    </div>
  );
}
