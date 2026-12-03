'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import type { ModuleCode } from '@/lib/entitlements';
import type { BmcBlockKey } from '@/db/schema';
import {
  getBmcBoardByShareTokenAction,
  listOrEnsurePlanBmcBoardsAction,
  type BmcBoardRoomSnapshot,
  type BmcBoardSummaryItem,
} from '@/app/actions/bmc';
import {
  BMC_BLOCKS_META,
  BMC_EIGHT_COLOURS,
} from '@/components/focus-canvas/focus-team-canvas-view';

const MODULE_RELEVANT_BLOCKS: Partial<Record<ModuleCode, BmcBlockKey[]>> = {
  MOD_A_IDEATION: ['segments', 'value', 'revenue'],
  MOD_B_MARKET: ['segments', 'value', 'channels'],
  MOD_C_SURVEYS_FEEDBACK: ['segments', 'value'],
  MOD_D_PRODUCT_BUILD: ['value', 'channels', 'activities', 'resources'],
  MOD_E_OPERATIONS: ['activities', 'resources', 'partners', 'costs'],
  MOD_F_COFOUNDER_TEAM: ['resources', 'activities'],
  MOD_G_LAUNCHPAD: ['partners', 'resources'],
  MOD_H_REVENUE: ['revenue', 'costs', 'segments'],
  MOD_I_MARKETING: ['channels', 'relationships', 'segments'],
  MOD_J_FINANCE: ['costs', 'revenue', 'resources'],
  MOD_K_GRANTS_FUNDING: ['resources', 'activities', 'revenue'],
  MOD_L_BUSINESS_PLAN: [
    'segments',
    'value',
    'channels',
    'revenue',
    'costs',
  ],
};

export interface FocusBmcReferencePanelProps {
  isOpen: boolean;
  planId: string;
  activeModuleCode?: ModuleCode | null;
  onOpenFullCanvas: () => void;
  onClose: () => void;
}

export function FocusBmcReferencePanel({
  isOpen,
  planId,
  activeModuleCode,
  onOpenFullCanvas,
  onClose,
}: FocusBmcReferencePanelProps) {
  const [loading, setLoading] = useState<boolean>(false);
  const [boards, setBoards] = useState<BmcBoardSummaryItem[]>([]);
  const [snapshot, setSnapshot] = useState<BmcBoardRoomSnapshot | null>(null);
  const [subTab, setSubTab] = useState<'notes' | 'brief'>('notes');

  useEffect(() => {
    if (!isOpen || !planId) return;
    let cancelled = false;
    async function loadRef() {
      setLoading(true);
      const res = await listOrEnsurePlanBmcBoardsAction(planId);
      if (cancelled) return;
      if (res.isLocalPreview) {
        try {
          const raw = localStorage.getItem(`spf_local_bmc_${planId}`);
          if (raw) {
            setSnapshot(JSON.parse(raw) as BmcBoardRoomSnapshot);
          }
        } catch {
          // Ignore
        }
        setLoading(false);
        return;
      }
      if (res.ok) {
        setBoards(res.boards);
        if (res.activeBoardSnapshot) {
          setSnapshot(res.activeBoardSnapshot);
          if (res.activeBoardSnapshot.board.summaryJson) {
            setSubTab('brief');
          }
        }
      }
      setLoading(false);
    }
    void loadRef();
    return () => {
      cancelled = true;
    };
  }, [isOpen, planId]);

  if (!isOpen) return null;

  const highlightedBlocks = new Set<BmcBlockKey>(
    (activeModuleCode && MODULE_RELEVANT_BLOCKS[activeModuleCode]) || []
  );

  const orderedBlocks = (Object.keys(BMC_BLOCKS_META) as BmcBlockKey[]).sort(
    (a, b) =>
      Number(highlightedBlocks.has(b)) - Number(highlightedBlocks.has(a))
  );

  return (
    <aside
      aria-label="Team Canvas Reference"
      className="no-print fixed inset-x-3 bottom-12 top-20 z-40 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl print:hidden lg:static lg:inset-auto lg:z-auto lg:h-full lg:w-[380px] lg:shrink-0 lg:rounded-none lg:border-y-0 lg:border-l lg:border-r-0 lg:bg-surface/40 lg:shadow-none"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-white px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
            <h3 className="truncate text-xs font-semibold text-slate-900">
              Team Canvas Reference
            </h3>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            Read-only sandbox · Zero model side-effects
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenFullCanvas}
            title="Open full Team Canvas board"
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white"
          >
            <span>Full board</span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Close Team Canvas Reference"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-surface hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Board Switcher + Sub-Tabs */}
      <div className="shrink-0 space-y-2.5 border-b border-line bg-white px-4 py-3">
        {boards.length > 1 && snapshot && (
          <select
            value={snapshot.board.shareToken}
            onChange={async (e) => {
              const token = e.target.value;
              setLoading(true);
              const res = await getBmcBoardByShareTokenAction(token);
              if (res.ok && res.snapshot) setSnapshot(res.snapshot);
              setLoading(false);
            }}
            className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.shareToken}>
                {b.title}
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-2 rounded-xl border border-line bg-surface p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`rounded-lg py-1 font-semibold transition ${
              subTab === 'notes'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Sticky Notes ({snapshot?.notes.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('brief')}
            className={`rounded-lg py-1 font-semibold transition ${
              subTab === 'brief'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Synthesized Brief
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 scroll-thin">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-400">
            <RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin text-emerald-700" />
            Loading board...
          </div>
        ) : !snapshot || snapshot.notes.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-5 text-center space-y-2">
            <p className="text-xs font-medium text-slate-800">
              No sticky notes on this board yet.
            </p>
            <p className="text-[11px] text-slate-500">
              Open Team Canvas to brainstorm across the 9 blocks with your
              co-founders or classmates.
            </p>
            <button
              type="button"
              onClick={onOpenFullCanvas}
              className="mt-1 rounded-xl bg-[#2F6846] px-3.5 py-2 text-xs font-semibold text-white"
            >
              Open Team Canvas →
            </button>
          </div>
        ) : subTab === 'brief' ? (
          snapshot.board.summaryJson ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-line bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                <div className="mb-1 font-semibold text-slate-500">
                  Concept summary
                </div>
                {snapshot.board.summaryJson.conceptSummary}
              </div>

              {snapshot.board.summaryJson.consensusBets.length > 0 && (
                <div className="rounded-xl border border-line bg-white p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    Top-voted bets
                  </div>
                  {snapshot.board.summaryJson.consensusBets.map((b, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-surface p-2.5 text-xs text-slate-700"
                    >
                      <span className="font-semibold text-slate-900">
                        {b.blockTitle}:
                      </span>{' '}
                      {b.text}{' '}
                      <span className="num text-[11px] text-emerald-800 font-semibold">
                        (👍 {b.votesCount})
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {snapshot.board.summaryJson.blindSpots.length > 0 && (
                <div className="rounded-xl border border-line bg-white p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900">
                    Things to consider
                  </div>
                  {snapshot.board.summaryJson.blindSpots.map((bs, i) => (
                    <p key={i} className="text-xs text-slate-600 leading-relaxed">
                      • {bs}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-white p-5 text-center space-y-2">
              <p className="text-xs text-slate-600">
                Brief not synthesized yet. Open the full board and click{' '}
                <strong>Save &amp; Synthesize Brief</strong>.
              </p>
            </div>
          )
        ) : (
          orderedBlocks.map((blk) => {
            const notes = snapshot.notes.filter((n) => n.blockKey === blk);
            if (notes.length === 0) return null;
            const isRel = highlightedBlocks.has(blk);
            return (
              <div
                key={blk}
                className={`rounded-xl border p-3 space-y-2 ${
                  isRel
                    ? 'border-emerald-300 bg-white'
                    : 'border-line bg-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    {BMC_BLOCKS_META[blk].title}
                  </span>
                  {isRel && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Relevant here
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {notes.map((n) => {
                    if (n.isMentorNote) {
                      return (
                        <div
                          key={n.id}
                          className="rounded-lg border-l-4 border-[#52AD78] bg-[#0B1120] p-2.5 text-xs text-slate-100"
                        >
                          <div className="text-[10px] font-semibold text-[#6EE7B7]">
                            🎓 {n.authorName}
                          </div>
                          <div className="mt-0.5">{n.content}</div>
                        </div>
                      );
                    }
                    const col =
                      BMC_EIGHT_COLOURS.find((c) => c.key === n.colourKey) ||
                      BMC_EIGHT_COLOURS[0];
                    return (
                      <div
                        key={n.id}
                        className={`rounded-lg border p-2 text-xs text-slate-900 ${col.bgClass} ${col.borderClass}`}
                      >
                        <div>{n.content}</div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-600">
                          <span className="font-semibold">{n.authorName}</span>
                          <span className="num inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-0.5">
                              <ThumbsUp className="h-2.5 w-2.5" /> {n.votesCount}
                            </span>
                            {(n.downvotesCount || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-rose-700">
                                <ThumbsDown className="h-2.5 w-2.5" />{' '}
                                {n.downvotesCount}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
