import type { auth } from '../lib/auth.js'

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>

export interface CollabContext {
  session: Session
}
