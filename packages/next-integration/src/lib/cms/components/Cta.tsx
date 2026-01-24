import type { CtaProps } from '../schemas/cta.schema';

export function Cta({
  title,
  description,
  primaryButtonText,
  secondaryButtonText,
}: CtaProps) {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:flex lg:items-center lg:justify-between lg:px-8">
        <div className="max-w-xl">
          <div>{title}</div>
          <div className="mt-4">{description}</div>
        </div>
        <div className="mt-10 flex items-center gap-x-6 lg:mt-0 lg:flex-shrink-0">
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
    </section>
  );
}
