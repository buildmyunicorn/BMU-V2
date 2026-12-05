'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  HelpCircle,
  Lightbulb,
  Link2,
  Plus,
  RotateCcw,
  Scale,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  EQUITY_FACTORS,
  CUSTOM_FACTOR_ID,
  WEIGHT_LABELS,
  MAX_FOUNDERS,
  MIN_FOUNDERS,
  addFounder,
  calculateEquitySplit,
  createDefaultState,
  createExampleState,
  decodeStateFromUrl,
  encodeStateForUrl,
  getAllFactors,
  removeFounder,
  vestedAtMonth,
  type EquityCalculatorState,
  type EquityFactorDef,
} from '@/lib/equity/equity-split';

const FOUNDER_COLORS = [
  { bar: 'bg-emerald-700', dot: 'bg-emerald-700' },
  { bar: 'bg-slate-900', dot: 'bg-slate-900' },
  { bar: 'bg-emerald-400', dot: 'bg-emerald-400' },
  { bar: 'bg-slate-400', dot: 'bg-slate-400' },
  { bar: 'bg-emerald-200', dot: 'bg-emerald-200' },
];

const VESTING_MILESTONES = [12, 24, 36, 48];

function readRegionCookie(): EquityCalculatorState['region'] | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|; )spf_region=([^;]*)/);
  const val = match ? decodeURIComponent(match[1]) : null;
  if (val === 'IE') return 'IE';
  if (val === 'GB' || val === 'UK') return 'GB';
  return null;
}

export function EquitySplitCalculatorClient() {
  const [state, setState] = useState<EquityCalculatorState>(() => createDefaultState());
  const [optionPoolPercent, setOptionPoolPercent] = useState<number>(10);
  const [isCustomPool, setIsCustomPool] = useState<boolean>(false);
  const [vestingSchedule, setVestingSchedule] = useState<
    'STANDARD_4YR_1YR_CLIFF' | 'MILESTONE_TRANCHES' | 'NO_VESTING' | 'OTHER'
  >('STANDARD_4YR_1YR_CLIFF');
  const [customVestingText, setCustomVestingText] = useState<string>('');
  const [openHint, setOpenHint] = useState<string | null>(null);
  const [copied, setCopied] = useState<'link' | 'summary' | null>(null);
  const [loadedFromLink, setLoadedFromLink] = useState(false);

  // Hydrate from share link (?s=...) or region cookie on first client render
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('s');
    if (shared) {
      const decoded = decodeStateFromUrl(shared);
      if (decoded) {
        setState(decoded);
        setLoadedFromLink(true);
        return;
      }
    }
    const region = readRegionCookie();
    if (region) setState((prev) => ({ ...prev, region }));
  }, []);

  const result = useMemo(() => calculateEquitySplit(state), [state]);
  const factors = getAllFactors(state);
  const currency = state.region === 'GB' ? '£' : state.region === 'IE' ? '€' : '';

  const clampedPool = Math.max(0, Math.min(30, Number(optionPoolPercent) || 0));
  const fullyDilutedFounders = useMemo(() => {
    const founderTotalPool = Math.max(0, 100 - clampedPool);
    const raw = result.founders.map((f) => ({
      ...f,
      dayOnePercent: f.percent,
      fullyDilutedPercent: Math.round(f.percent * (founderTotalPool / 100) * 10) / 10,
    }));
    if (raw.length > 0 && result.isValid) {
      const sumFd = raw.reduce((s, r) => s + r.fullyDilutedPercent, 0);
      const diff = Math.round((founderTotalPool - sumFd) * 10) / 10;
      if (Math.abs(diff) > 0 && Math.abs(diff) <= 0.5) {
        let maxIdx = 0;
        for (let i = 1; i < raw.length; i++) {
          if (raw[i].fullyDilutedPercent > raw[maxIdx].fullyDilutedPercent) maxIdx = i;
        }
        raw[maxIdx] = {
          ...raw[maxIdx],
          fullyDilutedPercent: Math.round((raw[maxIdx].fullyDilutedPercent + diff) * 10) / 10,
        };
      }
    }
    return raw;
  }, [result, clampedPool]);

  const vestingLabel =
    vestingSchedule === 'STANDARD_4YR_1YR_CLIFF'
      ? '4-year vesting with a 1-year cliff'
      : vestingSchedule === 'MILESTONE_TRANCHES'
        ? 'Milestone-based vesting'
        : vestingSchedule === 'NO_VESTING'
          ? 'No vesting (immediate ownership)'
          : customVestingText.trim() || 'Custom vesting schedule';

  const updateScore = (factorId: string, founderId: string, value: number) => {
    setState((prev) => ({
      ...prev,
      scores: {
        ...prev.scores,
        [factorId]: { ...(prev.scores[factorId] || {}), [founderId]: value },
      },
    }));
  };

  const updateWeight = (factorId: string, weight: number) => {
    setState((prev) => ({ ...prev, weights: { ...prev.weights, [factorId]: weight } }));
  };

  const updateFounderName = (founderId: string, name: string) => {
    setState((prev) => ({
      ...prev,
      founders: prev.founders.map((f) => (f.id === founderId ? { ...f, name: name.slice(0, 60) } : f)),
    }));
  };

  const flashCopied = (kind: 'link' | 'summary') => {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?s=${encodeStateForUrl(state)}`;
    try {
      await navigator.clipboard.writeText(url);
      window.history.replaceState(null, '', url);
      flashCopied('link');
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      'Our suggested cap table & equity split (Startup Preflight calculator):',
      ...fullyDilutedFounders.map(
        (f) =>
          `• ${f.name}: ${f.fullyDilutedPercent.toFixed(1)}% Fully Diluted (${f.dayOnePercent.toFixed(1)}% Day-1 Issued)`
      ),
      ...(clampedPool > 0
        ? [`• Future Hire Option Pool (Unassigned): ${clampedPool.toFixed(1)}%`]
        : []),
      '',
      `Vesting: ${vestingLabel}.`,
      `Try it: ${window.location.origin}${window.location.pathname}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      flashCopied('summary');
    } catch {
      window.prompt('Copy this summary:', lines.join('\n'));
    }
  };

  const nameOf = (founderId: string, idx: number) =>
    state.founders.find((f) => f.id === founderId)?.name || `Founder ${idx + 1}`;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
      {/* ─── Inputs ─────────────────────────────────────────── */}
      <div className="min-w-0 space-y-6 lg:col-span-7">
        {loadedFromLink && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-950">
            <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              You opened a shared split. Change any score to see how your view compares, then send it back.
            </span>
          </div>
        )}

        {/* Founders */}
        <section className="rounded-2xl border border-[#E8EAE8] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">1. Who is on the founding team?</h2>
              <p className="mt-1 text-xs text-slate-600">Add between 2 and 5 co-founders.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setState(createExampleState());
                  setLoadedFromLink(false);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Show me an example
              </button>
              <button
                type="button"
                onClick={() => {
                  setState((prev) => ({ ...createDefaultState(), region: prev.region, regionOther: prev.regionOther }));
                  setLoadedFromLink(false);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {state.founders.map((founder, idx) => (
              <div key={founder.id} className="flex items-center gap-2.5">
                <span className={`h-3 w-3 shrink-0 rounded-full ${FOUNDER_COLORS[idx].dot}`} />
                <input
                  type="text"
                  value={founder.name}
                  onChange={(e) => updateFounderName(founder.id, e.target.value)}
                  aria-label={`Founder ${idx + 1} name`}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setState((prev) => removeFounder(prev, founder.id))}
                  disabled={state.founders.length <= MIN_FOUNDERS}
                  aria-label={`Remove ${founder.name}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-red-200 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:text-slate-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {state.founders.length < MAX_FOUNDERS && (
            <button
              type="button"
              onClick={() => setState((prev) => addFounder(prev))}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
              Add co-founder
            </button>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="text-xs font-medium text-slate-700">Where will the company be registered?</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ['IE', 'Ireland'],
                  ['GB', 'United Kingdom'],
                  ['OTHER', 'Other'],
                ] as [EquityCalculatorState['region'], string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, region: value }))}
                  className={`h-8 rounded-lg border px-3 text-xs font-medium transition ${
                    state.region === value
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {state.region === 'OTHER' && (
              <input
                type="text"
                value={state.regionOther}
                onChange={(e) => setState((prev) => ({ ...prev, regionOther: e.target.value.slice(0, 60) }))}
                placeholder="Which country?"
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-base outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:w-64 sm:text-sm"
              />
            )}
          </div>
        </section>

        {/* Factors */}
        <section className="rounded-2xl border border-[#E8EAE8] bg-white p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900">2. What does each founder bring?</h2>
          <p className="mt-1 text-xs text-slate-600">
            Set how much each factor matters to your team, then score each founder. Be honest: this works best
            when every co-founder fills it in separately and you compare.
          </p>

          <div className="mt-5 space-y-4">
            {factors.map((factor) => (
              <FactorCard
                key={factor.id}
                factor={factor}
                state={state}
                currency={currency}
                hintOpen={openHint === factor.id}
                onToggleHint={() => setOpenHint((prev) => (prev === factor.id ? null : factor.id))}
                onWeight={(w) => updateWeight(factor.id, w)}
                onScore={(founderId, v) => updateScore(factor.id, founderId, v)}
                onRemove={
                  factor.id === CUSTOM_FACTOR_ID
                    ? () => setState((prev) => ({ ...prev, customFactorEnabled: false }))
                    : undefined
                }
                onRenameCustom={
                  factor.id === CUSTOM_FACTOR_ID
                    ? (label) => setState((prev) => ({ ...prev, customFactorLabel: label.slice(0, 60) }))
                    : undefined
                }
              />
            ))}
          </div>

          {!state.customFactorEnabled && (
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, customFactorEnabled: true }))}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <Plus className="h-4 w-4" />
              Other: add your own factor
            </button>
          )}
        </section>

        {/* Option Pool & Vesting Schedule (Parity with Module F Cap Table) */}
        <section className="rounded-2xl border border-[#E8EAE8] bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              3. Future hire option pool &amp; vesting
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Reserve an unassigned option pool for early hires or advisors so you don&apos;t have to re-split founder equity later.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[0, 5, 10, 15].map((pct) => {
                const active = !isCustomPool && clampedPool === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setIsCustomPool(false);
                      setOptionPoolPercent(pct);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {pct}%{pct === 10 ? ' (Standard)' : pct === 0 ? ' (No pool)' : ''}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setIsCustomPool(true)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  isCustomPool
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'
                }`}
              >
                Other %
              </button>
            </div>
            {isCustomPool && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={optionPoolPercent}
                  onChange={(e) =>
                    setOptionPoolPercent(
                      Math.max(0, Math.min(30, Number(e.target.value) || 0))
                    )
                  }
                  aria-label="Custom option pool percentage"
                  className="h-9 w-24 rounded-lg border border-slate-200 px-3 font-mono text-base tabular-nums outline-none focus:border-emerald-600 sm:text-sm"
                />
                <span className="text-xs text-slate-500">% unassigned option pool (0%–30%)</span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="text-xs font-semibold text-slate-900">Vesting schedule</div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  ['STANDARD_4YR_1YR_CLIFF', '4-Year Vesting + 1-Year Cliff (Recommended)'],
                  ['MILESTONE_TRANCHES', 'Milestone-Based Vesting'],
                  ['NO_VESTING', 'No Vesting'],
                  ['OTHER', 'Other Schedule'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVestingSchedule(val)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                    vestingSchedule === val
                      ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {vestingSchedule === 'OTHER' && (
              <input
                type="text"
                value={customVestingText}
                onChange={(e) => setCustomVestingText(e.target.value.slice(0, 140))}
                placeholder="e.g. 3-year vesting with a 6-month cliff"
                className="mt-2.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-base outline-none focus:border-emerald-600 sm:text-sm"
              />
            )}
          </div>
        </section>
      </div>

      {/* ─── Results ────────────────────────────────────────── */}
      <aside className="min-w-0 lg:col-span-5">
        <div className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-white sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Scale className="h-4 w-4 text-emerald-400" />
                Fully-diluted cap table
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-300">
                100.0%
              </span>
            </div>

            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700">
              {fullyDilutedFounders.map((f, idx) => (
                <div
                  key={f.founderId}
                  className={`${FOUNDER_COLORS[idx].bar} h-full transition-all duration-300`}
                  style={{ width: `${f.fullyDilutedPercent}%` }}
                />
              ))}
              {clampedPool > 0 && (
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${clampedPool}%` }}
                />
              )}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[260px] text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-2 text-left">Holder</th>
                    <th className="py-2 px-2 text-right">Day-1 Issued</th>
                    <th className="py-2 pl-2 text-right text-emerald-400">Fully Diluted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {fullyDilutedFounders.map((f, idx) => (
                    <tr key={f.founderId}>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50 ${FOUNDER_COLORS[idx].dot}`} />
                          <span className="truncate text-sm text-slate-200">{nameOf(f.founderId, idx)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                        {f.dayOnePercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-base font-semibold tabular-nums text-white">
                        {f.fullyDilutedPercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  {clampedPool > 0 && (
                    <tr>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
                          <span className="truncate text-sm text-amber-200">Future Hire Pool</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                        —
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-base font-semibold tabular-nums text-amber-300">
                        {clampedPool.toFixed(1)}%
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                {copied === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                {copied === 'link' ? 'Link copied' : 'Send to co-founder'}
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 text-sm font-medium text-slate-200 transition hover:bg-slate-900"
              >
                {copied === 'summary' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === 'summary' ? 'Copied' : 'Copy summary'}
              </button>
            </div>
          </section>

          {/* Vesting preview */}
          <section className="rounded-2xl border border-[#E8EAE8] bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Vesting preview</h3>
            <p className="mt-1 text-xs text-slate-600">
              Fully-diluted equity each founder owns over time ({vestingLabel}).
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[360px] text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Founder</th>
                    <th className="py-2 pr-3 text-right font-medium">Leaves at 11 mo</th>
                    {VESTING_MILESTONES.map((m) => (
                      <th key={m} className="py-2 pl-3 text-right font-medium">
                        Yr {m / 12}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fullyDilutedFounders.map((f, idx) => (
                    <tr key={f.founderId} className="border-b border-slate-50 last:border-0">
                      <td className="max-w-[120px] truncate py-2 pr-3 text-slate-800">{nameOf(f.founderId, idx)}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-400">
                        {vestingSchedule === 'NO_VESTING' ? `${f.fullyDilutedPercent.toFixed(1)}%` : '0.0%'}
                      </td>
                      {VESTING_MILESTONES.map((m) => (
                        <td key={m} className="py-2 pl-3 text-right font-mono tabular-nums text-slate-900">
                          {vestingSchedule === 'NO_VESTING'
                            ? `${f.fullyDilutedPercent.toFixed(1)}%`
                            : `${vestedAtMonth(f.fullyDilutedPercent, m).toFixed(1)}%`}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Things to consider */}
          <section className="rounded-2xl border border-[#E8EAE8] bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Things to consider</h3>
            <div className="mt-3 space-y-3">
              {result.insights.map((insight) => {
                const Icon =
                  insight.tone === 'warn' ? AlertTriangle : insight.tone === 'good' ? CheckCircle2 : Info;
                const iconColor =
                  insight.tone === 'warn'
                    ? 'text-amber-600'
                    : insight.tone === 'good'
                      ? 'text-emerald-700'
                      : 'text-slate-500';
                return (
                  <div key={insight.title} className="flex gap-2.5">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{insight.title}</div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{insight.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Breakdown */}
          {result.isValid && (
            <details className="group rounded-2xl border border-[#E8EAE8] bg-white p-5">
              <summary className="cursor-pointer list-none text-sm font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
                How we got these numbers
                <span className="ml-1 text-xs font-normal text-slate-500 group-open:hidden">(show)</span>
              </summary>
              <p className="mt-2 text-xs text-slate-600">
                Percentage points each factor contributed to each founder&apos;s final stake.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[360px] text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-slate-500">
                      <th className="py-2 pr-3 font-medium">Factor</th>
                      {result.founders.map((f, idx) => (
                        <th key={f.founderId} className="max-w-[90px] truncate py-2 pl-3 text-right font-medium">
                          {nameOf(f.founderId, idx).split(' ')[0]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {factors
                      .filter((fac) => result.activeFactorIds.includes(fac.id))
                      .map((fac) => (
                        <tr key={fac.id} className="border-b border-slate-50 last:border-0">
                          <td className="py-2 pr-3 text-slate-700">{fac.label}</td>
                          {result.founders.map((f) => (
                            <td key={f.founderId} className="py-2 pl-3 text-right font-mono tabular-nums text-slate-900">
                              {(f.breakdown[fac.id] ?? 0).toFixed(1)}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {/* CTA */}
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <h3 className="text-sm font-bold text-slate-900">Agree on more than percentages</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              Most co-founder splits break over salary, time commitment and what happens if someone leaves, not
              the number. Module F&apos;s blind-reveal survey asks you both 12 awkward questions and shows where you
              disagree.
            </p>
            <Link
              href="/register?ref=equity-split-calculator"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 sm:w-auto"
            >
              Save this split &amp; start free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <p className="text-[11px] leading-relaxed text-slate-400">
            This calculator is a starting point for a conversation, not legal or tax advice. Talk to a solicitor
            and accountant before issuing shares or signing a shareholders&apos; agreement.
          </p>
        </div>
      </aside>
    </div>
  );
}

function FactorCard({
  factor,
  state,
  currency,
  hintOpen,
  onToggleHint,
  onWeight,
  onScore,
  onRemove,
  onRenameCustom,
}: {
  factor: EquityFactorDef;
  state: EquityCalculatorState;
  currency: string;
  hintOpen: boolean;
  onToggleHint: () => void;
  onWeight: (w: number) => void;
  onScore: (founderId: string, value: number) => void;
  onRemove?: () => void;
  onRenameCustom?: (label: string) => void;
}) {
  const weight = state.weights[factor.id] ?? 0;
  const disabled = weight === 0;

  return (
    <div className={`rounded-xl border border-slate-200 p-4 transition ${disabled ? 'bg-slate-50/60' : 'bg-white'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {onRenameCustom ? (
            <input
              type="text"
              value={state.customFactorLabel}
              onChange={(e) => onRenameCustom(e.target.value)}
              placeholder="Name it, e.g. Owns the patent"
              aria-label="Custom factor name"
              className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm"
            />
          ) : (
            <h3 className="text-sm font-bold text-slate-900">{factor.label}</h3>
          )}
          <button
            type="button"
            onClick={onToggleHint}
            aria-label={`Why ${factor.label} matters`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label="Remove custom factor"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex w-full flex-wrap gap-1 sm:w-auto" role="radiogroup" aria-label={`${factor.label} importance`}>
          {WEIGHT_LABELS.map((w) => (
            <button
              key={w.value}
              type="button"
              role="radio"
              aria-checked={weight === w.value}
              onClick={() => onWeight(w.value)}
              className={`h-7 flex-1 rounded-md px-2 text-[11px] font-medium transition sm:flex-none ${
                weight === w.value
                  ? w.value === 0
                    ? 'bg-slate-300 text-slate-800'
                    : 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {hintOpen && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
          {factor.hint}
        </div>
      )}

      {!disabled && (
        <div className="mt-4 space-y-3">
          {state.founders.map((founder, idx) => {
            const value = state.scores[factor.id]?.[founder.id] ?? 0;
            return (
              <div key={founder.id} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[140px_1fr] sm:items-center sm:gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${FOUNDER_COLORS[idx].dot}`} />
                  <span className="truncate">{founder.name || `Founder ${idx + 1}`}</span>
                </div>
                {factor.kind === 'CASH' ? (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      {currency && (
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                          {currency}
                        </span>
                      )}
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={500}
                        value={value || ''}
                        placeholder="0"
                        onChange={(e) => onScore(founder.id, Math.max(0, Number(e.target.value) || 0))}
                        aria-label={`${founder.name} cash invested`}
                        className={`h-9 w-full rounded-lg border border-slate-200 pr-3 font-mono text-base tabular-nums outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 sm:text-sm ${
                          currency ? 'pl-7' : 'pl-3'
                        }`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={factor.kind === 'HOURS' ? 80 : 10}
                      step={factor.kind === 'HOURS' ? 5 : 1}
                      value={value}
                      onChange={(e) => onScore(founder.id, Number(e.target.value))}
                      aria-label={`${founder.name} ${factor.label}`}
                      className="h-2 min-w-0 flex-1 cursor-pointer accent-emerald-700"
                    />
                    <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-slate-900">
                      {factor.kind === 'HOURS' ? `${value} h/wk` : `${value}/10`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
