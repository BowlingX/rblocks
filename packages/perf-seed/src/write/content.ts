import type { Faker } from '@faker-js/faker'

import { collabContextFromActor } from '@rblocks/backend/hocuspocus/context'
import {
  storeDocumentStates,
  type VariantState,
} from '@rblocks/backend/hocuspocus/persistence'
import { appPermissionsForRole } from '@rblocks/backend/lib/permissions'
import { pool } from '@rblocks/backend/pg/pool'
import { chunk } from 'es-toolkit'

import type { ActorAt } from '#actors.js'
import type { OfferCatalog } from '#content/catalog.js'
import type { PageLink } from '#content/richtext.js'
import type { PageContent, PageSymbols } from '#content/sections.js'
import type { SymbolKind } from '#content/symbols.js'
import type { SeedActor } from '#db.js'
import type { PlannedEntry } from '#plan/library.js'
import type { Archetype, PlannedPage } from '#plan/site.js'
import type { ItemIds } from '#write/items.js'

import { buildDocument } from '#content/document.js'
import { pageContent } from '#content/sections.js'
import { symbolContent } from '#content/symbols.js'

const STORE_BATCH = 50

export interface SiteContent {
  faker: Faker
  catalog: OfferCatalog
  images: readonly string[]
  items: ItemIds
  /** Grows as the timeline adds pages. */
  pages: PlannedPage[]
  symbols: readonly PlannedEntry<SymbolKind>[]
  templates: readonly PlannedEntry<Archetype>[]
  library: SymbolLibrary
  /** Whether content may link the page; the timeline leaves out pages in the trash. */
  linkable: (page: PlannedPage) => boolean
}

function collabContext(actor: SeedActor) {
  return collabContextFromActor({
    id: actor.userId,
    email: actor.email,
    name: actor.name,
    role: actor.role,
    permissions: appPermissionsForRole(actor.role).join(' '),
    clientId: actor.clientId,
  })
}

/** Stores documents the way the collaboration server persists an editor's changes. */
export async function storeDocuments<T>(
  actorAt: ActorAt,
  items: readonly T[],
  build: (item: T) => VariantState,
) {
  for (const [index, batch] of chunk(items, STORE_BATCH).entries()) {
    await storeDocumentStates(
      pool,
      batch.map((item) => build(item)),
      collabContext(actorAt(index)),
    )
  }
}

/** Earlier entries are picked far more often, as with a site's main newsletter. */
function zipf<T>(faker: Faker, items: readonly T[]) {
  return faker.helpers.weightedArrayElement(
    items.map((value, i) => ({ value, weight: 1 / (i + 1) ** 1.2 })),
  )
}

function linkOf(page: PlannedPage): PageLink[] {
  return page.documentId
    ? [
        {
          documentId: page.documentId,
          slugPath: page.slugPath!,
          name: page.name,
        },
      ]
    : []
}

export function pageLinks(pages: readonly PlannedPage[]) {
  return pages.flatMap((page) => linkOf(page))
}

/** The page's neighbourhood plus the homepage and a couple of pages anywhere on the site. */
function linksFor(
  content: SiteContent,
  page: PlannedPage,
  site: readonly PageLink[],
) {
  const { faker } = content
  const near = [
    page.parent,
    ...page.children.slice(0, 6),
    ...(page.parent?.children ?? []).slice(0, 6),
  ]
  return [
    ...near.flatMap((node) =>
      node && content.linkable(node) ? linkOf(node) : [],
    ),
    site[0]!,
    faker.helpers.arrayElement(site),
    faker.helpers.arrayElement(site),
  ]
}

function symbolLibrary(symbols: readonly PlannedEntry<SymbolKind>[]) {
  const ofKind = (kind: SymbolKind) =>
    symbols
      .filter((symbol) => symbol.kind === kind && !symbol.topic)
      .map((symbol) => symbol.documentId)
  return {
    newsletter: ofKind('newsletter'),
    trust: ofKind('trustBadges'),
    seasonal: ofKind('offers'),
    hotelOffers: new Map(
      symbols.flatMap((symbol) =>
        symbol.topic ? [[symbol.topic, symbol.documentId] as const] : [],
      ),
    ),
  }
}

type SymbolLibrary = ReturnType<typeof symbolLibrary>

/** The site's content sources, with the symbol frames picked from computed once. */
export function createSiteContent(
  fields: Omit<SiteContent, 'library' | 'linkable'>,
) {
  return {
    ...fields,
    library: symbolLibrary(fields.symbols),
    linkable: () => true,
  }
}

function frameFor(
  faker: Faker,
  library: SymbolLibrary,
  topic: string | null,
): PageSymbols {
  return {
    newsletter: zipf(faker, library.newsletter),
    trust: zipf(faker, library.trust),
    offers:
      (topic && library.hotelOffers.get(topic)) ||
      zipf(faker, library.seasonal),
  }
}

function categoryFor(content: SiteContent, page: PlannedPage) {
  const { categories } = content.items
  if (page.topic) return categories.get(page.topic) ?? null
  return content.faker.helpers.arrayElement([...categories.values()])
}

/** What a page of the site renders: its neighbourhood as links, its frame, its blog filters. */
function contentForPage(
  content: SiteContent,
  page: PlannedPage,
  site: readonly PageLink[],
): PageContent {
  const { faker } = content
  return {
    faker,
    catalog: content.catalog,
    images: content.images,
    links: linksFor(content, page, site),
    name: page.name,
    self: linkOf(page)[0] ?? null,
    symbols: frameFor(
      faker,
      content.library,
      page.archetype === 'hotel' ? page.documentId : null,
    ),
    category: categoryFor(content, page),
    featured: faker.helpers.arrayElements(content.items.posts, 3),
  }
}

function storeSymbols(
  actorAt: ActorAt,
  content: SiteContent,
  site: readonly PageLink[],
) {
  const symbolPage = {
    faker: content.faker,
    catalog: content.catalog,
    images: content.images,
    links: site,
    home: site[0]!,
    hubs: content.pages
      .filter((page) => page.archetype === 'hub')
      .flatMap((page) => linkOf(page)),
    info: content.pages
      .filter((page) => page.archetype === 'info' && !page.parent)
      .flatMap((page) => linkOf(page)),
  }
  return storeDocuments(actorAt, content.symbols, (symbol) => ({
    variantId: symbol.documentId,
    state: buildDocument(
      symbol.documentId,
      'symbol',
      content.faker,
      symbolContent(symbol.kind, symbolPage),
    ),
  }))
}

function storeTemplates(
  actorAt: ActorAt,
  content: SiteContent,
  site: readonly PageLink[],
) {
  return storeDocuments(actorAt, content.templates, (template) => {
    const home = content.pages[0]!
    const page = {
      ...contentForPage(content, home, site),
      self: null,
      name: template.name,
    }
    return {
      variantId: template.documentId,
      state: buildDocument(
        template.documentId,
        'page',
        content.faker,
        pageContent(template.kind, page),
      ),
    }
  })
}

/** A page's Yjs state built with its archetype's content, for its baseline or one of its variants. */
export function pageState(
  content: SiteContent,
  page: PlannedPage,
  site: readonly PageLink[],
  variantId = page.documentId!,
) {
  return {
    variantId,
    state: buildDocument(
      page.documentId!,
      'page',
      content.faker,
      pageContent(page.archetype!, contentForPage(content, page, site)),
    ),
  }
}

function storePages(
  actorAt: ActorAt,
  content: SiteContent,
  site: readonly PageLink[],
) {
  const documents = content.pages.filter((page) => page.documentId)
  return storeDocuments(actorAt, documents, (page) =>
    pageState(content, page, site),
  )
}

/** Fills symbols, templates and pages with content; every target they point at exists by now. */
export async function storeSite(
  actorAt: ActorAt,
  content: SiteContent,
  site: readonly PageLink[],
) {
  await storeSymbols(actorAt, content, site)
  await storeTemplates(actorAt, content, site)
  await storePages(actorAt, content, site)
}
