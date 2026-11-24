/**
 * Cookie names for the server-side session.
 *
 * Kept in a standalone module with no imports so both `next/headers` consumers and the Edge
 * middleware can share them.
 */

export const ACCESS_TOKEN_COOKIE = "vdc_access_token";
export const REFRESH_TOKEN_COOKIE = "vdc_refresh_token";
export const SESSION_EXPIRES_AT_COOKIE = "vdc_session_expires_at";

/**
 * Marks that the browser was already sent through the refresh route.
 *
 * Without it, a session that rotates successfully and is still rejected by the backend would bounce
 * between the page and the route forever: the page redirects because the answer was
 * unauthenticated, the route rotates and sends it back, and the page asks again.
 */
export const REFRESH_ATTEMPT_COOKIE = "vdc_refresh_attempt";
