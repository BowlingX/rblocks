import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
} from '@rblocks/core/auth-actions'
import { GraphQLRequestError } from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'
import { describe, expect, it } from 'vitest'

import { CollabSessionError } from '../collab/open-room.js'
import {
  toolFailureText,
  UNAUTHENTICATED_TOOL_MESSAGE,
} from './failure-text.js'
import { ToolError } from './tool-error.js'

const SCHEMA_LEAK =
  'Cannot query field "findDocuments" on type "Query". Did you mean "documents"?'

const SLUG_CONFLICT_MESSAGE =
  'A document with this slug already exists at this level.'

describe('toolFailureText', () => {
  it('redacts GraphQL errors without a known code, naming the tool instead', () => {
    const text = toolFailureText(
      'find_documents',
      new GraphQLRequestError(`GraphQL errors: ${SCHEMA_LEAK}`, 200, [
        { message: SCHEMA_LEAK, code: null },
      ]),
    )

    expect(text).not.toContain('Cannot query field')
    expect(text).toContain('find_documents')
  })

  it('forwards backend-masked messages for known error codes', () => {
    const error = new GraphQLRequestError('GraphQL errors: …', 200, [
      { message: SLUG_CONFLICT_MESSAGE, code: ErrorCode.SlugConflict },
    ])

    expect(toolFailureText('create_document', error)).toBe(
      SLUG_CONFLICT_MESSAGE,
    )
  })

  it('forwards only the known entries when unknown ones ride along', () => {
    const error = new GraphQLRequestError('GraphQL errors: …', 200, [
      { message: SLUG_CONFLICT_MESSAGE, code: ErrorCode.SlugConflict },
      { message: SCHEMA_LEAK, code: null },
    ])

    const text = toolFailureText('create_document', error)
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
      expect(toolFailureText('find_documents', error)).toBe(
        UNAUTHENTICATED_TOOL_MESSAGE,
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
      expect(toolFailureText('edit_document', error)).toBe(FORBIDDEN_MESSAGE)
    }
  })

  it('forwards intentional errors verbatim', () => {
    expect(
      toolFailureText(
        'edit_document',
        new CollabSessionError('Timed out joining the document room'),
      ),
    ).toBe('Timed out joining the document room')
    expect(
      toolFailureText('edit_document', new ToolError('Pick a page.')),
    ).toBe('Pick a page.')
  })

  it('redacts arbitrary throwables', () => {
    for (const thrown of [
      new TypeError("Cannot read properties of undefined (reading 'nodes')"),
      new Error('GraphQL response missing data'),
      'ECONNREFUSED 127.0.0.1:5432',
    ]) {
      const text = toolFailureText('get_document', thrown)
      expect(text).toBe(
        'The get_document tool failed unexpectedly. The error was logged on the server. Try again, or take a different approach.',
      )
    }
  })
})
