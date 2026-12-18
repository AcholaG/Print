import { notFound, route } from "@/lib/api/http";
import { orgCard, productCard, serviceCard } from "@/lib/api/present";
import { listServices, listStore } from "@/lib/catalog/data";
import { orgBySlug, reviewsOf } from "@/lib/data/orgs";

export const dynamic = "force-dynamic";

/** GET: a public profile: details, reputation, reviews, services and store. */
export const GET = route<{ slug: string }>(async (_, { slug }) => {
  const row = await orgBySlug(slug.slice(0, 120));
  if (!row || row.org.suspendedAt || row.org.kind === "individual") throw notFound("That company");
  const o = row.org;
  const [services, products, reviews] = await Promise.all([
    o.kind === "printer" ? listServices({ orgId: o.id }) : Promise.resolve([]),
    o.kind === "printer" || o.kind === "supplier" ? listStore({ orgId: o.id }) : Promise.resolve([]),
    reviewsOf(o.id, 20),
  ]);
  return {
    company: { ...orgCard(o), description: o.description, categories: o.categories, services: o.services, website: o.website, phone: o.phone,
      jobsCompleted: row.jobs, rating: row.rating, ratings: row.ratings, raters: row.raters },
    services: services.map(serviceCard),
    products: products.map(productCard),
    reviews: reviews.map((r) => ({ rating: r.review.rating, body: r.review.body, createdAt: r.review.createdAt, reviewer: r.reviewer.name, job: r.job })),
  };
});
