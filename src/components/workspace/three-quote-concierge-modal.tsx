'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Cog,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  MoreHorizontal,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  submitThreeQuoteRfpAction,
  getPlanQuotesAction,
} from '@/app/actions/quote-concierge';
import type { QuoteSupplierCategory } from '@/lib/partners/partner-catalog-store';
import type { QuoteRfpWorkPackageItem } from '@/db/schema';
import { formatPlanCurrency } from '@/lib/localization';

interface ThreeQuoteConciergeModalProps {
  isOpen: boolean;
  onClose: () => void;
  planId: string;
  planTitle: string;
  hqCountryCode?: string;
  baseCurrency?: string;
  sourceModule: 'MOD_D_PRODUCT_BUILD' | 'MOD_E_OPERATIONS';
  defaultCategory?: QuoteSupplierCategory;
  initialEquipmentName?: string;
  initialProjectTitle?: string;
  initialBudgetRangeText?: string;
  initialTimelineText?: string;
  initialWorkPackages?: Array<{
    id?: string;
    name?: string;
    title?: string;
    scope?: string;
    description?: string;
    targetDays?: number;
  }>;
  initialBudgetEstimate?: number;
  initialScopeSummary?: string;
  initialFounderContact?: {
    name?: string;
    email?: string;
    phone?: string;
    companyName?: string;
  };
  onSuccess?: () => void;
}

const SUPPLIER_CATEGORIES: Array<{
  id: QuoteSupplierCategory;
  label: string;
  sub: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'DEV_AGENCY',
    label: 'Software & web build',
    sub: 'Vetted dev studios',
    Icon: Code2,
  },
  {
    id: 'NO_CODE_STUDIO',
    label: 'E-commerce & no-code',
    sub: 'Shopify & web portals',
    Icon: ShoppingBag,
  },
  {
    id: 'EQUIPMENT_SUPPLIER',
    label: 'Equipment & machinery',
    sub: 'Tools, kit & hardware',
    Icon: Cog,
  },
  {
    id: 'BRANDING_DESIGN',
    label: 'Packaging & brand',
    sub: 'Print, tooling & design',
    Icon: Package,
  },
  {
    id: 'OTHER',
    label: 'Other specialist',
    sub: 'Custom supplier brief',
    Icon: MoreHorizontal,
  },
];

export function ThreeQuoteConciergeModal({
  isOpen,
  onClose,
  planId,
  planTitle,
  hqCountryCode = 'IE',
  baseCurrency = 'EUR',
  sourceModule,
  defaultCategory = 'DEV_AGENCY',
  initialEquipmentName,
  initialProjectTitle,
  initialBudgetRangeText,
  initialTimelineText,
  initialWorkPackages,
  initialBudgetEstimate,
  initialScopeSummary,
  initialFounderContact,
  onSuccess,
}: ThreeQuoteConciergeModalProps) {
  const isUK = hqCountryCode === 'GB';
  const currencySymbol = isUK ? '£' : baseCurrency === 'USD' ? '$' : '€';

  const [rfpCategory, setRfpCategory] = useState<QuoteSupplierCategory>(
    sourceModule === 'MOD_E_OPERATIONS' ? 'EQUIPMENT_SUPPLIER' : defaultCategory
  );
  const [customCategoryText, setCustomCategoryText] = useState('');
  const [projectTitle, setProjectTitle] = useState(
    initialEquipmentName
      ? `3 quotes for ${initialEquipmentName}`
      : `${planTitle} — V1 build & delivery`
  );
  const [budgetRange, setBudgetRange] = useState(
    initialBudgetEstimate
      ? `${currencySymbol}${Math.round(initialBudgetEstimate * 0.8).toLocaleString()} – ${currencySymbol}${Math.round(initialBudgetEstimate * 1.2).toLocaleString()} ex-VAT`
      : `${currencySymbol}5,000 – ${currencySymbol}15,000 ex-VAT`
  );
  const [targetDeliveryTimeline, setTargetDeliveryTimeline] =
    useState('6–8 weeks');
  const [isCustomTimeline, setIsCustomTimeline] = useState(false);
  const [customTimelineText, setCustomTimelineText] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [scopeSummary, setScopeSummary] = useState(
    initialScopeSummary ||
      (sourceModule === 'MOD_E_OPERATIONS'
        ? `Formal itemized equipment quotation needed for grant compliance (${
            isUK ? 'Innovate UK & Start Up Loans' : 'LEO & Enterprise Ireland Appendix C'
          }). Please include make, model, lead time, warranty, and net ex-VAT pricing.`
        : `V1 build broken into clear deliverable work packages. Requires a formal itemized net ex-VAT quote on company letterhead for ${
            isUK ? 'Innovate UK / SEIS' : 'LEO Priming / Feasibility Appendix C'
          }.`)
  );

  const [workPackages, setWorkPackages] = useState<QuoteRfpWorkPackageItem[]>(
    () => {
      if (initialWorkPackages && initialWorkPackages.length > 0) {
        return initialWorkPackages.map((wp, idx) => ({
          id: wp.id || `wp_${idx + 1}`,
          name: wp.name || wp.title || `Work Package ${idx + 1}`,
          description: wp.description || wp.scope || '',
          targetDays: wp.targetDays || 14,
        }));
      }
      if (sourceModule === 'MOD_E_OPERATIONS' && initialEquipmentName) {
        return [
          {
            id: 'item_1',
            name: initialEquipmentName,
            description:
              'Formal itemized quote on company letterhead showing VAT/company number, warranty, and lead time.',
            targetDays: 7,
          },
        ];
      }
      return [
        {
          id: 'wp_1',
          name: 'WP1 · Core setup & data',
          description: 'Database schema, authentication, hosting, and core API.',
          targetDays: 14,
        },
        {
          id: 'wp_2',
          name: 'WP2 · Customer screens & workflow',
          description: 'Responsive customer interface and main user journey.',
          targetDays: 21,
        },
        {
          id: 'wp_3',
          name: 'WP3 · Payments & launch testing',
          description: 'Checkout integration, edge-case testing, and handover.',
          targetDays: 14,
        },
      ];
    }
  );

  const [founderName, setFounderName] = useState(
    initialFounderContact?.name || ''
  );
  const [founderEmail, setFounderEmail] = useState(
    initialFounderContact?.email || ''
  );
  const [founderPhone, setFounderPhone] = useState(
    initialFounderContact?.phone || ''
  );
  const [founderCompany, setFounderCompany] = useState(
    initialFounderContact?.companyName || planTitle
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<{
    ok: boolean;
    partnerNames?: string[];
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialFounderContact?.name && !founderName) {
      setFounderName(initialFounderContact.name);
    }
    if (initialFounderContact?.email && !founderEmail) {
      setFounderEmail(initialFounderContact.email);
    }
    if (!founderCompany) {
      setFounderCompany(initialFounderContact?.companyName || planTitle || '');
    }
    if (sourceModule === 'MOD_E_OPERATIONS') {
      setRfpCategory('EQUIPMENT_SUPPLIER');
      if (initialEquipmentName) {
        setProjectTitle(`3 quotes for ${initialEquipmentName}`);
      }
    } else {
      setRfpCategory(defaultCategory);
      setProjectTitle(
        initialProjectTitle ||
          (initialEquipmentName
            ? `3 quotes for ${initialEquipmentName}`
            : `${planTitle} — Statement of Work & quote request`)
      );
    }
    if (initialScopeSummary) {
      setScopeSummary(initialScopeSummary);
    }
    if (initialBudgetRangeText) {
      setBudgetRange(initialBudgetRangeText);
    } else if (
      typeof initialBudgetEstimate === 'number' &&
      initialBudgetEstimate > 0
    ) {
      setBudgetRange(
        `${currencySymbol}${Math.round(initialBudgetEstimate * 0.85).toLocaleString()} – ${currencySymbol}${Math.round(initialBudgetEstimate * 1.15).toLocaleString()} ex-VAT`
      );
    }
    if (initialTimelineText) {
      if (['2–4 weeks', '6–8 weeks', '3–4 months'].includes(initialTimelineText)) {
        setIsCustomTimeline(false);
        setTargetDeliveryTimeline(initialTimelineText);
      } else {
        setIsCustomTimeline(true);
        setCustomTimelineText(initialTimelineText);
      }
    }
    if (initialFounderContact) {
      if (initialFounderContact.name) setFounderName(initialFounderContact.name);
      if (initialFounderContact.email) setFounderEmail(initialFounderContact.email);
      if (initialFounderContact.phone) setFounderPhone(initialFounderContact.phone);
      if (initialFounderContact.companyName) {
        setFounderCompany(initialFounderContact.companyName);
      }
    }
    if (initialWorkPackages && initialWorkPackages.length > 0) {
      setWorkPackages(
        initialWorkPackages.map((wp, idx) => ({
          id: wp.id || `wp_${idx + 1}`,
          name: wp.name || wp.title || `Deliverable ${idx + 1}`,
          description: wp.description || wp.scope || '',
          targetDays: wp.targetDays || 14,
        }))
      );
    }
  }, [
    isOpen,
    sourceModule,
    defaultCategory,
    initialEquipmentName,
    planTitle,
    initialScopeSummary,
    initialBudgetEstimate,
    initialWorkPackages,
    currencySymbol,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleAddWorkPackage = () => {
    const nextIdx = workPackages.length + 1;
    setWorkPackages([
      ...workPackages,
      {
        id: `wp_${nextIdx}`,
        name: `WP${nextIdx} · Deliverable ${nextIdx}`,
        description: '',
        targetDays: 14,
      },
    ]);
  };

  const handleRemoveWorkPackage = (idx: number) => {
    setWorkPackages(workPackages.filter((_, i) => i !== idx));
  };

  const handleUpdateWp = (
    idx: number,
    field: keyof QuoteRfpWorkPackageItem,
    val: unknown
  ) => {
    setWorkPackages((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!founderName.trim() || !founderEmail.trim()) {
      setValidationError(
        'Enter your name and email below so suppliers know where to send your quotes.'
      );
      return;
    }

    setValidationError(null);
    setIsSubmitting(true);
    setDispatchResult(null);

    const effectiveTimeline =
      isCustomTimeline && customTimelineText.trim()
        ? customTimelineText.trim()
        : targetDeliveryTimeline;
    const effectiveScope =
      rfpCategory === 'OTHER' && customCategoryText.trim()
        ? `[Supplier Category: ${customCategoryText.trim()}] ${scopeSummary}`
        : scopeSummary;

    const res = await submitThreeQuoteRfpAction({
      planId,
      sourceModule,
      rfpCategory,
      projectTitle,
      budgetRange,
      targetDeliveryTimeline: effectiveTimeline,
      scopeSummary: effectiveScope,
      workPackages,
      founderContact: {
        name: founderName.trim(),
        email: founderEmail.trim(),
        phone: founderPhone.trim() || undefined,
        companyName: founderCompany.trim() || planTitle,
      },
      equipmentItemName: initialEquipmentName,
    });

    setIsSubmitting(false);

    if (res.ok) {
      setDispatchResult({
        ok: true,
        partnerNames: res.partnerNames,
      });
      if (onSuccess) {
        onSuccess();
      }
    } else {
      setDispatchResult({
        ok: false,
        error: res.error || 'Could not send quote request. Please try again.',
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-xs sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-2xl"
      >
        {/* Clean Focus Canvas Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-white px-6 py-5 sm:px-8 sm:py-6">
          <div>
            <div className="text-xs font-medium text-emerald-800">
              {isUK
                ? 'Grant-ready quotes · UK Innovate & Start Up Loans'
                : 'Grant-ready quotes · LEO Appendix C'}
            </div>
            <h3 className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-slate-900">
              Get 3 independent quotes
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              We send one clean brief to 3 vetted suppliers and attach returned
              ex-VAT PDFs directly to your plan.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-surface hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {dispatchResult?.ok ? (
          <div className="flex flex-col items-center overflow-y-auto px-6 py-10 text-center sm:px-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="mt-5 text-[24px] font-semibold tracking-tight text-slate-900">
              Quote request sent
            </h3>
            <p className="mt-2 max-w-md text-[15px] text-slate-500">
              We’ve sent your brief to vetted partners and emailed a copy to{' '}
              <span className="font-medium text-slate-900">{founderEmail}</span>.
            </p>

            {dispatchResult.partnerNames &&
            dispatchResult.partnerNames.length > 0 ? (
              <div className="mt-6 w-full max-w-md rounded-2xl border border-line bg-surface p-4 text-left">
                <div className="text-xs font-medium text-slate-500">
                  Invited suppliers
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {dispatchResult.partnerNames.map((name, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2.5 text-sm font-medium text-slate-900"
                    >
                      <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-4 w-full max-w-md rounded-2xl border border-line bg-white p-4 text-left text-sm text-slate-600">
              <div className="font-medium text-slate-900">What happens next</div>
              <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
                <li>
                  <span className="num mr-2 text-slate-400">1</span>
                  Suppliers upload itemized net ex-VAT PDF quotes on letterhead.
                </li>
                <li>
                  <span className="num mr-2 text-slate-400">2</span>
                  You get an email alert as each quote arrives.
                </li>
                <li>
                  <span className="num mr-2 text-slate-400">3</span>
                  All 3 quotes attach automatically to Business Plan Appendix C.
                </li>
              </ol>
            </div>

            <button
              type="button"
              onClick={() => {
                setDispatchResult(null);
                onClose();
              }}
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              Done
              <Check className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8 scroll-thin">
              {(validationError || dispatchResult?.error) && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{validationError || dispatchResult?.error}</span>
                </div>
              )}

              {/* 1. Supplier Category (Focus Canvas Cards) */}
              <div>
                <label className="block text-sm font-medium text-slate-900">
                  What kind of supplier do you need?
                </label>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SUPPLIER_CATEGORIES.map(({ id, label, sub, Icon }) => {
                    const on = rfpCategory === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setRfpCategory(id)}
                        className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            on
                              ? 'bg-white text-emerald-700'
                              : 'bg-surface text-slate-500'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">
                            {label}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {rfpCategory === 'OTHER' && (
                  <input
                    type="text"
                    value={customCategoryText}
                    onChange={(e) => setCustomCategoryText(e.target.value)}
                    placeholder="Describe the specialist supplier (e.g. food-grade bottling, CAD tooling)..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                )}
              </div>

              {/* 2. Title & Budget */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Brief title
                  </label>
                  <input
                    type="text"
                    required
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g. V1 web app build"
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Target budget (ex-VAT)
                  </label>
                  <input
                    type="text"
                    required
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    placeholder={`e.g. ${currencySymbol}5,000 – ${currencySymbol}12,000 ex-VAT`}
                    className="num mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                </div>
              </div>

              {/* 3. Timeline Pills */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Target timeline
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['2–4 weeks', '6–8 weeks', '3–4 months'].map((t) => {
                    const on = !isCustomTimeline && targetDeliveryTimeline === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setIsCustomTimeline(false);
                          setTargetDeliveryTimeline(t);
                        }}
                        className={`rounded-full border px-4 py-2 text-sm transition ${
                          on
                            ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                            : 'border-line text-slate-600 hover:bg-surface'
                        }`}
                      >
                        {on ? '✓ ' : ''}
                        {t}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setIsCustomTimeline(true)}
                    className={`rounded-full border px-4 py-2 text-sm transition ${
                      isCustomTimeline
                        ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                        : 'border-line text-slate-600 hover:bg-surface'
                    }`}
                  >
                    {isCustomTimeline ? '✓ ' : ''}Other
                  </button>
                </div>
                {isCustomTimeline && (
                  <input
                    type="text"
                    value={customTimelineText}
                    onChange={(e) => setCustomTimelineText(e.target.value)}
                    placeholder="Specify custom lead time (e.g. phased over 12 weeks)..."
                    className="mt-3 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                  />
                )}
              </div>

              {/* 4. Scope Summary */}
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  What needs to be quoted?
                </label>
                <textarea
                  rows={3}
                  required
                  value={scopeSummary}
                  onChange={(e) => setScopeSummary(e.target.value)}
                  placeholder="Key deliverables, specifications, or grant requirements..."
                  className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-white p-3.5 text-base leading-relaxed text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                />
              </div>

              {/* 5. Work Packages / Items */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Deliverables &amp; items
                  </label>
                  <button
                    type="button"
                    onClick={handleAddWorkPackage}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add item
                  </button>
                </div>

                <div className="mt-2 divide-y divide-line rounded-2xl border border-line bg-white">
                  {workPackages.map((wp, idx) => (
                    <div
                      key={wp.id || idx}
                      className="group flex items-start gap-3 p-3.5"
                    >
                      <span className="num mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-medium text-slate-500">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <input
                          type="text"
                          value={wp.name}
                          onChange={(e) =>
                            handleUpdateWp(idx, 'name', e.target.value)
                          }
                          placeholder="Deliverable or item name"
                          className="w-full bg-transparent text-base font-medium text-slate-900 outline-none focus:text-emerald-900 sm:text-sm"
                        />
                        <input
                          type="text"
                          value={wp.description}
                          onChange={(e) =>
                            handleUpdateWp(idx, 'description', e.target.value)
                          }
                          placeholder="Short note on what’s included"
                          className="w-full bg-transparent text-base text-slate-500 outline-none focus:text-slate-800 sm:text-xs"
                        />
                      </div>
                      {workPackages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveWorkPackage(idx)}
                          className="p-1 text-slate-300 transition hover:text-rose-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 6. Contact Details */}
              <div className="rounded-2xl bg-surface p-5">
                <div className="text-sm font-medium text-slate-900">
                  Where should suppliers send your quotes?
                </div>
                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Your name
                    </label>
                    <input
                      type="text"
                      required
                      value={founderName}
                      onChange={(e) => setFounderName(e.target.value)}
                      placeholder="e.g. Sarah Conroy"
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={founderEmail}
                      onChange={(e) => setFounderEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Business name
                    </label>
                    <input
                      type="text"
                      required
                      value={founderCompany}
                      onChange={(e) => setFounderCompany(e.target.value)}
                      placeholder={planTitle}
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">
                      Phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={founderPhone}
                      onChange={(e) => setFounderPhone(e.target.value)}
                      placeholder="+353 87 123 4567"
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Focus Canvas Footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-white px-6 py-4 sm:px-8">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-surface"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending request…
                  </>
                ) : (
                  <>
                    Send to 3 suppliers
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * Embedded Tracker Card for Module D, Module E, and Module L.
 * Styled in clean Focus Canvas visual language.
 */
export function PlanQuotesTrackerCard({
  planId,
  baseCurrency = 'EUR',
  categoryFilter,
  onRequestNewQuotes,
}: {
  planId: string;
  baseCurrency?: string;
  categoryFilter?: QuoteSupplierCategory;
  onRequestNewQuotes?: () => void;
}) {
  const [rfps, setRfps] = useState<
    Array<{
      id: string;
      projectTitle: string;
      rfpCategory: string;
      budgetRange: string;
      targetTimeline: string;
      status: string;
      sourceModule: string;
      quotesReceivedCount: number;
      createdAt: string;
      responses: Array<{
        id: string;
        partnerId: string;
        partnerName: string;
        partnerLogo: string;
        status: string;
        quoteAmountNet?: string | null;
        quoteCurrency: string;
        estimatedWeeks?: number | null;
        quoteFileUrl?: string | null;
        quoteFileName?: string | null;
        quoteNotes?: string | null;
        submittedAt?: string | null;
      }>;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  const loadQuotes = async () => {
    setLoading(true);
    const res = await getPlanQuotesAction(planId);
    if (res.ok && res.rfps) {
      if (categoryFilter) {
        setRfps(res.rfps.filter((r) => r.rfpCategory === categoryFilter));
      } else {
        setRfps(res.rfps);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadQuotes();
  }, [planId, categoryFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-white p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
        Checking supplier quotes…
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <FileCheck2 className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Supplier quotes (<span className="num">{rfps.length}</span>)
            </h4>
            <p className="text-xs text-slate-500">
              Returned quotes attach automatically to Appendix C
            </p>
          </div>
        </div>

        {onRequestNewQuotes && (
          <button
            type="button"
            onClick={onRequestNewQuotes}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-surface"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            Get 3 quotes
          </button>
        )}
      </div>

      <div className="p-5">
        {rfps.length === 0 ? (
          <div className="py-6 text-center">
            <Building2 className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">
              No quote requests sent yet for this plan.
            </p>
            {onRequestNewQuotes && (
              <button
                type="button"
                onClick={onRequestNewQuotes}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                Get 3 quotes
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {rfps.map((rfp) => {
              const submittedResponses = rfp.responses.filter(
                (r) => r.status === 'QUOTE_SUBMITTED'
              );
              const isComplete = submittedResponses.length >= 3;

              return (
                <div
                  key={rfp.id}
                  className="space-y-3.5 rounded-2xl border border-line bg-surface/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {rfp.projectTitle}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            isComplete
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          <span className="num">
                            {submittedResponses.length}/3
                          </span>{' '}
                          quotes in
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        <span className="num">{rfp.budgetRange}</span> ·{' '}
                        {rfp.targetTimeline} · Sent{' '}
                        <span className="num">
                          {new Date(rfp.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {rfp.responses.map((resp) => {
                      const hasQuote = resp.status === 'QUOTE_SUBMITTED';
                      return (
                        <div
                          key={resp.id}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                            hasQuote
                              ? 'border-emerald-200 bg-white'
                              : 'border-line bg-white/80'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-semibold text-slate-900">
                                {resp.partnerName}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  hasQuote
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-surface text-slate-500'
                                }`}
                              >
                                {hasQuote ? 'Ready' : 'Pending'}
                              </span>
                            </div>

                            {hasQuote ? (
                              <div className="mt-2 space-y-1">
                                <div className="num text-base font-semibold text-emerald-800">
                                  {formatPlanCurrency(
                                    Number(resp.quoteAmountNet) || 0,
                                    resp.quoteCurrency || baseCurrency
                                  )}{' '}
                                  <span className="font-sans text-[11px] font-normal text-slate-400">
                                    ex-VAT
                                  </span>
                                </div>
                                {resp.estimatedWeeks && (
                                  <div className="flex items-center gap-1 text-xs text-slate-500">
                                    <Clock className="h-3 w-3 text-slate-400" />
                                    <span className="num">
                                      {resp.estimatedWeeks}
                                    </span>{' '}
                                    weeks
                                  </div>
                                )}
                                {resp.quoteNotes && (
                                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                    “{resp.quoteNotes}”
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                                <Clock className="h-3 w-3 text-slate-300" />
                                Reviewing brief…
                              </div>
                            )}
                          </div>

                          {hasQuote && resp.quoteFileUrl && (
                            <div className="mt-3 border-t border-line pt-2.5">
                              <a
                                href={resp.quoteFileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                View PDF
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
