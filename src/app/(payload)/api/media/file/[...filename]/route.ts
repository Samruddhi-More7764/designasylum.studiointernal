import { existsSync, createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { publicBlobUrl } from "@/cms/media";
import { getPayloadClient } from "@/cms/getPayload";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

type Props = {
  params: Promise<{ filename: string[] }>;
};

function isInternalMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.includes("/api/media/file/") || trimmed.startsWith("/api/media/file/")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.includes("/api/media/file/")) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

async function serveLocalFile(filePath: string) {
  const fileStat = await stat(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": fileStat.size.toString(),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

export async function GET(request: Request, { params }: Props) {
  const resolved = await params;
  const rawSegments = resolved.filename || [];
  if (!rawSegments.length) {
    return new NextResponse("File not specified", { status: 400 });
  }

  const rawPath = rawSegments.join("/");
  let filename = rawPath;
  try {
    filename = decodeURIComponent(rawPath);
  } catch {
    // Keep rawPath if decoding fails
  }

  // 1. Check local disk (for local development or seeded media files)
  const onDiskName = path.basename(filename);
  const nestedSubdir = filename.startsWith("resumes/")
    ? path.join(process.cwd(), "media", "resumes", onDiskName)
    : null;
  let localFilePath =
    nestedSubdir && existsSync(nestedSubdir)
      ? nestedSubdir
      : path.join(process.cwd(), "media", onDiskName);

  if (!existsSync(localFilePath) && /-\d+\.[^.]+$/.test(onDiskName)) {
    const baseName = onDiskName.replace(/-\d+(\.[^.]+)$/, "$1");
    const baseFilePath = path.join(process.cwd(), "media", baseName);
    if (existsSync(baseFilePath)) {
      localFilePath = baseFilePath;
    }
  }

  if (existsSync(localFilePath)) {
    try {
      return await serveLocalFile(localFilePath);
    } catch {
      // Fall through to Blob resolution on stream failure
    }
  }

  // 2. Redirect to Vercel Blob CDN if token is available (avoids proxying bytes through Node.js)
  let blobUrl = publicBlobUrl(filename);
  if (blobUrl) {
    try {
      let blobRes = await fetch(blobUrl, { method: "HEAD", signal: AbortSignal.timeout(5000) });

      // If the file returned 404 and has a Payload de-duplication suffix like image-1.png or image-6.png,
      // try the base filename (image.png) in Blob storage.
      if (!blobRes.ok && /-\d+\.[^.]+$/.test(filename)) {
        const baseFilename = filename.replace(/-\d+(\.[^.]+)$/, "$1");
        const fallbackUrl = publicBlobUrl(baseFilename);
        if (fallbackUrl) {
          const fallbackRes = await fetch(fallbackUrl, { method: "HEAD", signal: AbortSignal.timeout(5000) });
          if (fallbackRes.ok) {
            blobUrl = fallbackUrl;
            blobRes = fallbackRes;
          }
        }
      }

      if (blobRes.ok) {
        return NextResponse.redirect(blobUrl, {
          status: 307,
          headers: {
            "Cache-Control": "public, max-age=3600, s-maxage=86400",
          },
        });
      }
    } catch (err) {
      console.warn(`[media-route] direct blob check failed for ${filename}:`, err);
    }
  }

  // 3. Fallback: Query Payload database for media record with exact Blob URL (handles addRandomSuffix)
  try {
    const payload = await getPayloadClient();
    if (payload) {
      const mediaResult = await payload.find({
        collection: "media",
        where: { filename: { equals: filename } },
        limit: 1,
        depth: 0,
      });
      const doc = mediaResult.docs[0];
      if (doc) {
        // If the record has a sourcePath pointing to a bundled file in public/, serve it.
        const sourcePath =
          "sourcePath" in doc && typeof doc.sourcePath === "string"
            ? doc.sourcePath.trim()
            : null;
        if (sourcePath?.startsWith("/")) {
          const publicFilePath = path.join(process.cwd(), "public", sourcePath.replace(/^\//, ""));
          if (existsSync(publicFilePath)) {
            try {
              return await serveLocalFile(publicFilePath);
            } catch {
              // Fall through
            }
          }
        }

        const storedUrl = doc.url;
        // Redirect if storedUrl is a genuine external CDN (NOT our own /api/media/file/ route).
        if (
          storedUrl &&
          (storedUrl.startsWith("http://") || storedUrl.startsWith("https://")) &&
          !isInternalMediaUrl(storedUrl)
        ) {
          return NextResponse.redirect(storedUrl, {
            status: 307,
            headers: {
              "Cache-Control": "public, max-age=3600, s-maxage=86400",
            },
          });
        }
      }
    }
  } catch (dbErr) {
    console.warn(`[media-route] payload lookup failed for ${filename}:`, dbErr);
  }

  console.warn(`[media-route] 404 — file not found on disk, blob, or database: ${filename}`);
  return new NextResponse("File not found", { status: 404 });
}

