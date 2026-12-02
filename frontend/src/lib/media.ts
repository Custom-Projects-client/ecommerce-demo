/**
 * Generated artwork under /media/ is cached aggressively by browsers. Bump MEDIA_VERSION whenever the
 * artwork changes so every visitor fetches the new images instead of a stale cached copy.
 */
export const MEDIA_VERSION = '4';

export function mediaUrl(src: string): string {
  if (!src || !src.startsWith('/media/') || /[?&]v=/.test(src)) return src;
  return `${src}${src.includes('?') ? '&' : '?'}v=${MEDIA_VERSION}`;
}

/** Rewrites every /media/ URL inside an API response (deep), leaving everything else untouched. */
export function versionMediaUrls<T>(value: T): T {
  if (typeof value === 'string') return mediaUrl(value) as T;
  if (Array.isArray(value)) return value.map(versionMediaUrls) as T;
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) (value as Record<string, unknown>)[k] = versionMediaUrls((value as Record<string, unknown>)[k]);
  }
  return value;
}
