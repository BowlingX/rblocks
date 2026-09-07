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

  test('upsertEnv rewrites the file in place', () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'env-')), '.env')
    writeFileSync(file, 'A=1\n')
    upsertEnv(file, { A: '2', B: '3' })
    expect(readFileSync(file, 'utf8')).toBe('A=2\nB=3\n')
  })
})
