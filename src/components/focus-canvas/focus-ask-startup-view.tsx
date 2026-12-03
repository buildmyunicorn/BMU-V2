'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type { ActiveStartupPlan } from '@/lib/auth/session-store';
import type { ModuleCode } from '@/lib/entitlements';
import {
  askStartupPlanAction,
  type AskStartupAnswer,
  type AskStartupPersona,
} from '@/app/actions/ask-startup';

export interface FocusAskStartupViewProps {
  plan: ActiveStartupPlan;
  founderName?: string;
  initialPrompt?: string;
  isVaultReadonly?: boolean;
  onNavigateToModule: (moduleCode: ModuleCode, targetStep?: number) => void;
  onOpenMasterDocument?: () => void;
  onOpenBusinessPlanStudio?: () => void;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  persona?: AskStartupPersona;
  answer?: AskStartupAnswer;
}

const LENSES: Array<{
  id: AskStartupPersona;
  label: string;
  hint: string;
}> = [
  {
    id: 'EXECUTIVE_COFOUNDER',
    label: 'Co-Founder',
    hint: 'Warm, constructive feedback & blind-spot coaching grounded in your Master Document.',
  },
  {
    id: 'ELEVATOR_PITCH',
    label: 'Plain Pitch',
    hint: 'Crisp, everyday jargon-free copy ready for customers, partners, or websites.',
  },
  {
    id: 'GRANT_ASSESSOR',
    label: 'Grant Officer',
    hint: 'Evaluates your plan through an IE LEO / Enterprise Ireland / UK Innovate lens.',
  },
  {
    id: 'BANK_LENDER',
    label: 'Bank Lender',
    hint: 'Focuses on cashflow resilience, working capital, and repayment safety.',
  },
  {
    id: 'INVESTOR_DUE_DILIGENCE',
    label: 'Investor DD',
    hint: 'Metrics-driven view covering margins, breakeven, moat, and market size.',
  },
];

const STARTERS_BY_LENS: Record<AskStartupPersona, string[]> = {
  EXECUTIVE_COFOUNDER: [
    'What are the top 3 blind spots or missing gaps in my Master Document?',
    'Is my Phase 1 scope realistic for my target launch window?',
    'Summarize everything we have validated with customers so far.',
  ],
  ELEVATOR_PITCH: [
    'Describe my startup in 150 words cleanly and compellingly.',
    'Write a 4-sentence cold outreach email to my beachhead customer.',
    'Give me a clear homepage headline and subheadline for my product.',
  ],
  GRANT_ASSESSOR: [
    'What would a grant assessor challenge first in my current plan?',
    'Are my work packages, budgets, and supplier quotes grant-ready?',
    'Check my export potential and non-displacement positioning.',
  ],
  BANK_LENDER: [
    'What is our upfront build cost, monthly burn, and breakeven volume?',
    'What is our projected funding gap and how will capital be deployed?',
    'List the exact capital items we need to fund before launch.',
  ],
  INVESTOR_DUE_DILIGENCE: [
    'Audit my unit economics, channel margins, and breakeven assumptions.',
    'Who is our beachhead customer and what is our defensible edge?',
    'Summarize our survey responses, waitlist leads, and interview traction.',
  ],
};

const VALID_MODULE_CODES = new Set<ModuleCode>([
  'MOD_A_IDEATION',
  'MOD_B_MARKET',
  'MOD_C_SURVEYS_FEEDBACK',
  'MOD_D_PRODUCT_BUILD',
  'MOD_E_OPERATIONS',
  'MOD_F_COFOUNDER_TEAM',
  'MOD_G_LAUNCHPAD',
  'MOD_H_REVENUE',
  'MOD_I_MARKETING',
  'MOD_J_FINANCE',
  'MOD_K_GRANTS_FUNDING',
  'MOD_L_BUSINESS_PLAN',
]);

function inferModuleFromGapText(gapText: string): ModuleCode | null {
  const g = gapText.toLowerCase();
  if (/module a|concept|idea|brain dump/.test(g)) return 'MOD_A_IDEATION';
  if (/module b|market|competitor|tam|sam|som|beachhead/.test(g)) return 'MOD_B_MARKET';
  if (/module c|survey|waitlist|interview|validation/.test(g)) return 'MOD_C_SURVEYS_FEEDBACK';
  if (/module d|product|scope|work package|build or buy|channel/.test(g)) return 'MOD_D_PRODUCT_BUILD';
  if (/module e|operation|premises|risk|insurance|equipment/.test(g)) return 'MOD_E_OPERATIONS';
  if (/module f|team|founder|survival|equity|hiring/.test(g)) return 'MOD_F_COFOUNDER_TEAM';
  if (/module g|launchpad|incorporat|bank account|domain/.test(g)) return 'MOD_G_LAUNCHPAD';
  if (/module h|pricing|revenue|breakeven|margin/.test(g)) return 'MOD_H_REVENUE';
  if (/module i|marketing|cac|ltv|first 10/.test(g)) return 'MOD_I_MARKETING';
  if (/module j|financ|cashflow|overhead|runway/.test(g)) return 'MOD_J_FINANCE';
  if (/module k|grant|loan|tax relief|seis|eis/.test(g)) return 'MOD_K_GRANTS_FUNDING';
  if (/module l|business plan|compiler/.test(g)) return 'MOD_L_BUSINESS_PLAN';
  return null;
}

function FormattedProse({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  const renderInline = (str: string) =>
    str.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-800">
      {blocks.map((block, idx) => {
        const lines = block.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length === 0) return null;

        // If a block starts with a ### heading AND has body lines underneath, render both!
        if (lines[0].trim().startsWith('### ')) {
          const headingText = lines[0].trim().slice(4);
          const restLines = lines.slice(1);
          const restIsBullets =
            restLines.length > 0 &&
            restLines.every(
              (l) => l.trim().startsWith('- ') || l.trim().startsWith('• ')
            );
          return (
            <div key={idx} className="space-y-1.5">
              <h4 className="pt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {headingText}
              </h4>
              {restLines.length > 0 ? (
                restIsBullets ? (
                  <ul className="space-y-1.5 pl-4 text-sm text-slate-700">
                    {restLines.map((l, j) => (
                      <li key={j} className="list-disc">
                        {renderInline(l.trim().slice(2))}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="whitespace-pre-line">
                    {renderInline(restLines.join('\n'))}
                  </p>
                )
              ) : null}
            </div>
          );
        }

        const isBulletList = lines.every(
          (l) => l.trim().startsWith('- ') || l.trim().startsWith('• ')
        );
        if (isBulletList) {
          return (
            <ul key={idx} className="space-y-1.5 pl-4 text-sm text-slate-700">
              {lines.map((l, j) => (
                <li key={j} className="list-disc">
                  {renderInline(l.trim().slice(2))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-line">
            {renderInline(block)}
          </p>
        );
      })}
    </div>
  );
}

const PERSONA_STORAGE_KEY = 'spf_ask_startup_persona_v1';

export function FocusAskStartupView({
  plan,
  initialPrompt,
  onNavigateToModule,
  onOpenMasterDocument,
}: FocusAskStartupViewProps) {
  const storageKey = `spf_ask_thread_v2_${plan.id}`;

  const [lens, setLens] = useState<AskStartupPersona>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(PERSONA_STORAGE_KEY);
      if (LENSES.some((l) => l.id === saved)) {
        return saved as AskStartupPersona;
      }
    }
    return 'EXECUTIVE_COFOUNDER';
  });

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatMessageItem[];
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // Ignore malformed cache
      }
    }
    return [];
  });

  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(() => {
    const lastAi = [...messages].reverse().find((m) => m.role === 'assistant');
    return lastAi?.id || null;
  });

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const initialPromptSentRef = useRef(false);

  // Persist thread in sessionStorage per plan so jumping to a module and returning preserves chat
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-24)));
    } catch {
      // Ignore quota errors
    }
  }, [messages, storageKey]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PERSONA_STORAGE_KEY, lens);
    }
  }, [lens]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    if (scrollerRef.current) {
      scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
    }
  }, [messages.length, isLoading]);

  const loadedModules = useMemo<
    Array<{ code: ModuleCode; name: string; synced: boolean; stat: string }>
  >(() => {
    const surveys = plan.moduleCData?.surveys || [];
    const totalResps = surveys.reduce(
      (s, sv) => s + (sv.responses?.length || 0),
      0
    );
    const modDParts = plan.moduleDData?.buildVsBuy?.items?.length || 0;
    const modDWps = plan.moduleDData?.workPackagesAndFlow?.workPackages?.length || 0;
    const modDScope = plan.moduleDData?.scopeFilter?.items?.length || 0;

    return [
      {
        code: 'MOD_A_IDEATION',
        name: 'Idea',
        synced: Boolean(
          plan.conceptCanvas?.coreProblem || plan.brainDumpText?.trim()
        ),
        stat: `${plan.hqCountryCode} · ${plan.baseCurrency}`,
      },
      {
        code: 'MOD_B_MARKET',
        name: 'Market',
        synced: Boolean(
          plan.moduleBData?.beachhead?.beachheadSegment ||
            plan.moduleBData?.competitorsAndStatusQuo?.competitors?.length
        ),
        stat: plan.moduleBData?.beachhead?.beachheadSegment
          ? 'Beachhead set'
          : 'Not started',
      },
      {
        code: 'MOD_C_SURVEYS_FEEDBACK',
        name: 'Surveys',
        synced:
          totalResps > 0 ||
          (plan.moduleCData?.interviewLogs?.length || 0) > 0,
        stat:
          totalResps > 0
            ? `${totalResps} responses`
            : plan.moduleCData?.interviewLogs?.length
              ? `${plan.moduleCData.interviewLogs.length} interviews`
              : 'Not started',
      },
      {
        code: 'MOD_D_PRODUCT_BUILD',
        name: 'Product',
        synced: Boolean(
          modDScope > 0 ||
            modDParts > 0 ||
            plan.moduleDData?.productVehicle?.productTrack
        ),
        stat:
          modDWps > 0
            ? `${modDScope} parts · ${modDWps} WPs`
            : modDScope > 0
              ? `${modDScope} parts scoped`
              : 'Not started',
      },
      {
        code: 'MOD_E_OPERATIONS',
        name: 'Operations',
        synced: Boolean(plan.moduleEData?.lastSavedAt),
        stat: plan.moduleEData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_F_COFOUNDER_TEAM',
        name: 'Team',
        synced: Boolean(plan.moduleFData?.lastSavedAt),
        stat: plan.moduleFData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_G_LAUNCHPAD',
        name: 'Launchpad',
        synced: Boolean(plan.moduleGData?.lastSavedAt),
        stat: plan.moduleGData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_H_REVENUE',
        name: 'Pricing',
        synced: Boolean(plan.moduleHData?.lastSavedAt),
        stat: plan.moduleHData?.lastSavedAt ? 'Modelled' : 'Not started',
      },
      {
        code: 'MOD_I_MARKETING',
        name: 'Marketing',
        synced: Boolean(plan.moduleIData?.lastSavedAt),
        stat: plan.moduleIData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_J_FINANCE',
        name: 'Finance',
        synced: Boolean(plan.moduleJData?.lastSavedAt),
        stat: plan.moduleJData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_K_GRANTS_FUNDING',
        name: 'Grants',
        synced: Boolean(plan.moduleKData?.lastSavedAt),
        stat: plan.moduleKData?.lastSavedAt ? 'Synced' : 'Not started',
      },
      {
        code: 'MOD_L_BUSINESS_PLAN',
        name: 'Plan',
        synced: Boolean(plan.moduleLData?.lastSavedAt),
        stat: plan.moduleLData?.lastSavedAt ? 'Compiled' : 'Not started',
      },
    ];
  }, [plan]);

  const syncedCount = loadedModules.filter((m) => m.synced).length;
  const activeLensObj = LENSES.find((l) => l.id === lens) || LENSES[0];
  const starters = STARTERS_BY_LENS[lens] || STARTERS_BY_LENS.EXECUTIVE_COFOUNDER;

  const assistantMsgs = messages.filter((m) => m.role === 'assistant');
  const selectedMsg =
    assistantMsgs.find((m) => m.id === selectedMsgId) ||
    assistantMsgs[assistantMsgs.length - 1] ||
    null;

  const sendQuestion = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? inputText).trim();
    if (!q || isLoading) return;

    setErrorMsg(null);
    setInputText('');

    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      persona: lens,
    };

    const historyForApi = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const res = await askStartupPlanAction({
        planId: plan.id,
        question: q,
        persona: lens,
        planSnapshot: plan,
        conversationHistory: historyForApi,
      });

      if (res.success && res.answer) {
        const aiMsg: ChatMessageItem = {
          id: res.answer.id || `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer.answerMarkdown,
          persona: res.answer.persona,
          answer: res.answer,
        };
        setMessages((prev) => [...prev, aiMsg]);
        setSelectedMsgId(aiMsg.id);
      } else {
        setErrorMsg(
          res.error || 'Could not generate an answer right now. Please try again.'
        );
      }
    } catch {
      setErrorMsg('Network error contacting Ask My Startup. Please try again.');
    } finally {
      setIsLoading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  useEffect(() => {
    if (
      initialPrompt?.trim() &&
      !initialPromptSentRef.current &&
      messages.length === 0
    ) {
      initialPromptSentRef.current = true;
      void sendQuestion(initialPrompt.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[1fr_360px]">
      {/* LEFT: Clean Multi-Turn Conversation */}
      <div className="flex min-h-0 flex-col bg-white">
        {/* Top Bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-sm font-semibold text-slate-900">
              Ask {plan.title || 'My Startup'}
            </h1>
            <span className="num rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              Master Doc · {syncedCount}/12 synced
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-xl bg-surface p-0.5 text-xs">
              {LENSES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLens(l.id)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    lens === l.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setSelectedMsgId(null);
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-surface"
              >
                <RotateCcw className="h-3 w-3" />
                New chat
              </button>
            ) : null}
          </div>
        </header>

        {/* Subtle Lens Hint Strip */}
        <div className="shrink-0 border-b border-line bg-surface/50 px-6 py-2 text-[11px] text-slate-500">
          <b className="text-slate-700">{activeLensObj.label} lens:</b>{' '}
          {activeLensObj.hint}
        </div>

        {/* Conversation Thread */}
        <div
          ref={scrollerRef}
          className="flex-1 overflow-y-auto px-6 py-7 scroll-thin"
        >
          <div className="mx-auto max-w-[720px] space-y-5">
            {messages.length === 0 ? (
              <div className="py-8">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  Grounded in your Master Document
                </div>
                <h2 className="doc mt-1.5 text-3xl font-semibold tracking-tight text-slate-900">
                  What would you like to ask {plan.title || 'your startup'}?
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Ask for pitch summaries, grant stress-tests, financial checks,
                  or outreach copy. Every answer is based strictly on your saved
                  Master Document and cites the exact source modules on the
                  right.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {starters.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendQuestion(s)}
                      className="rounded-2xl border border-line bg-white p-4 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-600 hover:bg-emerald-50/30 hover:text-emerald-950"
                    >
                      {s} →
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => {
                if (m.role === 'user') {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">
                        {m.text}
                      </div>
                    </div>
                  );
                }

                const isSelected = selectedMsg?.id === m.id;
                const isLatest = idx === messages.length - 1;
                const ans = m.answer;
                const msgLensLabel =
                  LENSES.find((l) => l.id === (ans?.persona || m.persona))
                    ?.label || 'Co-Founder';

                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMsgId(m.id)}
                    className={`cursor-pointer rounded-2xl border p-5 transition ${
                      ans?.isOffTopic
                        ? 'border-amber-200 bg-amber-50/40'
                        : isSelected
                          ? 'border-emerald-300 bg-emerald-50/20 ring-1 ring-emerald-200/70'
                          : 'border-line bg-surface/40 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {ans?.isOffTopic ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Off-topic guard
                          </span>
                        ) : (
                          <>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                              {msgLensLabel}
                            </span>
                            <span className="num rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                              {ans?.citations?.length || 0} sources cited
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopy(m.id, m.text);
                          }}
                          className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-700" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                        {!ans?.isOffTopic ? (
                          <span
                            className={`text-[11px] ${
                              isSelected
                                ? 'font-semibold text-emerald-800'
                                : 'text-slate-400'
                            }`}
                          >
                            {isSelected
                              ? 'Viewing evidence →'
                              : 'Inspect evidence'}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3">
                      <FormattedProse text={m.text} />
                    </div>

                    {isLatest &&
                    ans?.suggestedFollowUps &&
                    ans.suggestedFollowUps.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
                        {ans.suggestedFollowUps.slice(0, 3).map((fu) => (
                          <button
                            key={fu}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void sendQuestion(fu);
                            }}
                            className="rounded-full border border-line bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-emerald-600 hover:text-emerald-900"
                          >
                            {fu}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}

            {isLoading ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/60 px-4 py-3.5 text-xs text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                Checking your Master Document &amp; synced modules…
              </div>
            ) : null}

            {errorMsg ? (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMsg}
              </div>
            ) : null}
          </div>
        </div>

        {/* Pinned Bottom Composer */}
        <div className="shrink-0 border-t border-line bg-white px-6 py-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion();
            }}
            className="mx-auto flex max-w-[720px] gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Ask about ${plan.title || 'your startup'}’s margins, grant readiness, pitch, or scope…`}
              className="flex-1 rounded-2xl border border-line bg-surface/40 px-4 py-3 text-base outline-none focus:border-emerald-700 focus:bg-white sm:text-sm"
            />
            <button
              type="submit"
              disabled={isLoading || !inputText.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>
        </div>
      </div>

      {/* RIGHT: Live Cited Evidence & Gap Inspector Drawer */}
      <aside className="flex min-h-0 flex-col overflow-y-auto border-l border-line bg-surface p-6 scroll-thin">
        {selectedMsg?.answer && !selectedMsg.answer.isOffTopic ? (
          <>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Cited in selected answer
                </span>
                <span className="num rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {selectedMsg.answer.citations.length}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Click any source card to jump straight into that module and
                update your numbers.
              </p>

              {selectedMsg.answer.citations.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-4 text-xs text-slate-500">
                  Based on your Master Document overview.
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {selectedMsg.answer.citations.map((c, idx) => {
                    const modCode = VALID_MODULE_CODES.has(
                      c.moduleCode as ModuleCode
                    )
                      ? (c.moduleCode as ModuleCode)
                      : null;
                    return (
                      <div
                        key={`${c.moduleCode}-${idx}`}
                        className="rounded-2xl border border-line bg-white p-4 transition hover:border-emerald-400"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900">
                              {c.moduleName}
                            </div>
                            {c.stepName ? (
                              <div className="text-[11px] text-slate-400">
                                {c.stepName}
                              </div>
                            ) : null}
                          </div>
                          {modCode ? (
                            <button
                              type="button"
                              onClick={() => onNavigateToModule(modCode)}
                              className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-emerald-800 hover:underline"
                            >
                              Edit
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {c.relevance}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedMsg.answer.detectedGaps.length > 0 ? (
              <div className="mt-6 border-t border-line pt-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Missing from your plan
                </div>
                <div className="mt-3 space-y-2">
                  {selectedMsg.answer.detectedGaps.map((gap, idx) => {
                    const inferredMod = inferModuleFromGapText(gap);
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs"
                      >
                        <p className="leading-relaxed text-amber-950">{gap}</p>
                        {inferredMod ? (
                          <button
                            type="button"
                            onClick={() => onNavigateToModule(inferredMod)}
                            className="mt-2 inline-flex items-center gap-0.5 font-semibold text-amber-900 hover:underline"
                          >
                            Complete in module
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="mt-6 border-t border-line pt-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Try asking ({activeLensObj.label})
              </div>
              <div className="mt-2.5 space-y-1.5">
                {starters.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void sendQuestion(s)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-left text-xs text-slate-700 transition hover:border-emerald-600 hover:text-emerald-950"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Loaded from Master Document
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Every answer reads strictly from your Master Document and these
                synced chapters — never inventing facts.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {loadedModules.map((m) => (
                  <button
                    key={m.code}
                    type="button"
                    onClick={() => onNavigateToModule(m.code)}
                    className={`rounded-xl border border-line bg-white p-3 text-left transition hover:border-emerald-400 ${
                      m.synced ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          m.synced ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      />
                      {m.name}
                    </div>
                    <div className="num mt-0.5 truncate text-[11px] text-slate-500">
                      {m.stat}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {onOpenMasterDocument ? (
              <div className="mt-6 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={onOpenMasterDocument}
                  className="flex w-full items-center justify-between rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-emerald-600 hover:text-emerald-900"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-emerald-700" />
                    Open Master Document
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </>
        )}
      </aside>
    </div>
  );
}
