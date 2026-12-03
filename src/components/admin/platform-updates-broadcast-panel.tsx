'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Megaphone,
  Users,
  Send,
  Eye,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Monitor,
  Smartphone,
  Loader2,
  ChevronDown,
  ChevronUp,
  ListChecks,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  getBroadcastAudienceAndReleasesAction,
  previewPlatformUpdateBroadcastAction,
  sendPlatformUpdateTestAction,
  dispatchPlatformUpdateBroadcastAction,
  formatRawNotesToHighlightsAction,
  type BroadcastAudienceMode,
  type BroadcastRecipientRow,
  type BroadcastCohortOption,
  type EnrichedPlatformRelease,
  type BroadcastDispatchResult,
} from '@/app/actions/admin-emails';
import type {
  ReleaseHighlight,
  ReleaseHighlightTag,
} from '@/lib/changelog/releases';

interface PlatformUpdatesBroadcastPanelProps {
  adminEmail: string;
  onNotify?: (type: 'success' | 'error', text: string) => void;
  onBroadcastComplete?: () => void;
}

const PLAN_TYPE_OPTIONS = [
  { value: 'FREE_HOOK', label: 'Free Hook (Module A)' },
  { value: 'SIX_MONTH_PASS', label: '6-Month Founder Pass' },
  { value: 'APPSUMO_LTD', label: 'AppSumo Lifetime Deal' },
  { value: 'COHORT_PASS', label: 'Accelerator / Cohort Pass' },
];

export const PlatformUpdatesBroadcastPanel: React.FC<
  PlatformUpdatesBroadcastPanelProps
> = ({ adminEmail, onNotify, onBroadcastComplete }) => {
  // Loaded DB audience & release feed
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [allUsers, setAllUsers] = useState<BroadcastRecipientRow[]>([]);
  const [cohorts, setCohorts] = useState<BroadcastCohortOption[]>([]);
  const [releases, setReleases] = useState<EnrichedPlatformRelease[]>([]);
  const [appUrl, setAppUrl] = useState('https://startuppreflight.com');
  const [selectedReleaseVersion, setSelectedReleaseVersion] = useState<string>('');

  // Audience state
  const [audienceMode, setAudienceMode] =
    useState<BroadcastAudienceMode>('ALL_ACTIVE');
  const [planTypeFilter, setPlanTypeFilter] = useState<string>('FREE_HOOK');
  const [cohortIdFilter, setCohortIdFilter] = useState<string>('');
  const [customEmailsRaw, setCustomEmailsRaw] = useState<string>('');
  const [showRecipientList, setShowRecipientList] = useState(false);

  // Draft content state
  const [version, setVersion] = useState('');
  const [badge, setBadge] = useState('PLATFORM UPDATE');
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [intro, setIntro] = useState('');
  const [highlights, setHighlights] = useState<ReleaseHighlight[]>([]);
  const [ctaLabel, setCtaLabel] = useState('Open Your Workspace');
  const [ctaUrl, setCtaUrl] = useState('https://startuppreflight.com/workspace');
  const [closingNote, setClosingNote] = useState('');

  // Raw notes formatter state
  const [showNotesFormatter, setShowNotesFormatter] = useState(false);
  const [rawNotesInput, setRawNotesInput] = useState('');
  const [isFormattingNotes, setIsFormattingNotes] = useState(false);

  // Live preview state
  const [previewHtml, setPreviewHtml] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>(
    'desktop'
  );

  // Test send & broadcast confirmation state
  const [testEmail, setTestEmail] = useState(adminEmail || '');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const [confirmArmed, setConfirmArmed] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] =
    useState<BroadcastDispatchResult | null>(null);

  const applyReleaseToForm = useCallback(
    (rel: EnrichedPlatformRelease, baseUrl: string) => {
      setSelectedReleaseVersion(rel.version);
      setVersion(rel.version);
      setBadge(rel.badge);
      setSubject(rel.subject);
      setHeadline(rel.headline);
      setIntro(rel.intro);
      setHighlights(rel.highlights.map((h) => ({ ...h })));
      setCtaLabel(rel.ctaLabel);
      setCtaUrl(`${baseUrl.replace(/\/$/, '')}${rel.ctaPath}`);
      setClosingNote(rel.closingNote);
      setConfirmArmed(false);
      setBroadcastResult(null);
    },
    []
  );

  const loadAudienceAndReleases = useCallback(
    async (preserveForm = false) => {
      setIsLoadingInitial(true);
      try {
        const res = await getBroadcastAudienceAndReleasesAction();
        if (res.ok) {
          setAllUsers(res.users);
          setCohorts(res.cohorts);
          setReleases(res.releases);
          setAppUrl(res.appUrl);
          if (res.cohorts.length > 0 && !cohortIdFilter) {
            setCohortIdFilter(res.cohorts[0].id);
          }
          if (!preserveForm && res.releases.length > 0) {
            // Auto-select the latest unsent release, or fallback to newest release
            const latestUnsent =
              res.releases.find((r) => !r.sentSummary) || res.releases[0];
            applyReleaseToForm(latestUnsent, res.appUrl);
          }
        } else if (onNotify) {
          onNotify('error', res.error || 'Failed to load broadcast audience.');
        }
      } finally {
        setIsLoadingInitial(false);
      }
    },
    [applyReleaseToForm, cohortIdFilter, onNotify]
  );

  useEffect(() => {
    loadAudienceAndReleases(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Compute matched recipients live
  const matchedRecipients = useMemo(() => {
    if (audienceMode === 'CUSTOM_LIST') {
      const seen = new Set<string>();
      const list: { email: string; name: string; label: string }[] = [];
      for (const token of customEmailsRaw.split(/[\n,;]+/)) {
        const cleaned = token.trim().toLowerCase();
        if (
          cleaned &&
          !seen.has(cleaned) &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)
        ) {
          seen.add(cleaned);
          list.push({ email: cleaned, name: 'Founder', label: 'Custom' });
        }
      }
      return list;
    }

    return allUsers
      .filter((u) => {
        if (audienceMode === 'PLAN_TYPE') {
          return u.planType === planTypeFilter;
        }
        if (audienceMode === 'COHORT') {
          return cohortIdFilter ? u.cohortId === cohortIdFilter : false;
        }
        return true;
      })
      .map((u) => ({
        email: u.email,
        name: u.name,
        label: u.cohortName || u.planType,
      }));
  }, [allUsers, audienceMode, planTypeFilter, cohortIdFilter, customEmailsRaw]);

  const refreshPreview = useCallback(async () => {
    if (!headline.trim() && !intro.trim()) return;
    setIsLoadingPreview(true);
    try {
      const res = await previewPlatformUpdateBroadcastAction({
        version,
        badge,
        subject,
        headline,
        intro,
        highlights,
        ctaLabel,
        ctaUrl,
        closingNote,
      });
      if (res.ok && res.html) {
        setPreviewHtml(res.html);
      }
    } finally {
      setIsLoadingPreview(false);
    }
  }, [version, badge, subject, headline, intro, highlights, ctaLabel, ctaUrl, closingNote]);

  // Debounced auto-preview when fields change
  useEffect(() => {
    if (isLoadingInitial) return;
    const timer = setTimeout(() => {
      refreshPreview();
    }, 350);
    return () => clearTimeout(timer);
  }, [isLoadingInitial, refreshPreview]);

  const handleReleaseChange = (ver: string) => {
    const found = releases.find((r) => r.version === ver);
    if (found) {
      applyReleaseToForm(found, appUrl);
    }
  };

  const updateHighlight = (
    index: number,
    patch: Partial<ReleaseHighlight>
  ) => {
    setHighlights((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const addHighlight = () => {
    setHighlights((prev) => [
      ...prev,
      { tag: 'NEW', title: '', description: '' },
    ]);
  };

  const removeHighlight = (index: number) => {
    setHighlights((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFormatRawNotes = async () => {
    if (!rawNotesInput.trim()) return;
    setIsFormattingNotes(true);
    try {
      const res = await formatRawNotesToHighlightsAction(rawNotesInput);
      if (res.ok && res.highlights.length > 0) {
        setHighlights(res.highlights);
        setShowNotesFormatter(false);
        setRawNotesInput('');
        if (onNotify) {
          onNotify(
            'success',
            `Formatted ${res.highlights.length} feature highlights.`
          );
        }
      } else if (onNotify) {
        onNotify('error', res.error || 'Could not format notes.');
      }
    } finally {
      setIsFormattingNotes(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) {
      if (onNotify) onNotify('error', 'Enter an email address for the test send.');
      return;
    }
    setIsSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await sendPlatformUpdateTestAction(testEmail, {
        version,
        badge,
        subject,
        headline,
        intro,
        highlights,
        ctaLabel,
        ctaUrl,
        closingNote,
      });
      if (res.ok) {
        const msg = res.isMockDev
          ? `✓ Mock test logged for ${testEmail.trim()} (RESEND_API_KEY unset)`
          : `✓ Live test email sent to ${testEmail.trim()} (ID: ${res.resendId})`;
        setTestFeedback(msg);
        if (onNotify) onNotify('success', msg);
        if (onBroadcastComplete) onBroadcastComplete();
      } else {
        const err = res.error || 'Failed to send test email.';
        setTestFeedback(`Error: ${err}`);
        if (onNotify) onNotify('error', err);
      }
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleDispatchBroadcast = async () => {
    setIsBroadcasting(true);
    setBroadcastResult(null);
    try {
      const res = await dispatchPlatformUpdateBroadcastAction({
        version,
        badge,
        subject,
        headline,
        intro,
        highlights,
        ctaLabel,
        ctaUrl,
        closingNote,
        audienceMode,
        planTypeFilter,
        cohortIdFilter,
        customEmailsRaw,
      });
      setBroadcastResult(res);
      setConfirmArmed(false);
      if (res.ok) {
        if (onNotify) {
          onNotify(
            'success',
            `✓ Broadcast sent to ${res.sentCount} of ${res.totalTargeted} recipients.`
          );
        }
        await loadAudienceAndReleases(true);
        if (onBroadcastComplete) onBroadcastComplete();
      } else if (onNotify) {
        onNotify('error', res.error || 'Broadcast failed.');
      }
    } finally {
      setIsBroadcasting(false);
    }
  };

  const activeReleaseObj = releases.find(
    (r) => r.version === selectedReleaseVersion
  );

  return (
    <div className="space-y-5">
      {/* Top Auto-Populate Release Feed Bar */}
      <Card className="border-slate-200 bg-slate-950 text-white shadow-xs">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-white">
                  Platform Updates &amp; Tester Broadcast
                </h3>
                <Badge className="bg-emerald-900/80 text-emerald-300 border-emerald-700/60 text-[10px] font-mono">
                  AUTO-POPULATED FROM RELEASES.TS
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Latest platform features are pre-loaded automatically. Edit freely,
                send yourself a test, then dispatch to your users via Resend.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedReleaseVersion}
              onChange={(e) => handleReleaseChange(e.target.value)}
              disabled={isLoadingInitial}
              className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              {releases.map((rel) => (
                <option key={rel.version} value={rel.version}>
                  v{rel.version} ({rel.date}) —{' '}
                  {rel.sentSummary
                    ? `Sent to ${rel.sentSummary.sentCount}`
                    : 'Unsent'}
                </option>
              ))}
            </select>

            {activeReleaseObj?.sentSummary ? (
              <Badge className="bg-emerald-900 text-emerald-200 border-emerald-700 text-[10px] font-mono tabular-nums">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Sent to {activeReleaseObj.sentSummary.sentCount} users
              </Badge>
            ) : (
              <Badge className="bg-amber-900/70 text-amber-200 border-amber-700/60 text-[10px]">
                Ready to Send
              </Badge>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => loadAudienceAndReleases(false)}
              disabled={isLoadingInitial}
              className="h-8 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white text-xs"
            >
              <RefreshCw
                className={`mr-1.5 h-3 w-3 ${isLoadingInitial ? 'animate-spin' : ''}`}
              />
              Reload
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Split Workspace: Composer (Left) + Live Preview (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Audience + Content Composer + Dispatch */}
        <div className="xl:col-span-7 space-y-5">
          {/* 1. Audience Selector */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-700" />
                    1. Target Audience
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-0.5">
                    Suspended and soft-deleted accounts are automatically excluded.
                  </CardDescription>
                </div>
                <Badge className="bg-slate-900 text-white font-mono tabular-nums text-xs px-2.5 py-0.5">
                  {matchedRecipients.length}{' '}
                  {matchedRecipients.length === 1 ? 'Recipient' : 'Recipients'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    {
                      id: 'ALL_ACTIVE',
                      label: 'All Active Users',
                      count: allUsers.length,
                    },
                    { id: 'PLAN_TYPE', label: 'By Plan Tier' },
                    { id: 'COHORT', label: 'By Cohort' },
                    { id: 'CUSTOM_LIST', label: 'Custom Emails' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAudienceMode(opt.id);
                      setConfirmArmed(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      audienceMode === opt.id
                        ? 'border-emerald-700 bg-emerald-50/70 text-emerald-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    {'count' in opt && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                        {opt.count} active
                      </div>
                    )}
                  </button>
                ))}
              </div>

              {audienceMode === 'PLAN_TYPE' && (
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    Filter by Entitlement Tier
                  </Label>
                  <select
                    value={planTypeFilter}
                    onChange={(e) => {
                      setPlanTypeFilter(e.target.value);
                      setConfirmArmed(false);
                    }}
                    className="mt-1 w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-800"
                  >
                    {PLAN_TYPE_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {audienceMode === 'COHORT' && (
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    Select Accelerator / Cohort
                  </Label>
                  {cohorts.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No cohorts configured yet.
                    </p>
                  ) : (
                    <select
                      value={cohortIdFilter}
                      onChange={(e) => {
                        setCohortIdFilter(e.target.value);
                        setConfirmArmed(false);
                      }}
                      className="mt-1 w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-800"
                    >
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.userCount} active users)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {audienceMode === 'CUSTOM_LIST' && (
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    Tester Email Addresses (comma or newline separated)
                  </Label>
                  <textarea
                    rows={3}
                    value={customEmailsRaw}
                    onChange={(e) => {
                      setCustomEmailsRaw(e.target.value);
                      setConfirmArmed(false);
                    }}
                    placeholder="tester1@example.com, tester2@example.com"
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>
              )}

              {/* Expandable Recipient Verification List */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowRecipientList((v) => !v)}
                  className="inline-flex items-center text-xs font-semibold text-emerald-800 hover:text-emerald-900"
                >
                  {showRecipientList ? (
                    <ChevronUp className="mr-1 h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="mr-1 h-3.5 w-3.5" />
                  )}
                  {showRecipientList
                    ? 'Hide recipient list'
                    : `Inspect ${matchedRecipients.length} matched recipients`}
                </button>

                {showRecipientList && (
                  <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 divide-y divide-slate-200/70">
                    {matchedRecipients.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500">
                        No active recipients match this filter.
                      </div>
                    ) : (
                      matchedRecipients.map((r) => (
                        <div
                          key={r.email}
                          className="flex items-center justify-between px-3 py-1.5 text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-slate-900">
                              {r.name}
                            </span>{' '}
                            <span className="font-mono text-slate-500">
                              &lt;{r.email}&gt;
                            </span>
                          </div>
                          <Badge
                            variant="outline"
                            className="shrink-0 text-[10px] border-slate-300 text-slate-600"
                          >
                            {r.label}
                          </Badge>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 2. Email Content & Feature Highlights */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    2. Update Content &amp; Feature Highlights
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-0.5">
                    Personal greeting (&quot;Hi [First Name],&quot;) is inserted automatically
                    for every user.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowNotesFormatter((v) => !v)}
                  className="h-7 text-[11px] font-semibold border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                >
                  <ListChecks className="mr-1 h-3.5 w-3.5" />
                  Paste Raw Notes
                </Button>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-4">
              {showNotesFormatter && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                  <Label className="text-xs font-bold text-emerald-950">
                    Paste rough bullet points or commit lines (one per line)
                  </Label>
                  <textarea
                    rows={4}
                    value={rawNotesInput}
                    onChange={(e) => setRawNotesInput(e.target.value)}
                    placeholder={`- Focus Canvas: Redesigned all 12 modules for faster planning\n- Fixed auto-save bug when leaving setup early\n- Improved Module L AI business plan compiler`}
                    className="w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-base sm:text-xs text-slate-800"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowNotesFormatter(false)}
                      className="h-7 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleFormatRawNotes}
                      disabled={isFormattingNotes || !rawNotesInput.trim()}
                      className="h-7 bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
                    >
                      {isFormattingNotes ? (
                        <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      ) : null}
                      Convert to Feature Cards
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">
                    Email Subject Line
                  </Label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="What’s New in Startup Preflight 2.0"
                    className="mt-1 h-9 text-base sm:text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    Release Badge
                  </Label>
                  <Input
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="PLATFORM UPDATE"
                    className="mt-1 h-9 text-base sm:text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Headline
                </Label>
                <Input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="A Cleaner, Faster Startup Preflight 2.0 is Live"
                  className="mt-1 h-9 text-base sm:text-xs font-semibold"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Intro Paragraph
                </Label>
                <textarea
                  rows={3}
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              {/* Feature Highlights List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-800">
                    What’s New — Feature Highlights ({highlights.length})
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addHighlight}
                    className="h-7 text-[11px] font-semibold border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Add Feature
                  </Button>
                </div>

                {highlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={item.tag}
                        onChange={(e) =>
                          updateHighlight(idx, {
                            tag: e.target.value as ReleaseHighlightTag,
                          })
                        }
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-800"
                      >
                        <option value="NEW">NEW</option>
                        <option value="IMPROVED">IMPROVED</option>
                        <option value="FIX">FIX</option>
                      </select>
                      <Input
                        value={item.title}
                        onChange={(e) =>
                          updateHighlight(idx, { title: e.target.value })
                        }
                        placeholder="Feature title"
                        className="h-8 flex-1 bg-white text-base sm:text-xs font-semibold"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeHighlight(idx)}
                        className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                        aria-label="Remove highlight"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) =>
                        updateHighlight(idx, { description: e.target.value })
                      }
                      placeholder="Short founder-friendly explanation of what changed..."
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-base sm:text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    CTA Button Label
                  </Label>
                  <Input
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="mt-1 h-9 text-base sm:text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    CTA Destination URL
                  </Label>
                  <Input
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    className="mt-1 h-9 text-base sm:text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Closing / Feedback Prompt (Replies go to Tom)
                </Label>
                <textarea
                  rows={2}
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </CardContent>
          </Card>

          {/* 3. Test & Safe Broadcast Dispatch */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Send className="h-4 w-4 text-emerald-700" />
                3. Test &amp; Dispatch Broadcast
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Send a test to yourself first, then confirm to deliver via Resend.
                Every email is logged in Audit Logs.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {/* Step A: Send Test */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                <div className="flex-1">
                  <Label className="text-xs font-semibold text-slate-700">
                    Send Test Copy to Inbox
                  </Label>
                  <Input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="tom@startuppreflight.com"
                    className="mt-1 h-9 text-base sm:text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSendTest}
                  disabled={isSendingTest}
                  className="h-9 border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {isSendingTest ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
                  )}
                  Send Test to Me
                </Button>
              </div>

              {testFeedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    testFeedback.startsWith('✓')
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {testFeedback}
                </div>
              )}

              {/* Step B: Confirm & Send Broadcast */}
              <div className="border-t border-slate-100 pt-4">
                {!confirmArmed ? (
                  <Button
                    type="button"
                    onClick={() => setConfirmArmed(true)}
                    disabled={
                      isBroadcasting ||
                      matchedRecipients.length === 0 ||
                      !subject.trim() ||
                      !headline.trim()
                    }
                    className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                  >
                    <Megaphone className="mr-2 h-4 w-4" />
                    Prepare Broadcast to {matchedRecipients.length}{' '}
                    {matchedRecipients.length === 1 ? 'User' : 'Users'}
                  </Button>
                ) : (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-xs text-amber-950">
                        <p className="font-bold">
                          Confirm Live Broadcast to {matchedRecipients.length}{' '}
                          {matchedRecipients.length === 1 ? 'Recipient' : 'Recipients'}
                        </p>
                        <p className="mt-0.5 text-amber-800">
                          Subject:{' '}
                          <span className="font-semibold">&quot;{subject}&quot;</span>.
                          Emails will be dispatched immediately in safe batches via
                          Resend.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmArmed(false)}
                        disabled={isBroadcasting}
                        className="h-8 text-xs border-amber-300 bg-white text-slate-700"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleDispatchBroadcast}
                        disabled={isBroadcasting}
                        className="h-8 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                      >
                        {isBroadcasting ? (
                          <>
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            Sending Broadcast...
                          </>
                        ) : (
                          <>
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            Confirm &amp; Send Now
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                {broadcastResult && (
                  <div
                    className={`mt-3 rounded-lg border p-3 text-xs ${
                      broadcastResult.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {broadcastResult.ok
                        ? `Broadcast Complete — Sent to ${broadcastResult.sentCount} of ${broadcastResult.totalTargeted} recipients`
                        : broadcastResult.error || 'Broadcast failed'}
                    </div>
                    {broadcastResult.isMockDev && (
                      <p className="mt-1 text-[11px] text-emerald-800">
                        Running in dev mock mode (RESEND_API_KEY not set). All
                        deliveries were recorded in Audit Logs.
                      </p>
                    )}
                    {broadcastResult.failedCount > 0 && (
                      <p className="mt-1 text-[11px] text-rose-800">
                        {broadcastResult.failedCount} failed — check Audit Logs for
                        error details.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT: Live Desktop/Mobile Email Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-6">
          <Card className="border-slate-200 shadow-xs overflow-hidden">
            <CardHeader className="py-3 px-4 border-b border-slate-100 bg-slate-50/70 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-emerald-700" />
                <CardTitle className="text-xs font-bold text-slate-900">
                  Live Email Preview
                </CardTitle>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'desktop' ? 'default' : 'ghost'}
                  onClick={() => setPreviewDevice('desktop')}
                  className="h-7 px-2 text-[11px]"
                >
                  <Monitor className="mr-1 h-3 w-3" />
                  Desktop
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'mobile' ? 'default' : 'ghost'}
                  onClick={() => setPreviewDevice('mobile')}
                  className="h-7 px-2 text-[11px]"
                >
                  <Smartphone className="mr-1 h-3 w-3" />
                  Mobile
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={refreshPreview}
                  disabled={isLoadingPreview}
                  className="h-7 w-7 p-0"
                  aria-label="Refresh preview"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isLoadingPreview ? 'animate-spin' : ''}`}
                  />
                </Button>
              </div>
            </CardHeader>

            <div className="bg-slate-100 p-4 flex justify-center min-h-[620px]">
              {isLoadingPreview && !previewHtml ? (
                <div className="flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
                  Rendering React Email preview...
                </div>
              ) : (
                <div
                  className={`bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden transition-all duration-200 ${
                    previewDevice === 'mobile' ? 'w-[375px]' : 'w-full'
                  }`}
                >
                  <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 truncate">
                    <span className="font-semibold text-slate-700">Subject:</span>{' '}
                    {subject || '(No subject)'}
                  </div>
                  <iframe
                    title="Platform Update Email Preview"
                    srcDoc={previewHtml}
                    className="w-full h-[580px] border-0 bg-white"
                  />
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
