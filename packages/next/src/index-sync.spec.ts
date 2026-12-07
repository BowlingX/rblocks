import { defineCollection, field } from '@rblocks/core/schema'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'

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

const issued = () =>
  Response.json({ access_token: 'token', token_type: 'Bearer' })

function answer(
  graphql: () => Response | Promise<Response>,
  token: () => Response = issued,
) {
  fetchMock.mockImplementation(async (input) =>
    String(input).endsWith('/oauth2/token') ? token() : graphql(),
  )
}

const degradedMessage = (onDegraded: ReturnType<typeof vi.fn>) =>
  String(onDegraded.mock.calls[0]?.[1]?.[0]?.message)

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
    Symbol.for('@rblocks/process-shared')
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

test("pushes again when only the site's revision moved", async () => {
  defineTestApp({ collections: { posts } })
  await vi.advanceTimersByTimeAsync(0)
  const articles = defineCollection({
    name: 'posts',
    label: 'Articles',
    titleField: 'title',
    fields: field.object({ title: field.string() }),
  })
  defineTestApp({ collections: { posts: articles } })
  await vi.advanceTimersByTimeAsync(0)
  const revisions = fetchMock.mock.calls
    .filter(([input]) => String(input).endsWith('/api/graphql'))
    .map(([, init]) => JSON.parse(String(init?.body)).variables.spec.revision)
  expect(revisions).toHaveLength(2)
  expect(revisions[0]).not.toBe(revisions[1])
})

const { resolve } = createRequire(import.meta.url)

test.each([
  resolve('next/dist/lib/worker/worker-process-child.js'),
  resolve('next/dist/lib/worker/worker-thread-child.js'),
  '/app/node_modules/next/dist/compiled/jest-worker/processChild.js',
])(
  'leaves the push to the server in the next dev workers started from %s',
  async (entry) => {
    const { argv } = process
    onTestFinished(() => {
      process.argv = argv
    })
    process.argv = [process.execPath, entry]
    defineTestApp({ collections: { posts } })
    await vi.advanceTimersByTimeAsync(0)

    expect(synced()).toEqual([])
  },
)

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

test('waits out a rate-limited token endpoint without reporting it', async () => {
  const onDegraded = vi.fn()
  answer(ok, () =>
    Response.json(
      { message: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'x-retry-after': '30' } },
    ),
  )
  defineTestApp({ onDegraded })
  await vi.advanceTimersByTimeAsync(0)
  answer(ok)
  await vi.advanceTimersByTimeAsync(29_000)
  expect(synced()).toHaveLength(0)

  await vi.advanceTimersByTimeAsync(1000)
  expect(synced()).toHaveLength(1)
  expect(onDegraded).not.toHaveBeenCalled()
})

test('names the schema:sync scope when the token endpoint refuses it', async () => {
  const onDegraded = vi.fn()
  answer(ok, () => Response.json({ error: 'invalid_scope' }, { status: 400 }))
  defineTestApp({ onDegraded })
  await vi.advanceTimersByTimeAsync(0)

  expect(degradedMessage(onDegraded)).toContain('400 invalid_scope')
  expect(degradedMessage(onDegraded)).toContain('the schema:sync scope')
})

test('reports other refusals without blaming the scope', async () => {
  const onDegraded = vi.fn()
  answer(() =>
    Response.json({ errors: [{ message: 'Invalid spec' }] }, { status: 400 }),
  )
  defineTestApp({ onDegraded })
  await vi.advanceTimersByTimeAsync(0)

  expect(degradedMessage(onDegraded)).not.toContain('schema:sync scope')
  expect(degradedMessage(onDegraded)).toContain('the next schema change')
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
