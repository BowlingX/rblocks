import { trace } from '@opentelemetry/api'
import { logger, withLogContext } from '@rblocks/core/logger'
import { recordError, traceResponseHeaders } from '@rblocks/core/observability'
import { createMiddleware } from 'hono/factory'
import { matchedRoutes } from 'hono/route'
import { randomUUID } from 'node:crypto'

const loggedRequests = new WeakSet<Request>()

/** Whether `requestLogging` reports this request's outcome, errors included. */
export const isRequestLogged = (request: Request) => loggedRequests.has(request)

export const requestLogging = createMiddleware(async (c, next) => {
  if (c.req.path === '/healthz') return next()
  loggedRequests.add(c.req.raw)
  const requestId = randomUUID()
  const started = performance.now()
  c.header('x-request-id', requestId)
  for (const [name, value] of Object.entries(traceResponseHeaders()))
    c.header(name, value)
  await withLogContext({ request_id: requestId }, async () => {
    try {
      await next()
    } finally {
      const span = trace.getActiveSpan()
      const route = matchedRoutes(c).findLast(
        (entry) => !entry.path.endsWith('*'),
      )?.path
      if (route) span?.setAttribute('http.route', route)
      if (c.error && span && c.res.status >= 500) recordError(span, c.error)
      const fields = {
        component: 'http',
        method: c.req.method,
        route,
        status: c.res.status,
        duration_ms: performance.now() - started,
        ...(c.error && { err: c.error }),
      }
      if (c.res.status >= 500) logger.error(fields, 'Request completed')
      else if (c.res.status >= 400) logger.warn(fields, 'Request completed')
      else logger.info(fields, 'Request completed')
    }
  })
})
