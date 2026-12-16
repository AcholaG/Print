import { Bookmark } from "lucide-react";
import { toggleSave } from "@/app/actions/network";

// Plain forms posting to server actions: they work without JavaScript.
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
