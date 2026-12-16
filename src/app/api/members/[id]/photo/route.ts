import { type NextRequest, NextResponse } from "next/server";
import { apiRequestBytes } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";

/**
 * `GET /api/members/[id]/photo` — proxies the photo of a member from the authenticated backend.
 *
 * The backend answers the image bytes to an authenticated call, and a plain `<img>` cannot carry the
 * httpOnly session cookies, so this route hands the browser the same bytes with the content type
 * the backend declared, but only when that type is an image: any other upstream type (an HTML
 * error page, say) is answered as `application/octet-stream` instead of being forwarded. The call
 * carries a bounded timeout, so a stalled backend cannot hold the proxy request open. Nothing is
 * cached: the photo is private to the session.
 */
export const dynamic = "force-dynamic";

/** How long the proxy waits on the backend before it gives up. */
const UPSTREAM_TIMEOUT_MS = 5000;

/** The type the browser is told to expect: the upstream image type, or opaque bytes otherwise. */
function contentTypeFor(contentType: string | null): string {
  const mediaType = (contentType ?? "").split(";")[0]?.trim().toLowerCase();

  return mediaType?.startsWith("image/")
    ? mediaType
    : "application/octet-stream";
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const memberId = Number(id);

  if (!Number.isInteger(memberId) || memberId <= 0) {
    return new NextResponse(null, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const photo = await apiRequestBytes(`/members/${memberId}/photo`, {
      timeoutMs: UPSTREAM_TIMEOUT_MS,
    });

    return new NextResponse(photo.bytes, {
      status: photo.status,
      headers: {
        "Content-Type": contentTypeFor(photo.contentType),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const status = isApiError(error) ? error.status : 502;
    const answer = status >= 400 && status < 600 ? status : 502;

    // A 4xx is the caller's own condition and stays quiet; an upstream server failure, or a failure
    // that never reached the backend, is logged so it can be diagnosed. The log carries only the
    // member id, the status and the error message: the upstream body may hold session details.
    if (!isApiError(error) || error.status >= 500) {
      console.error(
        `[dashboard] could not proxy the photo of member ${memberId} (status ${answer})`,
        error instanceof Error ? error.message : "unknown error",
      );
    }

    return new NextResponse(null, {
      status: answer,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
