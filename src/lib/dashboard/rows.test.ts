import { describe, expect, it } from "vitest";
import { inventoryType } from "./rows";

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
