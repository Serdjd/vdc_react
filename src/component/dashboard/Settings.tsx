"use client";

import { useId, useState } from "react";
import { useInventoryStore } from "@/store/inventoryStore";

// ── Types ──────────────────────────────────────────────────

type OptionField = "category" | "status" | "location" | "section";

interface OptionGroup {
  field: OptionField;
  title: string;
  description: string;
  defaultOptions: { value: string; label: string }[];
}

// ── Config ─────────────────────────────────────────────────

const OPTION_GROUPS: OptionGroup[] = [
  {
    field: "category",
    title: "Categorías de item",
    description: "Tipos de elementos del inventario.",
    defaultOptions: [
      { value: "instrument", label: "Instrumento" },
      { value: "costume", label: "Traje" },
    ],
  },
  {
    field: "status",
    title: "Estados",
    description: "Estado actual de un item del inventario.",
    defaultOptions: [
      { value: "available", label: "Disponible" },
      { value: "assigned", label: "Asignado" },
      { value: "maintenance", label: "Mantenimiento" },
    ],
  },
  {
    field: "location",
    title: "Ubicaciones",
    description: "Lugar donde se encuentra un item.",
    defaultOptions: [
      { value: "musician", label: "Con el músico" },
      { value: "rehearsal_room", label: "Local de ensayo" },
      { value: "storage", label: "Almacén" },
      { value: "repair", label: "En reparación" },
      { value: "other", label: "Otro" },
    ],
  },
  {
    field: "section",
    title: "Secciones de músico",
    description: "Sección instrumental a la que pertenece un músico.",
    defaultOptions: [
      { value: "Flauta", label: "Flauta" },
      { value: "Oboe", label: "Oboe" },
      { value: "Clarinete", label: "Clarinete" },
      { value: "Saxofón Alto", label: "Saxofón Alto" },
      { value: "Saxofón Tenor", label: "Saxofón Tenor" },
      { value: "Trompeta", label: "Trompeta" },
      { value: "Trompa", label: "Trompa" },
      { value: "Trombón", label: "Trombón" },
      { value: "Bombardino", label: "Bombardino" },
      { value: "Tuba", label: "Tuba" },
      { value: "Percusión", label: "Percusión" },
    ],
  },
];

// ── Confirmation modal ─────────────────────────────────────

function ConfirmDeleteModal({
  label,
  onConfirm,
  onCancel,
}: {
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const inputId = useId();
  const valid = text.trim().toLowerCase() === "confirmar";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4"
    >
      <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm flex flex-col gap-5 shadow-2xl">
        <div>
          <h2 id="confirm-delete-title" className="text-primary font-semibold">
            Eliminar opción
          </h2>
          <p className="text-muted text-xs mt-1 leading-relaxed">
            Vas a eliminar la opción{" "}
            <span className="text-primary font-medium">"{label}"</span>.
            Esta acción no se puede deshacer fácilmente.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={inputId}
            className="text-muted text-xs font-medium uppercase tracking-wider"
          >
            Escribe{" "}
            <span className="text-danger font-semibold">confirmar</span>{" "}
            para continuar
          </label>
          <input
            id={inputId}
            // biome-ignore lint/a11y/noAutofocus: intentional for modal
            autoFocus
            autoComplete="off"
            className="bg-raised border border-border rounded-xl px-3 py-2.5 text-primary text-sm outline-none focus-visible:border-danger transition-colors placeholder:text-muted"
            placeholder="confirmar"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && valid) onConfirm();
            }}
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-border text-muted text-sm font-medium hover:bg-raised hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border transition-all"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!valid}
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-danger text-white text-sm font-semibold hover:bg-danger/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Deletable chip ─────────────────────────────────────────

function DeletableChip({
  label,
  isCustom,
  onDelete,
}: {
  label: string;
  isCustom: boolean;
  onDelete: () => void;
}) {
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-lg text-xs font-medium border ${
        isCustom
          ? "border-yellow/30 bg-yellow/5 text-primary"
          : "border-border bg-raised text-primary"
      }`}
    >
      <span className="pl-3 pr-1 py-1.5">{label}</span>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Eliminar opción ${label}`}
        className="pr-2 py-1.5 text-muted hover:text-danger focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-danger/50 rounded-r-lg transition-colors"
      >
        ×
      </button>
    </span>
  );
}

// ── Option group card ──────────────────────────────────────

function OptionGroupCard({ group }: { group: OptionGroup }) {
  const {
    customLocations, customStatuses, customCategories, customSections,
    removedDefaultLocations, removedDefaultStatuses, removedDefaultCategories, removedDefaultSections,
    addCustomOption, removeCustomOption, removeDefaultOption, restoreDefaultOptions,
  } = useInventoryStore();

  const customOptions: string[] =
    group.field === "location" ? customLocations :
    group.field === "status" ? customStatuses :
    group.field === "category" ? customCategories :
    customSections;

  const removedDefaults: string[] =
    group.field === "location" ? removedDefaultLocations :
    group.field === "status" ? removedDefaultStatuses :
    group.field === "category" ? removedDefaultCategories :
    removedDefaultSections;

  const visibleDefaults = group.defaultOptions.filter(
    (o) => !removedDefaults.includes(o.value),
  );

  const [input, setInput] = useState("");
  const [pendingDelete, setPendingDelete] = useState<{ label: string; isDefault: boolean; value: string } | null>(null);
  const inputId = useId();

  function handleAdd() {
    const t = input.trim();
    if (!t) return;
    const clash =
      visibleDefaults.some((o) => o.label.toLowerCase() === t.toLowerCase()) ||
      customOptions.some((o) => o.toLowerCase() === t.toLowerCase());
    if (clash) return;
    addCustomOption(group.field, t);
    setInput("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); handleAdd(); }
  }

  const hasRemovedDefaults = removedDefaults.length > 0;
  const totalVisible = visibleDefaults.length + customOptions.length;

  return (
    <>
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Header */}
        <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40 flex items-start justify-between gap-3">
          <div>
            <p className="text-primary text-sm font-semibold">{group.title}</p>
            <p className="text-muted text-xs mt-0.5">{group.description}</p>
          </div>
          {hasRemovedDefaults && (
            <button
              type="button"
              onClick={() => restoreDefaultOptions(group.field)}
              className="shrink-0 text-xs text-yellow hover:text-yellow/80 focus-visible:outline-none focus-visible:underline transition-colors"
            >
              Restaurar ({removedDefaults.length})
            </button>
          )}
        </div>

        <div className="px-4 md:px-6 py-4 flex flex-col gap-4">
          {/* All visible options */}
          {totalVisible > 0 ? (
            <div className="flex flex-wrap gap-2">
              {visibleDefaults.map((opt) => (
                <DeletableChip
                  key={opt.value}
                  label={opt.label}
                  isCustom={false}
                  onDelete={() =>
                    setPendingDelete({ label: opt.label, isDefault: true, value: opt.value })
                  }
                />
              ))}
              {customOptions.map((opt) => (
                <DeletableChip
                  key={opt}
                  label={opt}
                  isCustom={true}
                  onDelete={() =>
                    setPendingDelete({ label: opt, isDefault: false, value: opt })
                  }
                />
              ))}
            </div>
          ) : (
            <p className="text-muted text-xs italic">Sin opciones activas.</p>
          )}

          {/* Add new */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={inputId}
              className="text-muted text-xs font-medium uppercase tracking-wider"
            >
              Añadir opción
            </label>
            <div className="flex gap-2">
              <input
                id={inputId}
                className="flex-1 bg-raised border border-border rounded-xl px-3 py-2 text-primary text-sm outline-none focus-visible:border-yellow transition-colors placeholder:text-muted"
                placeholder={`Nueva ${group.title.toLowerCase()}… (Enter)`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={handleAdd}
                className="px-4 py-2 rounded-xl bg-yellow text-base text-sm font-semibold hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation modal */}
      {pendingDelete !== null && (
        <ConfirmDeleteModal
          label={pendingDelete.label}
          onConfirm={() => {
            if (pendingDelete.isDefault) {
              removeDefaultOption(group.field, pendingDelete.value);
            } else {
              removeCustomOption(group.field, pendingDelete.value);
            }
            setPendingDelete(null);
          }}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </>
  );
}

// ── Main ───────────────────────────────────────────────────

export default function Settings() {
  return (
    <div className="flex flex-col gap-6 md:gap-8 max-w-2xl">
      <div>
        <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">
          Sistema
        </p>
        <h1 className="text-primary text-xl md:text-2xl font-semibold">
          Configuración
        </h1>
        <p className="text-muted text-sm mt-1">
          Gestiona las opciones disponibles en el inventario.
        </p>
      </div>

      {OPTION_GROUPS.map((group) => (
        <OptionGroupCard key={group.field} group={group} />
      ))}
    </div>
  );
}
