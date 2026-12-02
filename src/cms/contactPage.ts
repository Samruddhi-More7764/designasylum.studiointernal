import { getPayloadClient } from "@/cms/getPayload";
import { storedImage } from "@/cms/storedImage";
import { contactOffices, type ContactOffice } from "@/data/contactPage";

export type ContactContent = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  ogImage?: unknown;
  noIndex?: boolean | null;
  breadcrumbCurrent: string;
  titleBefore: string;
  titleAccent: string;
  titleAfter: string;
  offices: ContactOffice[];
  formBefore: string;
  formAccent: string;
  formAfter: string;
  formBody: string;
};

function text(value: string | null | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed || fallback;
}

const fallbackPage: ContactContent = {
  breadcrumbCurrent: "Contact us",
  titleBefore: "Get in ",
  titleAccent: "Touch",
  titleAfter: "!",
  offices: contactOffices,
  formBefore: "Let's talk about ",
  formAccent: "your ",
  formAfter: "brand",
  formBody:
    "Tell us what you're building. We reply within a day, usually with questions, sometimes with opinions.",
};

export async function getContactPage(): Promise<ContactContent> {
  const payload = await getPayloadClient();
  if (!payload) return fallbackPage;
  try {
    const doc = (await payload.findGlobal({
      slug: "contact-page",
      depth: 1,
    })) as unknown as {
      metaTitle?: string | null;
      metaDescription?: string | null;
      ogImage?: unknown;
      noIndex?: boolean | null;
      breadcrumbCurrent?: string | null;
      titleBefore?: string | null;
      titleAccent?: string | null;
      titleAfter?: string | null;
      offices?: Array<{
        city?: string | null;
        image?: unknown;
        imageSrc?: string | null;
        timeZone?: string | null;
        tint?: boolean | null;
        links?: Array<{ label?: string | null; href?: string | null } | null> | null;
      } | null> | null;
      formBefore?: string | null;
      formAccent?: string | null;
      formAfter?: string | null;
      formBody?: string | null;
    };

    if (!doc) return fallbackPage;

    const offices: ContactOffice[] = (doc.offices || [])
      .map((row, index) => {
        const city = row?.city?.trim() || "";
        if (!city) return null;
        const fallbackOffice = fallbackPage.offices[index] || fallbackPage.offices[0];
        const image =
          storedImage(row?.image, "") ||
          row?.imageSrc?.trim() ||
          fallbackOffice?.image ||
          "";
        const links = (row?.links || [])
          .map((link) => ({
            label: link?.label?.trim() || "",
            href: link?.href?.trim() || "",
          }))
          .filter((link) => link.label && link.href);

        return {
          city,
          image,
          timeZone: row?.timeZone?.trim() || fallbackOffice?.timeZone || "Asia/Kolkata",
          tint: Boolean(row?.tint),
          links,
        };
      })
      .filter((office): office is NonNullable<typeof office> => Boolean(office));

    return {
      metaTitle: doc.metaTitle ? String(doc.metaTitle) : null,
      metaDescription: doc.metaDescription ? String(doc.metaDescription) : null,
      ogImage: doc.ogImage ?? null,
      noIndex: Boolean(doc.noIndex),
      breadcrumbCurrent: text(doc.breadcrumbCurrent, fallbackPage.breadcrumbCurrent),
      titleBefore: text(doc.titleBefore, fallbackPage.titleBefore),
      titleAccent: text(doc.titleAccent, fallbackPage.titleAccent),
      titleAfter: text(doc.titleAfter, fallbackPage.titleAfter),
      offices: offices.length ? offices : fallbackPage.offices,
      formBefore: text(doc.formBefore, fallbackPage.formBefore),
      formAccent: text(doc.formAccent, fallbackPage.formAccent),
      formAfter: text(doc.formAfter, fallbackPage.formAfter),
      formBody: text(doc.formBody, fallbackPage.formBody),
    };
  } catch (error) {
    console.warn("[cms] contact page fallback", error);
  }
  return fallbackPage;
}
