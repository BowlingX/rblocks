import {
  heading,
  inline,
} from '@rblocks/next-integration/cms/richtext-defaults'

import type { SeedDocument } from './document.js'

import {
  type ContentContext,
  offerCards,
  offersStripProps,
  padding,
} from './blocks.js'
import { linkTo, type PageLink } from './richtext.js'
import { title } from './text.js'

export type SymbolKind =
  | 'header'
  | 'footer'
  | 'newsletter'
  | 'trustBadges'
  | 'offers'

interface SymbolContent extends ContentContext {
  home: PageLink
  /** The top-level sections the navigation lists. */
  hubs: readonly PageLink[]
  /** Legal and service pages the footer lists. */
  info: readonly PageLink[]
}

function navItem(page: PageLink) {
  return { label: inline(page.name), link: linkTo(page) }
}

function headerProps(content: SymbolContent) {
  const offers =
    content.hubs.find((hub) => hub.name === 'Offers') ?? content.home
  return {
    brand: {
      name: inline('ADONIS'),
      eyebrow: inline('HOTELS · GREECE'),
      homeLink: linkTo(content.home),
    },
    navItems: content.hubs.slice(0, 6).map((hub) => navItem(hub)),
    cta: { label: inline('Book Now'), link: linkTo(offers) },
  }
}

function footerProps(content: SymbolContent) {
  return {
    columns: [
      {
        title: inline('EXPLORE'),
        links: content.hubs.slice(0, 8).map((hub) => navItem(hub)),
      },
      {
        title: inline('SUPPORT'),
        links: content.info.slice(0, 8).map((page) => navItem(page)),
      },
    ],
  }
}

const SYMBOLS: Record<
  SymbolKind,
  (doc: SeedDocument, content: SymbolContent) => void
> = {
  header: (doc, content) => doc.addNode('root', 'header', headerProps(content)),
  footer: (doc, content) => doc.addNode('root', 'footer', footerProps(content)),
  newsletter: (doc, content) =>
    doc.addNode('root', 'newsletter', {
      ...padding(content.faker),
      title: heading(title(content.faker), 2),
    }),
  trustBadges: (doc, content) =>
    doc.addNode('root', 'trustBadges', padding(content.faker)),
  offers: (doc, content) =>
    doc.addNode(
      'root',
      'offersStrip',
      offersStripProps(content),
      offerCards(content),
    ),
}

/** Fills a symbol document with its one component. */
export function symbolContent(kind: SymbolKind, content: SymbolContent) {
  return (doc: SeedDocument) => SYMBOLS[kind](doc, content)
}
