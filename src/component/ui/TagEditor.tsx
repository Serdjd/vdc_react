"use client";

import { useState } from "react";
import CustomSelect, { type SelectOption } from "@/component/ui/CustomSelect";
import { LABEL_TEXT } from "@/component/ui/field";
import { Tag } from "@/component/ui/tag";

/** One entry of the tag catalog the editor can pick from. */
export interface TagChoice {
  id: number;
  name: string;
}

function Cross() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/**
 * The tag control of the edit forms: the tags the row already has, each removable, plus a picker
 * that offers only the catalog entries still missing (S5, S6).
 *
 * It is a form control, not a form: the selection is local state seeded from `defaultSelected` and
 * exported as one hidden `name` field per id, the repeated shape `item-action.ts` and
 * `member-action.ts` already read. Removing drops the chip *and* its field, so the update sends
 * exactly what the user sees.
 *
 * The copy arrives as props because this is a UI primitive: the caller owns the strings, including
 * the accessible name of each ✕, which names the tag it removes instead of saying just "quitar".
 */
export default function TagEditor({
  name = "tagIds",
  label,
  addLabel,
  removeLabel,
  emptyCatalogLabel,
  options,
  defaultSelected,
  sectionMarker,
}: {
  name?: string;
  label: string;
  addLabel: string;
  removeLabel: (name: string) => string;
  emptyCatalogLabel: string;
  options: TagChoice[];
  defaultSelected: number[];
  /**
   * Hidden field that tells the Server Action the editor was rendered.
   *
   * `member-action` reads the stored values back when a section did not render, so a caller whose
   * form can hide this control must pass `{ name: "tagSection" }` (or `playedSection`) or the save
   * preserves the old list instead of the one the user just edited.
   */
  sectionMarker?: { name: string };
}) {
  // Seeded once, and kept as `TagChoice` so the chip keeps a label even if the catalog changes
  // underneath the form. An id the catalog does not describe is still sent back: dropping it here
  // would silently detach a tag the user never removed.
  const [selected, setSelected] = useState<TagChoice[]>(() =>
    defaultSelected.map(
      (id) =>
        options.find((option) => option.id === id) ?? { id, name: String(id) },
    ),
  );

  const addable: SelectOption[] = options
    .filter((option) => !selected.some((tag) => tag.id === option.id))
    .map((option) => ({ value: String(option.id), label: option.name }));

  function add(value: string) {
    const choice = options.find((option) => String(option.id) === value);
    if (!choice) return;

    setSelected((current) =>
      current.some((tag) => tag.id === choice.id)
        ? current
        : [...current, choice],
    );
  }

  function remove(id: number) {
    setSelected((current) => current.filter((tag) => tag.id !== id));
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className={LABEL_TEXT}>{label}</legend>

      {selected.map((tag) => (
        <input key={tag.id} type="hidden" name={name} value={tag.id} />
      ))}
      {sectionMarker && (
        <input type="hidden" name={sectionMarker.name} value="1" />
      )}

      {selected.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2">
          {selected.map((tag) => (
            <li key={tag.id} className="flex">
              <Tag className="min-h-6 gap-1 pr-0.5">
                {tag.name}
                <button
                  type="button"
                  onClick={() => remove(tag.id)}
                  aria-label={removeLabel(tag.name)}
                  className="-my-1 ml-0.5 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green"
                >
                  <Cross />
                </button>
              </Tag>
            </li>
          ))}
        </ul>
      )}

      {options.length === 0 ? (
        <p className="text-xs text-ink-2">{emptyCatalogLabel}</p>
      ) : addable.length ===
        0 ? // Nothing left to add: the chips already say it, and a picker here would open onto an
      // empty listbox with no explanation.
      null : (
        <CustomSelect
          label={label}
          // Always on the placeholder: choosing a tag adds a chip instead of filling the trigger.
          value=""
          options={addable}
          onChange={add}
          placeholder={addLabel}
        />
      )}
    </fieldset>
  );
}
