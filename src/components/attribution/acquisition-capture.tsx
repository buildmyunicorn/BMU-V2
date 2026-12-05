'use client';

import { useEffect } from 'react';
import {
  ACQUISITION_COOKIE,
  ACQUISITION_COOKIE_MAX_AGE,
  sanitizeAcquisition,
} from '@/lib/attribution/acquisition';

/**
 * Captures first-touch acquisition (?ref=, utm_*, or external referrer) into a
 * first-party cookie so signups can be attributed to the channel/tool that drove them.
 * First touch wins: an existing cookie is never overwritten. Renders nothing.
 */
export function AcquisitionCapture() {
  useEffect(() => {
    try {
      if (document.cookie.split('; ').some((c) => c.startsWith(`${ACQUISITION_COOKIE}=`))) return;

      const params = new URLSearchParams(window.location.search);
      let referrerHost: string | undefined;
      if (document.referrer) {
        const host = new URL(document.referrer).hostname;
        if (host && host !== window.location.hostname) referrerHost = host;
      }

      const record = sanitizeAcquisition({
        ref: params.get('ref') ?? undefined,
        utmSource: params.get('utm_source') ?? undefined,
        utmMedium: params.get('utm_medium') ?? undefined,
        utmCampaign: params.get('utm_campaign') ?? undefined,
        referrerHost,
        landingPath: window.location.pathname,
        firstSeenAt: new Date().toISOString(),
      });
      if (!record) return;

      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${ACQUISITION_COOKIE}=${encodeURIComponent(JSON.stringify(record))}; path=/; max-age=${ACQUISITION_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
    } catch {
      // Attribution must never break the page
    }
  }, []);

  return null;
}
