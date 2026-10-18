import { logger } from '@rblocks/core/logger'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { guardToolCallback } from './guard.js'
import { jsonResult } from './result.js'

interface ErrorShape {
  isError: boolean
  content: { type: string; text: string }[]
}

let errorLog: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  errorLog = vi.spyOn(logger, 'error').mockImplementation(() => {})
})

afterEach(() => {
  errorLog.mockRestore()
})

describe('guardToolCallback', () => {
  it('redacts a thrown internal error and logs the original', async () => {
    const thrown = new Error('ECONNREFUSED 127.0.0.1:5432')
    const guarded = guardToolCallback('get_document', () => {
      throw thrown
    })

    const result = (await guarded()) as ErrorShape

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).not.toContain('ECONNREFUSED')
    expect(result.content[0]!.text).toContain('get_document')
    expect(errorLog).toHaveBeenCalledWith(
      { err: thrown, tool: 'get_document', component: 'mcp' },
      'Tool failed',
    )
  })

  it('passes successful results and arguments through untouched', async () => {
    const value = jsonResult({ ok: true })
    const seen: unknown[] = []
    const guarded = guardToolCallback(
      'find_documents',
      async (...args: unknown[]) => {
        seen.push(...args)
        return value
      },
    )

    const result = await guarded('a', 'b')

    expect(result).toBe(value)
    expect(seen).toEqual(['a', 'b'])
    expect(errorLog).not.toHaveBeenCalled()
  })
})
