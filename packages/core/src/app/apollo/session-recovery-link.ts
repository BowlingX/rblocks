import {
  CombinedGraphQLErrors,
  CombinedProtocolErrors,
  Observable,
} from '@apollo/client'
import { ErrorLink } from '@apollo/client/link/error'

import { recoverSession } from '#app/session-expired/session-recovery.js'
import { UNAUTHENTICATED_CODE, UNAUTHENTICATED_MESSAGE } from '#auth-actions'

const RETRIED = 'sessionRenewedRetry'

interface ErrorEntry {
  message: string
  extensions?: Record<string, unknown> | null
}

function hasUnauthenticatedEntry(errors: readonly ErrorEntry[]) {
  return errors.some(
    (entry) =>
      entry.extensions?.['code'] === UNAUTHENTICATED_CODE ||
      entry.message === UNAUTHENTICATED_MESSAGE,
  )
}

function isUnauthenticated(error: unknown) {
  if (CombinedGraphQLErrors.is(error)) {
    return hasUnauthenticatedEntry(error.errors)
  }
  if (CombinedProtocolErrors.is(error)) {
    return hasUnauthenticatedEntry(error.errors)
  }
  return false
}

/**
 * Hands an operation the server refused as unauthenticated to the session
 * recovery and retries it once after a renewal. Without a renewal, or without
 * a recovery (the web, which shows its expiry dialog), the failure passes
 * through as before.
 */
export function sessionRecoveryLink() {
  return new ErrorLink(({ error, result, operation, forward }) => {
    if (!isUnauthenticated(error) || operation.getContext()[RETRIED]) return
    const renewal = recoverSession('graphql')
    if (!renewal) return
    return new Observable((observer) => {
      let retry: { unsubscribe: () => void } | undefined
      let closed = false
      const settle = (renewed: boolean) => {
        if (closed) return
        if (renewed) {
          operation.setContext({ [RETRIED]: true })
          retry = forward(operation).subscribe(observer)
        } else if (result) {
          observer.next(result)
          observer.complete()
        } else {
          observer.error(error)
        }
      }
      void renewal.then(settle, () => settle(false))
      return () => {
        closed = true
        retry?.unsubscribe()
      }
    })
  })
}
