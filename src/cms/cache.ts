import { unstable_cache } from "next/cache";

export const CMS_REVALIDATE_SECONDS = 3600;

/**
 * Wraps a CMS read helper in Next.js `unstable_cache` with tagged invalidation.
 * Keeps data cached across requests for `revalidate` seconds and clears on-demand
 * via `revalidateTag(tag, { expire: 0 })` from Payload collection/global hooks.
 */
export function cmsCache<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  keyParts: string[],
  tags: string[],
  revalidate = CMS_REVALIDATE_SECONDS,
): (...args: Args) => Promise<Result> {
  return unstable_cache(fn, keyParts, { tags, revalidate });
}
