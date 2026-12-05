import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  pgEnum,
  numeric,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ==========================================
// 1. ENUMS & SHARED TYPES
// ==========================================
export const userRoleEnum = pgEnum('user_role', [
  'FOUNDER',
  'MENTOR',
  'TENANT_ADMIN',
  'SUPER_ADMIN',
]);

export const userStatusEnum = pgEnum('user_status', [
  'ACTIVE',
  'SUSPENDED',
  'SOFT_DELETED',
]);

export const entitlementPlanTypeEnum = pgEnum('entitlement_plan_type', [
  'FREE_HOOK',
  'SIX_MONTH_SOLO',
  'SIX_MONTH_COFOUNDER',
  'APPSUMO_LTD',
  'COHORT_PASS',
]);

export const voucherSourceEnum = pgEnum('voucher_source', [
  'APPSUMO',
  'COHORT',
  'PROMO',
  'PARTNER',
]);

export const voucherRewardTypeEnum = pgEnum('voucher_reward_type', [
  'APPSUMO_LTD',
  'PASS_SOLO',
  'PASS_COFOUNDER',
]);

export const voucherStatusEnum = pgEnum('voucher_status', [
  'UNCLAIMED',
  'REDEEMED',
  'REFUNDED_REVOKED',
]);

export const planStatusEnum = pgEnum('plan_status', ['ACTIVE', 'ARCHIVED']);

export const collaboratorRoleEnum = pgEnum('collaborator_role', [
  'OWNER',
  'CO_FOUNDER',
  'ADVISOR_READONLY',
]);

export const moduleCodeEnum = pgEnum('module_code', [
  'MOD_A_IDEATION',
  'MOD_B_MARKET',
  'MOD_C_SURVEYS_FEEDBACK',
  'MOD_D_PRODUCT_BUILD',
  'MOD_E_OPERATIONS',
  'MOD_F_COFOUNDER_TEAM',
  'MOD_G_LAUNCHPAD',
  'MOD_H_REVENUE',
  'MOD_I_MARKETING',
  'MOD_J_FINANCE',
  'MOD_K_GRANTS_FUNDING',
  'MOD_L_BUSINESS_PLAN',
]);

export const questionStatusEnum = pgEnum('question_status', [
  'OPEN',
  'RESOLVED',
]);

export const quoteSupplierCategoryEnum = pgEnum('quote_supplier_category', [
  'DEV_AGENCY',
  'NO_CODE_STUDIO',
  'EQUIPMENT_SUPPLIER',
  'BRANDING_DESIGN',
  'OTHER',
]);

export const quoteRfpStatusEnum = pgEnum('quote_rfp_status', [
  'DISPATCHED',
  'QUOTES_IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

export const quoteResponseStatusEnum = pgEnum('quote_response_status', [
  'SENT',
  'OPENED',
  'QUOTE_SUBMITTED',
  'DECLINED',
  'EXPIRED',
]);

export type StartupHat =
  | 'VISION_INVESTOR'
  | 'PRODUCT_TECH'
  | 'SALES'
  | 'MARKETING'
  | 'CUSTOMER_SUPPORT'
  | 'OPERATIONS_ADMIN'
  | 'FINANCE_BOOKS';

export type CohortIntakeType = 'FIXED_BATCH' | 'ROLLING';

export type CohortMilestoneConfig = {
  enabled?: boolean;
  rewardLabel?: string; // e.g. 'Activate Google Cloud Startup Credits' or 'Qualify for Demo Day'
  requiredProgressPercent?: number; // e.g. 50
  requiredModules?: string[]; // e.g. ['MOD_A_IDEATION', 'MOD_B_MARKET', 'MOD_C_SURVEYS_FEEDBACK', 'MOD_D_PRODUCT_BUILD']
  partnerNotificationEmails?: string[]; // e.g. ['credits-team@google.com']
  bccSuperAdmin?: boolean; // default true
  requireOfficialDomain?: boolean; // default true
  requireWorkEmail?: boolean; // default true (no consumer @gmail)
  instructionNotes?: string;
};

export type BlindSpotItem = {
  id: string;
  title: string;
  category: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  explanation: string;
  suggestedAction: string;
};

// ==========================================
// 2. MULTI-TENANT & COHORT TABLES (Phase 2 Ready)
// ==========================================
export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(), // e.g., 'default', 'ucd-nova', 'leo-dublin', 'barclays-eagle-labs'
  customDomain: text('custom_domain'),
  brandingJson: jsonb('branding_json')
    .$type<{
      logoUrl?: string;
      primaryColor?: string;
      accentColor?: string;
    }>()
    .default({}),
  customRubricJson: jsonb('custom_rubric_json').default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cohorts = pgTable('cohorts', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id')
    .references(() => tenants.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(), // e.g., 'Spring 2027 Accelerator Batch' or 'Google for Startups Rolling Onboarding'
  organizationName: text('organization_name'), // e.g., 'Google for Startups', 'NovaUCD'
  partnerLogoUrl: text('partner_logo_url'),
  intakeType: text('intake_type').default('FIXED_BATCH').notNull(), // 'FIXED_BATCH' | 'ROLLING'
  inviteCode: text('invite_code').notNull().unique(), // e.g., 'BMU-UCD-2027' or 'GOOGLE-STARTUPS'
  maxSeats: integer('max_seats').default(50).notNull(),
  seatsUsed: integer('seats_used').default(0).notNull(),
  accessDurationMonths: integer('access_duration_months').default(6).notNull(),
  milestoneConfigJson: jsonb('milestone_config_json')
    .$type<CohortMilestoneConfig>()
    .default({}),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cohortStaff = pgTable('cohort_staff', {
  id: uuid('id').defaultRandom().primaryKey(),
  cohortId: uuid('cohort_id')
    .references(() => cohorts.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').default('DIRECTOR').notNull(), // 'DIRECTOR' | 'MENTOR'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 3. USERS, ENTITLEMENTS & APPSUMO VOUCHERS
// ==========================================
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  cohortId: uuid('cohort_id').references(() => cohorts.id),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash'),
  founderProfileJson: jsonb('founder_profile_json')
    .$type<{
      founderStage?: string;
      teamStructure?: string;
      primaryHat?: StartupHat;
      otherHatText?: string;
      regionOrCounty?: string;
      defaultCountryCode?: string;
      notifyOnSurveyResponse?: boolean;
      notifyOnGrantDeadlines?: boolean;
      lastActivePlanId?: string;
      termsAcceptedAt?: string;
      termsVersion?: string;
      /** First-touch signup attribution (?ref=, utm_*, referrer). See src/lib/attribution. */
      acquisition?: {
        ref?: string;
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
        referrerHost?: string;
        landingPath?: string;
        firstSeenAt?: string;
      };
    }>()
    .default({}),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  role: userRoleEnum('role').default('FOUNDER').notNull(),
  status: userStatusEnum('status').default('ACTIVE').notNull(),
  sessionVersion: integer('session_version').default(1).notNull(),
  suspensionReason: text('suspension_reason'),
  adminInternalNotes: text('admin_internal_notes'),
  lastActiveAt: timestamp('last_active_at').defaultNow(),
  deletedAt: timestamp('deleted_at'), // For 30-day Soft Delete recovery window
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userEntitlements = pgTable('user_entitlements', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  planType: entitlementPlanTypeEnum('plan_type').default('FREE_HOOK').notNull(),
  stackedCodesCount: integer('stacked_codes_count').default(0).notNull(), // AppSumo 1, 2, 3+ codes
  maxStartupPlans: integer('max_startup_plans').default(1).notNull(),
  maxSeatsPerPlan: integer('max_seats_per_plan').default(1).notNull(),
  monthlyAiCreditsLimit: integer('monthly_ai_credits_limit').default(50).notNull(),
  aiCreditsUsedThisMonth: integer('ai_credits_used_this_month').default(0).notNull(),
  creditsResetAt: timestamp('credits_reset_at'),
  whiteLabelExportEnabled: boolean('white_label_export_enabled').default(false).notNull(),
  customApiKeyEncrypted: text('custom_api_key_encrypted'), // BYOK for Tier 3 AppSumo (AES-256-GCM encrypted)
  accessExpiresAt: timestamp('access_expires_at'), // NULL for AppSumo LTD, +6 months for Passes
  isVaultReadonly: boolean('is_vault_readonly').default(false).notNull(),
  stripeCustomerId: text('stripe_customer_id'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vouchers = pgTable('vouchers', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(), // e.g., 'SUMO-BMU-8842-991A' or 'PRTN-7B2K-9X4M'
  batchName: text('batch_name').notNull(), // e.g., 'AppSumo_Launch_Batch_1'
  source: voucherSourceEnum('source').default('APPSUMO').notNull(),
  rewardType: voucherRewardTypeEnum('reward_type').default('APPSUMO_LTD').notNull(),
  durationMonths: integer('duration_months').default(6), // For PASS_SOLO / PASS_COFOUNDER; null for APPSUMO_LTD
  status: voucherStatusEnum('status').default('UNCLAIMED').notNull(),
  redeemedByUserId: uuid('redeemed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  redeemedAt: timestamp('redeemed_at'),
  revokedAt: timestamp('revoked_at'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 4. STARTUP PLANS (1-TO-MANY WORKSPACES) & COLLABORATORS (MODULE F)
// ==========================================
export const startupPlans = pgTable('startup_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerUserId: uuid('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  cohortId: uuid('cohort_id').references(() => cohorts.id),
  parentPlanId: uuid('parent_plan_id'), // Populated when a founder uses "Clone & Pivot"
  title: text('title').notNull(),
  oneLinerSummary: text('one_liner_summary'),
  industryCategory: text('industry_category'),
  grantEligibilitySector: text('grant_eligibility_sector'), // 'MANUFACTURING', 'INTERNALLY_TRADED_SERVICE', 'LOCAL_RETAIL_OR_SERVICE'
  innovateUkResearchCategory: text('innovate_uk_research_category'), // 'FEASIBILITY_STUDY_70', 'INDUSTRIAL_RESEARCH_70', 'EXPERIMENTAL_DEVELOPMENT_45'
  productVehicleType: text('product_vehicle_type'), // 'PHYSICAL', 'SOFTWARE', 'SERVICE', 'CONTENT_COMMUNITY', 'HYBRID'
  primarySalesChannel: text('primary_sales_channel'), // 'AMAZON_MARKETPLACE', 'OWN_SHOPIFY_D2C', 'HYBRID_TROJAN_HORSE', 'WEB_SAAS', 'MOBILE_APP_STORE', 'B2B_DIRECT'
  selectedBuildTier: text('selected_build_tier'), // 'TIER_1_CONCIERGE_NOCODE', 'TIER_2_LOWCODE_WHITELABEL', 'TIER_3_CUSTOM_CODE_MANUFACTURING'
  hqCountryCode: text('hq_country_code').default('IE').notNull(), // 'IE', 'GB', 'US', 'AU', 'CA', 'EU', 'ROW'
  localAuthorityOrRegion: text('local_authority_or_region'), // e.g., 'LEO Dublin City', 'LEO Galway (BMW 60%)', 'Scottish Enterprise', 'Innovate UK England'
  baseCurrency: text('base_currency').default('EUR').notNull(), // 'EUR', 'GBP', 'USD', 'AUD', 'CAD'
  targetMarketsArray: jsonb('target_markets_array').$type<string[]>().default(['IE']),
  targetLaunchDate: timestamp('target_launch_date'), // Used by the Reverse-Engineered Launch Calendar
  currentModuleStep: text('current_module_step').default('MOD_A_STEP_1').notNull(),
  // Module J: IE LEO & UK (Innovate UK / Start Up Loans / HMRC SEIS-EIS) Grant & Tax Compliance Metadata
  grantComplianceMetadataJson: jsonb('grant_compliance_metadata_json')
    .$type<{
      fundingTrackMode?: 'GRANT_AND_INVESTOR' | 'COMMERCIAL_ONLY';
      selectedTargetGrants?: string[]; // e.g., ['IE_LEO_PRIMING', 'UK_SEIS_ASSURANCE']
      // Shared IE & UK Corporate Identifiers
      croOrCompaniesHouseNumber?: string;
      incorporationDate?: string;
      tradingStartDate?: string; // Mandatory for HMRC SEIS (< 3 years from first trade)
      ukUtrTaxReference?: string; // 10-digit Unique Taxpayer Reference required for HMRC SEIS/EIS
      legalStructure?:
        | 'SOLE_TRADER'
        | 'PARTNERSHIP'
        | 'LIMITED_COMPANY'
        | 'PRE_INCORPORATION';
      premisesType?:
        | 'HOME_OFFICE'
        | 'HUB_COWORKING'
        | 'LEASED_COMMERCIAL'
        | 'RATEABLE_UNIT';
      taxClearanceAccessNumber?: string; // Ireland eTax Clearance
      vatRegistered?: boolean;
      vatNumber?: string;
      // State Aid / Subsidy Control Limits
      deMinimisAidPast3YearsEur?: number; // IE/EU €300,000 limit
      ukMinimalFinancialAssistancePast3YearsGbp?: number; // UK £315,000 MFA limit
      receivingWelfareEnterpriseAllowance?: boolean; // IE BTWEA / STEA
      // Match Funding & Founder Contribution
      moneyInvestedByFoundersToDate?: number;
      matchFundingSource?:
        | 'OWN_SAVINGS'
        | 'BANK_OR_MFI_OR_STARTUPLOAN'
        | 'ANGEL_SEIS_INVESTOR'
        | 'MIXED';
      matchFundingConfirmedInBank?: boolean;
      // Ireland LEO Specifics
      nonDisplacementJustification?: string;
      exportGrowthNarrative?: string;
      // UK Innovate UK Specifics (IFS Portal)
      innovateUkPublicDescription300Words?: string;
      innovateUkScopeSummary400Words?: string;
      innovateUkAdditionalityJustification?: string; // Why public money is needed (Q5)
      innovateUkWiderEconomicAndNetZeroImpact?: string; // Q7 Impact & Benefits
      allRdCarriedOutInUkConfirmed?: boolean;
      involvesAnimalTesting?: boolean; // Mandatory Q2 declaration
      permitsAndLicencesSummary?: string; // Mandatory Q3 declaration
      workPackagesSchedule?: Array<{
        wpNumber: string; // e.g., 'WP1'
        title: string;
        startMonth: number;
        endMonth: number;
        leadPartnerOrRole: string;
        deliverablesSummary: string;
        allocatedLabourCost: number;
      }>;
      projectRiskRegister?: Array<{
        id: string;
        category: 'TECHNICAL' | 'COMMERCIAL' | 'MANAGERIAL' | 'ENVIRONMENTAL';
        riskDescription: string;
        likelihoodScore1To5: number;
        impactScore1To5: number;
        mitigationStrategy: string;
      }>;
      // UK HMRC SEIS / EIS Advance Assurance Specifics
      seisExcludedTradeChecked?: boolean;
      seisRiskToCapitalStatement?: string;
      seisOrdinarySharesConfirmed?: boolean;
      seisNamedProspectiveInvestors?: Array<{
        investorName: string;
        investorType:
          | 'INDIVIDUAL_ANGEL'
          | 'SEIS_FUND'
          | 'FCA_CROWDFUNDING_PLATFORM';
        addressOrFirm: string;
        proposedAmountGbp: number;
      }>;
      // Advisors & Job Creation
      advisorsDirectory?: {
        bankNameAndBranch?: string;
        accountantFirm?: string;
        solicitorFirm?: string;
        insuranceBroker?: string;
      };
      projectedJobsTable?: {
        currentFullTime: number;
        currentPartTime: number;
        year1NewFullTime: number;
        year2NewFullTime: number;
        year3NewFullTime: number;
      };
      // Grant Expenditure & Capital Depreciation Schedule
      grantExpenditureSchedule?: Array<{
        id: string;
        itemDescription: string;
        category:
          | 'CAPITAL_EQUIPMENT'
          | 'SALARY'
          | 'CONSULTANCY_SUBCONTRACTOR'
          | 'MATERIALS'
          | 'UTILITY_RENT_FITOUT'
          | 'FEASIBILITY_OWN_LABOUR';
        netCostExVat: number;
        isExcludedMobileAsset: boolean; // True if laptop/phone/tablet/vehicle -> blocks IE LEO claim
        // Innovate UK Capital Usage / Depreciation fields
        depreciationPeriodMonths?: number;
        projectDurationMonthsUsed?: number;
        percentUsedOnProject?: number;
        eligibleInnovateUkDepreciatedCost?: number;
        quotesRequiredCount: 1 | 3; // 3 quotes if > €5,000 for IE LEO
        quotesCollectedCount: number;
        supplierNames?: string[];
      }>;
    }>()
    .default({}),
  ideaComparatorScoresJson: jsonb('idea_comparator_scores_json')
    .$type<{
      easeOfLaunch?: number;
      founderFit?: number;
      timeToRevenue?: number;
      capitalRequired?: number;
    }>()
    .default({}),
  // Cohort Milestone & Reward Claim Tracking (e.g. Google for Startups Cloud Credits)
  cohortMilestoneStatus: text('cohort_milestone_status').default('IN_PROGRESS').notNull(), // 'IN_PROGRESS' | 'ELIGIBLE_TO_CLAIM' | 'CLAIMED_PARTNER_NOTIFIED' | 'REWARD_ACTIVATED'
  cohortMilestoneClaimedAt: timestamp('cohort_milestone_claimed_at'),
  verifiedCohortDomain: text('verified_cohort_domain'),
  verifiedCohortWorkEmail: text('verified_cohort_work_email'),
  cohortMilestoneClaimDataJson: jsonb('cohort_milestone_claim_data_json').default({}),
  status: planStatusEnum('status').default('ACTIVE').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const planCollaborators = pgTable(
  'plan_collaborators',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => startupPlans.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    invitedEmail: text('invited_email').notNull(),
    inviteAccepted: boolean('invite_accepted').default(false).notNull(),
    inviteTokenHash: text('invite_token_hash'),
    inviteExpiresAt: timestamp('invite_expires_at'),
    invitedByUserId: uuid('invited_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    inviteNote: text('invite_note'),
    acceptedAt: timestamp('accepted_at'),
    role: collaboratorRoleEnum('role').default('CO_FOUNDER').notNull(),
    // Module F Step 2: Promoter Background Profile (IE LEO Min 150 words + UK Innovate UK Q8 Team Capability)
    promoterBackgroundProfileJson: jsonb('promoter_background_profile_json')
      .$type<{
        educationAndQualifications?: string;
        relevantTrainingCourses?: string; // e.g., LEO Start Your Own Business course
        workAndSelfEmploymentHistory?: string;
        compiled150WordNarrative?: string;
        cvReadyForAppendixD?: boolean;
        cvFileName?: string;
        cvFileSizeBytes?: number;
        cvUploadedAt?: string;
        cvBase64Data?: string;
      }>()
      .default({}),
    // Module F Step 3: Personal Survival Budget (Mandatory Tab #2 of UK Start Up Loans Workbook)
    personalSurvivalBudgetJson: jsonb('personal_survival_budget_json')
      .$type<{
        monthlyMortgageOrRent?: number;
        monthlyCouncilTaxAndUtilities?: number;
        monthlyFoodAndHousehold?: number;
        monthlyTransportAndCarLoans?: number;
        monthlyPersonalDebtsAndChildcare?: number;
        monthlyOtherPersonalIncome?: number; // Partner contribution, part-time work, etc.
        calculatedMinimumMonthlyDrawingsNeeded?: number;
      }>()
      .default({}),
    // Module F Step 4: 7 Startup Hats assigned to this person
    assignedHatsArray: jsonb('assigned_hats_array')
      .$type<StartupHat[]>()
      .default([]),
    // Module F Step 5: Blind-Reveal Co-Founder Alignment Answers (Locked until all submit)
    alignmentInterviewCompleted: boolean('alignment_interview_completed')
      .default(false)
      .notNull(),
    alignmentInterviewAnswersJson: jsonb('alignment_interview_answers_json')
      .$type<{
        mediaSpokesperson?: string;
        willingToRelocate?: string;
        weeklyHoursCommitment?: string;
        dayJobQuitMilestone?: string;
        personalRunwayMonths?: number;
        minimumMonthlySalaryNeeded?: number;
        dayOneCashContribution?: number;
        earlyExit2MDecision?: string;
        hireFriendsAndFamilyRule?: string;
        pivotCommittedIfIdeaFails?: string;
        underperformanceEquityRule?: string;
        deadlockResolutionMethod?: string;
      }>()
      .default({}),
    proposedEquityPercent: numeric('proposed_equity_percent'),
    vestingScheduleMonths: integer('vesting_schedule_months').default(48),
    cliffMonths: integer('cliff_months').default(12),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    planCollaboratorUniqueIdx: uniqueIndex('plan_collab_email_idx').on(
      table.planId,
      table.invitedEmail
    ),
    planCollaboratorTokenHashIdx: index('plan_collab_token_hash_idx').on(
      table.inviteTokenHash
    ),
  })
);

export const planFieldLocks = pgTable(
  'plan_field_locks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => startupPlans.id, { onDelete: 'cascade' })
      .notNull(),
    moduleCode: text('module_code').notNull(),
    fieldKey: text('field_key').notNull(),
    lockedByUserId: uuid('locked_by_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    lockedByName: text('locked_by_name').notNull(),
    lockedAt: timestamp('locked_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => ({
    planFieldLockUniqueIdx: uniqueIndex('plan_field_locks_unique_idx').on(
      table.planId,
      table.moduleCode,
      table.fieldKey
    ),
    planFieldLockLookupIdx: index('plan_field_locks_lookup_idx').on(
      table.planId,
      table.moduleCode
    ),
  })
);

// ==========================================
// 5. MODULE DATA, BLIND SPOTS & OPEN QUESTIONS PARKING LOT
// ==========================================
export const planModulesData = pgTable(
  'plan_modules_data',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => startupPlans.id, { onDelete: 'cascade' })
      .notNull(),
    moduleCode: moduleCodeEnum('module_code').notNull(),
    structuredInputsJsonb: jsonb('structured_inputs_jsonb').default({}).notNull(),
    aiThingsToConsiderJsonb: jsonb('ai_things_to_consider_jsonb')
      .$type<BlindSpotItem[]>()
      .default([]),
    completionPercentage: integer('completion_percentage').default(0).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    planModuleUniqueIdx: uniqueIndex('plan_module_unique_idx').on(
      table.planId,
      table.moduleCode
    ),
  })
);

export const openQuestionsParkingLot = pgTable('open_questions_parking_lot', {
  id: uuid('id').defaultRandom().primaryKey(),
  planId: uuid('plan_id')
    .references(() => startupPlans.id, { onDelete: 'cascade' })
    .notNull(),
  sourceModule: moduleCodeEnum('source_module').notNull(),
  questionText: text('question_text').notNull(),
  status: questionStatusEnum('status').default('OPEN').notNull(),
  resolutionNotes: text('resolution_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
});

// ==========================================
// 6. MODULE C: STANDALONE CUSTOMER SURVEYS, FEEDBACK & WAITLIST ENGINE
// ==========================================
export const validationSurveys = pgTable('validation_surveys', {
  id: uuid('id').defaultRandom().primaryKey(),
  planId: uuid('plan_id')
    .references(() => startupPlans.id, { onDelete: 'cascade' })
    .notNull(),
  publicSlug: text('public_slug').notNull().unique(), // startuppreflight.com/v/[publicSlug]
  title: text('title').notNull(),
  introDescription: text('intro_description'),
  isActive: boolean('is_active').default(true).notNull(), // Auto-disabled if user is suspended
  collectLeadEmails: boolean('collect_lead_emails').default(true).notNull(),
  waitlistIncentiveText: text('waitlist_incentive_text'), // e.g., 'Join the early-bird waitlist for 30% off at launch'
  questionsJsonb: jsonb('questions_jsonb')
    .$type<
      Array<{
        id: string;
        questionText: string;
        type: 'MULTIPLE_CHOICE' | 'MULTI_SELECT' | 'SCALE_1_5' | 'OPEN_TEXT';
        options?: string[];
        allowOther?: boolean;
        scaleMinLabel?: string;
        scaleMaxLabel?: string;
        momTestPassed: boolean;
        momTestFeedback?: string;
        momTestSuggestedRewrite?: string;
      }>
    >()
    .default([])
    .notNull(),
  outreachTemplatesJsonb: jsonb('outreach_templates_jsonb')
    .$type<{
      linkedinDm?: string;
      communityPost?: string;
      whatsappBlurb?: string;
      coldEmailSubject?: string;
      coldEmailBody?: string;
      inPersonPitch?: string;
      customChannelName?: string;
      customChannelMessage?: string;
      qrFlyerHeadline?: string;
      qrFlyerSubtext?: string;
      lastGeneratedAt?: string;
      isPublished?: boolean;
      publishedAt?: string;
    }>()
    .default({}),
  interviewLogsJsonb: jsonb('interview_logs_jsonb')
    .$type<
      Array<{
        id: string;
        intervieweeNameOrRole: string;
        intervieweeEmail?: string;
        date: string;
        channel?:
          | 'ZOOM_VIDEO'
          | 'IN_PERSON_COFFEE'
          | 'PHONE_CALL'
          | 'LINKEDIN_DM_CHAT'
          | 'OTHER';
        otherChannelText?: string;
        painScore1To5?: number;
        commitmentOutcome?:
          | 'ASKED_TO_PILOT_OR_BUY'
          | 'INTRODUCED_PEERS'
          | 'SHARED_DEEP_WORKFLOW_PAIN'
          | 'POLITE_COMPLIMENTS_ONLY'
          | 'NOT_TARGET_PERSONA'
          | 'OTHER';
        otherCommitmentText?: string;
        rawNotes: string;
        keyTakeaway: string;
        verbatimQuote?: string;
        workaroundAndSpend?: string;
        signalBadge?: 'STRONG_SIGNAL' | 'MIXED_SIGNAL' | 'POLITE_FLUFF';
        linkedSurveyId?: string;
        linkedResponseId?: string;
        isSimulated?: boolean;
        createdAt?: string;
      }>
    >()
    .default([]),
  aiInsightsSummaryJsonb: jsonb('ai_insights_summary_jsonb').default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const surveyResponses = pgTable('survey_responses', {
  id: uuid('id').defaultRandom().primaryKey(),
  surveyId: uuid('survey_id')
    .references(() => validationSurveys.id, { onDelete: 'cascade' })
    .notNull(),
  answersJsonb: jsonb('answers_jsonb').notNull(),
  respondentEmail: text('respondent_email'),
  joinedWaitlist: boolean('joined_waitlist').default(false).notNull(),
  source: text('source').default('ORGANIC').notNull(), // 'ORGANIC' | 'POLLFISH_PANEL' | 'BOOST_ORDER' | 'ADMIN_INGEST'
  boostOrderId: text('boost_order_id'), // Link to survey_boost_orders if delivered via boost pack
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
});

// ==========================================
// 6B. SURVEY BOOST ORDERS & CONFIGURABLE PRICING TIERS
// ==========================================
export const surveyBoostPricingTiers = pgTable('survey_boost_pricing_tiers', {
  id: text('id').primaryKey(), // e.g. 'TIER_STARTER_25', 'TIER_ASSESSOR_50', 'TIER_SCALE_100'
  tierName: text('tier_name').notNull(), // 'Starter Pilot Pack', 'Assessor Proof Pack', 'Market Scale Pack'
  responseCount: integer('response_count').notNull(), // 25, 50, 100
  priceEurCents: integer('price_eur_cents').notNull(), // 4900 = €49.00
  priceGbpCents: integer('price_gbp_cents').notNull(), // 4200 = £42.00
  priceUsdCents: integer('price_usd_cents').default(5900).notNull(), // 5900 = $59.00
  turnaroundHours: integer('turnaround_hours').default(48).notNull(), // 24, 48, 72
  targetAudienceType: text('target_audience_type').default('CONSUMER').notNull(), // 'CONSUMER' | 'CONSUMER_TARGETED' | 'B2B_NICHE'
  badgeLabel: text('badge_label'), // 'Most Popular for LEO Grants'
  description: text('description').notNull(),
  featuresJson: jsonb('features_json').$type<string[]>().default([]).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  displayOrder: integer('display_order').default(0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveyBoostOrders = pgTable('survey_boost_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  planId: uuid('plan_id')
    .references(() => startupPlans.id, { onDelete: 'cascade' })
    .notNull(),
  surveyId: uuid('survey_id')
    .references(() => validationSurveys.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tierId: text('tier_id').notNull(),
  tierName: text('tier_name').notNull(),
  targetResponses: integer('target_responses').notNull(),
  deliveredResponses: integer('delivered_responses').default(0).notNull(),
  amountPaidCents: integer('amount_paid_cents').notNull(),
  currency: text('currency').default('EUR').notNull(), // 'EUR', 'GBP', 'USD'
  stripeSessionId: text('stripe_session_id'),
  stripePaymentIntentId: text('stripe_payment_intent_id'),
  status: text('status').default('PENDING_PAYMENT').notNull(), // 'PENDING_PAYMENT' | 'PAID' | 'DISPATCHED_TO_PANEL' | 'PARTIALLY_DELIVERED' | 'COMPLETED' | 'REFUNDED'
  
  // Demographic and Audience Targeting Details
  targetCountryCode: text('target_country_code').default('IE').notNull(), // 'IE' | 'GB' | 'US' | 'ALL'
  targetAudienceType: text('target_audience_type').default('CONSUMER').notNull(), // 'CONSUMER' | 'CONSUMER_TARGETED' | 'B2B_NICHE'
  targetDemographicsJson: jsonb('target_demographics_json').$type<{
    ageRanges?: string[];
    gender?: string;
    employmentStatus?: string[];
    livingStatus?: string[];
    parentalStatus?: string;
    industrySector?: string;
    jobTitle?: string;
    customNotes?: string;
  }>().default({}).notNull(),
  screenerQuestion: text('screener_question'), // e.g. "Have you used an AI accounting tool in the last 12 months?"
  screenerAcceptAnswer: text('screener_accept_answer'), // e.g. "YES"

  // Phase 2: Programmatic Panel Linkage (Pollfish / Prolific)
  panelProvider: text('panel_provider').default('POLLFISH'), // 'POLLFISH' | 'PROLIFIC' | 'CONCIERGE'
  panelSurveyId: text('panel_survey_id'),
  panelStatus: text('panel_status'),
  adminNotes: text('admin_notes'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  dispatchedAt: timestamp('dispatched_at'),
  completedAt: timestamp('completed_at'),
});

// ==========================================
// 7. ADMIN CMS: COUNTRY RULES, GRANTS & AI TELEMETRY
// ==========================================
export const countryRules = pgTable('country_rules', {
  id: uuid('id').defaultRandom().primaryKey(),
  countryCode: text('country_code').notNull().unique(), // 'IE', 'GB', 'US', 'AU', 'CA', 'EU', 'ROW'
  countryName: text('country_name').notNull(),
  defaultCurrency: text('default_currency').notNull(),
  taxName: text('tax_name').notNull(), // 'VAT', 'Sales Tax', 'GST'
  standardTaxRatePercent: numeric('standard_tax_rate_percent').notNull(),
  employerPayrollTaxName: text('employer_payroll_tax_name').notNull(), // 'Employer PRSI', 'Employer NIC', 'FICA'
  employerPayrollTaxPercent: numeric('employer_payroll_tax_percent').notNull(),
  commonEntityTypesJson: jsonb('common_entity_types_json').$type<string[]>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const grantStatusEnum = pgEnum('grant_status', [
  'ACTIVE',
  'PENDING_REVIEW',
  'PAUSED',
  'ARCHIVED',
]);

export const grantsDirectory = pgTable('grants_directory', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(), // For public SEO pages: startuppreflight.com/grants/[slug]
  countryCode: text('country_code').notNull(), // 'IE', 'GB', 'US', 'AU', 'CA', 'EU', 'ALL'
  grantName: text('grant_name').notNull(), // e.g., 'LEO Feasibility Study Grant'
  providerAgency: text('provider_agency').notNull(), // e.g., 'Local Enterprise Office (Ireland)'
  fundingType: text('funding_type').notNull(), // 'GRANT', 'TAX_RELIEF', 'R_AND_D_CREDIT', 'EQUITY_MATCH', 'STARTUP_LOAN', 'VOUCHER'
  
  // Numerical Underwriting Parameters
  currency: text('currency').default('EUR').notNull(),
  maxAmountFormatted: text('max_amount_formatted').notNull(), // e.g., '€15,000 (50% Match / 60% in BMW Region)'
  maxFundingAmount: integer('max_funding_amount'), // 15000
  matchRatePercentage: integer('match_rate_percentage').default(50), // 50
  isRepayable: boolean('is_repayable').default(false).notNull(),
  minEmployees: integer('min_employees').default(0),
  maxEmployees: integer('max_employees').default(10),
  maxTradingMonths: integer('max_trading_months'), // e.g. 18 for Priming, 36 for Start Up Loans
  stageFit: text('stage_fit'), // 'Pre-Trading / Prototype Stage', etc.
  turnaroundLabel: text('turnaround_label'), // '4–6 Weeks Turnaround'
  turnaroundSpeed: text('turnaround_speed'), // 'FAST_2_TO_4_WEEKS', 'STANDARD_6_TO_8_WEEKS', etc.
  leoThreeQuoteEnforced: boolean('leo_three_quote_enforced').default(false),
  compilerTemplateId: text('compiler_template_id'), // 'IE_LEO_OFFICIAL', 'UK_INNOVATE_UK_9Q', etc.

  // Rich AI-Extracted Knowledge Base & SEO Copy
  summary: text('summary'),
  descriptionMarkdown: text('description_markdown'),
  eligibleCosts: jsonb('eligible_costs').$type<string[]>().default([]).notNull(),
  ineligibleCosts: jsonb('ineligible_costs').$type<string[]>().default([]).notNull(),
  applicationRequirements: jsonb('application_requirements').$type<string[]>().default([]).notNull(),
  disqualificationRedFlags: jsonb('disqualification_red_flags').$type<string[]>().default([]).notNull(),
  reimbursementWarning: text('reimbursement_warning').notNull(),
  eligibilityRulesJsonb: jsonb('eligibility_rules_jsonb').default({}).notNull(),
  officialUrl: text('official_url'),
  deadlineDate: timestamp('deadline_date'),

  // Staging, Approval & Scanner Provenance
  status: grantStatusEnum('status').default('ACTIVE').notNull(),
  isActive: boolean('is_active').default(true).notNull(), // Kept for 100% backward compatibility
  confidenceScore: integer('confidence_score'), // 0-100 from AI scanner
  sourceSnippets: jsonb('source_snippets').$type<string[]>().default([]),
  discoveredVia: text('discovered_via').default('SYSTEM_SEED'), // 'SYSTEM_SEED', 'AI_SCANNER', 'ADMIN_PROMPT', 'MANUAL'
  lastVerifiedAt: timestamp('last_verified_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiPrompts = pgTable('ai_prompts', {
  id: uuid('id').defaultRandom().primaryKey(),
  promptKey: text('prompt_key').notNull().unique(), // e.g., 'MOD_A_CONCEPT_CANVAS', 'MOD_C_MOM_TEST_SURVEY'
  moduleCode: moduleCodeEnum('module_code').notNull(),
  modelName: text('model_name').default('gemini-2.5-flash').notNull(),
  systemInstruction: text('system_instruction').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiUsageLogs = pgTable('ai_usage_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  planId: uuid('plan_id').references(() => startupPlans.id, {
    onDelete: 'set null',
  }),
  promptKey: text('prompt_key').notNull(),
  modelUsed: text('model_used').notNull(),
  inputTokens: integer('input_tokens').notNull(),
  outputTokens: integer('output_tokens').notNull(),
  usedByokKey: boolean('used_byok_key').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 7B. EARLY-ACCESS WAITLIST LEADS (Landing Page)
// ==========================================
export const earlyAccessWaitlist = pgTable('early_access_waitlist', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  jurisdictionCode: text('jurisdiction_code').default('IE').notNull(), // 'IE' | 'GB' | 'EU' | 'US' | 'AU_CA' | 'OTHER'
  customJurisdictionText: text('custom_jurisdiction_text'),
  source: text('source').default('LANDING_HERO').notNull(),
  status: text('status').default('PENDING').notNull(), // 'PENDING' | 'INVITED'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 7C. ADMIN SUPPORT & BUG TRACKER (Internal QA + Phase 2 User Support)
// ==========================================
export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').defaultRandom().primaryKey(),
  source: text('source').default('ADMIN_TRACKER').notNull(), // 'ADMIN_TRACKER' | 'FOUNDER_SUPPORT'
  ticketType: text('ticket_type').default('BUG').notNull(), // 'BUG' | 'IMPROVEMENT' | 'AI_PROMPT_TUNING' | 'USER_SUPPORT' | 'OTHER'
  customTypeText: text('custom_type_text'),
  priority: text('priority').default('MEDIUM').notNull(), // 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  status: text('status').default('OPEN').notNull(), // 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'ARCHIVED'
  moduleScope: text('module_scope').default('GLOBAL').notNull(), // 'GLOBAL' | 'LANDING' | 'ADMIN' | 'MOD_A_IDEATION' .. 'MOD_K_BUSINESS_PLAN'
  stepContext: text('step_context'),
  pageUrl: text('page_url'),
  planId: text('plan_id'),
  planTitle: text('plan_title'),
  reporterEmail: text('reporter_email'),
  reporterName: text('reporter_name'),
  userPlanType: text('user_plan_type'),
  deviceInfo: text('device_info'),
  deviceMetadataJson: jsonb('device_metadata_json').$type<Record<string, unknown>>().default({}),
  title: text('title').notNull(),
  description: text('description').notNull(),
  expectedBehavior: text('expected_behavior'),
  adminNotes: text('admin_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// 7D. SYSTEM EMAIL LOGS & AUDIT TRAIL (Resend Transactional Audit)
// ==========================================
export const emailLogs = pgTable('email_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  recipient: text('recipient').notNull(),
  template: text('template').notNull(), // 'WELCOME_FOUNDER' | 'PASSWORD_RESET' | 'VOUCHER_REDEEMED' | 'COFOUNDER_INVITE' | etc.
  subject: text('subject').notNull(),
  status: text('status').default('PENDING').notNull(), // 'PENDING' | 'SENT' | 'DELIVERED' | 'BOUNCED' | 'FAILED' | 'MOCK_DEV'
  resendId: text('resend_id'),
  fromEmail: text('from_email').notNull(),
  replyTo: text('reply_to'),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}),
  errorMessage: text('error_message'),
  openedAt: timestamp('opened_at'),
  deliveredAt: timestamp('delivered_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 7E. PARTNER REFERRAL ENGINE & WARM INTRO CONCIERGE (Module G & Contextual Slots)
// ==========================================
export type WarmIntroQuestionField = {
  id: string;
  label: string;
  placeholder?: string;
  type: 'TEXT' | 'SELECT' | 'CHECKBOX';
  options?: string[];
  required?: boolean;
};

export type PartnerCheckoutAddonField = {
  id: string;
  label: string;
  description: string;
  priceAmount: number;
};

export const partnerOffers = pgTable('partner_offers', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(), // Used by /api/go/[slug] redirect & click tracking
  slotKey: text('slot_key').notNull(), // e.g., 'OPS_STEP_1_INCORPORATION', 'OPS_STEP_2_DOMAIN', etc.
  name: text('name').notNull(),
  logoEmoji: text('logo_emoji').default('⚡').notNull(),
  category: text('category').notNull(),
  headline: text('headline').notNull(),
  perkDescription: text('perk_description').notNull(),
  badgeText: text('badge_text').notNull(),
  promoCode: text('promo_code'), // Optional voucher/promo code for founders to copy
  countryScope: text('country_scope').default('ALL').notNull(), // 'ALL' | 'IE' | 'GB'
  actionType: text('action_type').default('AFFILIATE_LINK').notNull(), // 'AFFILIATE_LINK' | 'WARM_INTRO_MODAL' | 'PAID_STRIPE_CONCIERGE'
  actionLabel: text('action_label').notNull(),
  referralUrl: text('referral_url').notNull(), // Supports {domain}, {planId}, {country} macros
  trustFactor: text('trust_factor').notNull(),
  warmIntroRecipientEmail: text('warm_intro_recipient_email'), // Recipient email for WARM_INTRO_MODAL or PAID_STRIPE_CONCIERGE
  warmIntroQuestionsJson: jsonb('warm_intro_questions_json')
    .$type<WarmIntroQuestionField[]>()
    .default([]),
  checkoutPriceAmount: integer('checkout_price_amount'), // e.g., 150 for €150 flat fee
  checkoutCurrency: text('checkout_currency').default('EUR'), // 'EUR' | 'GBP' | 'USD'
  checkoutAddonsJson: jsonb('checkout_addons_json')
    .$type<PartnerCheckoutAddonField[]>()
    .default([]),
  commissionBountySummary: text('commission_bounty_summary'), // Admin-only deal terms / CPA notes
  partnerContactNotes: text('partner_contact_notes'), // Admin-only account manager contact info
  // 3-Quote Concierge Supplier Attributes:
  isSupplierPartner: boolean('is_supplier_partner').default(false).notNull(), // Active in 3-Quote automated dispatch pool
  supplierCategory: quoteSupplierCategoryEnum('supplier_category'), // 'DEV_AGENCY' | 'NO_CODE_STUDIO' | 'EQUIPMENT_SUPPLIER' | 'BRANDING_DESIGN' | 'OTHER'
  dispatchEmail: text('dispatch_email'), // Direct RFPs recipient email (e.g. quotes@agency.ie)
  monthlyRfpCap: integer('monthly_rfp_cap').default(10).notNull(), // Maximum RFPs per month to prevent agency spam
  rfpsDispatchedThisMonth: integer('rfps_dispatched_this_month').default(0).notNull(),
  lastRfpDispatchedAt: timestamp('last_rfp_dispatched_at'),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const partnerReferralEvents = pgTable('partner_referral_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  partnerId: text('partner_id').notNull(),
  partnerName: text('partner_name').notNull(),
  partnerSlug: text('partner_slug').notNull(),
  slotKey: text('slot_key').notNull(),
  eventType: text('event_type').default('AFFILIATE_CLICK').notNull(), // 'AFFILIATE_CLICK' | 'WARM_INTRO_LEAD'
  planId: text('plan_id'),
  planTitle: text('plan_title'),
  founderName: text('founder_name'),
  founderEmail: text('founder_email'),
  countryCode: text('country_code').default('IE').notNull(),
  selectedDomain: text('selected_domain'),
  destinationUrl: text('destination_url'),
  intakeAnswersJson: jsonb('intake_answers_json')
    .$type<Record<string, string>>()
    .default({}),
  leadStatus: text('lead_status').default('CLICKED').notNull(), // 'CLICKED' | 'INTRO_SENT' | 'PARTNER_CONTACTED' | 'CONVERTED_BOUNTY_DUE' | 'BOUNTY_PAID' | 'ARCHIVED'
  estimatedBountyAmount: text('estimated_bounty_amount'),
  adminNotes: text('admin_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// 7B. 3-QUOTE CONCIERGE (RFP & MAGIC LINK QUOTES)
// ==========================================
export type QuoteRfpWorkPackageItem = {
  id: string;
  name: string;
  description: string;
  targetDays?: number;
};

export type QuoteRfpFounderContact = {
  name: string;
  email: string;
  phone?: string;
  companyName: string;
};

export const quoteRfpRequests = pgTable('quote_rfp_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  planId: uuid('plan_id')
    .references(() => startupPlans.id, { onDelete: 'cascade' })
    .notNull(),
  founderUserId: uuid('founder_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  rfpCategory: quoteSupplierCategoryEnum('rfp_category').notNull(),
  targetCountryCode: text('target_country_code').default('IE').notNull(),
  currency: text('currency').default('EUR').notNull(),
  projectTitle: text('project_title').notNull(),
  budgetRange: text('budget_range').notNull(), // e.g. '€5,000 - €15,000'
  targetDeliveryTimeline: text('target_delivery_timeline').notNull(), // e.g. '3 Months'
  scopeSummary: text('scope_summary').notNull(),
  workPackagesJson: jsonb('work_packages_json')
    .$type<QuoteRfpWorkPackageItem[]>()
    .default([]),
  founderContactInfo: jsonb('founder_contact_info')
    .$type<QuoteRfpFounderContact>()
    .notNull(),
  sourceModule: text('source_module').default('MOD_D_PRODUCT_BUILD').notNull(), // 'MOD_D_PRODUCT_BUILD' | 'MOD_E_OPERATIONS'
  equipmentItemName: text('equipment_item_name'), // Optional item name if triggered from Mod E
  status: quoteRfpStatusEnum('status').default('DISPATCHED').notNull(),
  dispatchedPartnersCount: integer('dispatched_partners_count').default(0).notNull(),
  quotesReceivedCount: integer('quotes_received_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const quotePartnerResponses = pgTable(
  'quote_partner_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    rfpId: uuid('rfp_id')
      .references(() => quoteRfpRequests.id, { onDelete: 'cascade' })
      .notNull(),
    partnerId: uuid('partner_id')
      .references(() => partnerOffers.id, { onDelete: 'cascade' })
      .notNull(),
    magicToken: text('magic_token').notNull().unique(), // Secure nanoid/uuid token for /quotes/submit/[token]
    tokenExpiresAt: timestamp('token_expires_at').notNull(),
    status: quoteResponseStatusEnum('status').default('SENT').notNull(),
    quoteAmountNet: numeric('quote_amount_net', { precision: 12, scale: 2 }),
    quoteCurrency: text('quote_currency').default('EUR').notNull(),
    estimatedWeeks: integer('estimated_weeks'),
    quoteFileUrl: text('quote_file_url'), // S3 / Blob / Data URL to the uploaded quote PDF
    quoteFileName: text('quote_file_name'),
    quoteNotes: text('quote_notes'), // Notes or itemization from agency
    openedAt: timestamp('opened_at'),
    submittedAt: timestamp('submitted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    magicTokenIdx: uniqueIndex('quote_responses_magic_token_idx').on(table.magicToken),
  })
);

// ==========================================
// 7C. COHORT & INSTITUTIONAL INQUIRIES (/cohorts)
// ==========================================
export const cohortInquiries = pgTable('cohort_inquiries', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  organizationName: text('organization_name').notNull(),
  organizationType: text('organization_type').notNull(), // 'UNIVERSITY' | 'LEO_GROWTH_HUB' | 'ACCELERATOR' | 'VENTURE_STUDIO' | 'COWORKING' | 'OTHER'
  cohortSize: text('cohort_size').notNull(), // '10_25' | '25_50' | '50_100' | '100_PLUS'
  regionalFocus: text('regional_focus').default('IE_UK').notNull(), // 'IE' | 'UK' | 'IE_UK' | 'GLOBAL'
  targetStartDate: text('target_start_date'),
  goalsJson: jsonb('goals_json').$type<string[]>().default([]),
  notes: text('notes'),
  status: text('status').default('NEW').notNull(), // 'NEW' | 'CONTACTED' | 'DEMO_BOOKED' | 'CONVERTED' | 'ARCHIVED'
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// 7D. SYSTEM SETTINGS & PLATFORM CONFIG
// ==========================================
export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(), // e.g. 'ADMIN_NOTIFICATION_SETTINGS'
  valueJson: jsonb('value_json')
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// 7E. MULTIPLAYER BUSINESS MODEL CANVAS SANDBOX (AIR-GAPPED REFERENCE BOARDS)
// ==========================================
export type BmcBlockKey =
  | 'partners'
  | 'activities'
  | 'resources'
  | 'value'
  | 'relationships'
  | 'channels'
  | 'segments'
  | 'costs'
  | 'revenue';

export type BmcStickyColourKey =
  | 'canary'
  | 'mint'
  | 'sky'
  | 'coral'
  | 'peach'
  | 'teal'
  | 'sand'
  | 'lime'
  | 'mentor';

export interface BmcSynthesizedBrief {
  conceptSummary: string;
  consensusBets: Array<{
    blockKey: BmcBlockKey;
    blockTitle: string;
    text: string;
    authorName: string;
    votesCount: number;
  }>;
  competingDebates: string[];
  blindSpots: string[];
  synthesizedFromNotesCount: number;
  engineMode: 'gemini-2.5-flash' | 'smart-synthesizer';
  synthesizedAtIso: string;
}

export const bmcBoards = pgTable(
  'bmc_boards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => startupPlans.id, { onDelete: 'cascade' })
      .notNull(),
    ownerUserId: uuid('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    shareToken: text('share_token').notNull().unique(),
    isLocked: boolean('is_locked').default(false).notNull(),
    summaryJson: jsonb('summary_json').$type<BmcSynthesizedBrief | null>().default(null),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    shareTokenIdx: uniqueIndex('bmc_boards_share_token_idx').on(table.shareToken),
  })
);

export const bmcParticipants = pgTable('bmc_participants', {
  id: uuid('id').defaultRandom().primaryKey(),
  boardId: uuid('board_id')
    .references(() => bmcBoards.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  displayName: text('display_name').notNull(),
  colourKey: text('colour_key').$type<BmcStickyColourKey>().notNull(),
  isOwner: boolean('is_owner').default(false).notNull(),
  isMentor: boolean('is_mentor').default(false).notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bmcStickyNotes = pgTable('bmc_sticky_notes', {
  id: uuid('id').defaultRandom().primaryKey(),
  boardId: uuid('board_id')
    .references(() => bmcBoards.id, { onDelete: 'cascade' })
    .notNull(),
  participantId: uuid('participant_id').references(() => bmcParticipants.id, {
    onDelete: 'set null',
  }),
  authorName: text('author_name').notNull(),
  colourKey: text('colour_key').$type<BmcStickyColourKey>().notNull(),
  isMentorNote: boolean('is_mentor_note').default(false).notNull(),
  isAddressed: boolean('is_addressed').default(false).notNull(),
  blockKey: text('block_key').$type<BmcBlockKey>().notNull(),
  content: text('content').notNull(),
  votesCount: integer('votes_count').default(0).notNull(),
  voterParticipantIdsJson: jsonb('voter_participant_ids_json')
    .$type<string[]>()
    .default([])
    .notNull(),
  downvotesCount: integer('downvotes_count').default(0).notNull(),
  downvoterParticipantIdsJson: jsonb('downvoter_participant_ids_json')
    .$type<string[]>()
    .default([])
    .notNull(),
  version: integer('version').default(1).notNull(),
  tiltAngle: integer('tilt_angle').default(0).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// 7F. MULTIPLAYER IDEA SHOOTOUT SANDBOX (BLIND SCORING & LEADERBOARD)
// ==========================================
export type ShootoutPhase = 'BLIND' | 'REVEALED';

export const shootoutBoards = pgTable(
  'shootout_boards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => startupPlans.id, { onDelete: 'cascade' })
      .notNull(),
    ownerUserId: uuid('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    shareToken: text('share_token').notNull().unique(),
    phase: text('phase').$type<ShootoutPhase>().default('BLIND').notNull(),
    isLocked: boolean('is_locked').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    shareTokenIdx: uniqueIndex('shootout_boards_share_token_idx').on(
      table.shareToken
    ),
  })
);

export const shootoutParticipants = pgTable('shootout_participants', {
  id: uuid('id').defaultRandom().primaryKey(),
  boardId: uuid('board_id')
    .references(() => shootoutBoards.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  displayName: text('display_name').notNull(),
  colourKey: text('colour_key').$type<BmcStickyColourKey>().notNull(),
  isOwner: boolean('is_owner').default(false).notNull(),
  isMentor: boolean('is_mentor').default(false).notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shootoutIdeas = pgTable('shootout_ideas', {
  id: uuid('id').defaultRandom().primaryKey(),
  boardId: uuid('board_id')
    .references(() => shootoutBoards.id, { onDelete: 'cascade' })
    .notNull(),
  participantId: uuid('participant_id').references(
    () => shootoutParticipants.id,
    { onDelete: 'set null' }
  ),
  pitcherName: text('pitcher_name').notNull(),
  pitcherColourKey: text('pitcher_colour_key')
    .$type<BmcStickyColourKey>()
    .notNull(),
  title: text('title').notNull(),
  pitchText: text('pitch_text').notNull(),
  mentorNote: text('mentor_note'),
  mentorAuthorName: text('mentor_author_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const shootoutScores = pgTable(
  'shootout_scores',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    boardId: uuid('board_id')
      .references(() => shootoutBoards.id, { onDelete: 'cascade' })
      .notNull(),
    ideaId: uuid('idea_id')
      .references(() => shootoutIdeas.id, { onDelete: 'cascade' })
      .notNull(),
    participantId: uuid('participant_id')
      .references(() => shootoutParticipants.id, { onDelete: 'cascade' })
      .notNull(),
    painScore: integer('pain_score').notNull(),
    accessScore: integer('access_score').notNull(),
    speedScore: integer('speed_score').notNull(),
    excitementScore: integer('excitement_score').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    ideaParticipantIdx: uniqueIndex('shootout_scores_idea_participant_idx').on(
      table.ideaId,
      table.participantId
    ),
  })
);

// ==========================================
// 8. DRIZZLE RELATIONS
// ==========================================
export const tenantsRelations = relations(tenants, ({ many }) => ({
  cohorts: many(cohorts),
  users: many(users),
  startupPlans: many(startupPlans),
}));

export const cohortsRelations = relations(cohorts, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [cohorts.tenantId],
    references: [tenants.id],
  }),
  users: many(users),
  startupPlans: many(startupPlans),
  staff: many(cohortStaff),
}));

export const cohortStaffRelations = relations(cohortStaff, ({ one }) => ({
  cohort: one(cohorts, {
    fields: [cohortStaff.cohortId],
    references: [cohorts.id],
  }),
  user: one(users, {
    fields: [cohortStaff.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [users.tenantId],
    references: [tenants.id],
  }),
  cohort: one(cohorts, {
    fields: [users.cohortId],
    references: [cohorts.id],
  }),
  entitlement: one(userEntitlements, {
    fields: [users.id],
    references: [userEntitlements.userId],
  }),
  ownedPlans: many(startupPlans),
  collaborations: many(planCollaborators),
  redeemedVouchers: many(vouchers),
  aiUsageLogs: many(aiUsageLogs),
}));

export const userEntitlementsRelations = relations(
  userEntitlements,
  ({ one }) => ({
    user: one(users, {
      fields: [userEntitlements.userId],
      references: [users.id],
    }),
  })
);

export const vouchersRelations = relations(vouchers, ({ one }) => ({
  redeemedByUser: one(users, {
    fields: [vouchers.redeemedByUserId],
    references: [users.id],
  }),
}));

export const startupPlansRelations = relations(
  startupPlans,
  ({ one, many }) => ({
    owner: one(users, {
      fields: [startupPlans.ownerUserId],
      references: [users.id],
    }),
    tenant: one(tenants, {
      fields: [startupPlans.tenantId],
      references: [tenants.id],
    }),
    cohort: one(cohorts, {
      fields: [startupPlans.cohortId],
      references: [cohorts.id],
    }),
    collaborators: many(planCollaborators),
    modulesData: many(planModulesData),
    openQuestions: many(openQuestionsParkingLot),
    validationSurveys: many(validationSurveys),
    quoteRfps: many(quoteRfpRequests),
  })
);

export const planCollaboratorsRelations = relations(
  planCollaborators,
  ({ one }) => ({
    plan: one(startupPlans, {
      fields: [planCollaborators.planId],
      references: [startupPlans.id],
    }),
    user: one(users, {
      fields: [planCollaborators.userId],
      references: [users.id],
    }),
  })
);

export const planModulesDataRelations = relations(
  planModulesData,
  ({ one }) => ({
    plan: one(startupPlans, {
      fields: [planModulesData.planId],
      references: [startupPlans.id],
    }),
  })
);

export const openQuestionsParkingLotRelations = relations(
  openQuestionsParkingLot,
  ({ one }) => ({
    plan: one(startupPlans, {
      fields: [openQuestionsParkingLot.planId],
      references: [startupPlans.id],
    }),
  })
);

export const validationSurveysRelations = relations(
  validationSurveys,
  ({ one, many }) => ({
    plan: one(startupPlans, {
      fields: [validationSurveys.planId],
      references: [startupPlans.id],
    }),
    responses: many(surveyResponses),
  })
);

export const surveyResponsesRelations = relations(
  surveyResponses,
  ({ one }) => ({
    survey: one(validationSurveys, {
      fields: [surveyResponses.surveyId],
      references: [validationSurveys.id],
    }),
  })
);

export const surveyBoostOrdersRelations = relations(
  surveyBoostOrders,
  ({ one }) => ({
    plan: one(startupPlans, {
      fields: [surveyBoostOrders.planId],
      references: [startupPlans.id],
    }),
    survey: one(validationSurveys, {
      fields: [surveyBoostOrders.surveyId],
      references: [validationSurveys.id],
    }),
    user: one(users, {
      fields: [surveyBoostOrders.userId],
      references: [users.id],
    }),
  })
);

export const quoteRfpRequestsRelations = relations(
  quoteRfpRequests,
  ({ one, many }) => ({
    plan: one(startupPlans, {
      fields: [quoteRfpRequests.planId],
      references: [startupPlans.id],
    }),
    founder: one(users, {
      fields: [quoteRfpRequests.founderUserId],
      references: [users.id],
    }),
    partnerResponses: many(quotePartnerResponses),
  })
);

export const quotePartnerResponsesRelations = relations(
  quotePartnerResponses,
  ({ one }) => ({
    rfp: one(quoteRfpRequests, {
      fields: [quotePartnerResponses.rfpId],
      references: [quoteRfpRequests.id],
    }),
    partner: one(partnerOffers, {
      fields: [quotePartnerResponses.partnerId],
      references: [partnerOffers.id],
    }),
  })
);

export const bmcBoardsRelations = relations(bmcBoards, ({ one, many }) => ({
  plan: one(startupPlans, {
    fields: [bmcBoards.planId],
    references: [startupPlans.id],
  }),
  owner: one(users, {
    fields: [bmcBoards.ownerUserId],
    references: [users.id],
  }),
  participants: many(bmcParticipants),
  stickyNotes: many(bmcStickyNotes),
}));

export const bmcParticipantsRelations = relations(
  bmcParticipants,
  ({ one, many }) => ({
    board: one(bmcBoards, {
      fields: [bmcParticipants.boardId],
      references: [bmcBoards.id],
    }),
    user: one(users, {
      fields: [bmcParticipants.userId],
      references: [users.id],
    }),
    stickyNotes: many(bmcStickyNotes),
  })
);

export const bmcStickyNotesRelations = relations(bmcStickyNotes, ({ one }) => ({
  board: one(bmcBoards, {
    fields: [bmcStickyNotes.boardId],
    references: [bmcBoards.id],
  }),
  participant: one(bmcParticipants, {
    fields: [bmcStickyNotes.participantId],
    references: [bmcParticipants.id],
  }),
}));
