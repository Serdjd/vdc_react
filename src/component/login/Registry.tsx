"use client";

import Image from "next/image";
import Link from "next/link";
import {
  type KeyboardEvent,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import CustomSelect from "@/component/ui/CustomSelect";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT, TextInput } from "@/component/ui/field";
import { registrySubmit } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { useT } from "@/lib/i18n/useT";
import { PasswordField } from "./PasswordField";
import { StepProgress } from "./StepProgress";
import { WizardFooter } from "./WizardFooter";

/** One option of the played instrument types, as the signup page reads them from the backend. */
export interface InstrumentTypeOption {
  id: number;
  label: string;
}

/** One option of the active sections, as the signup page reads them from the backend. */
export interface SectionOption {
  id: number;
  label: string;
}

type FieldName =
  | "invitationToken"
  | "username"
  | "surnames"
  | "phone"
  | "email"
  | "password";

type FieldErrors = Partial<Record<FieldName, string>>;

/** Everything the wizard has to carry between steps, under the names the server action reads. */
interface Draft {
  invitationToken: string;
  username: string;
  surnames: string;
  phone: string;
  sectionId: string;
  email: string;
  password: string;
  playedInstrumentTypeIds: number[];
}

const EMPTY_DRAFT: Draft = {
  invitationToken: "",
  username: "",
  surnames: "",
  phone: "",
  sectionId: "",
  email: "",
  password: "",
  playedInstrumentTypeIds: [],
};

/** S5: the permission first, the person next, the access last. */
const INVITATION_STEP = 0;
const PERSON_STEP = 1;
const ACCESS_STEP = 2;

// The backend issues UUIDs; the `CMP-…` form is the older one and still accepted. Anything else
// is left for the server to reject, which answers a precise `detail` per case.
const INVITATION_PATTERN =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|CMP-\d{4}-[0-9A-Z]+)$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * How a rejection is told apart from an invalid field.
 *
 * The signup has no dedicated code for a refused invitation: the backend answers `400` (which the
 * action reports as `unknown`), `401`/`403` (reported as `invalidCredentials`) or `409` (reported as
 * `duplicateAccount`, which an already used invitation shares with a taken email). A signup has no
 * credentials to reject, so `invalidCredentials` here is always the invitation, and the other two
 * are the invitation only when the backend says so.
 */
const INVITATION_REJECTION = /invit/i;

/**
 * The backend answers `400` when the person is new, the invitation carries no group and the signup
 * chose no section. Returning to the person step puts the selector back in front of the visitor.
 */
const SECTION_REJECTION = /section/i;

const CHIP_CLASS = [
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5",
  "border-border-strong bg-surface text-ink-2 text-sm font-medium transition-colors",
  "has-[:checked]:border-green has-[:checked]:bg-green has-[:checked]:text-white",
  "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-green",
].join(" ");

/**
 * The 3-step signup of `/[lng]/registry` (S5).
 *
 * The seven required fields the backend asks for are the `FormData` names `registrySubmit` reads,
 * plus the optional `groupId` of the section chosen in the person step, so the wizard invents no
 * field and no endpoint: it accumulates a draft and submits it once, on the last step, through the
 * existing server action. Steps 1 and 2 only validate locally, because only the backend can really
 * check an invitation — its answer is mapped back to step 1 without losing what was typed. A
 * completed step collapses into an editable recap instead of repeating its fields.
 */
export default function Registry({
  lng,
  instrumentTypes,
  sections,
  initialToken,
}: {
  lng: string;
  instrumentTypes: InstrumentTypeOption[];
  /** Active sections offered as an optional choice; the backend keeps an existing member's one. */
  sections: SectionOption[];
  /** Invitation token carried by the link that opened the page, if any. */
  initialToken?: string;
}) {
  const { t } = useT("app");
  const invitationId = useId();
  const usernameId = useId();
  const surnamesId = useId();
  const phoneId = useId();
  const sectionFieldId = useId();
  const emailId = useId();
  const passwordId = useId();

  const [step, setStep] = useState(INVITATION_STEP);
  const [draft, setDraft] = useState<Draft>(() => ({
    ...EMPTY_DRAFT,
    invitationToken: initialToken ?? "",
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [state, formAction] = useActionState(
    registrySubmit,
    initialAuthFormState,
  );

  const inputs = useRef<Partial<Record<FieldName, HTMLInputElement | null>>>(
    {},
  );
  const focusTarget = useRef<FieldName | null>(null);

  const stepLabels = [
    t("dashboard.register.steps.invitation"),
    t("dashboard.register.steps.person"),
    t("dashboard.register.steps.access"),
  ];

  // The backend is the only place the invitation is really validated, so a rejection re-opens the
  // step that can fix it and leaves every other value in the draft.
  useEffect(() => {
    if (state.status !== "error") return;

    const detail = state.detail;
    const withDetail = (message: string) =>
      detail ? `${message} ${detail}` : message;
    const invitation = INVITATION_REJECTION.test(detail ?? "");

    setStep(ACCESS_STEP);
    setBanner(null);

    if (state.code === "invalidEmail") {
      setErrors({ email: t("dashboard.register.errors.email") });
      focusTarget.current = "email";
      return;
    }

    if (state.code === "invalidPassword") {
      setErrors({ password: t("dashboard.register.errors.password") });
      focusTarget.current = "password";
      return;
    }

    if (
      state.code === "invalidCredentials" ||
      ((state.code === "unknown" || state.code === "duplicateAccount") &&
        invitation)
    ) {
      setStep(INVITATION_STEP);
      setErrors({
        invitationToken: withDetail(t("dashboard.register.errors.invitation")),
      });
      focusTarget.current = "invitationToken";
      return;
    }

    if (state.code === "duplicateAccount") {
      setErrors({ email: t("dashboard.register.errors.emailTaken") });
      focusTarget.current = "email";
      return;
    }

    if (state.code === "unknown" && SECTION_REJECTION.test(detail ?? "")) {
      setStep(PERSON_STEP);
      setErrors({});
      setBanner(withDetail(t("dashboard.register.errors.backend")));
      return;
    }

    setErrors({});
    setBanner(withDetail(t("dashboard.register.errors.backend")));
  }, [state, t]);

  // The invalid field takes the focus, as the artboard asks, without a second render pass.
  useEffect(() => {
    const target = focusTarget.current;

    if (!target || Object.keys(errors).length === 0) return;

    focusTarget.current = null;
    inputs.current[target]?.focus();
  }, [errors]);

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setBanner(null);

    if (key in errors) {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  }

  function togglePlayed(id: number) {
    setDraft((current) => ({
      ...current,
      playedInstrumentTypeIds: current.playedInstrumentTypeIds.includes(id)
        ? current.playedInstrumentTypeIds.filter((value) => value !== id)
        : [...current.playedInstrumentTypeIds, id],
    }));
    setBanner(null);
  }

  function validate(index: number): FieldErrors {
    if (index === INVITATION_STEP) {
      return INVITATION_PATTERN.test(draft.invitationToken.trim())
        ? {}
        : {
            invitationToken: t("dashboard.register.errors.invitationFormat"),
          };
    }

    if (index === PERSON_STEP) {
      const required = t("dashboard.register.errors.required");

      return {
        ...(draft.username.trim() ? {} : { username: required }),
        ...(draft.surnames.trim() ? {} : { surnames: required }),
        ...(draft.phone.trim() ? {} : { phone: required }),
      };
    }

    return {
      ...(EMAIL_PATTERN.test(draft.email.trim())
        ? {}
        : { email: t("dashboard.register.errors.email") }),
      ...(draft.password
        ? {}
        : { password: t("dashboard.register.errors.password") }),
    };
  }

  function advance() {
    const found = validate(step);
    setErrors(found);

    const first = Object.keys(found)[0] as FieldName | undefined;

    if (first) {
      focusTarget.current = first;
      return;
    }

    setBanner(null);
    setStep((current) => Math.min(current + 1, ACCESS_STEP));
  }

  /**
   * Enter advances the step instead of submitting a form that is not on its last step yet.
   *
   * The three steps share one `<form>`, so the single submission of the last step carries all seven
   * fields; without this, Enter on a step-1 field would post the invitation alone.
   */
  function onEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;

    event.preventDefault();
    advance();
  }

  const isLast = step === ACCESS_STEP;

  return (
    <main className="bg-canvas flex min-h-svh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-xl items-center gap-2 px-4 py-3">
          <Image
            src="/logo-banda.jpg"
            alt=""
            width={447}
            height={447}
            className="size-7 rounded-full bg-surface object-contain ring-1 ring-border"
          />
          <p className="text-ink text-xs font-semibold uppercase tracking-[0.14em]">
            {t("dashboard.register.title")}
          </p>
          <Link
            href={`/${lng}/login`}
            className="text-ink-2 ms-auto text-sm underline underline-offset-2 hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
          >
            {t("dashboard.register.exit")}
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-5">
        <StepProgress current={step + 1} labels={stepLabels} />

        <form action={formAction} className="flex flex-1 flex-col gap-4">
          <input type="hidden" name="lng" value={lng} />

          {/* Steps already filled in travel with the single submission of step 3. */}
          {step > INVITATION_STEP && (
            <input
              type="hidden"
              name="invitationToken"
              value={draft.invitationToken}
            />
          )}
          {step > PERSON_STEP && (
            <>
              <input type="hidden" name="username" value={draft.username} />
              <input type="hidden" name="surnames" value={draft.surnames} />
              <input type="hidden" name="phone" value={draft.phone} />
              {draft.sectionId && (
                <input type="hidden" name="groupId" value={draft.sectionId} />
              )}
            </>
          )}

          {step === INVITATION_STEP && (
            <section className="flex flex-col gap-4">
              <div>
                <h1 className="text-ink text-[26px] leading-tight font-semibold tracking-tight">
                  {t("dashboard.register.step.invitation.title")}
                </h1>
                <p className="text-ink-2 mt-1.5 max-w-[36ch] text-sm">
                  {t("dashboard.register.step.invitation.lede")}
                </p>
              </div>

              <Field
                id={invitationId}
                label={t("registry.invitationToken")}
                hint={t("dashboard.register.step.invitation.hint")}
                error={errors.invitationToken}
              >
                <TextInput
                  ref={(node) => {
                    inputs.current.invitationToken = node;
                  }}
                  id={invitationId}
                  name="invitationToken"
                  value={draft.invitationToken}
                  onChange={(event) =>
                    update("invitationToken", event.target.value)
                  }
                  onKeyDown={onEnter}
                  autoComplete="off"
                  aria-invalid={errors.invitationToken ? true : undefined}
                  aria-describedby={
                    errors.invitationToken
                      ? `${invitationId}-error`
                      : `${invitationId}-hint`
                  }
                />
              </Field>
            </section>
          )}

          {step === PERSON_STEP && (
            <section className="flex flex-col gap-4">
              <Recap
                title={t("dashboard.register.steps.invitation")}
                value={draft.invitationToken}
                editLabel={t("dashboard.register.edit")}
                onEdit={() => setStep(INVITATION_STEP)}
              />

              <div>
                <h1 className="text-ink text-[26px] leading-tight font-semibold tracking-tight">
                  {t("dashboard.register.step.person.title")}
                </h1>
                <p className="text-ink-2 mt-1.5 max-w-[36ch] text-sm">
                  {t("dashboard.register.step.person.lede")}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id={usernameId}
                  label={t("registry.username")}
                  error={errors.username}
                >
                  <TextInput
                    ref={(node) => {
                      inputs.current.username = node;
                    }}
                    id={usernameId}
                    name="username"
                    value={draft.username}
                    onChange={(event) => update("username", event.target.value)}
                    onKeyDown={onEnter}
                    autoComplete="given-name"
                    aria-invalid={errors.username ? true : undefined}
                    aria-describedby={
                      errors.username ? `${usernameId}-error` : undefined
                    }
                  />
                </Field>

                <Field
                  id={surnamesId}
                  label={t("registry.surnames")}
                  error={errors.surnames}
                >
                  <TextInput
                    ref={(node) => {
                      inputs.current.surnames = node;
                    }}
                    id={surnamesId}
                    name="surnames"
                    value={draft.surnames}
                    onChange={(event) => update("surnames", event.target.value)}
                    onKeyDown={onEnter}
                    autoComplete="family-name"
                    aria-invalid={errors.surnames ? true : undefined}
                    aria-describedby={
                      errors.surnames ? `${surnamesId}-error` : undefined
                    }
                  />
                </Field>
              </div>

              <Field
                id={phoneId}
                label={t("registry.phone")}
                hint={t("dashboard.register.phoneHint")}
                error={errors.phone}
              >
                <TextInput
                  ref={(node) => {
                    inputs.current.phone = node;
                  }}
                  id={phoneId}
                  name="phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  onKeyDown={onEnter}
                  autoComplete="tel"
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={
                    errors.phone ? `${phoneId}-error` : `${phoneId}-hint`
                  }
                />
              </Field>

              <Field
                id={sectionFieldId}
                label={t("registry.section")}
                hint={t("registry.sectionHint")}
              >
                <CustomSelect
                  id={sectionFieldId}
                  name="groupId"
                  label={t("registry.section")}
                  placeholder={t("registry.sectionPlaceholder")}
                  noOptionsLabel={t("registry.sectionNoOptions")}
                  value={draft.sectionId}
                  onChange={(value) => update("sectionId", value)}
                  disabled={sections.length === 0}
                  options={sections.map((option) => ({
                    value: String(option.id),
                    label: option.label,
                  }))}
                />
              </Field>
            </section>
          )}

          {step === ACCESS_STEP && (
            <section className="flex flex-col gap-4">
              <Recap
                title={t("dashboard.register.steps.invitation")}
                value={draft.invitationToken}
                editLabel={t("dashboard.register.edit")}
                onEdit={() => setStep(INVITATION_STEP)}
              />
              <Recap
                title={t("dashboard.register.steps.person")}
                value={[
                  `${draft.username} ${draft.surnames}`.trim(),
                  draft.phone,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                editLabel={t("dashboard.register.edit")}
                onEdit={() => setStep(PERSON_STEP)}
              />

              <div>
                <h1 className="text-ink text-[26px] leading-tight font-semibold tracking-tight">
                  {t("dashboard.register.step.access.title")}
                </h1>
                <p className="text-ink-2 mt-1.5 max-w-[36ch] text-sm">
                  {t("dashboard.register.step.access.lede")}
                </p>
              </div>

              <Field id={emailId} label={t("login.email")} error={errors.email}>
                <TextInput
                  ref={(node) => {
                    inputs.current.email = node;
                  }}
                  id={emailId}
                  name="email"
                  type="email"
                  value={draft.email}
                  onChange={(event) => update("email", event.target.value)}
                  autoComplete="email"
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={
                    errors.email ? `${emailId}-error` : undefined
                  }
                />
              </Field>

              <PasswordField
                id={passwordId}
                name="password"
                label={t("login.password")}
                autoComplete="new-password"
                hint={t("dashboard.register.passwordHint")}
                error={errors.password}
                inputRef={(node) => {
                  inputs.current.password = node;
                }}
              />

              <fieldset className="flex flex-col gap-2">
                <legend className={LABEL_TEXT}>
                  {t("registry.playedInstrumentTypes")}
                </legend>

                {instrumentTypes.length === 0 ? (
                  <p className="text-ink-2 text-xs">
                    {t("dashboard.register.noInstruments")}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {instrumentTypes.map((option) => {
                      const selected = draft.playedInstrumentTypeIds.includes(
                        option.id,
                      );

                      return (
                        <label key={option.id} className={CHIP_CLASS}>
                          <input
                            type="checkbox"
                            name="playedInstrumentTypeIds"
                            value={option.id}
                            checked={selected}
                            onChange={() => togglePlayed(option.id)}
                            className="sr-only"
                          />
                          {selected && (
                            <svg
                              viewBox="0 0 12 12"
                              width="11"
                              height="11"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="m1.6 6.2 2.6 2.6L10.4 3"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                          {option.label}
                        </label>
                      );
                    })}
                  </div>
                )}

                <p className="text-ink-2 text-xs">
                  {t("dashboard.register.instrumentsHint")}
                </p>
              </fieldset>
            </section>
          )}

          <ErrorBanner message={banner} />

          <WizardFooter
            backLabel={t("dashboard.register.back")}
            onBack={
              step === INVITATION_STEP ? undefined : () => setStep(step - 1)
            }
            nextLabel={
              step === INVITATION_STEP
                ? t("dashboard.register.step.invitation.action")
                : t("dashboard.register.continue")
            }
            onNext={isLast ? undefined : advance}
            submitLabel={isLast ? t("registry.button.text") : undefined}
            pendingLabel={t("registry.button.wait")}
          />
        </form>
      </div>
    </main>
  );
}

/** A completed step, collapsed into what it holds, with the way back to change it. */
function Recap({
  title,
  value,
  editLabel,
  onEdit,
}: {
  title: string;
  value: string;
  editLabel: string;
  onEdit: () => void;
}) {
  return (
    <div className="rounded-card border-border-strong bg-surface border px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className={LABEL_TEXT}>{title}</p>
        <button
          type="button"
          onClick={onEdit}
          className="text-green rounded-sm px-1.5 py-1 text-xs font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
        >
          {editLabel}
        </button>
      </div>
      <p className="text-ink mt-1 flex items-start gap-2 text-sm">
        <svg
          viewBox="0 0 14 14"
          width="13"
          height="13"
          fill="none"
          aria-hidden="true"
          className="text-ok mt-1 shrink-0"
        >
          <path
            d="m2 7.4 3 3L12 3.6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="min-w-0 break-words">{value}</span>
      </p>
    </div>
  );
}
