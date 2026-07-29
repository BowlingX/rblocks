import type { ServerContext } from '@modelcontextprotocol/server'

import { describe, expect, it, vi } from 'vitest'

import { progressReporter } from './upload-lifecycle.js'

interface ProgressNotification {
  method: string
  params: { progressToken: string | number; progress: number; message: string }
}

function contextWith(progressToken?: string | number) {
  const notify = vi.fn((_notification: ProgressNotification) =>
    Promise.resolve(),
  )
  const ctx = {
    mcpReq: {
      notify,
      ...(progressToken === undefined ? {} : { _meta: { progressToken } }),
    },
  } as unknown as ServerContext
  return { ctx, notify }
}

describe('progressReporter', () => {
  // The spec forbids progress a client did not ask for.
  it('sends nothing when the request carries no progressToken', () => {
    const { ctx, notify } = contextWith()

    progressReporter(ctx)('fetching')

    expect(notify).not.toHaveBeenCalled()
  })

  it('reports against the token the client supplied', () => {
    const { ctx, notify } = contextWith('tok-1')

    progressReporter(ctx)('fetching')

    expect(notify).toHaveBeenCalledWith({
      method: 'notifications/progress',
      params: { progressToken: 'tok-1', progress: 1, message: 'fetching' },
    })
  })

  it('advances progress so each notification supersedes the last', () => {
    const { ctx, notify } = contextWith(7)
    const report = progressReporter(ctx)

    report('fetching')
    report('uploading')

    expect(
      notify.mock.calls.map(([notification]) => notification.params.progress),
    ).toEqual([1, 2])
  })

  it('swallows a failed send rather than failing the upload', () => {
    const { ctx, notify } = contextWith('tok-1')
    notify.mockReturnValue(Promise.reject(new Error('stream closed')))

    expect(() => progressReporter(ctx)('fetching')).not.toThrow()
  })
})
