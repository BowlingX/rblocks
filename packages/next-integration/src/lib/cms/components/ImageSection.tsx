/* eslint-disable @next/next/no-img-element */
import type { ImageSectionProps } from '../schemas/image-section.schema';

export function ImageSection({
  imageUrl,
  alt,
  caption,
  fullWidth,
}: ImageSectionProps) {
  return (
    <section className="bg-white py-16 sm:py-24">
      <div className={fullWidth ? 'w-full' : 'mx-auto max-w-7xl px-6 lg:px-8'}>
        <figure>
          {imageUrl && (
            // biome-ignore lint/performance/noImgElement: not required for test case
            <img
              src={imageUrl}
              alt={alt || 'Section image'}
              className={`${
                fullWidth
                  ? 'w-full h-[400px] object-cover'
                  : 'mx-auto rounded-xl shadow-xl ring-1 ring-gray-900/10'
              }`}
            />
          )}
          {caption && (
            <figcaption className="mt-4 text-center">{caption}</figcaption>
          )}
        </figure>
      </div>
    </section>
  );
}
