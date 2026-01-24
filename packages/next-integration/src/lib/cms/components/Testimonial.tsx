/* eslint-disable @next/next/no-img-element */
import type { TestimonialProps } from '../schemas/testimonial.schema';

export function Testimonial({
  quote,
  authorName,
  authorRole,
  authorImage,
  companyLogo,
}: TestimonialProps) {
  return (
    <section className="bg-gray-50 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl lg:max-w-4xl">
          {companyLogo && (
            // biome-ignore lint/performance/noImgElement: CMS components render in iframes, cannot use next/image
            <img
              className="mx-auto h-12"
              src={companyLogo}
              alt="Company logo"
            />
          )}
          <figure className="mt-10">
            <blockquote className="text-center">
              <div>&ldquo;{quote}&rdquo;</div>
            </blockquote>
            <figcaption className="mt-10">
              <div className="flex items-center justify-center gap-x-4">
                {authorImage && (
                  // biome-ignore lint/performance/noImgElement: CMS components render in iframes, cannot use next/image
                  <img
                    className="h-12 w-12 rounded-full bg-gray-200 object-cover"
                    src={authorImage}
                    alt={authorName || 'Author'}
                  />
                )}
                <div className="text-center sm:text-left">
                  <div className="font-semibold text-gray-900">
                    {authorName}
                  </div>
                  <div className="text-gray-600">{authorRole}</div>
                </div>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
