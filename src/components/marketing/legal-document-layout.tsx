'use client';

import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import {
  MarketingHeader,
  MarketingFooter,
} from '@/components/marketing/marketing-layout-nav';
import {
  FC_CONTAINER,
  EditorialPageHeader,
  EditorialRule,
} from '@/components/marketing/editorial-kit';

export interface LegalSectionItem {
  id: string;
  title: string;
  content: React.ReactNode;
}

export function LegalDocumentLayout({
  title,
  updated,
  intro,
  topSummary,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  topSummary?: React.ReactNode;
  sections: LegalSectionItem[];
}) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || 's1');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      { rootMargin: '-90px 0px -70% 0px' }
    );

    sections.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [sections]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader />

      <main className="flex-1">
        <EditorialPageHeader
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Legal' },
            { label: title },
          ]}
          title={title}
          subtitle={intro}
          aside={
            <div className="flex items-center gap-4 text-sm text-slate-500 print:hidden">
              <span>
                Updated <span className="fc-num text-slate-900">{updated}</span>
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-[#F6F7F6]"
              >
                <Printer className="h-4 w-4 text-slate-500" />
                Print
              </button>
            </div>
          }
        />

        <EditorialRule />

        <section
          className={`${FC_CONTAINER} grid gap-12 py-14 lg:grid-cols-[240px_1fr] lg:gap-16`}
        >
          {/* Sticky TOC */}
          <aside className="lg:sticky lg:top-24 lg:self-start print:hidden">
            <div className="text-xs text-slate-400">On this page</div>
            <nav className="mt-4 hidden flex-col border-l border-[#E8EAE8] lg:flex">
              {sections.map((sec, idx) => {
                const isActive = activeId === sec.id;
                return (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className={`-ml-px border-l py-1.5 pl-4 text-sm transition ${
                      isActive
                        ? 'border-slate-900 font-medium text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <span className="fc-num mr-2 text-xs text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {sec.title}
                  </a>
                );
              })}
            </nav>

            <select
              value={activeId}
              onChange={(e) => {
                const target = e.target.value;
                setActiveId(target);
                window.location.hash = target;
              }}
              aria-label="Jump to section"
              className="mt-3 w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-2.5 text-base text-slate-900 outline-none lg:hidden"
            >
              {sections.map((sec, idx) => (
                <option key={sec.id} value={sec.id}>
                  {String(idx + 1).padStart(2, '0')} · {sec.title}
                </option>
              ))}
            </select>
          </aside>

          {/* Prose Content */}
          <article className="max-w-[680px] text-[15px] leading-[1.75] text-slate-700 [&_a]:text-emerald-800 [&_a]:underline [&_a]:decoration-emerald-200 [&_a]:underline-offset-4 hover:[&_a]:decoration-emerald-800 [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
            {topSummary}

            {sections.map((sec, idx) => (
              <section
                key={sec.id}
                id={sec.id}
                className={`scroll-mt-24 ${idx > 0 ? 'mt-12' : ''}`}
              >
                <h2 className="text-[18px] font-semibold tracking-tight text-slate-900">
                  <span className="fc-num mr-3 text-sm font-medium text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {sec.title}
                </h2>
                <div className="mt-3">{sec.content}</div>
              </section>
            ))}
          </article>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
