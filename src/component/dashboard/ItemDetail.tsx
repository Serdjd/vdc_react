"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useT } from "@/lib/i18n/useT";
import { formatDate, type ItemDetailView } from "./view";

const NONE = "—";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted text-xs uppercase tracking-wide">{label}</dt>
      <dd className="text-primary text-sm">{value || NONE}</dd>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">
      {children}
    </span>
  );
}

/** One item: its descriptive fields, who holds it and its physical history. */
export default function ItemDetail({
  detail,
}: {
  detail: ItemDetailView | null;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/${lng}/dashboard/inventory`}
        className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded self-start"
      >
        ← {t("dashboard.detail.back")}
      </Link>

      {detail === null ? (
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-primary text-sm">
            {t("dashboard.detail.unavailable")}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-primary text-2xl font-semibold">
                {detail.name}
              </h1>
              <p className="text-muted text-sm mt-1 font-mono">{detail.code}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{t(`dashboard.inventory.tabs.${detail.type}`)}</Badge>
              <Badge>{detail.status}</Badge>
              {detail.holder ? (
                <span className="rounded-full bg-blue/10 px-2.5 py-1 text-xs text-blue">
                  {t("dashboard.detail.heldBy", { name: detail.holder })}
                </span>
              ) : (
                <Badge>{t("dashboard.detail.inStorage")}</Badge>
              )}
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label={t("dashboard.detail.fields.category")}
                value={detail.category}
              />
              <Field
                label={t("dashboard.detail.fields.status")}
                value={detail.status}
              />
              <Field
                label={t("dashboard.detail.fields.location")}
                value={detail.location}
              />
              <Field
                label={t("dashboard.detail.fields.brand")}
                value={detail.brand}
              />
              <Field
                label={t("dashboard.detail.fields.size")}
                value={detail.size}
              />
              <Field
                label={t("dashboard.detail.fields.tags")}
                value={detail.tags.join(", ")}
              />
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 flex flex-col gap-3">
            <h2 className="text-primary text-base font-medium">
              {t("dashboard.detail.holderTitle")}
            </h2>
            {detail.holder ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <p className="text-primary text-sm">{detail.holder}</p>
                {detail.holderSince && (
                  <p className="text-muted text-xs">
                    {t("dashboard.detail.since", {
                      date: formatDate(detail.holderSince, lng),
                    })}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-muted text-sm">
                {t("dashboard.detail.noHolder")}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-surface overflow-hidden">
            <h2 className="text-primary text-base font-medium px-5 py-4 border-b border-border">
              {t("dashboard.detail.historyTitle")}
            </h2>

            {detail.history.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted">
                {t("dashboard.detail.noHistory")}
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {detail.history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <div className="flex flex-col gap-1">
                      <p className="text-primary text-sm">{entry.action}</p>
                      <p className="text-muted text-xs">
                        {[
                          entry.member &&
                            t("dashboard.detail.historyMember", {
                              name: entry.member,
                            }),
                          entry.location,
                          entry.status,
                          entry.note,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="text-muted text-xs whitespace-nowrap">
                      {entry.changedAt
                        ? formatDate(entry.changedAt, lng)
                        : NONE}
                    </p>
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
