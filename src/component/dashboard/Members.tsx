"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useInventoryStore, type Section } from "@/store/inventoryStore";
import CustomSelect from "@/component/ui/CustomSelect";

const SECTIONS: Section[] = [
  "Flauta",
  "Oboe",
  "Clarinete",
  "Saxofón Alto",
  "Saxofón Tenor",
  "Trompeta",
  "Trompa",
  "Trombón",
  "Bombardino",
  "Tuba",
  "Percusión",
];

const SECTION_OPTIONS = [
  { value: "all", label: "Todas las secciones" },
  ...SECTIONS.map((s) => ({ value: s, label: s })),
];

const SECTION_COLOR: Record<string, string> = {
  Flauta: "bg-sky-500/15 text-sky-300",
  Oboe: "bg-violet-500/15 text-violet-300",
  Clarinete: "bg-indigo-500/15 text-indigo-300",
  "Saxofón Alto": "bg-amber-500/15 text-amber-300",
  "Saxofón Tenor": "bg-orange-500/15 text-orange-300",
  Trompeta: "bg-red-500/15 text-red-300",
  Trompa: "bg-rose-500/15 text-rose-300",
  Trombón: "bg-emerald-500/15 text-emerald-300",
  Bombardino: "bg-teal-500/15 text-teal-300",
  Tuba: "bg-cyan-500/15 text-cyan-300",
  Percusión: "bg-pink-500/15 text-pink-300",
};

// shared field classes
const fieldInput =
  "bg-raised border border-border rounded-xl px-3 py-2.5 text-primary text-sm outline-none focus-visible:border-yellow transition-colors placeholder:text-muted";
const fieldLabel =
  "text-muted text-xs font-medium uppercase tracking-wider mb-1";

function AddMemberModal({ onClose }: { onClose: () => void }) {
  const { addMember, customSections } = useInventoryStore();
  const [name, setName] = useState("");
  const [section, setSection] = useState<string>("Clarinete");
  const nameId = useId();

  const allSectionOptions = [
    ...SECTIONS.map((s) => ({ value: s, label: s })),
    ...customSections.map((s) => ({ value: s, label: s })),
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    addMember({ name: name.trim(), section, tags: [] });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-member-modal-title"
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4 overscroll-contain"
    >
      <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm flex flex-col gap-5 shadow-2xl">
        <div>
          <h2
            id="add-member-modal-title"
            className="text-primary font-semibold"
          >
            Añadir Músico
          </h2>
          <p className="text-muted text-xs mt-0.5">
            Nuevo integrante de la banda
          </p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col">
            <label htmlFor={nameId} className={fieldLabel}>
              Nombre completo
            </label>
            <input
              id={nameId}
              className={fieldInput}
              placeholder="ej. María García López…"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col">
            <label className={fieldLabel}>Sección</label>
            <CustomSelect
              value={section}
              onChange={(v) => setSection(v)}
              options={allSectionOptions}
              dropdownClass="z-[60]"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-border text-muted text-sm font-medium hover:bg-raised hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-yellow text-base text-sm font-semibold hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors"
            >
              Añadir
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Members() {
  const { members, items } = useInventoryStore();
  const params = useParams<{ lng: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();
  const [search, setSearch] = useState("");
  const [filterSection, setFilterSection] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);

  // Assignment map: memberId → {instrument, costume} — O(n) build, O(1) lookup (js-index-maps)
  const assignmentMap = useMemo(() => {
    const map = new Map<
      string,
      { instrument?: (typeof items)[0]; costume?: (typeof items)[0] }
    >();
    for (const item of items) {
      if (!item.assignedTo) continue;
      const entry = map.get(item.assignedTo) ?? {};
      if (item.category === "instrument") entry.instrument = item;
      else entry.costume = item;
      map.set(item.assignedTo, entry);
    }
    return map;
  }, [items]);

  // Single-pass filter (js-combine-iterations)
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return members.filter((m) => {
      if (filterSection !== "all" && m.section !== filterSection) return false;
      return !q || m.name.toLowerCase().includes(q);
    });
  }, [members, search, filterSection]);

  return (
    <div className="flex flex-col gap-6 md:gap-7">
      {/* Header */}
      <div className="flex items-start md:items-end justify-between gap-3">
        <div>
          <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">
            Gestión
          </p>
          <h1 className="text-primary text-xl md:text-2xl font-semibold">
            Músicos
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="shrink-0 px-3 md:px-4 py-2 md:py-2.5 bg-yellow hover:bg-yellow/90 text-base text-sm font-semibold rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors"
        >
          + Añadir
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div>
          <label htmlFor={searchId} className="sr-only">
            Buscar músicos
          </label>
          <input
            id={searchId}
            className={`${fieldInput} sm:w-64`}
            placeholder="Buscar por nombre…"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <CustomSelect
          value={filterSection}
          onChange={setFilterSection}
          options={SECTION_OPTIONS}
          className="sm:w-52"
        />
      </div>

      <p className="text-muted text-xs -mt-2" aria-live="polite">
        {filtered.length} de {members.length} músicos
      </p>

      {/* Desktop table */}
      <div className="hidden md:block bg-surface rounded-2xl border border-border overflow-hidden">
        <div className="grid grid-cols-12 px-6 py-2.5 bg-raised/60 text-muted text-xs font-medium uppercase tracking-widest">
          <p className="col-span-4">Músico</p>
          <p className="col-span-2">Sección</p>
          <p className="col-span-3">Instrumento</p>
          <p className="col-span-2">Traje</p>
          <p className="col-span-1 text-right">Items</p>
        </div>

        {filtered.length === 0 && (
          <p className="px-6 py-10 text-muted text-sm text-center">
            No se encontraron músicos.
          </p>
        )}

        {filtered.map((member, i) => {
          const { instrument, costume } = assignmentMap.get(member.id) ?? {};
          const assignedCount = (instrument ? 1 : 0) + (costume ? 1 : 0);
          return (
            <Link
              key={member.id}
              href={`/${lng}/dashboard/members/${member.id}`}
              className={`grid grid-cols-12 px-6 py-3.5 text-sm items-center transition-colors hover:bg-raised/60 hover:border-l-2 hover:border-l-yellow/50 focus-visible:outline-none focus-visible:bg-raised/60 ${i > 0 ? "border-t border-border/50" : ""}`}
            >
              <p className="col-span-4 text-primary font-medium">
                {member.name}
              </p>
              <div className="col-span-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${SECTION_COLOR[member.section] ?? "bg-raised text-muted"}`}
                >
                  {member.section}
                </span>
              </div>
              <p className="col-span-3 text-muted text-xs truncate pr-2">
                {instrument ? (
                  `${instrument.code} — ${instrument.name.split(" ").slice(0, 3).join(" ")}`
                ) : (
                  <span className="text-border">Sin asignar</span>
                )}
              </p>
              <p className="col-span-2 text-muted text-xs">
                {costume ? (
                  costume.code
                ) : (
                  <span className="text-border">Sin asignar</span>
                )}
              </p>
              <p className="col-span-1 text-right text-muted text-xs font-medium">
                {assignedCount}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Mobile cards */}
      <div className="md:hidden bg-surface rounded-2xl border border-border overflow-hidden divide-y divide-border/50">
        {filtered.length === 0 && (
          <p className="px-4 py-10 text-muted text-sm text-center">
            No se encontraron músicos.
          </p>
        )}
        {filtered.map((member) => {
          const { instrument, costume } = assignmentMap.get(member.id) ?? {};
          return (
            <Link key={member.id} href={`/${lng}/dashboard/members/${member.id}`} className="px-4 py-4 flex flex-col gap-2.5 hover:bg-raised/40 focus-visible:outline-none focus-visible:bg-raised/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="text-primary text-sm font-medium leading-snug">
                  {member.name}
                </p>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-md text-xs font-medium ${SECTION_COLOR[member.section] ?? "bg-raised text-muted"}`}
                >
                  {member.section}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-muted text-xs">
                  🎵{" "}
                  {instrument
                    ? `${instrument.code} — ${instrument.name.split(" ").slice(0, 3).join(" ")}`
                    : "Sin instrumento"}
                </p>
                <p className="text-muted text-xs">
                  👔 {costume ? costume.code : "Sin traje"}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {showModal && <AddMemberModal onClose={() => setShowModal(false)} />}
    </div>
  );
}
