/**
 * Shared Business-Model Archetype Classifier
 *
 * Driven by the Industry / Business Model selected at onboarding (and refined
 * by Module D's product form factor if chosen). Used across Modules B–K so
 * non-SaaS founders (makers, physical goods, retail/hospitality, services,
 * trades, hardware) never see irrelevant SaaS-only tiles, metrics, or examples
 * (e.g. "Cloud / AI API limits", "Pay per seat / API call", "ARR/MRR",
 * "Multi-region cloud & backups", "B2B SaaS launching in Month 2").
 */

export type BusinessModelArchetype =
  | 'SAAS_SOFTWARE'
  | 'APP_MARKETPLACE'
  | 'PHYSICAL_PRODUCT'
  | 'SERVICE_AGENCY'
  | 'HARDWARE_DEEPTECH'
  | 'LOCAL_BRICK_MORTAR';

export interface BusinessModelProfile {
  archetype: BusinessModelArchetype;
  /** True only for software/SaaS/app/digital-marketplace ventures */
  isSaaS: boolean;
  /** True for any non-software business (physical, craft, local venue, service, hardware) */
  isNonSaaS: boolean;
  /** True for tangible goods, craft, retail, food & drink, brick & mortar, or hardware */
  isPhysical: boolean;
  /** True for service, agency, consulting, trades, coaching */
  isService: boolean;
  /** True for hardware, MedTech, DeepTech */
  isDeepTech: boolean;
  /** True for cafés, shops, clinics, hospitality, local brick & mortar */
  isLocalVenue: boolean;
  /** Plain-English label for "Tech & hosting" overhead line */
  softwareToolsOverheadLabel: string;
  /** Plain-English label for "Work package" in Product & Grants */
  workPackageNoun: string;
  /** Plain-English label for "Proof gate" */
  proofGateNoun: string;
  /** Plain-English label for "Marketplace / App Store" channel */
  marketplaceChannelLabel: string;
}

export function getBusinessModelProfile(
  industryCategory?: string | null,
  formFactor?: string | null
): BusinessModelProfile {
  const ind = (industryCategory || '').trim().toLowerCase();
  const ff = (formFactor || '').trim().toLowerCase();
  const combined = `${ind} ${ff}`;

  let archetype: BusinessModelArchetype = 'SAAS_SOFTWARE';

  // 1. Explicit onboarding industry matches first (highest signal)
  if (
    ind.includes('physical product') ||
    ind.includes('e-commerce') ||
    ind.includes('ecommerce') ||
    ind.includes('food & drink') ||
    ind.includes('food and drink') ||
    ind.includes('craft') ||
    ind.includes('consumer goods') ||
    ind.includes('manufacturing') ||
    ind.includes('retail') ||
    ff.includes('physical_goods') ||
    ff.includes('ecommerce')
  ) {
    archetype = 'PHYSICAL_PRODUCT';
  } else if (
    ind.includes('brick & mortar') ||
    ind.includes('brick and mortar') ||
    ind.includes('hospitality') ||
    ind.includes('local business') ||
    ind.includes('café') ||
    ind.includes('cafe') ||
    ind.includes('restaurant') ||
    ind.includes('salon') ||
    ind.includes('clinic') ||
    ind.includes('studio') ||
    ff.includes('venue')
  ) {
    archetype = 'LOCAL_BRICK_MORTAR';
  } else if (
    ind.includes('service') ||
    ind.includes('agency') ||
    ind.includes('consulting') ||
    ind.includes('freelance') ||
    ind.includes('trades') ||
    ind.includes('coaching') ||
    ff.includes('productized_service')
  ) {
    archetype = 'SERVICE_AGENCY';
  } else if (
    ind.includes('hardware') ||
    ind.includes('medtech') ||
    ind.includes('deeptech') ||
    ind.includes('iot') ||
    ff.includes('hardware')
  ) {
    archetype = 'HARDWARE_DEEPTECH';
  } else if (
    ind.includes('marketplace') ||
    ind.includes('consumer app') ||
    ff.includes('marketplace')
  ) {
    archetype = 'APP_MARKETPLACE';
  } else if (
    ind.includes('saas') ||
    ind.includes('software') ||
    ind.includes('ai app') ||
    ind.includes('web app') ||
    ind.includes('mobile app') ||
    ff.includes('saas') ||
    ff.includes('web_app') ||
    ff.includes('mobile_app')
  ) {
    archetype = 'SAAS_SOFTWARE';
  } else if (combined.trim().length > 0) {
    // Custom "Other" industry text — only treat as SaaS if software keywords are present
    const hasSoftwareSignal =
      /\b(saas|software|app|api|ai|platform|cloud|fintech|healthtech|edtech|plugin|extension|digital tool)\b/i.test(
        combined
      );
    archetype = hasSoftwareSignal ? 'SAAS_SOFTWARE' : 'PHYSICAL_PRODUCT';
  }

  const isSaaS =
    archetype === 'SAAS_SOFTWARE' || archetype === 'APP_MARKETPLACE';
  const isPhysical =
    archetype === 'PHYSICAL_PRODUCT' ||
    archetype === 'LOCAL_BRICK_MORTAR' ||
    archetype === 'HARDWARE_DEEPTECH';
  const isService = archetype === 'SERVICE_AGENCY';
  const isDeepTech = archetype === 'HARDWARE_DEEPTECH';
  const isLocalVenue = archetype === 'LOCAL_BRICK_MORTAR';

  return {
    archetype,
    isSaaS,
    isNonSaaS: !isSaaS,
    isPhysical,
    isService,
    isDeepTech,
    isLocalVenue,
    softwareToolsOverheadLabel: isSaaS
      ? 'Cloud hosting, software & APIs'
      : isPhysical
        ? 'Website, online shop & tools'
        : 'Website, booking & business tools',
    workPackageNoun:
      isSaaS || isDeepTech ? 'Work package' : 'Launch milestone',
    proofGateNoun:
      isSaaS || isDeepTech ? 'proof gate' : 'done check',
    marketplaceChannelLabel: isSaaS
      ? 'Marketplace / App Store'
      : isPhysical
        ? 'Online marketplaces (Etsy / Amazon)'
        : 'Directories & partner platforms',
  };
}
