import { describe, expect, it } from 'vitest'

import { field } from './fields/index.js'
import { zodIssuesOf } from './issues.js'

describe('zodIssuesOf', () => {
  const schema = field.object({
    title: field.string({ label: 'Title' }),
    count: field.number({ label: 'Count' }),
  })

  it('is empty for a valid value', () => {
    expect(zodIssuesOf(schema, { title: 'Hi', count: 1 })).toEqual([])
  })

  it('lists every issue with its path', () => {
    const issues = zodIssuesOf(schema, { title: 1 })
    expect(issues.map((issue) => issue.path)).toEqual([['title'], ['count']])
    expect(issues.every((issue) => issue.code === 'invalid_type')).toBe(true)
  })
})
