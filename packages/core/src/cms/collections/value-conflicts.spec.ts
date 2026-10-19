import { CombinedGraphQLErrors } from '@apollo/client'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { restoreOutcome } from './use-item-restore.js'
import { type ValueConflict, wantedValue } from './value-conflicts.js'

const valueTaken = (...conflicts: ValueConflict[]) =>
  new CombinedGraphQLErrors({
    errors: [
      {
        message: 'taken',
        extensions: { code: 'COLLECTION_VALUE_TAKEN', detail: conflicts },
      },
    ],
  })

const conflict = (itemId: string, field: string, value: string) => ({
  itemId,
  field,
  value,
  ref: false,
  holderId: 'h',
  holderTitle: 'Other',
})

describe('restoreOutcome', () => {
  it('asks for new values only when the conflicts are the restored item’s own', () => {
    expect(
      restoreOutcome(valueTaken(conflict('a', 'slug', 'x')), 'a').kind,
    ).toBe('conflicts')
    expect(
      restoreOutcome(valueTaken(conflict('a1', 'slug', 'x')), 'a').kind,
    ).toBe('failed')
  })
})

describe('wantedValue', () => {
  const topics = defineCollection({
    name: 'topics',
    titleField: 'title',
    parentField: 'parent',
    slugField: 'slug',
    fields: z.object({
      title: field.string(),
      slug: field.string(),
      code: field.string(),
      parent: reference('topics', { index: true }),
    }),
  })

  it('takes the last segment of a taken slug path', () => {
    expect(wantedValue(topics, conflict('a', 'slug', 'travel/islands'))).toBe(
      'islands',
    )
    expect(wantedValue(topics, conflict('a', 'code', 'a/b'))).toBe('a/b')
  })
})
