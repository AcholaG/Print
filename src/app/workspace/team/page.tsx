import { changeRole, removeMember, revokeInvitation } from "@/app/actions/team";
import { InviteForm } from "@/components/forms/TeamForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { canManage, ROLE_LABEL, teamOf } from "@/lib/team";

export default async function TeamPage() {
  const s = await requireSession();
  if (s.org.kind === "individual") return <><PageHead title="Team" /><p className="muted">Personal accounts don’t have teams.</p></>;
  const { members, invites } = await teamOf(s.org.id);
  const manage = canManage(s);
  return (
    <>
      <PageHead title="Team" intro={`Everyone here acts for ${s.org.name}: posting, quoting and messaging. Owners and admins also manage the profile, team, verification and plan.`} />
      <div className="table-scroll">
        <table className="ws-table">
          <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Joined</th>{manage ? <th scope="col"><span className="vh">Actions</span></th> : null}</tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.userId}>
              <th scope="row">{m.name}{m.userId === s.user.id ? " (you)" : ""}</th>
              <td>{m.email}</td>
              <td>{s.role === "owner" && m.userId !== s.user.id ? (
                <form action={changeRole} className="inline-actions">
                  <input type="hidden" name="userId" value={m.userId} />
                  <select name="role" defaultValue={m.role} aria-label={`Role for ${m.name}`}>{(["owner", "admin", "member"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                  <button className="secondary small">Change</button>
                </form>
              ) : ROLE_LABEL[m.role]}</td>
              <td>{formatDate(m.since)}</td>
              {manage ? <td>{m.userId !== s.user.id && (m.role !== "owner" || s.role === "owner") ? (
                <form action={removeMember}><input type="hidden" name="userId" value={m.userId} /><button className="secondary small" aria-label={`Remove ${m.name}`}>Remove</button></form>
              ) : null}</td> : null}
            </tr>
          ))}</tbody>
        </table>
      </div>
      {manage ? (
        <>
          <p className="muted small">Removing someone deletes their login. Their past posts, quotations and messages stay with {s.org.name}.</p>
          {invites.length ? (
            <section className="ws-panel">
              <h2>Pending invitations</h2>
              <ul className="ws-list">{invites.map((i) => (
                <li key={i.id} className="split"><span>{i.email} · {ROLE_LABEL[i.role]} · expires {formatDate(i.expiresAt)}</span>
                  <form action={revokeInvitation}><input type="hidden" name="id" value={i.id} /><button className="secondary small">Revoke</button></form></li>
              ))}</ul>
            </section>
          ) : null}
          <InviteForm />
        </>
      ) : <p className="muted">Ask an owner or admin to invite people.</p>}
    </>
  );
}
