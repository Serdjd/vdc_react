import { notFound } from "next/navigation";
import RehearsalForm, {
  type RehearsalFormEdit,
} from "@/component/dashboard/RehearsalForm";
import type { RehearsalDetailView } from "@/component/dashboard/view";
import {
  durationToForm,
  formFromInstant,
  rehearsalDetail,
  rehearsalFormOptions,
} from "@/lib/dashboard/rehearsals";

export const dynamic = "force-dynamic";

/**
 * The edit screen of a rehearsal: the same form, prefilled, plus the state block.
 *
 * Three reads, and the catalog keeps the venue the rehearsal already points at even when the
 * catalog stopped listing it, so an edit can never silently replace it. A rehearsal that does not
 * exist is a 404.
 */
export default async function EditRehearsalPage({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { lng, id } = await params;
  const rehearsalId = Number(id);

  if (!Number.isInteger(rehearsalId) || rehearsalId <= 0) notFound();

  const next = `/${lng}/dashboard/rehearsals/${id}/edit`;
  const detail = await rehearsalDetail(rehearsalId, next);

  if (detail === null) notFound();

  const options = await rehearsalFormOptions(next, detail.venue);

  return <RehearsalForm options={options} edit={editOf(detail)} />;
}

/**
 * The form's values, converted from the wire formats the detail carries.
 *
 * The conversion is the data layer's (`formFromInstant`, `durationToForm`), so the form works with
 * `dd/mm/yyyy` and `hh:mm` and the band's timezone stays in one place. A value that cannot be read
 * travels as an empty field, which the browser then refuses to submit instead of the form inventing
 * a date.
 */
function editOf(detail: RehearsalDetailView): RehearsalFormEdit {
  const when = formFromInstant(detail.date);

  return {
    id: detail.id,
    state: detail.state,
    attendanceRecorded: detail.face === "done",
    values: {
      title: detail.title,
      comment: detail.comment,
      date: when?.date ?? "",
      time: when?.time ?? "",
      duration: durationToForm(detail.duration) ?? "",
      venueId: detail.venue?.id ?? null,
      groupIds: detail.groupIds,
    },
  };
}
