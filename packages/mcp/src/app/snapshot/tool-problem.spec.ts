import { describe, expect, it } from 'vitest'

import { errorResult } from '#tools/result.js'
import { TOOL_ERROR_META, ToolErrorCode } from '#tools/tool-error.js'

import { messages } from '../app.lang.js'
import { problemOfToolResult } from './tool-problem.js'

const text = 'Nothing is published for this document.'

/** Only an unknown code needs a hand-built envelope; the rest use the server's own builder. */
const unknownCode = {
  isError: true,
  content: [{ type: 'text' as const, text }],
  _meta: { [TOOL_ERROR_META]: 'XYZ' },
}

describe('problemOfToolResult', () => {
  it('translates a coded failure', () => {
    expect(
      problemOfToolResult(errorResult(text, ToolErrorCode.NothingPublished)),
    ).toBe(messages.nothingPublished)
  })

  it('falls back to the server text when the code is missing or unknown', () => {
    expect(problemOfToolResult(errorResult(text))).toBe(text)
    expect(problemOfToolResult(unknownCode)).toBe(text)
  })

  it('explains an empty result rather than showing nothing', () => {
    expect(problemOfToolResult({ isError: true })).toBe(messages.unreadable)
  })
})

describe('the /failed route state', () => {
  it('resolves a host-forwarded result through the same path', () => {
    expect(
      problemOfToolResult(errorResult(text, ToolErrorCode.RowIsFolder)),
    ).toBe(messages.rowIsFolder)
  })

  it('survives a route entered without state', () => {
    expect(problemOfToolResult(null)).toBe(messages.unreadable)
  })
})
