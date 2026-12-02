import {
  articleSections,
  brandingExperts,
  brandingExpertsHeading,
  brandingProjects,
  breadcrumbCurrent,
  clientBrandingTabs,
  introduction,
  relatedBlogs,
  relatedBlogsHeading,
  serviceFaqItems,
  type ArticleSection,
} from "@/data/brandingAgencyPage";
import type { FaqItem } from "@/data/faq";
import { marqueeRow1, marqueeRow2, type ClientLogo } from "@/data/clients";

const heroTitle = "Branding agency in Pune";
const heroIntro =
  "A branding agency should answer one question first: what do you want a buyer, an investor, or a hire to believe about you before they meet you. Most agencies skip the question and go straight to logo exploration. Design Asylum starts where every B2B brand actually has to start — with diagnosis, positioning, and the words on the page — and only then builds the identity.";
const heroImage = "/assets/images/branding-agency/hero-media.png";

const clientsHeading = {
  before: "Clients we did ",
  accent: "branding",
  after: " for",
};

export type BrandingStrategyContent = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  ogImage?: unknown;
  noIndex?: boolean | null;
  breadcrumbCurrent: string;
  heroTitle: string;
  heroIntro: string;
  heroImage: string;
  lead: string;
  sections: ArticleSection[];
  logoRow1: ClientLogo[];
  logoRow2: ClientLogo[];
  clientsBefore: string;
  clientsAccent: string;
  clientsAfter: string;
  clientTabs: { id: string; label: string }[];
  projects: {
    image: string;
    name: string;
    description: string;
    href: string;
    key: string;
    tab?: string;
  }[];
  faqs: FaqItem[];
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

export const brandingStrategyFallback: BrandingStrategyContent = {
  breadcrumbCurrent,
  heroTitle,
  heroIntro,
  heroImage,
  lead: introduction,
  sections: articleSections,
  logoRow1: marqueeRow1,
  logoRow2: marqueeRow2,
  clientsBefore: clientsHeading.before,
  clientsAccent: clientsHeading.accent,
  clientsAfter: clientsHeading.after,
  clientTabs: clientBrandingTabs.map((tab) => ({ id: tab.id, label: tab.label })),
  projects: brandingProjects,
  faqs: serviceFaqItems,
  expertsBefore: brandingExpertsHeading.before,
  expertsAccent: brandingExpertsHeading.accent,
  expertsSubheading: brandingExpertsHeading.subheading,
  experts: brandingExperts.map((member) => ({ ...member, href: "/" })),
  relatedBefore: relatedBlogsHeading.before,
  relatedAccent: relatedBlogsHeading.accent,
  relatedBlogs,
};
