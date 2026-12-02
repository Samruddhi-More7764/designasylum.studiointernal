import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getPayloadClient } from "@/cms/getPayload";

async function loadIndustrySlugs(): Promise<string[]> {
  const payload = await getPayloadClient();
  if (!payload) return [];

  try {
    const res = await payload.find({
      collection: "industry-pages",
      limit: 100,
      depth: 0,
      sort: "title",
    });

    const slugs = res.docs
      .map((doc) => doc.slug?.replace(/^\/+|\/+$/g, "").trim().toLowerCase() || "")
      .filter(Boolean);

    return Array.from(new Set(slugs));
  } catch {
    return [];
  }
}

/** Prev/next pager across published `industry-pages` slugs. */
export async function IndustryPager({ currentSlug = "" }: { currentSlug?: string }) {
  const slugs = await loadIndustrySlugs();
  if (slugs.length < 2) return null;

  const cleanCurrent = currentSlug.replace(/^\/+|\/+$/g, "").trim().toLowerCase();
  const currentIndex = slugs.indexOf(cleanCurrent);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;
  const prevSlug = slugs[(safeIndex - 1 + slugs.length) % slugs.length];
  const nextSlug = slugs[(safeIndex + 1) % slugs.length];

  return (
    <div className="flex items-center justify-center gap-3 bg-white py-6">
      <Link
        href={`/industries/${prevSlug}`}
        aria-label="Previous industry"
        className="flex size-10 items-center justify-center rounded-full border border-black/15 text-black transition-colors hover:border-black"
      >
        <ChevronLeft className="size-5" strokeWidth={1.5} aria-hidden="true" />
      </Link>
      <Link
        href={`/industries/${nextSlug}`}
        aria-label="Next industry"
        className="flex size-10 items-center justify-center rounded-full border border-black/15 text-black transition-colors hover:border-black"
      >
        <ChevronRight className="size-5" strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </div>
  );
}
