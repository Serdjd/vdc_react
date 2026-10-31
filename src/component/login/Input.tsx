import { useId, useState } from "react";

export default function Input({
  label,
  leadingIcon,
  trailingIcon,
  trailingAction,
  type = "text",
  autoComplete,
  name
}: {
  label?: string;
  leadingIcon?: string;
  trailingIcon?: string;
  trailingAction?: () => void;
  type?: string;
  autoComplete?: string;
  name?: string;
}) {
  const id = useId();
  return (
    <div className="inline-flex relative w-full h-12">
      <input
        id={id}
        type={type}
        placeholder={label}
        spellCheck={type === "email" || type === "text" ? false : undefined}
        className="peer w-full h-full border border-border rounded-xl bg-raised placeholder:text-transparent px-3 text-primary text-sm transition-colors focus-visible:outline-none focus-visible:border-yellow"
        style={{
          paddingLeft: leadingIcon ? "2.5rem" : undefined,
          paddingRight: trailingIcon ? "2.5rem" : undefined,
        }}
        name={name}
        autoComplete={autoComplete}
      />
      <label
        htmlFor={id}
        className="text-muted flex items-center gap-1 absolute h-min -translate-y-3 left-0 ml-2 px-1 text-xs rounded-md pointer-events-none duration-150 ease-in-out peer-placeholder-shown:top-3 peer-placeholder-shown:bottom-2 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:text-sm peer-placeholder-shown:text-muted peer-focus:ml-2 peer-focus:-translate-y-3 peer-focus:px-1 peer-focus:text-xs peer-focus:top-0 peer-focus:text-yellow"
        style={{ background: "#0F1928" }}
      >
        {leadingIcon && (
          <img
            src={leadingIcon}
            className="size-4 opacity-60"
            alt=""
            aria-hidden="true"
          />
        )}
        {label}
      </label>
      {trailingIcon && (
        <button
          type="button"
          aria-label={
            type === "password" ? "Mostrar/ocultar contraseña" : label
          }
          className="absolute h-full right-0 mr-3 flex items-center cursor-pointer opacity-60 hover:opacity-100 focus-visible:outline-none focus-visible:opacity-100 transition-opacity"
          onClick={trailingAction}
        >
          <img
            src={trailingIcon}
            className="size-4"
            alt=""
            aria-hidden="true"
          />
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
      name={name}
      autoComplete={autoComplete}
    />
  );
}
