import { ApiError, apiWriter, route, uuidParam } from "@/lib/api/http";
import { filesFrom } from "@/lib/media";
import { sendOrderFiles } from "@/lib/orders/flow";

export const dynamic = "force-dynamic";

/** POST multipart: "files" (up to 5) and optional "note". Seller: a proof (goes to the buyer for approval). Buyer: more artwork. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  let form: FormData;
  try { form = await req.formData(); } catch { throw new ApiError(400, "bad_form", "Send the files as multipart/form-data."); }
  await sendOrderFiles(s, uuidParam(id, "That order"), filesFrom(form, "files"), String(form.get("note") ?? ""));
  return { ok: true };
});
