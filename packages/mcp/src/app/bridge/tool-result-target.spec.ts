import { describe, expect, it } from 'vitest'

import {
  routeForTarget,
  targetOfToolResult,
  textOfToolResult,
} from './tool-result-target.js'

describe('targetOfToolResult', () => {
  it('parses a render target and routes by kind', () => {
    const target = targetOfToolResult({
      structuredContent: {
        kind: 'node',
        name: 'Hero',
        snapshot: {
          kind: 'document',
          documentId: 'd',
          variantId: 'v',
          at: null,
          nodeId: 'n',
        },
      },
    })
    expect(target?.name).toBe('Hero')
    expect(routeForTarget(target!)).toBe('/node')
  })

  it('ignores results of other tools', () => {
    expect(
      targetOfToolResult({ structuredContent: { results: [] } }),
    ).toBeNull()
    expect(targetOfToolResult(null)).toBeNull()
  })
})

describe('textOfToolResult', () => {
  it('reads the first text block of a failed call', () => {
    expect(
      textOfToolResult({
        isError: true,
        content: [{ type: 'text', text: 'No page tree row "x".' }],
      }),
    ).toBe('No page tree row "x".')
    expect(textOfToolResult({ content: [] })).toBeNull()
  })
})
