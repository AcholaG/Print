import { LogoForm, ProfileForm } from "@/components/forms/WorkForms";
import { logoUrl } from "@/lib/media-url";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { categoriesFor } from "@/lib/categories";

export default async function ProfilePage() {
  const s = await requireSession();
  const individual = s.org.kind === "individual";
  return (
    <>
      <PageHead title={individual ? "Your profile" : "Profile"} intro={individual ? "What businesses see when you post a job or message them." : "Your public profile in the directory and on the feed."} />
      <ProfileForm individual={individual} categories={categoriesFor(s.org.kind)} org={{ name: s.org.name, location: s.org.location, description: s.org.description, services: s.org.services, categories: s.org.categories, website: s.org.website, phone: s.org.phone }} />
      {s.role !== "member" ? <LogoForm logo={logoUrl(s.org.logoKey)} /> : null}
    </>
  );
}
