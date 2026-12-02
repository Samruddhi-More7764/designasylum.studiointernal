import type { CollectionSlug } from "payload";
import { getPayloadClient } from "@/cms/getPayload";

/**
 * Shared static param loader for `[slug]` dynamic App Router pages.
 * Safely returns `[]` when no DB is configured during build, allowing on-demand ISR.
 */
export async function getCollectionStaticParams(
  collection: CollectionSlug,
): Promise<Array<{ slug: string }>> {
  const payload = await getPayloadClient();
  if (!payload) return [];

  try {
    const res = await payload.find({
      collection,
      limit: 500,
      depth: 0,
      select: { slug: true },
    });

    const params: Array<{ slug: string }> = [];
    for (const doc of res.docs as Array<{ slug?: string | null }>) {
      const slug = doc.slug?.replace(/^\/+|\/+$/g, "").trim();
      if (slug) params.push({ slug });
    }
    return params;
  } catch {
    return [];
  }
}

/**
 * Static param loader for nested `/clients/[slug]/[study]` case study routes.
 */
export async function getCaseStudyStaticParams(): Promise<Array<{ slug: string; study: string }>> {
  const payload = await getPayloadClient();
  if (!payload) return [];

  try {
    const res = await payload.find({
      collection: "case-studies",
      limit: 500,
      depth: 1,
      select: { slug: true, client: true },
    });

    const params: Array<{ slug: string; study: string }> = [];
    for (const doc of res.docs as Array<{
      slug?: string | null;
      client?: { slug?: string | null } | string | number | null;
    }>) {
      const study = doc.slug?.replace(/^\/+|\/+$/g, "").trim();
      const clientSlug =
        doc.client && typeof doc.client === "object"
          ? doc.client.slug?.replace(/^\/+|\/+$/g, "").trim()
          : null;
      if (study && clientSlug) {
        params.push({ slug: clientSlug, study });
      }
    }
    return params;
  } catch {
    return [];
  }
}
