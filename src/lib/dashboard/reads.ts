import { redirect } from "next/navigation";
import { isApiError } from "@/lib/api";
import { sessionRefreshPath } from "@/lib/auth/refresh";
import { refreshWasAttempted } from "@/lib/auth/session";

/**
 * Session options for a read that runs during a server render.
 *
 * Next refuses cookie writes during a render, so a read made here must never rotate the session:
 * the rotated cookies could not be persisted and the browser would keep an already invalidated
 * refresh token. The deadline keeps a backend that accepts the connection and never answers from
 * holding the render open forever.
 */
export const RENDER_SAFE = {
  mayRotateSession: false,
  timeoutMs: 5000,
} as const;

/**
 * Runs one backend read for a page that has to open regardless of the backend.
 *
 * Returns `null` when the backend cannot answer, so the page renders its unavailable state instead
 * of failing. A rejected session is the one case that does not degrade: the render cannot rotate
 * cookies, so the browser is handed to the refresh route with `next` as its destination.
 */
export async function renderRead<T>(
  read: () => Promise<T>,
  next: string,
  label: string,
): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    await redirectIfRejected(error, next);
    console.error(`[dashboard] ${label}`, error);
    return null;
  }
}

/**
 * `renderRead` for a read whose failure is an expected alternative rather than a defect.
 *
 * The settings page uses it for the admin catalog readers: a backend that does not expose them
 * still has the public one, and that is not worth an error line.
 */
export async function quietRead<T>(
  read: () => Promise<T>,
  next: string,
): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    await redirectIfRejected(error, next);
    return null;
  }
}

/** Sends a rejected session to the refresh route; never rotates from a render. */
async function redirectIfRejected(error: unknown, next: string): Promise<void> {
  if (!isApiError(error) || !error.isUnauthorized) return;
  if (await refreshWasAttempted()) return;

  redirect(sessionRefreshPath(next));
}
