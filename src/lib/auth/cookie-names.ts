/**
 * Cookie names for the server-side session.
 *
 * Kept in a standalone module with no imports so both `next/headers` consumers and the Edge
 * middleware can share them.
 */

export const ACCESS_TOKEN_COOKIE = "vdc_access_token";
export const REFRESH_TOKEN_COOKIE = "vdc_refresh_token";
export const SESSION_EXPIRES_AT_COOKIE = "vdc_session_expires_at";
