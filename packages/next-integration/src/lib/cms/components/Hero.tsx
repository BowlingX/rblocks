/* eslint-disable @next/next/no-img-element */
import type { HeroProps } from '../schemas/hero.schema';

export function Hero({
  headline,
  subheadline,
  primaryButtonText,
  secondaryButtonText,
  imageUrl,
  imageAlt,
}: HeroProps) {
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:flex lg:items-center lg:gap-x-10 lg:px-8 lg:py-40">
        <div className="mx-auto max-w-2xl lg:mx-0 lg:flex-auto">
          <div className="mb-6">{headline}</div>
          <div className="mb-10">{subheadline}</div>
          <div className="flex items-center gap-x-6">
            {primaryButtonText && (
              <button
                type="button"
                className="rounded-md bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors"
              >
                {primaryButtonText}
              </button>
            )}
            {secondaryButtonText && (
              <button
                type="button"
                className="text-sm font-semibold leading-6 text-gray-900 hover:text-indigo-600 transition-colors"
              >
                {secondaryButtonText} <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        </div>
        {imageUrl && (
          <div className="mt-16 sm:mt-24 lg:mt-0 lg:flex-shrink-0 lg:flex-grow">
            {/* biome-ignore lint/performance/noImgElement: CMS components render in iframes, cannot use next/image */}
            <img
              src={imageUrl}
              alt={imageAlt || 'Hero image'}
              className="mx-auto w-[22rem] max-w-full rounded-2xl shadow-xl ring-1 ring-gray-900/10 sm:w-[28rem] lg:w-[32rem]"
            />
          </div>
        )}
      </div>
    </section>
  );
}
