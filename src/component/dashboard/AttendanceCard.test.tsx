import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import AttendanceCard from "./AttendanceCard";

beforeAll(async () => {
  await i18nReady;
});

describe("AttendanceCard", () => {
  it("paints the latest year's percentage, counts and progress bar", () => {
    renderWithI18n(
      <AttendanceCard
        attendance={[
          { year: 2025, convoked: 10, attended: 7 },
          { year: 2026, convoked: 2, attended: 1 },
        ]}
      />,
    );

    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(
      screen.getByText(i18n.t("dashboard.profile.rehearsals")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        i18n.t("dashboard.profile.attendancePercentage", { value: 50 }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        i18n.t("dashboard.profile.rehearsalCount", {
          attended: 1,
          convoked: 2,
        }),
      ),
    ).toBeInTheDocument();

    const bar = screen.getByRole("progressbar", {
      name: i18n.t("dashboard.profile.attendanceLabel"),
    });
    expect(bar).toHaveAttribute("aria-valuenow", "50");
    expect(bar.firstElementChild).toHaveStyle({ width: "50%" });
  });

  it("paints a dash instead of a percentage when nobody was convoked", () => {
    renderWithI18n(
      <AttendanceCard
        attendance={[{ year: 2026, convoked: 0, attended: 0 }]}
      />,
    );

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", {
        name: i18n.t("dashboard.profile.attendanceLabel"),
      }),
    ).toHaveAttribute("aria-valuenow", "0");
  });

  it("shows the empty state when there are no attendance entries", () => {
    renderWithI18n(<AttendanceCard attendance={[]} />);

    expect(
      screen.getByText(i18n.t("dashboard.profile.noAttendance")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});
