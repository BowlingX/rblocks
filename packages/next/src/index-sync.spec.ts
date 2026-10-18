import { defineCollection, field } from '@rblocks/core/schema'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { defineTestApp } from './__fixtures__/app.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: field.object({ title: field.string() }),
})
const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  fields: field.object({ question: field.string() }),
})

const fetchMock = vi.fn<typeof fetch>()

function answer(graphql: () => Response | Promise<Response>) {
  fetchMock.mockImplementation(async (input) =>
    String(input).endsWith('/oauth2/token')
      ? Response.json({ access_token: 'token', token_type: 'Bearer' })
      : graphql(),
  )
}

const ok = () =>
  Response.json({ data: { syncContentIndexSpec: { changed: 1 } } })

const synced = () =>
  fetchMock.mock.calls
    .filter(([input]) => String(input).endsWith('/api/graphql'))
    .map(
      ([, init]) =>
        JSON.parse(String(init?.body)).variables.spec.collections as object,
    )

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  vi.stubGlobal('fetch', fetchMock)
  answer(ok)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  delete (globalThis as Record<symbol, unknown>)[
    Symbol.for('@rblocks/next/index-sync')
  ]
})

test('pushes the merged spec of every app, again only when it changes', async () => {
  defineTestApp({ collections: { posts } })
  defineTestApp({ collections: { posts } })
  await vi.advanceTimersByTimeAsync(0)
  defineTestApp({ id: 'help', collections: { faqs } })
  await vi.advanceTimersByTimeAsync(0)

  expect(synced().map((collections) => Object.keys(collections))).toEqual([
    ['posts'],
    ['posts', 'faqs'],
  ])
})

test('sends a newer spec only after the running push finished', async () => {
  const held = Promise.withResolvers<void>()
  answer(() => held.promise.then(ok))
  defineTestApp({ collections: { posts } })
  await vi.advanceTimersByTimeAsync(0)
  defineTestApp()
  await vi.advanceTimersByTimeAsync(0)
  expect(synced()).toHaveLength(1)

  held.resolve()
  await vi.advanceTimersByTimeAsync(0)
  expect(synced()).toHaveLength(2)
  expect(synced()[1]).not.toHaveProperty('posts')
})

test('retries a failed request and reports a refused one', async () => {
  const onDegraded = vi.fn()
  answer(() => {
    throw new TypeError('fetch failed')
  })
  defineTestApp({ onDegraded })
  await vi.advanceTimersByTimeAsync(0)
  answer(() => new Response('', { status: 403 }))
  await vi.advanceTimersByTimeAsync(1000)

  expect(synced()).toHaveLength(2)
  expect(onDegraded).toHaveBeenCalledWith('content index sync', [
    expect.objectContaining({
      message: expect.stringContaining('the schema:sync scope'),
    }),
  ])
})

test('refuses an app that indexes a type differently from another app', () => {
  defineTestApp({ id: 'help', collections: { faqs } })
  const reworded = defineCollection({
    name: 'faqs',
    titleField: 'question',
    fields: field.object({ question: field.string({ search: false }) }),
  })

  expect(() =>
    defineTestApp({ id: 'support', collections: { faqs: reworded } }),
  ).toThrow('collections "faqs" (app "help")')
})
