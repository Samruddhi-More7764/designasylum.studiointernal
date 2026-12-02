import { cache } from "react";
import { getPayloadClient } from "@/cms/getPayload";
import { parseIndustryDocShared, type RawBlueprintDoc } from "@/cms/blueprintPages";
import {
  manufacturingIndustryFallback,
  type ManufacturingContent,
} from "@/cms/manufacturingIndustry";

export const getIndustryPageBySlug = cache(
  async (slug: string): Promise<ManufacturingContent | null> => {
    const cleanSlug = slug.replace(/^\/+|\/+$/g, "").trim().toLowerCase();
    if (!cleanSlug) return null;

    const payload = await getPayloadClient();
    if (payload) {
      try {
        const res = await payload.find({
          collection: "industry-pages",
          where: {
            or: [
              { slug: { equals: cleanSlug } },
              { slug: { equals: `/${cleanSlug}` } },
            ],
          },
          limit: 1,
          depth: 2,
        });

        if (res.docs.length > 0 && res.docs[0]) {
          return await parseIndustryDocShared(
            res.docs[0] as unknown as RawBlueprintDoc,
            {
              cleanSlug,
              slugFallback: manufacturingIndustryFallback,
              payload,
            },
          );
        }
      } catch (error) {
        console.warn("[cms] industry-pages collection query error:", error);
      }
    }

    if (cleanSlug === "manufacturing") {
      return manufacturingIndustryFallback;
    }

    return null;
  },
);
