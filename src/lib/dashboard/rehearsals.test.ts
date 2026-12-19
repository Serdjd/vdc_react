import { describe, expect, it } from "vitest";
import type { AttendanceSheetRow } from "@/component/dashboard/view";
import type { PersonRehearsalResponseDto } from "@/lib/api";
import {
  attendanceIsStale,
  attendancePayload,
  BAND_TIME_ZONE,
  bandClock,
  bandDateKey,
  durationFromForm,
  durationToForm,
  formFromInstant,
  instantFromForm,
  mayMark,
  rehearsalAgendaEntry,
  rehearsalFace,
  rehearsalIsOpen,
  rehearsalState,
  rehearsalVenue,
  splitAttendance,
} from "./rehearsals";

/**
 * The pure part of the rehearsal data layer.
 *
 * The four panel faces, the "sin cerrar" marker, the two acts the sheet keeps apart, who may mark
 * and the venue coordinates the maps link opens are decisions the screens read straight off these
 * helpers, so they are pinned here: no DOM, no network, no backend.
 */

describe("the four faces of the panel", () => {
  it("previews a scheduled rehearsal", () => {
    expect(rehearsalFace("SCHEDULED", false)).toBe("preview");
  });

  it("stays on the preview when the rehearsal was cancelled, marks or not", () => {
    expect(rehearsalFace("CANCELLED", false)).toBe("preview");
    expect(rehearsalFace("CANCELLED", true)).toBe("preview");
  });

  it("is live while the rehearsal is in progress", () => {
    expect(rehearsalFace("IN_PROGRESS", false)).toBe("live");
    expect(rehearsalFace("IN_PROGRESS", true)).toBe("live");
  });

  it("asks for the record once the rehearsal is finalized and nobody recorded it", () => {
    expect(rehearsalFace("FINALIZED", false)).toBe("after");
  });

  it("is done when the rehearsal is finalized and the attendance was recorded", () => {
    expect(rehearsalFace("FINALIZED", true)).toBe("done");
  });

  it("reads a state the backend sends as a free string, and claims nothing for one it does not know", () => {
    expect(rehearsalState("FINALIZED")).toBe("FINALIZED");
    expect(rehearsalState("POSTPONED")).toBe("SCHEDULED");
  });
});

describe('the month\'s "sin cerrar" marker', () => {
  it("marks a finalized rehearsal nobody recorded", () => {
    expect(rehearsalIsOpen("FINALIZED", false)).toBe(true);
  });

  it("clears as soon as the attendance is recorded", () => {
    expect(rehearsalIsOpen("FINALIZED", true)).toBe(false);
  });

  it("never marks a rehearsal that is not finished", () => {
    expect(rehearsalIsOpen("SCHEDULED", false)).toBe(false);
    expect(rehearsalIsOpen("IN_PROGRESS", false)).toBe(false);
    expect(rehearsalIsOpen("CANCELLED", false)).toBe(false);
  });
});

describe("the two acts of the sheet, one field each", () => {
  const responses = ["INVITED", "CONFIRMED", "DENIED"] as const;
  const marks = ["PENDING", "ATTENDED", "MISSES"] as const;

  it("reads both acts for every combination of the two enums", () => {
    for (const response of responses) {
      for (const mark of marks) {
        expect(splitAttendance(response, mark)).toEqual({ response, mark });
      }
    }
  });

  it("keeps the answer of somebody who confirmed and then missed", () => {
    expect(splitAttendance("CONFIRMED", "MISSES")).toEqual({
      response: "CONFIRMED",
      mark: "MISSES",
    });
  });

  it("reads an untouched row as invited and not marked", () => {
    expect(splitAttendance("INVITED", "PENDING")).toEqual({
      response: "INVITED",
      mark: "PENDING",
    });
  });

  it("reports no person row as no answer and no mark, without inventing one", () => {
    expect(splitAttendance(null, null)).toEqual({
      response: null,
      mark: "PENDING",
    });
    expect(splitAttendance(undefined, undefined)).toEqual({
      response: null,
      mark: "PENDING",
    });
  });

  it("does not invent a value for one the contract does not name", () => {
    expect(splitAttendance("SOMETHING_ELSE", "SOMETHING_ELSE")).toEqual({
      response: null,
      mark: "PENDING",
    });
  });
});

describe("one row of the month", () => {
  const row: PersonRehearsalResponseDto = {
    id: 7,
    title: "Ensayo general",
    date: "2026-12-08T19:00:00Z",
    state: "FINALIZED",
    response: "CONFIRMED",
    attendance: "MISSES",
    convoked: 12,
    marked: 10,
    attendanceRecorded: false,
  };

  it("is open while the list says the attendance was not recorded", () => {
    expect(rehearsalAgendaEntry(row)).toMatchObject({
      open: true,
      face: "after",
      time: "20:00",
    });
  });

  it("closes as soon as the list says the attendance was recorded", () => {
    expect(
      rehearsalAgendaEntry({ ...row, attendanceRecorded: true }),
    ).toMatchObject({
      open: false,
      face: "done",
    });
  });

  it("keeps the answer and the mark the row carries, together", () => {
    expect(rehearsalAgendaEntry(row)).toMatchObject({
      response: "CONFIRMED",
      mark: "MISSES",
    });
  });

  it("reports an organizer who was not convoked as no answer and no mark", () => {
    expect(
      rehearsalAgendaEntry({ ...row, response: null, attendance: null }),
    ).toMatchObject({ response: null, mark: "PENDING" });
  });
});

describe("who may record the attendance", () => {
  const groupIds = [3, 5];

  it("lets an admin mark any rehearsal", () => {
    expect(mayMark({ role: "ADMIN" }, [])).toBe(true);
    expect(mayMark({ role: "ADMIN", groupId: 9 }, groupIds)).toBe(true);
  });

  it("lets a group leader mark the rehearsals of their own group", () => {
    expect(mayMark({ role: "GROUP_LEADER", groupId: 5 }, groupIds)).toBe(true);
  });

  it("stops a group leader whose group is not convoked", () => {
    expect(mayMark({ role: "GROUP_LEADER", groupId: 9 }, groupIds)).toBe(false);
    expect(mayMark({ role: "GROUP_LEADER" }, groupIds)).toBe(false);
    expect(mayMark({ role: "GROUP_LEADER", groupId: null }, groupIds)).toBe(
      false,
    );
  });

  it("stops a musician, convoked or not", () => {
    expect(mayMark({ role: "MUSICIAN", groupId: 5 }, groupIds)).toBe(false);
    expect(mayMark({ role: "MUSICIAN" }, [])).toBe(false);
  });

  it("stops a session that could not be read", () => {
    expect(mayMark(null, groupIds)).toBe(false);
  });
});

describe("the coordinates of a venue", () => {
  it("reads the wire point as latitude, then longitude", () => {
    expect(
      rehearsalVenue({
        id: 4,
        name: "Local de la banda",
        // `x` is the longitude and `y` the latitude on the wire.
        point: { x: -8.4115, y: 43.3623 },
        active: true,
      }),
    ).toEqual({
      id: 4,
      name: "Local de la banda",
      point: { latitude: 43.3623, longitude: -8.4115 },
    });
  });

  it("reports a venue without coordinates, and no venue, as such", () => {
    expect(
      rehearsalVenue({ id: 4, name: "Local", point: null, active: true }),
    ).toEqual({ id: 4, name: "Local", point: null });
    expect(rehearsalVenue(null)).toBeNull();
    expect(rehearsalVenue(undefined)).toBeNull();
  });
});

describe("the date of a rehearsal on the wire", () => {
  it("is the band's timezone, not local-as-UTC", () => {
    expect(BAND_TIME_ZONE).toBe("Europe/Madrid");
    // Madrid is CET in December (+01:00) and CEST in July (+02:00).
    expect(instantFromForm("2026-12-08", "20:00")).toBe("2026-12-08T19:00:00Z");
    expect(instantFromForm("2026-07-14", "20:00")).toBe("2026-07-14T18:00:00Z");
  });

  it("round-trips the yyyy-mm-dd and hh:mm the native inputs work with", () => {
    const instant = instantFromForm("2026-03-21", "19:30");

    expect(instant).toBe("2026-03-21T18:30:00Z");
    expect(instant === null ? null : formFromInstant(instant)).toEqual({
      date: "2026-03-21",
      time: "19:30",
    });
  });

  it("refuses a date or a time that is not a real one", () => {
    expect(instantFromForm("2026-02-31", "20:00")).toBeNull();
    expect(instantFromForm("08/12/2026", "20:00")).toBeNull();
    expect(instantFromForm("2026-12-8", "20:00")).toBeNull();
    expect(instantFromForm("2026-12-08", "24:00")).toBeNull();
    expect(instantFromForm("2026-12-08", "20:60")).toBeNull();
    expect(instantFromForm("2026-12-08", "")).toBeNull();
  });

  it("refuses to read a date the backend did not send as an instant", () => {
    expect(formFromInstant("no es una fecha")).toBeNull();
    expect(formFromInstant("")).toBeNull();
  });

  it("reads the wall clock and the day key of the month grid", () => {
    expect(bandClock("2026-12-08T19:00:00Z")).toMatchObject({
      year: 2026,
      month: 12,
      day: 8,
      hours: 20,
      minutes: 0,
    });
    expect(bandDateKey("2026-12-08T23:30:00Z")).toBe("2026-12-09");
    expect(bandDateKey("no es una fecha")).toBeNull();
  });
});

describe("the duration of a rehearsal on the wire", () => {
  it("is HH:mm:ss, padded, and reads back as hh:mm", () => {
    expect(durationFromForm("01:30")).toBe("01:30:00");
    expect(durationFromForm("1:30")).toBe("01:30:00");
    expect(durationFromForm("02:00:00")).toBe("02:00:00");
    expect(durationToForm("01:30:00")).toBe("01:30");
  });

  it("round-trips the hh:mm the form works with", () => {
    const wire = durationFromForm("02:15");

    expect(wire === null ? null : durationToForm(wire)).toBe("02:15");
  });

  it("refuses a duration that is not a real one", () => {
    expect(durationFromForm("01:70")).toBeNull();
    expect(durationFromForm("24:00")).toBeNull();
    expect(durationFromForm("1.5")).toBeNull();
    expect(durationFromForm("")).toBeNull();
    expect(durationToForm("01:30")).toBeNull();
    expect(durationToForm("1:30:00")).toBeNull();
  });
});

describe("the attendance save payload", () => {
  const sheet: AttendanceSheetRow[] = [
    { personId: 1, stored: "PENDING", mark: "ATTENDED" },
    { personId: 2, stored: "MISSES", mark: null },
    { personId: 3, stored: "PENDING", mark: null },
    { personId: 4, stored: "MISSES", mark: "PENDING" },
  ];

  it("replaces the whole list: every row travels, changed or not", () => {
    expect(attendancePayload(sheet)).toEqual([
      { personId: 1, attendance: "ATTENDED" },
      { personId: 2, attendance: "MISSES" },
      { personId: 3, attendance: "PENDING" },
      { personId: 4, attendance: "PENDING" },
    ]);
  });

  it("sends PENDING for a row nobody marked, instead of dropping it", () => {
    expect(
      attendancePayload([{ personId: 9, stored: "PENDING", mark: null }]),
    ).toEqual([{ personId: 9, attendance: "PENDING" }]);
  });

  it("lets the leader's mark win over the stored value", () => {
    expect(
      attendancePayload([{ personId: 1, stored: "PENDING", mark: "MISSES" }]),
    ).toEqual([{ personId: 1, attendance: "MISSES" }]);
  });

  it("clears a row when the leader unmarks it", () => {
    expect(
      attendancePayload([{ personId: 9, stored: "ATTENDED", mark: "PENDING" }]),
    ).toEqual([{ personId: 9, attendance: "PENDING" }]);
  });

  it("refuses the save instead of dropping a person it cannot express", () => {
    expect(
      attendancePayload([
        { personId: 5, stored: "SOMETHING_ELSE", mark: null },
      ]),
    ).toBeNull();
  });

  it("refuses an answer where a mark belongs, instead of saving it as one", () => {
    expect(
      attendancePayload([{ personId: 5, stored: "CONFIRMED", mark: null }]),
    ).toBeNull();
  });

  it("has nothing to send for an empty sheet", () => {
    expect(attendancePayload([])).toEqual([]);
  });
});

describe("attendancePayload · clearing a row", () => {
  const row = (
    personId: number,
    stored: "ATTENDED" | "MISSES" | "PENDING",
    mark: "ATTENDED" | "MISSES" | "PENDING" | null,
  ) => ({ personId, name: `Persona ${personId}`, stored, mark });

  it("sends PENDING when the leader clears a mark", () => {
    expect(attendancePayload([row(1, "MISSES", "PENDING")])).toEqual([
      { personId: 1, attendance: "PENDING" },
    ]);
  });

  it("sends the stored mark when the leader did not touch the row", () => {
    expect(attendancePayload([row(1, "MISSES", null)])).toEqual([
      { personId: 1, attendance: "MISSES" },
    ]);
  });
});

describe("attendanceIsStale", () => {
  const row = (
    personId: number,
    stored: "ATTENDED" | "MISSES" | "PENDING",
    mark: "ATTENDED" | "MISSES" | null = null,
  ) => ({ personId, name: `Persona ${personId}`, stored, mark });

  it("flags a sheet that would revert somebody else's mark", () => {
    expect(
      attendanceIsStale(
        [row(1, "ATTENDED")],
        [{ personId: 1, attendance: "MISSES" }],
      ),
    ).toBe(true);
  });

  it("keeps quiet when the sheet still matches the server", () => {
    expect(
      attendanceIsStale(
        [row(1, "ATTENDED")],
        [{ personId: 1, attendance: "ATTENDED" }],
      ),
    ).toBe(false);
  });

  it("still blocks a row the leader is changing when the server moved under it", () => {
    // The leader read ATTENDED and is marking MISSES; the server already says MISSES. The row the
    // leader changed is not exempt: the rest of the sheet travels with the same stale premise.
    expect(
      attendanceIsStale(
        [row(1, "ATTENDED", "MISSES")],
        [{ personId: 1, attendance: "MISSES" }],
      ),
    ).toBe(true);
  });

  it("flags a row the leader is marking when the sheet it came from already moved", () => {
    // The leader read PENDING and is marking MISSES; the server already says ATTENDED. Even for the
    // row being changed the premise is old, and the rest of the sheet travels with the same save.
    expect(
      attendanceIsStale(
        [row(1, "PENDING", "MISSES")],
        [{ personId: 1, attendance: "ATTENDED" }],
      ),
    ).toBe(true);
  });

  it("cannot be stale about somebody the server does not list", () => {
    expect(attendanceIsStale([row(9, "ATTENDED")], [])).toBe(false);
  });
});
