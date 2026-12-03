import React from 'react';
import Link from 'next/link';
import { getShootoutBoardByShareTokenAction } from '@/app/actions/shootout';
import { FocusIdeaShootoutView } from '@/components/focus-canvas/focus-idea-shootout-view';

export const dynamic = 'force-dynamic';

export default async function PublicSharedIdeaShootoutPage({
  params,
}: {
  params: Promise<{ shareToken: string }>;
}) {
  const { shareToken } = await params;
  const res = await getShootoutBoardByShareTokenAction(shareToken);

  if (!res.ok || !res.snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6 text-slate-900">
        <div className="w-full max-w-md space-y-3 rounded-2xl border border-line bg-white p-7 text-center shadow-xs">
          <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            Shootout Link Unavailable
          </span>
          <h1 className="text-lg font-semibold text-slate-900">
            Idea Shootout Not Found
          </h1>
          <p className="text-xs leading-relaxed text-slate-500">
            {res.error ||
              'This shared Idea Shootout link may have been reset or deleted by the owner.'}
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Go to Startup Preflight
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <FocusIdeaShootoutView
      variant="standalone"
      initialSnapshot={res.snapshot}
      initialShareToken={shareToken}
    />
  );
}
