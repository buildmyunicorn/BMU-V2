'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Globe,
  Landmark,
  Loader2,
  Printer,
  Search,
  Shield,
} from 'lucide-react';
import type { SupportedCountryCode } from '@/lib/localization';
import { PartnerSlot } from '@/components/workspace/partner-slot';
import type {
  ActiveStartupPlan,
  SavedModuleGData,
} from '@/lib/auth/session-store';
import {
  FocusHeading,
  FocusHelpChips,
  FocusSplitLayout,
} from './focus-primitives';

/* =========================================================
   MODULE G — SET UP / LAUNCHPAD (FOCUS CANVAS)
   7-Step One-Question-Per-Page Flow:
   0: Company (Legal Entity & CRO / Companies House)
   1: Domain & Email (Live .ie / .co.uk / .com Checker + @company Email)
   2: Bank Account (Business Banking & Dedicated IBAN)
   3: Accounting & Tax (Bookkeeping, VAT & PAYE Payroll)
   4: Insurance (Public, Employers, Professional Indemnity & Product)
   5: Legal & GDPR (IP Assignment, Privacy Policy, Terms & NDA)
   6: Brief (Operations Readiness Brief + Print PDF + Continue to Business Plan)
   ========================================================= */

export const MODULE_G_FOCUS_STEPS = [
  'Company',
  'Domain & Email',
  'Bank Account',
  'Accounting & Tax',
  'Insurance',
  'Legal & Privacy',
  'Brief',
] as const;

export interface FocusModuleGViewProps {
  plan: ActiveStartupPlan;
  stepIndex: number;
  onStepChange: (nextStep: number) => void;
  onSaveData?: (
    data: SavedModuleGData,
    completionPct: number
  ) => Promise<void> | void;
  onParkOpenQuestion?: (question: string) => Promise<void> | void;
  onContinueToBusinessPlan: () => void;
  isVaultReadonly?: boolean;
}

interface DomainCheckResult {
  domain: string;
  tld: string;
  available: boolean;
  statusLabel: string;
  recommended?: boolean;
  notes?: string;
}

const CONSUMER_EMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.ie',
  'hotmail.com',
  'hotmail.co.uk',
  'outlook.com',
  'live.com',
  'icloud.com',
  'me.com',
  'eircom.net',
];

function isConsumerEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx < 1) return false;
  const domain = trimmed.slice(atIdx + 1);
  return CONSUMER_EMAIL_DOMAINS.includes(domain);
}

function buildInitialModuleG(plan: ActiveStartupPlan): SavedModuleGData {
  const existing = plan.moduleGData;
  const kEntity = plan.moduleKData?.step1Audit?.entityStage;
  const defaultStep1State: 'ALREADY_HAVE' | 'HELP_SETUP' =
    existing?.step1?.state ||
    (kEntity && kEntity.startsWith('LTD_') ? 'ALREADY_HAVE' : 'HELP_SETUP');

  const jVat = plan.moduleJData?.step1OverheadsTax?.vatRegistrationStrategy;
  const defaultVat: SavedModuleGData['step4']['vatStatus'] =
    existing?.step4?.vatStatus ||
    (jVat === 'REGISTERED_FROM_DAY_1' || jVat === 'REGISTER_AT_THRESHOLD'
      ? 'PLANNING_TO_REGISTER'
      : 'NOT_REGISTERED');

  return {
    step1: {
      state: defaultStep1State,
      legalStructure: existing?.step1?.legalStructure || 'LTD',
      customLegalStructure: existing?.step1?.customLegalStructure || '',
      registeredEntityName:
        existing?.step1?.registeredEntityName || `${plan.title} Ltd`,
      registrationNumber: existing?.step1?.registrationNumber || '',
      registrationDate: existing?.step1?.registrationDate || '',
      targetFormationTimeline:
        existing?.step1?.targetFormationTimeline || 'WITHIN_30_DAYS',
      customFormationTimeline: existing?.step1?.customFormationTimeline || '',
      incorporationNotes: existing?.step1?.incorporationNotes || '',
      incorporationOrder: existing?.step1?.incorporationOrder ?? null,
    },
    step2: {
      state: existing?.step2?.state || 'HELP_SETUP',
      primaryDomain: existing?.step2?.primaryDomain || '',
      isDomainLive: existing?.step2?.isDomainLive ?? false,
      officialBusinessEmail: existing?.step2?.officialBusinessEmail || '',
      emailProvider: existing?.step2?.emailProvider || 'GOOGLE_WORKSPACE',
      customEmailProvider: existing?.step2?.customEmailProvider || '',
      notes: existing?.step2?.notes || '',
    },
    step3: {
      state: existing?.step3?.state || 'HELP_SETUP',
      bankProvider: existing?.step3?.bankProvider || 'REVOLUT_BUSINESS',
      customBankProvider: existing?.step3?.customBankProvider || '',
      hasDedicatedIban: existing?.step3?.hasDedicatedIban ?? false,
      ibanLast4: existing?.step3?.ibanLast4 || '',
      targetOpeningTimeline:
        existing?.step3?.targetOpeningTimeline || 'AFTER_INCORPORATION',
      customOpeningTimeline: existing?.step3?.customOpeningTimeline || '',
      notes: existing?.step3?.notes || '',
    },
    step4: {
      state: existing?.step4?.state || 'HELP_SETUP',
      softwareChoice: existing?.step4?.softwareChoice || 'XERO',
      customSoftwareChoice: existing?.step4?.customSoftwareChoice || '',
      hasAccountant: existing?.step4?.hasAccountant ?? false,
      accountantFirmName: existing?.step4?.accountantFirmName || '',
      vatStatus: defaultVat,
      customVatStatus: existing?.step4?.customVatStatus || '',
      payrollSetup: existing?.step4?.payrollSetup || 'DIRECTOR_ONLY',
      customPayrollSetup: existing?.step4?.customPayrollSetup || '',
      notes: existing?.step4?.notes || '',
    },
    step5: {
      state: existing?.step5?.state || 'HELP_SETUP',
      hasPublicLiability: existing?.step5?.hasPublicLiability ?? false,
      hasEmployersLiability: existing?.step5?.hasEmployersLiability ?? false,
      hasProfessionalIndemnity:
        existing?.step5?.hasProfessionalIndemnity ?? false,
      hasProductLiability: existing?.step5?.hasProductLiability ?? false,
      currentInsurerName: existing?.step5?.currentInsurerName || '',
      policyRenewalDate: existing?.step5?.policyRenewalDate || '',
      targetCoverageTimeline:
        existing?.step5?.targetCoverageTimeline || 'BEFORE_LAUNCH',
      customCoverageTimeline: existing?.step5?.customCoverageTimeline || '',
      notes: existing?.step5?.notes || '',
    },
    step6: {
      state: existing?.step6?.state || 'HELP_SETUP',
      hasIpAssignmentSigned: existing?.step6?.hasIpAssignmentSigned ?? false,
      hasPrivacyPolicy: existing?.step6?.hasPrivacyPolicy ?? false,
      hasTermsOfService: existing?.step6?.hasTermsOfService ?? false,
      hasStandardNda: existing?.step6?.hasStandardNda ?? false,
      gdprOfficerDesignated: existing?.step6?.gdprOfficerDesignated ?? false,
      legalAdvisorOrPlatform: existing?.step6?.legalAdvisorOrPlatform || '',
      notes: existing?.step6?.notes || '',
    },
    completionPercentage: existing?.completionPercentage ?? 0,
    lastSavedAt: existing?.lastSavedAt,
  };
}

function SourcePill({
  label,
  tone = 'slate',
}: {
  label: string;
  tone?: 'emerald' | 'slate';
}) {
  const cls =
    tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-slate-200 bg-slate-100 text-slate-700';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${cls}`}
    >
      ↳ {label}
    </span>
  );
}

function TwoStateToggle({
  value,
  onChange,
  disabled,
}: {
  value: 'ALREADY_HAVE' | 'HELP_SETUP';
  onChange: (next: 'ALREADY_HAVE' | 'HELP_SETUP') => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('ALREADY_HAVE')}
        className={`rounded-2xl border p-4 text-left transition ${
          value === 'ALREADY_HAVE'
            ? 'border-emerald-700 bg-emerald-50'
            : 'border-line bg-white hover:bg-surface'
        } disabled:opacity-60`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <CheckCircle2
            className={`h-4 w-4 ${
              value === 'ALREADY_HAVE' ? 'text-emerald-700' : 'text-slate-400'
            }`}
          />
          <span>I already have this</span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Record your details so your plan &amp; grants stay accurate
        </div>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('HELP_SETUP')}
        className={`rounded-2xl border p-4 text-left transition ${
          value === 'HELP_SETUP'
            ? 'border-slate-900 bg-surface'
            : 'border-line bg-white hover:bg-surface'
        } disabled:opacity-60`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Building2
            className={`h-4 w-4 ${
              value === 'HELP_SETUP' ? 'text-slate-900' : 'text-slate-400'
            }`}
          />
          <span>Help me set this up</span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Pick your timeline &amp; see vetted founder partner perks
        </div>
      </button>
    </div>
  );
}

export function FocusModuleGView({
  plan,
  stepIndex,
  onStepChange,
  onSaveData,
  onParkOpenQuestion,
  onContinueToBusinessPlan,
  isVaultReadonly = false,
}: FocusModuleGViewProps) {
  const countryCode: SupportedCountryCode = plan.hqCountryCode || 'IE';
  const isUK = countryCode === 'GB';
  const isIE = countryCode === 'IE';

  const [data, setData] = useState<SavedModuleGData>(() =>
    buildInitialModuleG(plan)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  // Live domain search state (Step 1)
  const [domainQuery, setDomainQuery] = useState<string>(() =>
    (plan.moduleGData?.step2?.primaryDomain || plan.title || '')
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split('.')[0]
      .replace(/[^a-zA-Z0-9-]/g, '')
      .toLowerCase()
  );
  const [domainResults, setDomainResults] = useState<DomainCheckResult[]>([]);
  const [isCheckingDomain, setIsCheckingDomain] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);

  const plannedHiresCount = (plan.moduleFData?.step5HiringPlanData?.roles || [])
    .length;

  /* =========================================================
     LIVE OPERATIONS READINESS SCORE (0–100% across 6 pillars)
     ========================================================= */
  const readiness = useMemo(() => {
    const s1Ready =
      data.step1.state === 'ALREADY_HAVE'
        ? Boolean(data.step1.registeredEntityName.trim())
        : Boolean(data.step1.targetFormationTimeline);
    const s2Ready =
      data.step2.state === 'ALREADY_HAVE'
        ? Boolean(
            data.step2.primaryDomain.trim() &&
              data.step2.officialBusinessEmail.trim() &&
              !isConsumerEmail(data.step2.officialBusinessEmail)
          )
        : Boolean(data.step2.primaryDomain.trim());
    const s3Ready =
      data.step3.state === 'ALREADY_HAVE'
        ? Boolean(data.step3.bankProvider)
        : Boolean(data.step3.targetOpeningTimeline);
    const s4Ready = Boolean(data.step4.softwareChoice || data.step4.hasAccountant);
    const s5Ready =
      data.step5.state === 'ALREADY_HAVE'
        ? Boolean(
            data.step5.hasPublicLiability ||
              data.step5.hasEmployersLiability ||
              data.step5.hasProfessionalIndemnity ||
              data.step5.hasProductLiability ||
              data.step5.currentInsurerName.trim()
          )
        : Boolean(data.step5.targetCoverageTimeline);
    const s6Ready =
      data.step6.state === 'ALREADY_HAVE'
        ? Boolean(
            data.step6.hasIpAssignmentSigned ||
              data.step6.hasPrivacyPolicy ||
              data.step6.hasTermsOfService ||
              data.step6.hasStandardNda ||
              data.step6.gdprOfficerDesignated ||
              data.step6.legalAdvisorOrPlatform.trim()
          )
        : Boolean(
            data.step6.legalAdvisorOrPlatform.trim() ||
              data.step6.hasIpAssignmentSigned ||
              data.step6.hasPrivacyPolicy ||
              data.step6.hasTermsOfService ||
              data.step6.gdprOfficerDesignated
          );

    const pillars = [
      {
        idx: 0,
        label: 'Legal entity & registration',
        icon: Building2,
        state: data.step1.state,
        ready: s1Ready,
        summary:
          data.step1.state === 'ALREADY_HAVE'
            ? `${data.step1.registeredEntityName || 'Entity'} (${data.step1.legalStructure})`
            : 'Planned — needs registration',
      },
      {
        idx: 1,
        label: 'Domain & @company email',
        icon: Globe,
        state: data.step2.state,
        ready: s2Ready,
        summary: data.step2.primaryDomain
          ? `${data.step2.primaryDomain}${data.step2.officialBusinessEmail ? ` · ${data.step2.officialBusinessEmail}` : ''}`
          : 'Not selected yet',
      },
      {
        idx: 2,
        label: 'Business bank account',
        icon: Landmark,
        state: data.step3.state,
        ready: s3Ready,
        summary:
          data.step3.state === 'ALREADY_HAVE'
            ? data.step3.bankProvider.replace(/_/g, ' ')
            : 'Planned — needs dedicated IBAN',
      },
      {
        idx: 3,
        label:
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'Bookkeeping, VAT & payroll'
            : 'Bookkeeping, tax & payroll',
        icon: Calculator,
        state: data.step4.state,
        ready: s4Ready,
        summary: `${data.step4.softwareChoice.replace(/_/g, ' ')} · ${data.step4.vatStatus.replace(/_/g, ' ')}`,
      },
      {
        idx: 4,
        label: 'Startup insurance',
        icon: Shield,
        state: data.step5.state,
        ready: s5Ready,
        summary:
          data.step5.state === 'ALREADY_HAVE'
            ? data.step5.currentInsurerName || 'Policies active'
            : 'Planned before launch',
      },
      {
        idx: 5,
        label:
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'Legal, IP & GDPR baseline'
            : 'Legal, IP & privacy baseline',
        icon: FileCheck2,
        state: data.step6.state,
        ready: s6Ready,
        summary: [
          data.step6.hasIpAssignmentSigned ? 'IP' : '',
          data.step6.hasPrivacyPolicy ? 'Privacy' : '',
          data.step6.hasTermsOfService ? 'ToS' : '',
          data.step6.hasStandardNda ? 'NDA' : '',
        ]
          .filter(Boolean)
          .join(', ') || 'Checklist in progress',
      },
    ];

    const readyCount = pillars.filter((p) => p.ready).length;
    const scorePct = Math.round((readyCount / 6) * 100);
    const liveHaveCount = pillars.filter(
      (p) => p.state === 'ALREADY_HAVE' && p.ready
    ).length;

    return { pillars, readyCount, scorePct, liveHaveCount };
  }, [data]);

  // Autosave any toggle/checkbox/input changes in Module G so checklist navigation or reload never loses edits
  const hasMountedRef = useRef(false);
  const lastAutosavedJsonRef = useRef<string>('');
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      lastAutosavedJsonRef.current = JSON.stringify(data);
      return;
    }
    if (isVaultReadonly || !onSaveData) return;
    const serialized = JSON.stringify(data);
    if (serialized === lastAutosavedJsonRef.current) return;
    const timer = setTimeout(() => {
      lastAutosavedJsonRef.current = serialized;
      const completion = Math.max(
        readiness.scorePct,
        Math.round((Math.min(stepIndex + 1, 6) / 6) * 100)
      );
      const payload: SavedModuleGData = {
        ...data,
        completionPercentage: completion,
        lastSavedAt: new Date().toISOString(),
      };
      void onSaveData(payload, completion);
    }, 350);
    return () => clearTimeout(timer);
  }, [data, isVaultReadonly, onSaveData, readiness.scorePct, stepIndex]);

  const persistAndAdvance = async (nextStep: number) => {
    setIsSaving(true);
    try {
      const completion = Math.max(
        readiness.scorePct,
        Math.round((Math.min(nextStep, 6) / 6) * 100)
      );
      const payload: SavedModuleGData = {
        ...data,
        completionPercentage: completion,
        lastSavedAt: new Date().toISOString(),
      };
      if (onSaveData) {
        await onSaveData(payload, completion);
      }
      onStepChange(nextStep);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCheckDomains = async () => {
    const q = domainQuery.trim();
    if (q.length < 2) {
      setDomainError('Enter at least 2 letters for your brand name.');
      return;
    }
    setDomainError(null);
    setIsCheckingDomain(true);
    try {
      const res = await fetch(
        `/api/domains/check?q=${encodeURIComponent(q)}&country=${encodeURIComponent(countryCode)}`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setDomainError(json.error || 'Could not check domain availability.');
        setDomainResults([]);
      } else {
        setDomainResults(Array.isArray(json.results) ? json.results : []);
      }
    } catch {
      setDomainError('Domain lookup timed out — try again in a moment.');
    } finally {
      setIsCheckingDomain(false);
    }
  };

  /* =========================================================
     REUSABLE RIGHT-HAND LIVE OPERATIONS READINESS PANEL
     ========================================================= */
  const rightReadinessPanel = (
    <div className="mx-auto max-w-[520px] space-y-4">
      <div className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
        Live operations readiness
      </div>

      <div className="rounded-2xl border border-line bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">
              Operations readiness score
            </div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {readiness.scorePct}%
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {readiness.readyCount}/6 pillars covered
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-emerald-700 transition-all"
            style={{ width: `${readiness.scorePct}%` }}
          />
        </div>
        <div className="mt-2 text-[11px] text-slate-500">
          {readiness.liveHaveCount} already live &bull;{' '}
          {6 - readiness.liveHaveCount} planned / in setup
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-5 text-xs">
        <div className="font-semibold text-slate-900">
          6-Pillar Launchpad Checklist
        </div>
        <div className="mt-3 divide-y divide-slate-100">
          {readiness.pillars.map((p) => {
            const isActive = stepIndex === p.idx;
            return (
              <button
                key={p.idx}
                type="button"
                onClick={() => onStepChange(p.idx)}
                className={`flex w-full items-center justify-between gap-3 py-2.5 text-left transition ${
                  isActive ? 'text-emerald-900' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-medium">
                    <span
                      className={
                        p.state === 'ALREADY_HAVE' && p.ready
                          ? 'font-bold text-emerald-700'
                          : p.ready
                            ? 'font-bold text-slate-700'
                            : 'font-bold text-amber-600'
                      }
                    >
                      {p.state === 'ALREADY_HAVE' && p.ready
                        ? '✓'
                        : p.ready
                          ? '●'
                          : '○'}
                    </span>
                    <span className={isActive ? 'underline underline-offset-2' : ''}>
                      {p.label}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate pl-4 text-[11px] text-slate-400">
                    {p.summary}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    p.state === 'ALREADY_HAVE' && p.ready
                      ? 'bg-emerald-50 text-emerald-800'
                      : p.state === 'ALREADY_HAVE'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-surface text-slate-600'
                  }`}
                >
                  {p.state === 'ALREADY_HAVE' && p.ready
                    ? 'Live'
                    : p.state === 'ALREADY_HAVE'
                      ? 'Needs details'
                      : 'To set up'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  /* =========================================================
     STEP 0: COMPANY (LEGAL ENTITY & INCORPORATION)
     ========================================================= */
  if (stepIndex === 0) {
    const structures: Array<
      [SavedModuleGData['step1']['legalStructure'], string, string]
    > = [
      [
        'LTD',
        isUK
          ? 'UK Private Limited (Ltd)'
          : plan.hqCountryCode === 'IE'
            ? 'Irish Private Limited (LTD)'
            : 'LLC or Corporation (e.g. Delaware C-Corp)',
        plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
          ? 'Standard structure for LEO/EI grants, SEIS/EIS, SURE & limited liability'
          : 'Standard limited-liability entity for investors, B2B contracts & clean IP ownership',
      ],
      [
        'SOLE_TRADER',
        'Sole Trader',
        'Fastest to start, but personally liable & ineligible for some capital grants',
      ],
      ['DAC', 'DAC / CLG', 'Designated Activity or Guarantee company'],
      ['LLP', 'Partnership / LLP', 'Multi-partner professional firm'],
      ['OTHER', 'Other', 'Custom legal entity'],
    ];

    const timelines: Array<[string, string]> = [
      ['THIS_WEEK', 'This week'],
      ['WITHIN_30_DAYS', 'Within 30 days'],
      ['AFTER_FIRST_CUSTOMER', 'After first paying customer'],
      ['OTHER', 'Other'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Company"
        questionIndex={0}
        totalQuestions={1}
        canGoBack={false}
        onNext={() => persistAndAdvance(1)}
        nextLabel="Next: Domain & Email"
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title="Have you registered your company yet?"
              subtitle={
                isIE
                  ? 'Most Irish grants (LEO Priming, Grow Digital) and Revenue SURE require an active CRO-registered LTD company.'
                  : isUK
                    ? 'UK HMRC SEIS/EIS, Innovate UK grants, and business bank accounts require a Companies House Limited company.'
                    : 'Choose whether your legal entity is already registered or if you want a timeline and vetted formation partners.'
              }
            />

            <TwoStateToggle
              value={data.step1.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step1: { ...prev.step1, state },
                }))
              }
            />

            {data.step1.state === 'ALREADY_HAVE' ? (
              <div className="mt-6 space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    Legal structure
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {structures.map(([val, lbl, sub]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step1: { ...prev.step1, legalStructure: val },
                          }))
                        }
                        className={`rounded-xl border p-3 text-left transition ${
                          data.step1.legalStructure === val
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-line bg-white hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        <div className="text-xs font-semibold text-slate-900">
                          {lbl}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {sub}
                        </div>
                      </button>
                    ))}
                  </div>
                  {data.step1.legalStructure === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step1.customLegalStructure || ''}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step1: {
                            ...prev.step1,
                            customLegalStructure: e.target.value,
                          },
                        }))
                      }
                      placeholder="Specify your legal structure..."
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">
                      Registered company name
                    </span>
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step1.registeredEntityName}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step1: {
                            ...prev.step1,
                            registeredEntityName: e.target.value,
                          },
                        }))
                      }
                      placeholder={`${plan.title} Ltd`}
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">
                      {isIE
                        ? 'CRO Number (optional)'
                        : isUK
                          ? 'Companies House CRN (optional)'
                          : 'Registration Number (optional)'}
                    </span>
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step1.registrationNumber}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step1: {
                            ...prev.step1,
                            registrationNumber: e.target.value,
                          },
                        }))
                      }
                      placeholder={isIE ? 'e.g. 742190' : 'e.g. 15402918'}
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    When do you plan to incorporate?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {timelines.map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step1: {
                              ...prev.step1,
                              targetFormationTimeline: val,
                            },
                          }))
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          data.step1.targetFormationTimeline === val
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-line bg-white text-slate-600 hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  {data.step1.targetFormationTimeline === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step1.customFormationTimeline || ''}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step1: {
                            ...prev.step1,
                            customFormationTimeline: e.target.value,
                          },
                        }))
                      }
                      placeholder="Enter your target timeline..."
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  ) : null}
                </div>

                <PartnerSlot
                  slot="OPS_STEP_1_INCORPORATION"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            )}

            <FocusHelpChips
              why="Incorporating an LTD separates personal assets from business liabilities and is mandatory before drawing down most capital grants or claiming SURE/SEIS."
              example="Registered Irish LTD with CRO number recorded — takes 3–5 working days via a formation agent."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Confirm company name availability at CRO / Companies House before registering"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 1: DOMAIN & @COMPANY EMAIL (Live DNS Availability Check)
     ========================================================= */
  if (stepIndex === 1) {
    const emailWarning = isConsumerEmail(data.step2.officialBusinessEmail);
    const providers: Array<
      [SavedModuleGData['step2']['emailProvider'], string]
    > = [
      ['GOOGLE_WORKSPACE', 'Google Workspace'],
      ['MICROSOFT_365', 'Microsoft 365'],
      ['HOSTING_MAIL', 'Domain Hosting Mail'],
      ['OTHER', 'Other'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Domain & Email"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(0)}
        onNext={() => persistAndAdvance(2)}
        nextLabel="Next: Bank Account"
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title="Do you have your domain name and @company email?"
              subtitle={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Check live .ie, .co.uk, and .com availability right here. Grant officers and B2B buyers treat branded @company emails far more seriously than @gmail.com.'
                  : 'Check live .com domain availability right here. B2B buyers and investors treat branded @company emails far more seriously than @gmail.com.'
              }
            />

            <TwoStateToggle
              value={data.step2.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step2: { ...prev.step2, state },
                }))
              }
            />

            {/* Live Domain Availability Checker */}
            <div className="mt-6 rounded-2xl border border-line bg-surface/60 p-4 text-xs">
              <div className="font-semibold text-slate-900">
                Live Domain Availability Check (
                {isUK ? '.co.uk / .com' : '.ie / .com'})
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={domainQuery}
                  onChange={(e) => setDomainQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleCheckDomains();
                    }
                  }}
                  placeholder="Enter your brand name (e.g. startupsidekick)"
                  className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
                <button
                  type="button"
                  disabled={isCheckingDomain || isVaultReadonly}
                  onClick={handleCheckDomains}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {isCheckingDomain ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Check
                </button>
              </div>
              {domainError ? (
                <div className="mt-2 text-amber-800">{domainError}</div>
              ) : null}
              {domainResults.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  {domainResults.map((r) => (
                    <div
                      key={r.domain}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {r.domain}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              r.available
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {r.available ? 'Available' : 'Taken'}
                          </span>
                        </div>
                        {r.notes ? (
                          <div className="mt-0.5 truncate text-[10.5px] text-slate-400">
                            {r.notes}
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step2: {
                              ...prev.step2,
                              primaryDomain: r.domain,
                              officialBusinessEmail:
                                prev.step2.officialBusinessEmail ||
                                `hello@${r.domain}`,
                            },
                          }))
                        }
                        className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Use this
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Domain & Email Inputs */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Primary domain
                </span>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={data.step2.primaryDomain}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      step2: { ...prev.step2, primaryDomain: e.target.value },
                    }))
                  }
                  placeholder={isUK ? 'yourbrand.co.uk' : 'yourbrand.ie'}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Official business email
                </span>
                <input
                  type="email"
                  disabled={isVaultReadonly}
                  value={data.step2.officialBusinessEmail}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      step2: {
                        ...prev.step2,
                        officialBusinessEmail: e.target.value,
                      },
                    }))
                  }
                  placeholder="founder@yourbrand.ie"
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </label>
            </div>

            {emailWarning ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  <strong>Consumer email detected:</strong> Switching from{' '}
                  <code>{data.step2.officialBusinessEmail}</code> to a branded{' '}
                  <code>
                    hello@{data.step2.primaryDomain || 'yourcompany.ie'}
                  </code>{' '}
                  improves B2B reply rates and grant assessor credibility.
                </span>
              </div>
            ) : null}

            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Email provider
              </div>
              <div className="flex flex-wrap gap-2">
                {providers.map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={isVaultReadonly}
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        step2: { ...prev.step2, emailProvider: val },
                      }))
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      data.step2.emailProvider === val
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-line bg-white text-slate-600 hover:bg-surface'
                    } disabled:opacity-60`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {data.step2.emailProvider === 'OTHER' ? (
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={data.step2.customEmailProvider || ''}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      step2: {
                        ...prev.step2,
                        customEmailProvider: e.target.value,
                      },
                    }))
                  }
                  placeholder="Enter your email provider..."
                  className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              ) : null}
            </div>

            {data.step2.state === 'HELP_SETUP' ? (
              <div className="mt-5 space-y-3">
                <PartnerSlot
                  slot="OPS_STEP_2_DOMAIN"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
                <PartnerSlot
                  slot="OPS_STEP_2_EMAIL"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            ) : null}

            <FocusHelpChips
              why="A clean domain and branded inbox take under 20 minutes to set up and prevent cold outreach from landing in spam."
              example="startupsidekick.ie + hello@startupsidekick.ie on Google Workspace."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Register primary domain and configure SPF/DKIM email records"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 2: BUSINESS BANK ACCOUNT
     ========================================================= */
  if (stepIndex === 2) {
    const banks: Array<[SavedModuleGData['step3']['bankProvider'], string]> =
      isUK
        ? [
            ['TIDE', 'Tide Business'],
            ['MONZO', 'Monzo Business'],
            ['REVOLUT_BUSINESS', 'Revolut Business'],
            ['BARCLAYS', 'Barclays Business'],
            ['OTHER', 'Other'],
          ]
        : [
            ['REVOLUT_BUSINESS', 'Revolut Business'],
            ['AIB', 'AIB Business'],
            ['BANK_OF_IRELAND', 'Bank of Ireland'],
            ['OTHER', 'Other'],
          ];

    const timelines: Array<[string, string]> = [
      ['THIS_WEEK', 'This week'],
      ['WITHIN_14_DAYS', 'Within 14 days'],
      ['AFTER_INCORPORATION', 'Right after incorporation'],
      ['OTHER', 'Other'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Bank Account"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(1)}
        onNext={() => persistAndAdvance(3)}
        nextLabel="Next: Accounting & Tax"
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title="Do you have a dedicated business bank account?"
              subtitle={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Never mix personal and company spending — LEO, Enterprise Ireland, and UK grant assessors require clean company bank statements showing every supplier invoice paid.'
                  : 'Never mix personal and company spending — clean company bank statements protect limited liability and make tax filings and investor diligence effortless.'
              }
            />

            <TwoStateToggle
              value={data.step3.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step3: { ...prev.step3, state },
                }))
              }
            />

            {data.step3.state === 'ALREADY_HAVE' ? (
              <div className="mt-6 space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    Business bank provider
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {banks.map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step3: { ...prev.step3, bankProvider: val },
                          }))
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          data.step3.bankProvider === val
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-line bg-white text-slate-600 hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  {data.step3.bankProvider === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step3.customBankProvider || ''}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step3: {
                            ...prev.step3,
                            customBankProvider: e.target.value,
                          },
                        }))
                      }
                      placeholder="Enter your business bank..."
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  ) : null}
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white p-4 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      Dedicated company IBAN / account active
                    </div>
                    <div className="text-slate-500">
                      Separate from personal banking for clean{' '}
                      {plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                        ? 'VAT & grant'
                        : 'tax & bookkeeping'}{' '}
                      audits
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isVaultReadonly}
                    checked={data.step3.hasDedicatedIban}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step3: {
                          ...prev.step3,
                          hasDedicatedIban: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-emerald-700"
                  />
                </label>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    When do you plan to open your business account?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {timelines.map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step3: {
                              ...prev.step3,
                              targetOpeningTimeline: val,
                            },
                          }))
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          data.step3.targetOpeningTimeline === val
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-line bg-white text-slate-600 hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  {data.step3.targetOpeningTimeline === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step3.customOpeningTimeline || ''}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step3: {
                            ...prev.step3,
                            customOpeningTimeline: e.target.value,
                          },
                        }))
                      }
                      placeholder="Enter your target timeline..."
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  ) : null}
                </div>

                <PartnerSlot
                  slot="OPS_STEP_3_BANKING"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            )}

            <FocusHelpChips
              why="Grant reimbursement claims are rejected if invoices are paid from a personal current account instead of the applicant company’s business account."
              example="Digital business account (e.g. Revolut Business or Tide) opened within 48 hours of receiving your Certificate of Incorporation."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Open dedicated company bank account and connect Stripe/accounting feed"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 3: ACCOUNTING, VAT & PAYROLL
     ========================================================= */
  if (stepIndex === 3) {
    const softwares: Array<
      [SavedModuleGData['step4']['softwareChoice'], string]
    > = [
      ['XERO', 'Xero'],
      ['QUICKBOOKS', 'QuickBooks'],
      ['SURF_ACCOUNTS', 'Surf Accounts'],
      ['EXCEL', 'Spreadsheets (early stage)'],
      ['OTHER', 'Other'],
    ];

    const vatOptions: Array<[SavedModuleGData['step4']['vatStatus'], string]> =
      [
        ['NOT_REGISTERED', 'Not registered yet (under threshold)'],
        ['PLANNING_TO_REGISTER', 'Planning voluntary registration'],
        [
          'REGISTERED',
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'VAT registered'
            : 'Sales tax registered',
        ],
        [
          'VAT_EXEMPT_SECTOR',
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'VAT-exempt sector'
            : 'Tax-exempt / B2B SaaS',
        ],
        ['OTHER', 'Other'],
      ];

    const payrollOptions: Array<
      [SavedModuleGData['step4']['payrollSetup'], string]
    > = [
      ['NONE', 'No payroll yet'],
      [
        'DIRECTOR_ONLY',
        plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
          ? 'Director PAYE only'
          : 'Founder payroll only',
      ],
      ['EXTERNAL_BUREAU', 'Accountant / Payroll bureau'],
      ['IN_HOUSE', 'In-house payroll software'],
      ['OTHER', 'Other'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Accounting & Tax"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(2)}
        onNext={() => persistAndAdvance(4)}
        nextLabel="Next: Insurance"
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'How are you handling bookkeeping, VAT, and payroll?'
                  : 'How are you handling bookkeeping, sales tax, and payroll?'
              }
              subtitle="Clean cloud bookkeeping saves hours at year-end and makes grant vouching and R&D tax credit claims painless."
            />

            <TwoStateToggle
              value={data.step4.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step4: { ...prev.step4, state },
                }))
              }
            />

            <div className="mt-6 space-y-5 text-xs">
              <div>
                <div className="mb-2 font-semibold text-slate-700">
                  Bookkeeping software
                </div>
                <div className="flex flex-wrap gap-2">
                  {softwares.map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          step4: { ...prev.step4, softwareChoice: val },
                        }))
                      }
                      className={`rounded-full border px-3.5 py-1.5 font-medium transition ${
                        data.step4.softwareChoice === val
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-line bg-white text-slate-600 hover:bg-surface'
                      } disabled:opacity-60`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {data.step4.softwareChoice === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={data.step4.customSoftwareChoice || ''}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step4: {
                          ...prev.step4,
                          customSoftwareChoice: e.target.value,
                        },
                      }))
                    }
                    placeholder="Enter your bookkeeping tool..."
                    className="mt-2 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
              </div>

              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-slate-700">
                  <span>
                    {plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                      ? 'VAT status'
                      : 'Sales tax status'}
                  </span>
                  <SourcePill label="Linked to Finance" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {vatOptions.map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          step4: { ...prev.step4, vatStatus: val },
                        }))
                      }
                      className={`rounded-full border px-3.5 py-1.5 font-medium transition ${
                        data.step4.vatStatus === val
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-line bg-white text-slate-600 hover:bg-surface'
                      } disabled:opacity-60`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {data.step4.vatStatus === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={data.step4.customVatStatus || ''}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step4: {
                          ...prev.step4,
                          customVatStatus: e.target.value,
                        },
                      }))
                    }
                    placeholder="Describe your VAT setup..."
                    className="mt-2 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
              </div>

              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-slate-700">
                  <span>
                    {plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                      ? 'PAYE payroll setup'
                      : 'Payroll setup (W-2 / contractors)'}
                  </span>
                  {plannedHiresCount > 0 ? (
                    <SourcePill
                      label={`${plannedHiresCount} hires in Team`}
                    />
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {payrollOptions.map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          step4: { ...prev.step4, payrollSetup: val },
                        }))
                      }
                      className={`rounded-full border px-3.5 py-1.5 font-medium transition ${
                        data.step4.payrollSetup === val
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-line bg-white text-slate-600 hover:bg-surface'
                      } disabled:opacity-60`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {data.step4.payrollSetup === 'OTHER' ? (
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={data.step4.customPayrollSetup || ''}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step4: {
                          ...prev.step4,
                          customPayrollSetup: e.target.value,
                        },
                      }))
                    }
                    placeholder="Describe your payroll setup..."
                    className="mt-2 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                ) : null}
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white p-4">
                <span className="font-semibold text-slate-900">
                  I already have an external accountant
                </span>
                <input
                  type="checkbox"
                  disabled={isVaultReadonly}
                  checked={data.step4.hasAccountant}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      step4: {
                        ...prev.step4,
                        hasAccountant: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-emerald-700"
                />
              </label>

              {data.step4.hasAccountant ? (
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={data.step4.accountantFirmName}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      step4: {
                        ...prev.step4,
                        accountantFirmName: e.target.value,
                      },
                    }))
                  }
                  placeholder="Accountant or firm name..."
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              ) : null}

              {data.step4.state === 'HELP_SETUP' ? (
                <div className="space-y-3">
                  <PartnerSlot
                    slot="OPS_STEP_4_ACCOUNTING"
                    projectId={plan.id}
                    countryCode={countryCode}
                  />
                  <PartnerSlot
                    slot="OPS_STEP_4_PAYROLL"
                    projectId={plan.id}
                    countryCode={countryCode}
                  />
                </div>
              ) : null}
            </div>

            <FocusHelpChips
              why={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Connecting your business bank feed to cloud bookkeeping keeps VAT returns, PAYE filings, and grant audits effortless.'
                  : 'Connecting your business bank feed to cloud bookkeeping keeps tax filings, payroll, and investor diligence effortless.'
              }
              example={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Xero + accountant handling quarterly VAT and monthly director PAYE.'
                  : 'QuickBooks Online or Xero + Gusto handling monthly bookkeeping, sales tax, and W-2 payroll.'
              }
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Confirm whether voluntary VAT registration saves money on upfront supplier invoices"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 4: STARTUP INSURANCE
     ========================================================= */
  if (stepIndex === 4) {
    const policies: Array<{
      key:
        | 'hasPublicLiability'
        | 'hasEmployersLiability'
        | 'hasProfessionalIndemnity'
        | 'hasProductLiability';
      label: string;
      sub: string;
      badge?: string;
    }> = [
      {
        key: 'hasPublicLiability',
        label: 'Public Liability',
        sub: 'Covers injury or property damage to customers or visitors',
      },
      {
        key: 'hasEmployersLiability',
        label: 'Employers’ Liability',
        sub: isUK
          ? 'Legally required in the UK as soon as you employ staff'
          : 'Protects against employee workplace claims',
        badge:
          plannedHiresCount > 0 ? `${plannedHiresCount} hires in Team` : undefined,
      },
      {
        key: 'hasProfessionalIndemnity',
        label: 'Professional Indemnity (PI)',
        sub: 'Essential for SaaS, agencies & B2B advice/contracts',
      },
      {
        key: 'hasProductLiability',
        label: 'Product Liability',
        sub: 'Required if selling physical goods, food, or hardware',
      },
    ];

    const timelines: Array<[string, string]> = [
      ['BEFORE_LAUNCH', 'Before launching to customers'],
      ['WITHIN_30_DAYS', 'Within 30 days'],
      ['BEFORE_FIRST_HIRE', 'Before first hire / B2B contract'],
      ['OTHER', 'Other'],
    ];

    return (
      <FocusSplitLayout
        stepLabel="Insurance"
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(3)}
        onNext={() => persistAndAdvance(5)}
        nextLabel={
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'Next: Legal & GDPR'
            : 'Next: Legal & Privacy'
        }
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title="Do you have your business insurance in place?"
              subtitle="Select the policies relevant to your business model — B2B buyers and commercial landlords frequently ask for your Certificate of Insurance before signing."
            />

            <TwoStateToggle
              value={data.step5.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step5: { ...prev.step5, state },
                }))
              }
            />

            <div className="mt-6 space-y-2.5 text-xs">
              {policies.map((pol) => (
                <label
                  key={pol.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition hover:bg-surface/60"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      <span>{pol.label}</span>
                      {pol.badge ? <SourcePill label={pol.badge} /> : null}
                    </div>
                    <div className="mt-0.5 text-slate-500">{pol.sub}</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isVaultReadonly}
                    checked={data.step5[pol.key]}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step5: {
                          ...prev.step5,
                          [pol.key]: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 shrink-0 accent-emerald-700"
                  />
                </label>
              ))}
            </div>

            {data.step5.state === 'ALREADY_HAVE' ? (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">
                    Current insurer
                  </span>
                  <input
                    type="text"
                    disabled={isVaultReadonly}
                    value={data.step5.currentInsurerName}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step5: {
                          ...prev.step5,
                          currentInsurerName: e.target.value,
                        },
                      }))
                    }
                    placeholder="e.g. Hiscox, Allianz, Superscript"
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">
                    Renewal date (optional)
                  </span>
                  <input
                    type="date"
                    disabled={isVaultReadonly}
                    value={data.step5.policyRenewalDate}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step5: {
                          ...prev.step5,
                          policyRenewalDate: e.target.value,
                        },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                  />
                </label>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    When do you plan to bind cover?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {timelines.map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            step5: {
                              ...prev.step5,
                              targetCoverageTimeline: val,
                            },
                          }))
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          data.step5.targetCoverageTimeline === val
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-line bg-white text-slate-600 hover:bg-surface'
                        } disabled:opacity-60`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  {data.step5.targetCoverageTimeline === 'OTHER' ? (
                    <input
                      type="text"
                      disabled={isVaultReadonly}
                      value={data.step5.customCoverageTimeline || ''}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          step5: {
                            ...prev.step5,
                            customCoverageTimeline: e.target.value,
                          },
                        }))
                      }
                      placeholder="Enter your target insurance timeline..."
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                    />
                  ) : null}
                </div>

                <PartnerSlot
                  slot="OPS_STEP_5_INSURANCE"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            )}

            <FocusHelpChips
              why="Early startup insurance is inexpensive (€300–€600/yr for digital businesses) and is often required before signing enterprise pilots or leasing workspace."
              example="Professional Indemnity + Cyber/Public Liability bundle bound 1 week before public launch."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Get 2 quick startup insurance quotes matching our exact revenue and sector"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 5: LEGAL, IP & GDPR BASELINE
     ========================================================= */
  if (stepIndex === 5) {
    const legals: Array<{
      key:
        | 'hasIpAssignmentSigned'
        | 'hasPrivacyPolicy'
        | 'hasTermsOfService'
        | 'hasStandardNda'
        | 'gdprOfficerDesignated';
      label: string;
      sub: string;
    }> = [
      {
        key: 'hasIpAssignmentSigned',
        label: 'Founder & contractor IP assignment signed',
        sub: 'Confirms all code, designs & brand IP belong to the company (mandatory for grants & investors)',
      },
      {
        key: 'hasPrivacyPolicy',
        label:
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'GDPR Privacy Policy & Cookie Notice'
            : 'Privacy Policy & Terms of Service',
        sub: 'Legally required on any website collecting emails, waitlists, or payments',
      },
      {
        key: 'hasTermsOfService',
        label: 'Customer Terms of Service / T&Cs',
        sub: 'Limits liability and defines refunds, cancellations & SLAs',
      },
      {
        key: 'hasStandardNda',
        label: 'Mutual NDA template ready',
        sub: 'Useful before sharing technical specs with agencies or pilot buyers',
      },
      {
        key: 'gdprOfficerDesignated',
        label: 'Data protection lead designated',
        sub:
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'One named person responsible for GDPR subject access requests'
            : 'One named person responsible for customer privacy & data requests',
      },
    ];

    return (
      <FocusSplitLayout
        stepLabel={
          plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
            ? 'Legal & GDPR'
            : 'Legal & Privacy'
        }
        questionIndex={0}
        totalQuestions={1}
        canGoBack
        onBack={() => onStepChange(4)}
        onNext={() => persistAndAdvance(6)}
        nextLabel="View Set Up Brief"
        isSaving={isSaving}
        rightTitle="Live operations readiness"
        rightContent={rightReadinessPanel}
        leftContent={
          <div>
            <FocusHeading
              title={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Do you have your baseline legal, IP, and GDPR documents?'
                  : 'Do you have your baseline legal, IP, and privacy documents?'
              }
              subtitle="Tick what’s already in place — we’ll highlight any missing essentials on your launch checklist."
            />

            <TwoStateToggle
              value={data.step6.state}
              disabled={isVaultReadonly}
              onChange={(state) =>
                setData((prev) => ({
                  ...prev,
                  step6: { ...prev.step6, state },
                }))
              }
            />

            <div className="mt-6 space-y-2.5 text-xs">
              {legals.map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition hover:bg-surface/60"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-slate-500">{item.sub}</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isVaultReadonly}
                    checked={data.step6[item.key]}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        step6: {
                          ...prev.step6,
                          [item.key]: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 shrink-0 accent-emerald-700"
                  />
                </label>
              ))}
            </div>

            <label className="mt-4 block text-xs">
              <span className="font-medium text-slate-700">
                Solicitor or legal template platform (optional)
              </span>
              <input
                type="text"
                disabled={isVaultReadonly}
                value={data.step6.legalAdvisorOrPlatform}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    step6: {
                      ...prev.step6,
                      legalAdvisorOrPlatform: e.target.value,
                    },
                  }))
                }
                placeholder={
                  plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                    ? 'e.g. SeedLegals, Termly, or local solicitor'
                    : 'e.g. Clerky, Stripe Atlas, Termly, or startup counsel'
                }
                className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
              />
            </label>

            {data.step6.state === 'HELP_SETUP' ? (
              <div className="mt-5">
                <PartnerSlot
                  slot="OPS_STEP_6_LEGAL_IP"
                  projectId={plan.id}
                  countryCode={countryCode}
                />
              </div>
            ) : null}

            <FocusHelpChips
              why="Investors and Enterprise Ireland check during due diligence that the company — not an individual freelancer or founder — legally owns all source code and brand IP."
              example={
                plan.hqCountryCode === 'IE' || plan.hqCountryCode === 'GB'
                  ? 'Signed 1-page IP Assignment + GDPR Privacy Policy live on landing page before taking first waitlist signup.'
                  : 'Signed 1-page IP Assignment + Privacy Policy live on landing page before taking first waitlist signup.'
              }
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Have co-founders and contractors sign 1-page IP assignment into the LTD"
            />
          </div>
        }
      />
    );
  }

  /* =========================================================
     STEP 6: BRIEF (Single Unified Inter Font + Print PDF Isolation)
     ========================================================= */
  const actionItems = readiness.pillars.filter(
    (p) => p.state === 'HELP_SETUP' || !p.ready
  );

  const handleCopyBrief = () => {
    const el = document.getElementById('mod-g-brief-article');
    if (el && navigator.clipboard) {
      void navigator.clipboard.writeText(el.innerText);
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    }
  };

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block">
      {/* Left Printable Brief Document (Unified Inter + tabular-nums) */}
      <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 print:overflow-visible print:bg-white print:p-0 scroll-thin">
        <article
          id="mod-g-brief-article"
          className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:border-none print:p-0"
        >
          <div className="text-xs font-medium text-slate-400">
            Launchpad &amp; Operations Readiness Brief
          </div>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            {plan.title} — getting set up checklist
          </h1>

          <div className="mt-7 grid grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-xl bg-emerald-50 p-4">
              <div className="text-xl font-semibold text-slate-900">
                {readiness.scorePct}%
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Readiness score
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="text-xl font-semibold text-emerald-800">
                {readiness.liveHaveCount}/6
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Already live
              </div>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <div className="text-xl font-semibold text-slate-900">
                {actionItems.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Items to finish
              </div>
            </div>
          </div>

          <section className="mt-8 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              1 &bull; Six Operational Pillars
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {readiness.pillars.map((p) => (
                <div
                  key={p.idx}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {p.label}
                    </div>
                    <div className="mt-0.5 text-slate-500">{p.summary}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      p.state === 'ALREADY_HAVE' && p.ready
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-900'
                    }`}
                  >
                    {p.state === 'ALREADY_HAVE' && p.ready
                      ? '✓ Live'
                      : '→ To set up'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
            <div className="font-medium text-slate-400">
              2 &bull; Next Practical Setup Steps
            </div>
            {actionItems.length === 0 ? (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950">
                <strong>All 6 launchpad pillars are live!</strong> Your company
                infrastructure is ready for customers, banks, and grant claims.
              </div>
            ) : (
              <ul className="mt-3 space-y-2 text-slate-700">
                {actionItems.map((item, i) => (
                  <li key={item.idx} className="flex items-start gap-2">
                    <span className="font-semibold text-emerald-800">
                      {i + 1}.
                    </span>
                    <span>
                      <strong>{item.label}:</strong> {item.summary}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>
      </div>

      {/* Right Action Column (Hidden in Print PDF!) */}
      <div className="no-print print:hidden overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
        <div className="mx-auto max-w-[460px]">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Your setup plan is saved
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Review or update any of the 6 operational pillars anytime, or move
            straight into compiling your <strong>Business Plan</strong>.
          </p>

          <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
            {MODULE_G_FOCUS_STEPS.slice(0, 6).map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => onStepChange(idx)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm hover:bg-surface"
              >
                <span className="flex items-center gap-3 text-slate-800">
                  <Check className="h-4 w-4 text-emerald-700" />
                  {lbl}
                </span>
                <span className="text-slate-300">›</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onContinueToBusinessPlan}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            <FileText className="h-4 w-4" />
            <span>Continue to Business Plan</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Printer className="h-4 w-4" />
              Print PDF
            </button>
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              {copiedBrief ? '✓ Copied' : 'Copy brief'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
