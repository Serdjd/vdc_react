import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PersonResponseDto, UserProfileResponse } from "@/lib/api";

const api = vi.hoisted(() => ({
  allCategories: vi.fn(),
  allEntries: vi.fn(),
  allGroups: vi.fn(),
  allUsers: vi.fn(),
  categories: vi.fn(),
  groups: vi.fn(),
  isApiError: vi.fn(() => false),
  locations: vi.fn(),
  people: vi.fn(),
  playedInstrumentTypes: vi.fn(),
  statuses: vi.fn(),
  tags: vi.fn(),
}));

vi.mock("@/lib/api", () => api);

import { settingsView } from "./catalogs";

const person = (
  id: number,
  fullName: string,
  groupId: number,
): PersonResponseDto =>
  ({
    id,
    fullName,
    groupId,
    groupName: `Sección ${groupId}`,
    federated: false,
    tags: [],
    playedInstrumentTypes: [],
  }) as PersonResponseDto;

const account = (
  id: number,
  overrides: Partial<UserProfileResponse>,
): UserProfileResponse => ({
  id,
  name: `Cuenta ${id}`,
  email: `cuenta${id}@ejemplo.com`,
  role: "MUSICIAN",
  active: true,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.allEntries.mockResolvedValue([]);
  api.allCategories.mockResolvedValue([]);
  api.allGroups.mockResolvedValue([]);
  api.categories.mockResolvedValue([]);
  api.groups.mockResolvedValue([]);
  api.locations.mockResolvedValue([]);
  api.statuses.mockResolvedValue([]);
  api.tags.mockResolvedValue([]);
  api.playedInstrumentTypes.mockResolvedValue([]);
  api.people.mockResolvedValue([]);
  api.allUsers.mockResolvedValue([]);
});

describe("settingsView directory", () => {
  it("skips both directory reads and carries no accounts or candidates for a non-admin", async () => {
    const view = await settingsView("/es/dashboard/settings", {
      includeDirectory: false,
    });

    expect(api.people).not.toHaveBeenCalled();
    expect(api.allUsers).not.toHaveBeenCalled();
    expect(view.users).toBeNull();
    expect(view.leaderCandidates).toBeNull();
    expect(view.entryCatalogs).toHaveLength(4);
  });

  it("reads and maps the accounts and eligible leaders for an admin", async () => {
    api.people.mockResolvedValue([
      person(7, "Ada López", 20),
      person(8, "Beto Ruiz", 21),
    ]);
    api.allUsers.mockResolvedValue([
      account(1, {
        name: "Ada López",
        email: "ada@ejemplo.com",
        role: "MUSICIAN",
        personId: 7,
      }),
      account(2, {
        name: "Beto Ruiz",
        email: "beto@ejemplo.com",
        role: "ADMIN",
        personId: 8,
        active: false,
      }),
    ]);

    const view = await settingsView("/es/dashboard/settings", {
      includeDirectory: true,
    });

    expect(api.people).toHaveBeenCalledTimes(1);
    expect(api.allUsers).toHaveBeenCalledTimes(1);
    expect(view.users).toEqual([
      {
        id: 1,
        name: "Ada López",
        email: "ada@ejemplo.com",
        role: "MUSICIAN",
        active: true,
      },
      {
        id: 2,
        name: "Beto Ruiz",
        email: "beto@ejemplo.com",
        role: "ADMIN",
        active: false,
      },
    ]);
    expect(view.leaderCandidates).toEqual([
      { id: 7, label: "Ada López", groupId: 20 },
    ]);
  });

  it("reports failed directory reads as null instead of an empty candidate list", async () => {
    api.people.mockResolvedValue([person(7, "Ada López", 20)]);
    api.allUsers.mockRejectedValue(new Error("directory unavailable"));

    const accountsFailed = await settingsView("/es/dashboard/settings", {
      includeDirectory: true,
    });

    expect(accountsFailed.users).toBeNull();
    expect(accountsFailed.leaderCandidates).toBeNull();

    vi.clearAllMocks();
    api.allEntries.mockResolvedValue([]);
    api.allCategories.mockResolvedValue([]);
    api.allGroups.mockResolvedValue([]);
    api.people.mockRejectedValue(new Error("members unavailable"));
    api.allUsers.mockResolvedValue([
      account(1, { role: "MUSICIAN", personId: 7 }),
    ]);

    const membersFailed = await settingsView("/es/dashboard/settings", {
      includeDirectory: true,
    });

    expect(membersFailed.users).toEqual([
      {
        id: 1,
        name: "Cuenta 1",
        email: "cuenta1@ejemplo.com",
        role: "MUSICIAN",
        active: true,
      },
    ]);
    expect(membersFailed.leaderCandidates).toBeNull();
  });

  it("keeps an empty list when the directory answered with no eligible members", async () => {
    api.people.mockResolvedValue([person(7, "Ada López", 20)]);
    api.allUsers.mockResolvedValue([
      account(1, { role: "ADMIN", personId: 7 }),
    ]);

    const view = await settingsView("/es/dashboard/settings", {
      includeDirectory: true,
    });

    expect(view.leaderCandidates).toEqual([]);
  });
});
