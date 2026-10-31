export default function Button({
  label,
  ...props
}: {
  label: string;
  props?: React.ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  return (
    <button
      className="mt-2 py-2.5 w-full bg-yellow hover:bg-yellow/90 text-[#060C16] font-semibold text-sm text-center rounded-xl cursor-pointer transition-colors"
      {...props}
    >
      {label}
    </button>
  );
}
