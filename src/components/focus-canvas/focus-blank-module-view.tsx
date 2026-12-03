'use client';

import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ModuleCode } from '@/lib/entitlements';
import { FOCUS_MODULES_CONFIG } from './focus-shell';

export function FocusBlankModuleView({
  moduleCode,
  onBackToDashboard,
  onSelectModule,
}: {
  moduleCode: ModuleCode;
  onBackToDashboard: () => void;
  onSelectModule: (code: ModuleCode) => void;
}) {
  const idx = FOCUS_MODULES_CONFIG.findIndex((m) => m.code === moduleCode);
  const current = FOCUS_MODULES_CONFIG[idx];
  const prev = idx > 0 ? FOCUS_MODULES_CONFIG[idx - 1] : null;
  const next =
    idx >= 0 && idx < FOCUS_MODULES_CONFIG.length - 1
      ? FOCUS_MODULES_CONFIG[idx + 1]
      : null;
  const IconComp = current?.icon;

  return (
    <div className="flex h-full flex-col items-center justify-center bg-white px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-slate-500">
        {IconComp ? <IconComp className="h-6 w-6" /> : null}
      </div>
      <div className="mt-5 text-sm text-slate-400">
        Module {current?.letter} · {current?.stage}
      </div>
      <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
        {current?.label || moduleCode}
      </h1>
      <p className="mt-2 max-w-sm text-[15px] text-slate-500">
        Focus Canvas mockup pending for this module.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {prev ? (
          <button
            type="button"
            onClick={() => onSelectModule(prev.code)}
            className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
          >
            <ArrowLeft className="h-4 w-4" />
            {prev.letter} · {prev.label}
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackToDashboard}
            className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-surface"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
        )}

        {next ? (
          <button
            type="button"
            onClick={() => onSelectModule(next.code)}
            className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            Next: {next.letter} · {next.label}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
