import type { InvitationRow } from "@/component/dashboard/view";
import { type InvitationSummary, listInvitations } from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";

/**
 * The invitations screen's read.
 *
 * `GET /invites` already answers each invitation with its derived status and the instants of its
 * lifecycle; the row keeps those raw and lets the component format them, so a render never
 * re-derives what the backend decided.
 */
export async function invitationRows(
  next: string,
): Promise<InvitationRow[] | null> {
  return renderRead(
    async () => {
      const invitations = await listInvitations(RENDER_SAFE);

      return invitations.map(
        (invitation: InvitationSummary): InvitationRow => ({
          id: invitation.id,
          email: invitation.inviteeMail,
          section: invitation.groupName,
          status: invitation.status,
          token: invitation.token,
          createdAt: invitation.createdAt,
          expiresAt: invitation.expiresAt,
          acceptedAt: invitation.acceptedAt,
          revokedAt: invitation.revokedAt,
          createdBy: invitation.createdBy,
        }),
      );
    },
    next,
    "could not load the invitations",
  );
}
