import type { Payload } from "payload";
import { storedImage } from "@/cms/storedImage";
import { resolvedClientHref } from "@/cms/urls";

const DEFAULT_STUDY_HERO = "/assets/images/client-hub/case-study-hero.jpg";

export type ClientRelationInput =
  | {
      id?: number | string;
      slug?: string | null;
      name?: string | null;
      projectType?: "hub" | "direct" | null;
      featuredStudy?: unknown;
      hero?: { image?: unknown } | null;
    }
  | string
  | number
  | null
  | undefined;

type ResolveCardOptions = {
  payload: Payload;
  client: ClientRelationInput;
  rowImage?: unknown;
  rowHref?: string | null;
  name: string;
  designedImage?: string | null;
  defaultImage: string;
  preloaded?: PreloadedClientCardData;
};

export type PreloadedClientCardData = {
  clientsById: Map<string, Record<string, unknown>>;
  clientsBySlug: Map<string, Record<string, unknown>>;
  clientsByName: Map<string, Record<string, unknown>>;
  studiesById: Map<string, Record<string, unknown>>;
  studiesByClientId: Map<string, Record<string, unknown>>;
  mediaById: Map<string, Record<string, unknown>>;
};

export async function preloadClientCardData(
  payload: Payload,
  rows: Array<{
    client?: ClientRelationInput;
    image?: unknown;
    href?: string | null;
    name?: string | null;
  } | null>,
): Promise<PreloadedClientCardData> {
  const data: PreloadedClientCardData = {
    clientsById: new Map(),
    clientsBySlug: new Map(),
    clientsByName: new Map(),
    studiesById: new Map(),
    studiesByClientId: new Map(),
    mediaById: new Map(),
  };

  const clientIds = new Set<number>();
  const clientSlugs = new Set<string>();
  const clientNames = new Set<string>();
  const mediaIds = new Set<number>();
  const studyIds = new Set<number>();

  for (const row of rows) {
    if (!row) continue;
    const rowMediaId = numericId(row.image);
    if (rowMediaId && !(typeof row.image === "object" && row.image !== null && ("url" in row.image || "sourcePath" in row.image))) {
      mediaIds.add(rowMediaId);
    }

    if (row.client && typeof row.client === "object") {
      const cObj = row.client as Record<string, unknown>;
      if (cObj.id != null) data.clientsById.set(String(cObj.id), cObj);
      if (typeof cObj.slug === "string" && cObj.slug.trim()) {
        data.clientsBySlug.set(cObj.slug.trim(), cObj);
      }
      if (typeof cObj.name === "string" && cObj.name.trim()) {
        data.clientsByName.set(cObj.name.trim().toLowerCase(), cObj);
      }
      const heroImgId = numericId((cObj.hero as { image?: unknown } | undefined)?.image);
      const heroImgObj = (cObj.hero as { image?: unknown } | undefined)?.image;
      if (heroImgId && !(typeof heroImgObj === "object" && heroImgObj !== null && ("url" in heroImgObj || "sourcePath" in heroImgObj))) {
        mediaIds.add(heroImgId);
      }
      const fsId = numericId(cObj.featuredStudy);
      if (fsId && typeof cObj.featuredStudy !== "object") studyIds.add(fsId);
      if (cObj.id != null && cObj.featuredStudy == null) {
        clientIds.add(Number(cObj.id));
      }
    } else {
      const cId = numericId(row.client);
      if (cId) {
        clientIds.add(cId);
      } else {
        const slugMatch = row.href?.match(/^\/(?:clients|work)\/([^/?#]+)/);
        const slug = slugMatch?.[1]?.trim();
        if (slug) clientSlugs.add(slug);
        if (row.name?.trim()) clientNames.add(row.name.trim());
      }
    }
  }

  const missingClientIds = Array.from(clientIds).filter((id) => !data.clientsById.has(String(id)));
  const clientLookups: Promise<void>[] = [];

  if (missingClientIds.length || clientSlugs.size || clientNames.size) {
    const orFilters: Array<Record<string, unknown>> = [];
    if (missingClientIds.length) orFilters.push({ id: { in: missingClientIds } });
    if (clientSlugs.size) orFilters.push({ slug: { in: Array.from(clientSlugs) } });
    if (clientNames.size) orFilters.push({ name: { in: Array.from(clientNames) } });

    clientLookups.push(
      payload
        .find({
          collection: "clients",
          where: { or: orFilters } as never,
          limit: Math.max(20, orFilters.length * 10),
          depth: 1,
        })
        .then((res) => {
          for (const c of res.docs) {
            const cObj = c as unknown as Record<string, unknown>;
            data.clientsById.set(String(c.id), cObj);
            if (c.slug) data.clientsBySlug.set(c.slug.trim(), cObj);
            if (c.name) data.clientsByName.set(c.name.trim().toLowerCase(), cObj);
            const fsId = numericId(c.featuredStudy);
            if (fsId && typeof c.featuredStudy !== "object") studyIds.add(fsId);
          }
        })
        .catch(() => undefined),
    );
  }

  await Promise.all(clientLookups);

  const allClientIds = Array.from(
    new Set([
      ...clientIds,
      ...Array.from(data.clientsById.keys()).map((k) => Number(k)).filter(Number.isFinite),
    ]),
  );

  const secondaryLookups: Promise<void>[] = [];
  if (studyIds.size || allClientIds.length) {
    const studyOr: Array<Record<string, unknown>> = [];
    if (studyIds.size) studyOr.push({ id: { in: Array.from(studyIds) } });
    if (allClientIds.length) studyOr.push({ client: { in: allClientIds } });

    secondaryLookups.push(
      payload
        .find({
          collection: "case-studies",
          where: { or: studyOr } as never,
          limit: Math.max(50, allClientIds.length * 2),
          depth: 1,
        })
        .then((res) => {
          for (const s of res.docs) {
            const sObj = s as unknown as Record<string, unknown>;
            data.studiesById.set(String(s.id), sObj);
            const cid = numericId(s.client);
            if (cid != null && !data.studiesByClientId.has(String(cid))) {
              data.studiesByClientId.set(String(cid), sObj);
            }
          }
        })
        .catch(() => undefined),
    );
  }

  if (mediaIds.size) {
    secondaryLookups.push(
      payload
        .find({
          collection: "media",
          where: { id: { in: Array.from(mediaIds) } },
          limit: mediaIds.size,
          depth: 0,
        })
        .then((res) => {
          for (const m of res.docs) {
            data.mediaById.set(String(m.id), m as unknown as Record<string, unknown>);
          }
        })
        .catch(() => undefined),
    );
  }

  await Promise.all(secondaryLookups);
  return data;
}

function numericId(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  if (typeof value === "object" && value !== null && "id" in value) {
    const id = (value as { id?: unknown }).id;
    if (typeof id === "number" && Number.isFinite(id)) return id;
    if (typeof id === "string" && /^\d+$/.test(id)) return Number(id);
  }
  return null;
}

async function resolveMediaSrc(
  payload: Payload,
  candidate: unknown,
  preloaded?: PreloadedClientCardData,
): Promise<string> {
  const direct = storedImage(candidate, "");
  if (direct) return direct;
  const id = numericId(candidate);
  if (!id) return "";
  const preloadedMedia = preloaded?.mediaById.get(String(id));
  if (preloadedMedia) {
    const src = storedImage(preloadedMedia, "");
    if (src) return src;
  }
  try {
    const mediaDoc = await payload.findByID({
      collection: "media",
      id,
      depth: 0,
    });
    return storedImage(mediaDoc, "");
  } catch {
    return "";
  }
}

async function findClientDoc(
  payload: Payload,
  linkedClient: Exclude<ClientRelationInput, string | number | null | undefined> | null,
  rawClient: ClientRelationInput,
  rowHref: string | null | undefined,
  name: string,
  preloaded?: PreloadedClientCardData,
): Promise<Record<string, unknown> | null> {
  if (linkedClient) {
    return linkedClient as unknown as Record<string, unknown>;
  }

  const relId = numericId(rawClient);
  if (relId) {
    const cached = preloaded?.clientsById.get(String(relId));
    if (cached) return cached;
    try {
      return (await payload.findByID({
        collection: "clients",
        id: relId,
        depth: 1,
      })) as unknown as Record<string, unknown>;
    } catch {
      // fall through to slug/name lookup
    }
  }

  const slugMatch = rowHref?.match(/^\/(?:clients|work)\/([^/?#]+)/);
  const clientSlug = slugMatch ? slugMatch[1].trim() : "";
  if (clientSlug) {
    const cached = preloaded?.clientsBySlug.get(clientSlug);
    if (cached) return cached;
    try {
      const found = await payload.find({
        collection: "clients",
        where: { slug: { equals: clientSlug } },
        limit: 1,
        depth: 1,
      });
      if (found.docs[0]) return found.docs[0] as unknown as Record<string, unknown>;
    } catch {
      // ignore
    }
  }

  if (name) {
    const cached = preloaded?.clientsByName.get(name.trim().toLowerCase());
    if (cached) return cached;
    try {
      const found = await payload.find({
        collection: "clients",
        where: { name: { equals: name } },
        limit: 1,
        depth: 1,
      });
      if (found.docs[0]) return found.docs[0] as unknown as Record<string, unknown>;
    } catch {
      // ignore
    }
  }

  return null;
}

/**
 * Resolves the display image and target URL for a client/work card while keeping
 * `direct` clients pointing to `/clients/[client]/[study]` when available.
 */
export async function resolveClientCardMedia({
  payload,
  client,
  rowImage,
  rowHref,
  name,
  designedImage,
  defaultImage,
  preloaded,
}: ResolveCardOptions): Promise<{ image: string; href: string }> {
  const linkedClient =
    client && typeof client === "object"
      ? (client as Exclude<ClientRelationInput, string | number | null | undefined>)
      : null;

  const clientDoc = await findClientDoc(payload, linkedClient, client, rowHref, name, preloaded);

  let imageSrc = await resolveMediaSrc(payload, rowImage, preloaded);
  if (!imageSrc && linkedClient?.hero?.image) {
    imageSrc = await resolveMediaSrc(payload, linkedClient.hero.image, preloaded);
  }

  let studyDoc: Record<string, unknown> | null = null;
  if (clientDoc) {
    if (!imageSrc) {
      const hubHeroImg = (clientDoc.hero as { image?: unknown } | undefined)?.image;
      imageSrc = await resolveMediaSrc(payload, hubHeroImg, preloaded);
    }

    const studyId = numericId(clientDoc.featuredStudy);
    if (studyId) {
      const preloadedStudy = preloaded?.studiesById.get(String(studyId));
      if (preloadedStudy) {
        studyDoc = preloadedStudy;
      } else {
        try {
          studyDoc = (await payload.findByID({
            collection: "case-studies",
            id: studyId,
            depth: 1,
          })) as unknown as Record<string, unknown>;
        } catch {
          studyDoc = null;
        }
      }
    } else if (clientDoc.featuredStudy && typeof clientDoc.featuredStudy === "object") {
      studyDoc = clientDoc.featuredStudy as Record<string, unknown>;
    }

    if (!studyDoc && clientDoc.id) {
      const preloadedStudy = preloaded?.studiesByClientId.get(String(clientDoc.id));
      if (preloadedStudy) {
        studyDoc = preloadedStudy;
      } else if (!preloaded) {
        try {
          const found = await payload.find({
            collection: "case-studies",
            where: { client: { equals: clientDoc.id as number } },
            limit: 1,
            depth: 1,
          });
          studyDoc = (found.docs[0] as unknown as Record<string, unknown>) || null;
        } catch {
          studyDoc = null;
        }
      }
    }

    if (!imageSrc && studyDoc) {
      const studyHero = studyDoc.hero as
        | {
            layout?: string;
            left?: { image?: unknown };
            right?: { image?: unknown };
            image?: { image?: unknown };
          }
        | undefined;
      const candidate =
        studyHero?.layout === "split"
          ? studyHero?.left?.image ||
            studyHero?.right?.image ||
            studyHero?.image?.image ||
            studyHero?.image
          : studyHero?.image?.image ||
            studyHero?.image ||
            studyHero?.left?.image ||
            studyHero?.right?.image;
      imageSrc = (await resolveMediaSrc(payload, candidate, preloaded)) || DEFAULT_STUDY_HERO;
    }
  }

  if (!imageSrc) {
    imageSrc = designedImage || defaultImage;
  }

  const studySlug =
    studyDoc && typeof studyDoc.slug === "string" ? studyDoc.slug.trim() : null;
  const resolvedHref =
    resolvedClientHref(
      clientDoc as {
        slug?: string | null;
        projectType?: "hub" | "direct" | null;
        featuredStudy?: { slug?: string | null } | null;
      } | null,
      studySlug,
    ) || "#";

  const trimmedRowHref = rowHref?.trim();
  const href =
    trimmedRowHref && trimmedRowHref !== "#"
      ? trimmedRowHref
      : resolvedHref;

  return { image: imageSrc, href };
}
