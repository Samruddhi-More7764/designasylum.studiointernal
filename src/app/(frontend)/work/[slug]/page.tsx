import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlueprintPageView } from "@/components/branding-agency/BlueprintPageView";
import { getFooter } from "@/cms/content";
import { getWorkServicePageBySlug } from "@/cms/workServicePages";
import { getCollectionStaticParams } from "@/cms/staticParams";
import { buildMetadata } from "@/cms/seo";

export const revalidate = 3600;

export async function generateStaticParams() {
  return getCollectionStaticParams("work-service-pages");
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getWorkServicePageBySlug(slug);
  if (!page) {
    return {
      title: "Work Service",
      description: "Work and services at Design Asylum.",
    };
  }

  return buildMetadata({
    metaTitle: page.metaTitle,
    metaDescription: page.metaDescription,
    ogImage: page.ogImage,
    noIndex: page.noIndex,
    fallbackTitle: page.heroTitle || `${page.breadcrumbCurrent} — Design Asylum`,
    fallbackDescription: page.heroIntro || page.lead,
  });
}

export default async function WorkServiceDynamicPage({ params }: Props) {
  const { slug } = await params;
  const [page, footer] = await Promise.all([
    getWorkServicePageBySlug(slug),
    getFooter(),
  ]);

  if (!page) {
    notFound();
  }

  return <BlueprintPageView page={page} footer={footer} />;
}
