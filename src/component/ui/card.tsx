import type { HTMLAttributes, ReactNode } from "react";

/**
 * The one card surface: card white, hairline border, 10 px radius (S7). The padding and the layout
 * stay with the caller — a list card, a form card and a detail card share the surface, not the
 * internal rhythm.
 */
export function Card({
  as = "div",
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: "div" | "section";
  children?: ReactNode;
}) {
  const classes = `rounded-card border border-border bg-surface ${className}`;

  if (as === "section") {
    return (
      <section className={classes} {...rest}>
        {children}
      </section>
    );
  }

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
