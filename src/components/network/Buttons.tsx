import { Bookmark, Flag } from "lucide-react";
import { reportItem } from "@/app/actions/moderation";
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

/** "Report" disclosure: a plain form, so it works without JavaScript. Reports go to Printopia staff at /admin/reports. */
export function ReportButton({ type, id, back }: { type: "post" | "opportunity" | "review" | "organization"; id: string; back: string }) {
  return (
    <details className="report">
      <summary><Flag size={14} /> Report</summary>
      <form action={reportItem} className="form">
        <input type="hidden" name="itemType" value={type} /><input type="hidden" name="itemId" value={id} /><input type="hidden" name="back" value={back} />
        <label className="field"><span>Reason</span>
          <select name="reason" defaultValue="spam"><option value="spam">Spam</option><option value="fraud">Fraud or scam</option><option value="fake">Fake or misleading</option><option value="offensive">Offensive</option><option value="other">Other</option></select>
        </label>
        <label className="field"><span>Details (optional)</span><input name="detail" maxLength={1000} /></label>
        <button className="secondary small">Send report</button>
      </form>
    </details>
  );
}
