/**
 * Public URL constants for legal pages and the web site.
 *
 * Replace the placeholder values once the web/ site is deployed
 * (Vercel / GitHub Pages). See Phase 4 manual steps.
 */

// Set this to the deployed HTTPS site URL when web/ is published.
const SITE_URL: string | null = 'https://spotdelhi.vercel.app';

export const Links = {
  /** Root of the public web site. */
  site: SITE_URL,

  /** Privacy policy page. */
  privacyPolicy: SITE_URL ? `${SITE_URL}/privacy.html` : null,

  /** Terms of service page. */
  terms: SITE_URL ? `${SITE_URL}/terms.html` : null,

  /**
   * Account deletion help page — also used in the Play Store
   * "Data safety" account deletion URL.
   */
  deleteAccount: SITE_URL ? `${SITE_URL}/delete-account.html` : null,
} as const;


/** Falls back to the native link until the public site is configured. */
export function eventShareLinks(id: string) {
  const app = `spotrn://event/${encodeURIComponent(id)}`;
  return { app, web: Links.site ? `${Links.site}/e/${encodeURIComponent(id)}` : null };
}
