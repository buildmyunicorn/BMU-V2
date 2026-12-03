'use client';

import React, { useState, useMemo } from 'react';
import {
  Handshake,
  PlusCircle,
  ExternalLink,
  Mail,
  CheckCircle2,
  Copy,
  Check,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  Eye,
  Send,
  Download,
  ShieldCheck,
  Globe,
  Building2,
  Landmark,
  Calculator,
  FileCheck2,
  Layers,
  DollarSign,
  ArrowUpRight,
  X,
  Plus,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import type { WarmIntroQuestionField, PartnerCheckoutAddonField } from '@/db/schema';
import {
  PARTNER_SLOT_DEFINITIONS,
  getSlotDefinition,
  saveLocalPartnerOffers,
  saveLocalReferralEvents,
  type PartnerOfferRecord,
  type PartnerReferralEventRecord,
  type PartnerSlotKey,
  type PartnerCountryScope,
  type PartnerActionType,
  type ReferralLeadStatus,
  type QuoteSupplierCategory,
} from '@/lib/partners/partner-catalog-store';
import {
  upsertAdminPartnerOfferAction,
  toggleAdminPartnerActiveAction,
  deleteAdminPartnerOfferAction,
  restoreDefaultPartnerOffersAction,
  submitPartnerWarmIntroLeadAction,
  submitPaidPartnerConciergeOrderAction,
  updatePartnerReferralLeadStatusAction,
  getAdminQuoteRfpsAction,
  type AdminQuoteRfpItem,
} from '@/app/actions/admin-partners';

interface PartnersReferralsStudioTabProps {
  offers: PartnerOfferRecord[];
  events: PartnerReferralEventRecord[];
  onUpdateOffers: (next: PartnerOfferRecord[]) => void;
  onUpdateEvents: (next: PartnerReferralEventRecord[]) => void;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'warning', text: string) => void;
}

const LEAD_STATUS_LABELS: Record<
  ReferralLeadStatus,
  { label: string; badgeClass: string }
> = {
  CLICKED: {
    label: 'Link Clicked',
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-700',
  },
  INTRO_SENT: {
    label: 'Warm Intro Sent',
    badgeClass: 'border-slate-300 bg-emerald-50/70 text-emerald-900',
  },
  PARTNER_CONTACTED: {
    label: 'Partner Contacted Founder',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  CONVERTED_BOUNTY_DUE: {
    label: 'Converted • Bounty Due',
    badgeClass: 'border-slate-300 bg-emerald-100 text-slate-900 font-bold',
  },
  BOUNTY_PAID: {
    label: 'Bounty Paid ✅',
    badgeClass: 'border-emerald-300 bg-emerald-100 text-emerald-900 font-bold',
  },
  ARCHIVED: {
    label: 'Archived',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-400',
  },
};

export function PartnersReferralsStudioTab({
  offers,
  events,
  onUpdateOffers,
  onUpdateEvents,
  onRefresh,
  onNotify,
}: PartnersReferralsStudioTabProps) {
  const [subTab, setSubTab] = useState<
    'DIRECTORY_BY_STEP' | 'WARM_INTRO_SIMULATOR' | 'LEADS_AND_CLICKS_LEDGER' | 'THREE_QUOTE_CONCIERGE'
  >('DIRECTORY_BY_STEP');

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [slotFilter, setSlotFilter] = useState<'ALL' | PartnerSlotKey>('ALL');
  const [countryFilter, setCountryFilter] = useState<
    'ALL_COUNTRIES' | PartnerCountryScope
  >('ALL_COUNTRIES');
  const [actionFilter, setActionFilter] = useState<'ALL' | PartnerActionType>(
    'ALL'
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Create / Edit Modal State
  const [editingOffer, setEditingOffer] = useState<PartnerOfferRecord | null>(
    null
  );
  const [isSavingOffer, setIsSavingOffer] = useState(false);

  // Warm Intro Simulator State
  const [selectedSimPartnerId, setSelectedSimPartnerId] = useState<string>(
    () =>
      offers.find((o) => o.actionType === 'WARM_INTRO_MODAL')?.id ||
      offers[0]?.id ||
      ''
  );
  const [simFounderName, setSimFounderName] = useState('Ciarán O’Connor');
  const [simFounderEmail, setSimFounderEmail] = useState(
    'ciaran@pulseguard-medtech.ie'
  );
  const [simPlanTitle, setSimPlanTitle] = useState(
    'PulseGuard AI — Remote Cardiac Monitoring'
  );
  const [simCountry, setSimCountry] = useState<'IE' | 'GB'>('IE');
  const [simAnswers, setSimAnswers] = useState<Record<string, string>>({});
  const [isSendingSimIntro, setIsSendingSimIntro] = useState(false);

  // Ledger filter state
  const [ledgerFilter, setLedgerFilter] = useState<
    'ALL' | 'PAID_CONCIERGE_ORDER' | 'WARM_INTRO_LEAD' | 'AFFILIATE_CLICK'
  >('ALL');
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  // 3-Quote Concierge State
  const [quoteRfps, setQuoteRfps] = useState<AdminQuoteRfpItem[]>([]);
  const [isLoadingRfps, setIsLoadingRfps] = useState(false);
  const [copiedMagicLink, setCopiedMagicLink] = useState<string | null>(null);

  // Load RFPs when switching to 3-Quote Concierge subtab
  React.useEffect(() => {
    if (subTab === 'THREE_QUOTE_CONCIERGE') {
      setIsLoadingRfps(true);
      getAdminQuoteRfpsAction()
        .then((res) => {
          if (res.ok) {
            setQuoteRfps(res.rfps);
          }
        })
        .finally(() => setIsLoadingRfps(false));
    }
  }, [subTab]);

  // Computed KPI stats
  const stats = useMemo(() => {
    const activeOffers = offers.filter((o) => o.isActive);
    const coveredSlots = new Set(activeOffers.map((o) => o.slotKey));
    const warmIntroPartners = offers.filter(
      (o) =>
        o.actionType === 'WARM_INTRO_MODAL' ||
        o.actionType === 'PAID_STRIPE_CONCIERGE'
    );
    const paidStripePartners = offers.filter(
      (o) => o.actionType === 'PAID_STRIPE_CONCIERGE'
    );
    const clicks = events.filter((e) => e.eventType === 'AFFILIATE_CLICK');
    const warmLeads = events.filter((e) => e.eventType === 'WARM_INTRO_LEAD');
    const paidOrders = events.filter(
      (e) => e.eventType === 'PAID_CONCIERGE_ORDER'
    );
    const bountiesDueOrPaid = events.filter(
      (e) =>
        e.leadStatus === 'CONVERTED_BOUNTY_DUE' ||
        e.leadStatus === 'BOUNTY_PAID'
    );

    return {
      totalOffers: offers.length,
      activeOffers: activeOffers.length,
      warmIntroPartnersCount: warmIntroPartners.length,
      paidStripePartnersCount: paidStripePartners.length,
      slotsCovered: coveredSlots.size,
      totalSlots: PARTNER_SLOT_DEFINITIONS.length,
      totalClicks: clicks.length,
      totalWarmLeads: warmLeads.length,
      totalPaidOrders: paidOrders.length,
      bountiesDueOrPaid: bountiesDueOrPaid.length,
    };
  }, [offers, events]);

  // Filtered offers
  const filteredOffers = useMemo(() => {
    return offers.filter((offer) => {
      if (slotFilter !== 'ALL' && offer.slotKey !== slotFilter) return false;
      if (
        countryFilter !== 'ALL_COUNTRIES' &&
        offer.countryScope !== countryFilter
      )
        return false;
      if (actionFilter !== 'ALL' && offer.actionType !== actionFilter)
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          offer.name.toLowerCase().includes(q) ||
          offer.slug.toLowerCase().includes(q) ||
          offer.category.toLowerCase().includes(q) ||
          offer.headline.toLowerCase().includes(q) ||
          offer.slotKey.toLowerCase().includes(q) ||
          (offer.commissionBountySummary || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [offers, slotFilter, countryFilter, actionFilter, searchQuery]);

  // Open Modal to Add a Partner (optionally pre-selecting a specific Step Slot)
  function handleOpenNewPartnerModal(defaultSlotKey?: PartnerSlotKey) {
    const slotKey = defaultSlotKey || 'OPS_STEP_1_INCORPORATION';
    const slotDef = getSlotDefinition(slotKey);
    const nowIso = new Date().toISOString();
    setEditingOffer({
      id: '',
      slug: '',
      slotKey,
      name: '',
      logoEmoji: '⚡',
      category: slotDef.title,
      headline: '',
      perkDescription: '',
      badgeText: 'Preflight Partner Perk',
      promoCode: '',
      countryScope: 'ALL',
      actionType:
        slotDef.defaultWarmIntroQuestions.length > 0
          ? 'WARM_INTRO_MODAL'
          : 'AFFILIATE_LINK',
      actionLabel:
        slotDef.defaultWarmIntroQuestions.length > 0
          ? 'Request Fast-Track Warm Intro'
          : 'Claim Partner Perk',
      referralUrl: 'https://',
      trustFactor: 'Preflight Verified Startup Partner',
      warmIntroRecipientEmail: 'partners@startuppreflight.com',
      warmIntroQuestionsJson: [...slotDef.defaultWarmIntroQuestions],
      checkoutPriceAmount: slotKey === 'OPS_STEP_1_INCORPORATION' ? 150 : null,
      checkoutCurrency: 'EUR',
      checkoutAddonsJson: [],
      commissionBountySummary: '',
      partnerContactNotes: '',
      isSupplierPartner: false,
      supplierCategory: null,
      dispatchEmail: '',
      monthlyRfpCap: 10,
      rfpsDispatchedThisMonth: 0,
      lastRfpDispatchedAt: null,
      sortOrder: 10,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  // Save Partner Offer (DB + LocalStorage sync)
  async function handleSavePartnerOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOffer) return;
    if (!editingOffer.name.trim() || !editingOffer.headline.trim()) {
      onNotify('warning', 'Please enter a Partner Name and Headline.');
      return;
    }

    const generatedSlug =
      editingOffer.slug.trim() ||
      editingOffer.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    setIsSavingOffer(true);
    try {
      const res = await upsertAdminPartnerOfferAction({
        id: editingOffer.id || undefined,
        slug: generatedSlug,
        slotKey: editingOffer.slotKey,
        name: editingOffer.name,
        logoEmoji: editingOffer.logoEmoji,
        category: editingOffer.category,
        headline: editingOffer.headline,
        perkDescription: editingOffer.perkDescription,
        badgeText: editingOffer.badgeText,
        promoCode: editingOffer.promoCode,
        countryScope: editingOffer.countryScope,
        actionType: editingOffer.actionType,
        actionLabel: editingOffer.actionLabel,
        referralUrl: editingOffer.referralUrl,
        trustFactor: editingOffer.trustFactor,
        warmIntroRecipientEmail: editingOffer.warmIntroRecipientEmail,
        warmIntroQuestionsJson: editingOffer.warmIntroQuestionsJson,
        checkoutPriceAmount: editingOffer.checkoutPriceAmount ?? null,
        checkoutCurrency: editingOffer.checkoutCurrency || 'EUR',
        checkoutAddonsJson: editingOffer.checkoutAddonsJson || [],
        commissionBountySummary: editingOffer.commissionBountySummary,
        partnerContactNotes: editingOffer.partnerContactNotes,
        isSupplierPartner: editingOffer.isSupplierPartner,
        supplierCategory: editingOffer.supplierCategory,
        dispatchEmail: editingOffer.dispatchEmail,
        monthlyRfpCap: editingOffer.monthlyRfpCap,
        sortOrder: editingOffer.sortOrder,
        isActive: editingOffer.isActive,
      });

      if (res.ok && res.offer) {
        const existsIdx = offers.findIndex(
          (o) => o.id === editingOffer.id || o.slug === res.offer!.slug
        );
        const nextOffers = [...offers];
        if (existsIdx >= 0) {
          nextOffers[existsIdx] = res.offer;
        } else {
          nextOffers.push(res.offer);
        }
        onUpdateOffers(nextOffers);
        saveLocalPartnerOffers(nextOffers);
        setEditingOffer(null);
        onNotify(
          'success',
          `Saved "${res.offer.name}" into ${getSlotDefinition(res.offer.slotKey).stepNumberLabel}.`
        );
      } else {
        onNotify('warning', res.error || 'Could not save partner offer.');
      }
    } finally {
      setIsSavingOffer(false);
    }
  }

  async function handleToggleActive(offer: PartnerOfferRecord) {
    const nextState = !offer.isActive;
    const nextOffers = offers.map((o) =>
      o.id === offer.id ? { ...o, isActive: nextState } : o
    );
    onUpdateOffers(nextOffers);
    saveLocalPartnerOffers(nextOffers);

    await toggleAdminPartnerActiveAction({
      id: offer.id,
      slug: offer.slug,
      isActive: nextState,
    });
    onNotify(
      'success',
      `${offer.name} is now ${nextState ? 'Active (Live in Workspace)' : 'Paused'}.`
    );
  }

  async function handleDeleteOffer(offer: PartnerOfferRecord) {
    const nextOffers = offers.filter((o) => o.id !== offer.id);
    onUpdateOffers(nextOffers);
    saveLocalPartnerOffers(nextOffers);
    await deleteAdminPartnerOfferAction({ id: offer.id, slug: offer.slug });
    onNotify('success', `Removed partner "${offer.name}".`);
  }

  async function handleRestoreDefaults() {
    await restoreDefaultPartnerOffersAction();
    await onRefresh();
    onNotify('success', 'Restored all default IE & UK Partner Offers.');
  }

  // Selected partner for Warm Intro Simulator
  const simPartner = useMemo(() => {
    return (
      offers.find((o) => o.id === selectedSimPartnerId) ||
      offers.find((o) => o.actionType === 'WARM_INTRO_MODAL') ||
      offers[0]
    );
  }, [offers, selectedSimPartnerId]);

  const simQuestions: WarmIntroQuestionField[] = useMemo(() => {
    if (!simPartner) return [];
    if (
      Array.isArray(simPartner.warmIntroQuestionsJson) &&
      simPartner.warmIntroQuestionsJson.length > 0
    ) {
      return simPartner.warmIntroQuestionsJson;
    }
    return getSlotDefinition(simPartner.slotKey).defaultWarmIntroQuestions;
  }, [simPartner]);

  async function handleSendSimulatedWarmIntro(e: React.FormEvent) {
    e.preventDefault();
    if (!simPartner) return;

    setIsSendingSimIntro(true);
    try {
      const preparedAnswers: Record<string, string> = {};
      for (const q of simQuestions) {
        preparedAnswers[q.id] =
          simAnswers[q.id] ||
          (q.options && q.options[0]) ||
          q.placeholder ||
          'Confirmed by founder';
      }

      const res = await submitPartnerWarmIntroLeadAction({
        partnerId: simPartner.id,
        partnerName: simPartner.name,
        partnerSlug: simPartner.slug,
        slotKey: simPartner.slotKey,
        warmIntroRecipientEmail: simPartner.warmIntroRecipientEmail,
        planId: 'admin-sim-plan',
        planTitle: simPlanTitle,
        founderName: simFounderName,
        founderEmail: simFounderEmail,
        countryCode: simCountry,
        oneLinerSummary:
          'AI-assisted remote cardiac telemetry for post-operative hospital discharge.',
        intakeAnswers: preparedAnswers,
        estimatedBountyAmount: simPartner.commissionBountySummary,
      });

      if (res.ok && res.event) {
        const nextEvents = [res.event, ...events];
        onUpdateEvents(nextEvents);
        saveLocalReferralEvents(nextEvents);
        onNotify(
          'success',
          `Warm Intro Dossier dispatched to ${
            simPartner.warmIntroRecipientEmail || 'partner desk'
          } and logged in the Referral Ledger!`
        );
        setSubTab('LEADS_AND_CLICKS_LEDGER');
      }
    } finally {
      setIsSendingSimIntro(false);
    }
  }

  async function handleUpdateLeadStatus(
    eventItem: PartnerReferralEventRecord,
    nextStatus: ReferralLeadStatus,
    nextBounty?: string,
    nextNotes?: string
  ) {
    const updatedEvents = events.map((ev) =>
      ev.id === eventItem.id
        ? {
            ...ev,
            leadStatus: nextStatus,
            estimatedBountyAmount:
              nextBounty !== undefined
                ? nextBounty
                : ev.estimatedBountyAmount,
            adminNotes: nextNotes !== undefined ? nextNotes : ev.adminNotes,
          }
        : ev
    );
    onUpdateEvents(updatedEvents);
    saveLocalReferralEvents(updatedEvents);

    await updatePartnerReferralLeadStatusAction({
      eventId: eventItem.id,
      leadStatus: nextStatus,
      estimatedBountyAmount:
        nextBounty !== undefined ? nextBounty : eventItem.estimatedBountyAmount,
      adminNotes: nextNotes !== undefined ? nextNotes : eventItem.adminNotes,
    });

    onNotify(
      'success',
      `Updated referral status to "${LEAD_STATUS_LABELS[nextStatus].label}".`
    );
  }

  function handleExportLedgerCsv() {
    const headers = [
      'Date',
      'Event Type',
      'Lead Status',
      'Partner Name',
      'Step Slot',
      'Founder Name',
      'Founder Email',
      'Startup Plan',
      'Country',
      'Claimed Domain',
      'Bounty / CPA Terms',
      'Intake Answers JSON',
    ];
    const rows = events.map((ev) => [
      ev.createdAt,
      ev.eventType,
      ev.leadStatus,
      `"${(ev.partnerName || '').replace(/"/g, '""')}"`,
      ev.slotKey,
      `"${(ev.founderName || '').replace(/"/g, '""')}"`,
      ev.founderEmail || '',
      `"${(ev.planTitle || '').replace(/"/g, '""')}"`,
      ev.countryCode,
      ev.selectedDomain || '',
      `"${(ev.estimatedBountyAmount || '').replace(/"/g, '""')}"`,
      `"${JSON.stringify(ev.intakeAnswersJson || {}).replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spf-partner-referrals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* TOP KPI BAR (Focus Canvas Standard) */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Active partner offers
            </span>
            <Handshake className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.activeOffers}
            </span>
            <span className="text-xs text-slate-400">
              of {stats.totalOffers} configured
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {stats.warmIntroPartnersCount} Warm Intros •{' '}
            {stats.totalOffers - stats.warmIntroPartnersCount} Affiliate Links
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Step slots assigned</span>
            <Layers className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-emerald-800">
              {stats.slotsCovered} / {stats.totalSlots}
            </span>
            <span className="text-xs text-slate-400">Module steps live</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Covers Module G Steps 1–6 + Modules A, C, D, E, J, K
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Outbound link clicks</span>
            <ArrowUpRight className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalClicks}
            </span>
            <span className="text-xs text-slate-400">via /api/go/[slug]</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Tracks plan ID, country &amp; claimed domain names
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Warm intro leads sent
            </span>
            <DollarSign className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalWarmLeads}
            </span>
            <span className="text-xs font-medium text-emerald-800">
              ({stats.bountiesDueOrPaid} converted)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Structured intake dossiers emailed to partners
          </p>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-NAVIGATION BAR */}
      {/* ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('DIRECTORY_BY_STEP')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'DIRECTORY_BY_STEP'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-line bg-surface text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>1. Partner Directory &amp; Slots ({offers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('WARM_INTRO_SIMULATOR')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'WARM_INTRO_SIMULATOR'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-line bg-surface text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>2. Warm Intro Simulator</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('LEADS_AND_CLICKS_LEDGER')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'LEADS_AND_CLICKS_LEDGER'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-line bg-surface text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            <DollarSign className="h-3.5 w-3.5" />
            <span>3. Clicks &amp; Bounty Ledger ({events.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('THREE_QUOTE_CONCIERGE')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'THREE_QUOTE_CONCIERGE'
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-line bg-surface text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>
              4. 3-Quote Concierge (
              {offers.filter((o) => o.isSupplierPartner).length} Suppliers)
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleRestoreDefaults}
            className="h-8 border-line bg-white text-xs text-slate-700 hover:bg-surface"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Restore Defaults
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => handleOpenNewPartnerModal()}
            className="h-8 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
            Add Partner
          </Button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: PARTNER DIRECTORY & STEP SLOT MAPPER */}
      {/* ===================================================================== */}
      {subTab === 'DIRECTORY_BY_STEP' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <Card className="border-line bg-white text-slate-900">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">
                    Search Partner, Slug or Bounty Note
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="e.g. Blacknight, Revolut, Company Bureau..."
                      className="border-line bg-white pl-8 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">
                    Filter by Module &amp; Step Slot
                  </Label>
                  <select
                    value={slotFilter}
                    onChange={(e) => setSlotFilter(e.target.value as any)}
                    className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900 outline-none focus:border-emerald-700"
                  >
                    <option value="ALL">All 15 Module &amp; Launchpad Slots</option>
                    {PARTNER_SLOT_DEFINITIONS.map((slot) => (
                      <option key={slot.slotKey} value={slot.slotKey}>
                        {slot.moduleBadge} — {slot.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">
                    Filter by Country Scope
                  </Label>
                  <select
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value as any)}
                    className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900 outline-none focus:border-emerald-700"
                  >
                    <option value="ALL_COUNTRIES">All Countries (IE, UK &amp; Global)</option>
                    <option value="ALL">🌍 ALL (Shown in Both IE &amp; UK)</option>
                    <option value="IE">🇮🇪 Ireland Only (IE)</option>
                    <option value="GB">🇬🇧 United Kingdom Only (GB)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">
                    Filter by Referral Action Mode
                  </Label>
                  <select
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value as any)}
                    className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900 outline-none focus:border-emerald-700"
                  >
                    <option value="ALL">All Referral Modes</option>
                    <option value="PAID_STRIPE_CONCIERGE">
                      💳 Paid Stripe Concierge Checkout (Answer Qs + Pay + Auto-Email)
                    </option>
                    <option value="WARM_INTRO_MODAL">
                      🤝 Warm Intro Intake Modal (Email Dossier)
                    </option>
                    <option value="AFFILIATE_LINK">
                      🔗 Outbound Affiliate Link (/api/go/[slug])
                    </option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Step-by-Step Slot Sections */}
          {PARTNER_SLOT_DEFINITIONS.filter((slotDef) =>
            slotFilter === 'ALL' ? true : slotDef.slotKey === slotFilter
          ).map((slotDef) => {
            const slotOffers = filteredOffers.filter(
              (o) => o.slotKey === slotDef.slotKey
            );

            if (
              (searchQuery.trim() ||
                countryFilter !== 'ALL_COUNTRIES' ||
                actionFilter !== 'ALL') &&
              slotOffers.length === 0
            ) {
              return null;
            }

            return (
              <Card
                key={slotDef.slotKey}
                className="overflow-hidden border-line bg-white text-slate-900"
              >
                <CardHeader className="border-b border-line bg-surface/60 px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          {slotDef.moduleBadge}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {slotDef.slotKey}
                        </span>
                        <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {slotOffers.length} Partner
                          {slotOffers.length === 1 ? '' : 's'} Assigned
                        </span>
                      </div>
                      <CardTitle className="text-sm font-bold text-slate-900">
                        {slotDef.stepNumberLabel} — {slotDef.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500">
                        {slotDef.whereItAppears}{' '}
                        <span className="font-medium text-emerald-800">
                          • {slotDef.monetizationTip}
                        </span>
                      </CardDescription>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleOpenNewPartnerModal(slotDef.slotKey)}
                      className="h-8 shrink-0 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add Partner to Step
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-4">
                  {slotOffers.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line bg-surface/50 p-4 text-xs text-slate-500">
                      <span>
                        No referral partners currently assigned to{' '}
                        <strong className="text-slate-800">
                          {slotDef.stepNumberLabel}
                        </strong>
                        .
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleOpenNewPartnerModal(slotDef.slotKey)
                        }
                        className="border-emerald-200 bg-white text-xs text-emerald-800 hover:bg-emerald-50"
                      >
                        + Assign First Partner to {slotDef.moduleBadge}
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      {slotOffers.map((offer) => {
                        const goShortlink = `/api/go/${offer.slug}`;
                        const questionCount =
                          offer.warmIntroQuestionsJson?.length ||
                          slotDef.defaultWarmIntroQuestions.length;

                        return (
                          <div
                            key={offer.id}
                            className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                              offer.isActive
                                ? 'border-line bg-white'
                                : 'border-line bg-surface/60 opacity-65'
                            }`}
                          >
                            <div className="space-y-2.5">
                              {/* Top row: Icon, Name, Badges */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-lg">
                                    {offer.logoEmoji}
                                  </span>
                                  <div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <h4 className="text-xs font-bold text-slate-900">
                                        {offer.name}
                                      </h4>
                                      <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                        {offer.countryScope === 'IE'
                                          ? '🇮🇪 IE Only'
                                          : offer.countryScope === 'GB'
                                            ? '🇬🇧 UK Only'
                                            : '🌍 IE + UK'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {offer.category}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1">
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      offer.actionType ===
                                      'PAID_STRIPE_CONCIERGE'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : offer.actionType ===
                                            'WARM_INTRO_MODAL'
                                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                                          : 'border-slate-200 bg-surface text-slate-700'
                                    }`}
                                  >
                                    {offer.actionType ===
                                    'PAID_STRIPE_CONCIERGE'
                                      ? `💳 Stripe (${offer.checkoutCurrency === 'GBP' ? '£' : '€'}${offer.checkoutPriceAmount || 150} + ${offer.checkoutAddonsJson?.length || 0} Add-Ons)`
                                      : offer.actionType === 'WARM_INTRO_MODAL'
                                        ? `🤝 Warm Intro (${questionCount} Qs)`
                                        : '🔗 Affiliate Link'}
                                  </span>
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                                    {offer.badgeText}
                                  </span>
                                </div>
                              </div>

                              {/* Headline & Description */}
                              <div className="space-y-1 rounded-lg border border-line bg-surface/60 p-2.5">
                                <div className="text-xs font-semibold text-slate-900">
                                  {offer.headline}
                                </div>
                                <p className="text-[11px] leading-relaxed text-slate-600">
                                  {offer.perkDescription}
                                </p>
                              </div>

                              {/* Referral Tracking / Warm Intro Routing Details */}
                              <div className="space-y-1.5 text-[11px]">
                                {offer.actionType === 'AFFILIATE_LINK' ? (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface/40 px-2.5 py-1.5">
                                    <div className="truncate text-slate-700">
                                      <span className="text-slate-400">
                                        Tracking Route:{' '}
                                      </span>
                                      <code className="font-semibold text-emerald-800">
                                        {goShortlink}
                                      </code>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(
                                            `${window.location.origin}${goShortlink}`
                                          );
                                          setCopiedSlug(offer.slug);
                                          setTimeout(
                                            () => setCopiedSlug(null),
                                            1800
                                          );
                                        }}
                                        className="inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-surface"
                                      >
                                        {copiedSlug === offer.slug ? (
                                          <>
                                            <Check className="h-3 w-3 text-emerald-700" />
                                            Copied
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="h-3 w-3" />
                                            Copy Link
                                          </>
                                        )}
                                      </button>
                                      <a
                                        href={`${goShortlink}?planId=admin-test&domain=example.ie`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-surface"
                                      >
                                        Test Redirect
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-2.5 py-1.5">
                                    <div className="truncate text-amber-950">
                                      <span className="text-amber-800">
                                        Warm Intro Email:{' '}
                                      </span>
                                      <code className="font-semibold">
                                        {offer.warmIntroRecipientEmail ||
                                          'partners@startuppreflight.com'}
                                      </code>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedSimPartnerId(offer.id);
                                        setSubTab('WARM_INTRO_SIMULATOR');
                                      }}
                                      className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-50"
                                    >
                                      <Eye className="h-3 w-3" />
                                      Test Intake ({questionCount})
                                    </button>
                                  </div>
                                )}

                                {/* Admin Private Deal / Commission Note */}
                                {offer.commissionBountySummary && (
                                  <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1 text-[11px] text-emerald-900">
                                    <span>
                                      <strong>Admin Bounty / Terms:</strong>{' '}
                                      {offer.commissionBountySummary}
                                    </span>
                                    {offer.promoCode && (
                                      <span className="rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                                        Code: {offer.promoCode}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Bottom Actions Row */}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                              <button
                                type="button"
                                onClick={() => handleToggleActive(offer)}
                                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  offer.isActive
                                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'bg-surface text-slate-500 hover:bg-slate-200/70'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {offer.isActive ? 'Active in Step' : 'Paused'}
                              </button>

                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setEditingOffer({
                                      ...offer,
                                      warmIntroQuestionsJson:
                                        offer.warmIntroQuestionsJson?.length > 0
                                          ? [...offer.warmIntroQuestionsJson]
                                          : [
                                              ...slotDef.defaultWarmIntroQuestions,
                                            ],
                                    })
                                  }
                                  className="h-7 border-line bg-white px-2.5 text-[11px] text-slate-700 hover:bg-surface"
                                >
                                  <Edit3 className="mr-1 h-3 w-3" />
                                  Edit Partner &amp; Questions
                                </Button>

                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteOffer(offer)}
                                  className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: WARM INTRO QUESTION & EMAIL SIMULATOR */}
      {/* ===================================================================== */}
      {subTab === 'WARM_INTRO_SIMULATOR' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Intake Form Simulator */}
          <Card className="border-line bg-white text-slate-900 lg:col-span-6">
            <CardHeader className="border-b border-line pb-4">
              <span className="w-fit rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-900">
                Interactive Intake Modal Preview
              </span>
              <CardTitle className="mt-1 text-base font-bold text-slate-900">
                Test What Founders See When Requesting a Warm Intro
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Select any partner below to inspect or test the step-specific
                questions asked before our system emails the partner.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700">
                  Select Partner to Preview / Simulate
                </Label>
                <select
                  value={simPartner?.id || ''}
                  onChange={(e) => {
                    setSelectedSimPartnerId(e.target.value);
                    setSimAnswers({});
                  }}
                  className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900 outline-none focus:border-emerald-700"
                >
                  {offers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.logoEmoji} {o.name} ({getSlotDefinition(o.slotKey).moduleBadge}) —{' '}
                      {o.actionType === 'WARM_INTRO_MODAL'
                        ? 'Warm Intro Modal'
                        : 'Affiliate Link'}
                    </option>
                  ))}
                </select>
              </div>

              {simPartner && (
                <form
                  onSubmit={handleSendSimulatedWarmIntro}
                  className="space-y-4 rounded-xl border border-line bg-surface/50 p-4"
                >
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {simPartner.logoEmoji} {simPartner.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {getSlotDefinition(simPartner.slotKey).stepNumberLabel} •
                        Routes to:{' '}
                        <span className="font-mono font-semibold text-emerald-800">
                          {simPartner.warmIntroRecipientEmail ||
                            'partners@startuppreflight.com'}
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setEditingOffer({
                          ...simPartner,
                          warmIntroQuestionsJson: [...simQuestions],
                        })
                      }
                      className="h-7 border-line bg-white text-[11px] text-emerald-800 hover:bg-surface"
                    >
                      <Edit3 className="mr-1 h-3 w-3" />
                      Customize Questions
                    </Button>
                  </div>

                  {/* Auto-Pulled Founder Context */}
                  <div className="space-y-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Auto-Pulled from Founder’s Plan (Zero Typing Required)
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div>
                        <Label className="text-[10px] text-slate-600">
                          Founder Name
                        </Label>
                        <Input
                          value={simFounderName}
                          onChange={(e) => setSimFounderName(e.target.value)}
                          className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] text-slate-600">
                          Founder Email (CC’d)
                        </Label>
                        <Input
                          value={simFounderEmail}
                          onChange={(e) => setSimFounderEmail(e.target.value)}
                          className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] text-slate-600">
                          HQ Jurisdiction
                        </Label>
                        <select
                          value={simCountry}
                          onChange={(e) =>
                            setSimCountry(e.target.value as 'IE' | 'GB')
                          }
                          className="mt-0.5 h-8 w-full rounded-md border border-line bg-white px-2 text-xs text-slate-900"
                        >
                          <option value="IE">🇮🇪 Ireland (CRO)</option>
                          <option value="GB">🇬🇧 UK (Companies House)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Step-Specific Intake Questions */}
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-slate-900">
                      Step-Specific Intake Questions ({simQuestions.length})
                    </div>
                    {simQuestions.length === 0 ? (
                      <div className="rounded-lg border border-line bg-white p-3 text-xs text-slate-500">
                        This partner currently uses direct link mode. Click{' '}
                        <strong>Customize Questions</strong> above to add intake
                        questions if switching to Warm Intro mode.
                      </div>
                    ) : (
                      simQuestions.map((q, idx) => (
                        <div key={q.id} className="space-y-1">
                          <Label className="text-xs text-slate-700">
                            {idx + 1}. {q.label}
                            {q.required && (
                              <span className="ml-1 text-amber-600">*</span>
                            )}
                          </Label>
                          {q.type === 'SELECT' && Array.isArray(q.options) ? (
                            <select
                              value={simAnswers[q.id] || q.options[0] || ''}
                              onChange={(e) =>
                                setSimAnswers({
                                  ...simAnswers,
                                  [q.id]: e.target.value,
                                })
                              }
                              className="h-9 w-full rounded-md border border-line bg-white px-3 text-xs text-slate-900"
                            >
                              {q.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Input
                              value={simAnswers[q.id] || ''}
                              onChange={(e) =>
                                setSimAnswers({
                                  ...simAnswers,
                                  [q.id]: e.target.value,
                                })
                              }
                              placeholder={
                                q.placeholder || 'Enter founder response...'
                              }
                              className="border-line bg-white text-xs text-slate-900"
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={isSendingSimIntro}
                    className="w-full bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    {isSendingSimIntro
                      ? 'Dispatching Warm Intro Email...'
                      : 'Send Test Warm Intro & Log in Ledger'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Right Column: Live Outbound Partner Email Dossier Preview */}
          <Card className="border-line bg-white text-slate-900 lg:col-span-6">
            <CardHeader className="border-b border-line pb-4">
              <span className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                Live Outbound Email Preview
              </span>
              <CardTitle className="mt-1 text-base font-bold text-slate-900">
                What the Partner &amp; Founder Receive via Email
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Sent via Resend from{' '}
                <code>Startup Preflight &lt;noreply@startuppreflight.com&gt;</code>{' '}
                with Reply-To &amp; CC set to the founder.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {simPartner && (
                <div className="space-y-4 rounded-xl border border-line bg-surface/50 p-5 text-slate-900">
                  <div className="space-y-1 border-b border-line pb-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500">To:</span>{' '}
                      <span className="font-mono text-slate-900">
                        {simPartner.warmIntroRecipientEmail ||
                          'partners@startuppreflight.com'}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">
                        CC / Reply-To:
                      </span>{' '}
                      <span className="font-mono text-emerald-800">
                        {simFounderName} &lt;{simFounderEmail}&gt;
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">
                        Subject:
                      </span>{' '}
                      <strong>
                        [Startup Preflight Warm Intro] {simFounderName} (
                        {simPlanTitle}) × {simPartner.name}
                      </strong>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-900 p-4 text-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Startup Preflight • Verified Partner Warm Intro
                    </div>
                    <div className="mt-1 text-sm font-bold">
                      Founder Setup Request: {simPartner.name}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">
                    Hi <strong>{simPartner.name}</strong> team,
                    <br />
                    <br />
                    Please meet <strong>{simFounderName}</strong> (
                    <span className="text-emerald-700 underline">
                      {simFounderEmail}
                    </span>
                    ), who is configuring their operational foundations in{' '}
                    <strong>
                      {getSlotDefinition(simPartner.slotKey).stepNumberLabel}
                    </strong>{' '}
                    and requested a fast-track warm introduction.
                  </p>

                  <div className="space-y-1 rounded-lg border border-line bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Submitted Setup Intake Dossier
                    </div>
                    {simQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="flex justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0"
                      >
                        <span className="font-medium text-slate-600">
                          {q.label}:
                        </span>
                        <span className="text-right font-bold text-slate-900">
                          {simAnswers[q.id] ||
                            (q.options && q.options[0]) ||
                            q.placeholder ||
                            '—'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-line pt-2 text-[11px] text-slate-500">
                    Reply-All to this email to connect directly with{' '}
                    {simFounderName}.
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: CLICKS, WARM INTRO LEADS & BOUNTY LEDGER */}
      {/* ===================================================================== */}
      {subTab === 'LEADS_AND_CLICKS_LEDGER' && (
        <Card className="border-line bg-white text-slate-900">
          <CardHeader className="border-b border-line pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Partner Referral Clicks, Warm Intro Leads &amp; CPA Bounty
                  Ledger
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Track every founder warm intro and outbound `/api/go/[slug]`
                  click, inspect submitted company formation details, and mark
                  bounties paid.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-full border border-line bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('ALL')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      ledgerFilter === 'ALL'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({events.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('PAID_CONCIERGE_ORDER')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      ledgerFilter === 'PAID_CONCIERGE_ORDER'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Paid Orders ({stats.totalPaidOrders})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('WARM_INTRO_LEAD')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      ledgerFilter === 'WARM_INTRO_LEAD'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Warm Intros ({stats.totalWarmLeads})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('AFFILIATE_CLICK')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      ledgerFilter === 'AFFILIATE_CLICK'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Link Clicks ({stats.totalClicks})
                  </button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportLedgerCsv}
                  className="h-8 border-line bg-white text-xs text-slate-700 hover:bg-surface"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            {events.length === 0 ? (
              <div className="space-y-2 rounded-xl border border-dashed border-line bg-surface/50 p-8 text-center">
                <p className="text-xs text-slate-500">
                  No referral clicks or warm intro leads recorded yet.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setSubTab('WARM_INTRO_SIMULATOR')}
                  className="bg-emerald-700 text-xs text-white hover:bg-emerald-800"
                >
                  Send a Test Warm Intro in the Simulator
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {events
                  .filter((ev) =>
                    ledgerFilter === 'ALL' ? true : ev.eventType === ledgerFilter
                  )
                  .map((ev) => {
                    const isExpanded = expandedEventId === ev.id;
                    const answerEntries = Object.entries(
                      ev.intakeAnswersJson || {}
                    );

                    return (
                      <div
                        key={ev.id}
                        className="space-y-3 rounded-xl border border-line bg-surface/40 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  ev.eventType === 'PAID_CONCIERGE_ORDER'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : ev.eventType === 'WARM_INTRO_LEAD'
                                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                                      : 'border-line bg-white text-slate-700'
                                }`}
                              >
                                {ev.eventType === 'PAID_CONCIERGE_ORDER'
                                  ? '💳 Paid Stripe Concierge Order'
                                  : ev.eventType === 'WARM_INTRO_LEAD'
                                    ? '🤝 Warm Intro Dossier'
                                    : '🔗 Outbound Affiliate Click'}
                              </span>
                              <span className="text-xs font-bold text-slate-900">
                                {ev.partnerName}
                              </span>
                              <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                {getSlotDefinition(ev.slotKey).moduleBadge}
                              </span>
                              {ev.selectedDomain && (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-800">
                                  Domain: {ev.selectedDomain}
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-slate-700">
                              <strong>
                                {ev.founderName || 'Anonymous Founder'}
                              </strong>{' '}
                              {ev.founderEmail ? `(${ev.founderEmail})` : ''} •{' '}
                              <span className="text-slate-500">
                                Plan: {ev.planTitle || ev.planId || 'Direct'}
                              </span>{' '}
                              •{' '}
                              <span className="text-slate-400">
                                {new Date(ev.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={ev.leadStatus}
                              onChange={(e) =>
                                handleUpdateLeadStatus(
                                  ev,
                                  e.target.value as ReferralLeadStatus
                                )
                              }
                              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                            >
                              <option value="CLICKED">Link Clicked</option>
                              <option value="INTRO_SENT">
                                Warm Intro Sent
                              </option>
                              <option value="PARTNER_CONTACTED">
                                Partner Contacted Founder
                              </option>
                              <option value="CONVERTED_BOUNTY_DUE">
                                Converted • Bounty Due
                              </option>
                              <option value="BOUNTY_PAID">
                                Bounty Paid ✅
                              </option>
                              <option value="ARCHIVED">Archived</option>
                            </select>

                            {answerEntries.length > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setExpandedEventId(isExpanded ? null : ev.id)
                                }
                                className="h-8 border-line bg-white text-xs text-emerald-800 hover:bg-surface"
                              >
                                {isExpanded
                                  ? 'Hide Intake Answers'
                                  : `View Intake Answers (${answerEntries.length})`}
                              </Button>
                            )}
                          </div>
                        </div>

                        {ev.estimatedBountyAmount && (
                          <div className="text-[11px] text-emerald-800">
                            Expected Bounty / Commission:{' '}
                            <strong>{ev.estimatedBountyAmount}</strong>
                          </div>
                        )}

                        {isExpanded && answerEntries.length > 0 && (
                          <div className="space-y-1.5 rounded-lg border border-line bg-white p-3">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                              Submitted Founder Intake Answers
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {answerEntries.map(([k, v]) => (
                                <div
                                  key={k}
                                  className="rounded border border-line bg-surface/60 p-2 text-xs"
                                >
                                  <div className="text-[10px] uppercase text-slate-400">
                                    {k.replace(/_/g, ' ')}
                                  </div>
                                  <div className="mt-0.5 font-semibold text-slate-900">
                                    {v}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: 3-QUOTE CONCIERGE NETWORK & INBOUND RFPS */}
      {/* ===================================================================== */}
      {subTab === 'THREE_QUOTE_CONCIERGE' && (
        <div className="space-y-6">
          {/* Top Info Banner */}
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-base font-bold text-slate-900">
                    3-Quote Concierge Supplier Network &amp; RFP Dispatch Queue
                  </h3>
                </div>
                <p className="max-w-3xl text-xs leading-relaxed text-slate-500">
                  Irish LEO requires 3 written quotes for items ≥ €1,000. When a founder requests quotes in Module D (Dev/Build) or Module E (Equipment), our automated engine matches the top 3 vetted suppliers, generates cryptographic magic links, and emails them. Suppliers submit quotes directly without passwords, automatically attaching into the founder&apos;s Module L grant pack.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    handleOpenNewPartnerModal('MOD_D_STEP_3_TECH_AGENCY_QUOTES');
                    setEditingOffer((prev) =>
                      prev
                        ? {
                            ...prev,
                            isSupplierPartner: true,
                            supplierCategory: 'DEV_AGENCY',
                            dispatchEmail: 'quotes@partner.ie',
                          }
                        : null
                    );
                  }}
                  className="bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
                  Enroll New Supplier Partner
                </Button>
              </div>
            </div>

            {/* Quick Supplier Stats */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
              <div className="rounded-xl border border-line bg-surface/60 p-3">
                <div className="text-[11px] text-slate-500">
                  Active suppliers
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {offers.filter((o) => o.isSupplierPartner && o.isActive).length}
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface/60 p-3">
                <div className="text-[11px] text-slate-500">
                  Dev &amp; tech agencies
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-800">
                  {
                    offers.filter(
                      (o) =>
                        o.isSupplierPartner &&
                        o.supplierCategory === 'DEV_AGENCY'
                    ).length
                  }
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface/60 p-3">
                <div className="text-[11px] text-slate-500">
                  Equipment suppliers
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {
                    offers.filter(
                      (o) =>
                        o.isSupplierPartner &&
                        o.supplierCategory === 'EQUIPMENT_SUPPLIER'
                    ).length
                  }
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface/60 p-3">
                <div className="text-[11px] text-slate-500">
                  Total RFPs dispatched
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {quoteRfps.length}
                </div>
              </div>
            </div>
          </div>

          {/* Enrolled Suppliers Table */}
          <Card className="border-line bg-white text-slate-900">
            <CardHeader className="border-b border-line pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900">
                    Enrolled Supplier Directory
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Partners configured with RFPs inbox and active category matching.
                  </CardDescription>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {offers.filter((o) => o.isSupplierPartner).length} Enrolled
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {offers
                  .filter((o) => o.isSupplierPartner)
                  .map((sup) => (
                    <div
                      key={sup.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-surface/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-lg">
                          {sup.logoEmoji || '🏢'}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {sup.name}
                            </span>
                            <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-slate-700">
                              {sup.supplierCategory || 'DEV_AGENCY'}
                            </span>
                            <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] text-slate-500">
                              {sup.countryScope === 'ALL'
                                ? '🌍 All'
                                : sup.countryScope === 'IE'
                                  ? '🇮🇪 Ireland'
                                  : '🇬🇧 UK'}
                            </span>
                            {sup.isActive ? (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                Active in Pool
                              </span>
                            ) : (
                              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-slate-500">
                                Paused
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <span>
                              Quotes Inbox:{' '}
                              <strong className="font-mono text-slate-800">
                                {sup.dispatchEmail || 'None configured'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>
                              Dispatched this month:{' '}
                              <strong className="text-slate-800">
                                {sup.rfpsDispatchedThisMonth || 0}
                              </strong>{' '}
                              / {sup.monthlyRfpCap || 10} cap
                            </span>
                            {sup.commissionBountySummary && (
                              <>
                                <span>•</span>
                                <span className="font-medium text-emerald-800">
                                  Bounty: {sup.commissionBountySummary}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingOffer(sup)}
                          className="h-7 border-line bg-white text-xs text-slate-700 hover:bg-surface"
                        >
                          <Edit3 className="mr-1 h-3 w-3" />
                          Edit Supplier
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleActive(sup)}
                          className={`h-7 text-xs ${
                            sup.isActive
                              ? 'text-amber-800 hover:bg-amber-50'
                              : 'text-emerald-800 hover:bg-emerald-50'
                          }`}
                        >
                          {sup.isActive ? 'Pause' : 'Activate'}
                        </Button>
                      </div>
                    </div>
                  ))}

                {offers.filter((o) => o.isSupplierPartner).length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No partners have been enrolled in the 3-Quote Supplier Network yet. Click &quot;Enroll New Supplier Partner&quot; or edit an existing partner to enroll them.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Inbound Dispatched RFPs & Live Magic Links */}
          <Card className="border-line bg-white text-slate-900">
            <CardHeader className="border-b border-line pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900">
                    Live Inbound RFPs &amp; Supplier Response Queue
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Real-time tracking of quote requests dispatched by founders and partner magic links.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIsLoadingRfps(true);
                    getAdminQuoteRfpsAction()
                      .then((res) => {
                        if (res.ok) setQuoteRfps(res.rfps);
                      })
                      .finally(() => setIsLoadingRfps(false));
                  }}
                  className="h-7 border-line bg-white text-xs text-slate-700 hover:bg-surface"
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  Refresh RFPs
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {isLoadingRfps ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Loading dispatched quote requests...
                </div>
              ) : quoteRfps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface/50 p-8 text-center">
                  <FileCheck2 className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    No quote requests dispatched yet.
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    When founders click &quot;Request 3 Quotes&quot; in Module D or Module E, dispatched RFPs and magic link tokens will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {quoteRfps.map((rfp) => (
                    <div
                      key={rfp.id}
                      className="space-y-3 rounded-xl border border-line bg-surface/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {rfp.projectTitle}
                            </span>
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              {rfp.rfpCategory}
                            </span>
                            <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] text-slate-600">
                              {rfp.targetCountryCode} • {rfp.currency}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                rfp.quotesReceivedCount >= 3
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-900'
                              }`}
                            >
                              {rfp.quotesReceivedCount} of 3 Quotes Uploaded
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>
                              Founder: <strong className="text-slate-900">{rfp.founderContactInfo.name}</strong> ({rfp.founderContactInfo.companyName})
                            </span>
                            <span>•</span>
                            <span>{rfp.founderContactInfo.email}</span>
                            <span>•</span>
                            <span>Budget: <strong className="text-emerald-800">{rfp.budgetRange}</strong></span>
                            <span>•</span>
                            <span>Timeline: {rfp.targetDeliveryTimeline}</span>
                            <span>•</span>
                            <span>{new Date(rfp.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Scope Summary Preview */}
                      <div className="rounded-lg border border-line bg-white p-2.5 text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">Scope: </span>
                        {rfp.scopeSummary}
                      </div>

                      {/* Dispatched Partners & Magic Link Tokens */}
                      <div className="space-y-2 border-t border-line pt-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Dispatched Partners &amp; Magic Links
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {rfp.partnerResponses.map((resp) => {
                            const magicUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/quotes/submit/${resp.magicToken}`;
                            const isSubmitted = resp.status === 'QUOTE_SUBMITTED';

                            return (
                              <div
                                key={resp.id}
                                className={`space-y-2 rounded-lg border p-3 ${
                                  isSubmitted
                                    ? 'border-emerald-200 bg-emerald-50/50'
                                    : 'border-line bg-white'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5">
                                    <span>{resp.partnerLogo}</span>
                                    <span className="text-xs font-semibold text-slate-900">
                                      {resp.partnerName}
                                    </span>
                                  </div>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                                      isSubmitted
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-surface text-slate-500'
                                    }`}
                                  >
                                    {resp.status}
                                  </span>
                                </div>

                                {isSubmitted ? (
                                  <div className="space-y-1 text-xs">
                                    <div className="font-bold text-emerald-800">
                                      Net Quote: {resp.quoteCurrency} {resp.quoteAmountNet}
                                      {resp.estimatedWeeks && ` (${resp.estimatedWeeks} wks)`}
                                    </div>
                                    {resp.quoteFileUrl && (
                                      <a
                                        href={resp.quoteFileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center text-[11px] font-medium text-emerald-800 hover:underline"
                                      >
                                        <ExternalLink className="mr-1 h-3 w-3" />
                                        View Quote PDF ({resp.quoteFileName || 'Document'})
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between pt-1">
                                    <span className="max-w-[140px] truncate font-mono text-[10px] text-slate-400">
                                      Token: {resp.magicToken.slice(0, 10)}...
                                    </span>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        navigator.clipboard.writeText(magicUrl);
                                        setCopiedMagicLink(resp.magicToken);
                                        setTimeout(() => setCopiedMagicLink(null), 2000);
                                        onNotify('success', 'Magic Link copied to clipboard!');
                                      }}
                                      className="h-6 px-1.5 text-[10px] text-emerald-800 hover:bg-emerald-50"
                                    >
                                      {copiedMagicLink === resp.magicToken ? (
                                        <>
                                          <Check className="mr-1 h-3 w-3 text-emerald-700" />
                                          Copied!
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="mr-1 h-3 w-3" />
                                          Copy Link
                                        </>
                                      )}
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CREATE / EDIT PARTNER OFFER MODAL (WITH WARM INTRO QUESTION BUILDER) */}
      {/* ===================================================================== */}
      {editingOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
          <div className="my-8 max-h-[90vh] w-full max-w-4xl space-y-6 overflow-y-auto rounded-2xl border border-line bg-white p-6 text-slate-900 shadow-2xl scroll-thin">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                  Partner Referral &amp; Slot Configurator
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                  {editingOffer.id
                    ? `Edit Partner: ${editingOffer.name}`
                    : 'Add New Partner Offer to Module Step'}
                </h3>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditingOffer(null)}
                className="text-slate-400 hover:bg-surface hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSavePartnerOffer} className="space-y-6">
              {/* SECTION 1: WHERE DOES THIS PARTNER GO? */}
              <div className="space-y-4 rounded-xl border border-line bg-surface/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  1. Step Placement &amp; Country Targeting
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs text-slate-700">
                      Which Module &amp; Step Should This Partner Appear In?
                    </Label>
                    <select
                      value={editingOffer.slotKey}
                      onChange={(e) => {
                        const nextSlot = e.target.value as PartnerSlotKey;
                        const slotDef = getSlotDefinition(nextSlot);
                        setEditingOffer({
                          ...editingOffer,
                          slotKey: nextSlot,
                          warmIntroQuestionsJson:
                            editingOffer.warmIntroQuestionsJson.length > 0
                              ? editingOffer.warmIntroQuestionsJson
                              : [...slotDef.defaultWarmIntroQuestions],
                        });
                      }}
                      className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900"
                    >
                      {PARTNER_SLOT_DEFINITIONS.map((slot) => (
                        <option key={slot.slotKey} value={slot.slotKey}>
                          {slot.moduleBadge} — {slot.stepNumberLabel} (
                          {slot.title})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-emerald-800">
                      📍{' '}
                      {getSlotDefinition(editingOffer.slotKey).whereItAppears}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Country Visibility Scope
                    </Label>
                    <select
                      value={editingOffer.countryScope}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          countryScope: e.target.value as PartnerCountryScope,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900"
                    >
                      <option value="ALL">🌍 ALL (Ireland, UK &amp; Global)</option>
                      <option value="IE">🇮🇪 Ireland Founders Only (IE)</option>
                      <option value="GB">🇬🇧 UK Founders Only (GB)</option>
                    </select>
                  </div>
                </div>

                {/* 3-Quote Supplier Network Assignment */}
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <FileCheck2 className="h-4 w-4 text-amber-800" />
                        <span className="text-xs font-bold text-amber-950">
                          3-Quote Concierge Automated Supplier Network
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        When enabled, this partner is enrolled in the automated 3-quote dispatch algorithm for grant candidates.
                      </p>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        checked={editingOffer.isSupplierPartner || false}
                        onChange={(e) =>
                          setEditingOffer({
                            ...editingOffer,
                            isSupplierPartner: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-emerald-700"
                      />
                      <span>Active Supplier</span>
                    </label>
                  </div>

                  {editingOffer.isSupplierPartner && (
                    <div className="grid grid-cols-1 gap-3 border-t border-amber-200/70 pt-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">Supplier Category</Label>
                        <select
                          value={editingOffer.supplierCategory || 'DEV_AGENCY'}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              supplierCategory: e.target.value as QuoteSupplierCategory,
                            })
                          }
                          className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-xs text-slate-900"
                        >
                          <option value="DEV_AGENCY">💻 Dev &amp; Tech Agency (Full-Stack / Mobile)</option>
                          <option value="NO_CODE_STUDIO">⚡ No-Code Studio (Webflow / Bubble / Shopify)</option>
                          <option value="EQUIPMENT_SUPPLIER">🏭 Equipment &amp; Machinery Supplier</option>
                          <option value="BRANDING_DESIGN">🎨 Branding &amp; Packaging Agency</option>
                          <option value="OTHER">📦 Other Supplier</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">RFPs Inbox Email *</Label>
                        <Input
                          value={editingOffer.dispatchEmail || ''}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              dispatchEmail: e.target.value,
                            })
                          }
                          placeholder="e.g. quotes@agency.ie"
                          className="border-line bg-white font-mono text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">Monthly RFP Cap</Label>
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={editingOffer.monthlyRfpCap ?? 10}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              monthlyRfpCap: Number(e.target.value) || 10,
                            })
                          }
                          className="border-line bg-white text-xs text-slate-900"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION 2: PARTNER CARD DISPLAY DETAILS */}
              <div className="space-y-4 rounded-xl border border-line bg-surface/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  2. Partner Card Copy &amp; Founder Perk Info
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">Logo Emoji</Label>
                    <Input
                      value={editingOffer.logoEmoji}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          logoEmoji: e.target.value,
                        })
                      }
                      placeholder="⚡"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs text-slate-700">
                      Partner Name *
                    </Label>
                    <Input
                      value={editingOffer.name}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          name: e.target.value,
                        })
                      }
                      placeholder="e.g. Company Bureau Formations / Blacknight"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Tracking Slug (/api/go/[slug])
                    </Label>
                    <Input
                      value={editingOffer.slug}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          slug: e.target.value,
                        })
                      }
                      placeholder="auto-generated-from-name"
                      className="border-line bg-white font-mono text-xs text-emerald-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Category Label
                    </Label>
                    <Input
                      value={editingOffer.category}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          category: e.target.value,
                        })
                      }
                      placeholder="e.g. Accredited Domain Registrar"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Green Perk Badge Text
                    </Label>
                    <Input
                      value={editingOffer.badgeText}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          badgeText: e.target.value,
                        })
                      }
                      placeholder="e.g. 90% Off for 6 Months"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Optional Promo Code to Copy
                    </Label>
                    <Input
                      value={editingOffer.promoCode || ''}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          promoCode: e.target.value,
                        })
                      }
                      placeholder="e.g. PREFLIGHT2026"
                      className="border-line bg-white font-mono text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700">
                    Headline Hook *
                  </Label>
                  <Input
                    value={editingOffer.headline}
                    onChange={(e) =>
                      setEditingOffer({
                        ...editingOffer,
                        headline: e.target.value,
                      })
                    }
                    placeholder="e.g. Fast-Track LTD Incorporation + Revenue Tax Registration"
                    className="border-line bg-white text-xs text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700">
                    Perk &amp; Benefit Description
                  </Label>
                  <textarea
                    rows={2}
                    value={editingOffer.perkDescription}
                    onChange={(e) =>
                      setEditingOffer({
                        ...editingOffer,
                        perkDescription: e.target.value,
                      })
                    }
                    placeholder="Explain why founders should use this partner and what perk they unlock..."
                    className="w-full rounded-lg border border-line bg-white p-2.5 text-xs text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Trust Factor Footnote
                    </Label>
                    <Input
                      value={editingOffer.trustFactor}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          trustFactor: e.target.value,
                        })
                      }
                      placeholder="e.g. Central Bank of Ireland & FCA Regulated"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      CTA Button Label
                    </Label>
                    <Input
                      value={editingOffer.actionLabel}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          actionLabel: e.target.value,
                        })
                      }
                      placeholder="e.g. Claim Domain on Blacknight"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: REFERRAL MODE (AFFILIATE LINK vs WARM INTRO MODAL vs PAID STRIPE CONCIERGE) */}
              <div className="space-y-4 rounded-xl border border-line bg-surface/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    3. Referral Action Mode, Stripe Checkout Pricing &amp; Intake Questions
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingOffer({
                          ...editingOffer,
                          actionType: 'AFFILIATE_LINK',
                        })
                      }
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        editingOffer.actionType === 'AFFILIATE_LINK'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-line bg-white text-slate-600'
                      }`}
                    >
                      🔗 External Affiliate Link (/api/go/[slug])
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const defaultQs = getSlotDefinition(
                          editingOffer.slotKey
                        ).defaultWarmIntroQuestions;
                        setEditingOffer({
                          ...editingOffer,
                          actionType: 'WARM_INTRO_MODAL',
                          warmIntroQuestionsJson:
                            editingOffer.warmIntroQuestionsJson.length > 0
                              ? editingOffer.warmIntroQuestionsJson
                              : [...defaultQs],
                        });
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        editingOffer.actionType === 'WARM_INTRO_MODAL'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-line bg-white text-slate-600'
                      }`}
                    >
                      🤝 Free Warm Intro Modal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const defaultQs = getSlotDefinition(
                          editingOffer.slotKey
                        ).defaultWarmIntroQuestions;
                        setEditingOffer({
                          ...editingOffer,
                          actionType: 'PAID_STRIPE_CONCIERGE',
                          checkoutPriceAmount:
                            editingOffer.checkoutPriceAmount || 150,
                          checkoutCurrency:
                            editingOffer.checkoutCurrency || 'EUR',
                          checkoutAddonsJson:
                            editingOffer.checkoutAddonsJson || [],
                          warmIntroQuestionsJson:
                            editingOffer.warmIntroQuestionsJson.length > 0
                              ? editingOffer.warmIntroQuestionsJson
                              : [...defaultQs],
                        });
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        editingOffer.actionType === 'PAID_STRIPE_CONCIERGE'
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-line bg-white text-slate-600'
                      }`}
                    >
                      💳 Paid Stripe Concierge (Questions → Stripe → Auto-Email)
                    </button>
                  </div>
                </div>

                {editingOffer.actionType === 'PAID_STRIPE_CONCIERGE' && (
                  <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <div className="text-xs font-bold text-emerald-900">
                      Stripe Checkout Package Pricing &amp; Optional Add-Ons
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">
                          Base Checkout Price (Whole Units, e.g. 150) *
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          value={editingOffer.checkoutPriceAmount ?? 150}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              checkoutPriceAmount: Number(e.target.value) || 0,
                            })
                          }
                          className="border-line bg-white font-mono text-xs font-bold text-emerald-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">
                          Checkout Currency
                        </Label>
                        <select
                          value={editingOffer.checkoutCurrency || 'EUR'}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              checkoutCurrency: e.target.value,
                            })
                          }
                          className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-slate-900"
                        >
                          <option value="EUR">EUR (€ Euro)</option>
                          <option value="GBP">GBP (£ British Pound)</option>
                          <option value="USD">USD ($ US Dollar)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-700">
                          Primary Checkout Button Label
                        </Label>
                        <Input
                          value={editingOffer.actionLabel}
                          onChange={(e) =>
                            setEditingOffer({
                              ...editingOffer,
                              actionLabel: e.target.value,
                            })
                          }
                          placeholder="Incorporate My Company — €150"
                          className="border-line bg-white text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    {/* Optional Add-Ons Builder */}
                    <div className="space-y-2 border-t border-emerald-200/70 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-xs font-semibold text-emerald-900">
                          Optional Checkout Add-Ons ({(editingOffer.checkoutAddonsJson || []).length})
                        </Label>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            setEditingOffer({
                              ...editingOffer,
                              checkoutAddonsJson: [
                                ...(editingOffer.checkoutAddonsJson || []),
                                {
                                  id: `addon_${Date.now()}`,
                                  label: 'Virtual Registered Office Address (12 Months)',
                                  description: 'Official Dublin / London registered office address & statutory mail forwarding.',
                                  priceAmount: 150,
                                },
                              ],
                            })
                          }
                          className="h-7 bg-emerald-700 text-[11px] text-white hover:bg-emerald-800"
                        >
                          + Add Optional Upsell Add-On
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {(editingOffer.checkoutAddonsJson || []).map(
                          (addon, aIdx) => (
                            <div
                              key={addon.id}
                              className="grid grid-cols-1 items-center gap-2 rounded-lg border border-line bg-white p-3 sm:grid-cols-12"
                            >
                              <div className="sm:col-span-4">
                                <Label className="text-[10px] text-slate-500">
                                  Add-On Title
                                </Label>
                                <Input
                                  value={addon.label}
                                  onChange={(e) => {
                                    const nextAddons = [
                                      ...(editingOffer.checkoutAddonsJson || []),
                                    ];
                                    nextAddons[aIdx] = {
                                      ...addon,
                                      label: e.target.value,
                                    };
                                    setEditingOffer({
                                      ...editingOffer,
                                      checkoutAddonsJson: nextAddons,
                                    });
                                  }}
                                  className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-5">
                                <Label className="text-[10px] text-slate-500">
                                  Description
                                </Label>
                                <Input
                                  value={addon.description}
                                  onChange={(e) => {
                                    const nextAddons = [
                                      ...(editingOffer.checkoutAddonsJson || []),
                                    ];
                                    nextAddons[aIdx] = {
                                      ...addon,
                                      description: e.target.value,
                                    };
                                    setEditingOffer({
                                      ...editingOffer,
                                      checkoutAddonsJson: nextAddons,
                                    });
                                  }}
                                  className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <Label className="text-[10px] text-slate-500">
                                  + Price ({editingOffer.checkoutCurrency || 'EUR'})
                                </Label>
                                <Input
                                  type="number"
                                  min={0}
                                  value={addon.priceAmount}
                                  onChange={(e) => {
                                    const nextAddons = [
                                      ...(editingOffer.checkoutAddonsJson || []),
                                    ];
                                    nextAddons[aIdx] = {
                                      ...addon,
                                      priceAmount: Number(e.target.value) || 0,
                                    };
                                    setEditingOffer({
                                      ...editingOffer,
                                      checkoutAddonsJson: nextAddons,
                                    });
                                  }}
                                  className="mt-0.5 h-8 border-line bg-white font-mono text-xs font-bold text-emerald-800"
                                />
                              </div>
                              <div className="flex justify-end pt-4 sm:col-span-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    const nextAddons = (
                                      editingOffer.checkoutAddonsJson || []
                                    ).filter((_, idx) => idx !== aIdx);
                                    setEditingOffer({
                                      ...editingOffer,
                                      checkoutAddonsJson: nextAddons,
                                    });
                                  }}
                                  className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700">
                    Destination Referral URL (Supports{' '}
                    <code className="text-emerald-800">{'{domain}'}</code>,{' '}
                    <code className="text-emerald-800">{'{planId}'}</code>,{' '}
                    <code className="text-emerald-800">{'{country}'}</code>{' '}
                    macros)
                  </Label>
                  <Input
                    value={editingOffer.referralUrl}
                    onChange={(e) =>
                      setEditingOffer({
                        ...editingOffer,
                        referralUrl: e.target.value,
                      })
                    }
                    placeholder="https://www.blacknight.com/domain-registration/?domain={domain}&subid={planId}"
                    className="border-line bg-white font-mono text-xs text-slate-900"
                  />
                </div>

                {(editingOffer.actionType === 'WARM_INTRO_MODAL' ||
                  editingOffer.actionType === 'PAID_STRIPE_CONCIERGE') && (
                  <div className="space-y-4 border-t border-line pt-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-slate-700">
                        Partner Recipient Email (Where the Warm Intro Dossier is
                        Sent)
                      </Label>
                      <Input
                        value={editingOffer.warmIntroRecipientEmail || ''}
                        onChange={(e) =>
                          setEditingOffer({
                            ...editingOffer,
                            warmIntroRecipientEmail: e.target.value,
                          })
                        }
                        placeholder="e.g. newbusiness@companyformations.ie"
                        className="border-line bg-white font-mono text-xs text-slate-900"
                      />
                    </div>

                    {/* Question Builder */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-xs font-bold text-slate-900">
                          Questions Asked to Founder Before Sending Warm Intro (
                          {editingOffer.warmIntroQuestionsJson.length})
                        </Label>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setEditingOffer({
                                ...editingOffer,
                                warmIntroQuestionsJson: [
                                  ...getSlotDefinition(editingOffer.slotKey)
                                    .defaultWarmIntroQuestions,
                                ],
                              })
                            }
                            className="h-7 border-line bg-white text-[11px] text-slate-700 hover:bg-surface"
                          >
                            Load Step Defaults
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              setEditingOffer({
                                ...editingOffer,
                                warmIntroQuestionsJson: [
                                  ...editingOffer.warmIntroQuestionsJson,
                                  {
                                    id: `custom_q_${Date.now()}`,
                                    label: 'New Custom Intake Question',
                                    placeholder: 'Enter details...',
                                    type: 'TEXT',
                                    required: true,
                                  },
                                ],
                              })
                            }
                            className="h-7 bg-slate-900 text-[11px] text-white hover:bg-slate-800"
                          >
                            + Add Question
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {editingOffer.warmIntroQuestionsJson.map((q, qIdx) => (
                          <div
                            key={q.id}
                            className="grid grid-cols-1 items-center gap-2 rounded-lg border border-line bg-white p-3 sm:grid-cols-12"
                          >
                            <div className="sm:col-span-6">
                              <Label className="text-[10px] text-slate-500">
                                Question Label
                              </Label>
                              <Input
                                value={q.label}
                                onChange={(e) => {
                                  const nextQs = [
                                    ...editingOffer.warmIntroQuestionsJson,
                                  ];
                                  nextQs[qIdx] = {
                                    ...q,
                                    label: e.target.value,
                                  };
                                  setEditingOffer({
                                    ...editingOffer,
                                    warmIntroQuestionsJson: nextQs,
                                  });
                                }}
                                className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <Label className="text-[10px] text-slate-500">
                                Input Type
                              </Label>
                              <select
                                value={q.type}
                                onChange={(e) => {
                                  const nextQs = [
                                    ...editingOffer.warmIntroQuestionsJson,
                                  ];
                                  nextQs[qIdx] = {
                                    ...q,
                                    type: e.target.value as 'TEXT' | 'SELECT',
                                    options:
                                      e.target.value === 'SELECT' && !q.options
                                        ? ['Option 1', 'Option 2']
                                        : q.options,
                                  };
                                  setEditingOffer({
                                    ...editingOffer,
                                    warmIntroQuestionsJson: nextQs,
                                  });
                                }}
                                className="mt-0.5 h-8 w-full rounded-md border border-line bg-white px-2 text-xs text-slate-900"
                              >
                                <option value="TEXT">Text Input</option>
                                <option value="SELECT">Dropdown</option>
                              </select>
                            </div>

                            <div className="sm:col-span-3">
                              <Label className="text-[10px] text-slate-500">
                                {q.type === 'SELECT'
                                  ? 'Options (comma-separated)'
                                  : 'Placeholder'}
                              </Label>
                              <Input
                                value={
                                  q.type === 'SELECT'
                                    ? (q.options || []).join(', ')
                                    : q.placeholder || ''
                                }
                                onChange={(e) => {
                                  const nextQs = [
                                    ...editingOffer.warmIntroQuestionsJson,
                                  ];
                                  if (q.type === 'SELECT') {
                                    nextQs[qIdx] = {
                                      ...q,
                                      options: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    };
                                  } else {
                                    nextQs[qIdx] = {
                                      ...q,
                                      placeholder: e.target.value,
                                    };
                                  }
                                  setEditingOffer({
                                    ...editingOffer,
                                    warmIntroQuestionsJson: nextQs,
                                  });
                                }}
                                className="mt-0.5 h-8 border-line bg-white text-xs text-slate-900"
                              />
                            </div>

                            <div className="flex justify-end pt-4 sm:col-span-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  const nextQs =
                                    editingOffer.warmIntroQuestionsJson.filter(
                                      (_, idx) => idx !== qIdx
                                    );
                                  setEditingOffer({
                                    ...editingOffer,
                                    warmIntroQuestionsJson: nextQs,
                                  });
                                }}
                                className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 4: PRIVATE ADMIN COMMISSION / BOUNTY NOTES */}
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                  4. Private Admin Deal Terms &amp; Commission Notes (Hidden
                  from Users)
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Commission / Bounty Structure
                    </Label>
                    <Input
                      value={editingOffer.commissionBountySummary || ''}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          commissionBountySummary: e.target.value,
                        })
                      }
                      placeholder="e.g. €85 CPA per completed LTD incorporation"
                      className="border-line bg-white text-xs text-emerald-800"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700">
                      Partner Account Manager / Internal Notes
                    </Label>
                    <Input
                      value={editingOffer.partnerContactNotes || ''}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          partnerContactNotes: e.target.value,
                        })
                      }
                      placeholder="e.g. Contact Sarah at sarah@partner.ie — Net 30 payout"
                      className="border-line bg-white text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingOffer(null)}
                  className="border-line bg-white text-xs text-slate-700 hover:bg-surface"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingOffer}
                  className="bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  {isSavingOffer
                    ? 'Saving Partner...'
                    : 'Save Partner & Assign to Step'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
