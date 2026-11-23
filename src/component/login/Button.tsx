import type { ButtonHTMLAttributes } from "react";

export default function Button({
  label,
  ...props
}: {
  label: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={
        "mt-4 py-2 w-full bg-yellow text-white font-bold text-center rounded-lg cursor-pointer"
      }
      {...props}
    >
      {label}
    </button>
  );
}
