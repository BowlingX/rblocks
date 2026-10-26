import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
} from '@rblocks/core/auth-actions'
import {
  GraphQLRequestError,
  NetworkRequestError,
  TokenRequestError,
} from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'
import { expect, it } from 'vitest'

import { CollabSessionError } from '#collab/open-room.js'

import { toolFailure } from './failure-text.js'
import { ToolError, ToolErrorCode } from './result.js'

const SCHEMA_LEAK =
  'Cannot query field "findDocuments" on type "Query". Did you mean "documents"?'

const SLUG_CONFLICT_MESSAGE =
  'A document with this slug already exists at this level.'

it('redacts GraphQL errors without a known code, naming the tool instead', () => {
  const { text } = toolFailure(
    'find_documents',
    new GraphQLRequestError(`GraphQL errors: ${SCHEMA_LEAK}`, 200, [
      { message: SCHEMA_LEAK, code: null },
    ]),
  )

  expect(text).not.toContain('Cannot query field')
  expect(text).toContain('find_documents')
})

it('codes the failures the preview app localizes', () => {
  expect(
    toolFailure(
      'read_render_snapshot',
      new ToolError('Nothing is published.', ToolErrorCode.NothingPublished),
    ).code,
  ).toBe(ToolErrorCode.NothingPublished)
  expect(toolFailure('get_document', new Error('boom')).code).toBe(
    ToolErrorCode.ToolFailed,
  )
  expect(
    toolFailure('edit_document', new ToolError('Pick a page.')).code,
  ).toBeUndefined()
})

it('leaves backend-masked messages uncoded, so their own text shows', () => {
  const error = new GraphQLRequestError('GraphQL errors: …', 200, [
    { message: SLUG_CONFLICT_MESSAGE, code: ErrorCode.SlugConflict },
  ])
  expect(toolFailure('create_document', error).code).toBeUndefined()
})

it('forwards backend-masked messages for known error codes', () => {
  const error = new GraphQLRequestError('GraphQL errors: …', 200, [
    { message: SLUG_CONFLICT_MESSAGE, code: ErrorCode.SlugConflict },
  ])

  expect(toolFailure('create_document', error).text).toBe(SLUG_CONFLICT_MESSAGE)
})

it('adds the reason the backend gave for a refused request', () => {
  const error = new GraphQLRequestError('GraphQL errors: …', 200, [
    {
      message: 'This query does not fit.',
      code: ErrorCode.ContentRequestInvalid,
      reason: 'Field color is not indexed',
    },
  ])

  expect(toolFailure('find_collection_items', error).text).toBe(
    'This query does not fit. (Field color is not indexed)',
  )
})

it('forwards only the known entries when unknown ones ride along', () => {
  const error = new GraphQLRequestError('GraphQL errors: …', 200, [
    { message: SLUG_CONFLICT_MESSAGE, code: ErrorCode.SlugConflict },
    { message: SCHEMA_LEAK, code: null },
  ])

  const { text } = toolFailure('create_document', error)
  expect(text).toBe(SLUG_CONFLICT_MESSAGE)
  expect(text).not.toContain('Cannot query field')
})

it('maps unauthenticated responses to re-auth guidance', () => {
  for (const error of [
    new GraphQLRequestError('x', 401, []),
    new GraphQLRequestError('x', 200, [
      { message: 'jwt expired', code: UNAUTHENTICATED_CODE },
    ]),
  ]) {
    expect(toolFailure('find_documents', error).text).toMatch(
      /re-authenticate/iu,
    )
    expect(toolFailure('find_documents', error).code).toBe(
      ToolErrorCode.Unauthenticated,
    )
  }
})

it('maps forbidden responses to the permission message', () => {
  for (const error of [
    new GraphQLRequestError('x', 403, []),
    new GraphQLRequestError('x', 200, [
      { message: 'permission denied', code: FORBIDDEN_CODE },
    ]),
  ]) {
    expect(toolFailure('edit_document', error).text).toBe(FORBIDDEN_MESSAGE)
    expect(toolFailure('edit_document', error).code).toBe(
      ToolErrorCode.Forbidden,
    )
  }
})

it('forwards intentional errors verbatim', () => {
  expect(
    toolFailure(
      'edit_document',
      new CollabSessionError('Timed out joining the document room'),
    ).text,
  ).toBe('Timed out joining the document room')
  expect(toolFailure('edit_document', new ToolError('Pick a page.')).text).toBe(
    'Pick a page.',
  )
})

it('redacts arbitrary throwables', () => {
  for (const thrown of [
    new TypeError("Cannot read properties of undefined (reading 'nodes')"),
    new Error('GraphQL response missing data'),
    'ECONNREFUSED 127.0.0.1:5432',
  ]) {
    const { text } = toolFailure('get_document', thrown)
    expect(text).toBe(
      'The get_document tool failed unexpectedly. The error was logged on the server. Try again, or take a different approach.',
    )
  }
})

it('tells the model how long a rate-limited backend asked to wait', () => {
  const error = new TokenRequestError('Token exchange', {
    status: 429,
    statusText: 'Too Many Requests',
    oauthError: null,
    retryAfterMs: 30_000,
  })

  expect(toolFailure('find_documents', error)).toEqual({
    text: 'The rblocks backend is rate limiting requests and asked to wait 30 seconds. Try again after that.',
    code: ToolErrorCode.RateLimited,
  })
  expect(
    toolFailure('find_documents', new GraphQLRequestError('x', 429, [])).text,
  ).toContain('asked to wait 5 seconds')
})

it('reports an unreachable or failing backend as unavailable', () => {
  for (const error of [
    new NetworkRequestError('GraphQL request', new TypeError('fetch failed')),
    new GraphQLRequestError('x', 502, []),
    new TokenRequestError('Token exchange', {
      status: 503,
      statusText: 'Service Unavailable',
      oauthError: null,
      retryAfterMs: null,
    }),
    new GraphQLRequestError('x', 503, [], { retryAfterMs: 120_000 }),
  ]) {
    expect(toolFailure('get_document', error).code).toBe(
      ToolErrorCode.Unavailable,
    )
  }
})
