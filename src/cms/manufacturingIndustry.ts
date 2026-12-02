import {
  brandingExperts,
  brandingExpertsHeading,
  brandingProjects,
  clientBrandingTabs,
  relatedBlogs,
  relatedBlogsHeading,
  type ArticleSection,
} from "@/data/brandingAgencyPage";
import type { ClientLogo } from "@/data/clients";
import {
  manufacturingBreadcrumbCurrent,
  manufacturingFaqItems,
  manufacturingHero,
  manufacturingLead,
  manufacturingPreface,
  manufacturingSections,
} from "@/data/manufacturingIndustryPage";

const heroImage = "/assets/images/branding-agency/hero-media.png";

export type ManufacturingContent = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  ogImage?: unknown;
  noIndex?: boolean | null;
  breadcrumbCurrent: string;
  heroTitle: string;
  heroIntro: string;
  heroImage: string;
  lead: string;
  preface: string[];
  sections: ArticleSection[];
  /** Null keeps the homepage logo marquee. */
  logos: { row1: ClientLogo[]; row2: ClientLogo[] } | null;
  clientsBefore: string;
  clientsAccent: string;
  clientsAfter: string;
  clientTabs: { id: string; label: string }[];
  projects: Array<(typeof brandingProjects)[number] & { tab?: string }>;
  faqs: { question: string; answer?: string }[];
  expertsBefore: string;
  expertsAccent: string;
  expertsSubheading: string;
  experts: { image: string; name: string; role: string; key: string; href: string }[];
  relatedBefore: string;
  relatedAccent: string;
  relatedBlogs: {
    image: string;
    date: string;
    readTime: string;
    title: string;
    href: string;
    key: string;
  }[];
};

export const manufacturingIndustryFallback: ManufacturingContent = {
  breadcrumbCurrent: manufacturingBreadcrumbCurrent,
  heroTitle: manufacturingHero.title,
  heroIntro: manufacturingHero.intro,
  heroImage,
  lead: manufacturingLead,
  preface: [...manufacturingPreface],
  sections: manufacturingSections,
  logos: null,
  clientsBefore: "Clients we did ",
  clientsAccent: "branding",
  clientsAfter: " for",
  clientTabs: clientBrandingTabs.map((tab) => ({ id: tab.id, label: tab.label })),
  projects: brandingProjects,
  faqs: manufacturingFaqItems,
  expertsBefore: brandingExpertsHeading.before,
  expertsAccent: brandingExpertsHeading.accent,
  expertsSubheading: brandingExpertsHeading.subheading,
  experts: brandingExperts.map((member) => ({ ...member, href: "/" })),
  relatedBefore: relatedBlogsHeading.before,
  relatedAccent: relatedBlogsHeading.accent,
  relatedBlogs,
};
