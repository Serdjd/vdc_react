/**
 * The shared success line forms use to confirm a save (S4): one visible status message with the
 * ok tone, beside the form that succeeded. Renders nothing without a message, so a form can mount
 * it unconditionally.
 */
export function StatusLine({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    /* biome-ignore lint/a11y/useSemanticElements: the shared status line is the output element itself. */
    /* biome-ignore lint/a11y/noRedundantRoles: the explicit status role is the primitive's contract. */
    <output role="status" className="text-ok text-xs font-medium">
      {message}
    </output>
  );
}
