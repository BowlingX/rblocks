import { timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

const RequestSchema = z.object({
  // Prevent too large revalidations, rethink this possibly in the future;
  tags: z.array(z.string().min(1)).min(1).max(400),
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
    if (!constantTimeBearerEqual(provided, options.secret)) {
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

function constantTimeBearerEqual(
  header: string | null,
  secret: string,
): boolean {
  if (header === null) return false
  const expected = `Bearer ${secret}`
  const headerBuf = Buffer.from(header)
  const expectedBuf = Buffer.from(expected)
  if (headerBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(headerBuf, expectedBuf)
}
