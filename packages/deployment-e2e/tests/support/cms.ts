import { expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const AUDIENCE = 'http://cms.rblocks.test'
const SCOPES = 'content:read content:write publish:read document:publish'
const PUBLISH_TIMEOUT_MS = 60_000
const SCHEMA_TIMEOUT_MS = 60_000
const COLLECTIONS = ['categories', 'posts']
const UNFINISHED = new Set(['pending', 'applying'])

interface Item {
  rowId: string
  revision: number
  data: Record<string, unknown>
}

interface GraphQLResult<T> {
  data?: T
  errors?: { message: string }[]
}

const paragraph = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

const itemReference = (collection: string, id: string) => ({
  $item: true,
  collection,
  id,
})

export class Cms {
  readonly #url: string
  readonly #credentials: string
  #token: Promise<string> | undefined

  constructor(url: string, clientId: string, clientSecret: string) {
    this.#url = url
    this.#credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
      'base64',
    )
  }

  async graphql<T>(query: string, variables: Record<string, unknown> = {}) {
    const response = await fetch(`${this.#url}/api/graphql`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${await this.#accessToken()}`,
      },
      body: JSON.stringify({ query, variables }),
    })
    const body = (await response.json()) as GraphQLResult<T>
    if (!body.data || body.errors?.length) {
      throw new Error(`GraphQL failed: ${JSON.stringify(body.errors ?? body)}`)
    }
    return body.data
  }

  /** The site pushes its schema after it reports ready. */
  async schemaSynced() {
    await expect
      .poll(() => this.#activeCollections(), { timeout: SCHEMA_TIMEOUT_MS })
      .toEqual(expect.arrayContaining(COLLECTIONS))
  }

  async createItem(collection: string, data: Record<string, unknown>) {
    const { createCollectionItem } = await this.graphql<{
      createCollectionItem: { result: Omit<Item, 'data'> }
    }>(
      `mutation ($collection: String!, $data: JSON!) {
        createCollectionItem(input: { pCollection: $collection, pData: $data }) { result { rowId revision } }
      }`,
      { collection, data },
    )
    return { ...createCollectionItem.result, data }
  }

  async updateItem(item: Item, changes: Record<string, unknown>) {
    const data = { ...item.data, ...changes }
    const { updateCollectionItem } = await this.graphql<{
      updateCollectionItem: { result: Omit<Item, 'data'> }
    }>(
      `mutation ($id: UUID!, $data: JSON!, $revision: Int!) {
        updateCollectionItem(input: { pId: $id, pData: $data, pRevision: $revision }) { result { rowId revision } }
      }`,
      { id: item.rowId, data, revision: item.revision },
    )
    return { ...updateCollectionItem.result, data }
  }

  async publish(...ids: string[]) {
    await Promise.all(
      ids.map((id) =>
        this.graphql(
          `mutation ($id: UUID!) { queueCollectionItemPublish(input: { pId: $id }) { clientMutationId } }`,
          { id },
        ),
      ),
    )
    const { currentDraftPublish } = await this.graphql<{
      currentDraftPublish: { result: { rowId: string } }
    }>('mutation { currentDraftPublish(input: {}) { result { rowId } } }')
    const publishId = currentDraftPublish.result.rowId
    await this.graphql(
      `mutation ($id: UUID!) { submitPublish(input: { pPublishId: $id, pComment: "e2e" }) { clientMutationId } }`,
      { id: publishId },
    )
    await expect
      .poll(async () => UNFINISHED.has(await this.#status(publishId)), {
        timeout: PUBLISH_TIMEOUT_MS,
      })
      .toBe(false)
    return this.#status(publishId)
  }

  async #activeCollections() {
    const { collections } = await this.graphql<{
      collections: { nodes: { name: string; retiredAt: string | null }[] }
    }>('{ collections { nodes { name retiredAt } } }')
    return collections.nodes
      .filter(({ retiredAt }) => retiredAt === null)
      .map(({ name }) => name)
  }

  async #status(publishId: string) {
    const { publish } = await this.graphql<{ publish: { status: string } }>(
      'query ($id: UUID!) { publish(rowId: $id) { status } }',
      { id: publishId },
    )
    return publish.status
  }

  #accessToken() {
    this.#token ??= this.#requestToken()
    return this.#token
  }

  async #requestToken() {
    const response = await fetch(`${this.#url}/api/auth/oauth2/token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: `Basic ${this.#credentials}`,
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        scope: SCOPES,
        resource: AUDIENCE,
      }),
    })
    const body = (await response.json()) as { access_token?: string }
    if (!body.access_token) {
      throw new Error(
        `Token request failed: ${response.status} ${JSON.stringify(body)}`,
      )
    }
    return body.access_token
  }
}

interface PublishedPost {
  category: Item
  post: Item
  categoryPath: string
  postPath: string
}

export async function publishedPost(
  cms: Cms,
  title: string,
): Promise<PublishedPost> {
  const key = randomUUID().slice(0, 8)
  const category = await cms.createItem('categories', {
    name: `Category ${key}`,
    slug: `category-${key}`,
  })
  const post = await cms.createItem('posts', {
    title,
    slug: `post-${key}`,
    date: '2026-12-21',
    featured: false,
    category: itemReference('categories', category.rowId),
    topics: [],
    content: paragraph(`${title} (${key})`),
  })
  const status = await cms.publish(category.rowId, post.rowId)
  if (status !== 'applied') throw new Error(`Publish ended as ${status}`)
  return {
    category,
    post,
    categoryPath: `/blog/category/category-${key}`,
    postPath: `/blog/post-${key}`,
  }
}
