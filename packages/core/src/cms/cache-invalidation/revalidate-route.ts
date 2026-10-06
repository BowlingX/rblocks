import * as z from 'zod'

import { constantTimeEqual } from './constant-time-equal.js'

export const MAX_REVALIDATE_TAGS = 400

const RequestSchema = z.object({
  tags: z.array(z.string().min(1)).min(1).max(MAX_REVALIDATE_TAGS),
})

export interface RevalidateRouteOptions {
  /** Bearer secret required on every request. */
  secret: string
  /** Per-tag invalidator, e.g. `(tag) => revalidateTag(tag, profile)`. */
  revalidate: (tag: string) => void | Promise<void>
}

export function createRevalidateRouteHandler(
  options: RevalidateRouteOptions,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const provided = request.headers.get('authorization')
    if (!constantTimeEqual(provided ?? '', `Bearer ${options.secret}`)) {
      return new Response('unauthorized', { status: 401 })
    }

    let parsed: { tags: string[] }
    try {
      parsed = RequestSchema.parse(await request.json())
    } catch (err) {
      return Response.json(
        { error: 'invalid payload', detail: String(err) },
        { status: 400, headers: { 'content-type': 'application/json' } },
      )
    }

    await Promise.all(parsed.tags.map(options.revalidate))

    return Response.json(
      { revalidated: parsed.tags.length },
      {
        status: 200,
        headers: { 'content-type': 'application/json' },
      },
    )
  }
}
