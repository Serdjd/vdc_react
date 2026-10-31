import { create } from "zustand";

export type Section =
  | "Flauta"
  | "Oboe"
  | "Clarinete"
  | "Saxofón Alto"
  | "Saxofón Tenor"
  | "Trompeta"
  | "Trompa"
  | "Trombón"
  | "Bombardino"
  | "Tuba"
  | "Percusión";

export interface Member {
  id: string;
  name: string;
  section: string;
  tags: string[];
}

export type ItemCategory = "instrument" | "costume";
export type ItemStatus = "available" | "assigned" | "maintenance";
export type ItemLocation =
  | "musician"
  | "rehearsal_room"
  | "storage"
  | "repair"
  | "other";

export interface HistoryEntry {
  date: string;
  action: "assigned" | "unassigned" | "location_changed" | "status_changed";
  memberId?: string;
  memberName?: string;
  location?: ItemLocation;
  note?: string;
}

export interface Item {
  id: string;
  code: string;
  name: string;
  category: ItemCategory;
  assignedTo: string | null;
  assignedDate: string | null;
  status: ItemStatus;
  location: ItemLocation;
  tags: string[];
  history: HistoryEntry[];
}

// ── Helpers ────────────────────────────────────────────────

function defaultLocation(status: ItemStatus): ItemLocation {
  if (status === "assigned") return "musician";
  if (status === "maintenance") return "repair";
  return "storage";
}

// ── Mock data ──────────────────────────────────────────────

export const MOCK_MEMBERS: Member[] = [
  { id: "m01", name: "Lucía Fernández García", section: "Flauta", tags: [] },
  { id: "m02", name: "Marta Gómez Ruiz", section: "Flauta", tags: [] },
  { id: "m03", name: "Elena Sánchez Moreno", section: "Flauta", tags: [] },
  { id: "m04", name: "Pablo Martínez López", section: "Oboe", tags: [] },
  { id: "m05", name: "Álvaro Torres Jiménez", section: "Oboe", tags: [] },
  { id: "m06", name: "Carmen Rodríguez Blanco", section: "Clarinete", tags: [] },
  { id: "m07", name: "Javier Pérez Navarro", section: "Clarinete", tags: [] },
  { id: "m08", name: "Ana Molina Castro", section: "Clarinete", tags: [] },
  { id: "m09", name: "Diego Herrera Vega", section: "Clarinete", tags: [] },
  { id: "m10", name: "Sofía Ruiz Delgado", section: "Clarinete", tags: [] },
  { id: "m11", name: "Raúl Ortega Fuentes", section: "Saxofón Alto", tags: [] },
  { id: "m12", name: "Laura Díaz Serrano", section: "Saxofón Alto", tags: [] },
  { id: "m13", name: "Marcos Iglesias Pons", section: "Saxofón Alto", tags: [] },
  { id: "m14", name: "Natalia Vargas Méndez", section: "Saxofón Tenor", tags: [] },
  { id: "m15", name: "Adrián Flores Ramos", section: "Saxofón Tenor", tags: [] },
  { id: "m16", name: "Cristina Reyes Mora", section: "Trompeta", tags: [] },
  { id: "m17", name: "Hugo Castillo Aguilar", section: "Trompeta", tags: [] },
  { id: "m18", name: "Valeria Romero Gil", section: "Trompeta", tags: [] },
  { id: "m19", name: "Sergio Alonso Cano", section: "Trompeta", tags: [] },
  { id: "m20", name: "Nuria León Domínguez", section: "Trompa", tags: [] },
  { id: "m21", name: "Iván Gutiérrez Moya", section: "Trompa", tags: [] },
  { id: "m22", name: "Beatriz Suárez Campos", section: "Trombón", tags: [] },
  { id: "m23", name: "Alejandro Crespo Lara", section: "Trombón", tags: [] },
  { id: "m24", name: "Patricia Rubio Soto", section: "Trombón", tags: [] },
  { id: "m25", name: "Gonzalo Prieto Nieto", section: "Bombardino", tags: [] },
  { id: "m26", name: "Irene Guerrero Pardo", section: "Bombardino", tags: [] },
  { id: "m27", name: "Fernando Bravo Montes", section: "Tuba", tags: [] },
  { id: "m28", name: "Rosa Cabrera Llano", section: "Tuba", tags: [] },
  { id: "m29", name: "Tomás Velasco Ríos", section: "Percusión", tags: [] },
  { id: "m30", name: "Claudia Santos Vidal", section: "Percusión", tags: [] },
  { id: "m31", name: "Rubén Lozano Pascual", section: "Percusión", tags: [] },
  { id: "m32", name: "Marina Ibáñez Corral", section: "Flauta", tags: [] },
  { id: "m33", name: "Víctor Gallego Abad", section: "Clarinete", tags: [] },
  { id: "m34", name: "Daniela Muñoz Parra", section: "Saxofón Alto", tags: [] },
  { id: "m35", name: "Óscar Benítez Soler", section: "Trompeta", tags: [] },
];

function mkItem(
  partial: Omit<Item, "location" | "tags" | "history">,
): Item {
  return {
    ...partial,
    location: defaultLocation(partial.status),
    tags: [],
    history: [],
  };
}

export const MOCK_ITEMS: Item[] = [
  // Flautas
  mkItem({ id: "i01", code: "FL-001", name: "Flauta Traversera Yamaha 222", category: "instrument", assignedTo: "m01", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i02", code: "FL-002", name: "Flauta Traversera Yamaha 222", category: "instrument", assignedTo: "m02", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i03", code: "FL-003", name: "Flauta Traversera Pearl 525", category: "instrument", assignedTo: "m03", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i04", code: "FL-004", name: "Flauta Traversera Yamaha 222", category: "instrument", assignedTo: "m32", assignedDate: "2024-10-15", status: "assigned" }),
  mkItem({ id: "i05", code: "FL-005", name: "Flauta Traversera Articulada", category: "instrument", assignedTo: null, assignedDate: null, status: "available" }),
  // Oboes
  mkItem({ id: "i06", code: "OB-001", name: "Oboe Buffet Crampon", category: "instrument", assignedTo: "m04", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i07", code: "OB-002", name: "Oboe Buffet Crampon", category: "instrument", assignedTo: "m05", assignedDate: "2024-09-01", status: "assigned" }),
  // Clarinetes
  mkItem({ id: "i08", code: "CL-001", name: "Clarinete Sib Buffet E11", category: "instrument", assignedTo: "m06", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i09", code: "CL-002", name: "Clarinete Sib Buffet E11", category: "instrument", assignedTo: "m07", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i10", code: "CL-003", name: "Clarinete Sib Yamaha 250", category: "instrument", assignedTo: "m08", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i11", code: "CL-004", name: "Clarinete Sib Yamaha 250", category: "instrument", assignedTo: "m09", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i12", code: "CL-005", name: "Clarinete Sib Buffet E11", category: "instrument", assignedTo: "m10", assignedDate: "2024-11-01", status: "assigned" }),
  mkItem({ id: "i13", code: "CL-006", name: "Clarinete Sib Buffet E11", category: "instrument", assignedTo: "m33", assignedDate: "2024-11-15", status: "assigned" }),
  mkItem({ id: "i14", code: "CL-007", name: "Clarinete Bajo Buffet", category: "instrument", assignedTo: null, assignedDate: null, status: "available" }),
  // Saxofones
  mkItem({ id: "i15", code: "SA-001", name: "Saxofón Alto Yamaha YAS-280", category: "instrument", assignedTo: "m11", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i16", code: "SA-002", name: "Saxofón Alto Yamaha YAS-280", category: "instrument", assignedTo: "m12", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i17", code: "SA-003", name: "Saxofón Alto Jupiter JAS-500", category: "instrument", assignedTo: "m13", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i18", code: "SA-004", name: "Saxofón Alto Jupiter JAS-500", category: "instrument", assignedTo: "m34", assignedDate: "2025-01-10", status: "assigned" }),
  mkItem({ id: "i19", code: "ST-001", name: "Saxofón Tenor Yamaha YTS-280", category: "instrument", assignedTo: "m14", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i20", code: "ST-002", name: "Saxofón Tenor Yamaha YTS-280", category: "instrument", assignedTo: "m15", assignedDate: "2024-09-01", status: "assigned" }),
  // Trompetas
  mkItem({ id: "i21", code: "TR-001", name: "Trompeta Sib Bach TR300", category: "instrument", assignedTo: "m16", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i22", code: "TR-002", name: "Trompeta Sib Bach TR300", category: "instrument", assignedTo: "m17", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i23", code: "TR-003", name: "Trompeta Sib Yamaha YTR-2330", category: "instrument", assignedTo: "m18", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i24", code: "TR-004", name: "Trompeta Sib Yamaha YTR-2330", category: "instrument", assignedTo: "m19", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i25", code: "TR-005", name: "Trompeta Sib Bach TR300", category: "instrument", assignedTo: "m35", assignedDate: "2025-02-01", status: "assigned" }),
  mkItem({ id: "i26", code: "TR-006", name: "Trompeta Sib Antigua Winds", category: "instrument", assignedTo: null, assignedDate: null, status: "maintenance" }),
  // Trompas
  mkItem({ id: "i27", code: "TP-001", name: "Trompa en Fa Yamaha YHR-567", category: "instrument", assignedTo: "m20", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i28", code: "TP-002", name: "Trompa en Fa Yamaha YHR-567", category: "instrument", assignedTo: "m21", assignedDate: "2024-09-01", status: "assigned" }),
  // Trombones
  mkItem({ id: "i29", code: "TB-001", name: "Trombón Tenor Yamaha YSL-354", category: "instrument", assignedTo: "m22", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i30", code: "TB-002", name: "Trombón Tenor Yamaha YSL-354", category: "instrument", assignedTo: "m23", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i31", code: "TB-003", name: "Trombón Tenor Bach TB200B", category: "instrument", assignedTo: "m24", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i32", code: "TB-004", name: "Trombón Bajo Bach TB200B", category: "instrument", assignedTo: null, assignedDate: null, status: "available" }),
  // Bombardinos
  mkItem({ id: "i33", code: "BD-001", name: "Bombardino Besson Sovereign", category: "instrument", assignedTo: "m25", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i34", code: "BD-002", name: "Bombardino Besson Sovereign", category: "instrument", assignedTo: "m26", assignedDate: "2024-09-01", status: "assigned" }),
  // Tubas
  mkItem({ id: "i35", code: "TU-001", name: "Tuba Yamaha YBB-321S", category: "instrument", assignedTo: "m27", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i36", code: "TU-002", name: "Tuba Yamaha YBB-321S", category: "instrument", assignedTo: "m28", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i37", code: "TU-003", name: "Tuba Jupiter JTU-1010", category: "instrument", assignedTo: null, assignedDate: null, status: "available" }),
  // Percusión
  mkItem({ id: "i38", code: "PC-001", name: "Caja Clara Pearl Export", category: "instrument", assignedTo: "m29", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i39", code: "PC-002", name: "Bombo Premier", category: "instrument", assignedTo: "m30", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i40", code: "PC-003", name: "Lira Sonor", category: "instrument", assignedTo: "m31", assignedDate: "2024-09-01", status: "assigned" }),
  mkItem({ id: "i41", code: "PC-004", name: 'Platillos Zildjian A 18"', category: "instrument", assignedTo: null, assignedDate: null, status: "available" }),
  mkItem({ id: "i42", code: "PC-005", name: "Timbal Pearl", category: "instrument", assignedTo: null, assignedDate: null, status: "maintenance" }),

  // Trajes — uno por músico + algunos extras
  ...MOCK_MEMBERS.map((m, idx) =>
    mkItem({
      id: `c${String(idx + 1).padStart(2, "0")}`,
      code: `UN-${String(idx + 1).padStart(3, "0")}`,
      name: "Uniforme Completo",
      category: "costume",
      assignedTo: m.id,
      assignedDate: "2024-09-01",
      status: "assigned",
    }),
  ),
  mkItem({ id: "c36", code: "UN-036", name: "Uniforme Completo", category: "costume", assignedTo: null, assignedDate: null, status: "available" }),
  mkItem({ id: "c37", code: "UN-037", name: "Uniforme Completo", category: "costume", assignedTo: null, assignedDate: null, status: "available" }),
  mkItem({ id: "c38", code: "UN-038", name: "Uniforme Completo", category: "costume", assignedTo: null, assignedDate: null, status: "maintenance" }),
  mkItem({ id: "c39", code: "GR-001", name: "Gorra de Gala", category: "costume", assignedTo: null, assignedDate: null, status: "available" }),
  mkItem({ id: "c40", code: "GR-002", name: "Gorra de Gala", category: "costume", assignedTo: null, assignedDate: null, status: "available" }),
];

// ── Store ──────────────────────────────────────────────────

interface InventoryStore {
  members: Member[];
  items: Item[];
  customLocations: string[];
  customStatuses: string[];
  customCategories: string[];
  customSections: string[];
  removedDefaultLocations: string[];
  removedDefaultStatuses: string[];
  removedDefaultCategories: string[];
  removedDefaultSections: string[];
  assignItem: (itemId: string, memberId: string, memberName: string) => void;
  unassignItem: (itemId: string) => void;
  updateItem: (itemId: string, patch: Partial<Omit<Item, "id" | "history">>) => void;
  updateMember: (memberId: string, patch: Partial<Omit<Member, "id">>) => void;
  addItem: (item: Omit<Item, "id" | "history">) => void;
  addMember: (member: Omit<Member, "id">) => void;
  addCustomOption: (field: "location" | "status" | "category" | "section", value: string) => void;
  removeCustomOption: (field: "location" | "status" | "category" | "section", value: string) => void;
  removeDefaultOption: (field: "location" | "status" | "category" | "section", value: string) => void;
  restoreDefaultOptions: (field: "location" | "status" | "category" | "section") => void;
}

export const useInventoryStore = create<InventoryStore>((set) => ({
  members: MOCK_MEMBERS,
  items: MOCK_ITEMS,
  customLocations: [],
  customStatuses: [],
  customCategories: [],
  customSections: [],
  removedDefaultLocations: [],
  removedDefaultStatuses: [],
  removedDefaultCategories: [],
  removedDefaultSections: [],

  assignItem: (itemId, memberId, memberName) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              assignedTo: memberId,
              assignedDate: new Date().toISOString().slice(0, 10),
              status: "assigned" as ItemStatus,
              location: "musician" as ItemLocation,
              history: [
                ...item.history,
                {
                  date: new Date().toISOString().slice(0, 10),
                  action: "assigned" as const,
                  memberId,
                  memberName,
                },
              ],
            }
          : item,
      ),
    })),

  unassignItem: (itemId) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.id !== itemId) return item;
        const prevMember = state.members.find((m) => m.id === item.assignedTo);
        return {
          ...item,
          assignedTo: null,
          assignedDate: null,
          status: "available" as ItemStatus,
          location: "storage" as ItemLocation,
          history: [
            ...item.history,
            {
              date: new Date().toISOString().slice(0, 10),
              action: "unassigned" as const,
              memberId: item.assignedTo ?? undefined,
              memberName: prevMember?.name,
            },
          ],
        };
      }),
    })),

  updateItem: (itemId, patch) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.id !== itemId) return item;
        const history: HistoryEntry[] = [...item.history];
        if (patch.location && patch.location !== item.location) {
          history.push({
            date: new Date().toISOString().slice(0, 10),
            action: "location_changed",
            location: patch.location,
          });
        }
        if (patch.status && patch.status !== item.status) {
          history.push({
            date: new Date().toISOString().slice(0, 10),
            action: "status_changed",
            note: patch.status,
          });
        }
        return { ...item, ...patch, history };
      }),
    })),

  updateMember: (memberId, patch) =>
    set((state) => ({
      members: state.members.map((m) =>
        m.id === memberId ? { ...m, ...patch } : m,
      ),
    })),

  addItem: (item) =>
    set((state) => ({
      items: [...state.items, { ...item, id: `new-${Date.now()}`, history: [] }],
    })),

  addMember: (member) =>
    set((state) => ({
      members: [...state.members, { ...member, id: `m-${Date.now()}` }],
    })),

  addCustomOption: (field, value) =>
    set((state) => {
      const key =
        field === "location" ? "customLocations" :
        field === "status" ? "customStatuses" :
        field === "category" ? "customCategories" :
        "customSections";
      if ((state[key] as string[]).includes(value)) return state;
      return { [key]: [...(state[key] as string[]), value] };
    }),

  removeCustomOption: (field, value) =>
    set((state) => {
      const key =
        field === "location" ? "customLocations" :
        field === "status" ? "customStatuses" :
        field === "category" ? "customCategories" :
        "customSections";
      return { [key]: (state[key] as string[]).filter((v) => v !== value) };
    }),

  removeDefaultOption: (field, value) =>
    set((state) => {
      const key =
        field === "location" ? "removedDefaultLocations" :
        field === "status" ? "removedDefaultStatuses" :
        field === "category" ? "removedDefaultCategories" :
        "removedDefaultSections";
      if ((state[key] as string[]).includes(value)) return state;
      return { [key]: [...(state[key] as string[]), value] };
    }),

  restoreDefaultOptions: (field) =>
    set(() => {
      const key =
        field === "location" ? "removedDefaultLocations" :
        field === "status" ? "removedDefaultStatuses" :
        field === "category" ? "removedDefaultCategories" :
        "removedDefaultSections";
      return { [key]: [] };
    }),
}));
