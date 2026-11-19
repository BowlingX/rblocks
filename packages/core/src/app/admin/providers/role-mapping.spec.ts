import { describe, expect, it } from 'vitest'

import {
  EMPTY_MAPPING,
  roleMappingFromJson,
  roleMappingToJson,
} from './role-mapping.js'

describe('roleMappingFromJson', () => {
  it('starts empty without a stored mapping', () => {
    expect(roleMappingFromJson(null)).toBe(EMPTY_MAPPING)
    expect(roleMappingFromJson('groups')).toBe(EMPTY_MAPPING)
  })

  it('turns the map into rules', () => {
    expect(
      roleMappingFromJson({
        claim: 'groups',
        map: { 'cms-admins': 'admin', editors: 'publisher' },
        default: 'user',
      }),
    ).toEqual({
      claim: 'groups',
      rules: [
        { value: 'cms-admins', role: 'admin' },
        { value: 'editors', role: 'publisher' },
      ],
      default: 'user',
    })
  })
})

describe('roleMappingToJson', () => {
  it('is null without a claim or without rules and a default', () => {
    expect(roleMappingToJson()).toBeNull()
    expect(
      roleMappingToJson({
        claim: ' ',
        rules: [{ value: 'cms-admins', role: 'admin' }],
        default: undefined,
      }),
    ).toBeNull()
    expect(
      roleMappingToJson({
        claim: 'groups',
        rules: [{ value: ' ', role: 'admin' }],
        default: undefined,
      }),
    ).toBeNull()
  })

  it('trims the claim and rule values and drops blank rules', () => {
    expect(
      roleMappingToJson({
        claim: ' groups ',
        rules: [
          { value: ' cms-admins ', role: 'admin' },
          { value: '', role: 'publisher' },
        ],
        default: undefined,
      }),
    ).toEqual({ claim: 'groups', map: { 'cms-admins': 'admin' } })
  })

  it('keeps a default role without rules', () => {
    expect(
      roleMappingToJson({ claim: 'groups', rules: undefined, default: 'user' }),
    ).toEqual({ claim: 'groups', map: {}, default: 'user' })
  })

  it('round-trips a stored mapping', () => {
    const stored = {
      claim: 'groups',
      map: { 'cms-admins': 'admin' as const },
      default: 'user' as const,
    }
    expect(roleMappingToJson(roleMappingFromJson(stored))).toEqual(stored)
  })
})
