'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Briefcase,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Copy,
  Cpu,
  Download,
  FileText,
  GraduationCap,
  Hammer,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  MonitorSmartphone,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  Receipt,
  Repeat,
  Rocket,
  Send,
  SlidersHorizontal,
  Store,
  Tent,
  Ticket,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import {
  ThreeQuoteConciergeModal,
} from '@/components/workspace/three-quote-concierge-modal';
import type { QuoteSupplierCategory } from '@/lib/partners/partner-catalog-store';
import {
  buildModuleDMarkdownBrief,
  buildModuleDStandaloneHtmlBrief,
  type ModuleDBriefData,
} from '@/lib/export/module-d-brief';
import {
  downloadStatementOfWorkDocx,
  downloadStatementOfWorkPdf,
  type SowExportPayload,
} from '@/lib/export/sow-export';
import type {
  ActiveStartupPlan,
  BlindSpotAuditStep6Data,
  BuildVsBuyItem,
  BuildVsBuyStep4Data,
  BuildVsBuyTierType,
  ChannelMatrixStep2Data,
  DeliveryFulfillmentModelType,
  ProductBlindSpotItem,
  ProductFlowStageItem,
  ProductFormFactorType,
  ProductTrackType,
  ProductVehicleStep1Data,
  ProductWorkPackageItem,
  SalesChannelOptionType,
  ScopeBucketType,
  ScopeFilterItem,
  ScopeFilterStep3Data,
  V1LaunchTimelineType,
  V1PrototypeApproachType,
  WorkPackagesStep5Data,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusCards,
  FocusHeading,
  FocusHelpChips,
  FocusPills,
  FocusSplitLayout,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
  type FocusBlindSpotCard,
} from './focus-primitives';

/* =========================================================
   8-TRACK ADAPTIVE DICTIONARIES (Replaces pottery-only hardcoding!)
   ========================================================= */
interface AdaptiveTrackConfig {
  shortName: string;
  formats: Array<[ProductFormFactorType, string, string]>;
  launches: Array<[V1PrototypeApproachType, string, string]>;
  channelsQ1Title: string;
  channels: Array<[SalesChannelOptionType, string, 'own' | 'rent', number]>;
  fulfillmentTitle: string;
  fulfillments: Array<[DeliveryFulfillmentModelType, string]>;
  starterScope: string[];
  quickAddScope: string[];
  starterParts: Array<{
    id: string;
    title: string;
    capital?: boolean;
    buyUpfront: number;
    buyMonthly: number;
    buyNote: string;
    makeUpfront: number;
    makeMonthly: number;
    makeNote: string;
    defaultTier: BuildVsBuyTierType;
  }>;
  starterWps: Array<[string, string, number, number, string]>;
  starterFlow: Array<[string, string]>;
}

const ADAPTIVE_TRACKS: Record<ProductTrackType, AdaptiveTrackConfig> = {
  SAAS_SOFTWARE_AI: {
    shortName: 'A focused web or AI app',
    formats: [
      ['WEB_PLATFORM', 'Web app in the browser', 'Fastest to ship & update'],
      ['MOBILE_APP_IOS_ANDROID', 'Mobile app (iOS / Android)', 'Phone-first habit'],
      ['WEB_AND_MOBILE_BOTH', 'Web + mobile companion', 'Desktop setup, mobile alerts'],
      ['EXTENSION_PLUGIN_API', 'Browser extension / plugin / API', 'Lives inside tools they already use'],
    ],
    launches: [
      ['CONCIERGE_AI_ASSISTED_MVP', 'Wizard-of-Oz / AI concierge first', 'Prove value manually behind the scenes'],
      ['NO_CODE_LOW_CODE_MVP', 'Lean low-code V1', 'Launch in weeks, not months'],
      ['FOCUSED_FULL_CODE_V1', 'Focused custom code V1', 'Single core workflow only'],
    ],
    channelsQ1Title: 'Where will customers sign up and pay?',
    channels: [
      ['DIRECT_WEB_STRIPE', 'Own website checkout', 'own', 3],
      ['B2B_INSTITUTIONAL_INVOICE', 'Direct B2B invoice', 'own', 0],
      ['LTD_LAUNCH_MARKETPLACE', 'Deal / launch marketplace', 'rent', 30],
      ['APP_STORE_PLUGIN_MARKETPLACE', 'App store / plugin directory', 'rent', 15],
      ['B2B_CHANNEL_RESELLER', 'Partner / reseller network', 'rent', 20],
      ['AFFILIATE_CREATOR_REFERRAL', 'Affiliate / creator referrals', 'own', 15],
      ['INSTITUTIONAL_BULK_LICENCE', 'Institutional / bulk seat licence', 'own', 0],
      ['SOCIAL_COMMUNITY_REFERRAL_LOOP', 'Community / newsletter / social checkout', 'own', 3],
      ['IN_PERSON_DEMOS_EVENTS', 'In-person / demos / trade events', 'own', 2],
      ['PUBLIC_TENDER_PROCUREMENT', 'Public tender / procurement', 'own', 0],
    ],
    fulfillmentTitle: 'How do new customers get started?',
    fulfillments: [
      ['INSTANT_SELF_SERVE_ONBOARDING', 'Instant self-serve signup'],
      ['FREE_TRIAL_OR_FREEMIUM', 'Free trial or freemium account'],
      ['GUIDED_IN_APP_WALKTHROUGH', 'Guided in-app walkthrough / setup wizard'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', '15-min founder onboarding call'],
      ['DONE_FOR_YOU_MIGRATION', 'Done-for-you setup & data migration'],
      ['LIVE_DEMO_TAILORED_ROLLOUT', 'Live demo → tailored rollout'],
      ['GROUP_ONBOARDING_WORKSHOP', 'Group onboarding / team training session'],
      ['HYBRID_SELF_SERVE_PLUS_COHORT_CODE', 'Self-serve + cohort invite'],
      ['API_DEVELOPER_SELF_INTEGRATION', 'Developer docs & API integration'],
      ['PARTNER_RESELLER_ONBOARDING', 'Partner / reseller onboarding'],
    ],
    starterScope: [
      'Sign up & login',
      'Forgot password & account recovery',
      'Front-end web interface',
      'Back-end API & database',
      'Cloud hosting, domain & SSL',
      'Core product workflow',
    ],
    quickAddScope: [
      'Sign up & login',
      'Forgot password & account recovery',
      'Front-end web interface',
      'Back-end API & server logic',
      'Database & data storage',
      'Cloud hosting, domain & SSL',
      'Core product workflow',
      'Online checkout & billing',
      'User onboarding & setup wizard',
      'Account settings & user profile',
      'Team invites, roles & permissions',
      'Automated emails & notifications',
      'Admin & customer support panel',
      'File / image uploads & storage',
      'Reports, analytics & CSV/PDF export',
      'Search & filtering',
      'AI / automation processing engine',
      'Third-party API integrations',
      'Security, backups & GDPR controls',
      'Mobile app (iOS & Android)',
    ],
    starterParts: [
      { id: 'p-auth', title: 'Sign-in & billing', buyUpfront: 0, buyMonthly: 25, buyNote: 'Off-the-shelf auth & payments', makeUpfront: 3500, makeMonthly: 20, makeNote: 'Custom build', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-core', title: 'Core product workflow', capital: true, buyUpfront: 0, buyMonthly: 90, buyNote: 'No-code builder', makeUpfront: 6000, makeMonthly: 40, makeNote: 'In-house / specialist dev', defaultTier: 'BUILD_IN_HOUSE' },
      { id: 'p-ai', title: 'Cloud hosting & AI APIs', buyUpfront: 0, buyMonthly: 65, buyNote: 'Pay-as-you-go cloud', makeUpfront: 2500, makeMonthly: 180, makeNote: 'Dedicated servers', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-site', title: 'Landing page & waitlist', buyUpfront: 0, buyMonthly: 20, buyNote: 'Hosted template', makeUpfront: 1800, makeMonthly: 15, makeNote: 'Custom design', defaultTier: 'BUY_RENT_OFF_SHELF' },
    ],
    starterWps: [
      ['WP1', 'Core data model & workflow', 1, 2, 'End-to-end happy path live'],
      ['WP2', 'Auth, online billing & security', 2, 2, 'Checkout & roles tested'],
      ['WP3', 'Closed beta with 10 waitlist users', 3, 3, '10 active users, bugs fixed'],
      ['WP4', 'Public launch & analytics', 4, 4, 'First paying customers live'],
    ],
    starterFlow: [
      ['Sign up online', 'Web checkout'],
      ['Connect or enter data', '2-min setup'],
      ['Get core outcome', 'Automated engine'],
      ['Weekly habit / renewal', 'Email summary'],
    ],
  },

  PHYSICAL_PRODUCT_ECOM: {
    shortName: 'A physical product brand',
    formats: [
      ['SINGLE_HERO_SKU', '1 flagship hero product', 'Zero dead-stock complexity'],
      ['CURATED_2_3_SKUS', '2–3 curated products / bundles', 'Starter range'],
      ['CONSUMABLE_REFILL_SUB', 'Repeat refill / subscription', 'Recurring orders'],
      ['MADE_TO_ORDER_BESPOKE', 'Made-to-order batches', 'Paid before production'],
    ],
    launches: [
      ['IN_HOUSE_SMALL_BATCH_WORKSHOP', 'Small in-house pilot batch', '50–100 units first'],
      ['LOCAL_CO_PACKER_MAKER_RUN', 'Local co-packer / maker run', 'No heavy machinery upfront'],
      ['PREORDER_BEFORE_TOOLING', 'Paid pre-order drop', 'Validate before tooling'],
    ],
    channelsQ1Title: 'Where will people buy your product?',
    channels: [
      ['DIRECT_WEB_CRAFT_MARKETS', 'Own online store', 'own', 3],
      ['ETSY_MARKETPLACE', 'Craft / niche marketplace', 'rent', 12],
      ['AMAZON_FBA', 'Large retail marketplace', 'rent', 25],
      ['WHOLESALE_RETAIL_STOCKISTS', 'Wholesale / retail stockists', 'rent', 40],
    ],
    fulfillmentTitle: 'How do orders reach customers?',
    fulfillments: [
      ['WORKSHOP_PACK_AND_COURIER', 'Pack in-house & tracked courier'],
      ['LOCAL_PICKUP_AND_MARKETS', 'Local collection, click & collect & markets'],
      ['THIRD_PARTY_3PL_WAREHOUSE', '3PL fulfilment warehouse'],
      ['DROPSHIP_DIRECT_FROM_MAKER', 'Direct dispatch from manufacturer / co-packer'],
      ['SUBSCRIPTION_AUTO_DISPATCH', 'Scheduled recurring box / refill dispatch'],
      ['WHOLESALE_PALLET_STOCKIST', 'Bulk / pallet delivery to retail stockists'],
    ],
    starterScope: [
      'Raw materials & core supplies',
      'Prototypes, samples & sizing spec',
      'Jigs, moulds or workshop tooling',
      'Finishing, coating or food-safe treatment',
      'Primary packaging & compliant labels',
      'Online shopfront & checkout',
    ],
    quickAddScope: [
      'Raw materials & core supplies',
      'Prototypes, samples & sizing spec',
      'Cutting, shaping or batch production',
      'Jigs, moulds or workshop tooling',
      'Finishing, coating or food-safe treatment',
      'Engraving, branding or surface detail',
      'Primary packaging & compliant labels',
      'Care card & usage instructions',
      'Shipping boxes & protective inserts',
      'First pilot stock run',
      'Safety, lab or food-contact testing',
      'Barcodes (EAN/UPC) & SKU setup',
      'Product photography',
      'Online shopfront & checkout',
      'Courier & shipping rate setup',
      'Stock & batch tracking',
      'Gift bundle or multi-pack option',
      'Additional sizes, finishes or variants',
      'Wholesale trade sheet & sample pack',
    ],
    starterParts: [
      { id: 'p-shop', title: 'Online store & payments', buyUpfront: 0, buyMonthly: 36, buyNote: 'Hosted e-commerce platform', makeUpfront: 3500, makeMonthly: 25, makeNote: 'Custom store agency', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-equip', title: 'Production equipment / jigs', capital: true, buyUpfront: 5800, buyMonthly: 0, buyNote: 'Grant-eligible machinery', makeUpfront: 0, makeMonthly: 320, makeNote: 'Rented shared kitchen/workshop', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-pack', title: 'Packaging & compliant labels', buyUpfront: 650, buyMonthly: 0, buyNote: 'Stock boxes + custom stickers', makeUpfront: 3200, makeMonthly: 0, makeNote: 'Custom die-cut print run', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-batch', title: 'First pilot raw materials', buyUpfront: 900, buyMonthly: 0, buyNote: 'First 100 units', makeUpfront: 900, makeMonthly: 0, makeNote: 'In-house batch', defaultTier: 'BUILD_IN_HOUSE' },
    ],
    starterWps: [
      ['WP1', 'Final prototype, safety & shelf test', 1, 2, 'Approved production sample'],
      ['WP2', 'Equipment, packaging & barcodes', 2, 3, '3 supplier quotes & stock in'],
      ['WP3', 'Online shop & shipping setup', 3, 3, 'Checkout & courier tested'],
      ['WP4', 'First 100-unit launch drop', 4, 5, 'Waitlist orders shipped'],
    ],
    starterFlow: [
      ['Order online', 'Online store'],
      ['Make & QC check', 'Batch SOP'],
      ['Pack & dispatch', 'Tracked courier'],
      ['Unbox & reorder', 'QR reorder card'],
    ],
  },

  LOCAL_SERVICE_BRICK_MORTAR: {
    shortName: 'A local studio or venue',
    formats: [
      ['WEB_PLATFORM', 'Drop-in sessions with online booking', 'Pay per visit, flexible'],
      ['MEMBERSHIP_COMMUNITY_LIBRARY', 'Class packs & memberships', 'Predictable monthly regulars'],
      ['FIXED_SCOPE_SPRINT', 'Group workshops & events', 'High-margin weekend blocks'],
      ['IN_PERSON_PLUS_DIGITAL_PORTAL', 'Studio + online shop', 'Sessions plus retail kits'],
    ],
    launches: [
      ['PAID_PILOT_SPRINT_FIRST_5', 'Pop-up in a rented space first', 'Prove demand before a lease'],
      ['CLICKABLE_PROTOTYPE_PREORDER', 'Founding-member pre-sale', 'First 30–50 locals pay ahead'],
      ['IN_HOUSE_SMALL_BATCH_WORKSHOP', 'Lean fit-out, core hours', 'Essentials only to open fast'],
    ],
    channelsQ1Title: 'Where will people book and pay?',
    channels: [
      ['DIRECT_WEB_STRIPE', 'Own website & direct booking', 'own', 3],
      ['SOCIAL_COMMUNITY_REFERRAL_LOOP', 'Social media & local referrals', 'own', 3],
      ['FREELANCE_EXPERT_MARKETPLACE', 'Booking / ticketing marketplace', 'rent', 18],
      ['WHOLESALE_RETAIL_STOCKISTS', 'Corporate / gift partners', 'rent', 10],
    ],
    fulfillmentTitle: 'How do customers experience or get started?',
    fulfillments: [
      ['LOCAL_PICKUP_AND_MARKETS', 'In studio / venue in person'],
      ['IN_PERSON_CONSULTATION_BOOKING', 'Initial consultation or intake visit'],
      ['HOME_OR_ONSITE_VISIT', 'Mobile / on-site visit at customer location'],
      ['WORKSHOP_PACK_AND_COURIER', 'Post / local delivery'],
      ['HYBRID_ON_DEMAND_PLUS_LIVE_QA', 'Both in-person & posted / digital'],
      ['DIGITAL_DOWNLOAD_INSTANT', 'Gift vouchers / digital booking pass'],
    ],
    starterScope: [
      'Core commercial equipment & machinery',
      'Premises fit-out, electrics & plumbing',
      'Website & service menu',
      'Online booking calendar & deposits',
      'Card terminal & point-of-sale (POS)',
      'Exterior signage & window graphics',
    ],
    quickAddScope: [
      'Core commercial equipment & machinery',
      'Premises fit-out, electrics & plumbing',
      'Workbenches, seating & fixtures',
      'Exterior signage & window graphics',
      'Opening consumables & materials stock',
      'Website & service menu',
      'Online booking calendar & deposits',
      'Card terminal & point-of-sale (POS)',
      'Customer intake / waiver forms',
      'Automated SMS & email reminders',
      'Health, safety & fire compliance kit',
      'Gift vouchers & class-pack checkout',
      'Recurring membership billing',
      'Staff rota & scheduling setup',
      'Washroom & accessibility upgrades',
      'Retail shelf / take-home kits',
    ],
    starterParts: [
      { id: 'p-book', title: 'Booking and payments', buyUpfront: 0, buyMonthly: 35, buyNote: 'Booking app', makeUpfront: 4000, makeMonthly: 20, makeNote: 'Custom build', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-site', title: 'Website', buyUpfront: 0, buyMonthly: 20, buyNote: 'Website builder', makeUpfront: 2500, makeMonthly: 10, makeNote: 'Web designer', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-core-eq', title: 'Core studio equipment', capital: true, buyUpfront: 6480, buyMonthly: 0, buyNote: 'Commercial equipment', makeUpfront: 0, makeMonthly: 220, makeNote: 'Rent / shared space', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-fitout', title: 'Premises fit-out & signage', capital: true, buyUpfront: 4800, buyMonthly: 0, buyNote: 'Local contractor', makeUpfront: 1200, makeMonthly: 0, makeNote: 'Lean DIY fit-out', defaultTier: 'BUILD_IN_HOUSE' },
    ],
    starterWps: [
      ['WP1', 'Space, insurance & lean fit-out', 1, 2, 'Space signed & safe'],
      ['WP2', 'Core equipment installed & tested', 2, 3, '3 quotes & installation done'],
      ['WP3', 'Booking site & prices live', 2, 3, 'Online calendar accepting payments'],
      ['WP4', 'Pop-up pilot & doors open', 3, 5, '50 founding regulars booked'],
    ],
    starterFlow: [
      ['Book online', 'Booking app'],
      ['Attend session', 'Core studio'],
      ['Finish / follow-up', 'Quality check'],
      ['Rebook next visit', 'Automated reminder'],
    ],
  },

  EDUCATION_PROGRAM_COHORT: {
    shortName: 'A training or cohort programme',
    formats: [
      ['COHORT_LIVE_PLUS_CURRICULUM', 'Live cohort + templates', 'High completion & accountability'],
      ['MOBILE_WEB_PORTAL_AUDIO_VIDEO', 'On-demand video/audio portal', 'Self-paced scalable library'],
      ['MEMBERSHIP_COMMUNITY_LIBRARY', 'Recurring community membership', 'Ongoing peer support'],
      ['B2B_SCHOOL_CLINIC_LICENCE', 'B2B team / school licence', 'Annual institutional seats'],
    ],
    launches: [
      ['FOUNDING_BETA_COHORT_LIVE', 'Run Cohort 1 live online first', 'Get paid before recording'],
      ['HOSTED_PORTAL_PLUS_LIVE_QA', 'Hosted course portal + weekly Q&A', 'Zero custom code'],
      ['CUSTOM_EDUCATION_APP_BUILD', 'Custom learning portal', 'Full branded experience'],
    ],
    channelsQ1Title: 'Where will learners enrol and pay?',
    channels: [
      ['DIRECT_WEB_PORTAL_STRIPE', 'Own website checkout', 'own', 3],
      ['CHARITY_CLINIC_PARTNERSHIPS', 'Institutional / B2B invoice', 'own', 0],
      ['HOSTED_COURSE_COMMUNITY', 'Course marketplace', 'rent', 20],
      ['MOBILE_IN_APP_PURCHASE', 'Mobile app store', 'rent', 30],
    ],
    fulfillmentTitle: 'How do learners get started & complete it?',
    fulfillments: [
      ['HYBRID_ON_DEMAND_PLUS_LIVE_QA', 'On-demand lessons + live Q&A'],
      ['SCHEDULED_COHORT_START_DATES', 'Scheduled cohort intakes'],
      ['INSTANT_24_7_PORTAL_PLUS_PRINTABLES', '24/7 instant portal access + toolkits'],
      ['FREE_TRIAL_OR_FREEMIUM', 'Free taster lesson / trial module'],
      ['GROUP_ONBOARDING_WORKSHOP', 'Live kickoff workshop / team training'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', '1-on-1 kickoff call & goal setting'],
    ],
    starterScope: [
      'Course curriculum & lesson scripts',
      'Student sign up, login & password reset',
      'Learning portal & cloud hosting',
      'Video / audio filming & editing',
      'Slide decks, workbooks & templates',
      'Enrolment page & payment checkout',
    ],
    quickAddScope: [
      'Course curriculum & lesson scripts',
      'Student sign up, login & password reset',
      'Learning portal & cloud hosting',
      'Video / audio filming & editing',
      'Slide decks, workbooks & templates',
      'Enrolment page & payment checkout',
      'Welcome emails & student onboarding',
      'Live class booking & calendar links',
      'Quizzes, exercises & progress tracking',
      'Completion certificates / accreditation',
      'Student community / discussion board',
      'Admin & learner progress dashboard',
      'Captions, transcripts & accessibility',
      'Team / school bulk seat licensing',
      'Mobile learning app',
    ],
    starterParts: [
      { id: 'p-lms', title: 'Course portal & community', buyUpfront: 0, buyMonthly: 79, buyNote: 'Hosted LMS platform', makeUpfront: 5000, makeMonthly: 35, makeNote: 'Custom web portal', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-content', title: 'Curriculum & video recording', buyUpfront: 400, buyMonthly: 0, buyNote: 'Mic, lighting & editing', makeUpfront: 3000, makeMonthly: 0, makeNote: 'Video production studio', defaultTier: 'BUILD_IN_HOUSE' },
      { id: 'p-site', title: 'Enrolment page & email funnel', buyUpfront: 0, buyMonthly: 29, buyNote: 'Landing + email tool', makeUpfront: 2000, makeMonthly: 20, makeNote: 'Agency build', defaultTier: 'BUY_RENT_OFF_SHELF' },
    ],
    starterWps: [
      ['WP1', 'Pilot syllabus & Module 1', 1, 1, 'Syllabus validated with 5 buyers'],
      ['WP2', 'Enrolment page & portal setup', 1, 2, 'Checkout & portal live'],
      ['WP3', 'Founding beta cohort (10–20 seats)', 2, 3, 'Delivered live, testimonials gathered'],
      ['WP4', 'Evergreen recording & B2B pack', 4, 5, 'Polished V1 ready to scale'],
    ],
    starterFlow: [
      ['Enrol online', 'Checkout'],
      ['Onboarding & goal', 'Welcome kit'],
      ['Complete lessons', 'Portal + Q&A'],
      ['Result & referral', 'Case study'],
    ],
  },

  MARKETPLACE_PLATFORM: {
    shortName: 'A two-sided marketplace',
    formats: [
      ['MANAGED_CURATED_MARKETPLACE', 'Curated managed marketplace', 'You vet supply & guarantee quality'],
      ['SELF_SERVE_BOOKING_DIRECTORY', 'Search & instant booking', 'Providers list availability'],
      ['B2B_PROCUREMENT_EXCHANGE', 'B2B quote / supplier exchange', 'Higher order values'],
      ['COMMUNITY_PEER_MARKETPLACE', 'Peer-to-peer marketplace', 'Community supply & demand'],
    ],
    launches: [
      ['CONCIERGE_MANUAL_MATCHING', 'Concierge matching first', 'Match first 20 bookings manually'],
      ['NO_CODE_MARKETPLACE_PORTAL', 'No-code marketplace MVP', 'Off-the-shelf portal + split payouts'],
      ['CUSTOM_TWO_SIDED_BUILD', 'Custom two-sided platform', 'Bespoke booking & escrow'],
    ],
    channelsQ1Title: 'How do bookings and payments flow?',
    channels: [
      ['DIRECT_WEB_MANAGED_ESCROW', 'Direct website checkout & escrow', 'own', 3],
      ['B2B_ANNUAL_SUBSCRIPTION_PLUS_TAKE', 'Supplier membership + take-rate', 'own', 2],
      ['SOCIAL_COMMUNITY_REFERRAL_LOOP', 'Social & community groups', 'own', 3],
      ['APP_STORE_PLUGIN_MARKETPLACE', 'Mobile app store', 'rent', 15],
    ],
    fulfillmentTitle: 'How do buyers & suppliers get started?',
    fulfillments: [
      ['MANUAL_CONCIERGE_FULFILLMENT', 'Founder-vetted concierge match'],
      ['INSTANT_SELF_SERVE_ONBOARDING', 'Automated self-serve booking & payout'],
      ['GUIDED_IN_APP_WALKTHROUGH', 'Guided profile & verification setup'],
      ['CLIENT_PORTAL_ASYNC_DELIVERY', 'Managed portal & milestone release'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', '1-on-1 supplier onboarding call'],
    ],
    starterScope: [
      'Buyer & seller sign up & login',
      'Forgot password & account verification',
      'Front-end search & listing directory',
      'Back-end API, database & hosting',
      'Seller profile & listing builder',
      'Checkout, escrow & split payouts',
    ],
    quickAddScope: [
      'Buyer & seller sign up & login',
      'Forgot password & account verification',
      'Front-end search & listing directory',
      'Back-end API, database & hosting',
      'Seller profile & listing builder',
      'Seller ID / business vetting flow',
      'Booking / order request flow',
      'Checkout, escrow & split payouts',
      'Availability calendar & pricing rules',
      'Buyer–seller messaging & alerts',
      'Reviews, ratings & trust badges',
      'Cancellations, refunds & disputes',
      'Admin moderation & fee dashboard',
      'Automated receipts & supplier invoices',
      'Mobile app (iOS & Android)',
    ],
    starterParts: [
      { id: 'p-mp', title: 'Marketplace portal & payouts', capital: true, buyUpfront: 0, buyMonthly: 129, buyNote: 'Hosted marketplace stack', makeUpfront: 9500, makeMonthly: 60, makeNote: 'Custom web build + split payouts', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-trust', title: 'ID verification & insurance', buyUpfront: 0, buyMonthly: 45, buyNote: 'Managed ID verification', makeUpfront: 1500, makeMonthly: 30, makeNote: 'Legal terms pack', defaultTier: 'BUY_RENT_OFF_SHELF' },
    ],
    starterWps: [
      ['WP1', 'Recruit first 20 supply partners', 1, 2, '20 vetted profiles live'],
      ['WP2', 'Booking & payout flow', 2, 3, 'Escrow & commission tested'],
      ['WP3', 'First 25 liquidity transactions', 3, 4, 'Repeat buyer rate measured'],
      ['WP4', 'Automated self-serve rollout', 4, 5, 'Public launch in city #1'],
    ],
    starterFlow: [
      ['Browse vetted supply', 'Directory'],
      ['Book & pay securely', 'Escrow checkout'],
      ['Service delivered', 'Provider'],
      ['Payout & review', 'Trust loop'],
    ],
  },

  PRODUCTIZED_SERVICE_AGENCY: {
    shortName: 'A packaged service',
    formats: [
      ['FIXED_SCOPE_SPRINT', 'Fixed-price sprint / package', 'Clear deliverable & timeline'],
      ['MONTHLY_RETAINER_SUBSCRIPTION', 'Monthly subscription service', 'Predictable recurring revenue'],
      ['TECH_ENABLED_DONE_FOR_YOU', 'AI/tech-enabled done-for-you', 'Software margins, service trust'],
      ['DIAGNOSTIC_PAID_PILOT', 'Paid audit → full implementation', 'Easy entry offer'],
    ],
    launches: [
      ['PAID_PILOT_SPRINT_FIRST_5', 'Sell to first 5 clients with clear SOP', 'Zero upfront tech spend'],
      ['REPEATABLE_SOP_PLUS_STRIPE', 'Packaged checkout + intake form', 'Productized from day 1'],
      ['CLIENT_PORTAL_PLUS_AUTOMATION', 'Client portal + internal automation', 'Scale delivery'],
    ],
    channelsQ1Title: 'How will clients buy and pay?',
    channels: [
      ['DIRECT_STRIPE_SUBSCRIPTION_LINK', 'Own website checkout', 'own', 3],
      ['B2B_INVOICE_BANK_TRANSFER', 'Direct B2B invoice / bank transfer', 'own', 0],
      ['FREELANCE_EXPERT_MARKETPLACE', 'Partner / freelance marketplace', 'rent', 15],
    ],
    fulfillmentTitle: 'How do new clients get started?',
    fulfillments: [
      ['CLIENT_PORTAL_ASYNC_DELIVERY', 'Intake form + shared client portal (async)'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', 'Kickoff call + milestone sign-off'],
      ['LIVE_DEMO_TAILORED_ROLLOUT', 'Discovery / audit call → tailored scope'],
      ['DONE_FOR_YOU_MIGRATION', 'Done-for-you onboarding & setup'],
      ['MANUAL_CONCIERGE_FULFILLMENT', 'Hands-on workshop / implementation'],
      ['HOME_OR_ONSITE_VISIT', 'On-site visit at client premises'],
    ],
    starterScope: [
      'Website & fixed-package checkout',
      'Client sign up, login & password reset',
      'Client onboarding & brief intake form',
      'Client portal & milestone tracker',
      'Contracts, terms & e-signature flow',
      'Standardised delivery templates & SOPs',
    ],
    quickAddScope: [
      'Website & fixed-package checkout',
      'Client sign up, login & password reset',
      'Client onboarding & brief intake form',
      'File & asset upload portal',
      'Client portal & milestone tracker',
      'Contracts, terms & e-signature flow',
      'Invoicing & recurring retainer billing',
      'Discovery / kickoff booking calendar',
      'Standardised delivery templates & SOPs',
      'Specialist software, tools or materials',
      'Internal automation & AI scripts',
      'Proofing, revision & sign-off step',
      'Client reporting & handover pack',
      'Cloud hosting, domain & business email',
    ],
    starterParts: [
      { id: 'p-portal', title: 'Client portal & scheduling', buyUpfront: 0, buyMonthly: 39, buyNote: 'Hosted client portal & calendar', makeUpfront: 3000, makeMonthly: 20, makeNote: 'Custom portal', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-auto', title: 'Internal delivery automation', buyUpfront: 0, buyMonthly: 49, buyNote: 'SaaS + AI workflow', makeUpfront: 2500, makeMonthly: 30, makeNote: 'Custom scripts', defaultTier: 'BUILD_IN_HOUSE' },
    ],
    starterWps: [
      ['WP1', 'Offer packaging, pricing & SOP', 1, 1, '1-page offer & terms ready'],
      ['WP2', 'Landing page, checkout & intake', 1, 2, 'Live booking & checkout'],
      ['WP3', 'Deliver first 5 paid pilots', 2, 3, '5 happy clients & 3 case studies'],
      ['WP4', 'Automate 50% of internal admin', 3, 4, 'Margin lifted above 70%'],
    ],
    starterFlow: [
      ['Book & pay', 'Fixed package'],
      ['10-min intake', 'Client brief'],
      ['Execute via SOP', 'Internal stack'],
      ['Deliver & renew', 'Monthly / referral'],
    ],
  },

  HYBRID_HARDWARE_SOFTWARE: {
    shortName: 'Hardware plus companion software',
    formats: [
      ['DEVICE_PLUS_COMPANION_APP', 'Smart device + subscription app', 'Hardware + recurring SaaS'],
      ['PHYSICAL_PRODUCT_PLUS_DIGITAL_CLUB', 'Physical kit + digital portal', 'Consumable or content loop'],
      ['IN_PERSON_PLUS_DIGITAL_PORTAL', 'On-site sensor + cloud dashboard', 'B2B monitoring'],
    ],
    launches: [
      ['OFF_THE_SHELF_HARDWARE_PLUS_WEB', 'Off-the-shelf hardware + your software', 'Avoid custom PCB/tooling in V1'],
      ['SMALL_BATCH_PHYSICAL_PLUS_CONCIERGE', '3D-printed / benchtop pilot batch (10–25)', 'Field-test with real sites'],
      ['CUSTOM_HARDWARE_AND_APP', 'Custom industrial prototype', 'R&D grant backed'],
    ],
    channelsQ1Title: 'How will customers buy the device & plan?',
    channels: [
      ['DIRECT_HARDWARE_BUNDLE_WEB', 'Own website bundle + subscription', 'own', 3],
      ['B2B_CHANNEL_RESELLER', 'B2B installer / distributor', 'rent', 25],
      ['AMAZON_PLUS_COMPANION_PORTAL', 'Online marketplace + app activation', 'rent', 20],
    ],
    fulfillmentTitle: 'How is it delivered, installed & activated?',
    fulfillments: [
      ['HARDWARE_SHIP_PLUS_QR_ACTIVATION', 'Ship plug-and-play + QR app activation'],
      ['HOME_OR_ONSITE_VISIT', 'On-site engineer / installer setup'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', 'Guided video setup call'],
      ['PARTNER_RESELLER_ONBOARDING', 'Installed by partner / distributor'],
      ['GROUP_ONBOARDING_WORKSHOP', 'Team training session on handover'],
    ],
    starterScope: [
      'Enclosure casing, mounts & raw materials',
      'Electronics, PCB & sensor components',
      'Embedded device firmware',
      'Cloud back-end, API & database',
      'User sign up, login & password reset',
      'Web / mobile monitoring dashboard',
    ],
    quickAddScope: [
      'Enclosure casing, mounts & raw materials',
      'Electronics, PCB & sensor components',
      'Power supply, battery & cabling',
      'Prototype assembly & bench testing',
      'Jigs, 3D-print or injection tooling',
      'Embedded device firmware',
      'Wi-Fi / Bluetooth / cellular connectivity',
      'Cloud back-end, API & database',
      'Cloud hosting, security & SSL',
      'User sign up, login & password reset',
      'Device QR pairing & activation flow',
      'Web / mobile monitoring dashboard',
      'Alerts, notifications & data export',
      'Over-the-air (OTA) firmware updates',
      'Hardware + subscription checkout',
      'Protective box & installation manual',
      'CE / UKCA & electrical safety testing',
    ],
    starterParts: [
      { id: 'p-hw', title: 'Pilot hardware units & enclosures', capital: true, buyUpfront: 4500, buyMonthly: 0, buyNote: 'Off-shelf modules + 3D enclosures', makeUpfront: 14000, makeMonthly: 0, makeNote: 'Custom PCB & industrial design', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-cloud', title: 'Cloud dashboard & telemetry', capital: true, buyUpfront: 0, buyMonthly: 85, buyNote: 'Managed IoT cloud', makeUpfront: 6500, makeMonthly: 50, makeNote: 'In-house / dev partner', defaultTier: 'BUILD_IN_HOUSE' },
    ],
    starterWps: [
      ['WP1', 'Benchtop prototype & telemetry', 1, 2, 'Working unit streaming to cloud'],
      ['WP2', '10-unit field pilot build', 2, 3, '10 pilot units assembled & tested'],
      ['WP3', 'Field trial at 5 customer sites', 3, 5, 'Uptime & ROI data proved'],
      ['WP4', 'CE/UKCA & batch supplier quotes', 5, 6, 'Ready for commercial batch'],
    ],
    starterFlow: [
      ['Order kit', 'Direct web'],
      ['Plug in & scan QR', '5-min pairing'],
      ['Live data & alerts', 'Cloud app'],
      ['Monthly subscription', 'Recurring SaaS'],
    ],
  },

  OTHER: {
    shortName: 'Your version 1',
    formats: [
      ['WEB_PLATFORM', 'Digital / online service', 'Fast to launch'],
      ['SINGLE_HERO_SKU', 'Focused core product', 'Simple first offer'],
      ['FIXED_SCOPE_SPRINT', 'Packaged pilot offer', 'Clear price & outcome'],
    ],
    launches: [
      ['PAID_PILOT_SPRINT_FIRST_5', 'Small paid pilot first', 'Test with first 10 buyers'],
      ['NO_CODE_LOW_CODE_MVP', 'Lean version 1', 'Use existing tools first'],
    ],
    channelsQ1Title: 'Where will customers buy and pay?',
    channels: [
      ['DIRECT_WEB_STRIPE', 'Own website', 'own', 3],
      ['B2B_INVOICE_BANK_TRANSFER', 'Direct invoice', 'own', 0],
      ['ETSY_MARKETPLACE', 'Third-party marketplace', 'rent', 15],
    ],
    fulfillmentTitle: 'How do new customers get started?',
    fulfillments: [
      ['INSTANT_SELF_SERVE_ONBOARDING', 'Instant online / self-serve'],
      ['FOUNDER_CONCIERGE_SETUP_CALL', '1-on-1 onboarding / kickoff call'],
      ['LOCAL_PICKUP_AND_MARKETS', 'In person / local collection'],
      ['WORKSHOP_PACK_AND_COURIER', 'Shipped / tracked courier'],
      ['DONE_FOR_YOU_MIGRATION', 'Done-for-you setup'],
      ['DIGITAL_DOWNLOAD_INSTANT', 'Instant digital download'],
    ],
    starterScope: [
      'Core product or service build',
      'Raw materials & supplier inputs',
      'Customer sign up, login & password reset',
      'Website / front-end interface',
      'Cloud hosting, domain & SSL',
      'Online checkout, booking or invoicing',
    ],
    quickAddScope: [
      'Core product or service build',
      'Raw materials & supplier inputs',
      'Prototype or pilot sample batch',
      'Tools, jigs or specialist equipment',
      'Customer sign up, login & password reset',
      'Website / front-end interface',
      'Back-end system & database',
      'Cloud hosting, domain & SSL',
      'Online checkout, booking or invoicing',
      'Packaging, labels & presentation',
      'Customer onboarding & instructions',
      'Automated emails & receipts',
      'Admin tracking & reporting',
      'Quality, safety or compliance checks',
      'Photography & launch assets',
    ],
    starterParts: [
      { id: 'p-1', title: 'Website & payments', buyUpfront: 0, buyMonthly: 30, buyNote: 'Off-shelf builder', makeUpfront: 2500, makeMonthly: 15, makeNote: 'Custom build', defaultTier: 'BUY_RENT_OFF_SHELF' },
      { id: 'p-2', title: 'Core equipment / tools', capital: true, buyUpfront: 3500, buyMonthly: 0, buyNote: 'Purchase upfront', makeUpfront: 0, makeMonthly: 180, makeNote: 'Rent monthly', defaultTier: 'BUY_RENT_OFF_SHELF' },
    ],
    starterWps: [
      ['WP1', 'Core setup & prototype', 1, 2, 'V1 ready to test'],
      ['WP2', 'Website & payment flow', 2, 3, 'Live checkout'],
      ['WP3', 'First 10 paying customers', 3, 4, 'Feedback & repeat sales'],
    ],
    starterFlow: [
      ['Discover & book', 'Website'],
      ['Onboard', 'Quick start'],
      ['Deliver value', 'Core V1'],
      ['Return & refer', 'Follow-up'],
    ],
  },
};

const TIMELINE_MONTHS: Record<V1LaunchTimelineType, [string, number]> = {
  UNDER_4_WEEKS: ['Under 4 weeks', 1],
  '1_TO_3_MONTHS': ['1–3 months', 3],
  '3_TO_6_MONTHS': ['3–6 months', 5],
  OVER_6_MONTHS: ['6+ months', 9],
  OTHER: ['Custom timeline', 3],
};

function detectInitialTrack(plan: ActiveStartupPlan): ProductTrackType {
  if (plan.moduleDData?.productVehicle?.productTrack) {
    return plan.moduleDData.productVehicle.productTrack;
  }
  const cat = (plan.industryCategory || '').toLowerCase();
  const txt = `${plan.title} ${plan.brainDumpText || ''}`.toLowerCase();
  if (cat.includes('physical') || cat.includes('e-commerce') || cat.includes('food')) {
    return 'PHYSICAL_PRODUCT_ECOM';
  }
  if (cat.includes('hardware') || cat.includes('medtech')) {
    return 'HYBRID_HARDWARE_SOFTWARE';
  }
  if (cat.includes('marketplace')) return 'MARKETPLACE_PLATFORM';
  if (
    cat.includes('brick') ||
    cat.includes('hospitality') ||
    /\b(studio|café|cafe|clinic|gym|salon|venue|pottery|bakery)\b/.test(txt)
  ) {
    return 'LOCAL_SERVICE_BRICK_MORTAR';
  }
  if (cat.includes('service') || cat.includes('agency')) {
    return 'PRODUCTIZED_SERVICE_AGENCY';
  }
  return 'SAAS_SOFTWARE_AI';
}

export interface FocusModuleDViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  founderName: string;
  whiteLabelEnabled?: boolean;
  stepIndex: number; // 0 Format | 1 Channels | 2 Scope | 3 Make or buy | 4 Work plan | 5 Blind spots | 6 Brief
  onStepChange: (idx: number) => void;
  unitSessionPrice?: number;

  onSaveStep1ProductVehicle: (
    data: ProductVehicleStep1Data,
    progress: number
  ) => Promise<void>;
  onSaveStep2ChannelMatrix: (
    data: ChannelMatrixStep2Data,
    progress: number
  ) => Promise<void>;
  onSaveStep3ScopeFilter: (
    data: ScopeFilterStep3Data,
    progress: number
  ) => Promise<void>;
  onSaveStep4BuildVsBuy: (
    data: BuildVsBuyStep4Data,
    progress: number
  ) => Promise<void>;
  onSaveStep5WorkPackages: (
    data: WorkPackagesStep5Data,
    progress: number
  ) => Promise<void>;
  onSaveStep6BlindSpotAudit: (
    data: BlindSpotAuditStep6Data,
    progress: number
  ) => Promise<void>;
  onGenerateAiScopeFilter: (params: any) => Promise<any>;
  onGenerateAiBuildVsBuy?: (params: any) => Promise<any>;
  onGenerateAiWorkPackages?: (params: any) => Promise<any>;
  onParkOpenQuestion: (text: string) => Promise<void>;
  onOpenPricing: () => void;
  onContinueToModuleE: () => void;
}

type BuildProductionMethodCode =
  | 'BUILD_MYSELF'
  | 'BRING_COFOUNDER'
  | 'HIRE_TEAM'
  | 'OUTSOURCE_AGENCY_MAKER'
  | 'NO_CODE_OFF_THE_SHELF'
  | 'WHITE_LABEL_SUPPLIER'
  | 'OTHER';

function getBuildProductionOptions(
  track: ProductTrackType
): Array<{
  value: BuildProductionMethodCode;
  label: string;
  subtitle: string;
}> {
  if (
    track === 'PHYSICAL_PRODUCT_ECOM' ||
    track === 'HYBRID_HARDWARE_SOFTWARE'
  ) {
    return [
      {
        value: 'BUILD_MYSELF',
        label: 'Make it myself',
        subtitle: 'Handcraft or assemble in-house using my own skills',
      },
      {
        value: 'BRING_COFOUNDER',
        label: 'Bring in a co-founder',
        subtitle: 'Partner with a maker, product or ops co-founder',
      },
      {
        value: 'HIRE_TEAM',
        label: 'Hire an in-house team',
        subtitle: 'Recruit workshop or fulfilment staff (salary grant eligible)',
      },
      {
        value: 'OUTSOURCE_AGENCY_MAKER',
        label: 'Contract maker, co-packer or agency',
        subtitle: 'External manufacturer, CNC/print or store agency (3 quotes for grants)',
      },
      {
        value: 'NO_CODE_OFF_THE_SHELF',
        label: 'Off-the-shelf platform & tools',
        subtitle: 'Shopify, Stripe & standard packaging without custom dev',
      },
      {
        value: 'WHITE_LABEL_SUPPLIER',
        label: 'White-label or source from suppliers',
        subtitle: 'Buy base goods and finish, brand or bundle them',
      },
      {
        value: 'OTHER',
        label: 'Other',
        subtitle: 'Add a custom build or production method',
      },
    ];
  }
  if (track === 'SAAS_SOFTWARE_AI' || track === 'MARKETPLACE_PLATFORM') {
    return [
      {
        value: 'BUILD_MYSELF',
        label: 'Build it myself',
        subtitle: 'Code or build it myself using founder sweat equity',
      },
      {
        value: 'BRING_COFOUNDER',
        label: 'Bring in a technical co-founder',
        subtitle: 'Partner with a developer or engineer for equity',
      },
      {
        value: 'HIRE_TEAM',
        label: 'Hire an in-house team',
        subtitle: 'Recruit developers or product staff (salary grant eligible)',
      },
      {
        value: 'OUTSOURCE_AGENCY_MAKER',
        label: 'Outsource to freelancers or dev agency',
        subtitle: 'External studio or contractors (3 quotes for grants)',
      },
      {
        value: 'NO_CODE_OFF_THE_SHELF',
        label: 'No-code, AI tools or off-the-shelf stack',
        subtitle: 'Assemble fast with modern APIs, AI & low-code tools',
      },
      {
        value: 'WHITE_LABEL_SUPPLIER',
        label: 'White-label, license or partner',
        subtitle: 'Build on top of an existing licensed platform',
      },
      {
        value: 'OTHER',
        label: 'Other',
        subtitle: 'Add a custom build method',
      },
    ];
  }
  return [
    {
      value: 'BUILD_MYSELF',
      label: 'Deliver & build it myself',
      subtitle: 'Founder-led delivery using my own skills',
    },
    {
      value: 'BRING_COFOUNDER',
      label: 'Bring in a co-founder',
      subtitle: 'Partner with a specialist or operations co-founder',
    },
    {
      value: 'HIRE_TEAM',
      label: 'Hire an in-house team',
      subtitle: 'Recruit instructors, clinicians or staff (salary grant eligible)',
    },
    {
      value: 'OUTSOURCE_AGENCY_MAKER',
      label: 'Freelancers, contractors or agency',
      subtitle: 'Bring in external specialists or fit-out contractors (3 quotes for grants)',
    },
    {
      value: 'NO_CODE_OFF_THE_SHELF',
      label: 'Off-the-shelf booking & digital tools',
      subtitle: 'Ready-made booking, portal & payment platforms',
    },
    {
      value: 'WHITE_LABEL_SUPPLIER',
      label: 'Partner venue, license or white-label',
      subtitle: 'Run inside a partner space or adapt existing materials',
    },
    {
      value: 'OTHER',
      label: 'Other',
      subtitle: 'Add a custom delivery or production method',
    },
  ];
}

function inferScopedPartCostDefaults(
  item: {
    title: string;
    categoryTag?: string;
    rationaleOrNote?: string;
  },
  buildMethods: BuildProductionMethodCode[] = []
): {
  choice: 'Buy' | 'Build' | 'Rent';
  capital: boolean;
  upfront: number;
  monthly: number;
  note: string;
} {
  const hay = `${item.title} ${item.categoryTag || ''}`.toLowerCase();
  const displayNote =
    item.rationaleOrNote?.trim() ||
    (item.categoryTag && item.categoryTag !== 'CORE_WORKFLOW'
      ? item.categoryTag
      : 'From Scope');

  const prefersOutsource = buildMethods.includes('OUTSOURCE_AGENCY_MAKER');
  const prefersSelfBuild =
    buildMethods.includes('BUILD_MYSELF') ||
    buildMethods.includes('BRING_COFOUNDER');
  const prefersNoCode = buildMethods.includes('NO_CODE_OFF_THE_SHELF');

  if (
    /hosting|cloud|ssl|saas|booking|pos|crm|billing|portal|subscription|email|sms|domain/.test(
      hay
    ) &&
    !/custom|back-end|api|core/.test(hay)
  ) {
    return {
      choice: 'Rent',
      capital: false,
      upfront: 0,
      monthly: 45,
      note: displayNote,
    };
  }

  if (
    /equipment|machinery|tooling|mould|jig|fit-out|enclosure|pcb|electronics|signage|testing|lab/.test(
      hay
    )
  ) {
    return {
      choice: 'Buy',
      capital: true,
      upfront: 2400,
      monthly: 0,
      note: displayNote,
    };
  }

  if (
    /material|timber|supply|supplies|packaging|label|carton|box|barcode|consumable|stock|photo/.test(
      hay
    )
  ) {
    return {
      choice: 'Buy',
      capital: false,
      upfront: 850,
      monthly: 0,
      note: displayNote,
    };
  }

  if (prefersNoCode && !prefersSelfBuild && !prefersOutsource) {
    return {
      choice: 'Rent',
      capital: false,
      upfront: 0,
      monthly: 65,
      note: displayNote,
    };
  }

  if (prefersOutsource && !prefersSelfBuild) {
    return {
      choice: 'Buy',
      capital: true,
      upfront: 2500,
      monthly: 0,
      note: displayNote,
    };
  }

  return {
    choice: 'Build',
    capital: !prefersSelfBuild,
    upfront: prefersSelfBuild ? 0 : 2200,
    monthly: 0,
    note: prefersSelfBuild && displayNote === 'From Scope' ? 'In-house build' : displayNote,
  };
}

function getPlainEnglishPartGuide(
  title: string,
  currency: string,
  isGrantsRegion: boolean
): { whatItIs: string; typicalRange: string; smartTip: string } {
  const sym = currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';
  const hay = title.toLowerCase();

  if (/login|sign up|password|auth|verification/.test(hay)) {
    return {
      whatItIs:
        'Lets customers create an account, sign in safely, and reset forgotten passwords.',
      typicalRange: `Rent: ${sym}0–${sym}35/mo · Custom build: ${sym}2,000–${sym}3,500`,
      smartTip:
        'Rent a ready-made sign-in service — never pay a developer to code login from scratch.',
    };
  }
  if (/hosting|cloud|domain|ssl|backup|server/.test(hay)) {
    return {
      whatItIs:
        'The online home where your product runs, your web address, security certificate, and daily backups.',
      typicalRange: `Rent: ${sym}20–${sym}120/mo at launch traffic`,
      smartTip:
        'Choose pay-as-you-go cloud hosting so you only pay for what you use and avoid buying servers.',
    };
  }
  if (/checkout|billing|payment|invoice|subscription|escrow|payout/.test(hay)) {
    return {
      whatItIs:
        'Takes card or bank payments online, sends receipts, and handles renewals or refunds.',
      typicalRange: `Rent: ${sym}0–${sym}40/mo + transaction % (already modelled in Channels)`,
      smartTip:
        'Use a ready-made payment provider so card security and tax receipts are handled automatically.',
    };
  }
  if (/front-end|interface|ui|website|storefront|shopfront|portal/.test(hay)) {
    return {
      whatItIs:
        'The screens, pages, and buttons your customers actually see and click on desktop or phone.',
      typicalRange: `Template / Rent: ${sym}25–${sym}90/mo · Custom build: ${sym}1,800–${sym}5,000`,
      smartTip:
        'Keep Phase 1 clean and simple — invest custom design budget only in screens that drive sales or core use.',
    };
  }
  if (/back-end|api|database|data storage|engine|workflow/.test(hay)) {
    return {
      whatItIs:
        'The behind-the-scenes engine that stores customer data, runs your business rules, and powers the product.',
      typicalRange: `In-house: ${sym}0 cash · Freelancer / agency: ${sym}2,500–${sym}8,000`,
      smartTip: isGrantsRegion
        ? 'This is your core IP — ensure your contract gives you 100% ownership and grab 3 written quotes if outsourcing.'
        : 'This is your core IP — always make sure your contract states you own 100% of the code and data.',
    };
  }
  if (/email|sms|notification|alert|reminder/.test(hay)) {
    return {
      whatItIs:
        'Automated emails or text messages sent when someone signs up, books, pays, or needs a reminder.',
      typicalRange: `Rent: ${sym}0–${sym}35/mo`,
      smartTip:
        'Rent a dedicated sending tool connected to your business domain so messages stay out of spam.',
    };
  }
  if (/packaging|label|box|carton|care card|barcode/.test(hay)) {
    return {
      whatItIs:
        'The product box, compliant labels, care instructions, and protective shipping outer carton.',
      typicalRange: `Buy: ${sym}350–${sym}1,200 for an initial starter run`,
      smartTip:
        'Start with stock boxes + custom stickers/sleeves before paying thousands for custom die-cut tooling.',
    };
  }
  if (/material|timber|ingredient|supply|supplies|stock|batch/.test(hay)) {
    return {
      whatItIs:
        'The raw materials, ingredients, or opening stock required to make your first customer orders.',
      typicalRange: `Buy: ${sym}500–${sym}2,500 for an initial pilot batch`,
      smartTip:
        'Ask suppliers for both small-batch and volume prices so you know how your unit cost improves as you grow.',
    };
  }
  if (/equipment|machinery|tooling|mould|jig|fit-out|signage|enclosure|pcb/.test(hay)) {
    return {
      whatItIs:
        'The physical machinery, jigs, premises fit-out, or hardware parts needed to make or deliver the product.',
      typicalRange: `Buy: ${sym}1,500–${sym}8,000+ · Lease / shared space: ${sym}200–${sym}450/mo`,
      smartTip: isGrantsRegion
        ? 'Often eligible for capital grant support — get 3 written supplier quotes before paying any deposit.'
        : 'Compare buying outright against leasing or using a shared workshop until demand is proven.',
    };
  }
  if (/testing|compliance|ce|ukca|safety|gdpr|security/.test(hay)) {
    return {
      whatItIs:
        'Independent safety, lab, electrical, food-contact, or privacy checks so you can sell and insure safely.',
      typicalRange: `Buy: ${sym}600–${sym}3,000 one-off`,
      smartTip: isGrantsRegion
        ? 'Check whether a Feasibility or Innovation Voucher can help cover specialist testing fees.'
        : 'Confirm mandatory testing requirements early so they do not delay your launch date.',
    };
  }
  if (/mobile app|ios|android/.test(hay)) {
    return {
      whatItIs:
        'Dedicated apps installed on phones via mobile app stores.',
      typicalRange: `Agency build: ${sym}5,000–${sym}15,000+`,
      smartTip:
        'If budget is tight, a mobile-friendly web app lets you prove demand before funding native apps.',
    };
  }
  return {
    whatItIs:
      'A component of your commercial product that needs to be built in-house, purchased from a supplier, or rented as a tool.',
    typicalRange: `Rent: ${sym}25–${sym}100/mo · Buy / Build: ${sym}500–${sym}3,500`,
    smartTip:
      'Click "Guide my choices & costs" above for a tailored recommendation and realistic ballpark cost.',
  };
}

export function FocusModuleDView({
  plan,
  selectedCountry,
  isVaultReadonly,
  founderName,
  whiteLabelEnabled,
  stepIndex,
  onStepChange,
  unitSessionPrice = 45,
  onSaveStep1ProductVehicle,
  onSaveStep2ChannelMatrix,
  onSaveStep3ScopeFilter,
  onSaveStep4BuildVsBuy,
  onSaveStep5WorkPackages,
  onSaveStep6BlindSpotAudit,
  onGenerateAiScopeFilter,
  onGenerateAiBuildVsBuy,
  onGenerateAiWorkPackages,
  onParkOpenQuestion,
  onOpenPricing,
  onContinueToModuleE,
}: FocusModuleDViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const isGrantsRegion =
    (selectedCountry === 'IE' || selectedCountry === 'GB') &&
    plan.fundingTrackMode !== 'COMMERCIAL_ONLY';

  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [quoteItemTitle, setQuoteItemTitle] = useState<string | undefined>(undefined);
  const [isSowModalOpen, setIsSowModalOpen] = useState(false);
  const [sowSupplierCat, setSowSupplierCat] = useState<QuoteSupplierCategory>(
    () =>
      detectInitialTrack(plan) === 'SAAS_SOFTWARE_AI' ||
      detectInitialTrack(plan) === 'MARKETPLACE_PLATFORM'
        ? 'DEV_AGENCY'
        : 'EQUIPMENT_SUPPLIER'
  );
  const [sowCustomCatText, setSowCustomCatText] = useState('');
  const [sowBriefTitle, setSowBriefTitle] = useState(
    `${plan.title || 'Project'} — V1 Statement of Work`
  );
  const [sowBudgetOverride, setSowBudgetOverride] = useState('');
  const [sowTimelineChoice, setSowTimelineChoice] = useState<string>('6–8 weeks');
  const [sowCustomTimeline, setSowCustomTimeline] = useState('');
  const [sowContactName, setSowContactName] = useState(founderName || '');
  const [sowContactEmail, setSowContactEmail] = useState('');
  const [sowContactCompany, setSowContactCompany] = useState(plan.title || '');
  const [sowContactPhone, setSowContactPhone] = useState('');
  const [customSowNotes, setCustomSowNotes] = useState('');
  const [isGeneratingScopeAi, setIsGeneratingScopeAi] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (m: string) => {
    setToastMsg(m);
    setTimeout(() => setToastMsg(null), 1800);
  };

  // Step 1 State (Format)
  const existingV = plan.moduleDData?.productVehicle;
  const [track, setTrack] = useState<ProductTrackType>(() =>
    detectInitialTrack(plan)
  );
  const [otherTrack, setOtherTrack] = useState(
    existingV?.otherProductTrackText || ''
  );
  const cfg = ADAPTIVE_TRACKS[track] || ADAPTIVE_TRACKS.SAAS_SOFTWARE_AI;

  const [formFactors, setFormFactors] = useState<ProductFormFactorType[]>(
    () =>
      existingV?.formFactors?.length
        ? existingV.formFactors
        : [existingV?.formFactor || cfg.formats[0][0]]
  );
  const formFactor: ProductFormFactorType =
    formFactors[0] || cfg.formats[0][0];
  const [otherFormat, setOtherFormat] = useState(
    existingV?.otherFormFactorText || ''
  );
  const [ahaMomentNarrative, setAhaMomentNarrative] = useState(
    () => existingV?.ahaMomentNarrative || ''
  );
  const [launchApproach, setLaunchApproach] = useState<V1PrototypeApproachType>(
    () => existingV?.v1PrototypeApproach || cfg.launches[0][0]
  );
  const [buildMethods, setBuildMethods] = useState<BuildProductionMethodCode[]>(
    () =>
      existingV?.buildAndProductionMethods?.length
        ? (existingV.buildAndProductionMethods as BuildProductionMethodCode[])
        : ['BUILD_MYSELF']
  );
  const [otherLaunch, setOtherLaunch] = useState(
    existingV?.otherV1PrototypeApproachText || ''
  );
  const [timeline, setTimeline] = useState<V1LaunchTimelineType>(
    existingV?.launchTimeline || '3_TO_6_MONTHS'
  );
  const [otherTimeline, setOtherTimeline] = useState(
    existingV?.otherLaunchTimelineText || ''
  );

  // Step 2 State (Channels)
  const existingCh = plan.moduleDData?.channelMatrix;
  const [selectedChannels, setSelectedChannels] = useState<
    SalesChannelOptionType[]
  >(() => {
    if (existingCh?.primaryChannel) {
      return Array.from(
        new Set([
          existingCh.primaryChannel,
          ...(existingCh.secondaryChannels || []),
        ])
      );
    }
    return [cfg.channels[0][0]];
  });
  const [otherChannelText, setOtherChannelText] = useState(
    existingCh?.otherPrimaryChannelText || ''
  );
  const [channelShares, setChannelShares] = useState<Record<string, number>>(
    () => {
      if (existingCh?.primaryChannel && existingCh.primaryChannelSharePercent) {
        const sec = existingCh.secondaryChannels || [];
        const map: Record<string, number> = {
          [existingCh.primaryChannel]: existingCh.primaryChannelSharePercent,
        };
        if (sec.length > 0) {
          const rem = Math.max(0, 100 - existingCh.primaryChannelSharePercent);
          const each = Math.round(rem / sec.length);
          sec.forEach((s) => {
            map[s] = each;
          });
        }
        return map;
      }
      return {};
    }
  );
  const [customChannelFees, setCustomChannelFees] = useState<
    Record<string, number>
  >({});
  const [lockedChannels, setLockedChannels] = useState<Record<string, boolean>>(
    {}
  );
  const [fulfillments, setFulfillments] = useState<
    DeliveryFulfillmentModelType[]
  >(() =>
    existingCh?.deliveryFulfillmentModels?.length
      ? existingCh.deliveryFulfillmentModels
      : [existingCh?.deliveryFulfillmentModel || cfg.fulfillments[0][0]]
  );
  const fulfillment: DeliveryFulfillmentModelType =
    fulfillments[0] || cfg.fulfillments[0][0];
  const [otherFulfillment, setOtherFulfillment] = useState(
    existingCh?.otherDeliveryFulfillmentText || ''
  );

  // Step 3 State (Single Table + Segmented Phase Toggle + Builder/Supplier Metadata)
  const [scopeDeck, setScopeDeck] = useState<
    Array<{
      id: string;
      title: string;
      bucket: ScopeBucketType;
      categoryTag?: string;
      rationaleOrNote?: string;
    }>
  >(() => {
    const savedFilter = plan.moduleDData?.scopeFilter;
    const saved = savedFilter?.items;
    if (savedFilter?.lastSavedAt || (saved && saved.length > 0)) {
      return (saved || []).map((s) => ({
        id: s.id,
        title: s.title,
        bucket: s.bucket || 'FAST_FOLLOW_V1_5',
        categoryTag:
          s.categoryTag && s.categoryTag !== 'CORE_WORKFLOW'
            ? s.categoryTag
            : undefined,
        rationaleOrNote: s.rationaleOrNote || undefined,
      }));
    }
    return cfg.starterScope.map((t, idx) => ({
      id: `sc-${idx}`,
      title: t,
      bucket:
        idx < 3
          ? 'MUST_HAVE_V1'
          : idx < 6
            ? 'FAST_FOLLOW_V1_5'
            : 'PARKING_LOT_V2',
    }));
  });
  const [newFeatureInput, setNewFeatureInput] = useState('');
  const [showAllQuickAdd, setShowAllQuickAdd] = useState(false);
  const [lastAiAddedIds, setLastAiAddedIds] = useState<string[]>([]);
  const scopeHasMountedRef = useRef(false);

  // Step 4 State (Make or Buy) — Automatically synced from Step 3 (Scope) Phase 1 & Phase 2 parts
  const [parts, setParts] = useState<
    Array<{
      id: string;
      scopeItemId?: string;
      phaseBucket?: ScopeBucketType;
      title: string;
      capital?: boolean;
      choice: 'Buy' | 'Build' | 'Rent';
      upfront: number;
      monthly: number;
      note: string;
      quotesCount: number;
    }>
  >(() => {
    const savedFilter = plan.moduleDData?.buildVsBuy;
    const saved = savedFilter?.items;
    const activeScoped = scopeDeck.filter((s) => s.bucket !== 'PARKING_LOT_V2');

    if (savedFilter?.lastSavedAt || (saved && saved.length > 0)) {
      const base = (saved || []).map((it) => {
        const matchedScope = activeScoped.find(
          (s) =>
            s.id === it.id ||
            s.title.trim().toLowerCase() === it.title.trim().toLowerCase()
        );
        return {
          id: it.id,
          scopeItemId: matchedScope?.id,
          phaseBucket: matchedScope?.bucket,
          title: it.title,
          capital:
            it.costModel === 'ONE_OFF_PURCHASE' &&
            it.estimatedCostAmount >= 1000,
          choice: (it.tier === 'BUILD_IN_HOUSE'
            ? 'Build'
            : it.costModel === 'MONTHLY_SUBSCRIPTION'
              ? 'Rent'
              : 'Buy') as 'Buy' | 'Build' | 'Rent',
          upfront:
            it.costModel === 'ONE_OFF_PURCHASE' ? it.estimatedCostAmount : 0,
          monthly:
            it.costModel === 'MONTHLY_SUBSCRIPTION'
              ? it.estimatedCostAmount
              : 0,
          note: it.rationaleOrNote || it.vendorOrToolName || 'Configured',
          quotesCount: 0,
        };
      });

      // Auto-append any Phase 1/2 Scope items not yet present in saved Step 4
      const existingLower = new Set(
        base.map((b) => b.title.trim().toLowerCase())
      );
      const missingFromScope = activeScoped
        .filter((s) => !existingLower.has(s.title.trim().toLowerCase()))
        .map((s) => {
          const def = inferScopedPartCostDefaults(s, buildMethods);
          return {
            id: `p-sc-${s.id}`,
            scopeItemId: s.id,
            phaseBucket: s.bucket,
            title: s.title,
            capital: def.capital,
            choice: def.choice,
            upfront: def.upfront,
            monthly: def.monthly,
            note: def.note,
            quotesCount: 0,
          };
        });

      return [...base, ...missingFromScope];
    }

    if (activeScoped.length > 0) {
      return activeScoped.map((s) => {
        const def = inferScopedPartCostDefaults(s, buildMethods);
        return {
          id: `p-sc-${s.id}`,
          scopeItemId: s.id,
          phaseBucket: s.bucket,
          title: s.title,
          capital: def.capital,
          choice: def.choice,
          upfront: def.upfront,
          monthly: def.monthly,
          note: def.note,
          quotesCount: 0,
        };
      });
    }

    return cfg.starterParts.map((p) => {
      const isMake = p.defaultTier === 'BUILD_IN_HOUSE';
      return {
        id: p.id,
        title: p.title,
        capital: p.capital,
        choice: isMake ? 'Build' : p.buyUpfront > 0 ? 'Buy' : 'Rent',
        upfront: isMake ? p.makeUpfront : p.buyUpfront,
        monthly: isMake ? p.makeMonthly : p.buyMonthly,
        note: isMake ? p.makeNote : p.buyNote,
        quotesCount: p.capital ? 1 : 0,
      };
    });
  });
  const [newPartTitle, setNewPartTitle] = useState('');
  const partsHasMountedRef = useRef(false);
  const dismissedScopeIdsRef = useRef<Set<string>>(new Set());
  const [isGeneratingBuildBuyAi, setIsGeneratingBuildBuyAi] = useState(false);
  const [expandedPartHelpId, setExpandedPartHelpId] = useState<string | null>(
    null
  );
  const [partGuidanceById, setPartGuidanceById] = useState<
    Record<
      string,
      {
        whatItIs: string;
        typicalRange: string;
        smartTip: string;
        isEstimate: boolean;
      }
    >
  >({});
  const [preAiPartsSnapshot, setPreAiPartsSnapshot] = useState<
    typeof parts | null
  >(null);

  // Step 5 State (Option 1 · Interactive Gantt Work Plan)
  type FocusWorkPackageRow = {
    id: string;
    code: string;
    title: string;
    deliverable: string;
    owner: string;
    phase: 'Phase 1' | 'Phase 2';
    budget: number;
    startM: number;
    endM: number;
  };
  const buildWorkPackagesFromParts = (
    sourceParts: typeof parts
  ): FocusWorkPackageRow[] => {
    const isDigitalTrack =
      track === 'SAAS_SOFTWARE_AI' ||
      track === 'MARKETPLACE_PLATFORM' ||
      track === 'EDUCATION_PROGRAM_COHORT' ||
      track === 'PRODUCTIZED_SERVICE_AGENCY';
    const prefersSelf =
      buildMethods.includes('BUILD_MYSELF') ||
      buildMethods.includes('BRING_COFOUNDER');

    const sorted = [...sourceParts].sort((a, b) => {
      const aP2 = a.phaseBucket === 'FAST_FOLLOW_V1_5' ? 1 : 0;
      const bP2 = b.phaseBucket === 'FAST_FOLLOW_V1_5' ? 1 : 0;
      return aP2 - bP2;
    });

    const p1Total = sorted.filter(
      (p) => p.phaseBucket !== 'FAST_FOLLOW_V1_5'
    ).length;
    let p1Idx = 0;
    let p2Idx = 0;

    return sorted.map((p, idx) => {
      const isPhase2 = p.phaseBucket === 'FAST_FOLLOW_V1_5';
      let startM = 1;
      let endM = 2;
      if (!isPhase2) {
        const sowFast = /4.*week|6.*week|under 4|1 month|4–6/i.test(
          `${sowTimelineChoice} ${sowCustomTimeline}`
        );
        const maxP1Month = sowFast ? 2 : 3;
        const slot =
          p1Total <= maxP1Month
            ? p1Idx
            : Math.floor((p1Idx / Math.max(1, p1Total)) * maxP1Month);
        startM = Math.min(maxP1Month, slot + 1);
        endM = Math.min(
          maxP1Month,
          p.choice === 'Rent' || sowFast ? startM : startM + 1
        );
        p1Idx += 1;
      } else {
        const sowFast = /4.*week|6.*week|under 4|1 month|4–6/i.test(
          `${sowTimelineChoice} ${sowCustomTimeline}`
        );
        const p2StartBase = sowFast ? 3 : 4;
        startM = Math.min(5, p2StartBase + (p2Idx % 2));
        endM = Math.min(6, startM + 1);
        p2Idx += 1;
      }

      const owner =
        p.choice === 'Rent'
          ? 'Founder (In-house)'
          : p.choice === 'Buy'
            ? isDigitalTrack
              ? 'Developer / Agency'
              : 'Supplier / Contractor'
            : prefersSelf
              ? 'Founder (In-house)'
              : isDigitalTrack
                ? 'Developer / Agency'
                : 'Founder + Partner';

      const deliverable =
        p.choice === 'Rent' && p.monthly > 0
          ? `${p.title} configured & live (${formatPlanCurrency(p.monthly, currency)}/mo)`
          : p.note && p.note !== 'From Scope' && p.note !== 'Configured'
            ? p.note
            : `${p.title} complete & verified`;

      return {
        id: `wp-part-${p.id}`,
        code: `WP${idx + 1}`,
        title: p.title,
        deliverable,
        owner,
        phase: isPhase2 ? 'Phase 2' : 'Phase 1',
        budget: p.choice === 'Rent' ? 0 : Number(p.upfront) || 0,
        startM,
        endM,
      };
    });
  };

  const [wps, setWps] = useState<FocusWorkPackageRow[]>(() => {
    const savedSection = plan.moduleDData?.workPackagesAndFlow;
    const saved = savedSection?.workPackages;
    if (savedSection?.lastSavedAt || (saved && saved.length > 0)) {
      return (saved || []).map((w, idx) => {
        const rangeMatch = (w.otherTimelineWindowText || '').match(
          /M(\d)-M(\d)/
        );
        const startM = rangeMatch
          ? Math.max(1, Math.min(6, Number(rangeMatch[1])))
          : w.timelineWindow === 'WEEKS_1_TO_2'
            ? 1
            : w.timelineWindow === 'WEEKS_3_TO_4'
              ? 2
              : w.timelineWindow === 'MONTH_2_3'
                ? 2
                : Math.min(6, idx + 1);
        const endM = rangeMatch
          ? Math.max(startM, Math.min(6, Number(rangeMatch[2])))
          : w.timelineWindow === 'WEEKS_1_TO_2'
            ? 1
            : w.timelineWindow === 'WEEKS_3_TO_4'
              ? 2
              : w.timelineWindow === 'MONTH_2_3'
                ? 3
                : Math.min(6, startM + 1);
        const owner =
          w.otherExecutionModeText?.trim() ||
          (w.executionMode === 'EXTERNAL_PARTNER'
            ? 'Developer / Agency'
            : w.executionMode === 'SUPPLIER_OFF_SHELF'
              ? 'Supplier / Contractor'
              : 'Founder (In-house)');
        const phase: 'Phase 1' | 'Phase 2' =
          w.linkedTaskSummary === 'Phase 2'
            ? 'Phase 2'
            : w.linkedTaskSummary === 'Phase 1'
              ? 'Phase 1'
              : idx < 3
                ? 'Phase 1'
                : 'Phase 2';
        return {
          id: w.id || `wp-${idx + 1}`,
          code: w.wpCode || `WP${idx + 1}`,
          title: w.title,
          deliverable:
            w.deliverableMilestone ||
            w.deliverableMilestoneProof ||
            'Milestone complete',
          owner,
          phase,
          budget: Number(w.estimatedCostAmount) || 0,
          startM,
          endM,
        };
      });
    }
    if (parts.length > 0) {
      return buildWorkPackagesFromParts(parts);
    }
    return cfg.starterWps.map(([code, title, s, e, d], idx) => ({
      id: `wp-starter-${idx + 1}`,
      code,
      title,
      deliverable: d,
      owner: idx === 0 ? 'Founder (In-house)' : 'Founder + Partner',
      phase: idx < cfg.starterWps.length - 1 ? 'Phase 1' : 'Phase 2',
      budget: 0,
      startM: s,
      endM: e,
    }));
  });
  const wpsHasMountedRef = useRef(false);
  const [isGeneratingWpsAi, setIsGeneratingWpsAi] = useState(false);
  const [preAiWpsSnapshot, setPreAiWpsSnapshot] = useState<
    FocusWorkPackageRow[] | null
  >(null);

  // Reset starter items smoothly when founder switches primary track (if unsaved or still untouched starter items)
  const handleTrackSwitch = (nextTrack: ProductTrackType) => {
    setTrack(nextTrack);
    const nextCfg = ADAPTIVE_TRACKS[nextTrack] || ADAPTIVE_TRACKS.OTHER;
    setFormFactors([nextCfg.formats[0][0]]);
    setLaunchApproach(nextCfg.launches[0][0]);
    setSelectedChannels([nextCfg.channels[0][0]]);
    setLockedChannels({});
    setFulfillments([nextCfg.fulfillments[0][0]]);
    const allStarterScopeTitles = new Set(
      Object.values(ADAPTIVE_TRACKS).flatMap((t) =>
        t.starterScope.map((s) => s.trim().toLowerCase())
      )
    );
    const isUntouchedStarterScope =
      !plan.moduleDData?.scopeFilter?.lastSavedAt ||
      (scopeDeck.length > 0 &&
        scopeDeck.every((s) =>
          allStarterScopeTitles.has(s.title.trim().toLowerCase())
        ));
    if (isUntouchedStarterScope) {
      setScopeDeck(
        nextCfg.starterScope.map((t, idx) => ({
          id: `sc-${nextTrack}-${idx}`,
          title: t,
          bucket:
            idx < 3
              ? 'MUST_HAVE_V1'
              : idx < 6
                ? 'FAST_FOLLOW_V1_5'
                : 'PARKING_LOT_V2',
        }))
      );
    }
    const allStarterPartIds = new Set(
      Object.values(ADAPTIVE_TRACKS).flatMap((t) =>
        t.starterParts.map((p) => p.id)
      )
    );
    const isUntouchedStarterParts =
      !plan.moduleDData?.buildVsBuy?.lastSavedAt ||
      (parts.length > 0 && parts.every((p) => allStarterPartIds.has(p.id)));
    if (isUntouchedStarterParts) {
      setParts(
        nextCfg.starterParts.map((p) => {
          const isMake = p.defaultTier === 'BUILD_IN_HOUSE';
          return {
            id: p.id,
            title: p.title,
            capital: p.capital,
            choice: isMake ? 'Build' : p.buyUpfront > 0 ? 'Buy' : 'Rent',
            upfront: isMake ? p.makeUpfront : p.buyUpfront,
            monthly: isMake ? p.makeMonthly : p.buyMonthly,
            note: isMake ? p.makeNote : p.buyNote,
            quotesCount: p.capital ? 1 : 0,
          };
        })
      );
    }
    const isUntouchedStarterWps =
      !plan.moduleDData?.workPackagesAndFlow?.lastSavedAt ||
      (wps.length > 0 && wps.every((w) => /^wp-[A-Z_]+-\d+$/.test(w.id)));
    if (isUntouchedStarterWps) {
      setWps(
        nextCfg.starterWps.map(([code, title, s, e, d], idx) => ({
          id: `wp-${nextTrack}-${idx + 1}`,
          code,
          title,
          deliverable: d,
          owner: idx === 0 ? 'Founder (In-house)' : 'Founder + Partner',
          phase: idx < nextCfg.starterWps.length - 1 ? 'Phase 1' : 'Phase 2',
          budget: 0,
          startM: s,
          endM: e,
        }))
      );
    }
  };

  // Blind Spot Triage State (hydrated from persisted blindSpotAudit)
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => plan.moduleDData?.blindSpotAudit?.blindSpotDecisions || {});

  // Totals & Weighted Channel Math (supports any number of channels)
  const channelDetails = useMemo(() => {
    const defaultEqual =
      selectedChannels.length > 0
        ? Math.round(100 / selectedChannels.length)
        : 100;

    const baseList = selectedChannels.map((ch) => {
      const found = cfg.channels.find((c) => c[0] === ch);
      const defaultFee = found ? found[3] : 5;
      const feePct =
        customChannelFees[ch] !== undefined ? customChannelFees[ch] : defaultFee;
      const rawShare =
        channelShares[ch] !== undefined ? channelShares[ch] : defaultEqual;
      return {
        code: ch,
        label: found ? found[1] : otherChannelText || 'Custom channel',
        ownOrRent: (found ? found[2] : 'rent') as 'own' | 'rent',
        feePct: Math.max(0, Math.min(100, feePct)),
        rawShare: Math.max(0, rawShare),
      };
    });

    const rawShareSum = baseList.reduce((acc, m) => acc + m.rawShare, 0);
    const matched = baseList.map((m) => {
      const effectiveSharePct =
        rawShareSum > 0
          ? (m.rawShare / rawShareSum) * 100
          : baseList.length > 0
            ? 100 / baseList.length
            : 100;
      return { ...m, effectiveSharePct };
    });

    const ownPct = matched.length
      ? Math.round(
          matched
            .filter((m) => m.ownOrRent === 'own')
            .reduce((acc, m) => acc + m.effectiveSharePct, 0)
        )
      : 100;

    const avgFee = matched.length
      ? matched.reduce(
          (acc, m) => acc + (m.feePct * m.effectiveSharePct) / 100,
          0
        )
      : 3;

    const netKeptPer100 = Number((100 - avgFee).toFixed(2));
    const feePer100 = Number(avgFee.toFixed(2));
    const feeAt10kMonthly = Math.round((10000 * avgFee) / 100);

    return {
      matched,
      rawShareSum,
      ownPct,
      avgFee,
      netKeptPer100,
      feePer100,
      feeAt10kMonthly,
    };
  }, [
    selectedChannels,
    cfg.channels,
    otherChannelText,
    channelShares,
    customChannelFees,
  ]);

  const costTotals = useMemo(() => {
    let upfront = 0;
    let monthly = 0;
    let grantCap = 0;
    parts.forEach((p) => {
      upfront += p.upfront;
      monthly += p.monthly;
      if (p.capital && p.choice !== 'Rent') {
        grantCap += p.upfront;
      }
    });
    return { upfront, monthly, grantCap };
  }, [parts]);

  // Live Statement of Work (SoW) generated from Build, Buy, and Rent decisions + Scope
  const sowData = useMemo(() => {
    const buildRows = parts.filter((p) => p.choice === 'Build');
    const buyRows = parts.filter((p) => p.choice === 'Buy');
    const rentRows = parts.filter((p) => p.choice === 'Rent');
    const outOfScopeV2 = scopeDeck
      .filter((s) => s.bucket === 'PARKING_LOT_V2' && s.title.trim())
      .map((s) => s.title.trim());

    const SUPPLIER_CAT_LABELS: Record<QuoteSupplierCategory, string> = {
      DEV_AGENCY: 'Software & web build',
      NO_CODE_STUDIO: 'E-commerce & no-code',
      EQUIPMENT_SUPPLIER: 'Equipment & machinery',
      BRANDING_DESIGN: 'Packaging & brand',
      OTHER: sowCustomCatText.trim() || 'Specialist supplier',
    };
    const supplierCategoryLabel = SUPPLIER_CAT_LABELS[sowSupplierCat];

    const timelineLabel =
      sowTimelineChoice === 'Other'
        ? sowCustomTimeline.trim() || 'Custom schedule'
        : sowTimelineChoice;

    const effectiveSowTitle =
      sowBriefTitle.trim() || `${plan.title || 'Project'} — V1 Statement of Work`;

    const effectiveBudgetText =
      sowBudgetOverride.trim() ||
      `${formatPlanCurrency(costTotals.upfront, currency)} ex-VAT`;

    const primaryChannelLabel =
      channelDetails.matched[0]?.label || 'Direct website';

    const quotedDeliverables = [...buildRows, ...buyRows].map((p, idx) => {
      const phaseTag =
        p.phaseBucket === 'FAST_FOLLOW_V1_5' ? 'Phase 2' : 'Phase 1';
      const costHint =
        p.upfront > 0
          ? `Target est: ${formatPlanCurrency(p.upfront, currency)} ex-VAT`
          : '';
      const descParts = [
        `${p.choice} (${phaseTag})`,
        p.note?.trim() || '',
        costHint,
      ].filter(Boolean);
      return {
        id: p.id || `sow_${idx + 1}`,
        name: p.title,
        description: descParts.join(' · '),
        targetDays: p.choice === 'Build' ? 14 : 7,
      };
    });

    const compactScopeForConcierge = [
      `Supplier category: ${supplierCategoryLabel}.`,
      `Project: ${plan.title} (${cfg.shortName}) — ${
        plan.conceptCanvas?.proposedSolution ||
        plan.conceptCanvas?.coreProblem ||
        'V1 launch scope'
      }.`,
      `Target customer: ${
        plan.conceptCanvas?.targetCustomer || 'Primary beachhead buyers'
      }. Primary channel: ${primaryChannelLabel}.`,
      rentRows.length > 0
        ? `Rented / off-the-shelf stack (integrate only — do NOT custom-build): ${rentRows
            .map((r) => r.title)
            .join(', ')}.`
        : '',
      outOfScopeV2.length > 0
        ? `Explicitly out of scope for V1: ${outOfScopeV2.join(', ')}.`
        : '',
      customSowNotes.trim() ? `Founder notes: ${customSowNotes.trim()}` : '',
      `Quote format required: Itemized net ex-VAT quote on company letterhead (${
        selectedCountry === 'GB'
          ? 'Innovate UK / Start Up Loans'
          : 'LEO / Enterprise Ireland Appendix C'
      } compliant) showing company/VAT registration, lead time, and payment milestones.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const contactSummaryParts = [
      sowContactName.trim() || founderName || 'Founder',
      sowContactCompany.trim() || plan.title || '',
      sowContactEmail.trim() || '',
      sowContactPhone.trim() || '',
    ].filter(Boolean);

    const markdownLines: string[] = [
      `# ${effectiveSowTitle}`,
      `Date: ${new Date().toISOString().slice(0, 10)} · Supplier Type: ${supplierCategoryLabel}`,
      `Send Quotes To: ${contactSummaryParts.join(' · ')}`,
      ``,
      `## 1. Project Overview`,
      `- **Business / Project:** ${sowContactCompany.trim() || plan.title}`,
      `- **Product Format:** ${cfg.shortName}`,
      `- **Target Customer:** ${
        plan.conceptCanvas?.targetCustomer || 'See project brief'
      }`,
      `- **Core Problem & Outcome:** ${
        plan.conceptCanvas?.proposedSolution ||
        plan.conceptCanvas?.coreProblem ||
        'Focused Version 1 launch'
      }`,
      `- **Primary Sales Channel:** ${primaryChannelLabel}`,
      `- **Target Delivery Timeline:** ${timelineLabel}`,
      `- **Target Budget (ex-VAT):** ${effectiveBudgetText}`,
      ``,
      `## 2. Custom Build Deliverables (${buildRows.length})`,
      ...(buildRows.length > 0
        ? buildRows.map(
            (b, i) =>
              `${i + 1}. **${b.title}** (${
                b.phaseBucket === 'FAST_FOLLOW_V1_5' ? 'Phase 2' : 'Phase 1'
              })${b.note ? ` — ${b.note}` : ''}${
                b.upfront > 0
                  ? ` [Est. ${formatPlanCurrency(b.upfront, currency)} ex-VAT]`
                  : ''
              }`
          )
        : ['_No custom build items selected._']),
      ``,
      `## 3. Equipment, Licences & One-Off Purchases (${buyRows.length})`,
      ...(buyRows.length > 0
        ? buyRows.map(
            (b, i) =>
              `${i + 1}. **${b.title}**${b.note ? ` — ${b.note}` : ''}${
                b.upfront > 0
                  ? ` [Est. ${formatPlanCurrency(b.upfront, currency)} ex-VAT]`
                  : ''
              }`
          )
        : ['_No one-off buy items selected._']),
      ``,
      `## 4. Existing Rented / Off-the-Shelf Stack (Integration Only — Do Not Custom-Build)`,
      ...(rentRows.length > 0
        ? rentRows.map(
            (r) =>
              `- **${r.title}**${r.note ? ` — ${r.note}` : ''}${
                r.monthly > 0
                  ? ` (${formatPlanCurrency(r.monthly, currency)}/mo)`
                  : ''
              }`
          )
        : ['_No rented tools listed._']),
      ...(outOfScopeV2.length > 0
        ? [
            ``,
            `## 5. Explicitly Out of Scope for Version 1`,
            ...outOfScopeV2.map((t) => `- ${t}`),
          ]
        : []),
      ...(customSowNotes.trim()
        ? [``, `## Additional Supplier Instructions`, customSowNotes.trim()]
        : []),
      ``,
      `## Quotation & Delivery Details`,
      `- **Reply To:** ${contactSummaryParts.join(' · ')}`,
      `- Formal itemized quotation on company letterhead showing company registration & VAT number`,
      `- Net ex-VAT pricing broken down by deliverable / line item above`,
      `- Estimated delivery timeline, milestone schedule, warranty/support terms, and full IP assignment upon payment`,
    ];

    const fileSlug =
      (plan.title || 'project')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project';

    const exportPayload: SowExportPayload = {
      fileSlug,
      title: effectiveSowTitle,
      dateStr: new Date().toISOString().slice(0, 10),
      supplierCategoryLabel,
      businessName: sowContactCompany.trim() || plan.title || 'Startup Project',
      contactLine: contactSummaryParts.join(' · '),
      productFormat: cfg.shortName,
      targetCustomer: plan.conceptCanvas?.targetCustomer || '',
      overviewNarrative:
        plan.conceptCanvas?.proposedSolution ||
        plan.conceptCanvas?.coreProblem ||
        '',
      primaryChannel: primaryChannelLabel,
      timelineLabel,
      budgetLabel: effectiveBudgetText,
      buildRows: buildRows.map((b) => ({
        title: b.title,
        phaseLabel:
          b.phaseBucket === 'FAST_FOLLOW_V1_5' ? 'Phase 2' : 'Phase 1',
        note: b.note || undefined,
        estimateLabel:
          b.upfront > 0
            ? `Est. ${formatPlanCurrency(b.upfront, currency)}`
            : 'Quote required',
      })),
      buyRows: buyRows.map((b) => ({
        title: b.title,
        phaseLabel:
          b.phaseBucket === 'FAST_FOLLOW_V1_5' ? 'Phase 2' : 'Phase 1',
        note: b.note || undefined,
        estimateLabel:
          b.upfront > 0
            ? `Est. ${formatPlanCurrency(b.upfront, currency)}`
            : 'Quote required',
      })),
      rentRows: rentRows.map((r) => ({
        title: r.title,
        note: r.note || undefined,
        monthlyLabel:
          r.monthly > 0 ? `${formatPlanCurrency(r.monthly, currency)}/mo` : undefined,
      })),
      outOfScopeV2,
      additionalInstructions: customSowNotes.trim() || undefined,
      grantComplianceLabel:
        selectedCountry === 'GB'
          ? 'Innovate UK / Start Up Loans'
          : 'LEO / Enterprise Ireland Appendix C',
    };

    return {
      buildRows,
      buyRows,
      rentRows,
      outOfScopeV2,
      supplierCategoryLabel,
      effectiveSowTitle,
      effectiveBudgetText,
      timelineLabel,
      primaryChannelLabel,
      contactSummaryParts,
      quotedDeliverables,
      compactScopeForConcierge,
      exportPayload,
      markdown: markdownLines.join('\n'),
    };
  }, [
    parts,
    scopeDeck,
    sowSupplierCat,
    sowCustomCatText,
    sowBriefTitle,
    sowBudgetOverride,
    sowTimelineChoice,
    sowCustomTimeline,
    sowContactName,
    sowContactEmail,
    sowContactCompany,
    sowContactPhone,
    channelDetails.matched,
    currency,
    plan.title,
    plan.conceptCanvas,
    cfg.shortName,
    customSowNotes,
    selectedCountry,
    founderName,
    costTotals.upfront,
  ]);

  // Save Helpers
  const saveStep1 = async () => {
    if (isVaultReadonly) return;
    const buildOptions = getBuildProductionOptions(track);
    const chosenLabels = buildMethods.map((code) =>
      code === 'OTHER' && otherLaunch.trim()
        ? otherLaunch.trim()
        : buildOptions.find((o) => o.value === code)?.label || code
    );
    const payload: ProductVehicleStep1Data = {
      productTrack: track,
      otherProductTrackText: otherTrack,
      formFactor,
      formFactors,
      otherFormFactorText: otherFormat,
      v1PrototypeApproach: launchApproach,
      buildAndProductionMethods: buildMethods,
      otherV1PrototypeApproachText: otherLaunch,
      launchTimeline: timeline,
      otherLaunchTimelineText: otherTimeline,
      ahaMomentNarrative:
        ahaMomentNarrative.trim() ||
        `${plan.title} delivers ${cfg.shortName.toLowerCase()} for ${plan.conceptCanvas?.targetCustomer || 'customers'}.`,
      whyThisVehicleFitsCustomer:
        existingV?.whyThisVehicleFitsCustomer ||
        `Built via ${chosenLabels.join(' + ')}.`,
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep1ProductVehicle(payload, 20);
  };

  const saveStep2 = async () => {
    if (isVaultReadonly) return;
    const primary = selectedChannels[0] || 'DIRECT_WEB_STRIPE';
    const secondary = selectedChannels.slice(1);
    const primaryShare = Math.round(
      channelDetails.matched[0]?.effectiveSharePct ?? 100
    );
    const payload: ChannelMatrixStep2Data = {
      primaryChannel: primary,
      otherPrimaryChannelText: otherChannelText,
      secondaryChannels: secondary,
      primaryChannelSharePercent: primaryShare,
      estimatedBlendedFeePercent: Number(channelDetails.avgFee.toFixed(1)),
      deliveryFulfillmentModel: fulfillment,
      deliveryFulfillmentModels: fulfillments,
      otherDeliveryFulfillmentText: otherFulfillment,
      rentToOwnBridgeStrategy:
        existingCh?.rentToOwnBridgeStrategy ||
        'Convert marketplace discovery buyers to direct repeat customers.',
      channelWhyItFitsNotes: existingCh?.channelWhyItFitsNotes || '',
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep2ChannelMatrix(payload, 35);
  };

  const saveStep3 = async (overrideDeck?: typeof scopeDeck) => {
    if (isVaultReadonly) return;
    const deckToSave = overrideDeck ?? scopeDeck;
    const items: ScopeFilterItem[] = deckToSave.map((s) => ({
      id: s.id,
      title: s.title,
      bucket: s.bucket || 'PARKING_LOT_V2',
      categoryTag: s.categoryTag || 'CORE_WORKFLOW',
      effortImpact: s.bucket === 'MUST_HAVE_V1' ? 'MEDIUM' : 'LOW',
      rationaleOrNote: s.rationaleOrNote || '',
    }));
    const payload: ScopeFilterStep3Data = {
      items,
      scopeDisciplineRule: '',
      whatWeRefuseToBuildInV1Narrative: items
        .filter((i) => i.bucket === 'PARKING_LOT_V2')
        .map((i) => i.title)
        .join(', '),
      whyThisLeanV1WinsFasterNarrative:
        'Phase 1 launches trading quickly while Phase 2 completes the full commercial product.',
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep3ScopeFilter(payload, 55);
  };

  // Auto-persist Scope changes (add, delete, phase toggle, inline edit, AI add) so refresh never resets to starter items
  useEffect(() => {
    if (!scopeHasMountedRef.current) {
      scopeHasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly) return;
    const timer = setTimeout(() => {
      void saveStep3(scopeDeck);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeDeck]);

  const saveStep4 = async (overrideParts?: typeof parts) => {
    if (isVaultReadonly) return;
    const listToSave = overrideParts ?? parts;
    const items: BuildVsBuyItem[] = listToSave.map((p) => ({
      id: p.id,
      title: p.title,
      tier: p.choice === 'Build' ? 'BUILD_IN_HOUSE' : 'BUY_RENT_OFF_SHELF',
      categoryTag: p.capital ? 'EQUIPMENT_CAPEX' : 'CORE_PLATFORM',
      costModel:
        p.upfront > 0
          ? 'ONE_OFF_PURCHASE'
          : p.monthly > 0
            ? 'MONTHLY_SUBSCRIPTION'
            : 'SWEAT_EQUITY_ZERO',
      estimatedCostAmount: p.upfront > 0 ? p.upfront : p.monthly,
      rationaleOrNote: p.note,
    }));
    const payload: BuildVsBuyStep4Data = {
      items,
      coreIpOwnershipRule: '',
      secretSauceInHouseNarrative: 'Keep core customer value in-house; rent standard infrastructure.',
      whyBuyAndPartnerSavesTimeNarrative: 'Off-the-shelf billing and tools cut months off launch.',
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep4BuildVsBuy(payload, 75);
  };

  // Live-sync Phase 1 & Phase 2 Scope items straight into Step 4 (Make or buy)
  useEffect(() => {
    const activeScoped = scopeDeck.filter(
      (s) => s.bucket !== 'PARKING_LOT_V2' && s.title.trim()
    );
    const activeScopeById = new Map(activeScoped.map((s) => [s.id, s]));

    setParts((prev) => {
      // Keep custom parts & still-active scoped parts (updating title/phase if edited in Scope)
      const kept = prev
        .filter((p) => !p.scopeItemId || activeScopeById.has(p.scopeItemId))
        .map((p) => {
          if (!p.scopeItemId) return p;
          const sc = activeScopeById.get(p.scopeItemId);
          if (!sc) return p;
          return {
            ...p,
            title: sc.title,
            phaseBucket: sc.bucket,
          };
        });

      const keptScopeIds = new Set(
        kept.map((p) => p.scopeItemId).filter(Boolean)
      );
      const keptLowerTitles = new Set(
        kept.map((p) => p.title.trim().toLowerCase())
      );

      const additions = activeScoped
        .filter(
          (s) =>
            !dismissedScopeIdsRef.current.has(s.id) &&
            !keptScopeIds.has(s.id) &&
            !keptLowerTitles.has(s.title.trim().toLowerCase())
        )
        .map((s) => {
          const def = inferScopedPartCostDefaults(s, buildMethods);
          return {
            id: `p-sc-${s.id}`,
            scopeItemId: s.id,
            phaseBucket: s.bucket,
            title: s.title,
            capital: def.capital,
            choice: def.choice,
            upfront: def.upfront,
            monthly: def.monthly,
            note: def.note,
            quotesCount: 0,
          };
        });

      if (
        additions.length === 0 &&
        kept.length === prev.length &&
        kept.every(
          (k, i) =>
            k.title === prev[i]?.title &&
            k.phaseBucket === prev[i]?.phaseBucket
        )
      ) {
        return prev;
      }

      return [...kept, ...additions];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeDeck]);

  // Auto-persist Step 4 (Make or buy) changes so refresh never loses cost or choice edits
  useEffect(() => {
    if (!partsHasMountedRef.current) {
      partsHasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly) return;
    const timer = setTimeout(() => {
      void saveStep4(parts);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts]);

  const saveStep5 = async (overrideWps?: typeof wps) => {
    if (isVaultReadonly) return;
    const listToSave = overrideWps ?? wps;
    const wpItems: ProductWorkPackageItem[] = listToSave.map((w, idx) => ({
      id: w.id || `wp-${idx + 1}`,
      wpCode: w.code || `WP${idx + 1}`,
      title: w.title,
      timelineWindow:
        w.endM <= 1
          ? 'WEEKS_1_TO_2'
          : w.endM <= 2
            ? 'WEEKS_3_TO_4'
            : w.endM <= 3
              ? 'MONTH_2_3'
              : 'OTHER',
      otherTimelineWindowText: `M${w.startM}-M${w.endM}`,
      executionMode:
        w.owner === 'Founder (In-house)'
          ? 'IN_HOUSE'
          : w.owner === 'Supplier / Contractor'
            ? 'SUPPLIER_OFF_SHELF'
            : 'EXTERNAL_PARTNER',
      otherExecutionModeText: w.owner,
      costModel: w.budget > 0 ? 'ONE_OFF_PURCHASE' : 'SWEAT_EQUITY_ZERO',
      estimatedCostAmount: Number(w.budget) || 0,
      deliverableMilestone: w.deliverable,
      linkedTaskSummary: w.phase,
      isGrantEligibleRAndDOrPrototype: w.phase === 'Phase 1',
    }));
    const payload: WorkPackagesStep5Data = {
      workPackages: wpItems,
      flowStages: [],
      executionCadenceRule: '',
      technicalMeritAndInnovationNarrative: `${plan.title} executes across ${wpItems.length} structured work packages.`,
      bottleneckAndDeRiskingNarrative:
        'Milestone proof gates verify progress before unlocking subsequent spend.',
      lastSavedAt: new Date().toISOString(),
    };
    await onSaveStep5WorkPackages(payload, 90);
  };

  // Auto-persist Work Plan edits so refresh never resets Gantt bars, budgets, or titles
  useEffect(() => {
    if (!wpsHasMountedRef.current) {
      wpsHasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly) return;
    const timer = setTimeout(() => {
      void saveStep5(wps);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wps]);

  // Dynamic Blind Spots for Module D
  const productBlindSpots = useMemo<FocusBlindSpotCard[]>(() => {
    const v1Count = scopeDeck.filter((s) => s.bucket === 'MUST_HAVE_V1').length;
    const unquotedCapex = parts.filter(
      (p) => p.capital && p.choice !== 'Rent' && p.quotesCount < 3
    );
    const cards: FocusBlindSpotCard[] = [];

    if (v1Count > 5) {
      cards.push({
        id: 'd-scope',
        tag: 'Rollout',
        title: `${v1Count} items in Phase 1 may delay your initial launch`,
        description:
          'Keep your full product vision intact in Phase 2 while shipping the 3–5 core items first so you start generating revenue sooner.',
        onFixNow: () => onStepChange(2),
      });
    }
    if (isGrantsRegion && unquotedCapex.length > 0) {
      cards.push({
        id: 'd-quotes',
        tag: 'Grants',
        title: `${unquotedCapex[0].title} needs 3 written supplier quotes`,
        description:
          'Grant assessors require 3 independent quotes for capital items ≥ €1,000 (and never fund laptops or phones).',
        onFixNow: () => onStepChange(3),
      });
    }
    if (channelDetails.ownPct < 50) {
      cards.push({
        id: 'd-channel',
        tag: 'Channels',
        title: 'Rented marketplaces take high fees and keep the customer list',
        description:
          'Use marketplaces for discovery, then bring repeat customers back to your own direct site.',
        onFixNow: () => onStepChange(1),
      });
    }
    cards.push(
      {
        id: 'd-bottleneck',
        tag: 'Capacity',
        title: 'Check your single biggest delivery bottleneck',
        description:
          'Whether it’s equipment hours, manual onboarding, or stock lead times—make sure weekly capacity matches your Pricing target.',
      },
      {
        id: 'd-pilot',
        tag: 'Launch',
        title: 'Prove repeat usage with your first 10 customers before scaling spend',
        description:
          'Run a small pilot or pre-sale before committing to long leases or large batch orders.',
      }
    );
    return cards;
  }, [scopeDeck, parts, isGrantsRegion, channelDetails.ownPct, onStepChange]);

  /* =========================================================
     STEP 2 (INDEX 2): OPTION 2 — SINGLE TABLE + PHASE TOGGLE
     ========================================================= */
  if (stepIndex === 2) {
    const p1Items = scopeDeck.filter((s) => s.bucket === 'MUST_HAVE_V1');
    const p2Items = scopeDeck.filter((s) => s.bucket === 'FAST_FOLLOW_V1_5');
    const laterItems = scopeDeck.filter((s) => s.bucket === 'PARKING_LOT_V2');

    const quickAddSuggestions = cfg.quickAddScope.filter(
      (st) =>
        !scopeDeck.some(
          (item) => item.title.trim().toLowerCase() === st.trim().toLowerCase()
        )
    );
    const visibleQuickAdds = showAllQuickAdd
      ? quickAddSuggestions
      : quickAddSuggestions.slice(0, 8);
    const hiddenQuickAddCount = Math.max(
      0,
      quickAddSuggestions.length - visibleQuickAdds.length
    );

    const phasePills: Array<[ScopeBucketType, string]> = [
      ['MUST_HAVE_V1', 'Phase 1'],
      ['FAST_FOLLOW_V1_5', 'Phase 2'],
      ['PARKING_LOT_V2', 'Later'],
    ];

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_380px]">
        {/* Left: Crisp Single Checklist Table with [Phase 1 | Phase 2 | Later] Toggle */}
        <div className="overflow-y-auto bg-white px-6 pb-24 pt-9 sm:px-12 scroll-thin">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm text-slate-500">Scope &amp; rollout</div>
              <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
                What’s in your product — and what ships first?
              </h1>
              <p className="mt-1.5 text-[15px] text-slate-500">
                List every part of your full commercial product, then tag each item’s rollout phase.
              </p>
            </div>

            {!isVaultReadonly ? (
              <button
                type="button"
                disabled={isGeneratingScopeAi}
                onClick={async () => {
                  setIsGeneratingScopeAi(true);
                  try {
                    const buildOpts = getBuildProductionOptions(track);
                    const formFactorsSummary = formFactors
                      .map((ff) =>
                        ff === 'OTHER' && otherFormat.trim()
                          ? otherFormat.trim()
                          : cfg.formats.find((f) => f[0] === ff)?.[1] || ff
                      )
                      .join(' + ');
                    const buildMethodsSummary = buildMethods
                      .map((bm) =>
                        bm === 'OTHER' && otherLaunch.trim()
                          ? otherLaunch.trim()
                          : buildOpts.find((o) => o.value === bm)?.label || bm
                      )
                      .join(' + ');
                    const channelsSummary = channelDetails.matched
                      .map(
                        (c) =>
                          `${c.label} (${Math.round(c.effectiveSharePct)}%, ${c.feePct}% fee)`
                      )
                      .join(', ');
                    const onboardingSummary = fulfillments
                      .map((fl) =>
                        fl === 'OTHER' && otherFulfillment.trim()
                          ? otherFulfillment.trim()
                          : cfg.fulfillments.find((f) => f[0] === fl)?.[1] || fl
                      )
                      .join(' + ');

                    const res = await onGenerateAiScopeFilter({
                      selectedTrack: track,
                      otherProductTrackText: otherTrack,
                      formFactor,
                      formFactorsSummary,
                      productDescription: ahaMomentNarrative.trim(),
                      buildMethodsSummary,
                      launchTimelineSummary:
                        timeline === 'OTHER' && otherTimeline.trim()
                          ? otherTimeline.trim()
                          : TIMELINE_MONTHS[timeline]?.[0] || '',
                      primaryChannel: selectedChannels[0],
                      channelsSummary,
                      onboardingSummary,
                      currentScopeItems: scopeDeck.map((s) => ({
                        id: s.id,
                        title: s.title,
                        bucket: s.bucket,
                        categoryTag: s.categoryTag || 'CORE_WORKFLOW',
                        effortImpact: 'MEDIUM' as const,
                        rationaleOrNote: s.rationaleOrNote || '',
                      })),
                    });
                    if (res?.items?.length) {
                      const existingLower = new Set(
                        scopeDeck.map((s) => s.title.trim().toLowerCase())
                      );
                      const fresh = (res.items as ScopeFilterItem[])
                        .filter(
                          (it) =>
                            it.title?.trim() &&
                            !existingLower.has(it.title.trim().toLowerCase())
                        )
                        .map((it, idx) => ({
                          id: it.id || `ai-${Date.now()}-${idx}`,
                          title: it.title.trim(),
                          bucket:
                            it.bucket ||
                            (idx < 5 ? 'MUST_HAVE_V1' : 'FAST_FOLLOW_V1_5'),
                          categoryTag:
                            it.categoryTag &&
                            it.categoryTag !== 'CORE_WORKFLOW'
                              ? it.categoryTag
                              : undefined,
                          rationaleOrNote: it.rationaleOrNote || undefined,
                        }));

                      if (fresh.length > 0) {
                        const nextDeck = [...scopeDeck, ...fresh];
                        setScopeDeck(nextDeck);
                        setLastAiAddedIds(fresh.map((f) => f.id));
                        void saveStep3(nextDeck);
                        notify(
                          `Added ${fresh.length} tailored parts to your product scope`
                        );
                      } else {
                        notify('Your scope list already covers these parts');
                      }
                    } else if (res?.reason) {
                      notify(res.reason);
                    } else {
                      notify('Could not draft scope items — try again');
                    }
                  } finally {
                    setIsGeneratingScopeAi(false);
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
              >
                {isGeneratingScopeAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                )}
                {isGeneratingScopeAi
                  ? 'Analysing product…'
                  : 'Suggest missing parts'}
              </button>
            ) : null}
          </div>

          {/* Add Feature / Product Item Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFeatureInput.trim() || isVaultReadonly) return;
              setScopeDeck((prev) => [
                ...prev,
                {
                  id: `sc-${Date.now()}`,
                  title: newFeatureInput.trim(),
                  bucket: 'MUST_HAVE_V1',
                },
              ]);
              setNewFeatureInput('');
            }}
            className="mt-6 flex gap-2"
          >
            <input
              type="text"
              disabled={isVaultReadonly}
              value={newFeatureInput}
              onChange={(e) => setNewFeatureInput(e.target.value)}
              placeholder="Add a part to build, source, or get quoted…"
              className="flex-1 rounded-xl border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-emerald-700 sm:text-sm"
            />
            <button
              type="submit"
              disabled={isVaultReadonly || !newFeatureInput.trim()}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          {/* Quick-Add Common Buildable / Supplier-Priced Parts */}
          {quickAddSuggestions.length > 0 && !isVaultReadonly ? (
            <div className="mt-3.5 rounded-2xl border border-line bg-surface/60 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600">
                  Quick add common parts to build, source &amp; price:
                </span>
                {quickAddSuggestions.length > 8 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllQuickAdd((v) => !v)}
                    className="font-medium text-emerald-800 hover:underline"
                  >
                    {showAllQuickAdd
                      ? 'Show fewer'
                      : `Show all (${quickAddSuggestions.length})`}
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {visibleQuickAdds.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() =>
                      setScopeDeck((prev) => [
                        ...prev,
                        {
                          id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          title: suggestion,
                          bucket: 'MUST_HAVE_V1',
                        },
                      ])
                    }
                    className="rounded-full border border-line bg-white px-2.5 py-1 text-slate-700 transition hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-900"
                  >
                    + {suggestion}
                  </button>
                ))}
                {hiddenQuickAddCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllQuickAdd(true)}
                    className="rounded-full border border-dashed border-line px-2.5 py-1 font-medium text-slate-500 transition hover:border-slate-400 hover:text-slate-800"
                  >
                    +{hiddenQuickAddCount} more
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Subtle AI Auto-Added Banner with 1-Click Undo */}
          {lastAiAddedIds.length > 0 && !isVaultReadonly ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-950">
              <span>
                <b>
                  Added{' '}
                  {
                    scopeDeck.filter((row) => lastAiAddedIds.includes(row.id))
                      .length
                  }{' '}
                  tailored parts
                </b>{' '}
                to your product scope — adjust phases or remove any you don’t need.
              </span>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const addedSet = new Set(lastAiAddedIds);
                    setScopeDeck((prev) =>
                      prev.filter((row) => !addedSet.has(row.id))
                    );
                    setLastAiAddedIds([]);
                    notify('Removed AI-added parts');
                  }}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  Undo AI additions
                </button>
                <button
                  type="button"
                  onClick={() => setLastAiAddedIds([])}
                  className="text-slate-500 hover:text-slate-800"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}

          {/* Unified Product Scope Table */}
          {scopeDeck.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface/50 p-8 text-center text-sm text-slate-500">
              No product items listed yet. Type above or click <b>Suggest missing parts</b> to build your list.
            </div>
          ) : (
            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {scopeDeck.map((item) => {
                const isNewlyAddedByAi = lastAiAddedIds.includes(item.id);
                return (
                <div
                  key={item.id}
                  className={`group flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface/40 ${
                    isNewlyAddedByAi ? 'bg-emerald-50/30' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                        item.bucket === 'MUST_HAVE_V1'
                          ? 'bg-emerald-600'
                          : item.bucket === 'FAST_FOLLOW_V1_5'
                            ? 'bg-slate-700'
                            : 'bg-slate-300'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          disabled={isVaultReadonly}
                          value={item.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setScopeDeck((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, title: val } : row
                              )
                            );
                          }}
                          className="min-w-[200px] flex-1 truncate bg-transparent text-base font-medium text-slate-900 outline-none focus:underline sm:text-[15px]"
                        />
                        {isNewlyAddedByAi ? (
                          <span className="shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            New
                          </span>
                        ) : null}
                        {item.categoryTag ? (
                          <span className="shrink-0 rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-slate-500">
                            {item.categoryTag}
                          </span>
                        ) : null}
                      </div>
                      {item.rationaleOrNote ? (
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.rationaleOrNote}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="flex rounded-xl bg-surface p-0.5 text-xs">
                      {phasePills.map(([bKey, bLabel]) => {
                        const active = item.bucket === bKey;
                        return (
                          <button
                            key={bKey}
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() =>
                              setScopeDeck((prev) =>
                                prev.map((row) =>
                                  row.id === item.id
                                    ? { ...row, bucket: bKey }
                                    : row
                                )
                              )
                            }
                            className={`rounded-lg px-2.5 py-1 font-medium transition ${
                              active
                                ? bKey === 'MUST_HAVE_V1'
                                  ? 'bg-emerald-700 text-white shadow-2xs'
                                  : 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {bLabel}
                          </button>
                        );
                      })}
                    </div>

                    {!isVaultReadonly ? (
                      <button
                        type="button"
                        title="Remove item"
                        onClick={() => {
                          setScopeDeck((prev) =>
                            prev.filter((row) => row.id !== item.id)
                          );
                          setLastAiAddedIds((prev) =>
                            prev.filter((id) => id !== item.id)
                          );
                        }}
                        className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
                );
              })}
            </div>
          )}

          <FocusHelpChips
            why="Showing both Phase 1 (what launches first) and Phase 2 (what completes the full commercial product) gives grant assessors confidence in both your ambition and your discipline."
            onParkQuestion={onParkOpenQuestion}
            parkQuestionText="[Module D Scope] Finalize which features belong in Phase 1 vs Phase 2."
            disabled={isVaultReadonly}
          />
        </div>

        {/* Right: Calm Executive Rollout Summary */}
        <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-20 pt-9 sm:px-8 scroll-thin">
          <div className="text-sm text-slate-500">Full commercial product</div>
          <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
            {p1Items.length + p2Items.length} core{' '}
            {p1Items.length + p2Items.length === 1 ? 'part' : 'parts'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Delivered across a disciplined 2-phase rollout.
          </p>

          <div className="mt-6 divide-y divide-line rounded-2xl bg-white">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  Phase 1 · Initial launch
                </span>
                <span className="num rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {p1Items.length}
                </span>
              </div>
              {p1Items.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  Tag 3–5 essentials as Phase 1 to start trading.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                  {p1Items.map((x) => (
                    <li key={x.id} className="flex gap-2">
                      <span className="text-emerald-600">✓</span>
                      <span className="truncate">{x.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Phase 2 · Full product
                </span>
                <span className="num rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {p2Items.length}
                </span>
              </div>
              {p2Items.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  Next-phase features that complete the commercial product.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                  {p2Items.map((x) => (
                    <li key={x.id} className="flex gap-2">
                      <span className="text-slate-400">•</span>
                      <span className="truncate">{x.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 text-xs text-slate-500">
              <span>Parked for Phase 3+</span>
              <span className="num font-medium text-slate-700">
                {laterItems.length} {laterItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          {p1Items.length > 5 ? (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <b>Heads up:</b> {p1Items.length} items in Phase 1 is ambitious. Consider shifting 1–2 items to Phase 2 so you start trading sooner.
              </span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={async () => {
              await saveStep3();
              onStepChange(3);
            }}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            Next: Build or buy
            <ArrowRight className="h-4 w-4" />
          </button>
        </aside>
      </div>
    );
  }

  /* =========================================================
     STEP 3 (INDEX 3): MAKE OR BUY + LIVE 3-QUOTE CONCIERGE
     ========================================================= */
  if (stepIndex === 3) {
    const unquotedItems = parts.filter(
      (p) => p.capital && p.choice !== 'Rent' && p.quotesCount < 3
    );
    const buildOpts = getBuildProductionOptions(track);
    const buildSummaryLabel = buildMethods
      .map((bm) =>
        bm === 'OTHER' && otherLaunch.trim()
          ? otherLaunch.trim()
          : buildOpts.find((o) => o.value === bm)?.label || bm
      )
      .join(' · ');

    const isPhysicalTrack =
      track === 'PHYSICAL_PRODUCT_ECOM' ||
      track === 'LOCAL_SERVICE_BRICK_MORTAR' ||
      track === 'HYBRID_HARDWARE_SOFTWARE';

    return (
      <>
        <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_420px]">
          <div className="overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <FocusHeading
                title={
                  <>
                    Build, buy or rent
                    <br />
                    each part?
                  </>
                }
                subtitle="Cost out every Phase 1 & Phase 2 part from your Scope so you know what to build, buy, or rent."
              />

              {!isVaultReadonly && onGenerateAiBuildVsBuy && parts.length > 0 ? (
                <button
                  type="button"
                  disabled={isGeneratingBuildBuyAi}
                  onClick={async () => {
                    setIsGeneratingBuildBuyAi(true);
                    try {
                      const res = await onGenerateAiBuildVsBuy({
                        selectedTrack: track,
                        otherProductTrackText: otherTrack,
                        formFactor,
                        productDescription: ahaMomentNarrative.trim(),
                        buildMethodsSummary: buildSummaryLabel,
                        primaryChannel: selectedChannels[0],
                        mode: 'GUIDE_EXISTING_PARTS',
                        currentBoardItems: parts.map((p) => ({
                          id: p.id,
                          title: p.title,
                          tier:
                            p.choice === 'Build'
                              ? 'BUILD_IN_HOUSE'
                              : 'BUY_RENT_OFF_SHELF',
                          categoryTag: p.capital
                            ? 'EQUIPMENT_CAPEX'
                            : 'CORE_PLATFORM',
                          costModel:
                            p.choice === 'Rent'
                              ? 'MONTHLY_SUBSCRIPTION'
                              : p.upfront > 0
                                ? 'ONE_OFF_PURCHASE'
                                : 'SWEAT_EQUITY_ZERO',
                          estimatedCostAmount:
                            p.choice === 'Rent' ? p.monthly : p.upfront,
                          rationaleOrNote: p.note,
                        })),
                      });

                      const guided = Array.isArray(res?.guidedParts)
                        ? (res.guidedParts as Array<{
                            id: string;
                            recommendedChoice: 'Build' | 'Buy' | 'Rent';
                            estimatedUpfront: number;
                            estimatedMonthly: number;
                            isGrantEligibleCapital: boolean;
                            plainEnglishWhy: string;
                            whatItIs: string;
                            typicalRange: string;
                            smartTip: string;
                          }>)
                        : [];

                      if (guided.length > 0) {
                        const byId = new Map(guided.map((g) => [g.id, g]));
                        setPreAiPartsSnapshot(parts);
                        const nextParts = parts.map((p) => {
                          const g = byId.get(p.id);
                          if (!g) return p;
                          return {
                            ...p,
                            choice: g.recommendedChoice,
                            upfront:
                              g.recommendedChoice === 'Rent'
                                ? 0
                                : g.estimatedUpfront,
                            monthly:
                              g.recommendedChoice === 'Rent'
                                ? g.estimatedMonthly
                                : 0,
                            capital: g.isGrantEligibleCapital,
                            note: g.plainEnglishWhy || p.note,
                          };
                        });
                        setParts(nextParts);
                        setPartGuidanceById((prev) => {
                          const next = { ...prev };
                          guided.forEach((g) => {
                            next[g.id] = {
                              whatItIs: g.whatItIs,
                              typicalRange: g.typicalRange,
                              smartTip: g.smartTip,
                              isEstimate: true,
                            };
                          });
                          return next;
                        });
                        void saveStep4(nextParts);
                        notify(
                          `Guided ${guided.length} parts with plain-English choices & estimates`
                        );
                      } else if (res?.reason) {
                        notify(res.reason);
                      } else {
                        notify('Could not generate guidance — try again');
                      }
                    } finally {
                      setIsGeneratingBuildBuyAi(false);
                    }
                  }}
                  className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
                >
                  {isGeneratingBuildBuyAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  )}
                  {isGeneratingBuildBuyAi
                    ? 'Reviewing your parts…'
                    : 'Guide my choices & costs'}
                </button>
              ) : null}
            </div>

            {/* Plain-English Mini-Key for Non-Tech Founders */}
            <div className="mt-5 grid grid-cols-1 gap-2 rounded-2xl border border-line bg-surface/60 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <span className="font-semibold text-slate-900">Build</span>
                <p className="mt-0.5 text-slate-500">
                  {isPhysicalTrack
                    ? 'Made or assembled in-house by your team.'
                    : 'Custom-built for you (in-house or by a developer).'}
                </p>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Buy</span>
                <p className="mt-0.5 text-slate-500">
                  {isPhysicalTrack
                    ? 'One-off purchase of equipment, tooling, or stock.'
                    : 'One-off purchase, fixed-price setup, or licence.'}
                </p>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Rent</span>
                <p className="mt-0.5 text-slate-500">
                  {isPhysicalTrack
                    ? 'Lease equipment, shared space, or monthly software.'
                    : 'Monthly ready-made tool, service, or cloud hosting.'}
                </p>
              </div>
            </div>

            {/* Context Strip Showing Flow-Through from Steps 1–3 */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
                Synced with Scope ({parts.length}{' '}
                {parts.length === 1 ? 'part' : 'parts'})
              </span>
              {buildSummaryLabel ? (
                <span className="rounded-full bg-surface px-2.5 py-1 text-slate-600">
                  Build approach: {buildSummaryLabel}
                </span>
              ) : null}
              <span className="text-slate-400">
                · Click <b className="text-slate-600">?</b> on any row for a plain-English explanation
              </span>
            </div>

            {/* Undo Strip after AI Guidance */}
            {preAiPartsSnapshot && !isVaultReadonly ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-950">
                <span>
                  <b>AI recommendations applied</b> — ballpark costs are tagged{' '}
                  <b>Est.</b> until you enter real quotes.
                </span>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setParts(preAiPartsSnapshot);
                      setPreAiPartsSnapshot(null);
                      setPartGuidanceById({});
                      void saveStep4(preAiPartsSnapshot);
                      notify('Restored previous choices & costs');
                    }}
                    className="font-semibold text-emerald-800 hover:underline"
                  >
                    Undo AI guidance
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreAiPartsSnapshot(null)}
                    className="text-slate-500 hover:text-slate-800"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
              {parts.map((p, idx) => {
                const needQuotes = p.capital && p.choice !== 'Rent' && isGrantsRegion;
                const guide =
                  partGuidanceById[p.id] ||
                  getPlainEnglishPartGuide(p.title, currency, isGrantsRegion);
                const isEstimate = Boolean(partGuidanceById[p.id]?.isEstimate);
                const isHelpOpen = expandedPartHelpId === p.id;
                return (
                  <div key={p.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-medium text-slate-900">
                            {p.title}
                          </span>
                          <button
                            type="button"
                            title="Explain this part in plain English"
                            onClick={() =>
                              setExpandedPartHelpId((prev) =>
                                prev === p.id ? null : p.id
                              )
                            }
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full transition ${
                              isHelpOpen
                                ? 'bg-emerald-700 text-white'
                                : 'text-slate-400 hover:bg-surface hover:text-emerald-800'
                            }`}
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                          {p.phaseBucket ? (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                p.phaseBucket === 'MUST_HAVE_V1'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-surface text-slate-600'
                              }`}
                            >
                              {p.phaseBucket === 'MUST_HAVE_V1'
                                ? 'Phase 1'
                                : 'Phase 2'}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{p.note}</span>
                          {needQuotes ? (
                            <span
                              className={
                                p.quotesCount >= 3
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }
                            >
                              · <span className="num">{p.quotesCount}/3</span> quotes
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Editable Cost */}
                      <div className="num flex items-center gap-1.5 text-right text-sm">
                        {isEstimate ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Est.
                          </span>
                        ) : null}
                        {p.choice === 'Rent' ? (
                          <label className="flex items-center gap-1 text-slate-700">
                            <input
                              type="number"
                              disabled={isVaultReadonly}
                              value={p.monthly}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value) || 0);
                                setPartGuidanceById((prev) =>
                                  prev[p.id]
                                    ? {
                                        ...prev,
                                        [p.id]: { ...prev[p.id], isEstimate: false },
                                      }
                                    : prev
                                );
                                setParts((prev) =>
                                  prev.map((row, j) =>
                                    j === idx ? { ...row, monthly: v, upfront: 0 } : row
                                  )
                                );
                              }}
                              className="w-20 rounded-lg border border-line px-2 py-1 text-right text-sm outline-none focus:border-emerald-600"
                            />
                            <span className="text-xs text-slate-400">/mo</span>
                          </label>
                        ) : (
                          <label className="flex items-center gap-1 text-slate-700">
                            <input
                              type="number"
                              disabled={isVaultReadonly}
                              value={p.upfront}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value) || 0);
                                setPartGuidanceById((prev) =>
                                  prev[p.id]
                                    ? {
                                        ...prev,
                                        [p.id]: { ...prev[p.id], isEstimate: false },
                                      }
                                    : prev
                                );
                                setParts((prev) =>
                                  prev.map((row, j) =>
                                    j === idx ? { ...row, upfront: v } : row
                                  )
                                );
                              }}
                              className="w-24 rounded-lg border border-line px-2 py-1 text-right text-sm outline-none focus:border-emerald-600"
                            />
                            <span className="text-xs text-slate-400">upfront</span>
                          </label>
                        )}
                      </div>

                      {/* Segmented Build / Buy / Rent */}
                      <div className="flex rounded-xl bg-surface p-1 text-sm">
                        {(['Build', 'Buy', 'Rent'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() => {
                              const cfgMatch = cfg.starterParts.find(
                                (sp) => sp.id === p.id
                              );
                              setParts((prev) =>
                                prev.map((row, j) => {
                                  if (j !== idx) return row;
                                  if (opt === 'Rent') {
                                    return {
                                      ...row,
                                      choice: 'Rent',
                                      upfront: 0,
                                      monthly:
                                        row.monthly > 0
                                          ? row.monthly
                                          : cfgMatch?.buyMonthly || 49,
                                    };
                                  }
                                  if (opt === 'Build') {
                                    return {
                                      ...row,
                                      choice: 'Build',
                                      upfront:
                                        cfgMatch?.makeUpfront ??
                                        (row.upfront || 0),
                                      monthly: cfgMatch?.makeMonthly ?? 0,
                                    };
                                  }
                                  return {
                                    ...row,
                                    choice: 'Buy',
                                    upfront:
                                      cfgMatch?.buyUpfront ?? (row.upfront || 1200),
                                    monthly: cfgMatch?.buyMonthly ?? 0,
                                  };
                                })
                              );
                            }}
                            className={`rounded-lg px-3 py-1.5 transition ${
                              p.choice === opt
                                ? 'bg-white font-medium text-slate-900 shadow-2xs'
                                : 'text-slate-500'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>

                      {!isVaultReadonly ? (
                        <button
                          type="button"
                          title="Remove part"
                          onClick={() => {
                            if (p.scopeItemId) {
                              dismissedScopeIdsRef.current.add(p.scopeItemId);
                            }
                            setParts((prev) => prev.filter((_, j) => j !== idx));
                          }}
                          className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>

                    {/* Inline Plain-English Explainer Drawer (? button) */}
                    {isHelpOpen ? (
                      <div className="mt-3 rounded-xl border border-line bg-surface/70 px-4 py-3 text-xs text-slate-700">
                        <div className="space-y-1.5">
                          <div>
                            <span className="font-semibold text-slate-900">
                              What it is:{' '}
                            </span>
                            {guide.whatItIs}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900">
                              Typical range:{' '}
                            </span>
                            <span className="num text-slate-700">
                              {guide.typicalRange}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-emerald-800">
                              Tip:{' '}
                            </span>
                            {guide.smartTip}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Add Part */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPartTitle.trim()) return;
                setParts((prev) => [
                  ...prev,
                  {
                    id: `p-${Date.now()}`,
                    title: newPartTitle.trim(),
                    capital: true,
                    choice: 'Buy',
                    upfront: 1500,
                    monthly: 0,
                    note: 'Custom part',
                    quotesCount: 0,
                  },
                ]);
                setNewPartTitle('');
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                disabled={isVaultReadonly}
                value={newPartTitle}
                onChange={(e) => setNewPartTitle(e.target.value)}
                placeholder="Add another part or equipment item..."
                className="flex-1 rounded-xl border border-line px-4 py-2.5 text-base outline-none focus:border-emerald-600 sm:text-sm"
              />
              <button
                type="submit"
                disabled={isVaultReadonly}
                className="flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            <div className="mt-10 flex items-center justify-between">
              <FocusHelpChips
                why="LEO and grant panels want 3 written quotes for capital items ≥ €1,000, and won’t fund standard laptops or phones."
                disabled={isVaultReadonly}
              />
              <button
                type="button"
                onClick={async () => {
                  await saveStep4();
                  onStepChange(4);
                }}
                className="mt-8 flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Next: Work plan
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right: Totals + Grant Subsidy + Live 3-Quote Concierge */}
          <aside className="overflow-y-auto border-l border-line bg-surface px-6 pb-24 pt-10 sm:px-8 scroll-thin">
            <div className="text-sm text-slate-500">Total build &amp; setup cost</div>
            <div className="num mt-1 text-5xl font-semibold tracking-tight text-slate-900">
              {formatPlanCurrency(costTotals.upfront, currency)}
            </div>
            <div className="num mt-1 text-sm text-slate-500">
              + {formatPlanCurrency(costTotals.monthly, currency)} a month
            </div>

            {/* Statement of Work (SoW) Generator Card */}
            <div className="mt-8 rounded-2xl bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <FileText className="h-4 w-4 text-emerald-700" />
                  Statement of Work
                </div>
                <span className="num text-xs text-slate-400">
                  {sowData.buildRows.length} build · {sowData.buyRows.length} buy ·{' '}
                  {sowData.rentRows.length} rent
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Turns your Build, Buy &amp; Rent choices into a clean supplier
                SoW — listing what to quote, what tools you already rent, and
                what’s out of scope.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setIsSowModalOpen(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-surface"
                >
                  <FileText className="h-3.5 w-3.5 text-emerald-700" />
                  View SoW
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await downloadStatementOfWorkPdf(sowData.exportPayload);
                    notify('Statement of Work PDF downloaded');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white py-2.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await downloadStatementOfWorkDocx(sowData.exportPayload);
                    notify('Editable Word (.docx) downloaded');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white py-2.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                >
                  <Download className="h-3.5 w-3.5" />
                  Word
                </button>
              </div>
            </div>

            {/* 3-Quote Concierge Card */}
            <div className="mt-4 rounded-2xl bg-white p-6">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Receipt className="h-4 w-4 text-slate-400" />
                Quotes needed
              </div>
              <div className="mt-3 space-y-2 text-sm">
                {unquotedItems.length === 0 ? (
                  <div className="text-slate-500">
                    No unquoted capital items right now.
                  </div>
                ) : (
                  unquotedItems.map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span className="truncate text-slate-700">{it.title}</span>
                      <span className="num text-amber-700">
                        {it.quotesCount}/3
                      </span>
                    </div>
                  ))
                )}
              </div>
              <button
                type="button"
                disabled={isVaultReadonly}
                onClick={() => {
                  setQuoteItemTitle(undefined);
                  setIsQuoteModalOpen(true);
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {selectedCountry === 'IE' || selectedCountry === 'GB'
                  ? 'Get 3 quotes for me'
                  : 'Request vendor quotes'}
              </button>
            </div>
          </aside>
        </div>

        {/* Statement of Work (SoW) Split Builder & Live Preview Modal */}
        {isSowModalOpen ? (
          <div
            onClick={() => setIsSowModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-xs sm:p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-white px-6 py-5 sm:px-8">
                <div>
                  <div className="text-xs font-medium text-emerald-800">
                    Synced live from Scope + Build, Buy or Rent
                  </div>
                  <h3 className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900">
                    Statement of Work (SoW)
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Fill in your quote details on the left — your Statement of
                    Work updates live on the right, ready to copy, download, or
                    send to 3 suppliers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSowModalOpen(false)}
                  aria-label="Close SoW modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-surface hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-2">
                {/* LEFT: Quote & Supplier Questions (Same as Get 3 Quotes) */}
                <div className="space-y-5 overflow-y-auto border-b border-line bg-white p-6 lg:border-b-0 lg:border-r sm:p-8 scroll-thin">
                  {/* 1. Supplier Category */}
                  <div>
                    <label className="block text-sm font-medium text-slate-900">
                      What kind of supplier do you need?
                    </label>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          ['DEV_AGENCY', 'Software & web build', 'Vetted dev studios'],
                          ['NO_CODE_STUDIO', 'E-commerce & no-code', 'Shopify & web portals'],
                          ['EQUIPMENT_SUPPLIER', 'Equipment & machinery', 'Tools, kit & hardware'],
                          ['BRANDING_DESIGN', 'Packaging & brand', 'Print, tooling & design'],
                          ['OTHER', 'Other specialist', 'Custom supplier brief'],
                        ] as Array<[QuoteSupplierCategory, string, string]>
                      ).map(([id, label, sub]) => {
                        const on = sowSupplierCat === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() => setSowSupplierCat(id)}
                            className={`rounded-2xl border p-3 text-left transition ${
                              on
                                ? 'border-emerald-700 bg-emerald-50'
                                : 'border-line bg-white hover:bg-surface'
                            }`}
                          >
                            <span className="block text-sm font-medium text-slate-900">
                              {on ? '✓ ' : ''}
                              {label}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {sowSupplierCat === 'OTHER' ? (
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={sowCustomCatText}
                        onChange={(e) => setSowCustomCatText(e.target.value)}
                        placeholder="Describe the specialist supplier..."
                        className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                      />
                    ) : null}
                  </div>

                  {/* 2. Brief Title & Budget */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Brief title
                      </label>
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={sowBriefTitle}
                        onChange={(e) => setSowBriefTitle(e.target.value)}
                        placeholder={`${plan.title} — V1 Statement of Work`}
                        className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Target budget (ex-VAT)
                      </label>
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={sowBudgetOverride}
                        onChange={(e) => setSowBudgetOverride(e.target.value)}
                        placeholder={`${formatPlanCurrency(costTotals.upfront, currency)} ex-VAT`}
                        className="num mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                      />
                    </div>
                  </div>

                  {/* 3. Target Timeline Pills */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Target timeline
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {['2–4 weeks', '6–8 weeks', '3–4 months', 'Other'].map(
                        (t) => {
                          const on = sowTimelineChoice === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              disabled={isVaultReadonly}
                              onClick={() => setSowTimelineChoice(t)}
                              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                                on
                                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                                  : 'border-line text-slate-600 hover:bg-surface'
                              }`}
                            >
                              {on ? '✓ ' : ''}
                              {t}
                            </button>
                          );
                        }
                      )}
                    </div>
                    {sowTimelineChoice === 'Other' ? (
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={sowCustomTimeline}
                        onChange={(e) => setSowCustomTimeline(e.target.value)}
                        placeholder="Specify custom lead time (e.g. phased over 12 weeks)..."
                        className="mt-2.5 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                      />
                    ) : null}
                  </div>

                  {/* 4. Additional Instructions */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Additional supplier instructions
                    </label>
                    <textarea
                      rows={3}
                      disabled={isVaultReadonly}
                      value={customSowNotes}
                      onChange={(e) => setCustomSowNotes(e.target.value)}
                      placeholder="Specific tech preferences, materials, quality standards, delivery location, or milestone schedule..."
                      className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-white p-3.5 text-base leading-relaxed text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                    />
                  </div>

                  {/* 5. Contact Details (Where should suppliers send quotes?) */}
                  <div className="rounded-2xl bg-surface p-4">
                    <div className="text-sm font-medium text-slate-900">
                      Where should suppliers send your quotes?
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-500">
                          Your name
                        </label>
                        <input
                          type="text"
                          disabled={isVaultReadonly}
                          value={sowContactName}
                          onChange={(e) => setSowContactName(e.target.value)}
                          placeholder="e.g. Sarah Conroy"
                          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500">
                          Email
                        </label>
                        <input
                          type="email"
                          disabled={isVaultReadonly}
                          value={sowContactEmail}
                          onChange={(e) => setSowContactEmail(e.target.value)}
                          placeholder="you@company.com"
                          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500">
                          Business name
                        </label>
                        <input
                          type="text"
                          disabled={isVaultReadonly}
                          value={sowContactCompany}
                          onChange={(e) => setSowContactCompany(e.target.value)}
                          placeholder={plan.title}
                          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500">
                          Phone (optional)
                        </label>
                        <input
                          type="tel"
                          disabled={isVaultReadonly}
                          value={sowContactPhone}
                          onChange={(e) => setSowContactPhone(e.target.value)}
                          placeholder="+353 87 123 4567"
                          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* RIGHT: Live Statement of Work Document Preview */}
                <div className="overflow-y-auto bg-surface p-5 sm:p-7 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
                  <article className="mx-auto max-w-2xl rounded-2xl border border-line bg-white p-6 font-sans sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {sowData.supplierCategoryLabel}
                        </div>
                        <h4 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                          {sowData.effectiveSowTitle}
                        </h4>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <div>Timeline: {sowData.timelineLabel}</div>
                        <div className="tabular-nums mt-0.5 font-semibold text-slate-900">
                          {sowData.effectiveBudgetText}
                        </div>
                      </div>
                    </div>

                    {/* Reply-To / Prepared By Bar */}
                    <div className="mt-4 rounded-xl bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-950">
                      <span className="font-semibold text-emerald-800">
                        Send quotes to:{' '}
                      </span>
                      {sowData.contactSummaryParts.join(' · ')}
                    </div>

                    {/* Overview */}
                    <div className="mt-4 grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                      <div className="rounded-xl bg-surface p-3">
                        <div className="text-xs text-slate-500">Product format</div>
                        <div className="mt-0.5 font-medium text-slate-900">
                          {cfg.shortName}
                        </div>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <div className="text-xs text-slate-500">Primary channel</div>
                        <div className="mt-0.5 font-medium text-slate-900">
                          {sowData.primaryChannelLabel}
                        </div>
                      </div>
                    </div>
                    {plan.conceptCanvas?.proposedSolution ||
                    plan.conceptCanvas?.coreProblem ? (
                      <p className="mt-4 text-sm leading-relaxed text-slate-700">
                        {plan.conceptCanvas?.proposedSolution ||
                          plan.conceptCanvas?.coreProblem}
                      </p>
                    ) : null}

                    {/* 1. Custom Build */}
                    <div className="mt-6">
                      <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                        1. Custom build deliverables ({sowData.buildRows.length})
                      </div>
                      {sowData.buildRows.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-400">
                          No items marked Build.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-line rounded-xl border border-line">
                          {sowData.buildRows.map((b, i) => (
                            <div
                              key={b.id}
                              className="avoid-break-inside flex items-start justify-between gap-3 px-4 py-2.5 text-sm"
                            >
                              <div>
                                <div className="font-medium text-slate-900">
                                  <span className="tabular-nums mr-2 text-xs text-slate-400">
                                    {i + 1}.
                                  </span>
                                  {b.title}
                                </div>
                                {b.note ? (
                                  <div className="mt-0.5 text-xs text-slate-500">
                                    {b.note}
                                  </div>
                                ) : null}
                              </div>
                              <span className="tabular-nums shrink-0 text-xs font-medium text-slate-700">
                                {b.upfront > 0
                                  ? formatPlanCurrency(b.upfront, currency)
                                  : 'Quote'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Buy / Equipment / One-Off */}
                    <div className="mt-5">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        2. Equipment, licences &amp; one-off purchases (
                        {sowData.buyRows.length})
                      </div>
                      {sowData.buyRows.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-400">
                          No items marked Buy.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-line rounded-xl border border-line">
                          {sowData.buyRows.map((b, i) => (
                            <div
                              key={b.id}
                              className="avoid-break-inside flex items-start justify-between gap-3 px-4 py-2.5 text-sm"
                            >
                              <div>
                                <div className="font-medium text-slate-900">
                                  <span className="tabular-nums mr-2 text-xs text-slate-400">
                                    {i + 1}.
                                  </span>
                                  {b.title}
                                </div>
                                {b.note ? (
                                  <div className="mt-0.5 text-xs text-slate-500">
                                    {b.note}
                                  </div>
                                ) : null}
                              </div>
                              <span className="tabular-nums shrink-0 text-xs font-medium text-slate-700">
                                {b.upfront > 0
                                  ? formatPlanCurrency(b.upfront, currency)
                                  : 'Quote'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 3. Rented Stack (Do not custom-build) */}
                    <div className="mt-5 rounded-xl bg-surface p-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        3. Rented / off-the-shelf stack (integrate only — do not
                        rebuild)
                      </div>
                      {sowData.rentRows.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-400">
                          No rented tools selected.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {sowData.rentRows.map((r) => (
                            <span
                              key={r.id}
                              className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                            >
                              {r.title}
                              {r.monthly > 0
                                ? ` (${formatPlanCurrency(r.monthly, currency)}/mo)`
                                : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 4. Out of Scope V2 */}
                    {sowData.outOfScopeV2.length > 0 ? (
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                          4. Explicitly out of scope for Version 1
                        </div>
                        <p className="mt-1.5 text-xs text-amber-950">
                          {sowData.outOfScopeV2.join(' · ')}
                        </p>
                      </div>
                    ) : null}

                    {/* 5. Instructions & Quote Requirements */}
                    <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                      {customSowNotes.trim() ? (
                        <div className="mb-3">
                          <div className="font-semibold uppercase tracking-wider text-slate-500">
                            Additional instructions
                          </div>
                          <p className="mt-1 text-sm text-slate-800">
                            {customSowNotes}
                          </p>
                        </div>
                      ) : null}
                      <div className="font-semibold uppercase tracking-wider text-slate-500">
                        Quote requirements
                      </div>
                      <p className="mt-1 leading-relaxed text-slate-500">
                        Formal itemized net ex-VAT quote on company letterhead
                        showing company &amp; VAT registration, milestone
                        breakdown, lead time, warranty, and IP assignment.
                      </p>
                    </div>
                  </article>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-6 py-4 sm:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(sowData.markdown);
                      notify('Statement of Work copied');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy text
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await downloadStatementOfWorkPdf(sowData.exportPayload);
                      notify('Statement of Work PDF downloaded');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await downloadStatementOfWorkDocx(sowData.exportPayload);
                      notify('Editable Word (.docx) downloaded');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-surface"
                  >
                    <FileText className="h-3.5 w-3.5 text-emerald-700" />
                    Download Word (.docx)
                  </button>
                </div>

                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSowModalOpen(false);
                      setQuoteItemTitle(undefined);
                      setIsQuoteModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                  >
                    <Send className="h-4 w-4" />
                    Send SoW to 3 suppliers
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <ThreeQuoteConciergeModal
          isOpen={isQuoteModalOpen}
          onClose={() => setIsQuoteModalOpen(false)}
          planId={plan.id}
          planTitle={plan.title}
          hqCountryCode={selectedCountry}
          baseCurrency={currency}
          defaultCategory={sowSupplierCat}
          sourceModule="MOD_D_PRODUCT_BUILD"
          initialEquipmentName={quoteItemTitle}
          initialProjectTitle={sowData.effectiveSowTitle}
          initialBudgetEstimate={costTotals.upfront}
          initialBudgetRangeText={
            sowBudgetOverride.trim() ? sowBudgetOverride.trim() : undefined
          }
          initialTimelineText={sowData.timelineLabel}
          initialScopeSummary={sowData.compactScopeForConcierge}
          initialWorkPackages={sowData.quotedDeliverables}
          initialFounderContact={{
            name: sowContactName.trim() || founderName,
            email:
              sowContactEmail.trim() ||
              plan.moduleGData?.step2?.officialBusinessEmail ||
              undefined,
            phone: sowContactPhone.trim() || undefined,
            companyName: sowContactCompany.trim() || plan.title,
          }}
          onSuccess={() => notify('Sent Statement of Work to 3 vetted suppliers')}
        />
      </>
    );
  }

  /* =========================================================
     STEP 4 (INDEX 4): OPTION 1 — INTERACTIVE GANTT WORK PLAN
     ========================================================= */
  if (stepIndex === 4) {
    const months = [1, 2, 3, 4, 5, 6];
    const maxEndMonth = wps.length
      ? Math.max(...wps.map((w) => w.endM), 1)
      : 4;
    const totalPlannedBudget = wps.reduce(
      (sum, w) => sum + (Number(w.budget) || 0),
      0
    );
    const ownerOptions = [
      'Founder (In-house)',
      'Developer / Agency',
      'Supplier / Contractor',
      'Founder + Partner',
    ];

    const toggleMonthCell = (wpId: string, m: number) => {
      if (isVaultReadonly) return;
      setWps((prev) =>
        prev.map((w) => {
          if (w.id !== wpId) return w;
          if (m < w.startM) return { ...w, startM: m };
          if (m > w.endM) return { ...w, endM: m };
          if (m === w.startM && w.endM > w.startM)
            return { ...w, startM: m + 1 };
          if (m === w.endM && w.endM > w.startM) return { ...w, endM: m - 1 };
          return { ...w, startM: m, endM: m };
        })
      );
    };

    const addWorkPackage = () => {
      if (isVaultReadonly) return;
      const nextNum = wps.length + 1;
      const lastEnd = wps.length ? wps[wps.length - 1].endM : 1;
      const startM = Math.min(6, lastEnd);
      const endM = Math.min(6, startM + 1);
      setWps((prev) => [
        ...prev,
        {
          id: `wp-${Date.now()}`,
          code: `WP${nextNum}`,
          title:
            track === 'SAAS_SOFTWARE_AI' || track === 'HYBRID_HARDWARE_SOFTWARE'
              ? 'New work package'
              : 'New launch milestone',
          deliverable:
            track === 'SAAS_SOFTWARE_AI' || track === 'HYBRID_HARDWARE_SOFTWARE'
              ? 'Clear milestone proof gate'
              : 'Clear finished result you can check off',
          owner: 'Founder (In-house)',
          phase: 'Phase 2',
          budget: 0,
          startM,
          endM,
        },
      ]);
    };

    return (
      <div className="h-full overflow-y-auto bg-surface scroll-thin">
        <div className="mx-auto max-w-5xl px-6 pb-24 pt-10 sm:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
                <span>Work plan</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-emerald-800">
                  <Link2 className="h-3 w-3" />
                  Synced from Scope, Build or buy &amp; SoW ({sowData.timelineLabel})
                </span>
              </div>
              <h2 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
                Launch in{' '}
                <span className="num text-emerald-800">{maxEndMonth}</span>{' '}
                {maxEndMonth === 1 ? 'month' : 'months'}
                {totalPlannedBudget > 0 ? (
                  <>
                    {' '}
                    ·{' '}
                    <span className="num">
                      {formatPlanCurrency(totalPlannedBudget, currency)}
                    </span>{' '}
                    planned
                  </>
                ) : null}
              </h2>
            </div>

            {!isVaultReadonly ? (
              <div className="flex flex-wrap items-center gap-2">
                {parts.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreAiWpsSnapshot(wps);
                      const imported = buildWorkPackagesFromParts(parts);
                      setWps(imported);
                      void saveStep5(imported);
                      notify(
                        `Imported ${imported.length} parts & budgets from Build or buy`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-emerald-600 hover:bg-emerald-50/50 hover:text-emerald-900"
                  >
                    <Link2 className="h-3.5 w-3.5 text-emerald-700" />
                    Import from Build or buy ({parts.length})
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={addWorkPackage}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-surface"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add work package
                </button>
                {onGenerateAiWorkPackages ? (
                  <button
                    type="button"
                    disabled={isGeneratingWpsAi}
                    onClick={async () => {
                      setIsGeneratingWpsAi(true);
                      try {
                        const buildOpts = getBuildProductionOptions(track);
                        const buildMethodsSummary = buildMethods
                          .map((bm) =>
                            bm === 'OTHER' && otherLaunch.trim()
                              ? otherLaunch.trim()
                              : buildOpts.find((o) => o.value === bm)?.label ||
                                bm
                          )
                          .join(' + ');

                        const sowSummary = [
                          `SoW Brief Title: ${sowData.effectiveSowTitle}`,
                          `Supplier Category: ${sowData.supplierCategoryLabel}`,
                          `SoW Target Delivery Timeline: ${sowData.timelineLabel}`,
                          `SoW Target Budget: ${sowData.effectiveBudgetText}`,
                          sowData.outOfScopeV2.length > 0
                            ? `Explicitly Out of Scope (Phase 3+): ${sowData.outOfScopeV2.join(', ')}`
                            : '',
                          customSowNotes.trim()
                            ? `Additional SoW Notes & Constraints: ${customSowNotes.trim()}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join('\n');

                        const res = await onGenerateAiWorkPackages({
                          selectedTrack: track,
                          otherProductTrackText: otherTrack,
                          formFactor,
                          productDescription: ahaMomentNarrative.trim(),
                          buildMethodsSummary,
                          launchTimelineSummary:
                            sowData.timelineLabel ||
                            (timeline === 'OTHER' && otherTimeline.trim()
                              ? otherTimeline.trim()
                              : TIMELINE_MONTHS[timeline]?.[0] || ''),
                          sowSummary,
                          primaryChannel: selectedChannels[0],
                          v1MustHaveTitles: scopeDeck
                            .filter((s) => s.bucket !== 'PARKING_LOT_V2')
                            .map((s) => s.title),
                          buildVsBuyItems: parts.map((p) => ({
                            id: p.id,
                            title: p.title,
                            tier:
                              p.choice === 'Build'
                                ? 'BUILD_IN_HOUSE'
                                : 'BUY_RENT_OFF_SHELF',
                            categoryTag:
                              p.phaseBucket === 'FAST_FOLLOW_V1_5'
                                ? 'Phase 2'
                                : 'Phase 1',
                            costModel:
                              p.choice === 'Rent'
                                ? 'MONTHLY_SUBSCRIPTION'
                                : p.upfront > 0
                                  ? 'ONE_OFF_PURCHASE'
                                  : 'SWEAT_EQUITY_ZERO',
                            estimatedCostAmount:
                              p.choice === 'Rent' ? p.monthly : p.upfront,
                            rationaleOrNote: p.note,
                          })),
                          mode: 'GANTT_FROM_BUILD_OR_BUY',
                        });

                        const aiGantt = Array.isArray(res?.ganttWorkPackages)
                          ? (res.ganttWorkPackages as Array<{
                              wpCode: string;
                              title: string;
                              deliverable: string;
                              owner: string;
                              phase: 'Phase 1' | 'Phase 2';
                              budget: number;
                              startM: number;
                              endM: number;
                            }>)
                          : [];

                        if (aiGantt.length > 0) {
                          setPreAiWpsSnapshot(wps);
                          const mapped: FocusWorkPackageRow[] = aiGantt.map(
                            (w, idx) => ({
                              id: `wp-ai-${Date.now()}-${idx + 1}`,
                              code: w.wpCode || `WP${idx + 1}`,
                              title: w.title,
                              deliverable: w.deliverable || 'Milestone verified',
                              owner: w.owner || 'Founder + Partner',
                              phase:
                                w.phase === 'Phase 2' ? 'Phase 2' : 'Phase 1',
                              budget: Number(w.budget) || 0,
                              startM: Math.max(1, Math.min(6, w.startM || 1)),
                              endM: Math.max(
                                Math.max(1, Math.min(6, w.startM || 1)),
                                Math.min(6, w.endM || 1)
                              ),
                            })
                          );
                          setWps(mapped);
                          void saveStep5(mapped);
                          notify(
                            `Sequenced ${mapped.length} work packages from your Build or buy plan`
                          );
                        } else if (res?.reason) {
                          notify(res.reason);
                        } else {
                          notify('Could not draft work plan — try again');
                        }
                      } finally {
                        setIsGeneratingWpsAi(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {isGeneratingWpsAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    )}
                    {isGeneratingWpsAi
                      ? 'Drafting plan…'
                      : 'Draft plan with AI'}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Undo Strip after AI Draft */}
          {preAiWpsSnapshot && !isVaultReadonly ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-950">
              <span>
                <b>AI work plan drafted</b> — click any M1–M6 cell to adjust
                timing, or edit titles and budgets directly.
              </span>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setWps(preAiWpsSnapshot);
                    setPreAiWpsSnapshot(null);
                    void saveStep5(preAiWpsSnapshot);
                    notify('Restored previous work plan');
                  }}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  Undo AI draft
                </button>
                <button
                  type="button"
                  onClick={() => setPreAiWpsSnapshot(null)}
                  className="text-slate-500 hover:text-slate-800"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}

          {/* Interactive Gantt Bar Chart */}
          <section className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Click any <b className="text-slate-700">M1–M6</b> cell below to
                expand or shrink a work package’s timing.
              </span>
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-700" />
                  Phase 1
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-800" />
                  Phase 2
                </span>
              </div>
            </div>

            {wps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface/50 p-8 text-center text-sm text-slate-500">
                No work packages yet. Click <b>+ Add work package</b> or{' '}
                <b>Draft plan with AI</b> above.
              </div>
            ) : (
              <div className="min-w-[740px]">
                <div className="grid grid-cols-[310px_1fr_110px_28px] items-center gap-4 border-b border-line pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <div>
                    {track === 'SAAS_SOFTWARE_AI' || track === 'HYBRID_HARDWARE_SOFTWARE'
                      ? 'Work package & proof gate'
                      : 'Launch milestone & done check'}
                  </div>
                  <div className="grid grid-cols-6 text-center">
                    {months.map((m) => (
                      <span key={m} className="num">
                        M{m}
                      </span>
                    ))}
                  </div>
                  <div className="text-right">Budget</div>
                  <div />
                </div>

                <div className="divide-y divide-line">
                  {wps.map((w, idx) => (
                    <div
                      key={w.id}
                      className="grid grid-cols-[310px_1fr_110px_28px] items-center gap-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="num shrink-0 rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {w.code}
                          </span>
                          <input
                            type="text"
                            disabled={isVaultReadonly}
                            value={w.title}
                            onChange={(e) => {
                              const v = e.target.value;
                              setWps((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, title: v } : row
                                )
                              );
                            }}
                            className="w-full truncate bg-transparent text-base font-semibold text-slate-900 outline-none focus:underline sm:text-sm"
                          />
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <span className="shrink-0 text-slate-400">Done:</span>
                          <input
                            type="text"
                            disabled={isVaultReadonly}
                            value={w.deliverable}
                            onChange={(e) => {
                              const v = e.target.value;
                              setWps((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, deliverable: v } : row
                                )
                              );
                            }}
                            className="w-full truncate bg-transparent text-base text-slate-500 outline-none focus:text-slate-800 sm:text-xs"
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <select
                            disabled={isVaultReadonly}
                            value={w.owner}
                            onChange={(e) => {
                              const v = e.target.value;
                              setWps((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, owner: v } : row
                                )
                              );
                            }}
                            className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-slate-600 outline-none focus:border-emerald-700"
                          >
                            {ownerOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() =>
                              setWps((prev) =>
                                prev.map((row, j) =>
                                  j === idx
                                    ? {
                                        ...row,
                                        phase:
                                          row.phase === 'Phase 1'
                                            ? 'Phase 2'
                                            : 'Phase 1',
                                      }
                                    : row
                                )
                              )
                            }
                            title="Click to switch Phase 1 / Phase 2"
                            className={`rounded-md px-2 py-0.5 font-semibold transition ${
                              w.phase === 'Phase 1'
                                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {w.phase}
                          </button>
                        </div>
                      </div>

                      {/* Interactive M1–M6 Clickable Gantt Cells */}
                      <div className="grid h-10 grid-cols-6 gap-1">
                        {months.map((m) => {
                          const on = m >= w.startM && m <= w.endM;
                          const activeStyle =
                            w.phase === 'Phase 1'
                              ? 'bg-emerald-700 text-white border-transparent'
                              : 'bg-slate-800 text-white border-transparent';
                          return (
                            <button
                              key={m}
                              type="button"
                              disabled={isVaultReadonly}
                              onClick={() => toggleMonthCell(w.id, m)}
                              title={`Click to set or adjust Month ${m}`}
                              className={`num flex items-center justify-center rounded-lg border text-[11px] font-medium transition ${
                                on
                                  ? activeStyle
                                  : 'border-line bg-surface/60 text-slate-400 hover:border-emerald-300 hover:bg-emerald-50/40'
                              }`}
                            >
                              {on && m === w.startM ? `M${m}` : ''}
                            </button>
                          );
                        })}
                      </div>

                      {/* Editable Budget */}
                      <div className="num flex items-center justify-end gap-1 text-right">
                        <span className="text-xs text-slate-400">
                          {currency === 'GBP'
                            ? '£'
                            : currency === 'USD'
                              ? '$'
                              : '€'}
                        </span>
                        <input
                          type="number"
                          min={0}
                          disabled={isVaultReadonly}
                          value={w.budget}
                          onChange={(e) => {
                            const v = Math.max(0, Number(e.target.value) || 0);
                            setWps((prev) =>
                              prev.map((row, j) =>
                                j === idx ? { ...row, budget: v } : row
                              )
                            );
                          }}
                          className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-right text-base font-semibold text-slate-900 outline-none focus:border-emerald-700 sm:text-xs"
                        />
                      </div>

                      {/* Delete WP */}
                      <div className="flex justify-end">
                        {!isVaultReadonly ? (
                          <button
                            type="button"
                            title="Remove work package"
                            onClick={() =>
                              setWps((prev) =>
                                prev
                                  .filter((row) => row.id !== w.id)
                                  .map((row, i) => ({
                                    ...row,
                                    code: `WP${i + 1}`,
                                  }))
                              )
                            }
                            className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <FocusHelpChips
              why={
                track === 'SAAS_SOFTWARE_AI' || track === 'HYBRID_HARDWARE_SOFTWARE'
                  ? 'Grant assessors and lenders look for clear work packages with dates, owners, budgets, and verifiable proof gates.'
                  : 'Lenders and local enterprise offices look for clear launch milestones with dates, who is doing the work, estimated costs, and a concrete check that each stage is finished.'
              }
              disabled={isVaultReadonly}
            />
            <button
              type="button"
              onClick={async () => {
                await saveStep5();
                onStepChange(5);
              }}
              className="mt-6 flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Next: Blind spots
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEP 5 (INDEX 5): BLIND SPOTS & STEP 6 (INDEX 6): BRIEF
     ========================================================= */
  if (stepIndex === 5) {
    const buildStep6Payload = (
      decisionsMap: Record<string, BlindSpotTriageDecision>
    ): BlindSpotAuditStep6Data => {
      const bsItems: ProductBlindSpotItem[] = productBlindSpots.map((c) => ({
        id: c.id,
        category: 'SCOPE_CREEP_TIMELINE',
        severity: 'IMPORTANT',
        title: c.title,
        whyItMatters: c.description,
        recommendedActionOrFix: c.description,
        founderMitigationNote: '',
      }));
      return {
        blindSpots: bsItems,
        blindSpotDecisions: decisionsMap,
        readinessConfidence: 'READY_TO_BUILD_V1',
        executiveProductBriefSummary: `${plan.title} opens with ${
          scopeDeck.filter((s) => s.bucket === 'MUST_HAVE_V1').length
        } focused V1 deliverables.`,
        keyDeRiskingSignOffNarrative: 'Validated via lean V1 pilot.',
        lastSavedAt: new Date().toISOString(),
      };
    };

    return (
      <BlindSpotTriageDeck
        cards={productBlindSpots}
        decisions={bsDecisions}
        onDecide={(id, dec) => {
          const next = { ...bsDecisions, [id]: dec };
          setBsDecisions(next);
          if (!isVaultReadonly) {
            void onSaveStep6BlindSpotAudit(buildStep6Payload(next), 95);
          }
        }}
        onParkQuestion={onParkOpenQuestion}
        onContinueToBrief={async () => {
          if (!isVaultReadonly) {
            await onSaveStep6BlindSpotAudit(buildStep6Payload(bsDecisions), 100);
          }
          onStepChange(6);
        }}
        disabled={isVaultReadonly}
      />
    );
  }

  if (stepIndex === 6) {
    const v1Titles = scopeDeck
      .filter((s) => s.bucket === 'MUST_HAVE_V1')
      .map((s) => s.title);
    const v2Titles = scopeDeck
      .filter((s) => s.bucket === 'FAST_FOLLOW_V1_5')
      .map((s) => s.title);
    const futureTitles = scopeDeck
      .filter((s) => s.bucket === 'PARKING_LOT_V2')
      .map((s) => s.title);

    const selectedFormatLabels = formFactors.map((ff) => {
      if (ff === 'OTHER') return otherFormat.trim() || 'Custom format';
      return cfg.formats.find((f) => f[0] === ff)?.[1] || ff.replace(/_/g, ' ');
    });
    const buildOptions = getBuildProductionOptions(track);
    const buildApproachLabel = buildMethods
      .map((code) =>
        code === 'OTHER'
          ? otherLaunch.trim() || 'Custom method'
          : buildOptions.find((o) => o.value === code)?.label ||
            code.replace(/_/g, ' ')
      )
      .join(' + ');
    const fulfillmentLabel = fulfillments
      .map((fCode) =>
        fCode === 'OTHER' && otherFulfillment.trim()
          ? otherFulfillment.trim()
          : cfg.fulfillments.find((f) => f[0] === fCode)?.[1] ||
            fCode.replace(/_/g, ' ')
      )
      .join(' + ');

    const targetWindowLabel =
      timeline === 'OTHER' && otherTimeline.trim()
        ? otherTimeline.trim()
        : TIMELINE_MONTHS[timeline][0];
    const totalWpMonths = wps.length ? Math.max(...wps.map((w) => w.endM), 1) : 0;
    const totalWpBudget = wps.reduce(
      (sum, w) => sum + (Number(w.budget) || 0),
      0
    );

    const briefData: ModuleDBriefData = {
      planTitle: plan.title || 'My Startup',
      founderName,
      industryCategory: plan.industryCategory || 'Startup',
      hqCountryCode: selectedCountry,
      baseCurrency: currency,
      targetMarkets: plan.targetMarketsArray,
      step1Data: {
        productTrack: track,
        otherProductTrackText: otherTrack,
        formFactor,
        formFactors,
        otherFormFactorText: otherFormat,
        v1PrototypeApproach: launchApproach,
        buildAndProductionMethods: buildMethods,
        otherV1PrototypeApproachText: otherLaunch,
        launchTimeline: timeline,
        otherLaunchTimelineText: otherTimeline,
        ahaMomentNarrative:
          ahaMomentNarrative.trim() ||
          `${plan.title} delivers ${cfg.shortName.toLowerCase()}.`,
        whyThisVehicleFitsCustomer:
          existingV?.whyThisVehicleFitsCustomer || '',
      },
      step2Data: {
        primaryChannel: selectedChannels[0] || 'DIRECT_WEB_STRIPE',
        otherPrimaryChannelText: otherChannelText,
        secondaryChannels: selectedChannels.slice(1),
        primaryChannelSharePercent: Math.round(
          channelDetails.matched[0]?.effectiveSharePct ?? 100
        ),
        estimatedBlendedFeePercent: Number(channelDetails.avgFee.toFixed(1)),
        deliveryFulfillmentModel: fulfillment,
        deliveryFulfillmentModels: fulfillments,
        otherDeliveryFulfillmentText: otherFulfillment,
        rentToOwnBridgeStrategy: existingCh?.rentToOwnBridgeStrategy || '',
        channelWhyItFitsNotes: existingCh?.channelWhyItFitsNotes || '',
      },
      step3Data: {
        scopeDisciplineRule: '',
        items: scopeDeck.map((s) => ({
          id: s.id,
          title: s.title,
          bucket: s.bucket || 'PARKING_LOT_V2',
          categoryTag: s.categoryTag || '',
          effortImpact: s.bucket === 'MUST_HAVE_V1' ? 'MEDIUM' : 'LOW',
          rationaleOrNote: s.rationaleOrNote || '',
        })),
        whatWeRefuseToBuildInV1Narrative: futureTitles.join(', '),
        whyThisLeanV1WinsFasterNarrative: '',
      },
      step4Data: {
        coreIpOwnershipRule: '',
        items: parts.map((p) => ({
          id: p.id,
          title: p.title,
          tier: p.choice === 'Build' ? 'BUILD_IN_HOUSE' : 'BUY_RENT_OFF_SHELF',
          categoryTag: p.capital ? 'EQUIPMENT_CAPEX' : 'CORE_PLATFORM',
          costModel:
            p.upfront > 0
              ? 'ONE_OFF_PURCHASE'
              : p.monthly > 0
                ? 'MONTHLY_SUBSCRIPTION'
                : 'SWEAT_EQUITY_ZERO',
          estimatedCostAmount: p.upfront > 0 ? p.upfront : p.monthly,
          rationaleOrNote: p.note,
        })),
        secretSauceInHouseNarrative: '',
        whyBuyAndPartnerSavesTimeNarrative: '',
      },
      step5Data: {
        executionCadenceRule: '',
        workPackages: wps.map((w, idx) => ({
          id: w.id || `wp-${idx + 1}`,
          wpCode: w.code,
          title: w.title,
          timelineWindow:
            w.endM <= 1
              ? 'WEEKS_1_TO_2'
              : w.endM <= 2
                ? 'WEEKS_3_TO_4'
                : w.endM <= 3
                  ? 'MONTH_2_3'
                  : 'OTHER',
          otherTimelineWindowText: `M${w.startM}–M${w.endM}`,
          executionMode:
            w.owner === 'Founder (In-house)'
              ? 'IN_HOUSE'
              : w.owner === 'Supplier / Contractor'
                ? 'SUPPLIER_OFF_SHELF'
                : 'EXTERNAL_PARTNER',
          otherExecutionModeText: w.owner,
          costModel: w.budget > 0 ? 'ONE_OFF_PURCHASE' : 'SWEAT_EQUITY_ZERO',
          estimatedCostAmount: Number(w.budget) || 0,
          deliverableMilestone: w.deliverable,
          linkedTaskSummary: w.phase,
          isGrantEligibleRAndDOrPrototype: w.phase === 'Phase 1',
        })),
        flowStages: [],
        technicalMeritAndInnovationNarrative: '',
        bottleneckAndDeRiskingNarrative: '',
      },
      step6Data: {
        blindSpots: [],
        readinessConfidence: 'READY_TO_BUILD_V1',
        executiveProductBriefSummary: ahaMomentNarrative.trim(),
        keyDeRiskingSignOffNarrative: '',
      },
      sowSummary: {
        title: sowData.effectiveSowTitle,
        supplierCategory: sowData.supplierCategoryLabel,
        timelineLabel: sowData.timelineLabel,
        budgetLabel: sowData.effectiveBudgetText,
        notes: customSowNotes.trim() || undefined,
      },
      beachheadSegment:
        plan.moduleBData?.beachhead?.beachheadSegment ||
        plan.conceptCanvas?.targetCustomer,
      whiteLabelEnabled,
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Product &amp; rollout brief
            </div>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title} — full product
            </h1>

            {/* Section 1: Full Product Definition */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                1 · The full product
              </h2>
              {ahaMomentNarrative.trim() ? (
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-800">
                  {ahaMomentNarrative.trim()}
                </p>
              ) : null}
              <div className="mt-4 space-y-3">
                {[
                  ['Business type', cfg.shortName],
                  ['Customers get', selectedFormatLabels.join(' + ')],
                  ['Build approach', buildApproachLabel],
                  ['Target window', targetWindowLabel],
                ].map(([l, v]) => (
                  <div
                    key={l}
                    className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4 text-sm"
                  >
                    <span className="font-medium text-slate-500">{l}</span>
                    <span className="leading-relaxed text-slate-800">{v}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 2: Phased Rollout */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                2 · Phased rollout
              </h2>
              <div className="mt-3 space-y-3 text-sm">
                <div className="avoid-break-inside rounded-xl bg-emerald-50/70 p-3.5">
                  <div className="text-xs font-semibold text-emerald-900">
                    Phase 1 · Launch ({v1Titles.length})
                  </div>
                  <div className="mt-1 leading-relaxed text-slate-800">
                    {v1Titles.join(' · ') || 'Not sorted yet'}
                  </div>
                </div>
                {v2Titles.length > 0 ? (
                  <div className="avoid-break-inside rounded-xl bg-surface p-3.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Phase 2 · Full product ({v2Titles.length})
                    </div>
                    <div className="mt-1 leading-relaxed text-slate-700">
                      {v2Titles.join(' · ')}
                    </div>
                  </div>
                ) : null}
                {futureTitles.length > 0 ? (
                  <div className="text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      Parked for Phase 3+ ({futureTitles.length}):
                    </span>{' '}
                    {futureTitles.join(' · ')}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Section 3: Channels & Delivery */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                3 · Sales channels &amp; delivery
              </h2>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4">
                  <span className="font-medium text-slate-500">Channels</span>
                  <div className="leading-relaxed text-slate-800">
                    {channelDetails.matched
                      .map(
                        (c) =>
                          `${c.label} (${Math.round(c.effectiveSharePct)}%)`
                      )
                      .join(' · ')}
                    <div className="mt-1 text-xs text-slate-500">
                      <span className="tabular-nums font-semibold text-emerald-800">
                        {formatPlanCurrency(channelDetails.netKeptPer100, currency)}
                      </span>{' '}
                      kept per {formatPlanCurrency(100, currency)} of sales (
                      <span className="tabular-nums font-medium text-slate-700">
                        {channelDetails.avgFee.toFixed(1)}%
                      </span>{' '}
                      blended fee)
                    </div>
                  </div>
                </div>
                <div className="avoid-break-inside grid grid-cols-[110px_1fr] gap-4">
                  <span className="font-medium text-slate-500">
                    {track === 'PHYSICAL_PRODUCT_ECOM' ||
                    track === 'HYBRID_HARDWARE_SOFTWARE'
                      ? 'Fulfillment'
                      : 'Delivery'}
                  </span>
                  <span className="leading-relaxed text-slate-800">
                    {fulfillmentLabel}
                  </span>
                </div>
              </div>
            </section>

            {/* Section 4: Build & Setup Costs + Statement of Work */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                4 · Build &amp; setup costs
              </h2>
              <div className="avoid-break-inside mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-surface p-4">
                  <div className="tabular-nums text-xl font-semibold text-slate-900">
                    {formatPlanCurrency(costTotals.upfront, currency)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Upfront build &amp; buy
                  </div>
                </div>
                <div className="rounded-xl bg-surface p-4">
                  <div className="tabular-nums text-xl font-semibold text-slate-900">
                    {formatPlanCurrency(costTotals.monthly, currency)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Monthly rented tools
                  </div>
                </div>
              </div>
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {parts.map((p) => (
                  <div
                    key={p.id}
                    className="avoid-break-inside flex items-center justify-between py-2"
                  >
                    <span className="text-slate-700">
                      {p.title}{' '}
                      <span className="text-slate-400">({p.choice})</span>
                    </span>
                    <span className="tabular-nums font-medium text-slate-900">
                      {p.choice === 'Rent'
                        ? `${formatPlanCurrency(p.monthly, currency)}/mo`
                        : formatPlanCurrency(p.upfront, currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Statement of Work (SoW) Summary */}
              <div className="avoid-break-inside mt-4 rounded-xl border border-line bg-surface/60 p-3.5 text-xs">
                <div className="font-semibold text-slate-800">
                  Statement of Work · {sowData.supplierCategoryLabel}
                </div>
                <div className="mt-1 text-slate-600">
                  Target delivery:{' '}
                  <strong className="text-slate-800">
                    {sowData.timelineLabel}
                  </strong>{' '}
                  · Target budget:{' '}
                  <strong className="tabular-nums text-slate-800">
                    {sowData.effectiveBudgetText}
                  </strong>
                </div>
                {customSowNotes.trim() ? (
                  <div className="mt-1 text-slate-500">
                    Notes: {customSowNotes.trim()}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Section 5: Work Packages */}
            <section className="mt-7 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  5 · Work packages (WP1–WP{wps.length})
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  <span className="tabular-nums">{totalWpMonths}</span>{' '}
                  {totalWpMonths === 1 ? 'month' : 'months'}
                  {totalWpBudget > 0 ? (
                    <>
                      {' · '}
                      <span className="tabular-nums">
                        {formatPlanCurrency(totalWpBudget, currency)}
                      </span>
                    </>
                  ) : null}
                </span>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {wps.map((w) => (
                  <div
                    key={w.id}
                    className="avoid-break-inside flex items-start justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tabular-nums font-semibold text-emerald-800">
                          {w.code}
                        </span>
                        <span className="font-medium text-slate-900">
                          {w.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            w.phase === 'Phase 1'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          {w.phase}
                        </span>
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {w.deliverable} ·{' '}
                        <span className="text-slate-600">{w.owner}</span>
                      </div>
                    </div>
                    <div className="tabular-nums shrink-0 text-right">
                      <div className="font-semibold text-slate-900">
                        {w.budget > 0
                          ? formatPlanCurrency(w.budget, currency)
                          : '—'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        M{w.startM}–M{w.endM}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title="Your product brief is ready"
            subtitle="Next, model your prices and breakeven."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {[
              'The full product',
              'Channels',
              'Features & rollout',
              'Build or buy',
              'Work plan',
              'Blind spots',
            ].map((l, idx) => (
              <button
                key={l}
                type="button"
                onClick={() => onStepChange(idx)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[15px] hover:bg-surface"
              >
                <span className="flex items-center gap-3">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  {l}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </button>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                const html = buildModuleDStandaloneHtmlBrief(briefData);
                const blob = new Blob([html], {
                  type: 'text/html;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${(plan.title || 'startup')
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')}-product-brief.html`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Printer className="h-4 w-4" />
              Print PDF
            </button>
            <button
              type="button"
              onClick={async () => {
                const md = buildModuleDMarkdownBrief(briefData);
                await navigator.clipboard.writeText(md);
                notify('Copied to clipboard');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              Copy
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToModuleE || onOpenPricing}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
          >
            Continue to Team
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     STEPS 0 & 1: FORMAT & CHANNELS (FocusSplitLayout)
     ========================================================= */
  const formatMonthShort = (offsetMonths: number, includeYear = true) => {
    const d = new Date();
    d.setMonth(d.getMonth() + offsetMonths);
    return d.toLocaleDateString('en-IE', {
      month: 'short',
      ...(includeYear ? { year: 'numeric' } : {}),
    });
  };

  const launchTargetMeta = (() => {
    if (timeline === 'UNDER_4_WEEKS') {
      return {
        label: `By ${formatMonthShort(1)}`,
        endTick: '+4 weeks',
        fillPct: 25,
      };
    }
    if (timeline === '1_TO_3_MONTHS') {
      const startD = new Date();
      startD.setMonth(startD.getMonth() + 1);
      const endD = new Date();
      endD.setMonth(endD.getMonth() + 3);
      const sameYear = startD.getFullYear() === endD.getFullYear();
      return {
        label: `${formatMonthShort(1, !sameYear)} – ${formatMonthShort(3, true)}`,
        endTick: '+3 months',
        fillPct: 50,
      };
    }
    if (timeline === '3_TO_6_MONTHS') {
      const startD = new Date();
      startD.setMonth(startD.getMonth() + 3);
      const endD = new Date();
      endD.setMonth(endD.getMonth() + 6);
      const sameYear = startD.getFullYear() === endD.getFullYear();
      return {
        label: `${formatMonthShort(3, !sameYear)} – ${formatMonthShort(6, true)}`,
        endTick: '+6 months',
        fillPct: 75,
      };
    }
    if (timeline === 'OVER_6_MONTHS') {
      return {
        label: `${formatMonthShort(6)}+`,
        endTick: '6+ months',
        fillPct: 100,
      };
    }
    const customText = otherTimeline.trim();
    return {
      label: customText || 'Custom date',
      endTick: customText || 'Custom',
      fillPct: 60,
    };
  })();

  const renderFormatRightPanel = () => {
    const fmtLabels = formFactors.map((ff) => {
      if (ff === 'OTHER') return otherFormat.trim() || 'Custom format';
      return (
        cfg.formats.find((f) => f[0] === ff)?.[1] || ff.replace(/_/g, ' ')
      );
    });
    const buildOptions = getBuildProductionOptions(track);
    const launchLabel = buildMethods
      .map((code) =>
        code === 'OTHER'
          ? otherLaunch.trim() || 'Custom method'
          : buildOptions.find((o) => o.value === code)?.label ||
            code.replace(/_/g, ' ')
      )
      .join(' + ');

    return (
      <div>
        <div className="text-sm text-slate-500">Your full product</div>
        <div className="mt-1 text-2xl font-semibold text-slate-900">
          {cfg.shortName}
        </div>
        <div className="mt-6 divide-y divide-line rounded-2xl bg-white">
          {[
            [Store, 'Customers get', fmtLabels.join(' + ') || 'Select below'],
            [Rocket, 'Build approach', launchLabel],
            [
              Calendar,
              'Target launch',
              timeline === 'OTHER' && otherTimeline.trim()
                ? otherTimeline.trim()
                : TIMELINE_MONTHS[timeline][0],
            ],
          ].map(([IconComp, l, v]: any) => (
            <div key={l} className="flex items-start gap-4 px-5 py-4">
              <IconComp className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span className="w-28 shrink-0 text-xs text-slate-500">{l}</span>
              <span className="flex-1 text-sm font-medium text-slate-900">
                {v}
              </span>
            </div>
          ))}
        </div>

        {ahaMomentNarrative.trim() ? (
          <div className="mt-4 rounded-2xl bg-white p-5">
            <div className="text-xs font-medium text-slate-400">
              What it does for customers
            </div>
            <p className="doc mt-1.5 text-sm leading-relaxed text-slate-700">
              {ahaMomentNarrative.trim()}
            </p>
          </div>
        ) : null}

        <div className="mt-6 rounded-2xl bg-white p-6">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-slate-500">Commercial launch target</span>
            <span className="text-lg font-semibold text-slate-900">
              {launchTargetMeta.label}
            </span>
          </div>
          <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="bg-emerald-700 transition-all"
              style={{ width: `${launchTargetMeta.fillPct}%` }}
            />
          </div>
          <div className="num mt-2 flex justify-between text-xs text-slate-400">
            <span>Today</span>
            <span>{launchTargetMeta.endTick}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderChannelRightPanel = () => {
    const fulfillmentLabel = fulfillments
      .map((fCode) =>
        fCode === 'OTHER' && otherFulfillment.trim()
          ? otherFulfillment.trim()
          : cfg.fulfillments.find((f) => f[0] === fCode)?.[1] ||
            fCode.replace(/_/g, ' ')
      )
      .join(' + ');

    const getCurrentRoundedShare = (code: string) => {
      const match = channelDetails.matched.find((x) => x.code === code);
      return match
        ? Math.round(match.effectiveSharePct)
        : Math.round(100 / Math.max(1, selectedChannels.length));
    };

    const toggleLockChannel = (code: string) => {
      if (isVaultReadonly || selectedChannels.length <= 1) return;
      // Ensure current effective shares are snapshot into channelShares before locking
      const snapshot: Record<string, number> = {};
      channelDetails.matched.forEach((m) => {
        snapshot[m.code] = Math.round(m.effectiveSharePct);
      });
      setChannelShares(snapshot);
      setLockedChannels((prev) => ({ ...prev, [code]: !prev[code] }));
    };

    const handleCoupledSliderChange = (
      changedCode: string,
      newTargetPct: number
    ) => {
      if (lockedChannels[changedCode]) return;
      const others = selectedChannels.filter((c) => c !== changedCode);
      if (others.length === 0) {
        setChannelShares({ [changedCode]: 100 });
        return;
      }

      const lockedOthers = others.filter((c) => Boolean(lockedChannels[c]));
      const unlockedOthers = others.filter((c) => !lockedChannels[c]);
      // If every other channel is locked, this channel must hold the exact remainder
      if (unlockedOthers.length === 0) return;

      const lockedSum = lockedOthers.reduce(
        (sum, c) => sum + getCurrentRoundedShare(c),
        0
      );
      const maxAvailable = Math.max(0, 100 - lockedSum);
      const clamped = Math.max(
        0,
        Math.min(maxAvailable, Math.round(newTargetPct))
      );

      const remainingForUnlocked = maxAvailable - clamped;
      const otherCurrent = unlockedOthers.map((c) => ({
        code: c,
        cur: Math.max(0, getCurrentRoundedShare(c)),
      }));
      const otherSum = otherCurrent.reduce((s, x) => s + x.cur, 0);

      const exactAllocations = otherCurrent.map((x) => {
        const exact =
          otherSum > 0
            ? (x.cur / otherSum) * remainingForUnlocked
            : remainingForUnlocked / unlockedOthers.length;
        const floored = Math.floor(exact);
        return { code: x.code, floored, frac: exact - floored };
      });

      let leftover =
        remainingForUnlocked -
        exactAllocations.reduce((s, x) => s + x.floored, 0);
      const sortedByFrac = [...exactAllocations].sort(
        (a, b) => b.frac - a.frac
      );
      for (let i = 0; i < sortedByFrac.length && leftover > 0; i++) {
        sortedByFrac[i].floored += 1;
        leftover -= 1;
      }

      const nextShares: Record<string, number> = { [changedCode]: clamped };
      lockedOthers.forEach((c) => {
        nextShares[c] = getCurrentRoundedShare(c);
      });
      sortedByFrac.forEach((item) => {
        nextShares[item.code] = item.floored;
      });
      setChannelShares(nextShares);
    };

    return (
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <div className="text-sm text-slate-500">
              Per {formatPlanCurrency(100, currency)} of sales you keep
            </div>
            <div className="num mt-1 text-5xl font-semibold tracking-tight text-slate-900">
              {formatPlanCurrency(channelDetails.netKeptPer100, currency)}
            </div>
          </div>

          <div className="text-right">
            <span className="num inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              {channelDetails.ownPct}% direct
            </span>
            <div className="num mt-1.5 text-xs text-slate-500">
              −{formatPlanCurrency(channelDetails.feeAt10kMonthly, currency)} per{' '}
              {formatPlanCurrency(10000, currency)} earned
            </div>
          </div>
        </div>

        {/* 2-Tone €100 Split Bar */}
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-amber-200">
          <div
            className="bg-emerald-700 transition-all"
            style={{
              width: `${Math.max(0, Math.min(100, channelDetails.netKeptPer100))}%`,
            }}
          />
        </div>

        {/* Executive Summary Card (from Option 5) */}
        <div className="mt-5 divide-y divide-line rounded-2xl bg-white">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
            <span className="text-xs text-slate-500">
              Every {formatPlanCurrency(10000, currency)} earned
            </span>
            <span className="num font-medium text-slate-900">
              {formatPlanCurrency(
                10000 - channelDetails.feeAt10kMonthly,
                currency
              )}{' '}
              kept{' '}
              <span className="text-xs text-amber-700">
                (−{formatPlanCurrency(channelDetails.feeAt10kMonthly, currency)} fees)
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
            <span className="text-xs text-slate-500">Direct revenue owned</span>
            <span className="num font-semibold text-emerald-800">
              {channelDetails.ownPct}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
            <span className="text-xs text-slate-500">Active channels</span>
            <span className="font-medium text-slate-900">
              <span className="num">{channelDetails.matched.length}</span>{' '}
              selected (
              <span className="num">{channelDetails.avgFee.toFixed(1)}%</span>{' '}
              avg fee)
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
            <span className="shrink-0 text-xs text-slate-500">
              {track === 'PHYSICAL_PRODUCT_ECOM' ||
              track === 'HYBRID_HARDWARE_SOFTWARE'
                ? 'Fulfillment'
                : 'Delivery'}
            </span>
            <span className="truncate font-medium text-slate-900">
              {fulfillmentLabel}
            </span>
          </div>
        </div>

        {/* Interactive Visual Slider Cards */}
        <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium text-slate-700">
            {selectedChannels.length > 1
              ? `Drag bars to set sales mix (${channelDetails.matched.length})`
              : 'Selected sales channel'}
          </span>
          {selectedChannels.length > 1 && !isVaultReadonly ? (
            <button
              type="button"
              onClick={() => {
                setLockedChannels({});
                const base = Math.floor(100 / selectedChannels.length);
                const rem = 100 - base * selectedChannels.length;
                const next: Record<string, number> = {};
                selectedChannels.forEach((ch, idx) => {
                  next[ch] = base + (idx < rem ? 1 : 0);
                });
                setChannelShares(next);
              }}
              className="font-medium text-emerald-800 hover:underline"
            >
              Reset equal
            </button>
          ) : null}
        </div>

        <div className="mt-2.5 space-y-2.5">
          {channelDetails.matched.map((m) => {
            const isLocked = Boolean(lockedChannels[m.code]);
            const unlockedPeerCount = selectedChannels.filter(
              (c) => c !== m.code && !lockedChannels[c]
            ).length;
            const isSliderDisabled =
              isVaultReadonly || isLocked || unlockedPeerCount === 0;

            return (
              <div
                key={m.code}
                className={`rounded-2xl border p-4 transition ${
                  isLocked
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : 'border-line bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        m.ownOrRent === 'own' ? 'bg-emerald-700' : 'bg-amber-400'
                      }`}
                    />
                    <span className="truncate font-medium text-slate-900">
                      {m.label}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {selectedChannels.length > 1 ? (
                      <button
                        type="button"
                        disabled={isVaultReadonly}
                        onClick={() => toggleLockChannel(m.code)}
                        title={
                          isLocked
                            ? 'Locked — click to unlock'
                            : 'Click to lock this percentage'
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-semibold transition ${
                          isLocked
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border-transparent bg-surface/70 text-emerald-800 hover:border-line hover:bg-surface'
                        }`}
                      >
                        <span className="num">
                          {Math.round(m.effectiveSharePct)}%
                        </span>
                        {isLocked ? (
                          <Lock className="h-3 w-3 text-emerald-700" />
                        ) : (
                          <Unlock className="h-3 w-3 text-slate-400" />
                        )}
                      </button>
                    ) : (
                      <span className="num text-xs font-semibold text-emerald-800">
                        100%
                      </span>
                    )}

                    <label className="flex items-center gap-0.5 rounded-md bg-surface px-1.5 py-0.5 text-xs text-slate-500">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        disabled={isVaultReadonly}
                        value={m.feePct}
                        onChange={(e) => {
                          const v = Math.max(
                            0,
                            Math.min(100, Number(e.target.value) || 0)
                          );
                          setCustomChannelFees((prev) => ({
                            ...prev,
                            [m.code]: v,
                          }));
                        }}
                        className="num w-9 bg-transparent text-right text-base text-slate-700 outline-none sm:text-xs"
                      />
                      <span>% fee</span>
                    </label>
                  </div>
                </div>

                {selectedChannels.length > 1 ? (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    disabled={isSliderDisabled}
                    title={
                      isLocked
                        ? 'Unlock this channel to move slider'
                        : unlockedPeerCount === 0
                          ? 'Unlock at least one other channel to adjust'
                          : undefined
                    }
                    value={Math.round(m.effectiveSharePct)}
                    onChange={(e) =>
                      handleCoupledSliderChange(
                        m.code,
                        Number(e.target.value) || 0
                      )
                    }
                    className={`mt-3 h-1.5 w-full appearance-none rounded-lg bg-surface accent-emerald-700 ${
                      isSliderDisabled
                        ? 'cursor-not-allowed opacity-55'
                        : 'cursor-pointer'
                    }`}
                  />
                ) : (
                  <div className="mt-3 h-1.5 w-full rounded-full bg-emerald-700" />
                )}
              </div>
            );
          })}
        </div>

        {channelDetails.ownPct < 50 ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            Rented channels keep your customer list. Plan to bring repeat buyers back to your own site.
          </div>
        ) : null}
      </div>
    );
  };

  const step0And1Groups = [
    {
      stepLabel: 'Format',
      nextStepLabel: 'Channels',
      right: renderFormatRightPanel,
      save: saveStep1,
      qs: [
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What kind of business
                  <br />
                  is this?
                </>
              }
            />
            <FocusCards<ProductTrackType>
              selected={track}
              onSelect={handleTrackSwitch}
              otherValue={otherTrack}
              onOtherChange={setOtherTrack}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'SAAS_SOFTWARE_AI',
                  label: 'Software or app',
                  icon: <MonitorSmartphone className="h-5 w-5" />,
                },
                {
                  value: 'PHYSICAL_PRODUCT_ECOM',
                  label: 'Physical product',
                  subtitle: 'Made or sold',
                  icon: <Package className="h-5 w-5" />,
                },
                {
                  value: 'LOCAL_SERVICE_BRICK_MORTAR',
                  label: 'Local service or venue',
                  subtitle: 'Studio, clinic, trade',
                  icon: <Store className="h-5 w-5" />,
                },
                {
                  value: 'EDUCATION_PROGRAM_COHORT',
                  label: 'Education or coaching',
                  icon: <GraduationCap className="h-5 w-5" />,
                },
                {
                  value: 'MARKETPLACE_PLATFORM',
                  label: 'Marketplace',
                  icon: <ArrowLeftRight className="h-5 w-5" />,
                },
                {
                  value: 'PRODUCTIZED_SERVICE_AGENCY',
                  label: 'Packaged service',
                  subtitle: 'Agency, done-for-you',
                  icon: <Briefcase className="h-5 w-5" />,
                },
                {
                  value: 'HYBRID_HARDWARE_SOFTWARE',
                  label: 'Hardware plus app',
                  icon: <Cpu className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
            <FocusHelpChips
              why="This adapts every channel, cost and work-plan question in this module to your exact business model."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What exactly will
                  <br />
                  customers get?
                </>
              }
              subtitle="Select all parts that make up your full product."
            />
            <FocusCards<ProductFormFactorType>
              multi
              selected={formFactors}
              onSelect={(next: ProductFormFactorType[]) =>
                setFormFactors(next.length ? next : [cfg.formats[0][0]])
              }
              otherValue={otherFormat}
              onOtherChange={setOtherFormat}
              otherPlaceholder="Add another format (e.g. Chrome extension, Slack bot, refill kit)…"
              disabled={isVaultReadonly}
              options={[
                ...cfg.formats.map(([v, l, sub]) => ({
                  value: v,
                  label: l,
                  subtitle: sub,
                  icon: <Ticket className="h-5 w-5" />,
                })),
                {
                  value: 'OTHER' as ProductFormFactorType,
                  label: 'Other',
                  subtitle: 'Add a custom component',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
            <FocusHelpChips
              why={
                track === 'PHYSICAL_PRODUCT_ECOM'
                  ? 'Pick every product size, bundle, or refill included in your core range — keeping Version 1 to 1–3 clear items protects your cash and stock.'
                  : 'Pick every part or deliverable included in the full offering so your scope and costs stay complete.'
              }
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={
                <>
                  What does the completed
                  <br />
                  product do for them?
                </>
              }
              subtitle="Describe the core experience or outcome when a customer buys and uses it."
            />
            <textarea
              rows={5}
              disabled={isVaultReadonly}
              value={ahaMomentNarrative}
              onChange={(e) => setAhaMomentNarrative(e.target.value)}
              placeholder={
                track === 'PHYSICAL_PRODUCT_ECOM'
                  ? `e.g. Customers unbox ${plan.title || 'the product'}, feel the solid finish and care card right away, and use it daily for years without warping or replacing cheap alternatives...`
                  : `e.g. Customers start with ${plan.title || 'the product'} in minutes and immediately solve...`
              }
              className="mt-8 w-full resize-y rounded-2xl border border-line bg-white p-5 text-base leading-relaxed text-slate-900 outline-none focus:border-emerald-700 sm:text-[15px]"
            />
            <FocusHelpChips
              why="Grant assessors and lenders evaluate the finished commercial product — be clear on what the customer receives and why it lasts or performs better."
              example={
                track === 'PHYSICAL_PRODUCT_ECOM'
                  ? 'A thick kiln-dried Irish oak or walnut chopping board finished in food-safe beeswax, packaged in a gift-ready kraft box with a care tin so it lasts 20 years.'
                  : 'A simple booking and reminder portal for local clinic managers that cuts missed appointments in half.'
              }
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => {
          const buildOptions = getBuildProductionOptions(track);
          return (
            <>
              <FocusHeading
                title={
                  <>
                    How will you build &amp;
                    <br />
                    produce it?
                  </>
                }
                subtitle="Select all that apply — most founders combine 2 or 3."
              />
              <FocusCards<BuildProductionMethodCode>
                multi
                selected={buildMethods}
                onSelect={(next: BuildProductionMethodCode[]) =>
                  setBuildMethods(next.length ? next : ['BUILD_MYSELF'])
                }
                otherValue={otherLaunch}
                onOtherChange={setOtherLaunch}
                otherPlaceholder="e.g. Shared makerspace, apprentice craftsperson, university R&D lab…"
                disabled={isVaultReadonly}
                options={buildOptions.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                  subtitle: opt.subtitle,
                  icon:
                    opt.value === 'BUILD_MYSELF' ? (
                      <Hammer className="h-5 w-5" />
                    ) : opt.value === 'BRING_COFOUNDER' ||
                      opt.value === 'HIRE_TEAM' ? (
                      <Users className="h-5 w-5" />
                    ) : opt.value === 'OUTSOURCE_AGENCY_MAKER' ? (
                      <Briefcase className="h-5 w-5" />
                    ) : opt.value === 'NO_CODE_OFF_THE_SHELF' ? (
                      <MonitorSmartphone className="h-5 w-5" />
                    ) : opt.value === 'WHITE_LABEL_SUPPLIER' ? (
                      <Package className="h-5 w-5" />
                    ) : (
                      <MoreHorizontal className="h-5 w-5" />
                    ),
                }))}
              />
              <FocusHelpChips
                why="Who builds or produces your product directly shapes your capital budget, 3-quote grant requirements, and hiring plan."
                example="Chopping boards: Make it myself (flagship boards) + Contract maker (CNC cutting & engraving) + Off-the-shelf tools (Shopify store)."
                disabled={isVaultReadonly}
              />
            </>
          );
        },
        () => (
          <>
            <FocusHeading
              title={
                <>
                  Target timeline to
                  <br />
                  commercial launch?
                </>
              }
            />
            <FocusPills<V1LaunchTimelineType>
              selected={timeline}
              onSelect={setTimeline}
              otherValue={otherTimeline}
              onOtherChange={setOtherTimeline}
              disabled={isVaultReadonly}
              options={[
                { value: 'UNDER_4_WEEKS', label: 'Under 4 weeks' },
                { value: '1_TO_3_MONTHS', label: '1–3 months' },
                { value: '3_TO_6_MONTHS', label: '3–6 months' },
                { value: 'OVER_6_MONTHS', label: '6+ months' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </>
        ),
      ],
    },
    {
      stepLabel: 'Channels',
      nextStepLabel: 'Scope',
      right: renderChannelRightPanel,
      save: saveStep2,
      qs: [
        () => (
          <>
            <FocusHeading title={cfg.channelsQ1Title} subtitle="Pick any." />
            <FocusPills<SalesChannelOptionType>
              multi
              selected={selectedChannels}
              onSelect={(arr: SalesChannelOptionType[]) => {
                const nextArr = arr.length ? arr : [cfg.channels[0][0]];
                setSelectedChannels(nextArr);
                // Prune locks for deselected channels
                const nextLocks: Record<string, boolean> = {};
                nextArr.forEach((c) => {
                  if (lockedChannels[c] && nextArr.length > 1) {
                    nextLocks[c] = true;
                  }
                });
                setLockedChannels(nextLocks);

                // Re-balance unlocked channels around any locked channels
                setChannelShares((prev) => {
                  if (nextArr.length === 1) return { [nextArr[0]]: 100 };
                  const lockedList = nextArr.filter((c) => nextLocks[c]);
                  const unlockedList = nextArr.filter((c) => !nextLocks[c]);
                  const lockedTotal = lockedList.reduce(
                    (s, c) => s + Math.max(0, prev[c] ?? 0),
                    0
                  );
                  if (unlockedList.length === 0 || lockedTotal >= 100) {
                    // Fallback if everything was locked or exceeded 100
                    const eq = Math.floor(100 / nextArr.length);
                    const r = 100 - eq * nextArr.length;
                    const fb: Record<string, number> = {};
                    nextArr.forEach((c, idx) => {
                      fb[c] = eq + (idx < r ? 1 : 0);
                    });
                    return fb;
                  }

                  const budget = 100 - lockedTotal;
                  const defaultNewW = Math.max(
                    5,
                    Math.round(budget / unlockedList.length)
                  );
                  const weights = unlockedList.map((c) => ({
                    code: c,
                    w: prev[c] !== undefined ? Math.max(1, prev[c]) : defaultNewW,
                  }));
                  const totalW = weights.reduce((s, x) => s + x.w, 0);
                  const allocs = weights.map((x) => {
                    const exact = (x.w / totalW) * budget;
                    const floored = Math.floor(exact);
                    return { code: x.code, floored, frac: exact - floored };
                  });
                  let rem =
                    budget - allocs.reduce((s, x) => s + x.floored, 0);
                  allocs.sort((a, b) => b.frac - a.frac);
                  for (let i = 0; i < allocs.length && rem > 0; i++) {
                    allocs[i].floored += 1;
                    rem -= 1;
                  }
                  const balanced: Record<string, number> = {};
                  lockedList.forEach((c) => {
                    balanced[c] = prev[c] ?? 0;
                  });
                  allocs.forEach((a) => {
                    balanced[a.code] = a.floored;
                  });
                  return balanced;
                });
              }}
              otherValue={otherChannelText}
              onOtherChange={setOtherChannelText}
              disabled={isVaultReadonly}
              options={[
                ...cfg.channels.map(([code, label]) => ({
                  value: code,
                  label,
                })),
                { value: 'OTHER' as SalesChannelOptionType, label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Your own site keeps the customer relationship and margin. Marketplaces rent traffic to you."
              disabled={isVaultReadonly}
            />
          </>
        ),
        () => (
          <>
            <FocusHeading
              title={cfg.fulfillmentTitle}
              subtitle="Pick any that apply."
            />
            <FocusPills<DeliveryFulfillmentModelType>
              multi
              selected={fulfillments}
              onSelect={(arr: DeliveryFulfillmentModelType[]) =>
                setFulfillments(arr.length ? arr : [cfg.fulfillments[0][0]])
              }
              otherValue={otherFulfillment}
              onOtherChange={setOtherFulfillment}
              disabled={isVaultReadonly}
              options={[
                ...cfg.fulfillments.map(([code, label]) => ({
                  value: code,
                  label,
                })),
                {
                  value: 'OTHER' as DeliveryFulfillmentModelType,
                  label: 'Other',
                },
              ]}
            />
          </>
        ),
      ],
    },
  ];

  const activeG = step0And1Groups[Math.min(stepIndex, 1)];
  const safeQ = Math.min(qIndex, activeG.qs.length - 1);
  const isLastQ = safeQ === activeG.qs.length - 1;

  return (
    <div className="relative h-full">
      <FocusSplitLayout
        stepLabel={activeG.stepLabel}
        questionIndex={safeQ}
        totalQuestions={activeG.qs.length}
        canGoBack={!(stepIndex === 0 && safeQ === 0)}
        nextLabel={!isLastQ ? 'Next' : `Next: ${activeG.nextStepLabel}`}
        isSaving={isSaving}
        onBack={() => {
          if (safeQ > 0) setQIndex(safeQ - 1);
          else if (stepIndex > 0) onStepChange(stepIndex - 1);
        }}
        onNext={async () => {
          if (!isLastQ) {
            setQIndex(safeQ + 1);
          } else {
            setIsSaving(true);
            try {
              await activeG.save();
            } finally {
              setIsSaving(false);
            }
            onStepChange(stepIndex + 1);
          }
        }}
        leftContent={activeG.qs[safeQ]()}
        rightContent={activeG.right()}
        rightTitle={activeG.stepLabel}
      />

      {toastMsg ? (
        <div className="fixed bottom-10 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
