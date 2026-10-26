import { graphql } from 'msw/graphql'
import { HttpResponse } from 'msw/http'

import type { BackendCall, BackendContext, Operations } from './operations'

import { backend, draftToken } from './constants'

const api = graphql.link(`${backend}/api/graphql`)

export function backendQuery<Name extends keyof Operations>(
  fixture: BackendContext,
  operation: Name,
  draft:
    | boolean
    | ((
        variables: Operations[Name][1],
        authorization: string | null,
      ) => boolean),
  resolve: (
    variables: Operations[Name][1],
    draft: boolean,
  ) => Operations[Name][0],
) {
  return api.query<Operations[Name][0], Operations[Name][1]>(
    operation,
    ({ variables, request }) => {
      const authorization = request.headers.get('authorization')
      fixture.calls.push({ operation, variables, authorization } as BackendCall)
      const isDraft =
        typeof draft === 'function' ? draft(variables, authorization) : draft
      if (isDraft && authorization !== `Bearer ${draftToken}`) {
        return HttpResponse.json({
          errors: [
            {
              message: 'Draft access denied',
              extensions: { code: 'UNAUTHENTICATED' },
            },
          ],
        })
      }
      return HttpResponse.json({ data: resolve(variables, isDraft) })
    },
  )
}

/** GraphQL accepts a single value for a list input as well as an array. */
export function asArray<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value]
}
