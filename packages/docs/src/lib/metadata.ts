import type { Metadata } from 'next'

export const siteName = 'reactive blocks'

export const tagline =
  'A self-hosted CMS for building pages with your React components.'

export const subline =
  'You own the code and infrastructure. Editors and AI agents get a live multiplayer canvas.'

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
