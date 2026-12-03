'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Printer, ArrowLeft, Check } from 'lucide-react';
import { ShareGrantButton } from '@/components/marketing/share-grant-button';
import {
  FC_CONTAINER,
  EditorialBreadcrumbs,
} from '@/components/marketing/editorial-kit';

export interface ChecklistItem {
  id: string;
  category: string;
  title: string;
  description: string;
  isCrucial?: boolean;
}

interface GrantChecklistClientProps {
  grant: {
    slug: string;
    countryCode: string;
    grantName: string;
    providerAgency: string;
    fundingType: string;
    maxAmountFormatted: string;
    turnaroundLabel?: string | null;
    leoThreeQuoteEnforced?: boolean | null;
    reimbursementWarning: string;
  };
  checklistItems: ChecklistItem[];
}

function stripCategoryPrefix(raw: string) {
  return raw.replace(/^\d+\.\s*/, '');
}

export function GrantChecklistClient({
  grant,
  checklistItems,
}: GrantChecklistClientProps) {
  const storageKey = `spf_check_${grant.slug}`;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        setCheckedIds(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [storageKey]);

  const categories = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();
    for (const item of checklistItems) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [checklistItems]);

  const totalCount = checklistItems.length;
  const completedCount = useMemo(
    () => checklistItems.filter((item) => checkedIds[item.id]).length,
    [checklistItems, checkedIds]
  );
  const percentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleReset = () => {
    setCheckedIds({});
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const countryName =
    grant.countryCode === 'IE'
      ? 'Ireland'
      : grant.countryCode === 'GB'
        ? 'United Kingdom'
        : grant.countryCode;
  const regionHash = grant.countryCode === 'GB' ? 'UK' : 'IE';
  const countrySegment = grant.countryCode.toLowerCase();
  const grantDetailHref = `/grants/${countrySegment}/${grant.slug}`;

  const headlineAmount = grant.maxAmountFormatted.split(' (')[0];
  const cleanTurnaround =
    grant.turnaroundLabel?.replace(/ Evaluation Turnaround| Turnaround/gi, '') ||
    '4–6 weeks';

  // Progress ring math
  const r = 20;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - percentage / 100);

  return (
    <div>
      {/* Print-only header */}
      <div className="mb-6 hidden border-b border-slate-300 pb-4 print:block">
        <h1 className="text-xl font-semibold text-slate-900">
          {grant.grantName} — Application Checklist
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          {grant.providerAgency} · {countryName} · Startup Preflight
        </p>
      </div>

      {/* Screen Header */}
      <section
        className={`${FC_CONTAINER} grid gap-8 pb-12 pt-12 sm:pb-14 sm:pt-16 lg:grid-cols-[1fr_auto] lg:items-end print:hidden`}
      >
        <div>
          <div className="mb-6">
            <EditorialBreadcrumbs
              items={[
                { label: 'Grants', href: '/grants' },
                { label: countryName, href: `/grants#${regionHash}` },
                { label: grant.grantName, href: grantDetailHref },
                { label: 'Checklist' },
              ]}
            />
          </div>
          <h1 className="max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-[48px]">
            {grant.grantName} application checklist
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-500">
            Everything {grant.providerAgency} expects before you submit. Tick as
            you go — it saves on this device.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-2 rounded-xl border border-[#E8EAE8] bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-[#F6F7F6]"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            Print
          </button>
          <ShareGrantButton
            title={`${grant.grantName} (${grant.countryCode}) Checklist`}
            description={`Application checklist for ${grant.grantName}`}
            slug={grant.slug}
            countryCode={grant.countryCode}
            pathType="checklist"
            variant="outline"
            className="h-[42px] rounded-xl border-[#E8EAE8] bg-white px-4 text-sm font-medium text-slate-700 hover:bg-[#F6F7F6]"
            buttonText="Share"
          />
        </div>
      </section>

      {/* Mobile Sticky Readiness Strip */}
      <div className="sticky top-16 z-30 border-y border-[#E8EAE8] bg-white/95 backdrop-blur lg:hidden print:hidden">
        <div
          className={`${FC_CONTAINER} flex h-12 items-center justify-between text-sm`}
        >
          <span className="text-slate-500">Readiness</span>
          <span>
            <span className="fc-num font-semibold text-slate-900">
              {percentage}%
            </span>{' '}
            <span className="text-slate-500">
              · {completedCount}/{totalCount}
            </span>
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <section
        className={`${FC_CONTAINER} grid gap-12 pb-20 pt-4 lg:grid-cols-[1fr_300px] lg:gap-16 lg:pt-2`}
      >
        <div className="space-y-8">
          {categories.map(([category, items], groupIdx) => {
            const groupDone = items.filter((it) => checkedIds[it.id]).length;
            return (
              <section
                key={category}
                className={groupIdx > 0 ? 'border-t border-[#E8EAE8] pt-8' : ''}
              >
                <div className="flex items-baseline justify-between">
                  <h2 className="flex items-baseline gap-3 text-base font-semibold text-slate-900">
                    <span className="fc-num text-xs text-slate-400">
                      0{groupIdx + 1}
                    </span>
                    <span>{stripCategoryPrefix(category)}</span>
                  </h2>
                  <span className="fc-num text-xs text-slate-400">
                    {groupDone}/{items.length}
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  {items.map((item) => {
                    const isChecked = !!checkedIds[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className={`flex w-full items-start gap-4 rounded-xl border px-4 py-3.5 text-left transition ${
                          isChecked
                            ? 'border-emerald-200 bg-emerald-50/60'
                            : 'border-[#E8EAE8] bg-white hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            isChecked
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isChecked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span
                            className={`block text-[15px] ${
                              isChecked
                                ? 'text-slate-500 line-through decoration-slate-300'
                                : 'text-slate-800'
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.description && (
                            <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                              {item.description}
                            </span>
                          )}
                        </span>
                        {item.isCrucial && (
                          <span className="shrink-0 pt-0.5 text-xs text-slate-400">
                            Required
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Sticky Readiness Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start print:hidden">
          <div className="hidden rounded-2xl border border-[#E8EAE8] bg-white p-6 lg:block">
            <div className="text-sm font-medium text-slate-900">Readiness</div>
            <div className="mt-5">
              <div className="relative mx-auto h-32 w-32">
                <svg
                  viewBox="0 0 48 48"
                  width={128}
                  height={128}
                  className="absolute inset-0 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx={24}
                    cy={24}
                    r={r}
                    fill="none"
                    stroke="#E8EAE8"
                    strokeWidth={3.5}
                  />
                  <circle
                    cx={24}
                    cy={24}
                    r={r}
                    fill="none"
                    stroke="#047857"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="fc-num text-3xl font-semibold text-slate-900">
                    {percentage}%
                  </span>
                  <span className="text-xs text-slate-500">
                    {percentage === 100 ? 'Ready' : 'ready'}
                  </span>
                </div>
              </div>
              <div className="mt-4 text-center text-sm text-slate-500">
                <span className="fc-num text-slate-900">{completedCount}</span>{' '}
                of <span className="fc-num text-slate-900">{totalCount}</span>{' '}
                done
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 w-full rounded-xl px-3 py-2 text-xs text-slate-500 transition hover:bg-[#F6F7F6] hover:text-slate-900"
            >
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#E8EAE8] bg-[#E8EAE8] text-sm">
            <div className="bg-white p-4">
              <div className="text-xs text-slate-500">Maximum</div>
              <div className="fc-num mt-1 font-semibold text-slate-900">
                {headlineAmount}
              </div>
            </div>
            <div className="bg-white p-4">
              <div className="text-xs text-slate-500">Decision</div>
              <div className="fc-num mt-1 font-semibold text-slate-900">
                {cleanTurnaround}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 p-6 text-white">
            <div className="text-base font-semibold">
              Let the plan fill this in.
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Your answers tick most of these for you.
            </p>
            <Link
              href="/register"
              className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Start Module A Free
            </Link>
          </div>

          <Link
            href={grantDetailHref}
            className="flex items-center gap-2 px-1 text-sm font-medium text-emerald-800 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Full scheme details
          </Link>
        </aside>
      </section>
    </div>
  );
}
