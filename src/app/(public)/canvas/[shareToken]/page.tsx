import React from 'react';
import Link from 'next/link';
import { getBmcBoardByShareTokenAction } from '@/app/actions/bmc';
import { FocusTeamCanvasView } from '@/components/focus-canvas/focus-team-canvas-view';

export const dynamic = 'force-dynamic';

export default async function PublicSharedBmcCanvasPage({
  params,
}: {
  params: Promise<{ shareToken: string }>;
}) {
  const { shareToken } = await params;
  const result = await getBmcBoardByShareTokenAction(shareToken);

  if (!result.ok || !result.snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-line bg-white p-7 text-center space-y-3 shadow-xs">
          <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            Board Link Unavailable
          </span>
          <h1 className="text-lg font-semibold text-slate-900">
            Team Canvas Not Found
          </h1>
          <p className="text-xs leading-relaxed text-slate-500">
            {result.error ||
              'This shared Team Business Model Canvas link may have expired or been reset by the startup owner.'}
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition"
            >
              Go to Startup Preflight
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <FocusTeamCanvasView
      variant="standalone"
      initialSnapshot={result.snapshot}
      initialShareToken={shareToken}
    />
  );
}
