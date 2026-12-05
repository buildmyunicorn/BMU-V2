/**
 * First-touch acquisition attribution (shared, client- and server-safe).
 *
 * The browser stores a sanitized first-touch record in the `spf_acq` cookie when a
 * visitor lands with ?ref= / utm_* params or from an external referrer. On signup
 * (email or Google OAuth) the server reads the cookie, re-sanitizes it, and stores it
 * in users.founder_profile_json.acquisition. No PII is captured.
 */

export const ACQUISITION_COOKIE = 'spf_acq';
export const ACQUISITION_COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

export interface AcquisitionSource {
  ref?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrerHost?: string;
  landingPath?: string;
  firstSeenAt?: string;
}

const SAFE_TOKEN = /[^a-zA-Z0-9._\-/:]/g;

function cleanToken(value: unknown, max = 80): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(SAFE_TOKEN, '').slice(0, max);
  return cleaned || undefined;
}

export function sanitizeAcquisition(input: unknown): AcquisitionSource | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const result: AcquisitionSource = {
    ref: cleanToken(raw.ref),
    utmSource: cleanToken(raw.utmSource),
    utmMedium: cleanToken(raw.utmMedium),
    utmCampaign: cleanToken(raw.utmCampaign),
    referrerHost: cleanToken(raw.referrerHost, 120),
    landingPath: cleanToken(raw.landingPath, 160),
  };
  if (typeof raw.firstSeenAt === 'string' && !Number.isNaN(Date.parse(raw.firstSeenAt))) {
    result.firstSeenAt = new Date(raw.firstSeenAt).toISOString();
  }
  // Drop undefined keys
  for (const key of Object.keys(result) as (keyof AcquisitionSource)[]) {
    if (result[key] === undefined) delete result[key];
  }
  const hasSignal = result.ref || result.utmSource || result.utmCampaign || result.referrerHost;
  return hasSignal ? result : null;
}

export function parseAcquisitionCookie(rawCookieValue: string | undefined | null): AcquisitionSource | null {
  if (!rawCookieValue || rawCookieValue.length > 2000) return null;
  try {
    return sanitizeAcquisition(JSON.parse(decodeURIComponent(rawCookieValue)));
  } catch {
    return null;
  }
}

/** Short human label, e.g. "equity-split-calculator", "linkedin / social", "reddit.com". */
export function formatAcquisitionLabel(source: AcquisitionSource | null | undefined): string | undefined {
  if (!source) return undefined;
  if (source.ref) return source.ref;
  if (source.utmSource) return [source.utmSource, source.utmMedium].filter(Boolean).join(' / ');
  return source.referrerHost;
}
