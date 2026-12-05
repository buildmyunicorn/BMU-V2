// Server-only: imported exclusively from Server Actions / Route Handlers.
import { cookies } from 'next/headers';
import { ACQUISITION_COOKIE, parseAcquisitionCookie, type AcquisitionSource } from './acquisition';

/** Reads the first-touch attribution cookie during signup. Never throws. */
export async function readAcquisitionFromRequestCookies(): Promise<AcquisitionSource | null> {
  try {
    const store = await cookies();
    return parseAcquisitionCookie(store.get(ACQUISITION_COOKIE)?.value);
  } catch {
    return null;
  }
}
