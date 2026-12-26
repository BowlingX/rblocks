import { siteDescription, siteName } from '@/lib/metadata'
import { githubUrl, siteUrl } from '@/lib/site'

const url = `${siteUrl}/`
const publisher = { '@id': `${url}#organization` }

const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: siteName,
      alternateName: 'rblocks',
      url,
      publisher,
    },
    {
      '@type': 'Organization',
      ...publisher,
      name: siteName,
      url,
      logo: `${url}apple-icon.png`,
      sameAs: [githubUrl],
    },
    {
      '@type': 'SoftwareApplication',
      name: siteName,
      description: siteDescription,
      url,
      applicationCategory: 'DeveloperApplication',
      license: 'https://www.mozilla.org/MPL/2.0/',
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      publisher,
    },
  ],
}

const html = { __html: JSON.stringify(schema) }

/** Tells search engines the site's name, its logo and what the software is. */
export function SiteSchema() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={html} />
}
