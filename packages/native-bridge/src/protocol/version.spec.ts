import { expect, it } from 'vitest'

import {
  CAPABILITIES,
  capabilitiesSchema,
  outdatedSide,
  PROTOCOL_VERSION,
  protocolVersionSchema,
} from './version.js'

it('is a valid version', () => {
  expect(protocolVersionSchema.parse(PROTOCOL_VERSION)).toEqual(
    PROTOCOL_VERSION,
  )
})

it.each([
  [{ major: 1, minor: 0 }, { major: 1, minor: 7 }, null],
  [{ major: 1, minor: 4 }, { major: 2, minor: 0 }, 'page'],
  [{ major: 3, minor: 0 }, { major: 2, minor: 9 }, 'native'],
] as const)('outdatedSide(%o, %o) is %s', (page, native, side) => {
  expect(outdatedSide(page, native)).toBe(side)
})

it('accepts capabilities it does not know', () => {
  expect(capabilitiesSchema.parse([...CAPABILITIES, 'comments'])).toContain(
    'comments',
  )
})
