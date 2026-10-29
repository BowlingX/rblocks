import type {
  beforeBroadcastStatelessPayload,
  onStoreDocumentPayload,
} from '@hocuspocus/server'

import { SkipFurtherHooksError } from '@hocuspocus/common'
import { Redis } from '@hocuspocus/extension-redis'
import { createOutageLog } from '@rblocks/core/logger'

import { createRedis } from '#lib/redis.js'

class CollaborationRedis extends Redis {
  readonly #unlocked = createOutageLog(
    'warn',
    { component: 'collaboration' },
    'Documents are stored without the store lock until Redis answers again',
  )

  readonly #unpublished = createOutageLog(
    'error',
    { component: 'collaboration' },
    'Publishing changes to Redis failed; other instances miss them, later failures are not logged until a publish succeeds',
  )

  constructor(configuration: ConstructorParameters<typeof Redis>[0]) {
    super(configuration)
    const flush = this['flushPublish'].bind(this)
    this['flushPublish'] = (...args: unknown[]) =>
      this.#published(flush(...args))
  }

  async #published<T>(publish: Promise<T>) {
    try {
      const result = await publish
      if (this.pub.status === 'ready') this.#unpublished.recovered()
      return result
    } catch (error) {
      this.#unpublished.failed(error)
      return null
    }
  }

  override async beforeBroadcastStateless(
    payload: beforeBroadcastStatelessPayload,
  ) {
    return (await this.#published(super.beforeBroadcastStateless(payload))) ?? 0
  }

  override async onStoreDocument(payload: onStoreDocumentPayload) {
    if (this.pub.status === 'reconnecting') {
      this.#unlocked.failed(new Error('Redis is reconnecting'))
      return
    }
    this.#unlocked.recovered()
    try {
      await super.onStoreDocument(payload)
    } catch (error) {
      if (error instanceof SkipFurtherHooksError) {
        throw new SkipFurtherHooksError('')
      }
      throw error
    }
  }
}

/**
 * Hocuspocus's Redis extension. A store skipped because another instance
 * holds the lock carries no message, which Hocuspocus would print on every
 * contended store. While Redis is unreachable, documents are stored without
 * the lock instead of being skipped and unloaded with their edits, and failed
 * publishes are logged once instead of printed for every change.
 */
export function createRedisExtension(url: string) {
  return new CollaborationRedis({
    createClient: () => createRedis(url, 'collaboration'),
  })
}
