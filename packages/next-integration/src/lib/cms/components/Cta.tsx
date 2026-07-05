import { type LinkFieldValue, linkHref } from '@rblocks/core/fields'
import Link from 'next/link'

import type { CtaProps } from '../schemas/cta.schema'

const NO_PAGES: LinkFieldValue[] = []

const PRIMARY_CLASS =
  'rounded-md bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors'

export function Cta({
  title,
  description,
  primaryButtonText,
  primaryButtonLink,
  secondaryButtonText,
  relatedPages = NO_PAGES,
}: CtaProps) {
  const primaryHref = linkHref(primaryButtonLink)
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:flex lg:items-center lg:justify-between lg:px-8">
        <div className="max-w-xl">
          <div>{title}</div>
          <div className="mt-4">{description}</div>
          {relatedPages.length > 0 && (
            <nav className="mt-6 flex flex-wrap gap-x-4 gap-y-2">
              {relatedPages.map((page) => (
                <Link
                  key={page.__id}
                  href={linkHref(page) ?? '#'}
                  className="text-sm text-indigo-600 hover:text-indigo-500 underline underline-offset-4"
                >
                  {page.slugPath}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className="mt-10 flex items-center gap-x-6 lg:mt-0 lg:flex-shrink-0">
          {primaryButtonText &&
            (primaryHref ? (
              <Link href={primaryHref} className={PRIMARY_CLASS}>
                {primaryButtonText}
              </Link>
            ) : (
              <button type="button" className={PRIMARY_CLASS}>
                {primaryButtonText}
              </button>
            ))}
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
  )
}
