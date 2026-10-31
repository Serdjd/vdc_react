"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useInventoryStore, type Section } from "@/store/inventoryStore";

// ── Constants ──────────────────────────────────────────────

const SECTIONS: Section[] = [
  "Flauta", "Oboe", "Clarinete", "Saxofón Alto", "Saxofón Tenor",
  "Trompeta", "Trompa", "Trombón", "Bombardino", "Tuba", "Percusión",
];

const SECTION_OPTIONS = SECTIONS.map((s) => ({ value: s, label: s }));

const SECTION_COLOR: Record<string, string> = {
  Flauta: "bg-sky-500/15 text-sky-300",
  Oboe: "bg-violet-500/15 text-violet-300",
  Clarinete: "bg-indigo-500/15 text-indigo-300",
  "Saxofón Alto": "bg-amber-500/15 text-amber-300",
  "Saxofón Tenor": "bg-orange-500/15 text-orange-300",
  Trompeta: "bg-red-500/15 text-red-300",
  Trompa: "bg-rose-500/15 text-rose-300",
  "Trombón": "bg-emerald-500/15 text-emerald-300",
  Bombardino: "bg-teal-500/15 text-teal-300",
  Tuba: "bg-cyan-500/15 text-cyan-300",
  "Percusión": "bg-pink-500/15 text-pink-300",
};

const STATUS_PILL: Record<string, string> = {
  assigned: "bg-blue/15 text-blue",
  available: "bg-success/15 text-success",
  maintenance: "bg-yellow/15 text-yellow",
};

const STATUS_LABEL: Record<string, string> = {
  assigned: "Asignado",
  available: "Disponible",
  maintenance: "Mantenimiento",
};

const LOCATION_LABEL: Record<string, string> = {
  musician: "Con el músico",
  rehearsal_room: "Local de ensayo",
  storage: "Almacén",
  repair: "En reparación",
  other: "Otro",
};

// ── Shared styles ──────────────────────────────────────────

const fieldInput =
  "bg-raised border border-border rounded-xl px-3 py-2.5 text-primary text-sm outline-none focus-visible:border-yellow transition-colors placeholder:text-muted";
const fieldLabel =
  "text-muted text-xs font-medium uppercase tracking-wider mb-1.5";

// ── Sub-components ─────────────────────────────────────────

function ChipSelector<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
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

// ── Main component ─────────────────────────────────────────

export default function MemberDetail() {
  const params = useParams<{ lng: string; id: string }>();
  const { members, items, updateMember, customSections } = useInventoryStore();

  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editSection, setEditSection] = useState<string>("Clarinete");

  const nameId = useId();

  const member = useMemo(
    () => members.find((m) => m.id === params.id),
    [members, params.id],
  );

  if (!member) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 gap-4">
        <p className="text-muted text-sm">Músico no encontrado.</p>
        <Link href={`/${params.lng}/dashboard/members`} className="text-yellow text-sm hover:text-yellow/80 transition-colors">
          ← Volver a músicos
        </Link>
      </div>
    );
  }

  // Items assigned to this member — O(n) single pass
  const assignedItems = useMemo(
    () => items.filter((i) => i.assignedTo === member.id),
    [items, member.id],
  );

  const instrument = useMemo(
    () => assignedItems.find((i) => i.category === "instrument"),
    [assignedItems],
  );
  const costume = useMemo(
    () => assignedItems.find((i) => i.category === "costume"),
    [assignedItems],
  );

  // ── Edit handlers ────────────────────────────────────────

  function handleOpenEdit() {
    if (!member) return;
    setEditName(member.name);
    setEditSection(member.section);
    setEditMode(true);
  }

  function handleSaveEdit() {
    if (!member) return;
    updateMember(member.id, {
      name: editName.trim() || member.name,
      section: editSection,
    });
    setEditMode(false);
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8 max-w-2xl">
      {/* Back + header */}
      <div className="flex flex-col gap-4">
        <Link href={`/${params.lng}/dashboard/members`} className="flex items-center gap-1.5 text-muted text-xs hover:text-primary transition-colors w-fit">
          <IconBack />
          Volver a músicos
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">Perfil</p>
            <h1 className="text-primary text-xl md:text-2xl font-semibold leading-snug">{member.name}</h1>
            <div className="mt-1.5">
              <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${SECTION_COLOR[member.section] ?? "bg-raised text-muted"}`}>
                {member.section}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0 mt-1">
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
            <p className="text-muted text-xs font-medium uppercase tracking-widest">Editar músico</p>
            <button type="button" onClick={() => setEditMode(false)} className="text-muted text-xs hover:text-primary focus-visible:outline-none focus-visible:underline transition-colors">
              Cancelar
            </button>
          </div>
          <div className="px-4 md:px-6 py-5 flex flex-col gap-4">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col">
                <label htmlFor={nameId} className={fieldLabel}>Nombre completo</label>
                <input
                  id={nameId}
                  className={fieldInput}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div className="flex flex-col">
                <label className={fieldLabel}>Sección</label>
                <ChipSelector
                  value={editSection}
                  onChange={setEditSection}
                  options={[
                    ...SECTION_OPTIONS,
                    ...customSections.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </div>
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
            <InfoRow label="Nombre">{member.name}</InfoRow>
            <InfoRow label="Sección">
              <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${SECTION_COLOR[member.section] ?? "bg-raised text-muted"}`}>
                {member.section}
              </span>
            </InfoRow>
            <InfoRow label="ID">
              <span className="font-mono text-muted text-xs">{member.id}</span>
            </InfoRow>
          </div>
        </div>
      )}

      {/* Assigned items */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        <div className="px-4 md:px-6 py-3.5 border-b border-border bg-raised/40">
          <p className="text-muted text-xs font-medium uppercase tracking-widest">Items asignados</p>
        </div>
        <div className="px-4 md:px-6 py-4 flex flex-col gap-3">
          {assignedItems.length === 0 ? (
            <p className="text-muted text-sm">Sin items asignados.</p>
          ) : (
            assignedItems.map((item) => (
              <Link
                key={item.id}
                href={`/${params.lng}/dashboard/inventory/${item.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border hover:bg-raised/60 hover:border-yellow/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-all group"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-primary text-sm font-medium truncate group-hover:text-yellow transition-colors">
                    {item.name}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-muted text-xs">{item.code}</span>
                    <span className="text-border text-xs">·</span>
                    <span className="text-muted text-xs">{LOCATION_LABEL[item.location]}</span>
                    {item.assignedDate && (
                      <>
                        <span className="text-border text-xs">·</span>
                        <span className="text-muted text-xs">desde {item.assignedDate}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${STATUS_PILL[item.status]}`}>
                    {STATUS_LABEL[item.status]}
                  </span>
                  <span className="text-muted text-xs" aria-hidden="true">→</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Quick summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface rounded-2xl border border-border p-4 flex flex-col gap-1">
          <p className="text-muted text-xs font-medium uppercase tracking-widest">Instrumento</p>
          {instrument ? (
            <Link href={`/${params.lng}/dashboard/inventory/${instrument.id}`} className="text-primary text-sm font-medium hover:text-yellow transition-colors mt-1 leading-snug">
              {instrument.name}
              <p className="font-mono text-muted text-xs mt-0.5">{instrument.code}</p>
            </Link>
          ) : (
            <p className="text-muted text-sm mt-1">Sin asignar</p>
          )}
        </div>
        <div className="bg-surface rounded-2xl border border-border p-4 flex flex-col gap-1">
          <p className="text-muted text-xs font-medium uppercase tracking-widest">Traje</p>
          {costume ? (
            <Link href={`/${params.lng}/dashboard/inventory/${costume.id}`} className="text-primary text-sm font-medium hover:text-yellow transition-colors mt-1 leading-snug">
              {costume.name}
              <p className="font-mono text-muted text-xs mt-0.5">{costume.code}</p>
            </Link>
          ) : (
            <p className="text-muted text-sm mt-1">Sin asignar</p>
          )}
        </div>
      </div>
    </div>
  );
}

