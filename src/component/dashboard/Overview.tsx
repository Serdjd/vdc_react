"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useInventoryStore } from "@/store/inventoryStore";
import {useParams} from "next/navigation";

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: number;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="p-5 bg-surface rounded-2xl border border-border flex flex-col gap-2 hover:border-border/80 transition-colors">
      <p className="text-muted text-xs font-medium uppercase tracking-wider">
        {label}
      </p>
      <p
        className={`text-3xl font-semibold ${accent ? "text-yellow" : "text-primary"}`}
      >
        {value}
      </p>
      <p className="text-muted text-xs">{sub}</p>
    </div>
  );
}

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

export default function Overview() {
  const { items, members } = useInventoryStore();
  const params = useParams<{ lng: string }>();
  const lng = params?.lng ?? "es";

  // O(1) lookup map — built once per render (js-index-maps)
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members],
  );

  // Single-pass stats (js-combine-iterations)
  const stats = useMemo(() => {
    let instruments = 0,
      costumes = 0,
      availInstr = 0,
      availCost = 0,
      maintenance = 0;
    for (const item of items) {
      if (item.category === "instrument") {
        instruments++;
        if (item.status === "available") availInstr++;
      } else {
        costumes++;
        if (item.status === "available") availCost++;
      }
      if (item.status === "maintenance") maintenance++;
    }
    return { instruments, costumes, availInstr, availCost, maintenance };
  }, [items]);

  const recentAssignments = useMemo(
    () =>
      items
        .filter((i) => i.assignedTo && i.assignedDate)
        .toSorted((a, b) =>
          (b.assignedDate ?? "").localeCompare(a.assignedDate ?? ""),
        )
        .slice(0, 10),
    [items],
  );

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      {/* Header */}
      <div>
        <p className="text-muted text-xs font-medium uppercase tracking-widest mb-1">
          Panel
        </p>
        <h1 className="text-primary text-xl md:text-2xl font-semibold">
          Resumen General
        </h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label="Músicos"
          value={members.length}
          sub="Integrantes activos"
        />
        <StatCard
          label="Instrumentos"
          value={stats.instruments}
          sub={`${stats.availInstr} disponibles`}
        />
        <StatCard
          label="Trajes"
          value={stats.costumes}
          sub={`${stats.availCost} disponibles`}
        />
        <StatCard
          label="Mantenimiento"
          value={stats.maintenance}
          sub="Requieren atención"
          accent
        />
      </div>

      {/* Recent assignments */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-border flex items-center justify-between">
          <p className="text-primary text-sm font-semibold">
            Asignaciones Recientes
          </p>
          <Link
            href={`/${lng}/dashboard/inventory`}
            className="text-yellow text-xs font-medium hover:text-yellow/80 transition-colors"
          >
            Ver todo →
          </Link>
        </div>

        {/* Desktop table */}
        <div className="hidden md:block">
          <div className="grid grid-cols-12 px-6 py-2.5 text-muted text-xs font-medium uppercase tracking-widest bg-raised/60">
            <p className="col-span-4">Músico</p>
            <p className="col-span-3">Elemento</p>
            <p className="col-span-2">Categoría</p>
            <p className="col-span-2">Fecha</p>
            <p className="col-span-1">Estado</p>
          </div>
          {recentAssignments.map((item, i) => (
            <div
              key={item.id}
              className={`grid grid-cols-12 px-6 py-3.5 text-sm items-center transition-colors hover:bg-raised/40 ${i > 0 ? "border-t border-border/50" : ""}`}
            >
              <p className="col-span-4 text-primary font-medium truncate pr-3">
                {memberMap.get(item.assignedTo ?? "") ?? "—"}
              </p>
              <p className="col-span-3 text-muted truncate pr-3 text-xs">
                {item.name.split(" ").slice(0, 3).join(" ")}
              </p>
              <div className="col-span-2">
                <span
                  className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${item.category === "instrument" ? "bg-blue/10 text-blue" : "bg-purple-500/10 text-purple-300"}`}
                >
                  {item.category === "instrument" ? "Instrumento" : "Traje"}
                </span>
              </div>
              <p className="col-span-2 text-muted text-xs">
                {item.assignedDate}
              </p>
              <div className="col-span-1">
                <span
                  className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${STATUS_PILL[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Mobile cards */}
        <div className="md:hidden divide-y divide-border/50">
          {recentAssignments.map((item) => (
            <div key={item.id} className="px-4 py-3.5 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-primary text-sm font-medium leading-snug">
                  {memberMap.get(item.assignedTo ?? "") ?? "—"}
                </p>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-md text-xs font-medium ${STATUS_PILL[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
              <p className="text-muted text-xs">{item.name}</p>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${item.category === "instrument" ? "bg-blue/10 text-blue" : "bg-purple-500/10 text-purple-300"}`}
                >
                  {item.category === "instrument" ? "Instrumento" : "Traje"}
                </span>
                <span className="text-muted text-xs">{item.assignedDate}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
