import type { Metadata } from 'next'

export const siteName = 'reactive blocks'

export const tagline = 'A self-hosted visual CMS for React.'

export const subline =
  'Build pages with your own React components. Keep control of your code and infrastructure while editors and AI agents collaborate in real time.'

/** What search engines and link previews say about the homepage. */
export const siteDescription = `${tagline} ${subline}`

interface PageMetadata {
  title: string
  description?: string
  /** The address search engines should list the page under, without the base path. */
  path: string
  image?: string
}

export function pageMetadata({
  title,
  description,
  path,
  image = '/og/image.webp',
}: PageMetadata): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName,
      type: 'website',
      images: image,
    },
  }
}

/** Legal pages show a postal address, which search engines should not list. */
export function legalMetadata(page: PageMetadata): Metadata {
  return { ...pageMetadata(page), robots: { index: false } }
}

/** The page title of a schema field: `collectionPick` becomes "Collection pick field". */
export function fieldPageTitle(name: string) {
  const words = name.replaceAll(
    /[A-Z]/gu,
    (letter) => ` ${letter.toLowerCase()}`,
  )
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} field`
}
