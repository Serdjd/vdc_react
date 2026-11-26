/**
 * The single failure surface every form shares (S8): it announces itself, uses the danger colour
 * and carries the backend message only as detail. It renders nothing without a message, so a form
 * can mount it unconditionally.
 */
export function ErrorBanner({
  message,
  detail,
  className = "",
}: {
  message?: string | null;
  detail?: string | null;
  className?: string;
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`rounded-card border border-danger/40 bg-danger/10 px-4 py-3 ${className}`}
    >
      <p className="text-danger text-sm">{message}</p>
      {detail && (
        <p className="text-ink-2 text-xs mt-1 break-words">{detail}</p>
      )}
    </div>
  );
}
