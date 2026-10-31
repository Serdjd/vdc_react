"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useInventoryStore,
  type Item,
  type ItemCategory,
  type ItemStatus,
} from "@/store/inventoryStore";
import CustomSelect from "@/component/ui/CustomSelect";

const STATUS_LABEL: Record<ItemStatus, string> = {
  assigned: "Asignado",
  available: "Disponible",
  maintenance: "Mantenimiento",
};

const STATUS_PILL: Record<ItemStatus, string> = {
  assigned: "bg-blue/15 text-blue",
  available: "bg-success/15 text-success",
  maintenance: "bg-yellow/15 text-yellow",
};

const fieldInput =
  "bg-raised border border-border rounded-xl px-3 py-2.5 text-primary text-sm outline-none focus-visible:border-yellow transition-colors placeholder:text-muted";
const fieldLabel =
  "text-muted text-xs font-medium uppercase tracking-wider mb-1";

const STATUS_OPTIONS = [
  { value: "all", label: "Todos los estados" },
  { value: "available", label: "Disponible" },
  { value: "assigned", label: "Asignado" },
  { value: "maintenance", label: "Mantenimiento" },
];

const CATEGORY_OPTIONS = [
  { value: "instrument", label: "Instrumento" },
  { value: "costume", label: "Traje" },
];

function AssignModal({ item, onClose }: { item: Item; onClose: () => void }) {
  const { members, assignItem, unassignItem } = useInventoryStore();
  const [selectedMember, setSelectedMember] = useState(item.assignedTo ?? "");

  const memberOptions = [
    { value: "", label: "— Sin asignar —" },
    ...members.map((m) => ({ value: m.id, label: `${m.name} (${m.section})` })),
  ];

  function handleSave() {
    if (selectedMember) {
      const memberName = members.find((m) => m.id === selectedMember)?.name ?? "";
      assignItem(item.id, selectedMember, memberName);
    } else {
      unassignItem(item.id);
    }
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-modal-title"
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4 overscroll-contain"
    >
      <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm flex flex-col gap-5 shadow-2xl">
        <div>
          <h2 id="assign-modal-title" className="text-primary font-semibold">
            Asignar Elemento
          </h2>
          <p className="text-muted text-xs mt-0.5 font-mono">
            {item.code} — {item.name}
          </p>
        </div>
        <div className="flex flex-col">
          <label className={fieldLabel}>Músico asignado</label>
          <CustomSelect
            value={selectedMember}
            onChange={setSelectedMember}
            options={memberOptions}
            dropdownClass="z-[60]"
          />
        </div>

        {item.assignedTo && (
          <button
            type="button"
            onClick={() => {
              unassignItem(item.id);
              onClose();
            }}
            className="w-full py-2 rounded-xl border border-danger/30 text-danger text-sm font-medium hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 transition-all"
          >
            Desasignar elemento
          </button>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-border text-muted text-sm font-medium hover:bg-raised hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border transition-all"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-yellow text-base text-sm font-semibold hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function AddItemModal({ onClose }: { onClose: () => void }) {
  const { addItem } = useInventoryStore();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ItemCategory>("instrument");
  const codeId = useId();
  const nameId = useId();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    addItem({
      code: code.trim(),
      name: name.trim(),
      category,
      assignedTo: null,
      assignedDate: null,
      status: "available",
      location: "storage",
      tags: [],
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-modal-title"
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4 overscroll-contain"
    >
      <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm flex flex-col gap-5 shadow-2xl">
        <div>
          <h2 id="add-item-modal-title" className="text-primary font-semibold">
            Añadir Elemento
          </h2>
          <p className="text-muted text-xs mt-0.5">
            Se añadirá como disponible
          </p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex gap-3">
            <div className="flex flex-col w-28 shrink-0">
              <label htmlFor={codeId} className={fieldLabel}>
                Código
              </label>
              <input
                id={codeId}
                className={fieldInput}
                placeholder="CL-008…"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="flex flex-col flex-1">
              <label className={fieldLabel}>Categoría</label>
              <CustomSelect
                value={category}
                onChange={(v) => setCategory(v as ItemCategory)}
                options={CATEGORY_OPTIONS}
                dropdownClass="z-[60]"
              />
            </div>
          </div>
          <div className="flex flex-col">
            <label htmlFor={nameId} className={fieldLabel}>
              Nombre
            </label>
            <input
              id={nameId}
              className={fieldInput}
              placeholder="Nombre del instrumento o traje…"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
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

type TabFilter = "all" | "instrument" | "costume";
type StatusFilter = "all" | ItemStatus;

const TABS: { key: TabFilter; label: string }[] = [
  { key: "all", label: "Todo" },
  { key: "instrument", label: "Instrumentos" },
  { key: "costume", label: "Trajes" },
];

export default function Inventory() {
  const { items, members } = useInventoryStore();
  const params = useParams<{ lng: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();
  const [tab, setTab] = useState<TabFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // O(1) member lookup (js-index-maps)
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members],
  );

  // Single-pass filter (js-combine-iterations)
  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (tab !== "all" && item.category !== tab) return false;
        if (statusFilter !== "all" && item.status !== statusFilter)
          return false;
        const q = search.toLowerCase();
        return (
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q)
        );
      }),
    [items, tab, statusFilter, search],
  );

  return (
    <div className="flex flex-col gap-6 md:gap-7">
      {/* Header */}
      <div className="flex items-start md:items-end justify-between gap-3">
        <div>
          <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">
            Gestión
          </p>
          <h1 className="text-primary text-xl md:text-2xl font-semibold">
            Inventario
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="shrink-0 px-3 md:px-4 py-2 md:py-2.5 bg-yellow hover:bg-yellow/90 text-base text-sm font-semibold rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 transition-colors"
        >
          + Añadir
        </button>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filtrar por categoría"
          className="flex bg-surface border border-border rounded-xl p-1 gap-1 self-start"
        >
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 ${
                tab === key
                  ? "bg-yellow/15 text-yellow"
                  : "text-muted hover:text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div>
            <label htmlFor={searchId} className="sr-only">
              Buscar elementos
            </label>
            <input
              id={searchId}
              className={`${fieldInput} sm:w-52`}
              placeholder="Buscar nombre o código…"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <CustomSelect
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as StatusFilter)}
            options={STATUS_OPTIONS}
            className="sm:w-44"
          />
        </div>
      </div>

      <p className="text-muted text-xs -mt-2" aria-live="polite">
        {filtered.length} de {items.length} elementos
      </p>

      {/* Desktop table */}
      <div className="hidden md:block bg-surface rounded-2xl border border-border overflow-hidden">
        <div className="grid grid-cols-12 px-6 py-2.5 bg-raised/60 text-muted text-xs font-medium uppercase tracking-widest">
          <p className="col-span-1">Código</p>
          <p className="col-span-3">Nombre</p>
          <p className="col-span-2">Categoría</p>
          <p className="col-span-2">Estado</p>
          <p className="col-span-3">Asignado a</p>
          <p className="col-span-1 text-right">Acción</p>
        </div>

        {filtered.length === 0 && (
          <p className="px-6 py-10 text-muted text-sm text-center">
            No se encontraron elementos.
          </p>
        )}

        {filtered.map((item, i) => {
          const memberName = memberMap.get(item.assignedTo ?? "") ?? null;
          return (
            <div
              key={item.id}
              className={`grid grid-cols-12 px-6 py-3.5 text-sm items-center transition-colors hover:bg-raised/40 ${i > 0 ? "border-t border-border/50" : ""}`}
            >
              <p className="col-span-1 text-muted font-mono text-xs">
                {item.code}
              </p>
              <Link
                href={`/${lng}/dashboard/inventory/${item.id}`}
                className="col-span-3 text-primary font-medium truncate pr-2 hover:text-yellow focus-visible:outline-none focus-visible:underline transition-colors"
              >
                {item.name}
              </Link>
              <div className="col-span-2">
                <span
                  className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${item.category === "instrument" ? "bg-blue/10 text-blue" : "bg-purple-500/10 text-purple-300"}`}
                >
                  {item.category === "instrument" ? "Instrumento" : "Traje"}
                </span>
              </div>
              <div className="col-span-2">
                <span
                  className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${STATUS_PILL[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
              <p className="col-span-3 text-muted text-xs truncate pr-2 min-w-0">
                {memberName ?? <span className="text-border">—</span>}
              </p>
              <div className="col-span-1 text-right flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="text-yellow text-xs font-medium hover:text-yellow/70 focus-visible:outline-none focus-visible:underline transition-colors"
                >
                  {item.assignedTo ? "Reasignar" : "Asignar"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile cards */}
      <div className="md:hidden bg-surface rounded-2xl border border-border overflow-hidden divide-y divide-border/50">
        {filtered.length === 0 && (
          <p className="px-4 py-10 text-muted text-sm text-center">
            No se encontraron elementos.
          </p>
        )}
        {filtered.map((item) => {
          const memberName = memberMap.get(item.assignedTo ?? "") ?? null;
          return (
            <div key={item.id} className="px-4 py-4 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/${lng}/dashboard/inventory/${item.id}`}
                  className="min-w-0 group"
                >
                  <p className="text-primary text-sm font-medium leading-snug truncate group-hover:text-yellow transition-colors">
                    {item.name}
                  </p>
                  <p className="text-muted text-xs font-mono mt-0.5">
                    {item.code}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="shrink-0 text-yellow text-xs font-medium hover:text-yellow/70 focus-visible:outline-none focus-visible:underline transition-colors"
                >
                  {item.assignedTo ? "Reasignar" : "Asignar"}
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${item.category === "instrument" ? "bg-blue/10 text-blue" : "bg-purple-500/10 text-purple-300"}`}
                >
                  {item.category === "instrument" ? "Instrumento" : "Traje"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${STATUS_PILL[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
              {memberName && <p className="text-muted text-xs">{memberName}</p>}
            </div>
          );
        })}
      </div>

      {selectedItem && (
        <AssignModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
        />
      )}
      {showAddModal && <AddItemModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
