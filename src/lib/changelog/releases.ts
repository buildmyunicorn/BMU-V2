export type ReleaseHighlightTag = 'NEW' | 'IMPROVED' | 'FIX';

export interface ReleaseHighlight {
  tag: ReleaseHighlightTag;
  title: string;
  description: string;
}

export interface PlatformRelease {
  version: string;
  date: string; // ISO YYYY-MM-DD
  badge: string;
  subject: string;
  headline: string;
  intro: string;
  highlights: ReleaseHighlight[];
  ctaLabel: string;
  ctaPath: string; // Relative path joined with appUrl, e.g. '/workspace'
  closingNote: string;
}

/**
 * Single source of truth for Startup Preflight platform updates.
 * Keep the newest release at index 0 — Admin → System Emails → Platform Updates
 * automatically pre-loads the latest unsent release from this list.
 */
export const PLATFORM_RELEASES: PlatformRelease[] = [
  {
    version: '2.0.0',
    date: '2026-12-03',
    badge: 'STARTUP PREFLIGHT 2.0',
    subject: 'What’s New in Startup Preflight 2.0 — Focus Canvas is Live',
    headline: 'A Cleaner, Faster Startup Preflight 2.0 is Live',
    intro:
      'Thank you for testing Startup Preflight and sharing your feedback. We have just shipped our biggest platform upgrade yet — redesigning all 46 workspace surfaces into a distraction-free Focus Canvas built for serious founders and grant applications.',
    highlights: [
      {
        tag: 'NEW',
        title: 'Focus Canvas Across All 12 Modules (46 Surfaces)',
        description:
          'Every module from Ideation (Module A) through Business Plan & Grant Compiler (Module L) now runs on our new Sovereign Slate & Emerald Focus Canvas — clearer step navigation, cleaner underwriting diagnostics, and faster loading.',
      },
      {
        tag: 'NEW',
        title: 'Open Questions Parking Lot Workflow',
        description:
          'Stuck on a number or assumption? Park it in one click without losing momentum, review parked items from your workspace sidebar, and resolve them cleanly when you are ready.',
      },
      {
        tag: 'IMPROVED',
        title: 'AI Business Plan & Pre-Flight Grant Compiler',
        description:
          'Improved synthesis accuracy and stability in Module L when compiling your financial model, survey evidence, and narrative into official IE LEO, Innovate UK, Start Up Loans, and SEIS/EIS packs.',
      },
      {
        tag: 'FIX',
        title: 'Auto-Save Reliability & Setup Persistence',
        description:
          'Resolved an issue where early progress could be missed if you left before finishing initial setup, plus smoother auto-save and cohort portal stability across sessions.',
      },
    ],
    ctaLabel: 'Open Your Workspace',
    ctaPath: '/workspace',
    closingNote:
      'We would love your honest feedback on the 2.0 redesign — hit reply to this email and let us know what feels great or if you spot anything rough. Every reply goes directly to Tom.',
  },
  {
    version: '1.9.0',
    date: '2026-11-20',
    badge: 'PLATFORM UPDATE',
    subject: 'Startup Preflight Update — Auto-Save, Surveys & Cohort Portal Fixes',
    headline: 'Smoother Auto-Save, Survey Improvements & Security Hardening',
    intro:
      'A quick round of quality-of-life improvements based on early tester feedback to make your day-to-day planning faster and more dependable.',
    highlights: [
      {
        tag: 'IMPROVED',
        title: 'Automatic Background Saving Across Modules',
        description:
          'Your inputs now persist smoothly as you work across modules without needing to manually click save on every field.',
      },
      {
        tag: 'FIX',
        title: 'Customer Validation Survey & Waitlist Polish',
        description:
          'Fixed edge cases on public Mom-Test survey submission pages and improved response syncing back into Module C.',
      },
      {
        tag: 'IMPROVED',
        title: 'Cohort Portal & Security Hardening',
        description:
          'Expanded accelerator cohort onboarding stability and completed a full security & session hardening pass across the platform.',
      },
    ],
    ctaLabel: 'Continue Your Startup Plan',
    ctaPath: '/workspace',
    closingNote:
      'Spot a bug or have a feature request? Just reply to this email and let us know.',
  },
];

export function getLatestPlatformRelease(): PlatformRelease {
  return PLATFORM_RELEASES[0];
}
