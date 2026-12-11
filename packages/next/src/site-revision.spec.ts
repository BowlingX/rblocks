import { createElement } from 'react'

import {
  type CollectionSchema,
  defineComponent,
  field,
} from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as z from 'zod'

import type { App } from './define.js'

import { defineTestApp } from './__fixtures__/app.js'
import { siteRevision } from './site-revision.js'

function Star() {
  return null
}

function Moon() {
  return null
}

const posts = (options: Partial<CollectionSchema> = {}) =>
  ({
    name: 'posts',
    label: 'Posts',
    titleField: 'title',
    icon: createElement(Star),
    fields: field.object({ title: field.string({ label: 'Title' }) }),
    ...options,
  }) as unknown as CollectionSchema

const revisionOf = (options: Partial<Parameters<typeof defineTestApp>[0]>) =>
  siteRevision([defineTestApp(options)])

const base = () => revisionOf({ collections: { posts: posts() } })

it('names a revision that stays the same for the same code', () => {
  expect(base()).toMatch(/^v1:[0-9a-f]{64}$/u)
  expect(base()).toBe(base())
})

it.each([
  ['a label', { label: 'Articles' }],
  ['a flag', { publishable: true }],
  ['an icon', { icon: createElement(Moon) }],
  [
    'a field label',
    { fields: field.object({ title: field.string({ label: 'Name' }) }) },
  ],
])('moves with %s', (_, change) => {
  expect(revisionOf({ collections: { posts: posts(change) } })).not.toBe(base())
})

it("moves with the site's asset metadata", () => {
  expect(
    revisionOf({
      collections: { posts: posts() },
      assetMetadataSchema: z.object({ credit: z.string() }),
    }),
  ).not.toBe(base())
})

const hero = (defaultValues?: () => { title: string }) =>
  defineComponent({
    type: 'hero',
    props: field.object({ title: field.string({ label: 'Title' }) }),
    ...(defaultValues && { defaultValues }),
  })

const heroRevision = (defaultValues?: () => { title: string }) =>
  revisionOf({ schemaRegistry: { hero: hero(defaultValues) } })

it("moves with a component's default values", () => {
  const welcome = heroRevision(() => ({ title: 'Welcome' }))
  expect(heroRevision(() => ({ title: 'Welcome' }))).toBe(welcome)
  expect(heroRevision(() => ({ title: 'Hello' }))).not.toBe(welcome)
  expect(welcome).not.toBe(heroRevision())
})

it('names one revision for default values that differ on each call', () => {
  const fresh = () => heroRevision(() => ({ title: crypto.randomUUID() }))
  expect(fresh()).toBe(fresh())
})

it('keeps the revision across the order of keys', () => {
  const reordered = Object.fromEntries(
    Object.entries(posts()).toReversed(),
  ) as unknown as CollectionSchema
  expect(revisionOf({ collections: { posts: reordered } })).toBe(base())
})

it('is one revision for every app on the server, in any order', () => {
  const blog = defineTestApp({ collections: { posts: posts() } })
  const help = defineTestApp({ id: 'help' })
  const both: App[] = [blog, help]
  expect(siteRevision(both)).toBe(siteRevision(both.toReversed()))
  expect(siteRevision(both)).not.toBe(siteRevision([blog]))
})
