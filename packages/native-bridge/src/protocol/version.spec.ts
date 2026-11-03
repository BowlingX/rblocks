import { expect, it } from 'vitest'

import {
  CAPABILITIES,
  capabilitiesSchema,
  knowsMinor,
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

const { major } = PROTOCOL_VERSION

it.each([
  [{ major, minor: 1 }, 1, true],
  [{ major, minor: 4 }, 1, true],
  [{ major, minor: 0 }, 1, false],
  [{ major: major + 1, minor: 1 }, 1, false],
] as const)('knowsMinor(%o, %d) is %s', (version, minor, knows) => {
  expect(knowsMinor(version, minor)).toBe(knows)
})

it('accepts capabilities it does not know', () => {
  expect(capabilitiesSchema.parse([...CAPABILITIES, 'comments'])).toContain(
    'comments',
  )
})
