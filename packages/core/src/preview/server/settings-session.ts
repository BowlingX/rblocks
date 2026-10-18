import type { PreviewHandlerOptions } from './handler.js'

import { PreviewAccessError, previewContextSchema } from '../index.js'

/** Only a freshly authorized credential can replace a missing or expired preview session. */
export async function settingsSession(
  form: FormData,
  options: Pick<PreviewHandlerOptions, 'authorize' | 'read'>,
) {
  const token = form.get('accessToken')
  if (token === null) {
    const session = await options.read()
    if (!session) throw new PreviewAccessError()
    return {
      ...session,
      identity: await options.authorize(session.accessToken),
    }
  }
  if (typeof token !== 'string' || !token) throw new PreviewAccessError()
  const identity = await options.authorize(token)
  const previous = await options.read().catch((error: unknown) => {
    if (error instanceof PreviewAccessError) return null
    throw error
  })
  const fallback = previewContextSchema.safeParse({
    variants: form.getAll('variantPin'),
  })
  if (!fallback.success) throw new TypeError('Invalid preview pins.')
  return {
    accessToken: token,
    identity,
    context:
      previous?.identity.subject === identity.subject
        ? previous.context
        : fallback.data,
  }
}
