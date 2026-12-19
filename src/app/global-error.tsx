"use client";

import { useEffect } from "react";

/**
 * The root boundary: it replaces `[lng]/layout.tsx` when the layout itself fails.
 *
 * It therefore renders in its own `<html>`/`<body>` and outside the i18n provider, so it cannot use
 * `useT` or any component that reads copy: the message is bilingual and the button is a plain
 * native one. Inline styles keep it legible even when the stylesheet never loaded.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            fontFamily: "system-ui, sans-serif",
            background: "#f7f5f0",
            color: "#1f1b16",
          }}
        >
          <div style={{ maxWidth: "420px" }}>
            <h1 style={{ fontSize: "20px", fontWeight: 600, margin: 0 }}>
              Algo ha fallado · Something went wrong
            </h1>
            <p style={{ fontSize: "14px", margin: "12px 0 16px" }}>
              Recarga la página o inténtalo de nuevo. · Reload the page or try
              again.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: "44px",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "none",
                background: "#1f6f43",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Reintentar · Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
