/**
 * Errors raised by the auth API client.
 *
 * `ApiConfigError` is a programming or deployment mistake: the client cannot build a URL.
 * `ApiError` is a real answer from the backend and carries the status plus the decoded body so
 * callers (server actions, pages) can turn it into a user-facing message.
 */

export class ApiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiConfigError";
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  /** True when the backend rejected the request because the caller is not authenticated. */
  get isUnauthorized(): boolean {
    return isAuthenticationFailure(this.status, this.body);
  }
}

/**
 * Body fields the backend uses to explain a rejection, most useful first.
 *
 * The contract answers failures with a `ProblemDetail`, whose `detail` is the specific reason and
 * whose `title` is the generic one; the older endpoints answer with `message`/`error`. Both are
 * read, the problem fields winning so a caller shows the backend's own explanation.
 */
export const EXPLANATION_FIELDS = [
  "detail",
  "title",
  "message",
  "error",
  "description",
] as const;

/** How a rejected call is shown to the user, decided by the status of the answer. */
export type FailureCode = "invalid" | "forbidden" | "notFound" | "backend";

/**
 * The stable code a Server Action reports for a rejected write.
 *
 * Classification is by status alone: `400`/`422` mean the request was unacceptable, `403` means the
 * caller is not allowed, `404` means the record is gone, and anything else (including an error that
 * never reached the backend) is the generic backend failure. Whether a `403` really is an expired
 * token is a rotation question, not a copy question, so it stays with `isAuthenticationFailure`.
 */
export function failureCodeFor(error: unknown): FailureCode {
  if (!isApiError(error)) return "backend";

  switch (error.status) {
    case 400:
    case 422:
      return "invalid";
    case 403:
      return "forbidden";
    case 404:
      return "notFound";
    default:
      return "backend";
  }
}

/** Wording this backend uses when the JWT it received is no longer valid. */
const EXPIRED_TOKEN_PATTERN =
  /\bjwt\b[^.]{0,40}\bexpired\b|\bexpired\b[^.]{0,40}\bjwt\b/i;

/**
 * True when the answer means "this caller is not authenticated" rather than "this caller is not
 * allowed".
 *
 * `401` already says it. This backend answers `403 Forbidden` when the received JWT has expired,
 * and a genuine permission denial carries the same status, so only the token-expiry wording of the
 * body is treated as an authentication failure: a real `403` keeps its meaning.
 */
export function isAuthenticationFailure(
  status: number,
  body: unknown,
): boolean {
  if (status === 401) return true;
  if (status !== 403) return false;

  return mentionsExpiredToken(body);
}

function mentionsExpiredToken(body: unknown): boolean {
  if (typeof body === "string") return EXPIRED_TOKEN_PATTERN.test(body);
  if (!body || typeof body !== "object") return false;

  const record = body as Record<string, unknown>;

  for (const field of EXPLANATION_FIELDS) {
    const value = record[field];

    if (typeof value === "string" && EXPIRED_TOKEN_PATTERN.test(value)) {
      return true;
    }
  }

  return false;
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
