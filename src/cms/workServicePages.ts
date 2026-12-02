import { cache } from "react";
import { getBlueprintPageBySlug } from "@/cms/blueprintPages";
import type { BrandingStrategyContent } from "@/cms/brandingStrategy";

export const getWorkServicePageBySlug = cache(
  async (slug: string): Promise<BrandingStrategyContent | null> =>
    getBlueprintPageBySlug("work-service-pages", slug, {
      keyPrefix: "work-service",
    }),
);
