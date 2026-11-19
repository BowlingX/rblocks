import { RedirectUriError } from '@rblocks/core/auth-actions'

import { ScopeError } from './scopes.js'

/** A refusal tied to one client field, so callers can report it there. */
export class ClientFieldError extends Error {
  readonly field: string

  constructor(field: string, message: string) {
    super(message)
    this.field = field
  }
}

export const SESSION_HANDOFF_REFUSAL =
  'Only provisioned native app clients hand off sessions'

export function sessionHandoffRefused() {
  return new ClientFieldError('sessionHandoff', SESSION_HANDOFF_REFUSAL)
}

export function clientIdTaken(clientId: string) {
  return new ClientFieldError(
    'clientId',
    `The client id "${clientId}" is already in use.`,
  )
}

/** Refusals of what the caller asked for, safe to show as they are. */
export function isClientInputError(error: unknown): error is Error {
  return (
    error instanceof ScopeError ||
    error instanceof RedirectUriError ||
    error instanceof ClientFieldError
  )
}
