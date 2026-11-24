import Image from "next/image";
import { type InputHTMLAttributes, useId, useState } from "react";

export default function Input({
  label,
  leadingIcon,
  trailingIcon,
  trailingAction,
  type = "text",
  ...props
}: {
  label?: string;
  leadingIcon?: string;
  trailingIcon?: string;
  trailingAction?: () => void;
  type?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();

  return (
    <div className="inline-flex relative w-full h-12">
      <input
        id={id}
        type={type}
        placeholder={label}
        className={
          "peer w-full h-full border rounded-lg outline-white bg-[#1a2c2b] placeholder:text-transparent placeholder-shown:border-b px-2"
        }
        style={trailingIcon ? { paddingRight: "2.25rem" } : undefined}
        {...props}
      />
      <label
        htmlFor={id}
        className="text-gray-500 bg-transparent flex items-center gap-1 absolute h-min -translate-y-3 left-0 ml-1 px-1 text-sm rounded-xl pointer-events-none duration-100 ease-linear peer-placeholder-shown:top-3 peer-placeholder-shown:bottom-2 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:text-base peer-placeholder-shown:text-gray-500 peer-focus:ml-2 peer-focus:-translate-y-3 peer-focus:px-1 peer-focus:text-sm peer-focus:top-0 peer-focus:text-white"
        style={{
          background: "#1a2c2b",
        }}
      >
        {leadingIcon && (
          <Image src={leadingIcon} alt="" width={16} height={16} unoptimized />
        )}
        {label}
      </label>
      {trailingIcon && (
        <button
          type="button"
          className="absolute h-full right-0 mr-2 flex items-center cursor-pointer"
          onClick={trailingAction}
        >
          <Image src={trailingIcon} alt="" width={24} height={24} unoptimized />
        </button>
      )}
    </div>
  );
}

export function TextField({
  label,
  autoComplete,
  name,
  leadingIcon,
  trailingIcon,
  trailingOffIcon,
  trailingAction,
  type,
}: {
  label: string;
  autoComplete?: string;
  name?: string;
  leadingIcon?: string;
  trailingIcon?: string;
  trailingOffIcon?: string;
  trailingAction?: () => void;
  type?: string;
}) {
  const [visibility, setVisibility] = useState(false);

  if (type === "password") {
    trailingAction = () => setVisibility((v) => !v);
    type = visibility ? "text" : "password";
  }

  return (
    <Input
      label={label}
      type={type}
      leadingIcon={leadingIcon}
      trailingIcon={visibility ? trailingOffIcon : trailingIcon}
      trailingAction={trailingAction}
      autoComplete={autoComplete}
      name={name}
    />
  );
}
