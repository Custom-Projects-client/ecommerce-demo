/**
 * The single way banners are rendered across the site.
 *
 * - The frame owns the aspect ratio (no layout shift, never stretched).
 * - The image fills it with `object-fit: cover; object-position: center center` (see `.banner-image`).
 * - Banner artwork from /media/banner/* is composed with its subject at the exact centre and also
 *   exists in a wide (16:9) layout; when `wideFrom` is set, wide art is served from that breakpoint up
 *   via <picture>, portrait art below it.
 */
import { mediaUrl } from '@/lib/media';

const BREAKPOINT = { md: 768, lg: 1024 } as const;

export function wideVariant(src: string) {
  if (!src.startsWith('/media/banner/')) return null;
  return mediaUrl(`${src}${src.includes('?') ? '&' : '?'}layout=wide`);
}

export function BannerImage({
  src,
  alt = '',
  frame = 'aspect-[4/5]',
  wideFrom,
  rounded = 'rounded-2xl',
  zoomOnHover = false,
  priority = false,
  className = '',
  children,
}: {
  src: string;
  alt?: string;
  /** Tailwind aspect/height classes for the frame, e.g. "aspect-[4/5] lg:aspect-[21/9]" */
  frame?: string;
  /** Serve the wide artwork from this breakpoint up (use when the frame is landscape there). */
  wideFrom?: keyof typeof BREAKPOINT;
  rounded?: string;
  zoomOnHover?: boolean;
  priority?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const wide = wideFrom ? wideVariant(src) : null;
  return (
    <div className={`relative overflow-hidden bg-ivory-100 ${frame} ${rounded} ${className}`}>
      <picture>
        {wide && <source media={`(min-width: ${BREAKPOINT[wideFrom!]}px)`} srcSet={wide} />}
        <img
          src={mediaUrl(src)}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className={`banner-image absolute inset-0 ${zoomOnHover ? 'transition duration-700 ease-out group-hover:scale-[1.03]' : ''}`}
        />
      </picture>
      {children}
    </div>
  );
}
