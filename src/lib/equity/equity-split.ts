/**
 * Equity Split Calculator Engine (public free tool)
 *
 * Pure, deterministic, client-safe. No AI calls, no DB access.
 * Weighted-contribution model: each factor has an importance weight (0–4),
 * each founder gets a raw score per factor (0–10 rating, hours/week, or cash).
 * A founder's equity = Σ(weight × founder share of factor) / Σ(active weights).
 */

export type FactorKind = 'RATING' | 'HOURS' | 'CASH';

export interface EquityFactorDef {
  id: string;
  label: string;
  kind: FactorKind;
  defaultWeight: number;
  hint: string;
}

export const EQUITY_FACTORS: EquityFactorDef[] = [
  {
    id: 'time',
    label: 'Time commitment',
    kind: 'HOURS',
    defaultWeight: 4,
    hint: 'Hours per week each founder will put in over the next 12 months. This is usually the biggest factor.',
  },
  {
    id: 'build',
    label: 'Builds the product',
    kind: 'RATING',
    defaultWeight: 3,
    hint: 'Who writes the code, designs the product, or makes the thing you sell?',
  },
  {
    id: 'sell',
    label: 'Sells & brings in customers',
    kind: 'RATING',
    defaultWeight: 3,
    hint: 'Who will land the first 10 customers, partners, or distributors?',
  },
  {
    id: 'expertise',
    label: 'Industry expertise & network',
    kind: 'RATING',
    defaultWeight: 2,
    hint: 'Years in this industry, contacts, credibility with buyers or grant assessors.',
  },
  {
    id: 'risk',
    label: 'Salary given up / personal risk',
    kind: 'RATING',
    defaultWeight: 2,
    hint: 'Who is leaving a paid job, taking no salary, or putting personal savings at risk?',
  },
  {
    id: 'cash',
    label: 'Cash put in',
    kind: 'CASH',
    defaultWeight: 2,
    hint: 'Money each founder invests now. Large amounts are often better treated as a loan (see notes).',
  },
  {
    id: 'lead',
    label: 'Leads the company (CEO duties)',
    kind: 'RATING',
    defaultWeight: 1,
    hint: 'Fundraising, admin, hiring, being the accountable decision-maker.',
  },
  {
    id: 'idea',
    label: 'Came up with the idea',
    kind: 'RATING',
    defaultWeight: 1,
    hint: 'Ideas matter less than execution. Most advisors weight this low.',
  },
];

export const CUSTOM_FACTOR_ID = 'other';

export const WEIGHT_LABELS: { value: number; label: string }[] = [
  { value: 0, label: 'Ignore' },
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
  { value: 4, label: 'Critical' },
];

export const MAX_FOUNDERS = 5;
export const MIN_FOUNDERS = 2;

export interface EquityFounder {
  id: string;
  name: string;
}

export interface EquityCalculatorState {
  founders: EquityFounder[];
  /** factorId -> weight (0–4) */
  weights: Record<string, number>;
  /** factorId -> founderId -> raw value */
  scores: Record<string, Record<string, number>>;
  customFactorEnabled: boolean;
  customFactorLabel: string;
  region: 'IE' | 'GB' | 'OTHER';
  regionOther: string;
}

export interface FounderResult {
  founderId: string;
  name: string;
  percent: number;
  /** factorId -> percentage points contributed to final equity */
  breakdown: Record<string, number>;
}

export interface EquityInsight {
  tone: 'info' | 'warn' | 'good';
  title: string;
  body: string;
}

export interface EquityResult {
  founders: FounderResult[];
  activeFactorIds: string[];
  isValid: boolean;
  insights: EquityInsight[];
}

export function getAllFactors(state: EquityCalculatorState): EquityFactorDef[] {
  if (!state.customFactorEnabled) return EQUITY_FACTORS;
  return [
    ...EQUITY_FACTORS,
    {
      id: CUSTOM_FACTOR_ID,
      label: state.customFactorLabel.trim() || 'Other contribution',
      kind: 'RATING',
      defaultWeight: 2,
      hint: 'Anything else that matters in your situation, e.g. patents, licences, premises, or a key customer contract.',
    },
  ];
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 9);
}

export function createFounder(name: string, id: string = makeId()): EquityFounder {
  return { id, name };
}

function defaultScore(kind: FactorKind): number {
  if (kind === 'HOURS') return 40;
  if (kind === 'CASH') return 0;
  return 5;
}

export function createDefaultState(): EquityCalculatorState {
  // Deterministic IDs so server and client initial renders match (no hydration mismatch)
  const founders = [createFounder('Founder 1', 'f1'), createFounder('Founder 2', 'f2')];
  const weights: Record<string, number> = {};
  const scores: Record<string, Record<string, number>> = {};
  for (const f of [...EQUITY_FACTORS, { id: CUSTOM_FACTOR_ID, kind: 'RATING' as FactorKind, defaultWeight: 2 }]) {
    weights[f.id] = f.defaultWeight;
    scores[f.id] = {};
    for (const founder of founders) scores[f.id][founder.id] = defaultScore(f.kind);
  }
  return {
    founders,
    weights,
    scores,
    customFactorEnabled: false,
    customFactorLabel: '',
    region: 'IE',
    regionOther: '',
  };
}

export function createExampleState(): EquityCalculatorState {
  const aoife = createFounder('Aoife (product & tech)');
  const ciaran = createFounder('Ciarán (sales)');
  const state = createDefaultState();
  state.founders = [aoife, ciaran];
  const set = (factorId: string, a: number, c: number) => {
    state.scores[factorId] = { [aoife.id]: a, [ciaran.id]: c };
  };
  set('time', 45, 25);
  set('build', 9, 2);
  set('sell', 3, 9);
  set('expertise', 5, 8);
  set('risk', 8, 4);
  set('cash', 5000, 15000);
  set('lead', 6, 5);
  set('idea', 7, 3);
  set(CUSTOM_FACTOR_ID, 5, 5);
  return state;
}

export function addFounder(state: EquityCalculatorState): EquityCalculatorState {
  if (state.founders.length >= MAX_FOUNDERS) return state;
  const founder = createFounder(`Founder ${state.founders.length + 1}`);
  const scores = { ...state.scores };
  for (const f of [...EQUITY_FACTORS, { id: CUSTOM_FACTOR_ID, kind: 'RATING' as FactorKind }]) {
    scores[f.id] = { ...(scores[f.id] || {}), [founder.id]: defaultScore(f.kind) };
  }
  return { ...state, founders: [...state.founders, founder], scores };
}

export function removeFounder(state: EquityCalculatorState, founderId: string): EquityCalculatorState {
  if (state.founders.length <= MIN_FOUNDERS) return state;
  const scores: Record<string, Record<string, number>> = {};
  for (const [factorId, byFounder] of Object.entries(state.scores)) {
    const next = { ...byFounder };
    delete next[founderId];
    scores[factorId] = next;
  }
  return { ...state, founders: state.founders.filter((f) => f.id !== founderId), scores };
}

/** Round to 1dp so the list sums to exactly 100.0 (largest-remainder method). */
function roundToHundred(values: number[]): number[] {
  const scaled = values.map((v) => v * 10);
  const floors = scaled.map(Math.floor);
  let remaining = 1000 - floors.reduce((a, b) => a + b, 0);
  const order = scaled
    .map((v, i) => ({ i, rem: v - Math.floor(v) }))
    .sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < order.length && remaining > 0; k++, remaining--) {
    floors[order[k].i] += 1;
  }
  return floors.map((v) => v / 10);
}

function clampNumber(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.min(max, Math.max(min, n));
}

export function calculateEquitySplit(state: EquityCalculatorState): EquityResult {
  const factors = getAllFactors(state);
  const founders = state.founders;
  const rawTotals = founders.map(() => 0);
  const breakdowns: Record<string, number>[] = founders.map(() => ({}));
  let weightSum = 0;
  const activeFactorIds: string[] = [];

  for (const factor of factors) {
    const weight = clampNumber(state.weights[factor.id], 0, 4);
    if (weight === 0) continue;
    const max = factor.kind === 'CASH' ? 1e9 : factor.kind === 'HOURS' ? 100 : 10;
    const values = founders.map((f) => clampNumber(state.scores[factor.id]?.[f.id], 0, max));
    const total = values.reduce((a, b) => a + b, 0);
    if (total <= 0) continue; // e.g. nobody put cash in → factor excluded
    activeFactorIds.push(factor.id);
    weightSum += weight;
    values.forEach((v, i) => {
      const contribution = weight * (v / total);
      rawTotals[i] += contribution;
      breakdowns[i][factor.id] = contribution;
    });
  }

  if (weightSum === 0) {
    const equal = roundToHundred(founders.map(() => 100 / founders.length));
    return {
      founders: founders.map((f, i) => ({ founderId: f.id, name: f.name, percent: equal[i], breakdown: {} })),
      activeFactorIds: [],
      isValid: false,
      insights: [
        {
          tone: 'warn',
          title: 'Nothing to weigh yet',
          body: 'Set at least one factor above "Ignore" and give founders a score to see a split.',
        },
      ],
    };
  }

  const percents = roundToHundred(rawTotals.map((t) => (t / weightSum) * 100));
  const results: FounderResult[] = founders.map((f, i) => {
    const breakdown: Record<string, number> = {};
    for (const [factorId, c] of Object.entries(breakdowns[i])) {
      breakdown[factorId] = Math.round(((c / weightSum) * 100) * 10) / 10;
    }
    return { founderId: f.id, name: f.name, percent: percents[i], breakdown };
  });

  return {
    founders: results,
    activeFactorIds,
    isValid: true,
    insights: buildInsights(state, results),
  };
}

function buildInsights(state: EquityCalculatorState, results: FounderResult[]): EquityInsight[] {
  const insights: EquityInsight[] = [];
  const percents = results.map((r) => r.percent);
  const max = Math.max(...percents);
  const min = Math.min(...percents);
  const n = results.length;
  const equalShare = 100 / n;

  if (max - min <= 6) {
    insights.push({
      tone: 'good',
      title: 'This is close to an equal split',
      body: `The gap is only ${(max - min).toFixed(1)} points. Many founding teams round to an equal split (${equalShare.toFixed(1)}% each) to avoid small differences turning into resentment, and use vesting to protect against anyone leaving early.`,
    });
  }

  if (n >= 2 && max >= 65) {
    const top = results.find((r) => r.percent === max);
    insights.push({
      tone: 'warn',
      title: `${top?.name || 'One founder'} holds a dominant stake`,
      body: 'Co-founders with small stakes can lose motivation, and investors notice when a co-founder has little to lose. Check whether the other person is really a co-founder, or an early hire who should get share options.',
    });
  }

  const small = results.filter((r) => r.percent < 10);
  if (small.length > 0 && n <= 3) {
    insights.push({
      tone: 'warn',
      title: `${small.map((s) => s.name).join(', ')} under 10%`,
      body: 'At this level, being an advisor or early employee with an option pool (often 0.5%–5%) may suit better than co-founder status. It keeps your cap table clean for investors.',
    });
  }

  const partTimers = state.founders.filter((f) => (state.scores.time?.[f.id] ?? 0) < 20);
  if (partTimers.length > 0 && (state.weights.time ?? 0) > 0) {
    insights.push({
      tone: 'info',
      title: 'Part-time founder(s) detected',
      body: `${partTimers.map((p) => p.name).join(', ')} plan under 20 hours a week. Consider milestone vesting: extra equity unlocks only when they go full-time, so nobody is locked into a split that no longer reflects reality.`,
    });
  }

  const cashValues = state.founders.map((f) => state.scores.cash?.[f.id] ?? 0);
  const totalCash = cashValues.reduce((a, b) => a + b, 0);
  if (totalCash >= 10000 && (state.weights.cash ?? 0) > 0) {
    insights.push({
      tone: 'info',
      title: 'Consider treating cash as a loan, not equity',
      body: 'Cash is easy to value; time and skills are not. Founders often record larger cash contributions as a director’s loan or convertible note that is repaid or converts at the first funding round, and split equity on effort alone.',
    });
  }

  insights.push({
    tone: 'info',
    title: 'Always add vesting',
    body: 'The standard is 4-year vesting with a 1-year cliff: nobody keeps any shares if they leave in year one, then shares vest monthly. Put this, plus good-leaver and bad-leaver terms, in a shareholders’ agreement.',
  });

  if (state.region === 'IE') {
    insights.push({
      tone: 'info',
      title: 'Ireland: paperwork to plan for',
      body: 'Issue founder shares early at nominal value (e.g. €0.01) so there is no tax charge later, and file the return of allotments (Form B5) with the CRO whenever new shares are issued. Ask a solicitor to draft the shareholders’ agreement.',
    });
  } else if (state.region === 'GB') {
    insights.push({
      tone: 'info',
      title: 'UK: paperwork to plan for',
      body: 'Issue founder shares early at nominal value (e.g. £0.001) to avoid an income tax charge later, and file form SH01 at Companies House within one month of issuing new shares. Founders usually cannot claim SEIS/EIS relief on their own shares, so keep that for outside investors.',
    });
  }

  return insights;
}

/** Vested equity (percentage points) at a given month for a 4-year / 1-year-cliff schedule. */
export function vestedAtMonth(totalPercent: number, month: number, vestingMonths = 48, cliffMonths = 12): number {
  if (month < cliffMonths) return 0;
  const fraction = Math.min(1, month / vestingMonths);
  return Math.round(totalPercent * fraction * 10) / 10;
}

// ─── Shareable URL encoding ──────────────────────────────────────────────────

interface CompactState {
  v: 1;
  f: string[]; // founder names
  w: Record<string, number>;
  s: Record<string, number[]>; // factorId -> scores by founder index
  c?: string; // custom factor label (enabled when present)
  r: 'IE' | 'GB' | 'OTHER';
  ro?: string;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeStateForUrl(state: EquityCalculatorState): string {
  const compact: CompactState = {
    v: 1,
    f: state.founders.map((f) => f.name.slice(0, 60)),
    w: state.weights,
    s: {},
    r: state.region,
  };
  for (const [factorId, byFounder] of Object.entries(state.scores)) {
    compact.s[factorId] = state.founders.map((f) => byFounder[f.id] ?? 0);
  }
  if (state.customFactorEnabled) compact.c = state.customFactorLabel.slice(0, 60) || 'Other contribution';
  if (state.region === 'OTHER' && state.regionOther) compact.ro = state.regionOther.slice(0, 60);
  return toBase64Url(JSON.stringify(compact));
}

export function decodeStateFromUrl(encoded: string): EquityCalculatorState | null {
  try {
    if (!encoded || encoded.length > 6000) return null;
    const compact = JSON.parse(fromBase64Url(encoded)) as CompactState;
    if (compact?.v !== 1 || !Array.isArray(compact.f)) return null;
    const names = compact.f.slice(0, MAX_FOUNDERS).map((n) => String(n).slice(0, 60));
    if (names.length < MIN_FOUNDERS) return null;
    const base = createDefaultState();
    const founders = names.map((name) => createFounder(name));
    const weights: Record<string, number> = { ...base.weights };
    for (const [k, v] of Object.entries(compact.w || {})) {
      if (k in weights) weights[k] = clampNumber(v, 0, 4);
    }
    const scores: Record<string, Record<string, number>> = {};
    for (const factorId of Object.keys(base.scores)) {
      const arr = compact.s?.[factorId] || [];
      scores[factorId] = {};
      founders.forEach((f, i) => {
        scores[factorId][f.id] = clampNumber(arr[i], 0, 1e9);
      });
    }
    const region = compact.r === 'GB' || compact.r === 'OTHER' ? compact.r : 'IE';
    return {
      founders,
      weights,
      scores,
      customFactorEnabled: typeof compact.c === 'string',
      customFactorLabel: typeof compact.c === 'string' ? compact.c.slice(0, 60) : '',
      region,
      regionOther: typeof compact.ro === 'string' ? compact.ro.slice(0, 60) : '',
    };
  } catch {
    return null;
  }
}
