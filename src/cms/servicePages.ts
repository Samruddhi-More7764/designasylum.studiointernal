import { cache } from "react";
import { getBlueprintPageBySlug } from "@/cms/blueprintPages";
import {
  brandingStrategyFallback,
  type BrandingStrategyContent,
} from "@/cms/brandingStrategy";

const SERVICE_FALLBACK_SLUGS = [
  "brand-systems",
  "branding-agency",
  "branding-agency-in-pune",
  "branding-strategy",
] as const;

export const getServicePageBySlug = cache(
  async (slug: string): Promise<BrandingStrategyContent | null> =>
    getBlueprintPageBySlug("service-pages", slug, {
      keyPrefix: "service",
      faqFallbackSlugs: ["brand-systems", "branding-agency"],
      staticFallbackSlugs: SERVICE_FALLBACK_SLUGS,
      slugFallback: brandingStrategyFallback,
    }),
);
