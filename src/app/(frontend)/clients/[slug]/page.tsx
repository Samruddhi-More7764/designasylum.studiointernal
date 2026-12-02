import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { NavBar } from "@/components/layout/NavBar";
import { ClientHubHero } from "@/components/clients/01-ClientHubHero";
import { ClientHubBody } from "@/components/clients/02-ClientHubBody";
import { ClientHubPartnership } from "@/components/clients/03-ClientHubPartnership";
import { ClientHubTransformation } from "@/components/clients/04-ClientHubTransformation";
import { ClientHubProjectTeam } from "@/components/clients/05-ClientHubProjectTeam";
import { ClientHubStartProject } from "@/components/clients/06-ClientHubStartProject";
import { Services } from "@/components/sections/04-Services";
import { Footer } from "@/components/sections/15-Footer";
import { getClientBySlug, getFooter } from "@/cms/content";
import { getCollectionStaticParams } from "@/cms/staticParams";
import { caseStudyPath } from "@/cms/urls";
import { buildMetadata } from "@/cms/seo";

export const revalidate = 3600;

export async function generateStaticParams() {
  return getCollectionStaticParams("clients");
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const client = await getClientBySlug(slug);
  if (!client) {
    return {
      title: "Client Case Study",
      description: "Client work at Design Asylum.",
    };
  }

  return buildMetadata({
    metaTitle: client.metaTitle,
    metaDescription: client.metaDescription,
    ogImage: client.ogImage || client.heroImage,
    noIndex: client.noIndex,
    fallbackTitle: `${client.name} — Work & Case Study | Design Asylum`,
    fallbackDescription:
      client.heroSubheading ||
      client.heroHeading ||
      `${client.name} partnership and branding work with Design Asylum.`,
  });
}

export default async function ClientPage({ params }: Props) {
  const { slug } = await params;
  const client = await getClientBySlug(slug);
  if (!client) notFound();

  if (client.projectType === "direct") {
    if (!client.featuredStudySlug) notFound();
    // If the study belongs to a different client, redirect to its canonical URL.
    const ownerSlug = client.featuredStudyClientSlug ?? slug;
    redirect(caseStudyPath(ownerSlug, client.featuredStudySlug));
  }

  const footer = await getFooter();

  return (
    <>
      <NavBar />
      <main data-nav="light" className="bg-white pt-28">
        <ClientHubHero
          name={client.name}
          slug={client.slug}
          heading={client.heroHeading}
          subheading={client.heroSubheading}
          imageSrc={client.heroImage}
        />
        <ClientHubBody clientSlug={slug} />
        <ClientHubPartnership clientSlug={slug} />
        <ClientHubTransformation clientSlug={slug} />
        <ClientHubProjectTeam clientSlug={slug} />
        <Services variant="plain" />
        <ClientHubStartProject />
      </main>
      <Footer columns={footer.columns} aiLinks={footer.aiLinks} />
    </>
  );
}
