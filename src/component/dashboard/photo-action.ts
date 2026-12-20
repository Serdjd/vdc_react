"use server";

import { revalidatePath } from "next/cache";
import { uploadOwnPhoto } from "@/lib/api/endpoints/members";
import type { FailureCode } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";
import { failure, failureFromError, readField } from "./form-action";

/**
 * The Server Action behind the photo upload of the profile page.
 *
 * It validates the picked file before sending it (JPEG, PNG or WebP up to 5 MB) as multipart
 * `image`, never throws for a rejected write, and reports a stable code the client translates plus
 * the backend message as detail. A successful upload answers with `success` so the form confirms it
 * with the shared status line.
 */

export interface PhotoActionState {
  status: "idle" | "error" | "success";
  code?:
    | "missingPhoto"
    | "invalidPhotoType"
    | "photoTooLarge"
    | FailureCode
    | "offline";
  detail?: string;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function photoAction(
  _previousState: PhotoActionState,
  formData: FormData,
): Promise<PhotoActionState> {
  const image = formData.get("image");

  if (!image || typeof image === "string") return failure("missingPhoto");

  const file = image as File;

  if (file.size === 0) return failure("missingPhoto");
  if (!ALLOWED_TYPES.has(file.type)) return failure("invalidPhotoType");
  if (file.size > MAX_BYTES) return failure("photoTooLarge");

  const body = new FormData();
  body.append("image", file);

  try {
    await uploadOwnPhoto(body);
  } catch (error) {
    return failureFromError(
      error,
      "[dashboard] the backend did not answer the photo upload",
    );
  }

  revalidatePath(`/${localeFrom(formData)}/dashboard/profile`);

  return { status: "success" };
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
