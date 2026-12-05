'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Copy,
  Factory,
  Home,
  Laptop,
  MessageSquare,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatPlanCurrency,
  getCountryRulePack,
  type SupportedCountryCode,
} from '@/lib/localization';
import { extractModuleDCosts } from '@/lib/finance/cross-module-normalizer';
import { getBusinessModelProfile } from '@/lib/business-model/archetype';
import type {
  ActiveStartupPlan,
  ComplianceChecklistItem,
  ComplianceItemStatusType,
  DataPrivacyPostureType,
  EquipmentAssetCategoryType,
  EquipmentAssetItem,
  EquipmentFundingSourceType,
  InsuranceCoverageBundleType,
  OperationalCapacityConstraintType,
  OperationsBlindSpotAuditStep6Data,
  OperationsBlindSpotItem,
  OperationsBlueprintStep1Data,
  OperationsFulfillmentModeType,
  OperationsReadinessConfidenceType,
  OrderLifecycleStageItem,
  OrderTurnaroundSlaType,
  PermitsComplianceAndInsuranceStep5Data,
  PremisesAndEquipmentStep2Data,
  PremisesComplianceStatusType,
  PremisesSetupModeType,
  ProductTrackType,
  ProjectRiskCategoryType,
  ProjectRiskRegisterItem,
  QcCheckpointItem,
  QcGateTimingType,
  RegulatorySectorPostureType,
  ResidualRiskRatingType,
  ReturnsAndWarrantyPolicyType,
  RiskRegisterStep3Data,
  SupplierRedundancyPostureType,
  SupportOperatingModelType,
  SupportResponseSlaType,
  SupportReturnsAndQcStep4Data,
} from '@/lib/auth/session-store';
import {
  BlindSpotTriageDeck,
  FocusCards,
  FocusHeading,
  FocusHelpChips,
  FocusPills,
  FocusRing,
  FocusSlider,
  FocusSplitLayout,
  useFocusQuestionIndex,
  type BlindSpotTriageDecision,
  type FocusBlindSpotCard,
} from './focus-primitives';

/* =========================================================
   HELPERS & CONSTANTS
   ========================================================= */

const LEO_MOBILE_LAPTOP_REGEX =
  /laptop|macbook|ipad|iphone|smartphone|mobile phone|tablet|thinkpad|surface pro|vehicle|van|car/i;

function isMobileOrLaptopAsset(name: string, cat?: string): boolean {
  return (
    cat === 'IT_LAPTOP_MOBILE_DEVICE' ||
    LEO_MOBILE_LAPTOP_REGEX.test(name || '')
  );
}

const MANDATORY_RISK_CATEGORIES: Array<{
  key: ProjectRiskCategoryType;
  label: string;
}> = [
  { key: 'TECHNICAL_PRODUCTION', label: 'Technical / Production' },
  { key: 'COMMERCIAL_MARKET', label: 'Commercial / Market' },
  { key: 'FINANCIAL_SUPPLY_CHAIN', label: 'Financial / Supply Chain' },
  { key: 'MANAGERIAL_REGULATORY', label: 'Managerial / Regulatory' },
];

function normalizeComplianceItem(
  raw: ComplianceChecklistItem & { title?: string; notes?: string },
  idx: number
): ComplianceChecklistItem {
  return {
    ...raw,
    id: raw.id || `cmp-${idx + 1}`,
    category: raw.category || 'CORPORATE_TAX_GRANT_CLEARANCE',
    requirementTitle:
      raw.requirementTitle?.trim() ||
      raw.title?.trim() ||
      `Compliance requirement ${idx + 1}`,
    regulatoryBody:
      raw.regulatoryBody?.trim() ||
      raw.issuingAuthority?.trim() ||
      raw.notes?.trim() ||
      '',
    status: raw.status || 'PLANNED_BEFORE_LAUNCH',
    evidenceOrReferenceNote:
      raw.evidenceOrReferenceNote?.trim() || raw.notes?.trim() || '',
    estimatedAnnualCost: Number(raw.estimatedAnnualCost) || 0,
  };
}

const QC_TIMING_LABELS: Record<QcGateTimingType, string> = {
  INCOMING_MATERIAL_OR_DATA_CHECK: 'Before starting',
  IN_PROCESS_BUILD_OR_CODE_REVIEW: 'During build',
  PRE_DISPATCH_FINAL_INSPECTION: 'Before delivery',
  POST_DELIVERY_CUSTOMER_CHECKIN: 'After delivery',
  OTHER: 'Other',
};

export interface FocusModuleEViewProps {
  plan: ActiveStartupPlan;
  selectedCountry: SupportedCountryCode;
  isVaultReadonly: boolean;
  stepIndex: number; // 0 Order flow | 1 Space & gear | 2 Risks | 3 Quality & support | 4 Compliance | 5 Blind spots | 6 Brief
  onStepChange: (idx: number) => void;

  onSaveStep1Blueprint: (
    data: OperationsBlueprintStep1Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep2PremisesEquipment: (
    data: PremisesAndEquipmentStep2Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep3RiskRegister: (
    data: RiskRegisterStep3Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep4SupportReturnsQc: (
    data: SupportReturnsAndQcStep4Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep5PermitsInsurance: (
    data: PermitsComplianceAndInsuranceStep5Data,
    progress?: number
  ) => Promise<void> | void;
  onSaveStep6BlindSpotAudit: (
    data: OperationsBlindSpotAuditStep6Data,
    progress?: number
  ) => Promise<void> | void;

  onGenerateAiBlueprint: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentFulfillmentMode?: OperationsFulfillmentModeType | '';
    currentTurnaroundSla?: OrderTurnaroundSlaType | '';
    currentCapacityConstraint?: OperationalCapacityConstraintType | '';
    currentWeeklyOpsHours?: number;
    currentStages?: OrderLifecycleStageItem[];
    mode?: 'POPULATE_STAGES_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    fulfillmentMode: OperationsFulfillmentModeType;
    turnaroundSla: OrderTurnaroundSlaType;
    capacityConstraint: OperationalCapacityConstraintType;
    weeklyOpsHoursAllocated?: number;
    orderLifecycleStages: OrderLifecycleStageItem[];
    endToEndFulfillmentNarrative: string;
    scalingAndBottleneckDeRiskingNarrative: string;
  }>;

  onGenerateAiPremisesEquipment: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentPremisesSetupMode?: PremisesSetupModeType | '';
    currentPremisesLocationSummary?: string;
    currentMonthlyPremisesCost?: number;
    currentPremisesComplianceStatus?: PremisesComplianceStatusType | '';
    currentEquipmentItems?: EquipmentAssetItem[];
    mode?: 'POPULATE_ASSETS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    premisesSetupMode: PremisesSetupModeType;
    premisesLocationSummary: string;
    monthlyPremisesAndUtilitiesCost: number;
    premisesComplianceStatus: PremisesComplianceStatusType;
    equipmentItems: EquipmentAssetItem[];
    premisesAndLocationJustificationNarrative: string;
    equipmentRoiAndGrantComplianceNarrative: string;
  }>;

  onGenerateAiRiskRegister: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentSupplierRedundancyPosture?: SupplierRedundancyPostureType | '';
    currentLeadTimeBufferDays?: number;
    currentPrimarySuppliersSummary?: string;
    currentBackupSuppliersSummary?: string;
    currentRiskItems?: ProjectRiskRegisterItem[];
    mode?: 'POPULATE_RISKS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    supplierRedundancyPosture: SupplierRedundancyPostureType;
    leadTimeBufferDays: number;
    primarySuppliersSummary: string;
    backupSuppliersSummary: string;
    riskItems: ProjectRiskRegisterItem[];
    supplyChainResilienceNarrative: string;
    riskManagementGovernanceNarrative: string;
  }>;

  onGenerateAiSupportReturnsQc: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentSupportOperatingModel?: SupportOperatingModelType | '';
    currentSupportResponseSla?: SupportResponseSlaType | '';
    currentReturnsAndWarrantyPolicy?: ReturnsAndWarrantyPolicyType | '';
    currentEstimatedReturnRatePercent?: number;
    currentCostPerReturnIncident?: number;
    currentWarrantyDurationMonths?: number;
    currentQcCheckpoints?: QcCheckpointItem[];
    mode?: 'POPULATE_QC_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    supportOperatingModel: SupportOperatingModelType;
    supportResponseSla: SupportResponseSlaType;
    returnsAndWarrantyPolicy: ReturnsAndWarrantyPolicyType;
    estimatedReturnOrRefundRatePercent: number;
    costPerReturnOrRemakeIncident: number;
    warrantyDurationMonths: number;
    qcCheckpoints: QcCheckpointItem[];
    qualityControlAndStandardsNarrative: string;
    customerSupportAndReturnsNarrative: string;
  }>;

  onGenerateAiPermitsInsurance: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    currentRegulatorySectorPosture?: RegulatorySectorPostureType | '';
    currentDataPrivacyPosture?: DataPrivacyPostureType | '';
    currentInsuranceCoverageBundle?: InsuranceCoverageBundleType | '';
    currentEstimatedAnnualInsurancePremium?: number;
    currentSelectedInsuranceProviderName?: string;
    currentComplianceItems?: ComplianceChecklistItem[];
    mode?: 'POPULATE_COMPLIANCE_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    regulatorySectorPosture: RegulatorySectorPostureType;
    dataPrivacyPosture: DataPrivacyPostureType;
    insuranceCoverageBundle: InsuranceCoverageBundleType;
    estimatedAnnualInsurancePremium: number;
    selectedInsuranceProviderName: string;
    complianceItems: ComplianceChecklistItem[];
    regulatoryAndComplianceNarrative: string;
    insuranceAndLiabilityGovernanceNarrative: string;
  }>;

  onGenerateAiBlindSpotAudit: (params: {
    selectedTrack: ProductTrackType;
    otherProductTrackText?: string;
    fulfillmentMode?: OperationsFulfillmentModeType | '';
    activeMinutesPerOrder?: number;
    directVariableCostPerOrder?: number;
    maxOrdersPerWeekCeiling?: number;
    premisesSetupMode?: PremisesSetupModeType | '';
    monthlyPremisesOverheadCost?: number;
    totalEquipmentCapexExVat?: number;
    supplierRedundancyPosture?: SupplierRedundancyPostureType | '';
    estimatedReturnRatePercent?: number;
    expectedReturnBufferPerOrder?: number;
    estimatedAnnualInsurancePremium?: number;
    selectedInsuranceProviderName?: string;
    currentReadinessConfidence?: OperationsReadinessConfidenceType | '';
    currentBlindSpots?: OperationsBlindSpotItem[];
    mode?: 'POPULATE_BLIND_SPOTS_AND_NARRATIVES' | 'NARRATIVES_ONLY';
  }) => Promise<{
    allowed: boolean;
    reason?: string;
    readinessConfidence: OperationsReadinessConfidenceType;
    blindSpots: OperationsBlindSpotItem[];
    executiveOperationsSummaryNarrative: string;
    operationsToFinanceAndTeamHandshakeNarrative: string;
  }>;

  onParkOpenQuestion: (text: string) => Promise<void>;
  onContinueToPricing: () => void;
}

export function FocusModuleEView({
  plan,
  selectedCountry,
  isVaultReadonly,
  stepIndex,
  onStepChange,
  onSaveStep1Blueprint,
  onSaveStep2PremisesEquipment,
  onSaveStep3RiskRegister,
  onSaveStep4SupportReturnsQc,
  onSaveStep5PermitsInsurance,
  onSaveStep6BlindSpotAudit,
  onGenerateAiRiskRegister,
  onGenerateAiSupportReturnsQc,
  onGenerateAiPermitsInsurance,
  onGenerateAiBlindSpotAudit,
  onParkOpenQuestion,
  onContinueToPricing,
}: FocusModuleEViewProps) {
  const countryPack = getCountryRulePack(selectedCountry);
  const currency = plan.baseCurrency || countryPack.defaultCurrency;
  const currencySym =
    currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';

  // ONE-QUESTION-AT-A-TIME PAGER (Exact same hook as Market / Module B)
  const [qIndex, setQIndex] = useFocusQuestionIndex(stepIndex);
  const [isSaving, setIsSaving] = useState(false);

  const selectedTrack: ProductTrackType =
    (plan.moduleDData?.productVehicle?.productTrack as ProductTrackType) ||
    'SAAS_SOFTWARE_APP';
  const otherProductTrackText =
    plan.moduleDData?.productVehicle?.otherProductTrackText || '';

  const productCosts = useMemo(
    () => extractModuleDCosts(plan.moduleDData),
    [plan.moduleDData]
  );

  // PULL REAL TEAM MEMBERS & PLANNED HIRES FROM MODULE F (TEAM)
  const teamMembersFromF = useMemo(
    () => plan.moduleFData?.promoterProfiles?.teamMembers || [],
    [plan.moduleFData?.promoterProfiles?.teamMembers]
  );
  const plannedHiresFromF = useMemo(
    () => plan.moduleFData?.step5HiringPlanData?.roles || [],
    [plan.moduleFData?.step5HiringPlanData?.roles]
  );
  const plannedPayeHiresCount = useMemo(
    () =>
      plannedHiresFromF.filter(
        (r) =>
          r.employmentMode !== 'CONTRACTOR_RETAINER' &&
          r.compensationModel !== 'PURE_SWEAT_EQUITY' &&
          r.compensationModel !== 'ADVISORY_EQUITY'
      ).length,
    [plannedHiresFromF]
  );

  const ownerDropdownOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [];
    teamMembersFromF.forEach((m, idx) => {
      const nm = m.fullName?.trim() || `Founder ${idx + 1}`;
      opts.push({
        value: nm,
        label: `${nm} (${m.jobTitle || 'Founder'})`,
      });
    });
    plannedHiresFromF.forEach((r) => {
      if (r.title?.trim()) {
        opts.push({
          value: `Planned Hire: ${r.title.trim()}`,
          label: `Planned Hire: ${r.title.trim()} (Y${r.yearScheduled} ${r.targetQuarter})`,
        });
      }
    });
    if (opts.length === 0) {
      opts.push({ value: 'Founder', label: 'Founder' });
    }
    opts.push(
      { value: 'Automated system', label: 'Automated system / cloud' },
      { value: 'External 3PL / supplier', label: 'External 3PL / supplier' },
      { value: 'Other', label: 'Other' }
    );
    return opts;
  }, [teamMembersFromF, plannedHiresFromF]);

  const primaryFounderLabel =
    teamMembersFromF[0]?.fullName?.trim() || 'Founder';

  /* =========================================================
     UPSTREAM ORDER CHANNELS & TIERS (FROM PRICING + PRODUCT)
     ========================================================= */
  const upstreamOrderContext = useMemo(() => {
    const pricingTiers = (
      plan.moduleHData?.step2PricingTiers?.tiers || []
    ).filter((t) => Boolean(t.name?.trim()));

    const chPrimary = plan.moduleDData?.channelMatrix?.primaryChannel || '';
    const chSecondary =
      plan.moduleDData?.channelMatrix?.secondaryChannels || [];
    const delModel =
      plan.moduleDData?.channelMatrix?.deliveryFulfillmentModel || '';

    const formatChannelCode = (code: string): string => {
      if (!code) return '';
      if (/DIRECT_WEB|STRIPE|SHOPIFY/i.test(code)) return 'Online orders';
      if (/MARKETPLACE|AMAZON|ETSY|APP_STORE|LTD_LAUNCH/i.test(code))
        return 'Marketplace';
      if (/COHORT|INSTITUTIONAL|B2B_INVOICE|PARTNER/i.test(code))
        return 'Cohorts / B2B';
      return code
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/^\w/, (c) => c.toUpperCase());
    };

    const buildStages = (): OrderLifecycleStageItem[] => {
      if (pricingTiers.length > 0) {
        return pricingTiers.map((tier, idx) => {
          const chLabel = tier.salesChannelLabel?.trim() || 'Online';
          const isManualHeavy = /cohort|b2b|invoice|enterprise|agency|concierge/i.test(
            `${tier.name} ${chLabel}`
          );
          return {
            id: `st-tier-${tier.id || idx + 1}`,
            stageNumber: idx + 1,
            stageTitle: `${idx + 1}. ${tier.name.trim()} (${chLabel})`,
            ownerType: isManualHeavy ? 'FOUNDER_MAKER' : 'AUTOMATED_SYSTEM',
            otherOwnerTypeText: isManualHeavy
              ? primaryFounderLabel
              : 'Automated system',
            whatHappensStepByStep: `Fulfill ${tier.name.trim()} order via ${chLabel}.`,
            toolsEquipmentOrSupplier: chLabel,
            activeMinutesPerOrder: isManualHeavy ? 45 : 0,
            directVariableCostPerOrder: isManualHeavy ? 5 : 1.5,
          };
        });
      }

      const rawLabels = [
        formatChannelCode(chPrimary),
        ...chSecondary.map(formatChannelCode),
        /COHORT/i.test(delModel) ? 'Cohorts' : '',
      ].filter(Boolean);
      const uniqueLabels = Array.from(new Set(rawLabels));

      if (uniqueLabels.length > 0) {
        return uniqueLabels.map((lbl, idx) => {
          const isManualHeavy = /cohort|b2b/i.test(lbl);
          return {
            id: `st-ch-${idx + 1}`,
            stageNumber: idx + 1,
            stageTitle: `${idx + 1}. ${lbl}`,
            ownerType: isManualHeavy ? 'FOUNDER_MAKER' : 'AUTOMATED_SYSTEM',
            otherOwnerTypeText: isManualHeavy
              ? primaryFounderLabel
              : 'Automated system',
            whatHappensStepByStep: `Receive and fulfill customer order via ${lbl}.`,
            toolsEquipmentOrSupplier: lbl,
            activeMinutesPerOrder: isManualHeavy ? 45 : 5,
            directVariableCostPerOrder: isManualHeavy ? 5 : 1.5,
          };
        });
      }

      return [
        {
          id: 'st-1',
          stageNumber: 1,
          stageTitle: '1. Online orders',
          ownerType: 'AUTOMATED_SYSTEM',
          otherOwnerTypeText: 'Automated system',
          whatHappensStepByStep: 'Receive payment and fulfill online order.',
          toolsEquipmentOrSupplier: 'Website checkout',
          activeMinutesPerOrder: 0,
          directVariableCostPerOrder: 1.5,
        },
        {
          id: 'st-2',
          stageNumber: 2,
          stageTitle: '2. Customer onboarding & support',
          ownerType: 'FOUNDER_MAKER',
          otherOwnerTypeText: primaryFounderLabel,
          whatHappensStepByStep: 'Onboard customer and verify delivery.',
          toolsEquipmentOrSupplier: 'Onboarding checklist',
          activeMinutesPerOrder: 20,
          directVariableCostPerOrder: 2,
        },
      ];
    };

    const summaryLabels =
      pricingTiers.length > 0
        ? pricingTiers.map((t) => t.name.trim())
        : Array.from(
            new Set(
              [
                formatChannelCode(chPrimary),
                ...chSecondary.map(formatChannelCode),
                /COHORT/i.test(delModel) ? 'Cohorts' : '',
              ].filter(Boolean)
            )
          );

    return {
      sourceLabel: pricingTiers.length > 0 ? 'From Pricing' : 'From Product',
      hasUpstream: summaryLabels.length > 0,
      summaryText: summaryLabels.join(' · '),
      buildStages,
    };
  }, [
    plan.moduleHData?.step2PricingTiers?.tiers,
    plan.moduleDData?.channelMatrix?.primaryChannel,
    plan.moduleDData?.channelMatrix?.secondaryChannels,
    plan.moduleDData?.channelMatrix?.deliveryFulfillmentModel,
    primaryFounderLabel,
  ]);

  /* =========================================================
     STEP 0 STATE: ORDER FLOW
     ========================================================= */
  const isPhysicalOpsTrack =
    selectedTrack === 'PHYSICAL_PRODUCT_ECOM' ||
    selectedTrack === 'HYBRID_HARDWARE_SOFTWARE' ||
    /e-commerce|physical|food|drink|craft|hardware|manufactur/i.test(
      plan.industryCategory || ''
    );

  const savedS1 = plan.moduleEData?.operationsBlueprint;
  const [fulfillmentMode, setFulfillmentMode] =
    useState<OperationsFulfillmentModeType>(
      (savedS1?.fulfillmentMode as OperationsFulfillmentModeType) ||
        (isPhysicalOpsTrack
          ? 'IN_HOUSE_WORKSHOP_BATCH'
          : 'HYBRID_AUTOMATED_PLUS_HUMAN')
    );
  const [otherFulfillmentModeText, setOtherFulfillmentModeText] = useState(
    savedS1?.otherFulfillmentModeText || ''
  );
  const [turnaroundSla, setTurnaroundSla] = useState<OrderTurnaroundSlaType>(
    (savedS1?.turnaroundSla as OrderTurnaroundSlaType) ||
      (isPhysicalOpsTrack
        ? 'STANDARD_CRAFT_CYCLE_3_7_DAYS'
        : 'SAME_OR_NEXT_DAY_24_48H')
  );
  const [otherTurnaroundSlaText, setOtherTurnaroundSlaText] = useState(
    savedS1?.otherTurnaroundSlaText || ''
  );
  const [capacityConstraint, setCapacityConstraint] =
    useState<OperationalCapacityConstraintType>(
      (savedS1?.capacityConstraint as OperationalCapacityConstraintType) ||
        'FOUNDER_MANUAL_HOURS'
    );
  const [otherCapacityConstraintText, setOtherCapacityConstraintText] =
    useState(savedS1?.otherCapacityConstraintText || '');
  const [weeklyOpsHours, setWeeklyOpsHours] = useState<number>(
    savedS1?.weeklyOpsHoursAllocated ?? 25
  );
  const [stages, setStages] = useState<OrderLifecycleStageItem[]>(() => {
    if (savedS1?.orderLifecycleStages?.length) {
      return savedS1.orderLifecycleStages;
    }
    return upstreamOrderContext.buildStages();
  });
  const [fulfillmentNarrative, setFulfillmentNarrative] = useState(
    savedS1?.endToEndFulfillmentNarrative || ''
  );
  const [scalingNarrative] = useState(
    savedS1?.scalingAndBottleneckDeRiskingNarrative || ''
  );

  /* =========================================================
     STEP 1 STATE: SPACE & GEAR
     ========================================================= */
  const savedS2 = plan.moduleEData?.premisesAndEquipment;
  const [premisesMode, setPremisesMode] = useState<PremisesSetupModeType>(
    (savedS2?.premisesSetupMode as PremisesSetupModeType) ||
      (isPhysicalOpsTrack
        ? 'HOME_GARAGE_GARDEN_WORKSHOP'
        : 'REMOTE_CLOUD_HOME_OFFICE')
  );
  const [otherPremisesModeText, setOtherPremisesModeText] = useState(
    savedS2?.otherPremisesSetupModeText || ''
  );
  const [premisesLocation, setPremisesLocation] = useState(
    savedS2?.premisesLocationSummary || ''
  );
  const [monthlyPremisesCost, setMonthlyPremisesCost] = useState<number>(
    savedS2?.monthlyPremisesAndUtilitiesCost ?? 0
  );
  const [premisesZoning] = useState<PremisesComplianceStatusType | ''>(
    savedS2?.premisesComplianceStatus || 'NO_PERMIT_REQUIRED_REMOTE'
  );
  const [otherPremisesZoningText] = useState(
    savedS2?.otherPremisesComplianceStatusText || ''
  );
  const [equipmentItems, setEquipmentItems] = useState<EquipmentAssetItem[]>(
    savedS2?.equipmentItems || []
  );
  const [premisesNarrative] = useState(
    savedS2?.premisesAndLocationJustificationNarrative || ''
  );
  const [equipmentNarrative] = useState(
    savedS2?.equipmentRoiAndGrantComplianceNarrative || ''
  );

  /* =========================================================
     STEP 2 STATE: 4-CATEGORY RISK REGISTER
     ========================================================= */
  const savedS3 = plan.moduleEData?.riskRegister;
  const [redundancyPosture, setRedundancyPosture] =
    useState<SupplierRedundancyPostureType>(
      (savedS3?.supplierRedundancyPosture as SupplierRedundancyPostureType) ||
        'DUAL_SOURCED_VERIFIED'
    );
  const [otherRedundancyText, setOtherRedundancyText] = useState(
    savedS3?.otherSupplierRedundancyPostureText || ''
  );
  const [leadTimeBufferDays, setLeadTimeBufferDays] = useState<number>(
    savedS3?.leadTimeBufferDays ?? 14
  );
  const [primarySuppliers, setPrimarySuppliers] = useState(
    savedS3?.primarySuppliersSummary || ''
  );
  const [backupSuppliers, setBackupSuppliers] = useState(
    savedS3?.backupSuppliersSummary || ''
  );
  const [riskItems, setRiskItems] = useState<ProjectRiskRegisterItem[]>(
    savedS3?.riskItems || []
  );
  const [supplyChainNarrative, setSupplyChainNarrative] = useState(
    savedS3?.supplyChainResilienceNarrative || ''
  );
  const [riskGovernanceNarrative, setRiskGovernanceNarrative] = useState(
    savedS3?.riskManagementGovernanceNarrative || ''
  );
  const [isDraftingS3, setIsDraftingS3] = useState(false);

  /* =========================================================
     STEP 3 STATE: QUALITY & SUPPORT
     ========================================================= */
  const savedS4 = plan.moduleEData?.supportReturnsAndQc;
  const [supportModels, setSupportModels] = useState<
    SupportOperatingModelType[]
  >(() => {
    if (savedS4?.supportOperatingModels?.length) {
      return savedS4.supportOperatingModels;
    }
    if (savedS4?.supportOperatingModel) {
      return [savedS4.supportOperatingModel as SupportOperatingModelType];
    }
    return ['SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2'];
  });
  const supportModel =
    supportModels[0] || 'SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2';
  const [otherSupportModelText, setOtherSupportModelText] = useState(
    savedS4?.otherSupportOperatingModelText || ''
  );
  const [supportSla] = useState<SupportResponseSlaType | ''>(
    savedS4?.supportResponseSla || 'SAME_BUSINESS_DAY_UNDER_4H'
  );
  const [otherSupportSlaText] = useState(
    savedS4?.otherSupportResponseSlaText || ''
  );
  const [returnsPolicy, setReturnsPolicy] =
    useState<ReturnsAndWarrantyPolicyType>(
      (savedS4?.returnsAndWarrantyPolicy as ReturnsAndWarrantyPolicyType) ||
        'THIRTY_DAY_MONEY_BACK_OR_TRIAL'
    );
  const [otherReturnsPolicyText, setOtherReturnsPolicyText] = useState(
    savedS4?.otherReturnsAndWarrantyPolicyText || ''
  );
  const [returnRatePct, setReturnRatePct] = useState<number>(
    savedS4?.estimatedReturnOrRefundRatePercent ?? 3
  );
  const [costPerReturn, setCostPerReturn] = useState<number>(
    savedS4?.costPerReturnOrRemakeIncident ?? 35
  );
  const [warrantyMonths, setWarrantyMonths] = useState<number>(
    savedS4?.warrantyDurationMonths ?? 12
  );
  const [qcCheckpoints, setQcCheckpoints] = useState<QcCheckpointItem[]>(
    savedS4?.qcCheckpoints || []
  );
  const [qcNarrative, setQcNarrative] = useState(
    savedS4?.qualityControlAndStandardsNarrative || ''
  );
  const [supportNarrative, setSupportNarrative] = useState(
    savedS4?.customerSupportAndReturnsNarrative || ''
  );
  const [isDraftingS4, setIsDraftingS4] = useState(false);

  /* =========================================================
     STEP 4 STATE: COMPLIANCE & INSURANCE
     ========================================================= */
  const savedS5 = plan.moduleEData?.permitsAndInsurance;
  const [regSector, setRegSector] = useState<RegulatorySectorPostureType>(
    (savedS5?.regulatorySectorPosture as RegulatorySectorPostureType) ||
      'STANDARD_COMMERCIAL_UNREGULATED'
  );
  const [otherRegSectorText, setOtherRegSectorText] = useState(
    savedS5?.otherRegulatorySectorPostureText || ''
  );
  const [dataPrivacy] = useState<DataPrivacyPostureType | ''>(
    savedS5?.dataPrivacyPosture || 'STANDARD_CUSTOMER_CRM_COOKIES'
  );
  const [otherDataPrivacyText] = useState(
    savedS5?.otherDataPrivacyPostureText || ''
  );
  const [insuranceBundle, setInsuranceBundle] = useState<
    InsuranceCoverageBundleType | ''
  >(
    savedS5?.insuranceCoverageBundle ||
      (isPhysicalOpsTrack
        ? 'PRODUCT_PUBLIC_LIABILITY_STOCK'
        : 'TECH_SAAS_PI_CYBER')
  );
  const [otherInsuranceBundleText] = useState(
    savedS5?.otherInsuranceCoverageBundleText || ''
  );
  const [annualInsurance, setAnnualInsurance] = useState<number>(
    savedS5?.estimatedAnnualInsurancePremium ??
      (isPhysicalOpsTrack
        ? selectedCountry === 'GB'
          ? 720
          : 850
        : selectedCountry === 'GB'
          ? 660
          : 780)
  );
  const [insuranceProvider, setInsuranceProvider] = useState(
    savedS5?.selectedInsuranceProviderName ||
      (isPhysicalOpsTrack
        ? selectedCountry === 'GB'
          ? 'Simply Business / Aviva UK'
          : selectedCountry === 'IE'
            ? 'Arachas / Allianz Ireland'
            : 'Product & Public Liability Cover'
        : selectedCountry === 'GB'
          ? 'Superscript / Hiscox UK'
          : selectedCountry === 'IE'
            ? 'Hiscox Ireland'
            : 'General Tech E&O & Cyber')
  );
  const [complianceItems, setComplianceItems] = useState<
    ComplianceChecklistItem[]
  >(() => {
    if (savedS5?.complianceItems?.length) {
      return savedS5.complianceItems.map((item, idx) =>
        normalizeComplianceItem(
          item as ComplianceChecklistItem & { title?: string; notes?: string },
          idx
        )
      );
    }
    if (selectedCountry === 'GB') {
      return [
        {
          id: 'cmp-1',
          category: 'CORPORATE_TAX_GRANT_CLEARANCE',
          requirementTitle: 'Companies House & HMRC UTR Registration',
          regulatoryBody: 'Companies House / HMRC',
          status: 'PLANNED_BEFORE_LAUNCH',
          evidenceOrReferenceNote: '',
          estimatedAnnualCost: 0,
        },
        {
          id: 'cmp-2',
          category: 'DATA_PRIVACY_GDPR_SECURITY',
          requirementTitle:
            'UK GDPR Privacy Notice & ICO Registration (£40/yr)',
          regulatoryBody: 'Information Commissioner’s Office (ICO)',
          status: 'PLANNED_BEFORE_LAUNCH',
          evidenceOrReferenceNote: '',
          estimatedAnnualCost: 40,
        },
        {
          id: 'cmp-3',
          category: 'HEALTH_SAFETY_PREMISES',
          requirementTitle: 'HSE Health & Safety Policy (HSWA 1974)',
          regulatoryBody: 'Health and Safety Executive (HSE)',
          status: 'PLANNED_BEFORE_LAUNCH',
          evidenceOrReferenceNote: '',
          estimatedAnnualCost: 0,
        },
      ];
    }
    return [
      {
        id: 'cmp-1',
        category: 'CORPORATE_TAX_GRANT_CLEARANCE',
        requirementTitle:
          selectedCountry === 'IE'
            ? 'Revenue Tax Clearance Certificate (TC2 via ROS)'
            : 'Tax & Business Registration Clearance',
        regulatoryBody:
          selectedCountry === 'IE'
            ? 'Revenue Commissioners'
            : 'Local Tax Authority',
        status: 'PLANNED_BEFORE_LAUNCH',
        evidenceOrReferenceNote: '',
        estimatedAnnualCost: 0,
      },
      {
        id: 'cmp-2',
        category: 'DATA_PRIVACY_GDPR_SECURITY',
        requirementTitle:
          'Privacy Policy, Cookie Consent & Data Processing Terms',
        regulatoryBody:
          selectedCountry === 'IE'
            ? 'Data Protection Commission (DPC)'
            : 'Data Privacy Regulator',
        status: 'PLANNED_BEFORE_LAUNCH',
        evidenceOrReferenceNote: '',
        estimatedAnnualCost: 0,
      },
      {
        id: 'cmp-3',
        category: 'HEALTH_SAFETY_PREMISES',
        requirementTitle:
          selectedCountry === 'IE'
            ? 'HSA Section 20 Written Safety Statement (via BeSMART.ie)'
            : 'Workplace Health & Safety Checklist',
        regulatoryBody:
          selectedCountry === 'IE'
            ? 'Health & Safety Authority (HSA)'
            : 'Workplace Safety Authority',
        status: 'PLANNED_BEFORE_LAUNCH',
        evidenceOrReferenceNote: '',
        estimatedAnnualCost: 0,
      },
    ];
  });
  const [complianceNarrative, setComplianceNarrative] = useState(
    savedS5?.regulatoryAndComplianceNarrative || ''
  );
  const [insuranceNarrative, setInsuranceNarrative] = useState(
    savedS5?.insuranceAndLiabilityGovernanceNarrative || ''
  );
  const [isDraftingS5, setIsDraftingS5] = useState(false);

  /* =========================================================
     STEPS 5 & 6 STATE: BLIND SPOTS & EXECUTIVE BRIEF
     ========================================================= */
  const savedS6 = plan.moduleEData?.blindSpotAudit;
  const [readinessConfidence, setReadinessConfidence] = useState<
    OperationsReadinessConfidenceType | ''
  >(savedS6?.readinessConfidence || 'READY_FOR_V1_FULFILLMENT');
  const [aiBlindSpots, setAiBlindSpots] = useState<OperationsBlindSpotItem[]>(
    savedS6?.blindSpots || []
  );
  const [execOpsNarrative, setExecOpsNarrative] = useState(
    savedS6?.executiveOperationsSummaryNarrative || ''
  );
  const [handshakeNarrative, setHandshakeNarrative] = useState(
    savedS6?.operationsToFinanceAndTeamHandshakeNarrative || ''
  );
  const [isDraftingS6, setIsDraftingS6] = useState(false);
  const [bsDecisions, setBsDecisions] = useState<
    Record<string, BlindSpotTriageDecision>
  >(() => {
    if (savedS6?.blindSpotDecisions) return savedS6.blindSpotDecisions;
    const restored: Record<string, BlindSpotTriageDecision> = {};
    for (const item of savedS6?.blindSpots || []) {
      if (item.isResolved && item.id) {
        restored[item.id] = 'ok';
      }
    }
    return restored;
  });
  const [copiedToast, setCopiedToast] = useState(false);

  /* =========================================================
     LIVE DERIVED METRICS
     ========================================================= */
  const metrics = useMemo(() => {
    const activeChannelCount = Math.max(1, stages.length);
    const sumActiveMinutes = stages.reduce(
      (s, st) => s + Math.max(0, Number(st.activeMinutesPerOrder) || 0),
      0
    );
    const totalActiveMinutes =
      stages.length > 0 ? Math.round(sumActiveMinutes / activeChannelCount) : 0;
    const stageCosts = stages.map((st) =>
      Math.max(0, Number(st.directVariableCostPerOrder) || 0)
    );
    const deliveryVariableCogs =
      stageCosts.length > 0
        ? Math.round(
            (stageCosts.reduce((a, b) => a + b, 0) / stageCosts.length) * 100
          ) / 100
        : 0;

    // Bottleneck-aware order ceiling per assigned human owner (synced from Team 7 Hats & commitments)
    const resolveOwnerWeeklyHours = (
      ownerLabel: string
    ): { hours: number; commitmentTag: string } => {
      const clean = ownerLabel.trim().toLowerCase();
      const matchedMember = teamMembersFromF.find(
        (m) => (m.fullName || '').trim().toLowerCase() === clean
      );
      if (matchedMember) {
        const hatsList =
          plan.moduleFData?.step2RoleMatrixData?.hatAssignments || [];
        const assignedHatHours = hatsList.reduce((sum, h) => {
          const isPrimary = h.primaryOwnerMemberId === matchedMember.id;
          return isPrimary ? sum + Math.max(0, Number(h.weeklyHours) || 0) : sum;
        }, 0);
        if (assignedHatHours > 0) {
          return {
            hours: assignedHatHours,
            commitmentTag: `Synced from Team (${assignedHatHours}h/wk)`,
          };
        }
        switch (matchedMember.weeklyCommitment) {
          case 'PART_TIME_20_TO_30H':
            return { hours: 25, commitmentTag: 'Part-time (25h/wk)' };
          case 'EVENING_WEEKEND_10_TO_15H':
            return { hours: 15, commitmentTag: 'Evenings & weekends (15h/wk)' };
          case 'FRACTIONAL_ADVISORY_2_TO_5H':
            return { hours: 2, commitmentTag: 'Advisory (2h/wk)' };
          case 'OTHER':
            return { hours: 25, commitmentTag: 'Custom (25h/wk)' };
          case 'FULL_TIME_40H_PLUS':
          default:
            return { hours: 40, commitmentTag: 'Full-time (40h/wk)' };
        }
      }
      if (clean.startsWith('planned hire:')) {
        const roleTitle = clean.replace('planned hire:', '').trim();
        const matchedHire = plannedHiresFromF.find(
          (r) => (r.title || '').trim().toLowerCase() === roleTitle
        );
        if (matchedHire?.employmentMode === 'PART_TIME') {
          return { hours: 20, commitmentTag: 'Planned part-time (20h/wk)' };
        }
        return { hours: 40, commitmentTag: 'Planned full-time (40h/wk)' };
      }
      return {
        hours: Math.max(1, weeklyOpsHours || 25),
        commitmentTag: `Custom (${Math.max(1, weeklyOpsHours || 25)}h/wk)`,
      };
    };

    const minsByHumanOwner = new Map<string, { sum: number; count: number }>();
    stages.forEach((st) => {
      const mins = Math.max(0, Number(st.activeMinutesPerOrder) || 0);
      if (mins <= 0) return;
      const lbl =
        st.otherOwnerTypeText?.trim() ||
        (st.ownerType === 'AUTOMATED_SYSTEM'
          ? 'Automated system'
          : st.ownerType === 'EXTERNAL_SUPPLIER_3PL'
            ? 'External 3PL / supplier'
            : primaryFounderLabel);
      if (
        st.ownerType === 'AUTOMATED_SYSTEM' ||
        st.ownerType === 'EXTERNAL_SUPPLIER_3PL' ||
        lbl === 'Automated system' ||
        lbl === 'External 3PL / supplier'
      ) {
        return;
      }
      const prev = minsByHumanOwner.get(lbl) || { sum: 0, count: 0 };
      minsByHumanOwner.set(lbl, { sum: prev.sum + mins, count: prev.count + 1 });
    });

    const ownerCapacities = Array.from(minsByHumanOwner.entries()).map(
      ([ownerName, stat]) => {
        const avgMinsPerOrder = Math.max(1, Math.round(stat.sum / stat.count));
        const { hours, commitmentTag } = resolveOwnerWeeklyHours(ownerName);
        const maxOrdersPerWeek = Math.max(
          1,
          Math.floor((hours * 60) / avgMinsPerOrder)
        );
        return {
          ownerName,
          minsPerOrder: avgMinsPerOrder,
          availableHours: hours,
          commitmentTag,
          maxOrdersPerWeek,
        };
      }
    );

    const bottleneckOwner =
      ownerCapacities.length > 0
        ? ownerCapacities.reduce((min, cur) =>
            cur.maxOrdersPerWeek < min.maxOrdersPerWeek ? cur : min
          )
        : null;

    const maxOrdersWeek = bottleneckOwner
      ? bottleneckOwner.maxOrdersPerWeek
      : totalActiveMinutes > 0
        ? Math.max(1, Math.floor(((weeklyOpsHours || 1) * 60) / totalActiveMinutes))
        : 1000;
    const maxOrdersMonth = Math.round(maxOrdersWeek * 4.33);

    const newOutlayCapexExVat = equipmentItems
      .filter(
        (e) =>
          e.acquisitionMode !== 'ALREADY_OWNED_BYOD' &&
          e.acquisitionMode !== 'ALREADY_OWNED_SWEAT_ASSET'
      )
      .reduce((s, e) => s + Math.max(0, Number(e.totalCostExVat) || 0), 0);

    const laptopViolations =
      selectedCountry === 'IE'
        ? equipmentItems.filter(
            (e) =>
              (e.fundingSource === 'GRANT_50_MATCH' ||
                e.fundingSource === 'GRANT_CO_FUNDED') &&
              isMobileOrLaptopAsset(e.assetName, e.assetCategory)
          )
        : [];

    const grantEligibleCapex = equipmentItems
      .filter(
        (e) =>
          (e.fundingSource === 'GRANT_50_MATCH' ||
            e.fundingSource === 'GRANT_CO_FUNDED') &&
          e.acquisitionMode !== 'ALREADY_OWNED_BYOD' &&
          e.acquisitionMode !== 'ALREADY_OWNED_SWEAT_ASSET' &&
          !(
            selectedCountry === 'IE' &&
            isMobileOrLaptopAsset(e.assetName, e.assetCategory)
          )
      )
      .reduce((s, e) => s + Math.max(0, Number(e.totalCostExVat) || 0), 0);

    const leo50Rebate =
      selectedCountry === 'IE' ? Math.round(grantEligibleCapex * 0.5) : 0;

    const ukInnovateAnnualDepreciation = equipmentItems
      .filter(
        (e) =>
          e.acquisitionMode !== 'ALREADY_OWNED_BYOD' &&
          e.acquisitionMode !== 'ALREADY_OWNED_SWEAT_ASSET'
      )
      .reduce((s, e) => {
        const life = Math.max(12, Number(e.usefulLifeMonths) || 36);
        const usage = Math.min(
          100,
          Math.max(0, Number(e.projectUsagePercent) || 100)
        );
        return (
          s +
          Math.round((Number(e.totalCostExVat) || 0) * (12 / life) * (usage / 100))
        );
      }, 0);

    const itemsNeeding3Quotes = equipmentItems.filter(
      (e) =>
        (Number(e.totalCostExVat) || 0) >= 1000 &&
        (e.fundingSource === 'GRANT_50_MATCH' ||
          e.fundingSource === 'GRANT_CO_FUNDED') &&
        !e.isMobileOrLaptopIneligibleForLeoGrant &&
        !e.isFlaggedLaptopOrMobileAsset &&
        e.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE' &&
        e.acquisitionMode !== 'ALREADY_OWNED_BYOD' &&
        e.acquisitionMode !== 'ALREADY_OWNED_SWEAT_ASSET' &&
        e.quoteComplianceStatus !== 'HAVE_3_WRITTEN_QUOTES' &&
        e.quoteComplianceStatus !== 'THREE_QUOTES_UPLOADED_READY'
    );

    const coveredMandatoryCategories = MANDATORY_RISK_CATEGORIES.filter((mc) =>
      riskItems.some((r) => r.riskCategory === mc.key)
    );
    const highResidualRisks = riskItems.filter(
      (r) => r.residualRiskRating === 'HIGH'
    );

    const expectedReturnBufferPerOrder =
      Math.round(
        ((Math.max(0, returnRatePct) / 100) * Math.max(0, costPerReturn)) * 100
      ) / 100;

    const totalEffectiveUnitDeliveryCogs =
      Math.round(
        (deliveryVariableCogs + expectedReturnBufferPerOrder) * 100
      ) / 100;
    const totalAllInUnitCogs =
      Math.round(
        (productCosts.unitBuildCogs + totalEffectiveUnitDeliveryCogs) * 100
      ) / 100;

    const unitCostByOrderType = stages.map((st) => {
      const delivery = Math.max(0, Number(st.directVariableCostPerOrder) || 0);
      const total =
        Math.round(
          (productCosts.unitBuildCogs + delivery + expectedReturnBufferPerOrder) *
            100
        ) / 100;
      return {
        id: st.id,
        label: st.stageTitle.replace(/^\d+\.\s*/, '') || 'Order type',
        delivery,
        total,
      };
    });
    const minUnitCost =
      unitCostByOrderType.length > 0
        ? Math.min(...unitCostByOrderType.map((u) => u.total))
        : totalAllInUnitCogs;
    const maxUnitCost =
      unitCostByOrderType.length > 0
        ? Math.max(...unitCostByOrderType.map((u) => u.total))
        : totalAllInUnitCogs;

    const monthlyInsuranceOverhead = Math.round(
      Math.max(0, Number(annualInsurance) || 0) / 12
    );
    const totalAnnualComplianceCost = complianceItems.reduce(
      (s, c) => s + Math.max(0, Number(c.estimatedAnnualCost) || 0),
      0
    );
    const monthlyComplianceOverhead = Math.round(totalAnnualComplianceCost / 12);
    const totalMonthlyFixedOpsOverhead =
      Math.max(0, Number(monthlyPremisesCost) || 0) +
      monthlyInsuranceOverhead +
      monthlyComplianceOverhead;

    return {
      totalActiveMinutes,
      deliveryVariableCogs,
      ownerCapacities,
      bottleneckOwner,
      maxOrdersWeek,
      maxOrdersMonth,
      newOutlayCapexExVat,
      laptopViolations,
      grantEligibleCapex,
      leo50Rebate,
      ukInnovateAnnualDepreciation,
      itemsNeeding3Quotes,
      coveredMandatoryCategories,
      highResidualRisks,
      expectedReturnBufferPerOrder,
      totalEffectiveUnitDeliveryCogs,
      totalAllInUnitCogs,
      unitCostByOrderType,
      minUnitCost,
      maxUnitCost,
      monthlyInsuranceOverhead,
      monthlyComplianceOverhead,
      totalMonthlyFixedOpsOverhead,
    };
  }, [
    stages,
    weeklyOpsHours,
    equipmentItems,
    selectedCountry,
    riskItems,
    returnRatePct,
    costPerReturn,
    productCosts.unitBuildCogs,
    annualInsurance,
    complianceItems,
    monthlyPremisesCost,
    teamMembersFromF,
    plannedHiresFromF,
    primaryFounderLabel,
  ]);

  /* =========================================================
     PERSISTENCE HELPERS + DEBOUNCED AUTOSAVE
     ========================================================= */
  const persistStep0Blueprint = async (
    overrideStages?: OrderLifecycleStageItem[]
  ) => {
    if (isVaultReadonly) return;
    const stageList = overrideStages || stages;
    await onSaveStep1Blueprint(
      {
        fulfillmentMode,
        otherFulfillmentModeText,
        turnaroundSla,
        otherTurnaroundSlaText,
        capacityConstraint,
        otherCapacityConstraintText,
        weeklyOpsHoursAllocated: weeklyOpsHours,
        orderLifecycleStages: stageList.map((st, idx) => ({
          ...st,
          stageNumber: idx + 1,
        })),
        endToEndFulfillmentNarrative:
          fulfillmentNarrative.trim() ||
          `${stageList.length} order channel(s) configured (max ~${metrics.maxOrdersMonth} orders/month).`,
        scalingAndBottleneckDeRiskingNarrative:
          scalingNarrative.trim() ||
          `Primary bottleneck is ${capacityConstraint || 'founder manual hours'}.`,
        lastSavedAt: new Date().toISOString(),
      },
      20
    );
  };

  const persistStep1SpaceGear = async (overrideEquip?: EquipmentAssetItem[]) => {
    if (isVaultReadonly) return;
    const eqList = overrideEquip || equipmentItems;
    await onSaveStep2PremisesEquipment(
      {
        premisesSetupMode: premisesMode,
        otherPremisesSetupModeText: otherPremisesModeText,
        premisesLocationSummary: premisesLocation,
        monthlyPremisesAndUtilitiesCost: monthlyPremisesCost,
        premisesComplianceStatus: premisesZoning,
        otherPremisesComplianceStatusText: otherPremisesZoningText,
        equipmentItems: eqList,
        premisesAndLocationJustificationNarrative:
          premisesNarrative.trim() ||
          `Operating from ${premisesLocation || premisesMode} at ${formatPlanCurrency(monthlyPremisesCost, currency)}/mo.`,
        equipmentRoiAndGrantComplianceNarrative:
          equipmentNarrative.trim() ||
          `Total upfront equipment spend of ${formatPlanCurrency(metrics.newOutlayCapexExVat, currency)} across ${eqList.length} item(s).`,
        lastSavedAt: new Date().toISOString(),
      },
      45
    );
  };

  const persistStep2Risks = async () => {
    if (isVaultReadonly) return;
    await onSaveStep3RiskRegister(
      {
        supplierRedundancyPosture: redundancyPosture,
        otherSupplierRedundancyPostureText: otherRedundancyText,
        leadTimeBufferDays,
        primarySuppliersSummary: primarySuppliers,
        backupSuppliersSummary: backupSuppliers,
        riskItems,
        supplyChainResilienceNarrative:
          supplyChainNarrative.trim() ||
          `Primary suppliers: ${primarySuppliers || 'TBD'}. Backup posture: ${redundancyPosture}.`,
        riskManagementGovernanceNarrative:
          riskGovernanceNarrative.trim() ||
          `${riskItems.length} project risk(s) mapped across ${metrics.coveredMandatoryCategories.length}/4 grant categories.`,
        lastSavedAt: new Date().toISOString(),
      },
      65
    );
  };

  const persistStep3QualitySupport = async () => {
    if (isVaultReadonly) return;
    await onSaveStep4SupportReturnsQc(
      {
        supportOperatingModel: supportModel,
        supportOperatingModels: supportModels,
        otherSupportOperatingModelText: otherSupportModelText,
        supportResponseSla: supportSla,
        otherSupportResponseSlaText: otherSupportSlaText,
        returnsAndWarrantyPolicy: returnsPolicy,
        otherReturnsAndWarrantyPolicyText: otherReturnsPolicyText,
        estimatedReturnOrRefundRatePercent: returnRatePct,
        costPerReturnOrRemakeIncident: costPerReturn,
        warrantyDurationMonths: warrantyMonths,
        qcCheckpoints,
        qualityControlAndStandardsNarrative:
          qcNarrative.trim() ||
          `${qcCheckpoints.length} quality check(s) protecting delivery before customer handoff.`,
        customerSupportAndReturnsNarrative:
          supportNarrative.trim() ||
          `${returnRatePct}% return allowance (${formatPlanCurrency(metrics.expectedReturnBufferPerOrder, currency)}/order).`,
        lastSavedAt: new Date().toISOString(),
      },
      80
    );
  };

  const persistStep4Compliance = async () => {
    if (isVaultReadonly) return;
    await onSaveStep5PermitsInsurance(
      {
        regulatorySectorPosture: regSector,
        otherRegulatorySectorPostureText: otherRegSectorText,
        dataPrivacyPosture: dataPrivacy,
        otherDataPrivacyPostureText: otherDataPrivacyText,
        insuranceCoverageBundle: insuranceBundle,
        otherInsuranceCoverageBundleText: otherInsuranceBundleText,
        estimatedAnnualInsurancePremium: annualInsurance,
        selectedInsuranceProviderName: insuranceProvider,
        complianceItems,
        regulatoryAndComplianceNarrative:
          complianceNarrative.trim() ||
          `${complianceItems.length} statutory compliance item(s) tracked for ${countryPack.countryName}.`,
        insuranceAndLiabilityGovernanceNarrative:
          insuranceNarrative.trim() ||
          `Indicative annual insurance budget of ${formatPlanCurrency(annualInsurance, currency)} (${insuranceProvider}).`,
        lastSavedAt: new Date().toISOString(),
      },
      90
    );
  };

  const persistActiveStep = async (idx: number) => {
    if (isVaultReadonly) return;
    setIsSaving(true);
    try {
      if (idx === 0) await persistStep0Blueprint();
      else if (idx === 1) await persistStep1SpaceGear();
      else if (idx === 2) await persistStep2Risks();
      else if (idx === 3) await persistStep3QualitySupport();
      else if (idx === 4) await persistStep4Compliance();
    } finally {
      setIsSaving(false);
    }
  };

  const hasMountedRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (isVaultReadonly) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      if (stepIndex === 0) void persistStep0Blueprint();
      else if (stepIndex === 1) void persistStep1SpaceGear();
      else if (stepIndex === 2) void persistStep2Risks();
      else if (stepIndex === 3) void persistStep3QualitySupport();
      else if (stepIndex === 4) void persistStep4Compliance();
    }, 1500);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fulfillmentMode,
    otherFulfillmentModeText,
    turnaroundSla,
    otherTurnaroundSlaText,
    capacityConstraint,
    otherCapacityConstraintText,
    weeklyOpsHours,
    stages,
    fulfillmentNarrative,
    premisesMode,
    otherPremisesModeText,
    premisesLocation,
    monthlyPremisesCost,
    equipmentItems,
    redundancyPosture,
    otherRedundancyText,
    primarySuppliers,
    backupSuppliers,
    riskItems,
    supportModels,
    otherSupportModelText,
    returnsPolicy,
    otherReturnsPolicyText,
    returnRatePct,
    costPerReturn,
    warrantyMonths,
    qcCheckpoints,
    regSector,
    otherRegSectorText,
    insuranceBundle,
    annualInsurance,
    insuranceProvider,
    complianceItems,
  ]);

  /* =========================================================
     AI SUGGESTION HANDLERS (FOR RISKS, QUALITY, COMPLIANCE & BRIEF)
     ========================================================= */
  const handleDraftStep2Ai = async () => {
    if (isVaultReadonly || isDraftingS3) return;
    setIsDraftingS3(true);
    try {
      const res = await onGenerateAiRiskRegister({
        selectedTrack,
        otherProductTrackText,
        currentSupplierRedundancyPosture: redundancyPosture,
        currentLeadTimeBufferDays: leadTimeBufferDays,
        currentPrimarySuppliersSummary: primarySuppliers,
        currentBackupSuppliersSummary: backupSuppliers,
        currentRiskItems: riskItems,
        mode: 'POPULATE_RISKS_AND_NARRATIVES',
      });
      if (res.allowed) {
        if (res.supplierRedundancyPosture) {
          setRedundancyPosture(res.supplierRedundancyPosture);
        }
        if (typeof res.leadTimeBufferDays === 'number') {
          setLeadTimeBufferDays(res.leadTimeBufferDays);
        }
        if (!primarySuppliers.trim() && res.primarySuppliersSummary) {
          setPrimarySuppliers(res.primarySuppliersSummary);
        }
        if (!backupSuppliers.trim() && res.backupSuppliersSummary) {
          setBackupSuppliers(res.backupSuppliersSummary);
        }
        if (res.riskItems?.length) {
          setRiskItems(
            res.riskItems.map((r, idx) => {
              const rawOwner = (r.ownerAndWorkPackage || '').trim();
              const resolvedOwner = ownerDropdownOptions.some(
                (o) => o.value === rawOwner
              )
                ? rawOwner
                : primaryFounderLabel;
              return {
                ...r,
                id: r.id || `ai-risk-${idx + 1}`,
                ownerAndWorkPackage: resolvedOwner,
              };
            })
          );
        }
        if (res.supplyChainResilienceNarrative) {
          setSupplyChainNarrative(res.supplyChainResilienceNarrative);
        }
        if (res.riskManagementGovernanceNarrative) {
          setRiskGovernanceNarrative(res.riskManagementGovernanceNarrative);
        }
      }
    } finally {
      setIsDraftingS3(false);
    }
  };

  const handleDraftStep3Ai = async () => {
    if (isVaultReadonly || isDraftingS4) return;
    setIsDraftingS4(true);
    try {
      const res = await onGenerateAiSupportReturnsQc({
        selectedTrack,
        otherProductTrackText,
        currentSupportOperatingModel: supportModel,
        currentSupportResponseSla: supportSla,
        currentReturnsAndWarrantyPolicy: returnsPolicy,
        currentEstimatedReturnRatePercent: returnRatePct,
        currentCostPerReturnIncident: costPerReturn,
        currentWarrantyDurationMonths: warrantyMonths,
        currentQcCheckpoints: qcCheckpoints,
        mode: 'POPULATE_QC_AND_NARRATIVES',
      });
      if (res.allowed) {
        if (res.supportOperatingModel) {
          setSupportModels((prev) =>
            prev.includes(res.supportOperatingModel)
              ? prev
              : [res.supportOperatingModel]
          );
        }
        if (res.returnsAndWarrantyPolicy) setReturnsPolicy(res.returnsAndWarrantyPolicy);
        if (typeof res.estimatedReturnOrRefundRatePercent === 'number') {
          setReturnRatePct(res.estimatedReturnOrRefundRatePercent);
        }
        if (typeof res.costPerReturnOrRemakeIncident === 'number') {
          setCostPerReturn(res.costPerReturnOrRemakeIncident);
        }
        if (typeof res.warrantyDurationMonths === 'number') {
          setWarrantyMonths(res.warrantyDurationMonths);
        }
        if (res.qcCheckpoints?.length) {
          setQcCheckpoints(
            res.qcCheckpoints.map((q, idx) => ({
              ...q,
              id: q.id || `ai-qc-${idx + 1}`,
              ownerRole: q.ownerRole || primaryFounderLabel,
            }))
          );
        }
        if (res.qualityControlAndStandardsNarrative) {
          setQcNarrative(res.qualityControlAndStandardsNarrative);
        }
        if (res.customerSupportAndReturnsNarrative) {
          setSupportNarrative(res.customerSupportAndReturnsNarrative);
        }
      }
    } finally {
      setIsDraftingS4(false);
    }
  };

  const handleDraftStep4Ai = async () => {
    if (isVaultReadonly || isDraftingS5) return;
    setIsDraftingS5(true);
    try {
      const res = await onGenerateAiPermitsInsurance({
        selectedTrack,
        otherProductTrackText,
        currentRegulatorySectorPosture: regSector,
        currentDataPrivacyPosture: dataPrivacy,
        currentInsuranceCoverageBundle: insuranceBundle,
        currentEstimatedAnnualInsurancePremium: annualInsurance,
        currentSelectedInsuranceProviderName: insuranceProvider,
        currentComplianceItems: complianceItems,
        mode: 'POPULATE_COMPLIANCE_AND_NARRATIVES',
      });
      if (res.allowed) {
        if (res.regulatorySectorPosture) setRegSector(res.regulatorySectorPosture);
        if (res.insuranceCoverageBundle) setInsuranceBundle(res.insuranceCoverageBundle);
        if (typeof res.estimatedAnnualInsurancePremium === 'number') {
          setAnnualInsurance(res.estimatedAnnualInsurancePremium);
        }
        if (res.selectedInsuranceProviderName) {
          setInsuranceProvider(res.selectedInsuranceProviderName);
        }
        if (res.complianceItems?.length) {
          setComplianceItems(
            res.complianceItems.map((item, idx) =>
              normalizeComplianceItem(
                item as ComplianceChecklistItem & {
                  title?: string;
                  notes?: string;
                },
                idx
              )
            )
          );
        }
        if (res.regulatoryAndComplianceNarrative) {
          setComplianceNarrative(res.regulatoryAndComplianceNarrative);
        }
        if (res.insuranceAndLiabilityGovernanceNarrative) {
          setInsuranceNarrative(res.insuranceAndLiabilityGovernanceNarrative);
        }
      }
    } finally {
      setIsDraftingS5(false);
    }
  };

  const handleSynthesizeOpsBriefAi = async () => {
    if (isVaultReadonly || isDraftingS6) return;
    setIsDraftingS6(true);
    try {
      const res = await onGenerateAiBlindSpotAudit({
        selectedTrack,
        otherProductTrackText,
        fulfillmentMode,
        activeMinutesPerOrder: metrics.totalActiveMinutes,
        directVariableCostPerOrder: metrics.deliveryVariableCogs,
        maxOrdersPerWeekCeiling: metrics.maxOrdersWeek,
        premisesSetupMode: premisesMode,
        monthlyPremisesOverheadCost: monthlyPremisesCost,
        totalEquipmentCapexExVat: metrics.newOutlayCapexExVat,
        supplierRedundancyPosture: redundancyPosture,
        estimatedReturnRatePercent: returnRatePct,
        expectedReturnBufferPerOrder: metrics.expectedReturnBufferPerOrder,
        estimatedAnnualInsurancePremium: annualInsurance,
        selectedInsuranceProviderName: insuranceProvider,
        currentReadinessConfidence: readinessConfidence,
        currentBlindSpots: aiBlindSpots,
        mode: 'POPULATE_BLIND_SPOTS_AND_NARRATIVES',
      });
      if (res.allowed) {
        if (res.readinessConfidence) setReadinessConfidence(res.readinessConfidence);
        if (res.blindSpots?.length) setAiBlindSpots(res.blindSpots);
        if (res.executiveOperationsSummaryNarrative) {
          setExecOpsNarrative(res.executiveOperationsSummaryNarrative);
        }
        if (res.operationsToFinanceAndTeamHandshakeNarrative) {
          setHandshakeNarrative(res.operationsToFinanceAndTeamHandshakeNarrative);
        }
        await onSaveStep6BlindSpotAudit(
          {
            readinessConfidence: res.readinessConfidence || readinessConfidence,
            blindSpots: res.blindSpots || aiBlindSpots,
            executiveOperationsSummaryNarrative:
              res.executiveOperationsSummaryNarrative || execOpsNarrative,
            operationsToFinanceAndTeamHandshakeNarrative:
              res.operationsToFinanceAndTeamHandshakeNarrative || handshakeNarrative,
            lastSavedAt: new Date().toISOString(),
          },
          100
        );
      }
    } finally {
      setIsDraftingS6(false);
    }
  };

  /* =========================================================
     STEP 5: BLIND SPOTS TRIAGE DECK
     ========================================================= */
  const bsCards: FocusBlindSpotCard[] = [
    ...(metrics.laptopViolations.length > 0
      ? [
          {
            id: 'e-laptop-ban',
            tag: 'Grant rule',
            title: `${metrics.laptopViolations.length} laptop/mobile/vehicle item(s) marked for IE LEO grant`,
            description:
              'IE LEO excludes laptops, mobile phones, and vehicles from capital grants. Re-tag them to 100% Own Funds in Space & gear.',
            onFixNow: () => {
              onStepChange(1);
              setQIndex(2);
            },
          },
        ]
      : []),
    ...(metrics.itemsNeeding3Quotes.length > 0
      ? [
          {
            id: 'e-3-quotes',
            tag: 'Appendix C',
            title: `${metrics.itemsNeeding3Quotes.length} equipment item(s) over ${currencySym}1,000 missing 3 written quotes`,
            description:
              'Collect 3 independent written quotes and mark them ready in Space & gear so Appendix C passes grant audit.',
            onFixNow: () => {
              onStepChange(1);
              setQIndex(2);
            },
          },
        ]
      : []),
    ...(metrics.coveredMandatoryCategories.length < 4
      ? [
          {
            id: 'e-risk-cats',
            tag: 'Risk register',
            title: `Only ${metrics.coveredMandatoryCategories.length} of 4 mandatory risk categories covered`,
            description:
              'Grant panels require Technical, Commercial, Financial/Supply Chain, and Managerial/Regulatory risks.',
            onFixNow: () => {
              onStepChange(2);
              setQIndex(2);
            },
          },
        ]
      : []),
    {
      id: 'e-capacity',
      tag: 'Capacity',
      title: `Order fulfillment caps out at ~${metrics.maxOrdersMonth} orders/month`,
      description:
        'Check that your Pricing sales forecast stays within this capacity ceiling or schedules an operations hire before hitting it.',
      onFixNow: () => {
        onStepChange(0);
        setQIndex(3);
      },
    },
    ...(plannedPayeHiresCount > 0
      ? [
          {
            id: 'e-employers-liability',
            tag: 'Insurance',
            title: `Confirm Employers’ Liability Insurance before your ${plannedPayeHiresCount} planned hire(s) start`,
            description:
              'Because your Team plan includes PAYE employees, Employers’ Liability Insurance is mandatory from Day 1 of employment.',
            onFixNow: () => {
              onStepChange(4);
              setQIndex(1);
            },
          },
        ]
      : []),
  ];

  if (stepIndex === 5) {
    const buildStep6Payload = (
      decisionsMap: Record<string, BlindSpotTriageDecision>
    ): OperationsBlindSpotAuditStep6Data => {
      const opsBs: OperationsBlindSpotItem[] = bsCards.map((c) => ({
        id: c.id,
        title: c.title,
        category: 'CAPACITY_AND_FULFILLMENT_BOTTLENECK',
        severity: 'IMPORTANT',
        whyItMatters: c.description,
        recommendedActionOrFix: 'Reviewed in Operations Focus Canvas.',
        isResolved: Boolean(decisionsMap[c.id]),
      }));
      return {
        readinessConfidence,
        blindSpots: opsBs,
        blindSpotDecisions: decisionsMap,
        executiveOperationsSummaryNarrative:
          execOpsNarrative.trim() ||
          `${stages.length} order channel(s) (max ~${metrics.maxOrdersMonth} orders/mo) with ${formatPlanCurrency(metrics.totalMonthlyFixedOpsOverhead, currency)}/mo fixed ops overhead.`,
        operationsToFinanceAndTeamHandshakeNarrative:
          handshakeNarrative.trim() ||
          `Unit delivery + return cost feeds Pricing; ${formatPlanCurrency(metrics.newOutlayCapexExVat, currency)} upfront CapEx feeds Finance.`,
        lastSavedAt: new Date().toISOString(),
      };
    };

    return (
      <BlindSpotTriageDeck
        cards={bsCards}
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

  /* =========================================================
     STEP 6: OPERATIONS, EQUIPMENT & RISK BRIEF
     ========================================================= */
  const briefUnitCostLabel =
    metrics.minUnitCost === metrics.maxUnitCost
      ? `${currencySym}${metrics.minUnitCost.toFixed(2)}`
      : `${currencySym}${metrics.minUnitCost.toFixed(2)}–${currencySym}${metrics.maxUnitCost.toFixed(2)}`;

  if (stepIndex === 6) {
    const buildOpsBriefMarkdown = () => {
      const lines = [
        `# ${plan.title} — Operations, Equipment & Risk Brief`,
        '',
        `## 1. Order Flow & Capacity (Max ${metrics.maxOrdersMonth} orders/mo · Unit cost ${briefUnitCostLabel}/order)`,
        ...(metrics.bottleneckOwner
          ? [
              `- **Bottleneck:** ${metrics.bottleneckOwner.ownerName} (${metrics.bottleneckOwner.commitmentTag} · ${metrics.bottleneckOwner.maxOrdersPerWeek} orders/wk)`,
            ]
          : []),
        ...stages.map(
          (st) =>
            `- ${st.stageTitle}: ${st.otherOwnerTypeText || st.ownerType} (${st.activeMinutesPerOrder} mins · ${currencySym}${st.directVariableCostPerOrder}/order)`
        ),
        '',
        `## 2. Workspace & Equipment (${formatPlanCurrency(metrics.newOutlayCapexExVat, currency)} upfront · ${formatPlanCurrency(monthlyPremisesCost, currency)}/mo)`,
        `- Workspace: ${premisesLocation || premisesMode || 'Lean workspace'} (${formatPlanCurrency(monthlyPremisesCost, currency)}/mo)`,
        ...(equipmentItems.length > 0
          ? equipmentItems.map(
              (eq) =>
                `- ${eq.assetName || 'Equipment'}: ${formatPlanCurrency(eq.totalCostExVat, currency)} (${eq.fundingSource === 'GRANT_50_MATCH' || eq.fundingSource === 'GRANT_CO_FUNDED' ? '50% grant match' : 'Own funds'})`
            )
          : ['- Lean remote setup with zero upfront equipment spend.']),
        ...(selectedCountry === 'IE' && metrics.leo50Rebate > 0
          ? [
              `- Estimated IE LEO refund (~60 days later): -${formatPlanCurrency(metrics.leo50Rebate, currency)} → Final cost: ${formatPlanCurrency(metrics.newOutlayCapexExVat - metrics.leo50Rebate, currency)}`,
            ]
          : []),
        '',
        `## 3. 4-Category Risk Register (${metrics.coveredMandatoryCategories.length}/4 categories)`,
        ...(primarySuppliers || backupSuppliers
          ? [
              `- Suppliers: Primary (${primarySuppliers || 'TBD'}) · Backup (${backupSuppliers || 'TBD'})`,
            ]
          : []),
        ...riskItems.map(
          (r) =>
            `- **${r.riskTitle}** (Score ${r.grossRiskScore}/25 · Owner: ${r.ownerAndWorkPackage} · After fix: ${r.residualRiskRating}): ${r.mitigationAndContingencyPlan}`
        ),
        '',
        `## 4. Quality Checks, Support & Returns (${returnRatePct}% return rate · ${warrantyMonths} mo warranty · ${currencySym}${metrics.expectedReturnBufferPerOrder.toFixed(2)}/order buffer)`,
        ...qcCheckpoints.map(
          (q) =>
            `- ${q.checkpointName} (${QC_TIMING_LABELS[q.gateTiming]} · ${q.ownerRole}): ${q.passFailStandard}`
        ),
        '',
        `## 5. Compliance & Startup Insurance (${formatPlanCurrency(metrics.totalMonthlyFixedOpsOverhead, currency)}/mo fixed ops)`,
        `- Insurance: ${insuranceProvider} (~${formatPlanCurrency(annualInsurance, currency)}/yr · ${formatPlanCurrency(metrics.monthlyInsuranceOverhead, currency)}/mo)`,
        ...complianceItems.map(
          (c) =>
            `- ${c.requirementTitle}${c.regulatoryBody ? ` (${c.regulatoryBody})` : ''} — ${c.status === 'VERIFIED_COMPLETE' || c.status === 'VERIFIED_ACTIVE' ? 'Verified' : 'Planned'}`
        ),
      ];
      return lines.join('\n');
    };

    return (
      <div className="grid h-full grid-cols-1 lg:grid-cols-2 print:block print:h-auto print:overflow-visible">
        <div className="overflow-y-auto bg-surface px-6 pb-24 pt-8 sm:px-10 scroll-thin print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
          <article className="mx-auto max-w-[600px] rounded-2xl border border-line bg-white px-8 py-10 font-sans sm:px-11 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Operations, Equipment &amp; Risk brief
            </div>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              {plan.title} — day-to-day operations
            </h1>

            <div className="avoid-break-inside mt-7 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-emerald-50 p-4">
                <div className="tabular-nums text-lg font-semibold text-slate-900 sm:text-xl">
                  {metrics.maxOrdersMonth}/mo
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Order ceiling
                </div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-lg font-semibold text-slate-900 sm:text-xl">
                  {briefUnitCostLabel}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Unit cost / order
                </div>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <div className="tabular-nums text-lg font-semibold text-slate-900 sm:text-xl">
                  {formatPlanCurrency(
                    metrics.totalMonthlyFixedOpsOverhead,
                    currency
                  )}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Fixed ops / mo
                </div>
              </div>
            </div>

            <section className="mt-8 border-t border-slate-100 pt-6 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  1 · Order flow &amp; capacity
                </h2>
                {metrics.bottleneckOwner ? (
                  <div className="text-xs text-slate-500">
                    Bottleneck:{' '}
                    <strong>{metrics.bottleneckOwner.ownerName}</strong>
                  </div>
                ) : null}
              </div>
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {stages.map((st) => (
                  <div
                    key={st.id}
                    className="avoid-break-inside flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="font-medium text-slate-800">
                      {st.stageTitle}
                    </span>
                    <span className="shrink-0 text-right text-slate-500">
                      {st.otherOwnerTypeText || st.ownerType} ·{' '}
                      <span className="tabular-nums">
                        {st.activeMinutesPerOrder} mins · {currencySym}
                        {st.directVariableCostPerOrder}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                2 · Workspace &amp; equipment (
                <span className="tabular-nums">
                  {formatPlanCurrency(metrics.newOutlayCapexExVat, currency)}
                </span>{' '}
                upfront)
              </h2>
              <div className="mt-2 text-slate-700">
                {premisesLocation || premisesMode || 'Lean workspace'} (
                <span className="tabular-nums">
                  {formatPlanCurrency(monthlyPremisesCost, currency)}/mo
                </span>
                )
              </div>
              {equipmentItems.length > 0 ? (
                <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {equipmentItems.map((eq) => {
                    const has3Quotes =
                      eq.quoteComplianceStatus === 'HAVE_3_WRITTEN_QUOTES' ||
                      eq.quoteComplianceStatus ===
                        'THREE_QUOTES_UPLOADED_READY';
                    return (
                      <div
                        key={eq.id}
                        className="avoid-break-inside flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div>
                          <span className="font-medium text-slate-800">
                            {eq.assetName || 'Equipment item'}
                          </span>
                          <span className="ml-1.5 text-xs text-slate-400">
                            ·{' '}
                            {eq.fundingSource === 'GRANT_50_MATCH' ||
                            eq.fundingSource === 'GRANT_CO_FUNDED'
                              ? '50% grant'
                              : 'Own funds'}
                            {eq.totalCostExVat >= 1000 &&
                            (eq.fundingSource === 'GRANT_50_MATCH' ||
                              eq.fundingSource === 'GRANT_CO_FUNDED') &&
                            !eq.isMobileOrLaptopIneligibleForLeoGrant &&
                            !eq.isFlaggedLaptopOrMobileAsset &&
                            eq.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE'
                              ? has3Quotes
                                ? ' · ✓ 3 quotes'
                                : ' · Needs 3 quotes'
                              : eq.totalCostExVat >= 1000
                                ? ' · Own funds (no grant quotes)'
                                : ''}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 text-slate-700">
                          {formatPlanCurrency(eq.totalCostExVat, currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              {selectedCountry === 'IE' && metrics.leo50Rebate > 0 ? (
                <div className="tabular-nums mt-2 text-xs text-emerald-800">
                  Est. IE LEO refund (~60 days later): -
                  {formatPlanCurrency(metrics.leo50Rebate, currency)} → Final
                  cost:{' '}
                  <strong>
                    {formatPlanCurrency(
                      metrics.newOutlayCapexExVat - metrics.leo50Rebate,
                      currency
                    )}
                  </strong>
                </div>
              ) : null}
            </section>

            <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                3 · 4-Category Risk Register (
                <span className="tabular-nums">
                  {metrics.coveredMandatoryCategories.length}/4
                </span>{' '}
                categories)
              </h2>
              {primarySuppliers || backupSuppliers ? (
                <div className="mt-2 text-xs text-slate-500">
                  {primarySuppliers ? `Primary: ${primarySuppliers}` : ''}
                  {primarySuppliers && backupSuppliers ? ' · ' : ''}
                  {backupSuppliers ? `Backup: ${backupSuppliers}` : ''}
                </div>
              ) : null}
              {riskItems.length > 0 ? (
                <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {riskItems.map((r) => (
                    <div key={r.id} className="avoid-break-inside px-4 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          {r.riskTitle || 'Risk item'}
                        </span>
                        <span className="tabular-nums shrink-0 text-xs text-slate-500">
                          {r.grossRiskScore}/25 · After fix:{' '}
                          {r.residualRiskRating.toLowerCase()}
                        </span>
                      </div>
                      {r.mitigationAndContingencyPlan ? (
                        <div className="mt-1 text-xs text-slate-500">
                          {r.mitigationAndContingencyPlan}{' '}
                          <span className="text-slate-400">
                            ({r.ownerAndWorkPackage})
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-slate-500">No risks logged yet.</p>
              )}
            </section>

            <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                4 · Quality checks, support &amp; returns
              </h2>
              <div className="mt-2 space-y-1 text-slate-600">
                <div>
                  Support:{' '}
                  <strong className="text-slate-900">
                    {supportModels
                      .map((sm) =>
                        sm === 'SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2'
                          ? 'Help guides + Founder email'
                          : sm === 'DIRECT_FOUNDER_CONCIERGE_EMAIL_WHATSAPP'
                            ? 'Direct email / WhatsApp'
                            : sm === 'AI_TRIAGE_CHATBOT_PLUS_HUMAN_FALLBACK'
                              ? 'AI chat + human handoff'
                              : sm === 'DEDICATED_PART_TIME_SUPPORT_AGENT'
                                ? 'Dedicated support person'
                                : otherSupportModelText.trim() || 'Custom support'
                      )
                      .join(' · ')}
                  </strong>
                </div>
                <div className="tabular-nums">
                  Return allowance:{' '}
                  <strong className="text-slate-900">{returnRatePct}%</strong> (
                  {currencySym}
                  {metrics.expectedReturnBufferPerOrder.toFixed(2)}/order) ·
                  Warranty:{' '}
                  <strong className="text-slate-900">
                    {warrantyMonths} months
                  </strong>
                </div>
              </div>
              {qcCheckpoints.length > 0 ? (
                <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {qcCheckpoints.map((q) => (
                    <div key={q.id} className="avoid-break-inside px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          {q.checkpointName || 'Quality check'}
                        </span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {QC_TIMING_LABELS[q.gateTiming]} · {q.ownerRole}
                        </span>
                      </div>
                      {q.passFailStandard ? (
                        <div className="mt-0.5 text-xs text-slate-500">
                          Pass standard: {q.passFailStandard}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-slate-500">
                  No quality checks added yet.
                </p>
              )}
            </section>

            <section className="mt-7 border-t border-slate-100 pt-6 text-xs">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                5 · Compliance &amp; startup insurance
              </h2>
              <div className="tabular-nums mt-2 text-slate-700">
                <strong>Insurance:</strong> {insuranceProvider} (~
                {formatPlanCurrency(annualInsurance, currency)}/yr ·{' '}
                {formatPlanCurrency(metrics.monthlyInsuranceOverhead, currency)}
                /mo)
              </div>
              {complianceItems.length > 0 ? (
                <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {complianceItems.map((c) => {
                    const isDone =
                      c.status === 'VERIFIED_COMPLETE' ||
                      c.status === 'VERIFIED_ACTIVE';
                    return (
                      <div
                        key={c.id}
                        className="avoid-break-inside flex items-start justify-between gap-3 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900">
                            {c.requirementTitle}
                          </div>
                          {c.regulatoryBody ? (
                            <div className="mt-0.5 text-xs text-slate-500">
                              {c.regulatoryBody}
                            </div>
                          ) : null}
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-surface text-slate-600'
                          }`}
                        >
                          {isDone ? '✓ Verified' : 'Planned'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </section>

            {execOpsNarrative || handshakeNarrative ? (
              <section className="mt-7 border-t border-slate-100 pt-6">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  6 · Executive summary (feeds Business Plan &amp; Grants)
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
                  {execOpsNarrative ? <p>{execOpsNarrative}</p> : null}
                  {handshakeNarrative ? <p>{handshakeNarrative}</p> : null}
                </div>
              </section>
            ) : null}
          </article>
        </div>

        <div className="no-print overflow-y-auto bg-white px-6 pb-24 pt-10 sm:px-14 scroll-thin print:hidden">
          <FocusHeading
            title="Your operations plan is ready"
            subtitle="Your unit delivery cost, return buffer, and fixed ops overhead now feed straight into Pricing and Finance."
          />

          <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
            {[
              'Order flow',
              'Space & gear',
              'Risks',
              'Quality & support',
              'Compliance',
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

          {!isVaultReadonly ? (
            <button
              type="button"
              disabled={isDraftingS6}
              onClick={() => void handleSynthesizeOpsBriefAi()}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 py-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-50"
            >
              <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
              {isDraftingS6
                ? 'Synthesizing executive summary…'
                : execOpsNarrative
                  ? 'Refresh executive summary with AI'
                  : 'Synthesize executive summary for Business Plan'}
            </button>
          ) : null}

          <div className="mt-3 grid grid-cols-2 gap-3">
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
                await navigator.clipboard.writeText(buildOpsBriefMarkdown());
                setCopiedToast(true);
                setTimeout(() => setCopiedToast(false), 1800);
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-sm font-medium text-slate-700 hover:bg-surface"
            >
              <Copy className="h-4 w-4" />
              {copiedToast ? 'Copied' : 'Copy brief'}
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToPricing}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-4 text-[15px] font-semibold text-white hover:bg-emerald-800"
          >
            Continue to Pricing
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     RIGHT-SIDE LIVE PREVIEW PANELS FOR STEPS 0–4
     ========================================================= */
  const renderOrderFlowRightPanel = () => (
    <div>
      <div className="text-sm text-slate-500">Real weekly order ceiling</div>
      <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
        {metrics.maxOrdersWeek}{' '}
        <span className="text-lg font-normal text-slate-400">orders / wk</span>
      </div>
      <div className="mt-1 text-xs text-slate-500">
        <strong className="num text-slate-800">
          {metrics.maxOrdersMonth} orders / month
        </strong>{' '}
        {metrics.bottleneckOwner
          ? `· Bottleneck: ${metrics.bottleneckOwner.ownerName} (${metrics.bottleneckOwner.commitmentTag})`
          : `at ${weeklyOpsHours}h/wk`}
      </div>

      {metrics.ownerCapacities.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">
            Order ceiling by assigned team member
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Set by whoever runs out of hours first (automated &amp; 3PL steps
            don’t consume manual hours).
          </div>
          <div className="mt-3 space-y-2.5">
            {metrics.ownerCapacities.map((oc) => {
              const isBottleneck =
                metrics.bottleneckOwner?.ownerName === oc.ownerName;
              return (
                <div
                  key={oc.ownerName}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                    isBottleneck
                      ? 'border border-amber-200 bg-amber-50/70'
                      : 'bg-surface'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">
                      {oc.ownerName}
                      {isBottleneck ? (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                          Bottleneck
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {oc.commitmentTag} · {oc.minsPerOrder} mins/order
                    </div>
                  </div>
                  <div className="num shrink-0 text-right font-semibold text-slate-900">
                    {oc.maxOrdersPerWeek}/wk
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="mt-4 space-y-3 rounded-2xl border border-line bg-white p-5 text-xs">
        <div className="font-semibold text-slate-900">
          Unit cost by order type
        </div>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {metrics.unitCostByOrderType.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-2 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-800">
                  {u.label}
                </div>
                <div className="text-[11px] text-slate-400">
                  {currencySym}
                  {u.delivery.toFixed(2)} delivery
                  {productCosts.unitBuildCogs > 0
                    ? ` + ${formatPlanCurrency(productCosts.unitBuildCogs, currency)} build`
                    : ''}
                  {metrics.expectedReturnBufferPerOrder > 0
                    ? ` + ${currencySym}${metrics.expectedReturnBufferPerOrder.toFixed(2)} returns`
                    : ''}
                </div>
              </div>
              <strong className="num shrink-0 text-emerald-800">
                {currencySym}
                {u.total.toFixed(2)} / order
              </strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderSpaceGearRightPanel = () => {
    const nonGrantCapex = Math.max(
      0,
      metrics.newOutlayCapexExVat - metrics.grantEligibleCapex
    );
    return (
      <div>
        <div className="text-sm text-slate-500">
          Cash needed upfront for equipment
        </div>
        <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
          {formatPlanCurrency(metrics.newOutlayCapexExVat, currency)}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Plus{' '}
          <strong className="num text-slate-800">
            {formatPlanCurrency(monthlyPremisesCost, currency)}/mo
          </strong>{' '}
          for workspace &amp; utilities
        </div>

        {selectedCountry === 'IE' ? (
          <div className="mt-6 space-y-2.5 rounded-2xl border border-line bg-white p-5 text-xs">
            <div className="font-semibold text-slate-900">
              How the cost breaks down (with IE LEO grant)
            </div>
            <div className="space-y-1.5 text-slate-600">
              <div className="flex justify-between gap-2">
                <span>Equipment eligible for 50% grant</span>
                <strong className="num text-slate-900">
                  {formatPlanCurrency(metrics.grantEligibleCapex, currency)}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Equipment paid from own funds</span>
                <strong className="num text-slate-900">
                  {formatPlanCurrency(nonGrantCapex, currency)}
                </strong>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-1.5 font-semibold text-slate-900">
                <span>Total you pay suppliers upfront</span>
                <span className="num">
                  {formatPlanCurrency(metrics.newOutlayCapexExVat, currency)}
                </span>
              </div>
            </div>

            <div className="flex justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
              <span>
                Estimated LEO refund (~60 days later · 50% of{' '}
                {formatPlanCurrency(metrics.grantEligibleCapex, currency)})
              </span>
              <strong className="num shrink-0 text-emerald-800">
                -{formatPlanCurrency(metrics.leo50Rebate, currency)}
              </strong>
            </div>

            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-semibold text-slate-900">
              <span>Your final cost after refund</span>
              <span className="num text-emerald-800">
                {formatPlanCurrency(
                  metrics.newOutlayCapexExVat - metrics.leo50Rebate,
                  currency
                )}
              </span>
            </div>

            <p className="pt-0.5 text-[11px] leading-relaxed text-slate-500">
              You need the full{' '}
              <strong className="num text-slate-700">
                {formatPlanCurrency(metrics.newOutlayCapexExVat, currency)}
              </strong>{' '}
              upfront first — LEO refunds{' '}
              <strong className="num text-slate-700">
                {formatPlanCurrency(metrics.leo50Rebate, currency)}
              </strong>{' '}
              after you pay suppliers and upload invoices &amp; 3 quotes.
            </p>
          </div>
        ) : selectedCountry === 'GB' ? (
          <div className="mt-6 space-y-2.5 rounded-2xl border border-line bg-white p-5 text-xs">
            <div className="font-semibold text-slate-900">
              How the cost breaks down (UK Innovate UK)
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total you pay suppliers upfront</span>
              <strong className="num text-slate-900">
                {formatPlanCurrency(metrics.newOutlayCapexExVat, currency)}
              </strong>
            </div>
            <div className="flex justify-between rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
              <span>Eligible 12-month usage claim</span>
              <strong className="num text-emerald-800">
                {formatPlanCurrency(
                  metrics.ukInnovateAnnualDepreciation,
                  currency
                )}
              </strong>
            </div>
          </div>
        ) : null}

        <div className="mt-4 rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">
            Appendix C — 3-Quote Compliance
          </div>
          <p className="mt-1 text-slate-500">
            {metrics.itemsNeeding3Quotes.length === 0
              ? `All items over ${currencySym}1,000 have 3 written quotes marked ready.`
              : `${metrics.itemsNeeding3Quotes.length} item(s) over ${currencySym}1,000 still need 3 written quotes before grant submission.`}
          </p>
        </div>
      </div>
    );
  };

  const renderRisksRightPanel = () => (
    <div>
      <div className="text-sm text-slate-500">Grant risk-register coverage</div>
      <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
        <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
          <FocusRing
            percent={Math.round(
              (metrics.coveredMandatoryCategories.length / 4) * 100
            )}
            size={84}
            stroke={4}
          />
          <div className="flex flex-col items-center leading-none">
            <span className="num text-base font-bold text-slate-900">
              {metrics.coveredMandatoryCategories.length}/4
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-slate-500">
              types
            </span>
          </div>
        </div>
        <div>
          <div className="text-[15px] font-semibold text-slate-900">
            {metrics.coveredMandatoryCategories.length === 4
              ? 'All 4 mandatory categories covered'
              : `${4 - metrics.coveredMandatoryCategories.length} risk category(s) still missing`}
          </div>
          <div className="mt-1 text-xs leading-relaxed text-slate-500">
            Technical, Commercial, Financial/Supply Chain, and
            Managerial/Regulatory.
          </div>
        </div>
      </div>

      {primarySuppliers || backupSuppliers ? (
        <div className="mt-4 space-y-1.5 rounded-2xl border border-line bg-white p-5 text-xs">
          <div className="font-semibold text-slate-900">Supplier backup</div>
          {primarySuppliers ? (
            <div className="text-slate-600">
              <span className="text-slate-400">Main:</span> {primarySuppliers}
            </div>
          ) : null}
          {backupSuppliers ? (
            <div className="text-slate-600">
              <span className="text-slate-400">Backup:</span> {backupSuppliers}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const renderQualityRightPanel = () => (
    <div>
      <div className="text-sm text-slate-500">
        Expected return buffer per order
      </div>
      <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
        {currencySym}
        {metrics.expectedReturnBufferPerOrder.toFixed(2)}
      </div>
      <div className="mt-1 text-xs text-slate-500">
        Added automatically to each order&apos;s unit cost
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-slate-600">
        <div className="font-semibold text-slate-900">
          {selectedCountry === 'GB'
            ? 'UK Consumer Rights Act 2015'
            : selectedCountry === 'IE'
              ? 'Irish Consumer Rights Act 2022 (CCPC)'
              : 'Consumer Returns & Warranty Note'}
        </div>
        <p className="mt-1.5">
          {selectedCountry === 'GB'
            ? 'Online consumers get a 14-day cooling-off window under Consumer Contracts Regulations 2013 (custom/bespoke goods exempt).'
            : selectedCountry === 'IE'
              ? 'Online consumers get a statutory 14-day cooling-off period under CRAA 2022 (made-to-order / bespoke goods exempt under Part 5 Sec 111(d)).'
              : 'Make sure your refund terms are clearly stated at checkout and priced into your unit margin.'}
        </p>
      </div>
    </div>
  );

  const renderComplianceRightPanel = () => (
    <div>
      <div className="text-sm text-slate-500">
        Monthly fixed operations overhead
      </div>
      <div className="num mt-1 text-4xl font-semibold tracking-tight text-slate-900">
        {formatPlanCurrency(metrics.totalMonthlyFixedOpsOverhead, currency)}
        <span className="text-lg font-normal text-slate-400"> / mo</span>
      </div>
      <div className="mt-1 text-xs text-slate-500">
        Feeds straight into Finance monthly overheads
      </div>

      <div className="mt-6 space-y-2.5 rounded-2xl border border-line bg-white p-5 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Workspace &amp; utilities</span>
          <strong className="num">
            {formatPlanCurrency(monthlyPremisesCost, currency)}/mo
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Startup insurance</span>
          <strong className="num">
            {formatPlanCurrency(metrics.monthlyInsuranceOverhead, currency)}/mo
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Compliance / filing fees</span>
          <strong className="num">
            {formatPlanCurrency(metrics.monthlyComplianceOverhead, currency)}/mo
          </strong>
        </div>
      </div>
    </div>
  );

  /* =========================================================
     STEPS 0–4: ONE QUESTION AT A TIME (Matches Market Layout!)
     ========================================================= */
  const brokers =
    selectedCountry === 'GB'
      ? [
          {
            name: 'Superscript / Hiscox UK',
            desc: 'Tech SaaS, PI & Cyber + £5m Employers’ Liability',
            cost: 660,
            bundle: 'TECH_SAAS_PI_CYBER' as const,
          },
          {
            name: 'Simply Business / Aviva UK',
            desc: 'Product, Public Liability & Workshop Stock',
            cost: 720,
            bundle: 'PRODUCT_PUBLIC_LIABILITY_STOCK' as const,
          },
          {
            name: 'Hiscox UK Commercial Combined',
            desc: 'All-risk premises + statutory £5m Employers’ Liability',
            cost: 1150,
            bundle: 'COMPREHENSIVE_COMMERCIAL_ALL_RISK' as const,
          },
        ]
      : selectedCountry === 'IE'
        ? [
            {
              name: 'Hiscox Ireland',
              desc: 'Tech PI, Cyber & Data Breach cover',
              cost: 780,
              bundle: 'TECH_SAAS_PI_CYBER' as const,
            },
            {
              name: 'Arachas / Allianz Ireland',
              desc: 'Product, Public Liability & Equipment cover',
              cost: 850,
              bundle: 'PRODUCT_PUBLIC_LIABILITY_STOCK' as const,
            },
            {
              name: 'FBD / Irish Commercial Combined',
              desc: 'Premises + Employers’ Liability (for PAYE hires)',
              cost: 1350,
              bundle: 'COMPREHENSIVE_COMMERCIAL_ALL_RISK' as const,
            },
          ]
        : [
            {
              name: 'Tech E&O + Cyber Liability',
              desc: 'Indicative SaaS / digital business coverage',
              cost: 850,
              bundle: 'TECH_SAAS_PI_CYBER' as const,
            },
            {
              name: 'General Commercial + Public Liability',
              desc: 'Indicative physical / premises business coverage',
              cost: 950,
              bundle: 'PUBLIC_EMPLOYERS_CORE' as const,
            },
          ];

  const catLabelMap: Record<ProjectRiskCategoryType, string> = {
    TECHNICAL_PRODUCTION: 'Technical / Production',
    COMMERCIAL_MARKET: 'Commercial / Market',
    FINANCIAL_SUPPLY_CHAIN: 'Financial / Supply Chain',
    MANAGERIAL_REGULATORY: 'Managerial / Regulatory',
    OTHER: 'Other',
  };

  const stepQuestions: Array<{
    stepLabel: string;
    nextStepLabel: string;
    right: () => React.ReactNode;
    qs: Array<() => React.ReactNode>;
  }> = [
    /* ---------------------------------------------------------
       STEP 0: ORDER FLOW (4 single questions)
       --------------------------------------------------------- */
    {
      stepLabel: 'Order flow',
      nextStepLabel: 'Space & gear',
      right: renderOrderFlowRightPanel,
      qs: [
        // Q1 of 4: Fulfillment style
        () => (
          <>
            <FocusHeading
              title="How do customers receive what they buy?"
              subtitle="Pick the closest match for how orders are delivered day-to-day."
            />
            <FocusCards<OperationsFulfillmentModeType>
              selected={fulfillmentMode}
              onSelect={setFulfillmentMode}
              otherValue={otherFulfillmentModeText}
              onOtherChange={setOtherFulfillmentModeText}
              disabled={isVaultReadonly}
              options={(() => {
                const bm = getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                );
                return [
                  ...(bm.isSaaS
                    ? [
                        {
                          value: 'AUTOMATED_CLOUD_SELF_SERVE' as const,
                          label: 'Automated online',
                          subtitle: 'Instant login, download, or portal access',
                          icon: <Cloud className="h-5 w-5" />,
                        },
                        {
                          value: 'HYBRID_AUTOMATED_PLUS_HUMAN' as const,
                          label: 'Software + human',
                          subtitle: 'Automated checkout plus onboarding or review',
                          icon: <Laptop className="h-5 w-5" />,
                        },
                      ]
                    : []),
                  {
                    value: 'IN_HOUSE_WORKSHOP_BATCH' as const,
                    label: 'Made & packed in-house',
                    subtitle: 'You make, assemble, or pack orders yourself',
                    icon: <Wrench className="h-5 w-5" />,
                  },
                  {
                    value: 'CONTRACT_MANUFACTURED_3PL' as const,
                    label: '3PL / contract made',
                    subtitle: 'External factory or fulfillment warehouse ships',
                    icon: <Package className="h-5 w-5" />,
                  },
                  {
                    value: 'FOUNDER_LED_CONCIERGE_COHORT' as const,
                    label: 'Service or cohort',
                    subtitle: 'Hands-on delivery, consulting, or group sessions',
                    icon: <Users className="h-5 w-5" />,
                  },
                  {
                    value: 'OTHER' as const,
                    label: 'Other',
                    subtitle: 'Custom fulfillment setup',
                    icon: <MoreHorizontal className="h-5 w-5" />,
                  },
                ];
              })()}
            />
            <FocusHelpChips
              why={
                getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                ).isPhysical
                  ? 'How you make and pack orders determines whether growing sales means buying better workshop gear, bringing in help, or using a partner.'
                  : 'Your delivery style determines whether growth requires hiring people, buying equipment, or scaling servers.'
              }
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Confirm how V1 orders will be made, packed, and delivered."
              disabled={isVaultReadonly}
            />
          </>
        ),

        // Q2 of 4: Turnaround SLA
        () => (
          <>
            <FocusHeading
              title="How fast does a customer get their order?"
              subtitle="From the moment they pay to receiving the product or access."
            />
            <FocusPills<OrderTurnaroundSlaType>
              selected={turnaroundSla}
              onSelect={setTurnaroundSla}
              otherValue={otherTurnaroundSlaText}
              onOtherChange={setOtherTurnaroundSlaText}
              disabled={isVaultReadonly}
              options={[
                ...(getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                ).isPhysical
                  ? []
                  : [
                      {
                        value: 'INSTANT_UNDER_5_MINS' as const,
                        label: 'Instant (< 5 mins)',
                      },
                    ]),
                { value: 'SAME_OR_NEXT_DAY_24_48H', label: '24–48 hours' },
                { value: 'STANDARD_CRAFT_CYCLE_3_7_DAYS', label: '3–7 days' },
                { value: 'BESPOKE_OR_SPRINT_2_4_WEEKS', label: '2–4 weeks' },
                {
                  value: 'COHORT_OR_SCHEDULED_WINDOW',
                  label: 'Scheduled batch or date',
                },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <FocusHelpChips
              why="Clear turnaround promises prevent refund requests and set realistic staffing needs."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Confirm realistic customer turnaround promise for V1 launch."
              disabled={isVaultReadonly}
            />
          </>
        ),

        // Q3 of 4: Primary bottleneck
        () => (
          <>
            <FocusHeading
              title="What will slow you down first if orders double?"
              subtitle="Every business has one main bottleneck — naming it shows assessors you plan ahead."
            />
            <FocusPills<OperationalCapacityConstraintType>
              selected={capacityConstraint}
              onSelect={setCapacityConstraint}
              otherValue={otherCapacityConstraintText}
              onOtherChange={setOtherCapacityConstraintText}
              disabled={isVaultReadonly}
              options={(() => {
                const bm = getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                );
                return [
                  {
                    value: 'FOUNDER_MANUAL_HOURS' as const,
                    label: 'Founder / team manual hours',
                  },
                  {
                    value: 'EQUIPMENT_OR_CURE_BATCH_LIMIT' as const,
                    label: bm.isPhysical
                      ? 'Workshop gear, drying, or batch size'
                      : 'Equipment or batch size',
                  },
                  {
                    value: 'SUPPLIER_OR_PARTNER_TURNAROUND' as const,
                    label: 'Supplier lead times',
                  },
                  ...(bm.isSaaS
                    ? [
                        {
                          value: 'CLOUD_API_RATE_OR_INFRA_GUARDRAIL' as const,
                          label: 'Cloud / AI API limits',
                        },
                        {
                          value: 'PROVIDER_SUPPLY_LIQUIDITY' as const,
                          label: 'Marketplace seller supply',
                        },
                      ]
                    : []),
                  { value: 'OTHER' as const, label: 'Other' },
                ];
              })()}
            />
            <FocusHelpChips
              why="Knowing your first bottleneck tells you whether your next euro goes into hiring, automation, or supplier stock."
              onParkQuestion={onParkOpenQuestion}
              parkQuestionText="Check at what monthly order volume we hit our first bottleneck."
              disabled={isVaultReadonly}
            />
          </>
        ),

        // Q4 of 4: Order types & owners
        () => (
          <>
            <FocusHeading
              title="Who handles each order type — and what does it take?"
              subtitle="Pulled from your Pricing tiers. Assign who handles each one, active minutes, and direct cost per order."
            />

            {upstreamOrderContext.hasUpstream ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-950">
                <div>
                  <span className="text-emerald-800">
                    {upstreamOrderContext.sourceLabel}:
                  </span>{' '}
                  <strong>{upstreamOrderContext.summaryText}</strong>
                </div>
                {!isVaultReadonly ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = upstreamOrderContext.buildStages();
                      setStages(next);
                      void persistStep0Blueprint(next);
                    }}
                    className="shrink-0 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    Load from{' '}
                    {upstreamOrderContext.sourceLabel.replace('From ', '')}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
              {stages.map((st, idx) => {
                const patchStage = (
                  patch: Partial<OrderLifecycleStageItem>
                ) => {
                  setStages((prev) =>
                    prev.map((row, j) =>
                      j === idx ? { ...row, ...patch } : row
                    )
                  );
                };
                const currentOwnerVal =
                  st.otherOwnerTypeText ||
                  (st.ownerType === 'AUTOMATED_SYSTEM'
                    ? 'Automated system'
                    : st.ownerType === 'EXTERNAL_SUPPLIER_3PL'
                      ? 'External 3PL / supplier'
                      : primaryFounderLabel);

                return (
                  <div key={st.id} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={st.stageTitle}
                        onChange={(e) =>
                          patchStage({ stageTitle: e.target.value })
                        }
                        placeholder="Order type"
                        className="flex-1 bg-transparent text-base font-semibold text-slate-900 outline-none sm:text-sm"
                      />
                      {stages.length > 1 && !isVaultReadonly ? (
                        <button
                          type="button"
                          onClick={() =>
                            setStages((prev) =>
                              prev.filter((_, j) => j !== idx)
                            )
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <select
                        aria-label="Stage owner"
                        disabled={isVaultReadonly}
                        value={
                          ownerDropdownOptions.some(
                            (o) => o.value === currentOwnerVal
                          )
                            ? currentOwnerVal
                            : 'Other'
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          patchStage({
                            ownerType:
                              v === 'Automated system'
                                ? 'AUTOMATED_SYSTEM'
                                : v === 'External 3PL / supplier'
                                  ? 'EXTERNAL_SUPPLIER_3PL'
                                  : v === 'Other'
                                    ? 'OTHER'
                                    : 'COFOUNDER_TEAM',
                            otherOwnerTypeText: v,
                          });
                        }}
                        className="rounded-lg border border-line bg-surface px-2.5 py-1 text-base text-slate-800 outline-none sm:text-xs"
                      >
                        {ownerDropdownOptions.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>

                      <label className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-slate-600">
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          disabled={isVaultReadonly}
                          value={
                            st.activeMinutesPerOrder === 0
                              ? ''
                              : st.activeMinutesPerOrder
                          }
                          onChange={(e) =>
                            patchStage({
                              activeMinutesPerOrder: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="num w-11 text-right text-base font-semibold text-slate-900 outline-none sm:text-xs"
                        />
                        <span>mins</span>
                      </label>

                      <label className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-slate-600">
                        <span>{currencySym}</span>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          disabled={isVaultReadonly}
                          value={st.directVariableCostPerOrder}
                          onChange={(e) =>
                            patchStage({
                              directVariableCostPerOrder: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="num w-14 text-right text-base font-semibold text-slate-900 outline-none sm:text-xs"
                        />
                        <span>/order</span>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={() =>
                  setStages((prev) => [
                    ...prev,
                    {
                      id: `st-${Date.now().toString(36)}`,
                      stageNumber: prev.length + 1,
                      stageTitle: `${prev.length + 1}. New order type`,
                      ownerType: 'FOUNDER_MAKER',
                      otherOwnerTypeText: primaryFounderLabel,
                      whatHappensStepByStep: '',
                      toolsEquipmentOrSupplier: '',
                      activeMinutesPerOrder: 15,
                      directVariableCostPerOrder: 0,
                    },
                  ])
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-700" />
                Add order type
              </button>
            ) : null}
          </>
        ),
      ],
    },

    /* ---------------------------------------------------------
       STEP 1: SPACE & GEAR (3 single questions)
       --------------------------------------------------------- */
    {
      stepLabel: 'Space & gear',
      nextStepLabel: 'Risks',
      right: renderSpaceGearRightPanel,
      qs: [
        // Q1 of 3: Where will you work?
        () => (
          <>
            <FocusHeading
              title="Where will your team work day-to-day?"
              subtitle={`Sized for ${Math.max(1, teamMembersFromF.length)} team member(s) and ${plannedHiresFromF.length} planned hire(s).`}
            />
            <FocusCards<PremisesSetupModeType>
              selected={premisesMode}
              onSelect={setPremisesMode}
              otherValue={otherPremisesModeText}
              onOtherChange={setOtherPremisesModeText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'REMOTE_CLOUD_HOME_OFFICE',
                  label: 'Home office / remote',
                  subtitle: 'Zero commercial rent in Year 1',
                  icon: <Home className="h-5 w-5" />,
                },
                {
                  value: 'SHARED_COWORKING_INCUBATOR_HUB',
                  label: 'Coworking / enterprise hub',
                  subtitle: 'Flexible desks in an incubator or hub',
                  icon: <Building2 className="h-5 w-5" />,
                },
                {
                  value: 'HOME_GARAGE_GARDEN_WORKSHOP',
                  label: 'Home workshop / studio',
                  subtitle: 'Garage, shed, or home production room',
                  icon: <Wrench className="h-5 w-5" />,
                },
                {
                  value: 'COMMERCIAL_WORKSHOP_INDUSTRIAL_UNIT',
                  label: 'Commercial / industrial unit',
                  subtitle: 'Dedicated production or warehouse unit',
                  icon: <Factory className="h-5 w-5" />,
                },
                {
                  value: 'RETAIL_HIGH_STREET_PREMISES',
                  label: 'Retail / customer premises',
                  subtitle: 'Shopfront, clinic, or venue',
                  icon: <Store className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  subtitle: 'Custom workspace arrangement',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
            {premisesMode === 'HOME_GARAGE_GARDEN_WORKSHOP' ? (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-950">
                <div className="font-semibold text-amber-900">
                  Home garage / studio workshop checklist
                </div>
                <p className="mt-1">
                  Notify your <strong>home buildings insurer</strong> (commercial tools or stock can void standard domestic cover), check local council noise/courier delivery limits, use fine dust extraction, and factor <strong>24-hour glue/finish curing space</strong> into your weekly batch limit.
                </p>
              </div>
            ) : null}
            <input
              type="text"
              disabled={isVaultReadonly}
              value={premisesLocation}
              onChange={(e) => setPremisesLocation(e.target.value)}
              placeholder="Optional location note (e.g. Galway PorterShed / remote across Ireland)"
              className="mt-4 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-sm"
            />
          </>
        ),

        // Q2 of 3: Monthly workspace & utilities cost
        () => (
          <>
            <FocusHeading
              title="What will workspace and utilities cost each month?"
              subtitle="Include rent, coworking desks, electricity, or broadband paid by the business."
            />
            <FocusSlider
              value={monthlyPremisesCost}
              min={0}
              max={4000}
              step={25}
              prefix={currencySym}
              suffix=" / mo"
              onChange={setMonthlyPremisesCost}
              benchmarkLabel={
                premisesMode === 'REMOTE_CLOUD_HOME_OFFICE'
                  ? `Use ${currencySym}0/mo remote default`
                  : `Use ${currencySym}350/mo hub desk benchmark`
              }
              onUseBenchmark={() =>
                setMonthlyPremisesCost(
                  premisesMode === 'REMOTE_CLOUD_HOME_OFFICE' ? 0 : 350
                )
              }
              disabled={isVaultReadonly}
            />
            <FocusHelpChips
              why="Keeping fixed rent low early on gives you a much longer runway before breakeven."
              disabled={isVaultReadonly}
            />
          </>
        ),

        // Q3 of 3: Equipment & CapEx
        () => (
          <>
            <FocusHeading
              title="What equipment do you need to buy?"
              subtitle="Leave empty if you already have your laptops and need no specialist gear."
            />

            {metrics.laptopViolations.length > 0 ? (
              <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-amber-900">
                      IE LEO Rule Alert: Laptops, phones &amp; vehicles cannot
                      be grant-funded
                    </div>
                    <p className="mt-1 text-amber-900/85">
                      <strong>
                        {metrics.laptopViolations
                          .map((x) => x.assetName)
                          .join(', ')}
                      </strong>{' '}
                      is marked for 50% Grant Match. Move it to 100% Own Funds
                      so your grant application isn&apos;t rejected.
                    </p>
                  </div>
                  {!isVaultReadonly ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = equipmentItems.map((e) =>
                          isMobileOrLaptopAsset(e.assetName, e.assetCategory)
                            ? { ...e, fundingSource: 'OWN_FUNDS_100' as const }
                            : e
                        );
                        setEquipmentItems(next);
                        void persistStep1SpaceGear(next);
                      }}
                      className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      Tag as Own Funds
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {equipmentItems.length === 0 ? (
                <div className="px-5 py-7 text-center text-sm text-slate-500">
                  No equipment needed yet — click{' '}
                  <strong>+ Add equipment item</strong> below if you need any
                  gear, or click <strong>Next</strong>.
                </div>
              ) : (
                equipmentItems.map((eq, idx) => {
                  const flaggedLaptop =
                    selectedCountry === 'IE' &&
                    (eq.fundingSource === 'GRANT_50_MATCH' ||
                      eq.fundingSource === 'GRANT_CO_FUNDED') &&
                    isMobileOrLaptopAsset(eq.assetName, eq.assetCategory);
                  const has3Quotes =
                    eq.quoteComplianceStatus === 'HAVE_3_WRITTEN_QUOTES' ||
                    eq.quoteComplianceStatus === 'THREE_QUOTES_UPLOADED_READY';

                  const patchEq = (patch: Partial<EquipmentAssetItem>) => {
                    setEquipmentItems((prev) =>
                      prev.map((row, j) => {
                        if (j !== idx) return row;
                        const next = { ...row, ...patch };
                        next.totalCostExVat =
                          Math.max(1, Number(next.quantity) || 1) *
                          Math.max(0, Number(next.unitCostExVat) || 0);
                        return next;
                      })
                    );
                  };

                  return (
                    <div key={eq.id} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          disabled={isVaultReadonly}
                          value={eq.assetName}
                          onChange={(e) =>
                            patchEq({ assetName: e.target.value })
                          }
                          placeholder="Equipment or asset name"
                          className="min-w-[160px] flex-1 bg-transparent text-base font-semibold text-slate-900 outline-none sm:text-sm"
                        />
                        <div className="flex items-center gap-1.5">
                          <span className="num flex items-center gap-0.5 text-xs font-semibold text-slate-900">
                            <span className="text-slate-400">{currencySym}</span>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              disabled={isVaultReadonly}
                              value={eq.unitCostExVat}
                              onChange={(e) =>
                                patchEq({
                                  unitCostExVat: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                              className="w-20 rounded-lg border border-line px-2 py-1 text-right text-base outline-none focus:border-emerald-700 sm:text-xs"
                            />
                          </span>
                          {!isVaultReadonly ? (
                            <button
                              type="button"
                              onClick={() =>
                                setEquipmentItems((prev) =>
                                  prev.filter((_, j) => j !== idx)
                                )
                              }
                              className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <select
                          aria-label="Funding source"
                          disabled={isVaultReadonly}
                          value={eq.fundingSource}
                          onChange={(e) =>
                            patchEq({
                              fundingSource: e.target
                                .value as EquipmentFundingSourceType,
                            })
                          }
                          className={`rounded-lg border px-2 py-1 text-base sm:text-xs ${
                            flaggedLaptop
                              ? 'border-amber-400 bg-amber-50 text-amber-900'
                              : 'border-line bg-surface text-slate-700'
                          }`}
                        >
                          {selectedCountry === 'IE' || selectedCountry === 'GB' ? (
                            <option value="GRANT_50_MATCH">
                              50% Grant match
                            </option>
                          ) : null}
                          <option value="OWN_FUNDS_100">100% Own funds</option>
                          <option value="STARTUP_LOAN_FINANCE">
                            {selectedCountry === 'IE' || selectedCountry === 'GB'
                              ? 'Start Up Loan / lease'
                              : 'Equipment financing / lease'}
                          </option>
                          <option value="OTHER">Other</option>
                        </select>

                        <select
                          aria-label="Asset category"
                          disabled={isVaultReadonly}
                          value={eq.assetCategory}
                          onChange={(e) =>
                            patchEq({
                              assetCategory: e.target
                                .value as EquipmentAssetCategoryType,
                            })
                          }
                          className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                        >
                          <option value="PRODUCTION_MACHINERY_TOOLS">
                            Machinery / tools
                          </option>
                          <option value="SPECIALIST_RND_TEST_RIG">
                            R&amp;D hardware
                          </option>
                          <option value="PACKAGING_BENCH_FIXTURES">
                            Fixtures / packaging
                          </option>
                          <option value="IT_LAPTOP_MOBILE_DEVICE">
                            {selectedCountry === 'IE' || selectedCountry === 'GB'
                              ? 'Laptop / phone (no grant)'
                              : 'Laptop / phone / IT gear'}
                          </option>
                          <option value="OTHER">Other</option>
                        </select>

                        {eq.totalCostExVat >= 1000 &&
                        (eq.fundingSource === 'GRANT_50_MATCH' ||
                          eq.fundingSource === 'GRANT_CO_FUNDED') &&
                        !eq.isMobileOrLaptopIneligibleForLeoGrant &&
                        !eq.isFlaggedLaptopOrMobileAsset &&
                        eq.assetCategory !== 'IT_LAPTOP_MOBILE_DEVICE' ? (
                          <button
                            type="button"
                            disabled={isVaultReadonly}
                            onClick={() =>
                              patchEq({
                                quoteComplianceStatus: has3Quotes
                                  ? 'NEEDS_3_QUOTES'
                                  : 'HAVE_3_WRITTEN_QUOTES',
                              })
                            }
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                              has3Quotes
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            }`}
                          >
                            {has3Quotes
                              ? '✓ 3 written quotes ready'
                              : '⚠ Needs 3 written quotes · Mark ready'}
                          </button>
                        ) : eq.totalCostExVat >= 1000 ? (
                          <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-slate-500">
                            Own funds · No grant quotes needed
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-slate-500">
                            Under {currencySym}1,000 · Single quote OK
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={() =>
                  setEquipmentItems((prev) => [
                    ...prev,
                    {
                      id: `eq-${Date.now().toString(36)}`,
                      assetName: '',
                      assetCategory: 'PRODUCTION_MACHINERY_TOOLS',
                      acquisitionMode: 'BUY_NEW_OUTRIGHT',
                      fundingSource: 'OWN_FUNDS_100',
                      quantity: 1,
                      unitCostExVat: 1200,
                      totalCostExVat: 1200,
                      usefulLifeMonths: 36,
                      projectUsagePercent: 100,
                      quoteComplianceStatus: 'NEEDS_3_QUOTES',
                    },
                  ])
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-700" />
                Add equipment item
              </button>
            ) : null}
          </>
        ),
      ],
    },

    /* ---------------------------------------------------------
       STEP 2: RISKS (3 single questions)
       --------------------------------------------------------- */
    {
      stepLabel: 'Risks',
      nextStepLabel: 'Quality & support',
      right: renderRisksRightPanel,
      qs: [
        // Q1 of 3: Supplier redundancy
        () => (
          <>
            <FocusHeading
              title="If a key supplier or cloud service goes down, what is your backup?"
              subtitle="Pick how you protect continuity."
            />
            <FocusPills<SupplierRedundancyPostureType>
              selected={redundancyPosture}
              onSelect={setRedundancyPosture}
              otherValue={otherRedundancyText}
              onOtherChange={setOtherRedundancyText}
              disabled={isVaultReadonly}
              options={(() => {
                const bm = getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                );
                return [
                  {
                    value: 'DUAL_SOURCED_VERIFIED' as const,
                    label: 'Two approved suppliers ready',
                  },
                  ...(bm.isSaaS
                    ? [
                        {
                          value: 'CLOUD_MULTI_REGION_FAILOVER' as const,
                          label: 'Multi-region cloud & backups',
                        },
                      ]
                    : []),
                  {
                    value: 'BUFFER_STOCK_HELD' as const,
                    label: '2–4 weeks buffer stock held',
                  },
                  {
                    value: 'SINGLE_SOURCE_CONTRACTED' as const,
                    label: bm.isSaaS
                      ? 'Single supplier under SLA'
                      : 'Single supplier with written agreement',
                  },
                  { value: 'OTHER' as const, label: 'Other' },
                ];
              })()}
            />
            <FocusHelpChips
              why="Single-supplier dependency is one of the first operational risks flagged by lenders and grant panels."
              disabled={isVaultReadonly}
            />
          </>
        ),

        // Q2 of 3: Main & backup suppliers
        () => (
          <>
            <FocusHeading
              title={
                getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                ).isPhysical
                  ? 'Who are your main and backup suppliers?'
                  : 'Who are your main and backup suppliers or hosts?'
              }
              subtitle={
                getBusinessModelProfile(
                  plan.industryCategory,
                  plan.moduleDData?.productVehicle?.formFactor
                ).isPhysical
                  ? 'For example: raw material yard, packaging supplier, courier, or local workshop.'
                  : 'For example: AWS / Vercel, Stripe, packaging supplier, or contract manufacturer.'
              }
            />
            <div className="mt-8 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Main suppliers / platforms
                </label>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={primarySuppliers}
                  onChange={(e) => setPrimarySuppliers(e.target.value)}
                  placeholder="e.g. Cloud hosting (EU), Stripe payments, local print partner"
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-[15px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Backup option if needed
                </label>
                <input
                  type="text"
                  disabled={isVaultReadonly}
                  value={backupSuppliers}
                  onChange={(e) => setBackupSuppliers(e.target.value)}
                  placeholder="e.g. Daily database backups + secondary EU region / backup courier"
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-emerald-600 sm:text-[15px]"
                />
              </div>
            </div>
          </>
        ),

        // Q3 of 3: 4-Category Risk Register
        () => (
          <>
            <FocusHeading
              title="What could break — and who owns the fix?"
              subtitle="Cover all 4 grant categories (Technical, Commercial, Financial, Managerial) with named owners from Team."
            />

            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {riskItems.length === 0 ? (
                <div className="px-5 py-7 text-center text-sm text-slate-500">
                  Click <strong>Draft risks from my plan</strong> below to
                  generate a tailored 4-category risk list, or add one manually.
                </div>
              ) : (
                riskItems.map((r, idx) => {
                  const gross =
                    Math.max(1, r.likelihoodScore || 1) *
                    Math.max(1, r.impactScore || 1);
                  const patchRisk = (
                    patch: Partial<ProjectRiskRegisterItem>
                  ) => {
                    setRiskItems((prev) =>
                      prev.map((row, j) => {
                        if (j !== idx) return row;
                        const next = { ...row, ...patch };
                        next.grossRiskScore =
                          (next.likelihoodScore || 1) * (next.impactScore || 1);
                        return next;
                      })
                    );
                  };

                  return (
                    <div key={r.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <select
                            aria-label="Risk category"
                            disabled={isVaultReadonly}
                            value={r.riskCategory}
                            onChange={(e) =>
                              patchRisk({
                                riskCategory: e.target
                                  .value as ProjectRiskCategoryType,
                              })
                            }
                            className="rounded-full bg-surface px-2.5 py-0.5 text-base font-medium text-slate-600 outline-none sm:text-[11px]"
                          >
                            {Object.entries(catLabelMap).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                          <textarea
                            rows={2}
                            disabled={isVaultReadonly}
                            value={r.riskTitle}
                            onChange={(e) =>
                              patchRisk({ riskTitle: e.target.value })
                            }
                            placeholder="Describe the risk..."
                            className="mt-1.5 w-full resize-none bg-transparent text-base font-semibold leading-snug text-slate-900 outline-none sm:text-sm"
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`num rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              gross >= 12
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-line bg-surface text-slate-700'
                            }`}
                          >
                            Score {gross}/25
                          </span>
                          {!isVaultReadonly ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRiskItems((prev) =>
                                  prev.filter((_, j) => j !== idx)
                                )
                              }
                              className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        disabled={isVaultReadonly}
                        value={r.mitigationAndContingencyPlan}
                        onChange={(e) =>
                          patchRisk({
                            mitigationAndContingencyPlan: e.target.value,
                          })
                        }
                        placeholder="How will you prevent or fix this?"
                        className="mt-2 w-full rounded-xl border border-line bg-surface/50 px-3 py-2 text-base text-slate-700 outline-none focus:border-emerald-700 sm:text-xs"
                      />

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                        <select
                          aria-label="Risk owner"
                          disabled={isVaultReadonly}
                          value={
                            ownerDropdownOptions.some(
                              (o) => o.value === r.ownerAndWorkPackage
                            )
                              ? r.ownerAndWorkPackage
                              : 'Other'
                          }
                          onChange={(e) =>
                            patchRisk({ ownerAndWorkPackage: e.target.value })
                          }
                          className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                        >
                          {ownerDropdownOptions.map((o) => (
                            <option key={o.value} value={o.value}>
                              Owner: {o.value}
                            </option>
                          ))}
                        </select>

                        <label className="inline-flex items-center gap-1 text-slate-500">
                          <span>Likelihood (1–5):</span>
                          <input
                            type="number"
                            min={1}
                            max={5}
                            disabled={isVaultReadonly}
                            value={r.likelihoodScore}
                            onChange={(e) =>
                              patchRisk({
                                likelihoodScore: Math.min(
                                  5,
                                  Math.max(1, Number(e.target.value) || 1)
                                ),
                              })
                            }
                            className="num w-9 rounded border border-line px-1 py-0.5 text-center text-base text-slate-900 sm:text-xs"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-slate-500">
                          <span>Impact (1–5):</span>
                          <input
                            type="number"
                            min={1}
                            max={5}
                            disabled={isVaultReadonly}
                            value={r.impactScore}
                            onChange={(e) =>
                              patchRisk({
                                impactScore: Math.min(
                                  5,
                                  Math.max(1, Number(e.target.value) || 1)
                                ),
                              })
                            }
                            className="num w-9 rounded border border-line px-1 py-0.5 text-center text-base text-slate-900 sm:text-xs"
                          />
                        </label>

                        <select
                          aria-label="Risk after fix"
                          disabled={isVaultReadonly}
                          value={r.residualRiskRating}
                          onChange={(e) =>
                            patchRisk({
                              residualRiskRating: e.target
                                .value as ResidualRiskRatingType,
                            })
                          }
                          className={`ml-auto rounded-lg border px-2 py-1 text-base font-medium sm:text-[11px] ${
                            r.residualRiskRating === 'HIGH'
                              ? 'border-amber-300 bg-amber-50 text-amber-900'
                              : r.residualRiskRating === 'LOW'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-line bg-surface text-slate-700'
                          }`}
                        >
                          <option value="LOW">After fix: Low</option>
                          <option value="MEDIUM">After fix: Medium</option>
                          <option value="HIGH">After fix: High</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={() =>
                  setRiskItems((prev) => [
                    ...prev,
                    {
                      id: `rk-${Date.now().toString(36)}`,
                      riskCategory:
                        MANDATORY_RISK_CATEGORIES[prev.length % 4].key,
                      riskTitle: '',
                      likelihoodScore: 3,
                      impactScore: 3,
                      grossRiskScore: 9,
                      mitigationAndContingencyPlan: '',
                      ownerAndWorkPackage: primaryFounderLabel,
                      residualRiskRating: 'LOW',
                    },
                  ])
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-700" />
                Add project risk
              </button>
            ) : null}

            <FocusHelpChips
              why="Grant panels require at least one risk in Technical, Commercial, Financial, and Managerial categories."
              aiLabel="Draft risks from my plan"
              isAiLoading={isDraftingS3}
              onAiAction={handleDraftStep2Ai}
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* ---------------------------------------------------------
       STEP 3: QUALITY & SUPPORT (4 single questions)
       --------------------------------------------------------- */
    {
      stepLabel: 'Quality & support',
      nextStepLabel: 'Compliance',
      right: renderQualityRightPanel,
      qs: [
        // Q1 of 4: Customer support style (Multi-select)
        () => (
          <>
            <FocusHeading
              title="How will customers get help when they need it?"
              subtitle="Pick one or more ways you handle questions and support."
            />
            <FocusCards<SupportOperatingModelType>
              multi
              selected={supportModels}
              onSelect={(arr: SupportOperatingModelType[]) =>
                setSupportModels(
                  arr.length ? arr : ['SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2']
                )
              }
              otherValue={otherSupportModelText}
              onOtherChange={setOtherSupportModelText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'SELF_SERVE_DOCS_PLUS_FOUNDER_TIER2',
                  label: 'Help guides + Founder email',
                  subtitle: 'FAQs answer common questions; you handle the rest',
                  icon: <MessageSquare className="h-5 w-5" />,
                },
                {
                  value: 'DIRECT_FOUNDER_CONCIERGE_EMAIL_WHATSAPP',
                  label: 'Direct email / WhatsApp',
                  subtitle: 'Personal high-touch support from the founders',
                  icon: <UserCheck className="h-5 w-5" />,
                },
                {
                  value: 'AI_TRIAGE_CHATBOT_PLUS_HUMAN_FALLBACK',
                  label: 'AI chat + human handoff',
                  subtitle: 'Instant answers 24/7 with founder escalation',
                  icon: <Laptop className="h-5 w-5" />,
                },
                {
                  value: 'DEDICATED_PART_TIME_SUPPORT_AGENT',
                  label: 'Dedicated support person',
                  subtitle: 'Part-time or full-time customer support role',
                  icon: <Users className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  subtitle: 'Custom support model',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),

        // Q2 of 4: Refund / return policy
        () => (
          <>
            <FocusHeading
              title="What is your refund or return policy?"
              subtitle="Pick the policy customers see at checkout."
            />
            <FocusPills<ReturnsAndWarrantyPolicyType>
              selected={returnsPolicy}
              onSelect={setReturnsPolicy}
              otherValue={otherReturnsPolicyText}
              onOtherChange={setOtherReturnsPolicyText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'STATUTORY_14_DAY_COOLING_OFF',
                  label: '14-day statutory cooling-off',
                },
                {
                  value: 'THIRTY_DAY_MONEY_BACK_OR_TRIAL',
                  label: '30-day money-back / trial',
                },
                {
                  value: 'BESPOKE_PERSONALIZED_EXEMPT_TRANSIT_REPLACE',
                  label: 'Bespoke (damage replacement only)',
                },
                {
                  value: 'MILESTONE_ACCEPTANCE_SIGN_OFF',
                  label: 'Milestone sign-off (B2B / service)',
                },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </>
        ),

        // Q3 of 4: Return / refund rate & cost
        () => (
          <>
            <FocusHeading
              title="Roughly what % of orders get refunded or remade?"
              subtitle="Even a small 2%–3% buffer keeps your unit margin honest."
            />
            <FocusSlider
              value={returnRatePct}
              min={0}
              max={25}
              step={0.5}
              suffix="%"
              onChange={setReturnRatePct}
              benchmarkLabel="Use 3% typical startup benchmark"
              onUseBenchmark={() => setReturnRatePct(3)}
              disabled={isVaultReadonly}
            />
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface p-4 text-xs">
              <label className="block">
                <span className="text-slate-500">
                  Cost when a return/remake happens
                </span>
                <div className="num mt-1 flex items-center gap-1 rounded-lg border border-line bg-white px-3 py-2 font-semibold text-slate-900">
                  <span>{currencySym}</span>
                  <input
                    type="number"
                    min={0}
                    disabled={isVaultReadonly}
                    value={costPerReturn}
                    onChange={(e) =>
                      setCostPerReturn(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full text-base outline-none sm:text-sm"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-slate-500">Warranty period (months)</span>
                <div className="num mt-1 flex items-center gap-1 rounded-lg border border-line bg-white px-3 py-2 font-semibold text-slate-900">
                  <input
                    type="number"
                    min={0}
                    disabled={isVaultReadonly}
                    value={warrantyMonths}
                    onChange={(e) =>
                      setWarrantyMonths(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full text-base outline-none sm:text-sm"
                  />
                  <span className="text-slate-400">mo</span>
                </div>
              </label>
            </div>
          </>
        ),

        // Q4 of 4: Quality checks
        () => (
          <>
            <FocusHeading
              title="How do you catch mistakes before customers see them?"
              subtitle="Add 2–3 simple checks or let AI suggest checks tailored to your plan."
            />

            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {qcCheckpoints.length === 0 ? (
                <div className="px-5 py-7 text-center text-sm text-slate-500">
                  Click <strong>Suggest quality checks from my plan</strong>{' '}
                  below, or add your own check.
                </div>
              ) : (
                qcCheckpoints.map((q, idx) => {
                  const patchQc = (patch: Partial<QcCheckpointItem>) => {
                    setQcCheckpoints((prev) =>
                      prev.map((row, j) =>
                        j === idx ? { ...row, ...patch } : row
                      )
                    );
                  };
                  return (
                    <div key={q.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <textarea
                          rows={2}
                          disabled={isVaultReadonly}
                          value={q.checkpointName}
                          onChange={(e) =>
                            patchQc({ checkpointName: e.target.value })
                          }
                          placeholder="Quality check name"
                          className="flex-1 resize-none bg-transparent text-base font-semibold leading-snug text-slate-900 outline-none sm:text-sm"
                        />
                        {!isVaultReadonly ? (
                          <button
                            type="button"
                            onClick={() =>
                              setQcCheckpoints((prev) =>
                                prev.filter((_, j) => j !== idx)
                              )
                            }
                            className="rounded-lg p-1 text-slate-400 hover:bg-surface hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                      <input
                        type="text"
                        disabled={isVaultReadonly}
                        value={q.passFailStandard}
                        onChange={(e) =>
                          patchQc({ passFailStandard: e.target.value })
                        }
                        placeholder="What does 'pass' look like?"
                        className="mt-1.5 w-full rounded-lg border border-line bg-surface/50 px-2.5 py-1.5 text-base text-slate-700 outline-none sm:text-xs"
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <select
                          aria-label="When checked"
                          disabled={isVaultReadonly}
                          value={q.gateTiming}
                          onChange={(e) =>
                            patchQc({
                              gateTiming: e.target.value as QcGateTimingType,
                            })
                          }
                          className="rounded-lg border border-line bg-surface px-2 py-1 text-base text-slate-700 sm:text-xs"
                        >
                          {Object.entries(QC_TIMING_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Check owner"
                          disabled={isVaultReadonly}
                          value={
                            ownerDropdownOptions.some(
                              (o) => o.value === q.ownerRole
                            )
                              ? q.ownerRole
                              : 'Other'
                          }
                          onChange={(e) =>
                            patchQc({ ownerRole: e.target.value })
                          }
                          className="rounded-lg border border-line bg-white px-2 py-1 text-base text-slate-700 sm:text-xs"
                        >
                          {ownerDropdownOptions.map((o) => (
                            <option key={o.value} value={o.value}>
                              Owner: {o.value}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {!isVaultReadonly ? (
              <button
                type="button"
                onClick={() =>
                  setQcCheckpoints((prev) => [
                    ...prev,
                    {
                      id: `qc-${Date.now().toString(36)}`,
                      gateTiming: 'PRE_DISPATCH_FINAL_INSPECTION',
                      checkpointName: '',
                      passFailStandard: '',
                      defectFallbackAction: 'Fix before customer delivery',
                      ownerRole: primaryFounderLabel,
                    },
                  ])
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-700" />
                Add quality check
              </button>
            ) : null}

            <FocusHelpChips
              why="Two or three simple checks before delivery stop bad reviews and costly remakes."
              aiLabel="Suggest quality checks from my plan"
              isAiLoading={isDraftingS4}
              onAiAction={handleDraftStep3Ai}
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },

    /* ---------------------------------------------------------
       STEP 4: COMPLIANCE (3 single questions)
       --------------------------------------------------------- */
    {
      stepLabel: 'Compliance',
      nextStepLabel: 'Blind spots',
      right: renderComplianceRightPanel,
      qs: [
        // Q1 of 3: Regulatory sector
        () => (
          <>
            <FocusHeading
              title="Does your business need special industry licences?"
              subtitle="Pick the regulatory level that applies to what you sell."
            />
            <FocusCards<RegulatorySectorPostureType>
              selected={regSector}
              onSelect={setRegSector}
              otherValue={otherRegSectorText}
              onOtherChange={setOtherRegSectorText}
              disabled={isVaultReadonly}
              options={[
                {
                  value: 'STANDARD_COMMERCIAL_UNREGULATED',
                  label: 'Standard business',
                  subtitle: 'Normal tax, GDPR & consumer rules only',
                  icon: <ShieldCheck className="h-5 w-5" />,
                },
                {
                  value: 'PHYSICAL_PRODUCT_SAFETY_CE_UKCA',
                  label: 'Physical product safety',
                  subtitle: 'CE / UKCA marking, GPSR, or electrical safety',
                  icon: <Package className="h-5 w-5" />,
                },
                {
                  value: 'FOOD_BEV_HYGIENE_HACCP',
                  label: 'Food, drink or cosmetics',
                  subtitle: 'HSE / environmental health & HACCP hygiene',
                  icon: <Store className="h-5 w-5" />,
                },
                {
                  value: 'FINTECH_HEALTH_REGULATED',
                  label: 'Regulated data / finance / health',
                  subtitle: 'FCA / Central Bank, medical, or special-category data',
                  icon: <Building2 className="h-5 w-5" />,
                },
                {
                  value: 'OTHER',
                  label: 'Other',
                  subtitle: 'Custom trade or professional licence',
                  icon: <MoreHorizontal className="h-5 w-5" />,
                },
              ]}
            />
          </>
        ),

        // Q2 of 3: Startup insurance
        () => (
          <>
            <FocusHeading
              title="Which startup insurance cover fits you best?"
              subtitle="Pick a typical bundle to budget an indicative annual figure in Finance."
            />

            {plannedPayeHiresCount > 0 ? (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
                <div className="font-semibold text-amber-900">
                  Team note: Employers’ Liability Insurance required
                </div>
                <p className="mt-1 text-amber-900/85">
                  You have{' '}
                  <strong>{plannedPayeHiresCount} planned PAYE hire(s)</strong>{' '}
                  in Team — make sure Employers’ Liability cover is active
                  before their start date.
                </p>
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-1 gap-2.5">
              {brokers.map((b) => {
                const sel = insuranceProvider === b.name;
                return (
                  <button
                    key={b.name}
                    type="button"
                    disabled={isVaultReadonly}
                    onClick={() => {
                      setInsuranceProvider(b.name);
                      setAnnualInsurance(b.cost);
                      setInsuranceBundle(b.bundle);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                      sel
                        ? 'border-emerald-700 bg-emerald-50/50'
                        : 'border-line bg-white hover:bg-surface'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {b.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {b.desc}
                      </div>
                    </div>
                    <div className="num shrink-0 text-right">
                      <div className="text-sm font-semibold text-slate-900">
                        ~{formatPlanCurrency(b.cost, currency)}/yr
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatPlanCurrency(Math.round(b.cost / 12), currency)}
                        /mo
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                disabled={isVaultReadonly}
                value={insuranceProvider}
                onChange={(e) => setInsuranceProvider(e.target.value)}
                placeholder="Or type custom insurer / broker"
                className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-slate-800 outline-none sm:text-xs"
              />
              <label className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
                <span className="text-slate-500">Annual budget</span>
                <span className="num flex items-center gap-0.5 font-semibold text-slate-900">
                  <span>{currencySym}</span>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    disabled={isVaultReadonly}
                    value={annualInsurance}
                    onChange={(e) =>
                      setAnnualInsurance(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-16 bg-transparent text-right text-base outline-none sm:text-xs"
                  />
                </span>
              </label>
            </div>
          </>
        ),

        // Q3 of 3: Statutory compliance checklist
        () => (
          <>
            <FocusHeading
              title="Which baseline compliance items are already in place?"
              subtitle={`Mark items Verified as you complete them for ${countryPack.countryName}.`}
            />

            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              {complianceItems.map((c, idx) => {
                const isDone =
                  c.status === 'VERIFIED_COMPLETE' ||
                  c.status === 'VERIFIED_ACTIVE';
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 p-4 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900">
                        {c.requirementTitle}
                      </div>
                      {c.regulatoryBody ? (
                        <div className="mt-0.5 text-slate-500">
                          {c.regulatoryBody}
                          {(c.estimatedAnnualCost || 0) > 0
                            ? ` · ${formatPlanCurrency(c.estimatedAnnualCost, currency)}/yr`
                            : ''}
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      disabled={isVaultReadonly}
                      onClick={() =>
                        setComplianceItems((prev) =>
                          prev.map((row, j) =>
                            j === idx
                              ? {
                                  ...row,
                                  status: (isDone
                                    ? 'PLANNED_BEFORE_LAUNCH'
                                    : 'VERIFIED_COMPLETE') as ComplianceItemStatusType,
                                }
                              : row
                          )
                        )
                      }
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-line bg-surface text-slate-600 hover:bg-slate-200/60'
                      }`}
                    >
                      {isDone ? '✓ Verified' : 'Planned'}
                    </button>
                  </div>
                );
              })}
            </div>

            <FocusHelpChips
              why="Grant bodies require valid Tax Clearance and GDPR compliance before releasing funds."
              aiLabel="Suggest compliance checks from my plan"
              isAiLoading={isDraftingS5}
              onAiAction={handleDraftStep4Ai}
              disabled={isVaultReadonly}
            />
          </>
        ),
      ],
    },
  ];

  const activeGroup =
    stepQuestions[Math.min(stepIndex, stepQuestions.length - 1)];
  const safeQ = Math.min(qIndex, activeGroup.qs.length - 1);
  const isLastQInStep = safeQ === activeGroup.qs.length - 1;

  return (
    <FocusSplitLayout
      stepLabel={activeGroup.stepLabel}
      questionIndex={safeQ}
      totalQuestions={activeGroup.qs.length}
      canGoBack={!(stepIndex === 0 && safeQ === 0)}
      nextLabel={
        !isLastQInStep ? 'Next' : `Next: ${activeGroup.nextStepLabel}`
      }
      isSaving={isSaving}
      onBack={() => {
        if (safeQ > 0) {
          setQIndex(safeQ - 1);
        } else if (stepIndex > 0) {
          onStepChange(stepIndex - 1);
        }
      }}
      onNext={async () => {
        if (!isLastQInStep) {
          setQIndex(safeQ + 1);
        } else {
          await persistActiveStep(stepIndex);
          onStepChange(stepIndex + 1);
        }
      }}
      leftContent={activeGroup.qs[safeQ]()}
      rightContent={activeGroup.right()}
      rightTitle={activeGroup.stepLabel}
    />
  );
}
