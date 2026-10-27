import { describe, expect, test, vi } from 'vitest'

import { ConflictError } from './conflict.ts'
import {
  formatRows,
  messageOf,
  missingFlagsError,
  parseCliArgs,
  reportError,
  splitList,
  UsageError,
  usageError,
} from './usage.ts'

describe('usage helpers', () => {
  test('parseCliArgs wraps parse failures as usage errors', () => {
    expect(() => parseCliArgs({ args: ['--bogus'], options: {} })).toThrow(
      UsageError,
    )
  })

  test('missingFlagsError names the missing flags', () => {
    expect(missingFlagsError(['--email']).message).toContain('--email')
  })

  test('messageOf and usageError accept non-error values', () => {
    expect(messageOf('plain')).toBe('plain')
    expect(usageError(new Error('boom'))).toBeInstanceOf(UsageError)
    expect(usageError('boom').message).toBe('boom')
  })

  test('formatRows pads every column but the last to its widest entry', () => {
    expect(
      formatRows([
        ['a', 'one'],
        ['bbb', 'two'],
      ]),
    ).toEqual(['  a    one', '  bbb  two'])
    expect(
      formatRows([
        ['a', 'long name', 'x'],
        ['bbb', 'n', 'y'],
      ]),
    ).toEqual(['  a    long name  x', '  bbb  n          y'])
  })

  test('splitList trims and drops empty items', () => {
    expect(splitList(' a, b,,c ')).toEqual(['a', 'b', 'c'])
    expect(splitList()).toEqual([])
  })

  test('reportError maps error kinds to exit codes and prints the usage hint', () => {
    const stderr = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true)
    expect(reportError(new UsageError('bad flag'), 'prog --help')).toBe(2)
    expect(stderr).toHaveBeenLastCalledWith('Run `prog --help` for usage.\n')
    expect(reportError(new ConflictError('exists'), 'prog --help')).toBe(3)
    expect(reportError('boom', 'prog --help')).toBe(1)
    expect(stderr).toHaveBeenLastCalledWith('boom\n')
    stderr.mockRestore()
  })

  test('reportError prefers the hint the usage error carries', () => {
    const stderr = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true)
    reportError(new UsageError('bad flag', 'prog sub --help'), 'prog --help')
    expect(stderr).toHaveBeenLastCalledWith(
      'Run `prog sub --help` for usage.\n',
    )
    stderr.mockRestore()
  })
})
