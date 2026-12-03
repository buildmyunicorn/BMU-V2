'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import type { GrantDirectoryRecord } from '@/app/actions/admin-grants';
import type { RegionalEdition } from '@/components/marketing/marketing-layout-nav';

interface GrantsDirectoryClientProps {
  initialGrants: GrantDirectoryRecord[];
}

const TYPE_LABELS: Record<string, string> = {
  GRANT: 'Grant',
  VOUCHER: 'Voucher',
  EQUITY_MATCH: 'Equity match',
  TAX_RELIEF: 'Tax relief',
  R_AND_D_CREDIT: 'R&D credit',
  STARTUP_LOAN: 'Loan',
};

function formatFundingType(type: string) {
  return (
    TYPE_LABELS[type] ||
    type
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

export function GrantsDirectoryClient({
  initialGrants,
}: GrantsDirectoryClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<'ALL' | 'IE' | 'GB'>('ALL');
  const [fundingTypeFilter, setFundingTypeFilter] = useState<string>('ALL');

  // Only surface IE & GB schemes whose detail routes are supported
  const supportedGrants = useMemo(
    () =>
      initialGrants.filter(
        (g) => g.countryCode === 'IE' || g.countryCode === 'GB'
      ),
    [initialGrants]
  );

  // Sync URL hash (#IE / #UK) and top-nav edition switcher events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyHash = () => {
      const hash = window.location.hash.replace('#', '').toUpperCase();
      if (hash === 'IE') setCountryFilter('IE');
      else if (hash === 'UK' || hash === 'GB') setCountryFilter('GB');
    };

    const handleEditionChange = (e: Event) => {
      const custom = e as CustomEvent<RegionalEdition>;
      if (custom.detail === 'IE') setCountryFilter('IE');
      else if (custom.detail === 'UK') setCountryFilter('GB');
      else setCountryFilter('ALL');
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    window.addEventListener('spf:edition-change', handleEditionChange);

    return () => {
      window.removeEventListener('hashchange', applyHash);
      window.removeEventListener('spf:edition-change', handleEditionChange);
    };
  }, []);

  const handleSetCountry = (cc: 'ALL' | 'IE' | 'GB') => {
    setCountryFilter(cc);
    if (typeof window !== 'undefined') {
      const hash = cc === 'ALL' ? '' : cc === 'GB' ? '#UK' : '#IE';
      window.history.replaceState(null, '', `${window.location.pathname}${hash}`);
    }
  };

  const uniqueTypes = useMemo(() => {
    const types = new Set<string>();
    supportedGrants.forEach((g) => {
      if (g.fundingType) types.add(g.fundingType);
    });
    return Array.from(types);
  }, [supportedGrants]);

  const filteredGrants = useMemo(() => {
    return supportedGrants.filter((grant) => {
      const matchesCountry =
        countryFilter === 'ALL' || grant.countryCode === countryFilter;
      const matchesType =
        fundingTypeFilter === 'ALL' || grant.fundingType === fundingTypeFilter;
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        grant.grantName.toLowerCase().includes(query) ||
        grant.providerAgency.toLowerCase().includes(query) ||
        (grant.summary && grant.summary.toLowerCase().includes(query)) ||
        grant.slug.toLowerCase().includes(query);
      return matchesCountry && matchesType && matchesSearch;
    });
  }, [supportedGrants, countryFilter, fundingTypeFilter, searchQuery]);

  const ieCount = supportedGrants.filter((g) => g.countryCode === 'IE').length;
  const gbCount = supportedGrants.filter((g) => g.countryCode === 'GB').length;

  return (
    <div>
      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full items-center rounded-xl bg-[#F6F7F6] p-1 sm:w-auto">
          {(
            [
              ['ALL', 'All', supportedGrants.length],
              ['IE', 'Ireland', ieCount],
              ['GB', 'UK', gbCount],
            ] as ['ALL' | 'IE' | 'GB', string, number][]
          ).map(([key, label, count]) => {
            const active = countryFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSetCountry(key)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm transition sm:flex-none ${
                  active
                    ? 'bg-white font-medium text-slate-900 shadow-[0_0_0_1px_#E8EAE8]'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{label}</span>
                <span className="fc-num text-xs text-slate-400">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex items-center gap-2 rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 focus-within:border-emerald-700 sm:w-72">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search LEO, SEIS, vouchers…"
              className="w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm"
            />
          </label>

          <select
            value={fundingTypeFilter}
            onChange={(e) => setFundingTypeFilter(e.target.value)}
            aria-label="Filter by funding type"
            className="rounded-xl border border-[#E8EAE8] bg-white px-3.5 py-2.5 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-sm"
          >
            <option value="ALL">All types</option>
            {uniqueTypes.map((type) => (
              <option key={type} value={type}>
                {formatFundingType(type)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
        <div className="hidden grid-cols-[2.2fr_0.9fr_1.3fr_0.9fr_20px] gap-x-6 border-b border-[#E8EAE8] bg-[#F6F7F6] px-6 py-3 text-xs text-slate-500 lg:grid">
          <span>Scheme</span>
          <span>Type</span>
          <span>Maximum</span>
          <span>Decision</span>
          <span />
        </div>

        {filteredGrants.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="text-[15px] font-medium text-slate-900">
              No schemes match.
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                handleSetCountry('ALL');
                setFundingTypeFilter('ALL');
              }}
              className="mt-3 text-sm font-medium text-emerald-800 hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          filteredGrants.map((grant, idx) => {
            const countrySegment = grant.countryCode.toLowerCase();
            const regionCode = grant.countryCode === 'GB' ? 'UK' : grant.countryCode;
            const detailHref = `/grants/${countrySegment}/${grant.slug}`;

            return (
              <Link
                key={grant.id || grant.slug}
                href={detailHref}
                className={`group grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 px-5 py-5 transition hover:bg-[#F6F7F6] sm:px-6 lg:grid-cols-[2.2fr_0.9fr_1.3fr_0.9fr_20px] lg:items-center ${
                  idx > 0 ? 'border-t border-[#E8EAE8]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="fc-num text-[11px] text-slate-400">
                      {regionCode}
                    </span>
                    <span className="truncate text-[15px] font-medium text-slate-900 group-hover:text-emerald-800">
                      {grant.grantName}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-sm text-slate-500">
                    {grant.providerAgency}
                    {grant.summary ? ` · ${grant.summary}` : ''}
                  </div>
                </div>

                <div className="text-sm text-slate-600">
                  {formatFundingType(grant.fundingType)}
                </div>

                <div className="fc-num col-span-2 text-sm text-slate-900 lg:col-span-1">
                  {grant.maxAmountFormatted}
                </div>

                <div className="hidden text-sm text-slate-500 lg:block">
                  {grant.turnaroundLabel?.replace(/ Evaluation Turnaround| Turnaround/gi, '') ||
                    '4–6 weeks'}
                </div>

                <ArrowRight className="hidden h-4 w-4 text-slate-300 transition group-hover:text-slate-900 lg:block" />
              </Link>
            );
          })
        )}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Showing <span className="fc-num">{filteredGrants.length}</span> · Amounts
        are scheme maximums. Always confirm with the official programme before
        applying.
      </p>
    </div>
  );
}
