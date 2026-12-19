import { describe, expect, it } from "vitest";
import type { InventoryItemResponse, PersonResponseDto } from "@/lib/api";
import { itemsOf } from "./people";
import { inventoryType, toInventoryRow } from "./rows";

const item = (itemType: string) =>
  ({ itemType }) as Parameters<typeof inventoryType>[0];

describe("inventoryType", () => {
  it("reads the uniform family the backend actually sends", () => {
    // `GET /items` answers `costume` for a uniform; the tab used to show nothing because of it.
    expect(inventoryType(item("costume"))).toBe("uniform");
  });

  it("keeps accepting the name the dashboard used before", () => {
    expect(inventoryType(item("uniform"))).toBe("uniform");
  });

  it("recognises an instrument regardless of case", () => {
    expect(inventoryType(item("INSTRUMENT"))).toBe("instrument");
  });

  it("leaves anything else as other instead of guessing", () => {
    expect(inventoryType(item("prop"))).toBe("other");
  });
});

const backendItem = (overrides: Record<string, unknown>) =>
  ({
    id: 1,
    code: "INS-CLA-1",
    name: "Clarinete",
    itemType: "INSTRUMENT",
    categoryId: 1,
    category: "Viento",
    statusId: 4,
    status: "Disponible",
    tags: [],
    ...overrides,
  }) as InventoryItemResponse;

const person = (id: number, fullName: string) =>
  ({ id, fullName }) as PersonResponseDto;

describe("toInventoryRow", () => {
  it("carries the holder id the backend exposes as assignedToId", () => {
    const row = toInventoryRow(
      backendItem({ assignedTo: "Ada Lovelace", assignedToId: 7 }),
    );

    expect(row.holderId).toBe(7);
    expect(row.holder).toBe("Ada Lovelace");
  });

  it("leaves the holder id null when the item has no assignment", () => {
    const row = toInventoryRow(backendItem({ assignedTo: null }));

    expect(row.holderId).toBeNull();
    expect(row.holder).toBeNull();
  });
});

describe("itemsOf", () => {
  it("matches a member's items by holder id instead of by name", () => {
    const member = person(7, "Ada Lovelace");
    const rows = [
      toInventoryRow(
        backendItem({
          id: 2,
          name: "Chaqueta",
          assignedTo: "Otra Persona",
          assignedToId: 7,
        }),
      ),
      toInventoryRow(
        backendItem({
          id: 3,
          name: "Trombón",
          assignedTo: "Ada Lovelace",
          assignedToId: 9,
        }),
      ),
    ];

    expect(itemsOf(member, rows).map((row) => row.id)).toEqual([2]);
  });

  it("falls back to the holder name when the backend sends no holder id", () => {
    const member = person(7, "Ada Lovelace");
    const rows = [
      toInventoryRow(
        backendItem({
          id: 4,
          name: "Clarinete",
          assignedTo: " ada lovelace ",
          assignedToId: null,
        }),
      ),
    ];

    expect(itemsOf(member, rows).map((row) => row.id)).toEqual([4]);
  });
});
