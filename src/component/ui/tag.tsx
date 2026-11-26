import type { ReactNode } from "react";

/** The four tones a tag may carry. They reinforce a label; they never replace one. */
export type TagTone = "ok" | "warn" | "danger" | "neutral";

const TONES: Record<TagTone, string> = {
  ok: "border-green/25 bg-green-soft text-green",
  warn: "border-ochre-line/50 bg-ochre/10 text-ochre",
  danger: "border-danger/30 bg-danger/10 text-danger",
  neutral: "border-border bg-canvas text-ink-2",
};

/** A short label attached to a row: family, state, protected entry. */
export function Tag({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: TagTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-bold tracking-wide ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * A tag that reports a status. The label is required and never optional, because the status is
 * always carried by the text: the tone is a second channel, not the only one (WCAG 1.4.1).
 */
export function StatusTag({
  label,
  tone = "neutral",
  className = "",
}: {
  label: string;
  tone?: TagTone;
  className?: string;
}) {
  return (
    <Tag tone={tone} className={className}>
      {label}
    </Tag>
  );
}
