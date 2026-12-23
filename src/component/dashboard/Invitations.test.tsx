import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Invitations from "./Invitations";
import { formatDate, type InvitationRow } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

const action = vi.hoisted(() => ({
  result: { current: { status: "idle" } as Record<string, unknown> },
  received: [] as FormData[],
}));

vi.mock("./invitation-action", () => ({
  invitationAction: vi.fn(async (_previous: unknown, formData: FormData) => {
    action.received.push(formData);

    return action.result.current;
  }),
}));

type TestRow = InvitationRow & { email: string };

const ACCEPTED_AT = "2026-12-10T12:00:00Z";

const PENDING: TestRow = {
  id: 7,
  email: "nuevo@ejemplo.com",
  status: "PENDING",
  token: "tok-pending",
  createdAt: "2026-12-16T10:00:00Z",
  expiresAt: "2026-12-17T10:00:00Z",
  acceptedAt: null,
  revokedAt: null,
  createdBy: "Sergio",
};

const ACCEPTED: TestRow = {
  id: 8,
  email: "aceptada@ejemplo.com",
  status: "ACCEPTED",
  token: "tok-accepted",
  createdAt: "2026-12-09T10:00:00Z",
  expiresAt: "2026-12-11T10:00:00Z",
  acceptedAt: ACCEPTED_AT,
  revokedAt: null,
  createdBy: "Sergio",
};

const EXPIRED: TestRow = {
  id: 9,
  email: "caducada@ejemplo.com",
  status: "EXPIRED",
  token: "tok-expired",
  createdAt: "2026-12-01T10:00:00Z",
  expiresAt: "2026-12-02T10:00:00Z",
  acceptedAt: null,
  revokedAt: null,
  createdBy: "Sergio",
};

const REVOKED: TestRow = {
  id: 10,
  email: "revocada@ejemplo.com",
  status: "REVOKED",
  token: "tok-revoked",
  createdAt: "2026-12-03T10:00:00Z",
  expiresAt: "2026-12-04T10:00:00Z",
  acceptedAt: null,
  revokedAt: "2026-12-03T11:00:00Z",
  createdBy: "Sergio",
};

const ROWS = [PENDING, ACCEPTED, EXPIRED, REVOKED];

function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string;
}

function table(): HTMLElement {
  return screen.getByRole("table");
}

function rowOf(email: string): HTMLElement {
  const cell = within(table()).getByText(email);
  const row = cell.closest("tr");

  if (!row) throw new Error(`no table row for ${email}`);

  return row;
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  action.received.length = 0;
  action.result.current = { status: "idle" };
});

describe("Invitations list", () => {
  it("paints each status with its own chip and shows the pending registration link", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    expect(screen.getByRole("list")).toHaveClass("md:hidden");
    expect(table()).toHaveClass("hidden", "md:table");
    expect(
      within(table())
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual([
      t("dashboard.invitationsPage.columns.email"),
      t("dashboard.invitationsPage.columns.status"),
      t("dashboard.invitationsPage.columns.created"),
      t("dashboard.invitationsPage.columns.expires"),
      t("dashboard.invitationsPage.columns.actions"),
    ]);
    expect(
      within(table()).queryByRole("columnheader", {
        name: t("dashboard.invitationsPage.columns.section"),
      }),
    ).toBeNull();

    const chips = {
      pending: within(rowOf(PENDING.email)).getByText(
        t("dashboard.invitationsPage.statuses.pending"),
      ),
      accepted: within(rowOf(ACCEPTED.email)).getByText(
        t("dashboard.invitationsPage.statuses.accepted"),
      ),
      expired: within(rowOf(EXPIRED.email)).getByText(
        t("dashboard.invitationsPage.statuses.expired"),
      ),
      revoked: within(rowOf(REVOKED.email)).getByText(
        t("dashboard.invitationsPage.statuses.revoked"),
      ),
    };

    expect(chips.pending).toHaveClass("text-ochre");
    expect(chips.accepted).toHaveClass("text-green");
    expect(chips.expired).toHaveClass("text-ink-2");
    expect(chips.revoked).toHaveClass("text-danger");
    expect(
      new Set(Object.values(chips).map((chip) => chip.className)).size,
    ).toBe(4);

    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const copy = within(rowOf(PENDING.email)).getByRole("button", {
      name: t("dashboard.forms.copyLink"),
    });
    await user.click(copy);
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/es/registry?token=${PENDING.token}`,
    );
    for (const row of [ACCEPTED, EXPIRED, REVOKED]) {
      expect(
        within(rowOf(row.email)).queryByRole("button", {
          name: t("dashboard.forms.copyLink"),
        }),
      ).toBeNull();
    }
  });

  it("shows the creation date, the expiry date or the accepted date on each row", () => {
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    expect(
      within(rowOf(PENDING.email)).getByText(
        formatDate(PENDING.createdAt, "es"),
      ),
    ).toBeInTheDocument();
    expect(
      within(rowOf(PENDING.email)).getByText(
        formatDate(PENDING.expiresAt, "es"),
      ),
    ).toBeInTheDocument();
    expect(
      within(rowOf(ACCEPTED.email)).getByText(formatDate(ACCEPTED_AT, "es")),
    ).toBeInTheDocument();
    expect(
      within(rowOf(ACCEPTED.email)).queryByText(
        formatDate(ACCEPTED.expiresAt, "es"),
      ),
    ).toBeNull();
    expect(
      within(rowOf(EXPIRED.email)).getByText(
        formatDate(EXPIRED.expiresAt, "es"),
      ),
    ).toBeInTheDocument();
  });

  it("offers undo only on pending and expired invitations", () => {
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    for (const row of [PENDING, EXPIRED]) {
      expect(
        within(rowOf(row.email)).getByRole("button", {
          name: t("dashboard.invitationsPage.revoke"),
        }),
      ).toBeInTheDocument();
    }

    for (const row of [ACCEPTED, REVOKED]) {
      expect(
        within(rowOf(row.email)).queryByRole("button", {
          name: t("dashboard.invitationsPage.revoke"),
        }),
      ).toBeNull();
    }
  });

  it("distinguishes an empty list, an unavailable read and no permission", () => {
    const empty = renderWithI18n(<Invitations rows={[]} canManage />);

    expect(
      screen.getByText(t("dashboard.invitationsPage.empty")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    empty.unmount();

    const unavailable = renderWithI18n(<Invitations rows={null} canManage />);

    expect(
      screen.getByText(t("dashboard.invitationsPage.unavailable")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    unavailable.unmount();

    renderWithI18n(<Invitations rows={ROWS} canManage={false} />);

    expect(
      screen.getByText(t("dashboard.invitationsPage.noPermission")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("Invitations undo confirmation", () => {
  it("asks for confirmation naming the invitee and cancelling leaves every row untouched", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    await user.click(
      within(rowOf(PENDING.email)).getByRole("button", {
        name: t("dashboard.invitationsPage.revoke"),
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.invitationsPage.confirm.title", {
        email: PENDING.email,
      }),
    });
    expect(
      within(dialog).getByText(
        t("dashboard.invitationsPage.confirm.body", {
          email: PENDING.email,
        }),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: t("dashboard.forms.cancel"),
      }),
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(action.received).toHaveLength(0);
    expect(
      within(rowOf(ACCEPTED.email)).getByText(ACCEPTED.email),
    ).toBeInTheDocument();
  });

  it("posts the id and locale to the action and confirms the undo beside that invitation", async () => {
    const user = userEvent.setup();
    action.result.current = {
      status: "success",
      scope: `revoke:${PENDING.id}`,
    };
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    await user.click(
      within(rowOf(PENDING.email)).getByRole("button", {
        name: t("dashboard.invitationsPage.revoke"),
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.invitationsPage.confirm.title", {
        email: PENDING.email,
      }),
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: t("dashboard.invitationsPage.confirm.action"),
      }),
    );

    await waitFor(() => expect(action.received).toHaveLength(1));
    expect(action.received[0].get("id")).toBe(String(PENDING.id));
    expect(action.received[0].get("lng")).toBe("es");
    expect(screen.queryByRole("dialog")).toBeNull();

    expect(
      await within(rowOf(PENDING.email)).findByRole("status"),
    ).toHaveTextContent(t("dashboard.invitationsPage.revoked"));
    expect(within(rowOf(ACCEPTED.email)).queryByRole("status")).toBeNull();
  });

  it("shows a refused undo as an error banner inside that invitation's row only", async () => {
    const user = userEvent.setup();
    action.result.current = {
      status: "error",
      code: "invalid",
      detail: "La invitación ya fue aceptada.",
      scope: `revoke:${PENDING.id}`,
    };
    renderWithI18n(<Invitations rows={ROWS} canManage />);

    await user.click(
      within(rowOf(PENDING.email)).getByRole("button", {
        name: t("dashboard.invitationsPage.revoke"),
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.invitationsPage.confirm.title", {
        email: PENDING.email,
      }),
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: t("dashboard.invitationsPage.confirm.action"),
      }),
    );

    await waitFor(() => expect(action.received).toHaveLength(1));

    const alert = await within(rowOf(PENDING.email)).findByRole("alert");
    expect(alert).toHaveTextContent(t("dashboard.forms.errors.invalid"));
    expect(alert).toHaveTextContent("La invitación ya fue aceptada.");
    expect(within(rowOf(EXPIRED.email)).queryByRole("alert")).toBeNull();
    expect(within(rowOf(PENDING.email)).queryByRole("status")).toBeNull();
  });
});
