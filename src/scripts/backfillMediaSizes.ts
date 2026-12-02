import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPayload } from "payload";
import config from "../payload.config";
import { publicBlobUrl } from "../cms/media";

/**
 * One-off utility to generate missing `thumbnail` / `card` WebP sizes on
 * existing `media` image documents so Payload Admin renders fast thumbnails
 * instead of multi-megabyte originals.
 *
 * Run via: npx tsx --env-file=.env src/scripts/backfillMediaSizes.ts
 */
async function backfillMediaSizes() {
  const payload = await getPayload({ config });
  let page = 1;
  let updated = 0;
  let skipped = 0;

  while (true) {
    const result = await payload.find({
      collection: "media",
      page,
      limit: 50,
      depth: 0,
      overrideAccess: true,
    });

    for (const doc of result.docs) {
      const mime = typeof doc.mimeType === "string" ? doc.mimeType : "";
      if (!mime.startsWith("image/") || mime === "image/svg+xml" || mime === "image/gif") {
        skipped += 1;
        continue;
      }

      const sizes = (doc as { sizes?: Record<string, { filename?: string | null }> }).sizes;
      if (sizes?.thumbnail?.filename && sizes?.card?.filename) {
        skipped += 1;
        continue;
      }

      const filename = typeof doc.filename === "string" ? doc.filename : "";
      if (!filename) {
        skipped += 1;
        continue;
      }

      let data: Buffer | null = null;
      const sourcePath =
        "sourcePath" in doc && typeof doc.sourcePath === "string" ? doc.sourcePath.trim() : "";

      const candidates = [
        path.join(process.cwd(), "media", path.basename(filename)),
        sourcePath.startsWith("/")
          ? path.join(process.cwd(), "public", sourcePath.replace(/^\//, ""))
          : "",
      ].filter(Boolean);

      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          data = await readFile(candidate);
          break;
        }
      }

      if (!data) {
        const remoteUrl =
          (typeof doc.url === "string" && doc.url.startsWith("http") ? doc.url : null) ||
          publicBlobUrl(filename);
        if (remoteUrl) {
          try {
            const res = await fetch(remoteUrl, { signal: AbortSignal.timeout(15000) });
            if (res.ok) {
              data = Buffer.from(await res.arrayBuffer());
            }
          } catch {
            // ignore download failures
          }
        }
      }

      if (!data) {
        skipped += 1;
        continue;
      }

      await payload.update({
        collection: "media",
        id: doc.id,
        data: { alt: doc.alt ?? "" },
        file: {
          data,
          mimetype: mime,
          name: filename,
          size: data.length,
        },
        overrideAccess: true,
      });
      updated += 1;
      console.log(`[backfillMediaSizes] Regenerated sizes for #${doc.id} (${filename})`);
    }

    if (!result.hasNextPage) break;
    page += 1;
  }

  console.log(`[backfillMediaSizes] Complete: ${updated} updated, ${skipped} skipped.`);
  process.exit(0);
}

void backfillMediaSizes();
