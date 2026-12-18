import { ApiError, apiWriter, route, uuidParam } from "@/lib/api/http";
import { uploadPublicationFileFor } from "@/lib/books-data";
import { filesFrom } from "@/lib/media";

export const dynamic = "force-dynamic";

/** POST multipart: "purpose" = interior|cover and one "file" (PDF preferred). Replaces the current file of that purpose. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  let form: FormData;
  try { form = await req.formData(); } catch { throw new ApiError(400, "bad_form", "Send the file as multipart/form-data."); }
  const [file] = filesFrom(form, "file");
  if (!file) throw new ApiError(422, "invalid", "Choose a file.", { file: "Choose a file." });
  await uploadPublicationFileFor(s, uuidParam(id, "That item"), form.get("purpose") === "cover" ? "cover" : "interior", file);
  return { ok: true };
});
