import { Bookmark, Check, Plus } from "lucide-react";
import { toggleFollow, toggleSave } from "@/app/actions/network";

// Plain forms posting to server actions: they work without JavaScript.
export function FollowButton({ orgId, following, compact, back }: { orgId: string; following: boolean; compact?: boolean; back: string }) {
  return (
    <form action={toggleFollow}>
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      {compact
        ? <button className="icon-btn" aria-label={following ? "Unfollow" : "Follow"} aria-pressed={following}>{following ? <Check size={17} /> : <Plus size={17} />}</button>
        : <button className="secondary" aria-pressed={following}>{following ? "Following" : "+ Follow"}</button>}
    </form>
  );
}

export function SaveButton({ type, id, saved, back, label }: { type: "post" | "opportunity"; id: string; saved: boolean; back: string; label?: boolean }) {
  return (
    <form action={toggleSave}>
      <input type="hidden" name="itemType" value={type} /><input type="hidden" name="itemId" value={id} /><input type="hidden" name="back" value={back} />
      <button className={label ? (saved ? "active-text" : "") : "icon-btn"} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save"} title={saved ? "Saved" : "Save"}>
        <Bookmark fill={saved ? "currentColor" : "none"} size={label ? 17 : 19} />{label ? " Save" : null}
      </button>
    </form>
  );
}
