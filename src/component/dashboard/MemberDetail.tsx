"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useT } from "@/lib/i18n/useT";
import { formatDate, type MemberDetailView } from "./view";

const NONE = "—";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted text-xs uppercase tracking-wide">{label}</dt>
      <dd className="text-primary text-sm">{value || NONE}</dd>
    </div>
  );
}

/** One member: their profile and the items they hold today. */
export default function MemberDetail({
  member,
}: {
  member: MemberDetailView | null;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/${lng}/dashboard/members`}
        className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded self-start"
      >
        ← {t("dashboard.member.back")}
      </Link>

      {member === null ? (
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-primary text-sm">
            {t("dashboard.member.unavailable")}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-primary text-2xl font-semibold">
              {member.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {member.group && (
                <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">
                  {member.group}
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-1 text-xs ${
                  member.federated
                    ? "bg-success/10 text-success"
                    : "bg-raised text-muted"
                }`}
              >
                {member.federated
                  ? t("dashboard.membersPage.federated")
                  : t("dashboard.membersPage.notFederated")}
              </span>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t("dashboard.member.fields.group")}
                value={member.group}
              />
              <Field
                label={t("dashboard.member.fields.phone")}
                value={member.phone}
              />
              <Field
                label={t("dashboard.member.fields.played")}
                value={member.playedInstrumentTypes.join(", ")}
              />
              <Field
                label={t("dashboard.member.fields.tags")}
                value={member.tags.join(", ")}
              />
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
              <h2 className="text-primary text-base font-medium">
                {t("dashboard.member.heldTitle")}
              </h2>
              <p className="text-muted text-sm">
                {t("dashboard.member.heldCount", { count: member.held.length })}
              </p>
            </div>

            {member.held.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted">
                {t("dashboard.member.noHeld")}
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {member.held.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={`/${lng}/dashboard/inventory/${row.id}`}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-sm hover:bg-raised focus-visible:outline-none focus-visible:bg-raised"
                    >
                      <span className="text-primary">
                        {row.name}
                        <span className="ml-2 font-mono text-xs text-muted">
                          {row.code}
                        </span>
                      </span>
                      <span className="text-muted text-xs">
                        {row.category} · {row.status}
                        {row.holderSince &&
                          ` · ${formatDate(row.holderSince, lng)}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
