import type { Metadata } from 'next'

export const siteName = 'reactive blocks'

export const tagline =
  'A self-hosted CMS where editors and AI agents build pages using your React components.'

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
