"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT, TextInput } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import { Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type PhotoActionState, photoAction } from "./photo-action";
import { type ProfileActionState, profileAction } from "./profile-action";
import {
  type ProfileDetailsActionState,
  profileDetailsAction,
} from "./profile-details-action";
import {
  initials,
  type Option,
  optionLabel,
  type ProfileAttendanceView,
  type ProfileView,
} from "./view";

/** State of the page before the form was submitted. */
const INITIAL_STATE: ProfileActionState = { status: "idle" };

/** State of the photo form before it was submitted. */
const PHOTO_INITIAL_STATE: PhotoActionState = { status: "idle" };

/** State of the personal-details form before it was submitted. */
const DETAILS_INITIAL_STATE: ProfileDetailsActionState = { status: "idle" };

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

function CrossIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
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

interface SelectedInstrument {
  id: number;
  name: string;
}

/**
 * The inline editor of the instruments the member plays and which one is the primary.
 *
 * It owns its `useActionState` and the card mounts it only while the pencil button is pressed, so a
 * failed save closes without leaving its error banner behind for the next time the editor opens.
 */
function PlayedInstrumentsEditor({
  formId,
  lng,
  instruments,
  options,
  onCancel,
}: {
  formId: string;
  lng: string;
  instruments: ProfileView["instruments"];
  options: Option[];
  onCancel: () => void;
}) {
  const { t } = useT("app");
  const addFieldId = useId();
  const primaryFieldId = useId();
  const [state, formAction, pending] = useActionState(
    profileAction,
    INITIAL_STATE,
  );
  const inactiveSuffix = t("dashboard.forms.inactive");

  const [selected, setSelected] = useState<SelectedInstrument[]>(() =>
    instruments.map((instrument) => ({
      id: instrument.id,
      name: instrument.name,
    })),
  );
  const [primary, setPrimary] = useState<number | null>(() => {
    const current = instruments.find((instrument) => instrument.primary);
    return current?.id ?? instruments[0]?.id ?? null;
  });

  function labelFor(id: number, fallback: string): string {
    const option = options.find((entry) => entry.id === id);
    return option ? optionLabel(option, inactiveSuffix) : fallback;
  }

  function add(value: string) {
    const id = Number(value);
    const option = options.find((entry) => entry.id === id);
    if (!option) return;

    setSelected((current) =>
      current.some((instrument) => instrument.id === id)
        ? current
        : [...current, { id, name: option.label }],
    );
    setPrimary((current) => current ?? id);
  }

  function remove(id: number) {
    if (selected.length <= 1) return;

    const next = selected.filter((instrument) => instrument.id !== id);
    setSelected(next);
    if (primary === id) setPrimary(next[0]?.id ?? null);
  }

  const selectedIds = new Set(selected.map((instrument) => instrument.id));
  const addable = options
    .filter((option) => !option.inactive && !selectedIds.has(option.id))
    .map((option) => ({
      value: String(option.id),
      label: optionLabel(option, inactiveSuffix),
    }));
  const primaryOptions = selected.map((instrument) => ({
    value: String(instrument.id),
    label: labelFor(instrument.id, instrument.name),
  }));

  return (
    <>
      <ErrorBanner
        message={
          !pending && state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={!pending ? state.detail : undefined}
      />

      <StatusLine
        message={
          !pending && state.status === "success"
            ? t("dashboard.forms.saved")
            : null
        }
      />

      <form id={formId} action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="lng" value={lng} />
        {selected.map((instrument) => (
          <input
            key={instrument.id}
            type="hidden"
            name="playedInstrumentTypeIds"
            value={instrument.id}
          />
        ))}

        <div className="flex flex-col gap-2">
          <span className={LABEL_TEXT}>
            {t("dashboard.profile.instrumentsTitle")}
          </span>
          {selected.length === 0 ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.profile.noInstrumentsNote")}
            </p>
          ) : (
            <ul className="flex flex-wrap items-center gap-2">
              {selected.map((instrument) => (
                <li key={instrument.id} className="flex">
                  <Tag
                    tone={instrument.id === primary ? "ok" : "neutral"}
                    className="min-h-6 gap-1 pr-0.5"
                  >
                    {labelFor(instrument.id, instrument.name)}
                    <button
                      type="button"
                      disabled={selected.length <= 1}
                      onClick={() => remove(instrument.id)}
                      aria-label={t("dashboard.profile.removeInstrumentLabel", {
                        name: instrument.name,
                      })}
                      className="-my-1 ml-0.5 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <CrossIcon />
                    </button>
                  </Tag>
                </li>
              ))}
            </ul>
          )}

          <Field id={addFieldId} label={t("dashboard.profile.addInstrument")}>
            <CustomSelect
              id={addFieldId}
              label={t("dashboard.profile.addInstrument")}
              value=""
              options={addable}
              onChange={add}
              placeholder={t("dashboard.profile.addInstrumentPlaceholder")}
              noOptionsLabel={t("dashboard.profile.noAddableInstruments")}
            />
          </Field>
        </div>

        <Field
          id={primaryFieldId}
          label={t("dashboard.profile.instrumentLabel")}
        >
          <CustomSelect
            id={primaryFieldId}
            name="primaryPlayedInstrumentTypeId"
            label={t("dashboard.profile.instrumentLabel")}
            value={primary !== null ? String(primary) : ""}
            options={primaryOptions}
            onChange={(value) =>
              setPrimary(value === "" ? null : Number(value))
            }
            placeholder={t("dashboard.profile.instrumentPlaceholder")}
            noOptionsLabel={t("dashboard.profile.noInstrumentsNote")}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton
            label={t("dashboard.profile.saveInstruments")}
            pendingLabel={t("dashboard.forms.working")}
            disabled={selected.length === 0}
          />
          <Button type="button" onClick={onCancel}>
            {t("dashboard.forms.cancel")}
          </Button>
        </div>
      </form>
    </>
  );
}

/** The one read-only field of the personal-details description list. */
function PersonalField({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className={LABEL_TEXT}>{label}</dt>
      <dd className="text-ink text-sm">{value || NONE}</dd>
    </div>
  );
}

/**
 * The photo upload of the profile header.
 *
 * It owns its `useActionState`, so a failed upload's banner or a save's confirmation stays with the
 * form that submitted it.
 */
function PhotoForm({ lng }: { lng: string }) {
  const { t } = useT("app");
  const fileId = useId();
  const [state, formAction, pending] = useActionState(
    photoAction,
    PHOTO_INITIAL_STATE,
  );

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="lng" value={lng} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={fileId} className={LABEL_TEXT}>
          {t("dashboard.profile.changePhoto")}
        </label>
        <input
          id={fileId}
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="max-w-full text-sm text-ink-2"
        />
        <SubmitButton
          label={t("dashboard.profile.uploadPhoto")}
          pendingLabel={t("dashboard.forms.working")}
        />
      </div>
      <ErrorBanner
        message={
          !pending && state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={!pending ? state.detail : undefined}
      />
      <StatusLine
        message={
          !pending && state.status === "success"
            ? t("dashboard.forms.saved")
            : null
        }
      />
    </form>
  );
}

/**
 * The inline editor of the member's own name, phone and email.
 *
 * It owns its `useActionState` and the card mounts it only while the pencil button is pressed, so a
 * failed save closes without leaving its error banner behind for the next time the editor opens.
 */
function PersonalDetailsEditor({
  formId,
  lng,
  profile,
  onCancel,
}: {
  formId: string;
  lng: string;
  profile: ProfileView;
  onCancel: () => void;
}) {
  const { t } = useT("app");
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const [state, formAction, pending] = useActionState(
    profileDetailsAction,
    DETAILS_INITIAL_STATE,
  );

  return (
    <>
      <ErrorBanner
        message={
          !pending && state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={!pending ? state.detail : undefined}
      />

      <StatusLine
        message={
          !pending && state.status === "success"
            ? t("dashboard.forms.saved")
            : null
        }
      />

      <form id={formId} action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="lng" value={lng} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id={nameId} label={t("dashboard.forms.member.name")}>
            <TextInput
              id={nameId}
              name="fullName"
              required
              maxLength={120}
              defaultValue={profile.fullName}
            />
          </Field>

          <Field id={phoneId} label={t("dashboard.forms.member.phone")}>
            <TextInput
              id={phoneId}
              name="phone"
              required
              maxLength={12}
              inputMode="tel"
              defaultValue={profile.phone ?? ""}
            />
          </Field>

          <Field id={emailId} label={t("dashboard.forms.invite.email")}>
            <TextInput
              id={emailId}
              name="email"
              type="email"
              required
              defaultValue={profile.email ?? ""}
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton
            label={t("dashboard.profile.savePersonal")}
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

/** The signed-in member's own profile: who they are, their instruments and their attendance. */
export default function Profile({ profile }: { profile: ProfileView | null }) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  // The card opens read-only: the editor is mounted only while its pencil button is pressed.
  const [editing, setEditing] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(false);

  const formId = useId();
  const detailsFormId = useId();
  const personalTitleId = useId();
  const statsId = useId();

  if (profile === null) {
    return (
      <Card className="px-5 py-10 text-center">
        <p className="text-ink text-sm">{t("dashboard.profile.unavailable")}</p>
      </Card>
    );
  }

  const hasInstruments = profile.instruments.length > 0;
  const latest = latestAttendance(profile.attendance);
  const convoked = latest?.convoked ?? 0;
  const attended = latest?.attended ?? 0;
  const percentage = convoked > 0 ? Math.round((attended / convoked) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-ink text-2xl font-semibold">
              {profile.fullName}
            </h1>
            <p className="text-ink-2 text-sm">{profile.section}</p>
          </div>
          <PhotoForm lng={lng} />
        </div>
      </div>

      <Card
        as="section"
        aria-labelledby={personalTitleId}
        className="flex flex-col gap-4 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={personalTitleId} className="text-ink text-base font-medium">
            {t("dashboard.profile.personalTitle")}
          </h2>
          {!editingPersonal && (
            <Button
              type="button"
              aria-label={t("dashboard.profile.editPersonal")}
              aria-expanded={false}
              aria-controls={detailsFormId}
              onClick={() => setEditingPersonal(true)}
              className="px-2.5"
            >
              <PencilIcon />
            </Button>
          )}
        </div>

        {editingPersonal ? (
          <PersonalDetailsEditor
            formId={detailsFormId}
            lng={lng}
            profile={profile}
            onCancel={() => setEditingPersonal(false)}
          />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-3">
            <PersonalField
              label={t("dashboard.forms.member.name")}
              value={profile.fullName}
            />
            <PersonalField
              label={t("dashboard.forms.member.phone")}
              value={profile.phone}
            />
            <PersonalField
              label={t("dashboard.forms.invite.email")}
              value={profile.email}
            />
          </dl>
        )}
      </Card>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className={LABEL_TEXT}>
            {t("dashboard.profile.instrumentsTitle")}
          </span>
          {hasInstruments ? (
            <ul className="flex flex-wrap items-center gap-2">
              {profile.instruments.map((instrument) => (
                <li key={instrument.id} className="flex">
                  <Tag tone={instrument.primary ? "ok" : "neutral"}>
                    {instrument.name}
                    {instrument.primary && (
                      <span className="ml-1.5 font-normal">
                        {t("dashboard.profile.primaryMarker")}
                      </span>
                    )}
                  </Tag>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2 text-sm">
              {t("dashboard.profile.noInstrumentsNote")}
            </p>
          )}
          {!editing && (
            <Button
              type="button"
              aria-label={t("dashboard.profile.editInstruments")}
              aria-expanded={false}
              aria-controls={formId}
              onClick={() => setEditing(true)}
              className="px-2.5"
            >
              <PencilIcon />
            </Button>
          )}
        </div>

        {editing && (
          <PlayedInstrumentsEditor
            formId={formId}
            lng={lng}
            instruments={profile.instruments}
            options={profile.instrumentOptions}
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
