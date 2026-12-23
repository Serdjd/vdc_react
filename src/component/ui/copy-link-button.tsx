"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./button";

/**
 * The typical copy button of a shareable link: copies the absolute URL of `path` (current origin
 * plus the path) and confirms with a second label briefly, then goes back to the first.
 *
 * The async clipboard API is preferred; a runtime without it (or a rejected write) falls back to a
 * temporary textarea and `execCommand("copy")`, so the button still copies on older browsers. The
 * label only changes when one of the strategies actually reported success.
 */
export function CopyLinkButton({
  path,
  label,
  copiedLabel,
  className = "",
}: {
  path: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy(): Promise<void> {
    const url = `${window.location.origin}${path}`;
    let ok = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      const area = document.createElement("textarea");
      area.value = url;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();

      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }

      area.remove();
    }

    if (!ok) return;

    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button
      type="button"
      variant="tint"
      onClick={copy}
      className={`w-fit ${className}`}
    >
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
        <path d="M9 9h10v12H9zM5 15V3h10" />
      </svg>
      {copied ? copiedLabel : label}
    </Button>
  );
}
