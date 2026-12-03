'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Database,
  FileCheck2,
  HelpCircle,
  Lightbulb,
  Loader2,
  RotateCw,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import type { BlindSpotItem } from '@/db/schema';

/* =========================================================
   SVG PROGRESS RINGS (Matches shared.js ring() & bigRing())
   ========================================================= */
export function FocusRing({
  percent,
  size = 40,
  stroke = 3,
  color = '#047857',
  trackColor = '#E8EAE8',
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className="pointer-events-none absolute inset-0 -rotate-90"
    >
      <circle
        cx="24"
        cy="24"
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={stroke}
      />
      <circle
        cx="24"
        cy="24"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped / 100)}
      />
    </svg>
  );
}

export function FocusBigRing({
  percent,
  displayText,
  label,
  size = 144,
  color = '#047857',
}: {
  percent: number;
  displayText?: string | number;
  label?: string;
  size?: number;
  color?: string;
}) {
  const shown =
    displayText !== undefined
      ? String(displayText)
      : `${Math.round(percent)}%`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <FocusRing percent={percent} size={size} stroke={4.5} color={color} />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="num text-3xl font-semibold text-slate-900">{shown}</div>
        {label ? (
          <div className="mt-0.5 text-xs text-slate-500">{label}</div>
        ) : null}
      </div>
    </div>
  );
}

/* =========================================================
   QUESTION HEADINGS & HELP CHIPS (Why? / Example / Not sure yet)
   ========================================================= */
export function FocusHeading({
  title,
  subtitle,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="text-[24px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-3 text-[15px] leading-relaxed text-slate-500">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function FocusHelpChips({
  why,
  example,
  onParkQuestion,
  parkLabel = 'Not sure yet',
  parkQuestionText,
  aiLabel,
  onAiAction,
  isAiLoading,
  disabled,
}: {
  why?: React.ReactNode;
  example?: React.ReactNode;
  onParkQuestion?: (questionText: string) => void | Promise<void>;
  parkLabel?: string;
  parkQuestionText?: string;
  aiLabel?: string;
  onAiAction?: () => void | Promise<void>;
  isAiLoading?: boolean;
  disabled?: boolean;
}) {
  const [showWhy, setShowWhy] = useState(false);
  const [showEx, setShowEx] = useState(false);
  const [isParkedLocal, setIsParkedLocal] = useState(false);

  return (
    <div>
      <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
        {why ? (
          <button
            type="button"
            onClick={() => setShowWhy((v) => !v)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition ${
              showWhy
                ? 'border-slate-400 bg-surface text-slate-900'
                : 'border-line text-slate-600 hover:bg-surface'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            Why?
          </button>
        ) : null}

        {example ? (
          <button
            type="button"
            onClick={() => setShowEx((v) => !v)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition ${
              showEx
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-line text-slate-600 hover:bg-surface'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            Example
          </button>
        ) : null}

        {onParkQuestion ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!parkQuestionText) return;
              if (isParkedLocal) {
                void onParkQuestion(`__UNPARK__:${parkQuestionText}`);
                setIsParkedLocal(false);
              } else {
                void onParkQuestion(parkQuestionText);
                setIsParkedLocal(true);
              }
            }}
            title={
              isParkedLocal
                ? 'Click again to remove from Parked Questions'
                : 'Save this question to revisit later'
            }
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition ${
              isParkedLocal
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-line text-slate-600 hover:bg-surface'
            } disabled:opacity-50`}
          >
            {isParkedLocal ? (
              <>
                <Check className="h-4 w-4 text-amber-700" />
                Parked · Undo
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" />
                {parkLabel}
              </>
            )}
          </button>
        ) : null}

        {onAiAction && aiLabel ? (
          <button
            type="button"
            disabled={disabled || isAiLoading}
            onClick={() => void onAiAction()}
            className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 font-medium text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            {isAiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-700" />
            )}
            {aiLabel}
          </button>
        ) : null}
      </div>

      {showWhy && why ? (
        <div className="mt-3 rounded-xl bg-surface p-4 text-sm leading-relaxed text-slate-700">
          {why}
        </div>
      ) : null}

      {showEx && example ? (
        <div className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950">
          {example}
        </div>
      ) : null}
    </div>
  );
}

/* =========================================================
   PILLS & CARDS SELECTORS (Always Supports "OTHER" Inline Input)
   ========================================================= */
export interface FocusPillOption<T extends string = string> {
  value: T;
  label: string;
}

export function FocusPills<T extends string = string>({
  options,
  selected,
  onSelect,
  multi = false,
  max = 0,
  otherKey = 'OTHER' as T,
  otherValue = '',
  onOtherChange,
  otherPlaceholder = 'Tell us more',
  disabled = false,
}: {
  options: FocusPillOption<T>[];
  selected: T | T[];
  onSelect: (next: any) => void;
  multi?: boolean;
  max?: number;
  otherKey?: T;
  otherValue?: string;
  onOtherChange?: (val: string) => void;
  otherPlaceholder?: string;
  disabled?: boolean;
}) {
  const isSelected = (val: T) =>
    multi ? Array.isArray(selected) && selected.includes(val) : selected === val;

  const isOtherOn = isSelected(otherKey);

  const handleToggle = (val: T) => {
    if (disabled) return;
    if (multi) {
      const arr = Array.isArray(selected) ? Array.from(new Set(selected)) : [];
      const idx = arr.indexOf(val);
      if (idx >= 0) {
        arr.splice(idx, 1);
      } else if (!max || arr.length < max) {
        arr.push(val);
      }
      onSelect(arr);
    } else {
      onSelect(val);
    }
  };

  return (
    <div>
      <div className="mt-8 flex flex-wrap gap-2 sm:mt-10">
        {options.map((opt) => {
          const on = isSelected(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => handleToggle(opt.value)}
              className={`rounded-full border px-4 py-2.5 text-[15px] transition ${
                on
                  ? 'border-emerald-700 bg-emerald-50 font-medium text-emerald-900'
                  : 'border-line bg-white text-slate-600 hover:bg-surface'
              } disabled:opacity-60`}
            >
              {on ? '✓ ' : ''}
              {opt.label}
            </button>
          );
        })}
      </div>
      {isOtherOn && onOtherChange ? (
        <input
          type="text"
          disabled={disabled}
          value={otherValue}
          onChange={(e) => onOtherChange(e.target.value)}
          placeholder={otherPlaceholder}
          className="mt-4 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-[15px]"
        />
      ) : null}
    </div>
  );
}

export interface FocusCardOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  muted?: boolean;
}

export function FocusCards<T extends string = string>({
  options,
  selected,
  onSelect,
  multi = false,
  cols = 2,
  otherKey = 'OTHER' as T,
  otherValue = '',
  onOtherChange,
  otherPlaceholder = 'Tell us more',
  disabled = false,
}: {
  options: FocusCardOption<T>[];
  selected: T | T[];
  onSelect: (next: any) => void;
  multi?: boolean;
  cols?: 1 | 2 | 3;
  otherKey?: T;
  otherValue?: string;
  onOtherChange?: (val: string) => void;
  otherPlaceholder?: string;
  disabled?: boolean;
}) {
  const isSelected = (val: T) =>
    multi ? Array.isArray(selected) && selected.includes(val) : selected === val;

  const isOtherOn = isSelected(otherKey);

  const handleToggle = (val: T) => {
    if (disabled) return;
    if (multi) {
      const arr = Array.isArray(selected) ? [...selected] : [];
      const idx = arr.indexOf(val);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(val);
      onSelect(arr);
    } else {
      onSelect(val);
    }
  };

  const gridClass =
    cols === 1
      ? 'grid-cols-1'
      : cols === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div>
      <div className={`mt-8 grid gap-3 sm:mt-10 ${gridClass}`}>
        {options.map((opt) => {
          const on = isSelected(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => handleToggle(opt.value)}
              className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                on
                  ? 'border-emerald-700 bg-emerald-50'
                  : 'border-line bg-white hover:bg-surface'
              } ${opt.muted ? 'opacity-65' : ''} disabled:opacity-60`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  on
                    ? 'bg-white text-emerald-700'
                    : 'bg-surface text-slate-500'
                }`}
              >
                {opt.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-slate-900">
                  {opt.label}
                </span>
                {opt.subtitle ? (
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {opt.subtitle}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {isOtherOn && onOtherChange ? (
        <input
          type="text"
          disabled={disabled}
          value={otherValue}
          onChange={(e) => onOtherChange(e.target.value)}
          placeholder={otherPlaceholder}
          className="mt-4 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-[15px]"
        />
      ) : null}
    </div>
  );
}

/* =========================================================
   TEXT INPUTS, SLIDERS & UPSTREAM DRAFT BOX
   ========================================================= */
export function FocusTextQuestion({
  value,
  onChange,
  placeholder,
  rows = 1,
  disabled = false,
  serif = false,
  id,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  serif?: boolean;
  id?: string;
}) {
  if (rows === 1) {
    return (
      <input
        id={id}
        type="text"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-8 w-full border-b-2 border-line bg-transparent pb-3 text-xl text-slate-900 outline-none transition focus:border-emerald-600 sm:mt-10 sm:text-2xl disabled:opacity-60"
      />
    );
  }

  return (
    <textarea
      id={id}
      rows={rows}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${
        serif ? 'doc' : ''
      } mt-8 w-full resize-none rounded-2xl border border-line bg-white p-5 text-base leading-relaxed text-slate-900 outline-none transition focus:border-emerald-600 sm:mt-10 sm:text-lg disabled:opacity-60`}
    />
  );
}

export function FocusDraftBox({
  currentValue,
  draftText,
  fromLabel = 'your idea',
  onUseDraft,
  onGenerateWithAi,
  isGeneratingAi = false,
  aiButtonLabel = 'Draft from my answers',
  disabled = false,
}: {
  currentValue: string;
  draftText?: string;
  fromLabel?: string;
  onUseDraft: (text: string) => void;
  onGenerateWithAi?: () => void | Promise<void>;
  isGeneratingAi?: boolean;
  aiButtonLabel?: string;
  disabled?: boolean;
}) {
  if (currentValue.trim().length > 0) return null;

  if (!draftText && onGenerateWithAi) {
    return (
      <div className="mt-4">
        <button
          type="button"
          disabled={disabled || isGeneratingAi}
          onClick={() => void onGenerateWithAi()}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
        >
          {isGeneratingAi ? (
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          ) : (
            <FileCheck2 className="h-4 w-4 text-emerald-700" />
          )}
          {isGeneratingAi ? 'Drafting...' : aiButtonLabel}
        </button>
      </div>
    );
  }

  if (!draftText) return null;

  return (
    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-emerald-800">
        <span className="flex items-center gap-2">
          <FileCheck2 className="h-3.5 w-3.5" />
          Drafted from {fromLabel}
        </span>
        {onGenerateWithAi ? (
          <button
            type="button"
            disabled={disabled || isGeneratingAi}
            onClick={() => void onGenerateWithAi()}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline disabled:opacity-50"
          >
            {isGeneratingAi ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RotateCw className="h-3 w-3" />
            )}
            Refresh draft
          </button>
        ) : null}
      </div>
      <div className="mt-2 text-[15px] leading-relaxed text-slate-800">
        {draftText}
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onUseDraft(draftText)}
        className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        Use this
      </button>
    </div>
  );
}

export function FocusSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  formatDisplay,
  prefix = '',
  suffix = '',
  hint,
  benchmarkLabel,
  onUseBenchmark,
  disabled = false,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  formatDisplay?: (val: number) => string;
  prefix?: string;
  suffix?: string;
  hint?: string;
  benchmarkLabel?: string;
  onUseBenchmark?: () => void;
  disabled?: boolean;
}) {
  const display = formatDisplay
    ? formatDisplay(value)
    : step < 1
      ? value.toFixed(2)
      : Math.round(value).toLocaleString('en-IE');

  const minLabel = formatDisplay
    ? formatDisplay(min)
    : `${prefix}${min.toLocaleString('en-IE')}`;
  const maxLabel = formatDisplay
    ? formatDisplay(max)
    : `${prefix}${max.toLocaleString('en-IE')}`;

  return (
    <div className="mt-8 sm:mt-10">
      <div className="num flex items-baseline text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
        {!formatDisplay && prefix ? (
          <span className="mr-0.5 text-slate-300">{prefix}</span>
        ) : null}
        <span>{display}</span>
        {suffix ? (
          <span className="ml-2 font-sans text-xl font-normal text-slate-400">
            {suffix}
          </span>
        ) : null}
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="fc-range mt-6"
      />

      <div className="num mt-2 flex justify-between text-xs text-slate-400">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {hint ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <Database className="h-3 w-3" />
            {hint}
          </div>
        ) : null}

        {benchmarkLabel && onUseBenchmark ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onUseBenchmark}
            className="text-sm font-medium text-emerald-800 hover:underline disabled:opacity-50"
          >
            {benchmarkLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* =========================================================
   50/50 FOCUS SPLIT LAYOUT (Desktop 2-col + Mobile Pane Switcher)
   ========================================================= */
export function FocusSplitLayout({
  stepLabel,
  questionIndex,
  totalQuestions,
  canGoBack = true,
  nextLabel = 'Next',
  nextIcon = 'arrow',
  onBack,
  onNext,
  isSaving = false,
  leftContent,
  rightContent,
  rightTitle = 'Live preview',
}: {
  stepLabel?: string;
  questionIndex?: number;
  totalQuestions?: number;
  canGoBack?: boolean;
  nextLabel?: string;
  nextIcon?: 'arrow' | 'check';
  onBack?: () => void;
  onNext?: () => void;
  isSaving?: boolean;
  leftContent: React.ReactNode;
  rightContent: React.ReactNode;
  rightTitle?: string;
}) {
  const [mobilePane, setMobilePane] = useState<'left' | 'right'>('left');

  return (
    <div className="flex h-full flex-col lg:grid lg:grid-cols-2">
      {/* Mobile Pane Toggle (< 1024px) */}
      <div className="flex shrink-0 items-center justify-between border-b border-line bg-white px-4 py-2 lg:hidden no-print">
        <div className="flex w-full rounded-xl bg-surface p-1 text-xs">
          <button
            type="button"
            onClick={() => setMobilePane('left')}
            className={`flex-1 rounded-lg py-1.5 font-medium transition ${
              mobilePane === 'left'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            {stepLabel || 'Questions'}
            {totalQuestions && totalQuestions > 1 && questionIndex !== undefined
              ? ` (${questionIndex + 1}/${totalQuestions})`
              : ''}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('right')}
            className={`flex-1 rounded-lg py-1.5 font-medium transition ${
              mobilePane === 'right'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            {rightTitle}
          </button>
        </div>
      </div>

      {/* Left: One Question at a Time */}
      <div
        className={`${
          mobilePane === 'left' ? 'flex' : 'hidden lg:flex'
        } min-h-0 flex-1 flex-col overflow-y-auto bg-white px-6 pb-24 pt-8 sm:px-10 lg:px-14 lg:pt-12 scroll-thin`}
      >
        {(stepLabel || (totalQuestions && totalQuestions > 1)) && (
          <div className="mb-8 flex items-center gap-3 text-sm text-slate-500">
            {stepLabel ? <span>{stepLabel}</span> : null}
            {totalQuestions &&
            totalQuestions > 1 &&
            questionIndex !== undefined ? (
              <>
                {stepLabel ? (
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                ) : null}
                <span>
                  <span className="num">{questionIndex + 1}</span> of{' '}
                  <span className="num">{totalQuestions}</span>
                </span>
              </>
            ) : null}
          </div>
        )}

        <div
          key={`${stepLabel || 'step'}-${questionIndex ?? 0}`}
          className="q flex-1"
        >
          {leftContent}
        </div>

        {(onBack || onNext) && (
          <div className="mt-10 flex items-center justify-between gap-3 pt-4">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className={`${
                  canGoBack ? '' : 'invisible'
                } flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-surface`}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <div />
            )}

            {onNext ? (
              <button
                type="button"
                onClick={onNext}
                disabled={isSaving}
                className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>{nextLabel}</span>
                {nextIcon === 'check' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Right: Live Preview Artifact */}
      <aside
        className={`${
          mobilePane === 'right' ? 'block' : 'hidden lg:block'
        } min-h-0 flex-1 overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-8 sm:px-10 lg:pt-12 scroll-thin`}
      >
        {rightContent}
      </aside>
    </div>
  );
}

/* =========================================================
   BLIND-SPOT TRIAGE DECK (Matches blindSpotView in focus-engine.js)
   ========================================================= */
export type BlindSpotTriageDecision = 'ok' | 'fix' | 'park';

export interface FocusBlindSpotCard {
  id: string;
  tag: string;
  title: string;
  description: string;
  suggestedAction?: string;
  severity?: 'INFO' | 'WARNING' | 'CRITICAL';
  fixLabel?: string;
  onFixNow?: () => void;
}

export function mapSchemaBlindSpotsToFocusCards(
  items: BlindSpotItem[],
  fixResolver?: (item: BlindSpotItem, index: number) => (() => void) | undefined
): FocusBlindSpotCard[] {
  return (items || []).map((b, idx) => ({
    id: b.id || `bs-${idx}`,
    tag: b.category || 'Review',
    title: b.title,
    description: b.explanation + (b.suggestedAction ? ` ${b.suggestedAction}` : ''),
    suggestedAction: b.suggestedAction,
    severity: b.severity,
    onFixNow: fixResolver ? fixResolver(b, idx) : undefined,
  }));
}

function formatBlindSpotTag(raw?: string): string {
  if (!raw) return 'Review';
  const key = raw.trim().toUpperCase();
  const LABELS: Record<string, string> = {
    MARKET_REALITY: 'Market',
    MARKET_SIZING: 'Market size',
    OPERATIONAL_REALITY: 'Operations',
    FINANCIAL_RISK: 'Finance',
    FINANCIAL_REALITY: 'Finance',
    CASHFLOW_RISK: 'Cashflow',
    COMPETITIVE_RISK: 'Competition',
    COMPETITIVE_GAP: 'Competition',
    CUSTOMER_VALIDATION: 'Customer',
    CUSTOMER_FIT: 'Customer',
    TEAM_AND_EXECUTION: 'Team',
    TEAM_RISK: 'Team',
    GRANT_COMPLIANCE: 'Grants & compliance',
    GRANT_ELIGIBILITY: 'Grants',
    PRICING_RISK: 'Pricing',
    PRODUCT_SCOPE: 'Product scope',
    LEGAL_COMPLIANCE: 'Legal & compliance',
    FOUNDER_FIT: 'Founder fit',
    GROWTH_STRATEGY: 'Growth',
  };
  if (LABELS[key]) return LABELS[key];
  // If already human-formatted (contains lowercase letters and no underscores), return as-is
  if (!raw.includes('_') && /[a-z]/.test(raw)) return raw;
  const words = raw.replace(/_/g, ' ').toLowerCase().trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Review';
}

export function BlindSpotTriageDeck({
  cards,
  decisions,
  onDecide,
  onParkQuestion,
  onContinueToBrief,
  continueLabel = 'See your brief',
  onRefreshAi,
  isRefreshingAi = false,
  disabled = false,
}: {
  cards: FocusBlindSpotCard[];
  decisions: Record<string, BlindSpotTriageDecision>;
  onDecide: (id: string, decision: BlindSpotTriageDecision) => void;
  onParkQuestion?: (text: string) => void | Promise<void>;
  onContinueToBrief: () => void;
  continueLabel?: string;
  onRefreshAi?: () => void | Promise<void>;
  isRefreshingAi?: boolean;
  disabled?: boolean;
}) {
  const firstUnreviewedIdx = cards.findIndex((c) => !decisions[c.id]);
  const [cursor, setCursor] = useState<number>(() =>
    firstUnreviewedIdx >= 0 ? firstUnreviewedIdx : cards.length
  );
  const [mobilePane, setMobilePane] = useState<'card' | 'list'>('card');

  const reviewedCount = cards.filter((c) => Boolean(decisions[c.id])).length;
  const parkedCount = cards.filter((c) => decisions[c.id] === 'park').length;
  const isAllDone = cards.length > 0 && cursor >= cards.length;
  const currentCard = cards[Math.min(cursor, Math.max(0, cards.length - 1))];

  const advanceAfter = (card: FocusBlindSpotCard, decision: BlindSpotTriageDecision) => {
    onDecide(card.id, decision);
    if (decision === 'park' && onParkQuestion) {
      void onParkQuestion(`${card.title} — ${card.suggestedAction || card.description}`);
    }
    if (decision === 'fix' && card.onFixNow) {
      card.onFixNow();
      return;
    }
    const nextUnreviewed = cards.findIndex(
      (c, i) => i > cursor && !decisions[c.id] && c.id !== card.id
    );
    if (nextUnreviewed >= 0) {
      setCursor(nextUnreviewed);
    } else {
      const anyRemaining = cards.findIndex(
        (c) => !decisions[c.id] && c.id !== card.id
      );
      setCursor(anyRemaining >= 0 ? anyRemaining : cards.length);
    }
  };

  return (
    <div className="flex h-full flex-col lg:grid lg:grid-cols-2">
      {/* Mobile Switcher */}
      <div className="flex shrink-0 border-b border-line bg-white px-4 py-2 lg:hidden">
        <div className="flex w-full rounded-xl bg-surface p-1 text-xs">
          <button
            type="button"
            onClick={() => setMobilePane('card')}
            className={`flex-1 rounded-lg py-1.5 font-medium ${
              mobilePane === 'card' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            Review card
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('list')}
            className={`flex-1 rounded-lg py-1.5 font-medium ${
              mobilePane === 'list' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500'
            }`}
          >
            Checklist ({reviewedCount}/{cards.length})
          </button>
        </div>
      </div>

      {/* Left: One Blind-Spot Card at a Time */}
      <div
        className={`${
          mobilePane === 'card' ? 'flex' : 'hidden lg:flex'
        } min-h-0 flex-1 flex-col justify-center overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-10 lg:px-14 scroll-thin`}
      >
        {cards.length === 0 ? (
          <div className="q flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-slate-500">
              <Lightbulb className="h-6 w-6" />
            </div>
            <h2 className="mt-6 text-[26px] font-semibold tracking-tight text-slate-900">
              No blind spots generated yet
            </h2>
            <p className="mt-2 max-w-md text-[15px] text-slate-500">
              Fill in your earlier answers so we can check your plan for hidden gaps.
            </p>
            {onRefreshAi ? (
              <button
                type="button"
                disabled={disabled || isRefreshingAi}
                onClick={() => void onRefreshAi()}
                className="mt-8 flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {isRefreshingAi ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCw className="h-4 w-4" />
                )}
                Check blind spots now
              </button>
            ) : null}
          </div>
        ) : isAllDone ? (
          <div className="q flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-6 text-[28px] font-semibold tracking-tight text-slate-900">
              All reviewed
            </h2>
            <p className="mt-2 text-[15px] text-slate-500">
              <span className="num">{parkedCount}</span> parked in Open Questions for later.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setCursor(0)}
                className="rounded-xl border border-line px-5 py-3 text-sm font-medium text-slate-700 hover:bg-surface"
              >
                Review again
              </button>
              <button
                type="button"
                onClick={onContinueToBrief}
                className="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                {continueLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : currentCard ? (
          <div key={currentCard.id} className="q">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span>
                <span className="num">{cursor + 1}</span> of{' '}
                <span className="num">{cards.length}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-slate-700">
                {formatBlindSpotTag(currentCard.tag)}
              </span>
            </div>
            <div className="mt-6 rounded-3xl border border-line bg-white p-7 sm:p-10">
              <h2 className="text-[22px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[26px]">
                {currentCard.title}
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-slate-600 sm:text-[17px]">
                {currentCard.description}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={disabled}
                onClick={() => advanceAfter(currentCard, 'ok')}
                className="flex-1 rounded-xl bg-slate-900 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                Got it
              </button>
              {currentCard.onFixNow ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => advanceAfter(currentCard, 'fix')}
                  className="flex-1 rounded-xl border border-line bg-white py-3.5 text-sm font-medium text-slate-800 transition hover:bg-surface disabled:opacity-50"
                >
                  {currentCard.fixLabel || 'Fix now'}
                </button>
              ) : null}
              <button
                type="button"
                disabled={disabled}
                onClick={() => advanceAfter(currentCard, 'park')}
                className="flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 py-3.5 text-sm font-medium text-slate-800 transition hover:bg-surface disabled:opacity-50"
              >
                <Bookmark className="h-4 w-4 text-amber-700" />
                Park
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Right: Things to Consider Status List */}
      <aside
        className={`${
          mobilePane === 'list' ? 'block' : 'hidden lg:block'
        } min-h-0 flex-1 overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-10 scroll-thin`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-slate-500">Things to consider</div>
            <div className="mt-1 text-2xl font-semibold text-slate-900">
              <span className="num">{reviewedCount}</span> of{' '}
              <span className="num">{cards.length}</span> reviewed
            </div>
          </div>
          {onRefreshAi ? (
            <button
              type="button"
              disabled={disabled || isRefreshingAi}
              onClick={() => void onRefreshAi()}
              className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-surface disabled:opacity-50"
            >
              {isRefreshingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCw className="h-3.5 w-3.5" />
              )}
              Re-check
            </button>
          ) : null}
        </div>

        <div className="mt-8 space-y-2">
          {cards.map((c, i) => {
            const dec = decisions[c.id];
            const isActive = !isAllDone && i === cursor;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCursor(i);
                  setMobilePane('card');
                }}
                className={`flex w-full items-center gap-4 rounded-xl bg-white p-4 text-left transition hover:bg-white/90 ${
                  isActive ? 'ring-1 ring-slate-900' : ''
                }`}
              >
                <span className="flex w-5 shrink-0 justify-center">
                  {dec === 'ok' ? (
                    <Check className="h-4 w-4 text-emerald-700" />
                  ) : dec === 'park' ? (
                    <Bookmark className="h-4 w-4 text-amber-600" />
                  ) : dec === 'fix' ? (
                    <Wrench className="h-4 w-4 text-slate-600" />
                  ) : (
                    <span className="num text-xs text-slate-400">{i + 1}</span>
                  )}
                </span>
                <span
                  className={`flex-1 text-sm ${
                    dec ? 'text-slate-500' : 'text-slate-800'
                  }`}
                >
                  {c.title}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

/**
 * Shared hook for Focus Canvas question navigation across all modules.
 * - Syncs the 1-based `?fq=` query param in the URL so Refresh stays on the exact question.
 * - Pushes browser history on Next/Back question changes so the Browser Back button
 *   returns to the previous question instead of leaving the module.
 * - Automatically restores `?fq=` on `popstate` (browser Back / Forward).
 */
export function useFocusQuestionIndex(
  stepIndex: number
): [number, (next: number | ((prev: number) => number)) => void] {
  const readFqFromUrl = () => {
    if (typeof window === 'undefined') return 0;
    const raw = new URLSearchParams(window.location.search).get('fq');
    const parsed = raw ? parseInt(raw, 10) : NaN;
    return !Number.isNaN(parsed) && parsed >= 1 ? parsed - 1 : 0;
  };

  const [qIndex, setQIndexState] = useState<number>(readFqFromUrl);
  const qRef = useRef<number>(qIndex);
  qRef.current = qIndex;
  const prevStepRef = useRef<number>(stepIndex);

  useEffect(() => {
    if (prevStepRef.current !== stepIndex) {
      prevStepRef.current = stepIndex;
      qRef.current = 0;
      setQIndexState(0);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('fq')) {
          url.searchParams.delete('fq');
          window.history.replaceState(null, '', url.toString());
        }
      }
    }
  }, [stepIndex]);

  useEffect(() => {
    const handlePop = () => {
      const fromUrl = readFqFromUrl();
      qRef.current = fromUrl;
      setQIndexState(fromUrl);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const setQIndex = useCallback(
    (next: number | ((prev: number) => number)) => {
      const prev = qRef.current;
      const resolved = Math.max(
        0,
        typeof next === 'function' ? next(prev) : next
      );
      if (resolved === prev) return;
      qRef.current = resolved;
      setQIndexState(resolved);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('fq', String(resolved + 1));
        if (url.search !== window.location.search) {
          window.history.pushState(null, '', url.toString());
        }
      }
    },
    []
  );

  return [qIndex, setQIndex];
}
