import { PostForm } from "@/components/forms/WorkForms";
import { PageHead } from "@/components/workspace/PageHead";
import { canPublish } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { currentPlan } from "@/lib/plans";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const s = await requireSession();
  const { kind } = await searchParams;
  if (!canPublish(s.org.kind)) return <><PageHead title="Create a post" /><p className="muted">Feed posts are for business accounts. You can like, comment on and save posts.</p></>;
  return <><PageHead title="Create a post" intro="Share finished work, new equipment, spare capacity, stock or industry news." /><PostForm kind={kind === "portfolio" || kind === "announcement" ? kind : "update"} maxPhotos={currentPlan(s.org).photosPerPost} /></>;
}
