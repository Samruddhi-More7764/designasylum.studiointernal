import { cache } from "react";
import { getBlueprintPageBySlug } from "@/cms/blueprintPages";
import type { BrandingStrategyContent } from "@/cms/brandingStrategy";

export const getSolutionPageBySlug = cache(
  async (slug: string): Promise<BrandingStrategyContent | null> =>
    getBlueprintPageBySlug("solution-pages", slug, {
      keyPrefix: "solution",
    }),
);
