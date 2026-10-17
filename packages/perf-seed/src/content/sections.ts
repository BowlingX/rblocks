import { itemReference } from '@rblocks/core/fields'
import {
  heading,
  inline,
} from '@rblocks/next-integration/cms/richtext-defaults'

import type { Archetype } from '#plan/site.js'

import type { SeedDocument } from './document.js'

import {
  type ContentContext,
  heroProps,
  randomImage,
  heroSlides,
  offerCards,
  offersStripProps,
  padding,
  testimonialsProps,
  textBlockProps,
} from './blocks.js'
import { linkTo, type PageLink } from './richtext.js'
import { sentence, title } from './text.js'

/** The section symbols a page places. */
export interface PageSymbols {
  newsletter: string
  trust: string
  offers: string
}

export interface PageContent extends ContentContext {
  name: string
  /** The page itself, for queries scoped to its subtree; null for templates. */
  self: PageLink | null
  symbols: PageSymbols
  /** The category item a blog list filters by. */
  category: string | null
  featured: readonly string[]
}

type Section = (doc: SeedDocument, page: PageContent) => void

type SectionKind =
  | 'newsletter'
  | 'trust'
  | 'offersSymbol'
  | 'hero'
  | 'slider'
  | 'text'
  | 'longText'
  | 'offers'
  | 'testimonials'
  | 'subpages'
  | 'blogPosts'
  | 'featuredPosts'

/** Sections between the layout's header and footer, which the site layout renders around every page. */
const ARCHETYPES: Record<Archetype, readonly SectionKind[]> = {
  home: [
    'slider',
    'offers',
    'text',
    'featuredPosts',
    'testimonials',
    'trust',
    'newsletter',
  ],
  hub: ['hero', 'subpages', 'text', 'newsletter'],
  destination: ['hero', 'text', 'subpages', 'offers', 'blogPosts'],
  hotel: ['slider', 'offersSymbol', 'text', 'testimonials', 'subpages'],
  hotelSection: ['hero', 'text'],
  experience: ['hero', 'longText', 'trust'],
  journal: ['hero', 'featuredPosts', 'blogPosts'],
  info: ['longText'],
  listing: ['hero', 'subpages', 'text'],
  campaign: ['hero', 'offers', 'text', 'newsletter'],
}

const subpages: Section = (doc, page) => {
  const { self } = page
  doc.addNode('root', 'subpages', {
    ...padding(page.faker),
    title: heading('In this section', 2),
    pages: self ? { parent: linkTo(self) } : {},
  })
}

const blogPosts: Section = (doc, page) => {
  const where = page.category
    ? { category: [itemReference('categories', page.category)] }
    : {}
  doc.addNode('root', 'blogPosts', {
    ...padding(page.faker),
    eyebrow: inline('JOURNAL'),
    title: heading(title(page.faker), 2),
    posts: { where, first: 3 },
  })
}

const featuredPosts: Section = (doc, page) => {
  doc.addNode('root', 'featuredPosts', {
    ...padding(page.faker),
    title: heading('Featured stories', 2),
    posts: { items: page.featured.map((id) => itemReference('posts', id)) },
  })
}

const SECTIONS: Record<SectionKind, Section> = {
  newsletter: (doc, page) => doc.addSymbolRef('root', page.symbols.newsletter),
  trust: (doc, page) => doc.addSymbolRef('root', page.symbols.trust),
  offersSymbol: (doc, page) => doc.addSymbolRef('root', page.symbols.offers),
  hero: (doc, page) => doc.addNode('root', 'hero', heroProps(page)),
  slider: (doc, page) =>
    doc.addNode(
      'root',
      'slider',
      { autoplay: true, interval: page.faker.number.int({ min: 4, max: 9 }) },
      heroSlides(page),
    ),
  text: (doc, page) =>
    doc.addNode(
      'root',
      'textBlock',
      textBlockProps(page, page.faker.number.int({ min: 2, max: 3 })),
    ),
  longText: (doc, page) =>
    doc.addNode(
      'root',
      'textBlock',
      textBlockProps(page, page.faker.number.int({ min: 5, max: 9 })),
    ),
  offers: (doc, page) =>
    doc.addNode(
      'root',
      'offersStrip',
      offersStripProps(page),
      offerCards(page),
    ),
  testimonials: (doc, page) =>
    doc.addNode('root', 'testimonials', testimonialsProps(page)),
  subpages,
  blogPosts,
  featuredPosts,
}

function setMeta(doc: SeedDocument, page: PageContent) {
  const { faker, images } = page
  Object.assign(doc.getMetaFieldsProxy(), {
    title: page.name,
    description: sentence(faker),
    ogImageUrl: randomImage(faker, images),
    noIndex: faker.datatype.boolean(0.02),
  })
}

/** Fills a page with the sections of its archetype. */
export function pageContent(archetype: Archetype, page: PageContent) {
  return (doc: SeedDocument) => {
    for (const kind of ARCHETYPES[archetype]) SECTIONS[kind](doc, page)
    setMeta(doc, page)
  }
}
