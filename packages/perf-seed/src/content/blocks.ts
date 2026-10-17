import type { Faker } from '@faker-js/faker'

import { assetMarker } from '@rblocks/core/fields'
import {
  heading,
  inline,
  paragraph,
} from '@rblocks/next-integration/cms/richtext-defaults'

import { times } from '#arrays.js'

import type { OfferCatalog } from './catalog.js'

import { body, linkTo, type PageLink } from './richtext.js'
import { place, sentence, title } from './text.js'

/** What content may point at: link targets, image assets and the offer lookups. */
export interface ContentContext {
  faker: Faker
  links: readonly PageLink[]
  images: readonly string[]
  catalog: OfferCatalog
}

function pageLink({ faker, links }: ContentContext) {
  if (links.length === 0) return null
  const page = faker.helpers.arrayElement(links)
  return linkTo(page)
}

/** One of `images` as an asset field value, null without images. */
export function randomImage(faker: Faker, images: readonly string[]) {
  if (images.length === 0) return null
  return assetMarker(faker.helpers.arrayElement(images), 'image')
}

export function padding(faker: Faker) {
  return {
    paddingTop: faker.number.int({ min: 6, max: 24 }) * 4,
    paddingBottom: faker.number.int({ min: 6, max: 24 }) * 4,
  }
}

export function heroProps(ctx: ContentContext) {
  const { faker } = ctx
  return {
    image: randomImage(ctx.faker, ctx.images),
    eyebrow: inline(
      `${place(faker).toUpperCase()} · ${faker.number.int({ min: 2, max: 9 })} NIGHTS`,
    ),
    title: heading(title(faker)),
    subtitle: paragraph(sentence(faker)),
    priceLabel: 'FROM',
    price: inline(`€${faker.number.int({ min: 9, max: 60 }) * 10}`),
    priceUnit: '/ night',
    primaryCtaLabel: inline('Book now'),
    primaryCtaLink: pageLink(ctx),
    secondaryCtaLabel: inline('Discover more'),
    secondaryCtaLink: pageLink(ctx),
  }
}

export function textBlockProps(ctx: ContentContext, sections: number) {
  return {
    ...padding(ctx.faker),
    body: body(ctx.faker, { sections, links: ctx.links, images: ctx.images }),
  }
}

function offerCardProps(ctx: ContentContext) {
  const { faker, catalog } = ctx
  const discount = faker.number.int({ min: 0, max: 6 }) * 5
  return {
    image: randomImage(ctx.faker, ctx.images),
    badge: discount > 0 ? `− ${discount}%` : '',
    scope: inline(place(faker).toUpperCase()),
    title: heading(title(faker), 3),
    meta: paragraph(sentence(faker)),
    priceLabel: 'from',
    offer: {
      hotels: faker.helpers.arrayElements(catalog.hotels, { min: 1, max: 3 }),
      season: faker.helpers.arrayElement(catalog.seasons),
      room: faker.helpers.arrayElement(catalog.rooms),
      perks: faker.helpers.arrayElements(catalog.perks, { min: 1, max: 3 }),
      discount,
    },
    priceUnit: '/ night',
    ctaLabel: inline('View →'),
    link: pageLink(ctx),
  }
}

export function offerCards(ctx: ContentContext) {
  return {
    offers: times(ctx.faker.number.int({ min: 3, max: 4 }), () => ({
      type: 'offerCard' as const,
      props: offerCardProps(ctx),
    })),
  }
}

export function offersStripProps(ctx: ContentContext) {
  return {
    ...padding(ctx.faker),
    eyebrow: inline('SEASONAL OFFERS'),
    title: heading(title(ctx.faker), 2),
    ctaLabel: inline('All offers'),
    ctaLink: pageLink(ctx),
  }
}

export function testimonialsProps({ faker }: ContentContext) {
  return {
    ...padding(faker),
    eyebrow: inline('GUEST VOICES'),
    title: heading(sentence(faker), 2),
    rating: inline(
      `${faker.number.int({ min: 44, max: 50 }) / 10} / 5 from ${faker.number.int({ min: 80, max: 2400 })} stays`,
    ),
    testimonials: { count: faker.number.int({ min: 1, max: 6 }) },
  }
}

export function heroSlides(ctx: ContentContext) {
  return {
    slides: times(ctx.faker.number.int({ min: 2, max: 4 }), () => ({
      type: 'hero' as const,
      props: heroProps(ctx),
    })),
  }
}
