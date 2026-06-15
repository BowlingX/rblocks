import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
  UNAUTHENTICATED_MESSAGE,
} from '@rblocks/core/auth-actions'
import { GraphQLError } from 'graphql'

export {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
  UNAUTHENTICATED_MESSAGE,
}

export class UnauthenticatedError extends GraphQLError {
  constructor(message = UNAUTHENTICATED_MESSAGE) {
    super(message, { extensions: { code: UNAUTHENTICATED_CODE } })
    this.name = 'UnauthenticatedError'
  }
}
