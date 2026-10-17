import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'

import { times } from '#arrays.js'
import { title } from '#content/text.js'

import { type Planner, scaled } from './planner.js'

export const ARCHETYPES = [
  'home',
  'hub',
  'destination',
  'hotel',
  'hotelSection',
  'experience',
  'journal',
  'info',
  'listing',
  'campaign',
] as const

export type Archetype = (typeof ARCHETYPES)[number]

export const SEASONS = [
  'Spring',
  'Summer',
  'Autumn',
  'Winter',
  'Easter',
  'Early booking',
]

export interface PlannedPage {
  /** Null for folders. */
  documentId: string | null
  parent: PlannedPage | null
  slug: string | null
  slugPath: string | null
  /** The slug path children compose theirs from; folders pass their parent's on. */
  prefix: string
  name: string
  orderKey: string
  archetype: Archetype | null
  children: PlannedPage[]
  /** The category a journal page lists. */
  topic: string | null
  /** Preset ids of the variants besides the baseline. */
  variantIds: string[]
}

interface SitePlanner extends Planner {
  roots: PlannedPage[]
  slugPaths: Set<string>
}

interface Section {
  name: string
  children?: readonly string[]
}

const HUBS = [
  'Destinations',
  'Hotels',
  'Offers',
  'Experiences',
  'Journal',
  'About',
  'Careers',
  'Press',
] as const
const INFO_PAGES = [
  'Imprint',
  'Privacy',
  'Terms',
  'Cookies',
  'Accessibility',
  'FAQ',
  'Contact',
]
const HOTEL_KINDS = ['Suites', 'Resort', 'Bay', 'House', 'Villas', 'Retreat']
const HOTEL_SECTIONS: Section[] = [
  {
    name: 'Rooms',
    children: [
      'Deluxe sea view',
      'Superior garden',
      'Junior suite',
      'Caldera suite',
      'Pool villa',
      'Family room',
    ],
  },
  { name: 'Dining', children: ['Restaurant', 'Pool bar'] },
  { name: 'Spa' },
  {
    name: 'Offers',
    children: ['Early booking', 'Last minute', 'Long stay', 'Honeymoon'],
  },
  { name: 'Gallery' },
  { name: 'Location' },
  { name: 'FAQ' },
  { name: 'Weddings' },
  { name: 'Meetings' },
]
const ABOUT_SECTIONS: Section[] = [
  {
    name: 'Our story',
    children: ['Founders', 'Timeline', 'Awards', 'Partners'],
  },
  {
    name: 'Sustainability',
    children: ['Energy', 'Water', 'Sourcing', 'Reports'],
  },
  {
    name: 'Team',
    children: ['Leadership', 'Hotel managers', 'Chefs', 'Spa therapists'],
  },
  {
    name: 'Guest care',
    children: ['Accessibility', 'Families', 'Pets', 'Gift cards'],
  },
  { name: 'Loyalty', children: ['Membership', 'Tiers', 'Benefits', 'Terms'] },
  {
    name: 'Investors',
    children: ['Reports', 'Governance', 'Events', 'Contacts'],
  },
]
const EXPERIENCE_THEMES = [
  'Sailing',
  'Diving',
  'Hiking',
  'Wine',
  'Cooking',
  'Wellness',
  'History',
  'Photography',
  'Family',
  'Romance',
  'Festivals',
  'Islands',
]
const CAMPAIGN_YEARS = [2024, 2025, 2026]

const VARIANT_ODDS: Partial<Record<Archetype, [chance: number, max: number]>> =
  {
    home: [1, 5],
    campaign: [1, 2],
    hotel: [0.5, 2],
    listing: [0.3, 2],
    hotelSection: [0.12, 1],
    destination: [0.08, 1],
  }

export function slugPathOf(prefix: string, slug: string) {
  return prefix ? `${prefix}/${slug}` : slug
}

/** The slug, numbered when the slug path is taken: slug paths are unique site-wide. */
function claimSlug(planner: SitePlanner, prefix: string, base: string) {
  let slug = base
  for (let n = 2; planner.slugPaths.has(slugPathOf(prefix, slug)); n++) {
    slug = `${base}-${n}`
  }
  const slugPath = slugPathOf(prefix, slug)
  planner.slugPaths.add(slugPath)
  return { slug, slugPath }
}

function attach(
  planner: SitePlanner,
  parent: PlannedPage | null,
  fields: Pick<
    PlannedPage,
    | 'documentId'
    | 'slug'
    | 'slugPath'
    | 'prefix'
    | 'name'
    | 'archetype'
    | 'topic'
  >,
) {
  const siblings = parent?.children ?? planner.roots
  const page: PlannedPage = {
    ...fields,
    parent,
    orderKey: nextOrderIndex(siblings.map((sibling) => sibling.orderKey)),
    children: [],
    variantIds: [],
  }
  siblings.push(page)
  return page
}

function addFolder(
  planner: SitePlanner,
  parent: PlannedPage | null,
  name: string,
) {
  return attach(planner, parent, {
    documentId: null,
    slug: null,
    slugPath: null,
    prefix: parent?.prefix ?? '',
    name,
    archetype: null,
    topic: null,
  })
}

function plannedVariants(planner: SitePlanner, archetype: Archetype) {
  const [chance, max] = VARIANT_ODDS[archetype] ?? [0, 0]
  if (!planner.faker.datatype.boolean(chance)) return 0
  return planner.faker.number.int({ min: Math.min(1, max), max })
}

function addPage(
  planner: SitePlanner,
  parent: PlannedPage | null,
  name: string,
  archetype: Archetype,
  {
    slug = slugify(name),
    topic = null,
  }: { slug?: string; topic?: string | null } = {},
) {
  const claimed = claimSlug(planner, parent?.prefix ?? '', slug)
  const page = attach(planner, parent, {
    documentId: planner.nextId(),
    ...claimed,
    prefix: claimed.slugPath,
    name,
    archetype,
    topic,
  })
  page.variantIds = times(plannedVariants(planner, archetype), () =>
    planner.nextId(),
  )
  return page
}

function addSections(
  planner: SitePlanner,
  parent: PlannedPage,
  sections: readonly Section[],
  archetype: Archetype,
) {
  for (const section of sections) {
    const page = addPage(planner, parent, section.name, archetype)
    for (const child of section.children ?? [])
      addPage(planner, page, child, archetype)
  }
}

function addListing(planner: SitePlanner, parent: PlannedPage, count: number) {
  times(scaled(planner.scale, count), () =>
    addPage(planner, parent, title(planner.faker), 'listing'),
  )
}

function addDestinations(planner: SitePlanner, hub: PlannedPage) {
  const { faker } = planner
  for (const country of faker.helpers.uniqueArray(
    faker.location.country,
    scaled(planner.scale, 25),
  )) {
    const countryPage = addPage(planner, hub, country, 'destination')
    for (const region of faker.helpers.uniqueArray(faker.location.state, 4)) {
      const regionPage = addPage(planner, countryPage, region, 'destination')
      times(5, () =>
        addPage(planner, regionPage, faker.location.city(), 'destination'),
      )
    }
  }
}

function addHotels(planner: SitePlanner, hub: PlannedPage) {
  const { faker } = planner
  times(scaled(planner.scale, 270), () => {
    const name = `Adonis ${faker.location.city()} ${faker.helpers.arrayElement(HOTEL_KINDS)}`
    addSections(
      planner,
      addPage(planner, hub, name, 'hotel'),
      HOTEL_SECTIONS,
      'hotelSection',
    )
  })
}

function addExperiences(planner: SitePlanner, hub: PlannedPage) {
  for (const theme of EXPERIENCE_THEMES) {
    const themePage = addPage(planner, hub, theme, 'listing')
    times(scaled(planner.scale, 120), () =>
      addPage(planner, themePage, title(planner.faker), 'experience'),
    )
  }
}

function addJournal(
  planner: SitePlanner,
  hub: PlannedPage,
  categories: readonly string[],
) {
  for (const category of categories) {
    addPage(planner, hub, category, 'journal', { topic: category })
  }
}

function addCampaigns(planner: SitePlanner) {
  const { faker } = planner
  for (const year of CAMPAIGN_YEARS) {
    const folder = addFolder(planner, null, `Campaigns ${year}`)
    times(scaled(planner.scale, 200), () => {
      const name = `${faker.helpers.arrayElement(SEASONS)} ${year}: ${title(faker)}`
      addPage(planner, folder, name, 'campaign', {
        slug: slugify(`${year} ${name}`),
      })
    })
  }
}

/** The page tree of a large hotel website: hubs, destinations, hotels with their sections, journal, campaigns. */
export function planSite(planner: Planner, categories: readonly string[]) {
  const site: SitePlanner = { ...planner, roots: [], slugPaths: new Set() }
  addPage(site, null, 'Home', 'home', { slug: '' })
  const hubs = Object.fromEntries(
    HUBS.map((name) => [name, addPage(site, null, name, 'hub')]),
  ) as Record<(typeof HUBS)[number], PlannedPage>
  addDestinations(site, hubs.Destinations)
  addHotels(site, hubs.Hotels)
  addListing(site, hubs.Offers, 200)
  addExperiences(site, hubs.Experiences)
  addJournal(site, hubs.Journal, categories)
  addSections(site, hubs.About, ABOUT_SECTIONS, 'info')
  addListing(site, hubs.Careers, 400)
  addListing(site, hubs.Press, 300)
  for (const name of INFO_PAGES) addPage(site, null, name, 'info')
  addCampaigns(site)
  return site.roots
}

/** Every node, parents before their children. */
export function flatten(nodes: readonly PlannedPage[]): PlannedPage[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children)])
}
