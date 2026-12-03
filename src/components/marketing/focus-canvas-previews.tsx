'use client';

import React, { useId, useState } from 'react';
import {
  Check,
  HelpCircle,
  Lightbulb,
  FileCheck2,
  GitCompare,
  ArrowRight,
  QrCode,
  ThumbsUp,
  AlertCircle,
} from 'lucide-react';
import type { LandingEdition } from '@/components/marketing/editorial-kit';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function FocusModuleTopbar({
  title,
  steps,
  current,
}: {
  title: string;
  steps: string[];
  current: number;
}) {
  return (
    <div className="flex h-12 items-center justify-between gap-4 border-b border-[#E8EAE8] bg-white px-5">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-semibold text-slate-900">{title}</span>
        <span className="hidden text-slate-400 sm:inline">Kiln &amp; Co.</span>
      </div>
      <div className="flex items-center gap-1 overflow-hidden">
        {steps.map((step, idx) => (
          <span
            key={step}
            className={`items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${
              idx === current
                ? 'flex bg-slate-900 font-medium text-white'
                : idx < current
                  ? 'flex text-emerald-700'
                  : 'hidden text-slate-400 md:flex'
            }`}
          >
            {idx < current && <Check className="h-3 w-3" />}
            {step}
          </span>
        ))}
      </div>
    </div>
  );
}

export function FocusBreakevenPreview({
  edition = 'IE',
  stacked = false,
  showTopbar = true,
}: {
  edition?: LandingEdition;
  stacked?: boolean;
  showTopbar?: boolean;
}) {
  const clipPrefix = useId().replace(/:/g, '');
  const [price, setPrice] = useState(38.5);

  const symbol = edition === 'UK' ? '£' : edition === 'GLOBAL' ? '$' : '€';
  const cost = 11.2;
  const sessions = 48;
  const fixed = 6840;

  const margin = Math.max(0.01, price - cost);
  const need = fixed / margin;
  const growth = sessions * 0.35;
  const be = Math.ceil(need / growth);

  const beDate = (() => {
    if (be > 36) return 'Try a higher price';
    const d = new Date(2027, be - 1, 1);
    return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  })();

  // Chart geometry
  const W = 520;
  const H = 220;
  const L = 6;
  const R = 6;
  const T = 10;
  const B = 26;
  const N = 24;

  const cust = (m: number) => Math.min(growth * m, need * 1.6);
  const rev = (m: number) => cust(m) * price;
  const out = (m: number) => fixed + cust(m) * cost;
  const maxY = Math.max(rev(N), out(N), fixed * 2.2) * 1.08;

  const x = (m: number) => L + ((m - 1) / (N - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);
  const pts = (fn: (m: number) => number) =>
    Array.from({ length: N }, (_, i) => `${x(i + 1).toFixed(1)},${y(fn(i + 1)).toFixed(1)}`);

  const revPts = pts(rev);
  const outPts = pts(out);
  const areaPath = `M${revPts.join(' L')} L${[...outPts].reverse().join(' L')} Z`;
  const cx = x(Math.min(need / growth, N + 1));
  const by = y(fixed + need * cost);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
      {showTopbar && (
        <FocusModuleTopbar
          title="Pricing"
          steps={['Prices', 'Sales', 'Breakeven', 'What-if']}
          current={2}
        />
      )}
      <div className={`grid ${stacked ? '' : 'sm:grid-cols-2'}`}>
        <div className="p-6 sm:p-7">
          <div className="text-xs text-slate-500">
            Breakeven · <span className="fc-num">1</span> of{' '}
            <span className="fc-num">5</span>
          </div>
          <div className="mt-3 text-lg font-semibold leading-snug tracking-tight text-slate-900 sm:text-xl">
            What does a customer spend on an average visit?
          </div>
          <div className="fc-num mt-6 text-4xl font-semibold tracking-tight text-slate-900">
            <span className="text-slate-300">{symbol}</span>
            <span>{price.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={20}
            max={60}
            step={0.5}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            aria-label="Average customer spend"
            className="fc-range mt-5"
          />
          <div className="fc-num mt-2 flex justify-between text-xs text-slate-400">
            <span>{symbol}20</span>
            <span>{symbol}60</span>
          </div>
          <div className="mt-6 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAE8] px-3 py-1.5 text-slate-600">
              <HelpCircle className="h-3.5 w-3.5" /> Why?
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAE8] px-3 py-1.5 text-slate-600">
              <Lightbulb className="h-3.5 w-3.5" /> Example
            </span>
          </div>
        </div>

        <div
          className={`border-t border-[#E8EAE8] bg-[#F6F7F6] p-6 sm:p-7 ${
            stacked ? '' : 'sm:border-l sm:border-t-0'
          }`}
        >
          <div className="text-xs text-slate-500">You break even in</div>
          <div className="fc-num mt-1 text-3xl font-semibold tracking-tight text-slate-900">
            {be > 36 ? 'Not in 3 yrs' : `Month ${be}`}
          </div>
          <div className="text-xs text-slate-500">{beDate}</div>

          <div className="mt-5 rounded-xl border border-[#E8EAE8] bg-white p-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden="true">
              <defs>
                <clipPath id={`${clipPrefix}-pre`}>
                  <rect x={0} y={0} width={cx} height={H} />
                </clipPath>
                <clipPath id={`${clipPrefix}-post`}>
                  <rect x={cx} y={0} width={W} height={H} />
                </clipPath>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={L}
                  x2={W - R}
                  y1={T + (H - T - B) * f}
                  y2={T + (H - T - B) * f}
                  stroke="#F1F3F1"
                />
              ))}
              <path
                d={areaPath}
                fill="#FEF3C7"
                opacity="0.8"
                clipPath={`url(#${clipPrefix}-pre)`}
              />
              <path
                d={areaPath}
                fill="#D1FAE5"
                opacity="0.85"
                clipPath={`url(#${clipPrefix}-post)`}
              />
              <polyline
                points={outPts.join(' ')}
                fill="none"
                stroke="#94A3B8"
                strokeWidth={2}
              />
              <polyline
                points={revPts.join(' ')}
                fill="none"
                stroke="#047857"
                strokeWidth={2.5}
              />
              {be <= N && (
                <>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={T}
                    y2={H - B}
                    stroke="#0F172A"
                    strokeDasharray="3 3"
                    opacity="0.7"
                  />
                  <circle
                    cx={cx}
                    cy={by}
                    r={5}
                    fill="#FFFFFF"
                    stroke="#0F172A"
                    strokeWidth={2}
                  />
                </>
              )}
              {[1, 6, 12, 18, 24].map((m) => (
                <text
                  key={m}
                  x={x(m)}
                  y={H - 6}
                  fontSize={11}
                  fill="#94A3B8"
                  textAnchor={m === 1 ? 'start' : m === 24 ? 'end' : 'middle'}
                  className="fc-num"
                >
                  M{m}
                </text>
              ))}
            </svg>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white p-3">
              <div className="text-[11px] text-slate-500">Customers / mo</div>
              <div className="fc-num mt-0.5 text-base font-semibold text-slate-900">
                {Math.ceil(need)}
              </div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-[11px] text-slate-500">Kept per sale</div>
              <div className="fc-num mt-0.5 text-base font-semibold text-slate-900">
                {symbol}
                {margin.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FocusSurveyPreview({
  edition = 'IE',
  bare = false,
}: {
  edition?: LandingEdition;
  bare?: boolean;
}) {
  const city =
    edition === 'UK' ? 'Bristol' : edition === 'GLOBAL' ? 'Austin' : 'Galway';

  const bars: [string, number, boolean?][] = [
    ['In the last month', 41, true],
    ['1–3 months ago', 27],
    ['Over 3 months ago', 19],
    ['Never', 13],
  ];

  return (
    <div
      className={`overflow-hidden ${
        bare ? 'bg-white' : 'rounded-2xl border border-[#E8EAE8] bg-white'
      }`}
    >
      {!bare && (
        <FocusModuleTopbar
          title="Surveys"
          steps={['Build', 'Share', 'Results']}
          current={2}
        />
      )}
      <div className="p-6 sm:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <div className="text-xs text-slate-500">Results · {city}</div>
          <div className="text-xs text-slate-500">
            <span className="fc-num font-semibold text-slate-900">37</span>{' '}
            answers
          </div>
        </div>
        <div className="mt-3 text-lg font-semibold leading-snug tracking-tight text-slate-900">
          When did you last pay for a class like this?
        </div>
        <div className="mt-5 space-y-3">
          {bars.map(([label, val, highlight]) => (
            <div key={label}>
              <div className="flex justify-between text-sm">
                <span
                  className={
                    highlight
                      ? 'font-medium text-slate-900'
                      : 'text-slate-600'
                  }
                >
                  {label}
                </span>
                <span className="fc-num text-slate-500">{val}%</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#F6F7F6]">
                <div
                  className={`h-1.5 rounded-full ${
                    highlight ? 'bg-emerald-700' : 'bg-slate-300'
                  }`}
                  style={{ width: `${(val / 41) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-xl bg-[#F6F7F6] p-4">
          <p className="fc-doc text-[15px] leading-relaxed text-slate-800">
            &ldquo;Weekend classes are always booked out. I&rsquo;d go on a
            Tuesday.&rdquo;
          </p>
          <div className="mt-2 text-xs text-slate-500">
            Respondent <span className="fc-num">#12</span> · would book
          </div>
        </div>
      </div>
    </div>
  );
}

export function FocusBusinessPlanPreview({
  edition = 'IE',
  showAudit = true,
  bare = false,
}: {
  edition?: LandingEdition;
  showAudit?: boolean;
  bare?: boolean;
}) {
  const readerTag =
    edition === 'UK'
      ? 'Innovate UK · Q4 of 9'
      : edition === 'GLOBAL'
        ? 'Investor pack · Section 4 of 7'
        : 'LEO · Section 4 of 7';
  const city =
    edition === 'UK' ? 'Bristol' : edition === 'GLOBAL' ? 'Austin' : 'Galway';
  const symbol = edition === 'UK' ? '£' : edition === 'GLOBAL' ? '$' : '€';

  return (
    <div
      className={`overflow-hidden ${
        bare ? 'bg-white' : 'rounded-2xl border border-[#E8EAE8] bg-white'
      }`}
    >
      {!bare && (
        <FocusModuleTopbar
          title="Business plan"
          steps={['Reader', 'Write', 'Audit', 'Export']}
          current={1}
        />
      )}
      <div className="bg-[#F6F7F6] p-4 sm:p-6">
        <div className="mx-auto max-w-[560px] rounded-xl border border-[#E8EAE8] bg-white px-6 py-7 sm:px-9 sm:py-9">
          <div className="flex items-baseline justify-between text-xs text-slate-400">
            <span>{readerTag}</span>
            <span className="fc-num">312 / 500</span>
          </div>
          <h4 className="fc-doc mt-3 text-xl font-semibold text-slate-900">
            Customer evidence
          </h4>
          <div className="fc-doc mt-3 space-y-3 text-[15px] leading-[1.7] text-slate-800">
            <p>
              Between October and November we surveyed{' '}
              <span className="fc-chip">37 people</span> in {city} and held{' '}
              <span className="fc-chip">8 interviews</span>.{' '}
              <span className="fc-chip">29 of 37</span> had no prior link to the
              founder.
            </p>
            <p>
              <span className="fc-chip">68%</span> already pay for craft
              classes, typically <span className="fc-chip">{symbol}35</span> a
              session. The barrier is availability, not price.
            </p>
          </div>
        </div>
        {showAudit && (
          <div className="mx-auto mt-3 flex max-w-[560px] items-center justify-between gap-3 rounded-xl border border-[#E8EAE8] bg-white px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-slate-900">
              <FileCheck2 className="h-4 w-4 text-emerald-700" /> Grant audit
            </span>
            <span className="flex items-center gap-3 text-xs text-slate-500">
              <span>
                <span className="fc-num font-semibold text-slate-900">58%</span>{' '}
                ready
              </span>
              <span className="hidden text-amber-700 sm:inline">
                <span className="fc-num">2</span> numbers to fix
              </span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function FocusCohortBatchPreview() {
  const batch = [
    { name: 'BioPulse Diagnostics', founders: 'L. Murphy · E. Rostova', grant: 'EI PSSF', progress: 92, warn: false },
    { name: 'FleetFlow Logistics', founders: 'C. Ryan · A. Kelly', grant: 'LEO Priming', progress: 74, warn: false },
    { name: 'Verdant Power Tiles', founders: 'M. Vance · T. Sterling', grant: 'Innovate UK', progress: 61, warn: false },
    { name: 'Brogan Woodcraft', founders: 'N. Brogan', grant: 'LEO Feasibility', progress: 28, warn: true },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
      <div className="flex h-12 items-center justify-between border-b border-[#E8EAE8] px-5 text-sm">
        <span className="font-semibold text-slate-900">Batch 2027</span>
        <span className="text-slate-500">
          <span className="fc-num text-slate-900">24</span> startups
        </span>
      </div>
      <div className="grid grid-cols-3 gap-px bg-[#E8EAE8]">
        {[
          ['Avg progress', '78%'],
          ['Grant-ready', '18 / 24'],
          ['Need attention', '2'],
        ].map(([label, val]) => (
          <div key={label} className="bg-white p-4">
            <div className="text-[11px] text-slate-500">{label}</div>
            <div className="fc-num mt-1 text-lg font-semibold text-slate-900">
              {val}
            </div>
          </div>
        ))}
      </div>
      <div className="divide-y divide-[#E8EAE8] border-t border-[#E8EAE8]">
        {batch.map((item) => (
          <div
            key={item.name}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[1.4fr_1fr_110px]"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">
                {item.name}
              </div>
              <div className="truncate text-xs text-slate-500">
                {item.founders}
              </div>
            </div>
            <div className="hidden text-xs text-slate-500 sm:block">
              {item.grant}
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-16 flex-1 rounded-full bg-[#F6F7F6] sm:w-auto">
                <span
                  className={`block h-1.5 rounded-full ${
                    item.warn ? 'bg-amber-500' : 'bg-emerald-700'
                  }`}
                  style={{ width: `${item.progress}%` }}
                />
              </span>
              <span className="fc-num w-8 text-right text-xs text-slate-500">
                {item.progress}%
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-start gap-3 border-t border-[#E8EAE8] bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Brogan Woodcraft hasn&rsquo;t logged in for 12 days.</span>
      </div>
    </div>
  );
}

export function FocusShootoutPreview() {
  const pitches: [string, number, number[], string][] = [
    ['Kiln & Co. pottery studio', 4.5, [5, 4, 4, 5], 'Aoife'],
    ['Corporate team-day workshops', 3.8, [4, 4, 3, 4], 'Cian'],
    ['Glaze subscription box', 3.3, [3, 4, 3, 3], 'Niamh'],
    ['Pottery wheel rental', 2.5, [2, 2, 3, 3], 'Tom'],
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
      <div className="flex h-12 items-center justify-between border-b border-[#E8EAE8] px-5 text-sm">
        <span className="font-semibold text-slate-900">Idea Shootout</span>
        <span className="flex items-center gap-3 text-slate-500">
          <span>
            <span className="fc-num text-slate-900">4</span> pitches
          </span>
          <span className="hidden sm:inline">Scores revealed</span>
        </span>
      </div>
      <div className="hidden grid-cols-[28px_1fr_repeat(4,44px)_52px] gap-x-3 border-b border-[#E8EAE8] bg-[#F6F7F6] px-5 py-2.5 text-[11px] text-slate-500 sm:grid">
        <span>#</span>
        <span>Idea</span>
        {['Pain', 'Access', 'V1', 'Drive'].map((col) => (
          <span key={col} className="text-center">
            {col}
          </span>
        ))}
        <span className="text-right">Avg</span>
      </div>
      <div className="divide-y divide-[#E8EAE8]">
        {pitches.map(([name, avg, scores, author], idx) => (
          <div
            key={name}
            className={`grid grid-cols-[28px_1fr_52px] items-center gap-x-3 px-5 py-3.5 sm:grid-cols-[28px_1fr_repeat(4,44px)_52px] ${
              idx === 0 ? 'bg-emerald-50/60' : ''
            }`}
          >
            <span
              className={`fc-num text-xs ${
                idx === 0
                  ? 'font-semibold text-emerald-700'
                  : 'text-slate-400'
              }`}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">
                {name}
              </div>
              <div className="text-xs text-slate-500">Pitched by {author}</div>
            </div>
            {scores.map((val, scoreIdx) => (
              <span key={scoreIdx} className="hidden sm:block">
                <span className="mx-auto block h-1.5 w-7 rounded-full bg-[#F6F7F6]">
                  <span
                    className={`block h-1.5 rounded-full ${
                      idx === 0 ? 'bg-emerald-700' : 'bg-slate-300'
                    }`}
                    style={{ width: `${(val / 5) * 100}%` }}
                  />
                </span>
              </span>
            ))}
            <span className="fc-num text-right text-sm font-semibold text-slate-900">
              {avg.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-start gap-3 border-t border-[#E8EAE8] bg-amber-50 px-5 py-3 text-sm text-amber-900">
        <GitCompare className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Aoife and Cian rated <em>Ease of V1</em> on &ldquo;Team-day
          workshops&rdquo; <span className="fc-num">5/5</span> vs{' '}
          <span className="fc-num">2/5</span>.
        </span>
      </div>
      <div className="flex items-center justify-between border-t border-[#E8EAE8] px-5 py-3 text-sm">
        <span className="text-slate-500">
          Winner:{' '}
          <span className="font-medium text-slate-900">Kiln &amp; Co.</span>
        </span>
        <span className="flex items-center gap-1.5 font-medium text-emerald-800">
          Open in Team Canvas <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

const SEAT_COLORS = [
  'bg-amber-100',
  'bg-emerald-100',
  'bg-sky-100',
  'bg-rose-100',
  'bg-lime-100',
  'bg-orange-100',
  'bg-teal-100',
  'bg-slate-200',
];

function StickyNote({
  text,
  seat,
  votes = 0,
}: {
  text: string;
  seat: number;
  votes?: number;
}) {
  return (
    <div
      className={`rounded-md ${SEAT_COLORS[seat]} px-2 py-1.5 text-[11px] leading-snug text-slate-800`}
    >
      {text}
      {votes > 0 && (
        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
          <ThumbsUp className="h-2.5 w-2.5" />
          <span className="fc-num">{votes}</span>
        </div>
      )}
    </div>
  );
}

function CanvasBlock({
  title,
  children,
  className = '',
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 bg-white p-2.5 ${className}`}>
      <div className="mb-0.5 text-[10px] font-medium text-slate-500">
        {title}
      </div>
      {children}
    </div>
  );
}

export function FocusTeamCanvasPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8EAE8] bg-white">
      <div className="flex h-12 items-center justify-between gap-3 border-b border-[#E8EAE8] px-4 text-sm">
        <div className="flex items-center gap-1 rounded-lg bg-[#F6F7F6] p-0.5 text-xs">
          <span className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-900 shadow-[0_0_0_1px_#E8EAE8]">
            Board
          </span>
          <span className="px-2.5 py-1 text-slate-500">Brief</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-1.5">
            {SEAT_COLORS.slice(0, 5).map((color, idx) => (
              <span
                key={idx}
                className={`h-6 w-6 rounded-full border-2 border-white ${color}`}
              />
            ))}
            <span className="fc-num flex h-6 items-center pl-2.5 text-xs text-slate-500">
              5/8
            </span>
          </div>
          <span className="flex items-center gap-1.5 rounded-lg border border-[#E8EAE8] px-2.5 py-1 text-xs text-slate-700">
            <QrCode className="h-3.5 w-3.5" /> Share
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[620px] grid-cols-10 gap-px bg-[#E8EAE8]">
          <div className="col-span-2 row-span-2 grid bg-white">
            <CanvasBlock title="Key partners" className="h-full">
              <StickyNote text="Potclays supplier" seat={2} />
              <StickyNote text="Galway Arts Centre" seat={4} />
            </CanvasBlock>
          </div>
          <div className="col-span-2 bg-white">
            <CanvasBlock title="Key activities">
              <StickyNote text="Weekly throw classes" seat={0} votes={3} />
            </CanvasBlock>
          </div>
          <div className="col-span-2 row-span-2 grid bg-white">
            <CanvasBlock title="Value proposition" className="h-full">
              <StickyNote
                text="Weeknight classes when weekends are booked out"
                seat={1}
                votes={5}
              />
              <StickyNote
                text="Take home a finished piece"
                seat={3}
                votes={2}
              />
            </CanvasBlock>
          </div>
          <div className="col-span-2 bg-white">
            <CanvasBlock title="Relationships">
              <StickyNote text="Members’ studio nights" seat={5} />
            </CanvasBlock>
          </div>
          <div className="col-span-2 row-span-2 grid bg-white">
            <CanvasBlock title="Customer segments" className="h-full">
              <StickyNote text="Young professionals 25–40" seat={0} votes={4} />
              <StickyNote text="Corporate teams" seat={2} />
            </CanvasBlock>
          </div>
          <div className="col-span-2 bg-white">
            <CanvasBlock title="Key resources">
              <StickyNote text="8 wheels + kiln" seat={3} />
            </CanvasBlock>
          </div>
          <div className="col-span-2 bg-white">
            <CanvasBlock title="Channels">
              <StickyNote text="Instagram + Eventbrite" seat={1} />
            </CanvasBlock>
          </div>
          <div className="col-span-5 bg-white">
            <CanvasBlock title="Cost structure">
              <StickyNote text="Rent €1,650 / mo" seat={4} />
              <StickyNote text="Kiln electricity" seat={0} />
            </CanvasBlock>
          </div>
          <div className="col-span-5 bg-white">
            <CanvasBlock title="Revenue streams">
              <StickyNote text="€38.50 per session" seat={1} votes={3} />
              <StickyNote text="Gift vouchers" seat={5} />
            </CanvasBlock>
          </div>
        </div>
      </div>
    </div>
  );
}
