'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';

export interface StepCopilotTurnItem {
  id: string;
  question: string;
  answerMarkdown: string;
  suggestedFollowUps: string[];
}

export interface FocusStepCopilotPanelProps {
  isOpen: boolean;
  contextLabel: string;
  planTitle: string;
  countryName: string;
  industryCategory?: string;
  isAsking: boolean;
  errorMessage: string | null;
  turns: StepCopilotTurnItem[];
  isVaultReadonly?: boolean;
  onAsk: (questionText: string) => void;
  onClearHistory: () => void;
  onParkQuestion: (questionText: string) => void | Promise<void>;
  onOpenFullAskView: (initialPrompt?: string) => void;
  onClose: () => void;
}

function renderCleanAnswerBlocks(markdown: string) {
  const blocks = (markdown || '')
    .trim()
    .split(/\n\n+/)
    .filter((b) => b.trim().length > 0);

  const renderInline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((seg, idx) =>
      seg.startsWith('**') && seg.endsWith('**') ? (
        <strong key={idx} className="font-semibold text-slate-900">
          {seg.slice(2, -2)}
        </strong>
      ) : (
        <React.Fragment key={idx}>{seg}</React.Fragment>
      )
    );

  return (
    <div className="space-y-2.5 text-[13.5px] leading-relaxed text-slate-800">
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) return null;

        if (lines[0].startsWith('### ') || lines[0].startsWith('## ')) {
          const heading = lines[0].replace(/^#{2,3}\s+/, '');
          const rest = lines.slice(1);
          return (
            <div key={bIdx} className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">
                {renderInline(heading)}
              </div>
              {rest.map((r, rIdx) => (
                <p key={rIdx} className="text-[13.5px] text-slate-700">
                  {renderInline(r.replace(/^[-•]\s+/, '• '))}
                </p>
              ))}
            </div>
          );
        }

        const allBullets =
          lines.length > 1 &&
          lines.every((l) => l.startsWith('- ') || l.startsWith('• '));
        if (allBullets) {
          return (
            <ul
              key={bIdx}
              className="space-y-1 pl-4 text-[13.5px] text-slate-700"
            >
              {lines.map((l, lIdx) => (
                <li key={lIdx} className="list-disc">
                  {renderInline(l.replace(/^[-•]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={bIdx} className="whitespace-pre-wrap">
            {renderInline(lines.join('\n'))}
          </p>
        );
      })}
    </div>
  );
}

export function FocusStepCopilotPanel({
  isOpen,
  contextLabel,
  planTitle,
  countryName,
  industryCategory,
  isAsking,
  errorMessage,
  turns,
  isVaultReadonly = false,
  onAsk,
  onClearHistory,
  onParkQuestion,
  onOpenFullAskView,
  onClose,
}: FocusStepCopilotPanelProps) {
  const [localDraft, setLocalDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [parkedId, setParkedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => clearTimeout(t);
  }, [isOpen]);

  if (!isOpen) return null;

  const sectorLabel = industryCategory?.trim() || 'startup';

  function handleSubmitDraft(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = localDraft.trim();
    if (!trimmed || isAsking) return;
    setLocalDraft('');
    onAsk(trimmed);
  }

  async function handleCopy(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handlePark(turn: StepCopilotTurnItem) {
    if (isVaultReadonly) return;
    void onParkQuestion(`Follow up (${contextLabel}): ${turn.question}`);
    setParkedId(turn.id);
    setTimeout(() => setParkedId(null), 2200);
  }

  return (
    <aside
      aria-label="Step Co-Pilot"
      className="no-print q fixed inset-x-3 bottom-12 top-20 z-40 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl print:hidden lg:static lg:inset-auto lg:z-auto lg:h-full lg:w-[370px] lg:shrink-0 lg:rounded-none lg:border-y-0 lg:border-l lg:border-r-0 lg:bg-surface/40 lg:shadow-none"
    >
      {/* Calm Docked Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-white px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
            <h3 className="truncate text-xs font-semibold text-slate-900">
              Step Co-Pilot
            </h3>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {contextLabel} — keep typing on the left
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {turns.length > 0 && (
            <button
              type="button"
              title="Clear thread"
              onClick={onClearHistory}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label="Close Step Co-Pilot"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Top Eye-Level Prompt Box + 3 Plain-English Chips */}
      <div className="shrink-0 space-y-3 border-b border-line bg-white p-4">
        <form
          onSubmit={handleSubmitDraft}
          className="rounded-2xl border border-line bg-surface/70 p-3 transition focus-within:border-emerald-700 focus-within:bg-white"
        >
          <textarea
            ref={inputRef}
            rows={2}
            value={localDraft}
            onChange={(e) => setLocalDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmitDraft();
              }
            }}
            placeholder={`Ask anything about ${contextLabel}...`}
            className="w-full resize-none bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-xs"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400">
              Press Enter to ask
            </span>
            <button
              type="submit"
              disabled={isAsking || !localDraft.trim()}
              className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-40"
            >
              {isAsking ? 'Asking…' : 'Ask →'}
            </button>
          </div>
        </form>

        {/* 3 Quick Step Slugs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={isAsking}
            onClick={() =>
              onAsk(
                `Explain ${contextLabel} simply in plain, jargon-free English (2–3 short sentences) and tell me what matters most.`
              )
            }
            className="rounded-full border border-line bg-surface/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
          >
            Explain simply
          </button>
          <button
            type="button"
            disabled={isAsking}
            onClick={() =>
              onAsk(
                `Give me a realistic, concrete example for ${contextLabel} tailored to ${planTitle} (${sectorLabel} in ${countryName}). Keep it concise.`
              )
            }
            className="rounded-full border border-line bg-surface/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
          >
            Tailored example
          </button>
          <button
            type="button"
            disabled={isAsking}
            onClick={() =>
              onAsk(
                `What are the top 2 blind spots or common mistakes to watch out for on ${contextLabel} based on our saved plan?`
              )
            }
            className="rounded-full border border-line bg-surface/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
          >
            Check blind spots
          </button>
        </div>
      </div>

      {/* Scrollable Answers Body (with bottom clearance for Dev Dock) */}
      <div className="scroll-thin flex-1 space-y-3 overflow-y-auto p-4 pb-16">
        {errorMessage && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            {errorMessage}
          </div>
        )}

        {isAsking && (
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-white p-4 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
            <span>Checking your saved plan…</span>
          </div>
        )}

        {turns.length === 0 && !isAsking ? (
          <div className="rounded-2xl border border-line bg-white p-4 text-xs leading-relaxed text-slate-500">
            Type any question above or tap a quick chip while you work on{' '}
            <strong className="font-medium text-slate-800">
              {contextLabel}
            </strong>{' '}
            on the left.
          </div>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              className="space-y-2.5 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
            >
              <div className="text-xs font-medium text-slate-500">
                {turn.question}
              </div>

              {renderCleanAnswerBlocks(turn.answerMarkdown)}

              {turn.suggestedFollowUps.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {turn.suggestedFollowUps.slice(0, 2).map((fu) => (
                    <button
                      key={fu}
                      type="button"
                      disabled={isAsking}
                      onClick={() => onAsk(fu)}
                      className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-white hover:text-emerald-900"
                    >
                      {fu}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-line pt-2 text-[11px] text-slate-400">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleCopy(turn.answerMarkdown, turn.id)}
                    className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedId === turn.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  {!isVaultReadonly && (
                    <button
                      type="button"
                      onClick={() => handlePark(turn)}
                      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-emerald-800"
                    >
                      {parkedId === turn.id ? (
                        <>
                          <Check className="h-3 w-3 text-amber-700" />
                          <span className="text-amber-800">Parked</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3 w-3" />
                          <span>Park follow-up</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullAskView(turn.question);
                  }}
                  className="inline-flex items-center gap-0.5 font-medium text-emerald-800 hover:underline"
                >
                  <span>Full chat</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
