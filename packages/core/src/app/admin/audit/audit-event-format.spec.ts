import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { SAMPLE_AUDIT_EVENTS } from '#app/admin/__fixtures__/admin-story-mocks.js'
import { defineCollection } from '#schema/collection.js'

import { isDraftEvent, targetDetailOf } from './audit-event-format.js'

const eventOf = (rowId: string) =>
  SAMPLE_AUDIT_EVENTS.find((event) => event.rowId === rowId)!

const posts = defineCollection({
  name: 'posts',
  label: 'Blog posts',
  titleField: 'title',
  fields: z.object({ title: z.string() }),
})

describe('targetDetailOf', () => {
  it('shows a tree node’s slug path', () => {
    expect(targetDetailOf(eventOf('op-about-published'))).toBe(
      'company/about-us',
    )
  })

  it('names an item’s collection by its label, or its name when unknown', () => {
    const event = eventOf('op-spring-sale-published')
    expect(targetDetailOf(event, { posts })).toBe('Blog posts')
    expect(targetDetailOf(event)).toBe('posts')
  })

  it('shows the affected user’s email, and nothing for other events', () => {
    expect(targetDetailOf(eventOf('audit-role'))).toBe('linus@example.com')
    const settings = SAMPLE_AUDIT_EVENTS.find(
      (event) => event.__typename === 'AuditAuthSettingsEvent',
    )!
    expect(targetDetailOf(settings)).toBeNull()
  })
})

describe('isDraftEvent', () => {
  it('flags tree edits queued in the draft publish', () => {
    const drafts = SAMPLE_AUDIT_EVENTS.filter(isDraftEvent)
    expect(drafts.map((event) => event.summary)).toEqual([{ draft: true }])
  })
})
