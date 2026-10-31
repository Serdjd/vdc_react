"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useInventoryStore,
  type ItemStatus,
  type ItemLocation,
  type ItemCategory,
} from "@/store/inventoryStore";
import CustomSelect from "@/component/ui/CustomSelect";

// ── Constants ──────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = {
  assigned: "Asignado",
  available: "Disponible",
  maintenance: "Mantenimiento",
};

const STATUS_PILL: Record<string, string> = {
  assigned: "bg-blue/15 text-blue",
  available: "bg-success/15 text-success",
  maintenance: "bg-yellow/15 text-yellow",
};

const LOCATION_LABEL: Record<string, string> = {
  musician: "Con el músico",
  rehearsal_room: "Local de ensayo",
  storage: "Almacén",
  repair: "En reparación",
  other: "Otro",
};

const LOCATION_ICON: Record<string, string> = {
  musician: "👤",
  rehearsal_room: "🎵",
  storage: "📦",
  repair: "🔧",
  other: "📍",
};

const DEFAULT_STATUS_OPTIONS = [
  { value: "available", label: "Disponible" },
  { value: "assigned", label: "Asignado" },
  { value: "maintenance", label: "Mantenimiento" },
];

const DEFAULT_CATEGORY_OPTIONS = [
  { value: "instrument", label: "Instrumento" },
  { value: "costume", label: "Traje" },
];

const DEFAULT_LOCATION_OPTIONS = [
  { value: "musician", label: "Con el músico" },
  { value: "rehearsal_room", label: "Local de ensayo" },
  { value: "storage", label: "Almacén" },
  { value: "repair", label: "En reparación" },
  { value: "other", label: "Otro" },
];

const ACTION_LABEL: Record<string, string> = {
  assigned: "Asignado a",
  unassigned: "Desasignado de",
  location_changed: "Ubicación →",
  status_changed: "Estado →",
};

const fieldInput =
  "bg-raised border border-border rounded-xl px-3 py-2.5 text-primary text-sm outline-none focus-visible:border-yellow transition-colors placeholder:text-muted";
const fieldLabel =
  "text-muted text-xs font-medium uppercase tracking-wider mb-1.5";

// ── Sub-components ─────────────────────────────────────────

function IconBack() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
    </svg>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-0 py-3.5 border-b border-border/50 last:border-0">
      <p className="text-muted text-xs font-medium uppercase tracking-wider sm:w-36 shrink-0">{label}</p>
      <div className="text-primary text-sm">{children}</div>
    </div>
  );
}

/**
 * Simple chip selector — click to select, no add/remove here.
 * Use Settings page to manage custom options.
 */
function ChipSelector({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 ${
            value === opt.value
              ? "bg-yellow/15 border-yellow/40 text-yellow"
              : "bg-raised border-border text-muted hover:text-primary hover:border-border/80"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────

export default function ItemDetail() {
  const params = useParams<{ lng: string; id: string }>();
  const {
    items, members, assignItem, unassignItem, updateItem,
    customLocations, customStatuses, customCategories,
  } = useInventoryStore();

  const [assignMode, setAssignMode] = useState(false);
  const [selectedMember, setSelectedMember] = useState("");

  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editCategory, setEditCategory] = useState<string>("instrument");
  const [editStatus, setEditStatus] = useState<string>("available");
  const [editLocation, setEditLocation] = useState<string>("storage");

  const nameId = useId();
  const codeId = useId();

  const item = useMemo(() => items.find((i) => i.id === params.id), [items, params.id]);

  if (!item) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 gap-4">
        <p className="text-muted text-sm">Elemento no encontrado.</p>
        <Link href={`/${params.lng}/dashboard/inventory`} className="text-yellow text-sm hover:text-yellow/80 transition-colors">
          ← Volver al inventario
        </Link>
      </div>
    );
  }

  const assignedMember = useMemo(
    () => members.find((m) => m.id === item.assignedTo),
    [members, item.assignedTo],
  );

  const memberOptions = useMemo(
    () => [
      { value: "", label: "— Sin asignar —" },
      ...members.map((m) => ({ value: m.id, label: `${m.name} (${m.section})` })),
    ],
    [members],
  );

  function handleOpenAssign() {
    setSelectedMember(item?.assignedTo ?? "");
    setAssignMode(true);
  }

  function handleSaveAssign() {
    if (!item) return;
    if (selectedMember) {
      const memberName = members.find((m) => m.id === selectedMember)?.name ?? "";
      assignItem(item.id, selectedMember, memberName);
    } else {
      unassignItem(item.id);
    }
    setAssignMode(false);
  }

  function handleOpenEdit() {
    if (!item) return;
    setEditName(item.name);
    setEditCode(item.code);
    setEditCategory(item.category);
    setEditStatus(item.status);
    setEditLocation(item.location);
    setEditMode(true);
  }

  function handleSaveEdit() {
    if (!item) return;
    updateItem(item.id, {
      name: editName.trim() || item.name,
      code: editCode.trim() || item.code,
      category: editCategory as ItemCategory,
      status: editStatus as ItemStatus,
      location: editLocation as ItemLocation,
    });
    setEditMode(false);
  }

  // resolve label for custom values
  const locationLabel = LOCATION_LABEL[item.location] ?? item.location;
  const locationIcon = LOCATION_ICON[item.location] ?? "📍";
  const statusLabel = STATUS_LABEL[item.status] ?? item.status;
  const statusPill = STATUS_PILL[item.status] ?? "bg-raised text-muted";

  return (
    <div className="flex flex-col gap-6 md:gap-8 max-w-2xl">
      {/* Back + header */}
      <div className="flex flex-col gap-4">
        <Link href={`/${params.lng}/dashboard/inventory`} className="flex items-center gap-1.5 text-muted text-xs hover:text-primary transition-colors w-fit">
          <IconBack />
          Volver al inventario
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">Detalle</p>
            <h1 className="text-primary text-xl md:text-2xl font-semibold leading-snug">{item.name}</h1>
            <p className="text-muted text-sm font-mono mt-1">{item.code}</p>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0 mt-1">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${statusPill}`}>
              {statusLabel}
            </span>
            {!editMode && (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="text-yellow text-xs font-medium hover:text-yellow/80 focus-visible:outline-none focus-visible:underline transition-colors"
              >
                Editar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Edit form */}
      {editMode && (
        <div className="bg-surface rounded-2xl border border-border">
          <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40 rounded-t-2xl flex items-center justify-between">
            <p className="text-muted text-xs font-medium uppercase tracking-widest">Editar item</p>
            <button type="button" onClick={() => setEditMode(false)} className="text-muted text-xs hover:text-primary focus-visible:outline-none focus-visible:underline transition-colors">
              Cancelar
            </button>
          </div>
          <div className="px-4 md:px-6 py-5 flex flex-col gap-5">
            {/* Name + code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label htmlFor={nameId} className={fieldLabel}>Nombre</label>
                <input id={nameId} className={fieldInput} value={editName} onChange={(e) => setEditName(e.target.value)} autoComplete="off" />
              </div>
              <div className="flex flex-col">
                <label htmlFor={codeId} className={fieldLabel}>Código</label>
                <input id={codeId} className={`${fieldInput} font-mono`} value={editCode} onChange={(e) => setEditCode(e.target.value)} autoComplete="off" />
              </div>
            </div>

            {/* Categoría */}
            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel}>Categoría</label>
              <ChipSelector
                value={editCategory}
                onChange={setEditCategory}
                options={[
                  ...DEFAULT_CATEGORY_OPTIONS,
                  ...customCategories.map((v) => ({ value: v, label: v })),
                ]}
              />
            </div>

            {/* Estado */}
            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel}>Estado</label>
              <ChipSelector
                value={editStatus}
                onChange={setEditStatus}
                options={[
                  ...DEFAULT_STATUS_OPTIONS,
                  ...customStatuses.map((v) => ({ value: v, label: v })),
                ]}
              />
            </div>

            {/* Ubicación */}
            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel}>Ubicación</label>
              <ChipSelector
                value={editLocation}
                onChange={setEditLocation}
                options={[
                  ...DEFAULT_LOCATION_OPTIONS,
                  ...customLocations.map((v) => ({ value: v, label: v })),
                ]}
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setEditMode(false)} className="flex-1 py-2.5 rounded-xl border border-border text-muted text-sm font-medium hover:bg-raised hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border transition-all">
                Cancelar
              </button>
              <button type="button" onClick={handleSaveEdit} className="flex-1 py-2.5 rounded-xl bg-yellow text-base text-sm font-semibold hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors">
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info card */}
      {!editMode && (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40">
            <p className="text-muted text-xs font-medium uppercase tracking-widest">Información</p>
          </div>
          <div className="px-4 md:px-6">
            <InfoRow label="Código"><span className="font-mono">{item.code}</span></InfoRow>
            <InfoRow label="Nombre">{item.name}</InfoRow>
            <InfoRow label="Categoría">
              <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${item.category === "instrument" ? "bg-blue/10 text-blue" : "bg-purple-500/10 text-purple-300"}`}>
                {item.category === "instrument" ? "Instrumento" : item.category === "costume" ? "Traje" : item.category}
              </span>
            </InfoRow>
            <InfoRow label="Estado">
              <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${statusPill}`}>
                {statusLabel}
              </span>
            </InfoRow>
            <InfoRow label="Ubicación">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true">{locationIcon}</span>
                {locationLabel}
              </span>
            </InfoRow>
            <InfoRow label="Fecha asignación">
              {item.assignedDate ? <span>{item.assignedDate}</span> : <span className="text-muted">—</span>}
            </InfoRow>
          </div>
        </div>
      )}

      {/* Assignment card */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40 flex items-center justify-between">
          <p className="text-muted text-xs font-medium uppercase tracking-widest">Asignación</p>
          {!assignMode && !editMode && (
            <button type="button" onClick={handleOpenAssign} className="text-yellow text-xs font-medium hover:text-yellow/80 focus-visible:outline-none focus-visible:underline transition-colors">
              {item.assignedTo ? "Reasignar" : "Asignar"}
            </button>
          )}
        </div>
        <div className="px-4 md:px-6 py-5">
          {!assignMode ? (
            assignedMember ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Link
                    href={`/${params.lng}/dashboard/members/${assignedMember.id}`}
                    className="text-primary font-medium hover:text-yellow transition-colors"
                  >
                    {assignedMember.name}
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="text-muted text-xs">{assignedMember.section}</span>
                    {item.assignedDate && (
                      <>
                        <span className="text-border text-xs">·</span>
                        <span className="text-muted text-xs">desde {item.assignedDate}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => unassignItem(item.id)}
                  className="self-start sm:self-auto px-3 py-2 rounded-xl border border-danger/30 text-danger text-xs font-medium hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 transition-all"
                >
                  Desasignar
                </button>
              </div>
            ) : (
              <p className="text-muted text-sm">Este elemento no está asignado a ningún músico.</p>
            )
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col">
                <label className={fieldLabel}>Músico</label>
                <CustomSelect value={selectedMember} onChange={setSelectedMember} options={memberOptions} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setAssignMode(false)} className="flex-1 py-2.5 rounded-xl border border-border text-muted text-sm font-medium hover:bg-raised hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border transition-all">
                  Cancelar
                </button>
                <button type="button" onClick={handleSaveAssign} className="flex-1 py-2.5 rounded-xl bg-yellow text-base text-sm font-semibold hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors">
                  Guardar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Member info card */}
      {assignedMember && !assignMode && !editMode && (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40 flex items-center justify-between">
            <p className="text-muted text-xs font-medium uppercase tracking-widest">Músico asignado</p>
            <Link href={`/${params.lng}/dashboard/members/${assignedMember.id}`} className="text-yellow text-xs font-medium hover:text-yellow/80 focus-visible:outline-none focus-visible:underline transition-colors">
              Ver perfil →
            </Link>
          </div>
          <div className="px-4 md:px-6">
            <InfoRow label="Nombre">{assignedMember.name}</InfoRow>
            <InfoRow label="Sección">{assignedMember.section}</InfoRow>
            <InfoRow label="ID">
              <span className="font-mono text-muted text-xs">{assignedMember.id}</span>
            </InfoRow>
          </div>
        </div>
      )}

      {/* History */}
      {item.history.length > 0 && (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40">
            <p className="text-muted text-xs font-medium uppercase tracking-widest">Historial</p>
          </div>
          <div className="px-4 md:px-6 py-2 flex flex-col divide-y divide-border/40">
            {item.history.toReversed().map((entry, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: reversed static list
              <div key={i} className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <span className="text-muted text-xs font-mono shrink-0">{entry.date}</span>
                <span className="text-primary text-xs">
                  {ACTION_LABEL[entry.action] ?? entry.action}
                  {entry.memberName && <span className="text-yellow ml-1">{entry.memberName}</span>}
                  {entry.location && <span className="text-yellow ml-1">{LOCATION_LABEL[entry.location] ?? entry.location}</span>}
                  {entry.action === "status_changed" && entry.note && (
                    <span className="text-yellow ml-1">{STATUS_LABEL[entry.note] ?? entry.note}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
