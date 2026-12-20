import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import { renderEnv, upsertEnv } from './env-file.ts'

describe('renderEnv', () => {
  test('replaces existing keys, uncomments placeholders and appends the rest', () => {
    const template = 'A=1\n# B=\nC=keep\n'
    expect(renderEnv(template, { A: 'x', B: 'y', D: 'z' })).toBe(
      'A=x\nB=y\nC=keep\nD=z\n',
    )
  })

  test('sets the active line, not a commented-out copy above it', () => {
    expect(renderEnv('# A=1\nA=2\n# A=3\n', { A: 'x' })).toBe(
      '# A=1\nA=x\n# A=3\n',
    )
    expect(renderEnv('# A=1\n# A=2\n', { A: 'x' })).toBe('A=x\n# A=2\n')
  })

  test('sets every active line, because the last one wins', () => {
    expect(renderEnv('A=1\nA=2\n', { A: 'x' })).toBe('A=x\nA=x\n')
  })

  test('upsertEnv rewrites the file in place', () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'env-')), '.env')
    writeFileSync(file, 'A=1\n')
    upsertEnv(file, { A: '2', B: '3' })
    expect(readFileSync(file, 'utf8')).toBe('A=2\nB=3\n')
  })
})
