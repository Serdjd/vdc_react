"use client";

import { useT } from "@/lib/i18n/useT";

/**
 * Progress of the signup wizard (S5): «Paso N de 3», the bar and the named steps, with the current
 * one announced through `aria-current="step"`.
 *
 * The path is the one the login tabs used to occupy. The tabs are gone — `/login` signs in and
 * `/register` signs up — so the only step navigation left in the auth screens is this indicator.
 */
export function StepProgress({
  current,
  labels,
}: {
  /** One-based number of the step being filled in. */
  current: number;
  /** The name of every step, in order. */
  labels: string[];
}) {
  const { t } = useT("auth");
  const total = labels.length;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-ink text-sm font-semibold">{labels[current - 1]}</p>
        <p className="text-ink-2 text-xs tabular-nums">
          {t("dashboard.register.progress", { current, total })}
        </p>
      </div>

      <div
        role="img"
        aria-label={t("dashboard.register.progressLabel", { current, total })}
        className="grid grid-cols-3 gap-1"
      >
        {labels.map((label, index) => (
          <span
            key={label}
            className={`h-1 rounded-full ${barTone(index + 1, current)}`}
          />
        ))}
      </div>

      <ol
        aria-label={t("dashboard.register.stepsLabel")}
        className="flex flex-wrap items-center gap-x-4 gap-y-2"
      >
        {labels.map((label, index) => {
          const number = index + 1;
          const done = number < current;
          const now = number === current;

          return (
            <li
              key={label}
              aria-current={now ? "step" : undefined}
              className={`flex items-center gap-1.5 text-xs font-medium ${
                done ? "text-green" : now ? "text-ink" : "text-ink-2"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-4 place-items-center rounded-full border text-[10px] font-bold ${
                  done
                    ? "border-green bg-green text-white"
                    : now
                      ? "border-ochre-line bg-surface text-ochre"
                      : "border-border-strong bg-canvas text-ink-2"
                }`}
              >
                {done ? (
                  <svg
                    viewBox="0 0 12 12"
                    width="9"
                    height="9"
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
                ) : (
                  number
                )}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The bar is green once the step is behind, ochre on the current one, hairline ahead. */
function barTone(number: number, current: number): string {
  if (number < current) return "bg-green";
  if (number === current) return "bg-ochre-line";
  return "bg-border";
}
