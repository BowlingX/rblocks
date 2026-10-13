import type { Step } from 'postgraphile/grafast'

import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError } from 'postgraphile/grafast'

/** The list `$list` plans, failing the request with `message` when it holds more than `max` entries. */
export const cappedList = <T>(
  $list: Step<readonly T[]>,
  max: number,
  message: string,
) =>
  lambda($list, (list) => {
    if (list.length > max) {
      throw new SafeError(message, { code: ErrorCode.CollectionRequestInvalid })
    }
    return list
  })
