"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT } from "@/component/ui/field";
import { Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type ProfileActionState, profileAction } from "./profile-action";
import { initials, type ProfileAttendanceView, type ProfileView } from "./view";

/** State of the page before the form was submitted. */
const INITIAL_STATE: ProfileActionState = { status: "idle" };

/** What the statistics paint when there is nothing to divide. */
const NONE = "—";

/** The year the statistics card paints: the most recent one the backend reported. */
function latestAttendance(
  entries: ProfileAttendanceView[],
): ProfileAttendanceView | null {
  let latest: ProfileAttendanceView | null = null;

  for (const entry of entries) {
    if (latest === null || entry.year > latest.year) latest = entry;
  }

  return latest;
}

function PencilIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M4 20h4l10-10-4-4L4 16v4zM14 6l4 4" />
    </svg>
  );
}

/** The large circular avatar: the photo of the proxy when there is one, the initials otherwise. */
function Avatar({ profile }: { profile: ProfileView }) {
  // A photo the proxy could not deliver (a 401/404/502, or an image that fails to decode) falls
  // back to the initials instead of leaving a broken image where the member should be.
  const [failed, setFailed] = useState(false);
  const photoRef = useRef<HTMLImageElement>(null);
  const showingPhoto = profile.photoPath !== null && !failed;

  useEffect(() => {
    const photo = photoRef.current;
    if (!photo || !showingPhoto) return;

    // The fallback listens to the image element directly: `next/image` re-assigns `img.src` from its
    // own resolved URL when it is given an `onError`, which would rewrite the proxy path.
    // An image that already failed before hydration is complete with no intrinsic width, and its
    // error event is gone, so it is checked once on mount.
    if (photo.complete && photo.naturalWidth === 0) setFailed(true);

    function markFailed() {
      setFailed(true);
    }

    photo.addEventListener("error", markFailed);

    return () => photo.removeEventListener("error", markFailed);
  }, [showingPhoto]);

  return (
    <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-soft text-green ring-1 ring-border">
      {showingPhoto ? (
        // The photo is private to the session, so it travels through our own proxy route; the
        // optimizer would fetch the URL server-side without the httpOnly cookies, hence `unoptimized`.
        <Image
          ref={photoRef}
          src={`/api/members/${profile.id}/photo`}
          alt={profile.fullName}
          width={80}
          height={80}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <span className="text-2xl font-semibold" aria-hidden="true">
          {initials(profile.fullName)}
        </span>
      )}
    </div>
  );
}

/**
 * The inline editor of the primary instrument.
 *
 * It owns its `useActionState` and the card mounts it only while the pencil button is pressed, so a
 * failed save closes without leaving its error banner behind for the next time the editor opens.
 */
function PrimaryInstrumentEditor({
  formId,
  lng,
  primary,
  instruments,
  onCancel,
}: {
  formId: string;
  lng: string;
  primary: ProfileView["instruments"][number] | null;
  instruments: ProfileView["instruments"];
  onCancel: () => void;
}) {
  const { t } = useT("app");
  const instrumentId = useId();
  const [state, formAction] = useActionState(profileAction, INITIAL_STATE);

  return (
    <>
      <ErrorBanner
        message={
          state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={state.detail}
      />

      <form id={formId} action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="lng" value={lng} />

        <Field id={instrumentId} label={t("dashboard.profile.instrumentLabel")}>
          <CustomSelect
            id={instrumentId}
            name="playedInstrumentTypeId"
            label={t("dashboard.profile.instrumentLabel")}
            placeholder={t("dashboard.profile.instrumentPlaceholder")}
            noOptionsLabel={t("dashboard.profile.noPlayedInstruments")}
            required
            requiredMessage={t("dashboard.profile.instrumentRequired")}
            defaultValue={primary ? String(primary.id) : ""}
            options={instruments.map((instrument) => ({
              value: String(instrument.id),
              label: instrument.name,
            }))}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton
            label={t("dashboard.profile.instrumentSave")}
            pendingLabel={t("dashboard.forms.working")}
          />
          <Button type="button" onClick={onCancel}>
            {t("dashboard.forms.cancel")}
          </Button>
        </div>
      </form>
    </>
  );
}

/** The signed-in member's own profile: who they are, their instrument and their attendance. */
export default function Profile({ profile }: { profile: ProfileView | null }) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  // The card opens read-only: the editor is mounted only while its pencil button is pressed.
  const [editing, setEditing] = useState(false);

  const formId = useId();
  const statsId = useId();

  if (profile === null) {
    return (
      <Card className="px-5 py-10 text-center">
        <p className="text-ink text-sm">{t("dashboard.profile.unavailable")}</p>
      </Card>
    );
  }

  const primary =
    profile.instruments.find((instrument) => instrument.primary) ?? null;
  const hasInstruments = profile.instruments.length > 0;
  const latest = latestAttendance(profile.attendance);
  const convoked = latest?.convoked ?? 0;
  const attended = latest?.attended ?? 0;
  const percentage = convoked > 0 ? Math.round((attended / convoked) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar profile={profile} />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-ink text-2xl font-semibold">
            {profile.fullName}
          </h1>
          <p className="text-ink-2 text-sm">{profile.section}</p>
        </div>
      </div>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className={LABEL_TEXT}>
            {t("dashboard.profile.primaryInstrument")}
          </span>
          {hasInstruments ? (
            <>
              <Tag tone="ok">
                {primary
                  ? primary.name
                  : t("dashboard.profile.noPrimaryInstrument")}
              </Tag>
              {!editing && (
                <Button
                  type="button"
                  aria-label={t("dashboard.profile.editInstrument")}
                  aria-expanded={false}
                  aria-controls={formId}
                  onClick={() => setEditing(true)}
                  className="px-2.5"
                >
                  <PencilIcon />
                </Button>
              )}
            </>
          ) : (
            <p className="text-ink-2 text-sm">
              {t("dashboard.profile.noPlayedInstruments")}
            </p>
          )}
        </div>

        {editing && hasInstruments && (
          <PrimaryInstrumentEditor
            formId={formId}
            lng={lng}
            primary={primary}
            instruments={profile.instruments}
            onCancel={() => setEditing(false)}
          />
        )}
      </Card>

      <section className="flex flex-col gap-3" aria-labelledby={statsId}>
        <h2 id={statsId} className="text-ink text-base font-medium">
          {t("dashboard.profile.statsTitle")}
        </h2>

        <Card className="flex flex-col gap-3 p-4 sm:p-5">
          {latest === null ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.profile.noAttendance")}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-ink text-sm font-medium">
                  {t("dashboard.profile.rehearsals")}
                  <span className="text-ink-2 ml-2 text-xs font-normal tabular-nums">
                    {latest.year}
                  </span>
                </h3>
                <p className="text-ink text-sm font-semibold tabular-nums">
                  {convoked > 0
                    ? t("dashboard.profile.attendancePercentage", {
                        value: percentage,
                      })
                    : NONE}
                </p>
              </div>

              <div
                role="progressbar"
                aria-label={t("dashboard.profile.attendanceLabel")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                className="h-2 w-full overflow-hidden rounded-full bg-green-soft"
              >
                <div
                  className="h-full rounded-full bg-green"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <p className="text-ink-2 text-sm tabular-nums">
                {t("dashboard.profile.rehearsalCount", { attended, convoked })}
              </p>
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
