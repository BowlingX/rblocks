import { expect, test } from 'vitest'

import { status, writeStatusTo } from './output.ts'
import { reportError, UsageError } from './usage.ts'

test('status lines and error reports go to the writer they were redirected to', () => {
  const lines: string[] = []
  writeStatusTo({
    info: (line) => lines.push(`info: ${line}`),
    error: (line) => lines.push(`error: ${line}`),
  })

  status('Created admin')
  reportError(new UsageError('Missing --email'), 'prog --help')

  expect(lines).toEqual([
    'info: Created admin',
    'error: Missing --email',
    'error: Run `prog --help` for usage.',
  ])
})
