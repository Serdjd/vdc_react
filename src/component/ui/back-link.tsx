import Link from "next/link";

/**
 * The one back link of the product: the arrowed green link every detail screen opens with.
 *
 * It holds no strings: the view passes the destination and the copy, so every language stays in
 * one place and the primitive stays a link.
 */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="text-green self-start rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
    >
      ← {label}
    </Link>
  );
}
