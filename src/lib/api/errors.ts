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
    return this.status === 401;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
