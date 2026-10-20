import { describe, expect, it } from 'vitest'

import {
  type AuthzErrorKind,
  classifyAuthzPgError,
  KNOWN_PG_ERRORS,
} from './codes.js'

describe('classifyAuthzPgError', () => {
  const cases: [
    string | null | undefined,
    string | null | undefined,
    AuthzErrorKind | null,
  ][] = [
    ['28000', 'Permission denied: authentication required', 'unauthenticated'],
    ['28000', null, 'unauthenticated'],
    ['42501', 'permission denied for table document', 'unauthenticated'],
    [
      '42501',
      'permission denied for relation document_tree',
      'unauthenticated',
    ],
    [
      '42501',
      'new row violates row-level security policy for table "document_variant"',
      'forbidden',
    ],
    [
      '42501',
      'Permission denied: content_write permission required',
      'forbidden',
    ],
    ['42501', undefined, 'forbidden'],
    ['23505', 'duplicate key value violates unique constraint', null],
    ['P0001', 'can only live inside folders or at the root', null],
    ['22P02', 'invalid input syntax for type uuid', null],
    [null, 'permission denied for table document', null],
    [undefined, undefined, null],
  ]

  it.each(cases)('classifies (%s, %s) as %s', (sqlstate, message, expected) => {
    expect(classifyAuthzPgError(sqlstate, message)).toBe(expected)
  })
})

it('maps each SQLSTATE match to one code', () => {
  const matches = KNOWN_PG_ERRORS.map(
    ({ sqlstate, constraint, constraintSuffix, messageIncludes }) =>
      [sqlstate, constraint, constraintSuffix, messageIncludes].join('|'),
  )
  expect(matches.filter((match, i) => matches.indexOf(match) !== i)).toEqual([])
})
