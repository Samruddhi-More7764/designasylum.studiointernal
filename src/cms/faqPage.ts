import { cache } from "react";
import { cmsCache } from "@/cms/cache";
import { CMS_CACHE_TAGS } from "@/cms/revalidate";
import { getPayloadClient } from "@/cms/getPayload";
import { faqCategories, faqEntries, type FaqCategory, type FaqEntry } from "@/data/faqPage";

const categoryIds = new Set<FaqCategory>(["about", "branding", "website", "marketing"]);

export type FaqPageContent = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  ogImage?: unknown;
  noIndex?: boolean | null;
  titleBefore: string;
  titleAccent: string;
  titleAfter: string;
  categories: { id: "all" | FaqCategory; label: string }[];
  entries: FaqEntry[];
};

function text(value: string | null | undefined, fallback: string) {
  const trimmed = value?.trim();
  return trimmed || fallback;
}

const fallback: FaqPageContent = {
  titleBefore: "Frequently ",
  titleAccent: "Asked",
  titleAfter: " questions!",
  categories: faqCategories,
  entries: faqEntries,
};

const fetchFaqPage = cmsCache(
  async (): Promise<FaqPageContent> => {
    const payload = await getPayloadClient();
    if (!payload) return fallback;

    try {
      const doc = (await payload.findGlobal({
        slug: "faq-page" as "site-footer",
        depth: 1,
      })) as unknown as {
        titleBefore?: string | null;
        titleAccent?: string | null;
        titleAfter?: string | null;
        categories?: Array<{ categoryId?: string | null; label?: string | null } | null> | null;
        entries?: Array<{
          entryId?: string | null;
          question?: string | null;
          category?: string | null;
          answer?: string | null;
          detailSlug?: string | null;
          faqDetail?: { slug?: string; id?: unknown } | string | number | null;
        } | null> | null;
      };

      const categories = (doc.categories || [])
        .map((row) => {
          const id = row?.categoryId?.trim() || "";
          const label = row?.label?.trim() || "";
          if (!label || (id !== "all" && !categoryIds.has(id as FaqCategory))) return null;
          return { id: id as "all" | FaqCategory, label };
        })
        .filter((row): row is { id: "all" | FaqCategory; label: string } => Boolean(row));

      const rawEntries = doc.entries || [];
      const missingDetailIds: number[] = [];
      for (const row of rawEntries) {
        if (row?.faqDetail && !(typeof row.faqDetail === "object" && "slug" in row.faqDetail)) {
          const detailId =
            typeof row.faqDetail === "object" && "id" in row.faqDetail
              ? (row.faqDetail as { id?: unknown }).id
              : row.faqDetail;
          if (typeof detailId === "number") {
            missingDetailIds.push(detailId);
          } else if (typeof detailId === "string" && /^\d+$/.test(detailId)) {
            missingDetailIds.push(Number(detailId));
          }
        }
      }

      const detailSlugById = new Map<string, string>();
      if (missingDetailIds.length) {
        try {
          const detailsRes = await payload.find({
            collection: "faq-details",
            where: { id: { in: Array.from(new Set(missingDetailIds)) } },
            limit: missingDetailIds.length,
            depth: 0,
          });
          for (const d of detailsRes.docs) {
            if (d.slug) detailSlugById.set(String(d.id), d.slug.trim());
          }
        } catch {
          // ignore batch lookup error
        }
      }

      const entries = rawEntries
        .map((row, index) => {
          const question = row?.question?.trim() || "";
          const category = row?.category?.trim() || "";
          if (!question || !categoryIds.has(category as FaqCategory)) return null;

          const rowEntryId = row?.entryId?.trim() || "";
          const designed =
            fallback.entries.find(
              (e) =>
                (rowEntryId && e.id === rowEntryId) ||
                e.question.toLowerCase() === question.toLowerCase(),
            ) || fallback.entries[index];

          let detailSlug = "";

          // 1. Populated faqDetail object
          if (row?.faqDetail && typeof row.faqDetail === "object" && "slug" in row.faqDetail) {
            detailSlug = (row.faqDetail as { slug?: string }).slug?.trim() || "";
          }

          // 2. Preloaded ID lookup
          if (!detailSlug && row?.faqDetail) {
            const detailId =
              typeof row.faqDetail === "object" && "id" in row.faqDetail
                ? (row.faqDetail as { id?: unknown }).id
                : row.faqDetail;
            if (detailId != null) {
              detailSlug = detailSlugById.get(String(detailId)) || "";
            }
          }

          // 3. Direct detailSlug text in CMS
          if (!detailSlug && row?.detailSlug?.trim()) {
            detailSlug = row.detailSlug.trim().replace(/^\/+|\/+$/g, "");
          }

          // 4. Fallback to designed entry's detailSlug
          if (!detailSlug && designed?.detailSlug) {
            detailSlug = designed.detailSlug;
          }

          // 5. Fallback to rowEntryId or designed.id so CTA is always available
          if (!detailSlug) {
            detailSlug = rowEntryId || designed?.id || "";
          }

          const answer = row?.answer?.trim() || designed?.answer?.trim() || "";

          const entry: FaqEntry = {
            id: rowEntryId || designed?.id || `faq-${index}`,
            question,
            category: category as FaqCategory,
          };
          if (answer) entry.answer = answer;
          if (detailSlug) entry.detailSlug = detailSlug;
          return entry;
        })
        .filter((entry): entry is FaqEntry => Boolean(entry));

      return {
        metaTitle: (doc as Record<string, unknown>).metaTitle ? String((doc as Record<string, unknown>).metaTitle) : null,
        metaDescription: (doc as Record<string, unknown>).metaDescription ? String((doc as Record<string, unknown>).metaDescription) : null,
        ogImage: (doc as Record<string, unknown>).ogImage ?? null,
        noIndex: Boolean((doc as Record<string, unknown>).noIndex),
        titleBefore: text(doc.titleBefore, fallback.titleBefore),
        titleAccent: text(doc.titleAccent, fallback.titleAccent),
        titleAfter: text(doc.titleAfter, fallback.titleAfter),
        categories: categories.length ? categories : fallback.categories,
        entries: entries.length ? entries : fallback.entries,
      };
    } catch (error) {
      console.warn("[cms] faq page fallback", error);
      return fallback;
    }
  },
  ["faq-page"],
  [CMS_CACHE_TAGS.faq],
);

export const getFaqPage = cache(async () => fetchFaqPage());
