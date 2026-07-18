import type { ReadableStream as NodeReadableStream } from 'node:stream/web'

import { createWriteStream } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export interface TempFile extends AsyncDisposable {
  path: string
}

async function withTempDir(
  extension: string,
  write: (path: string) => Promise<void>,
): Promise<TempFile> {
  const dir = await mkdtemp(join(tmpdir(), 'rblocks-asset-'))
  const path = join(dir, `file.${extension}`)
  try {
    await write(path)
  } catch (error) {
    await rm(dir, { recursive: true, force: true })
    throw error
  }
  return {
    path,
    async [Symbol.asyncDispose]() {
      await rm(dir, { recursive: true, force: true })
    },
  }
}

export function createTempFile(
  bytes: Uint8Array,
  extension: string,
): Promise<TempFile> {
  return withTempDir(extension, (path) => writeFile(path, bytes))
}

export function createTempFileFromStream(
  body: ReadableStream<Uint8Array>,
  extension: string,
): Promise<TempFile> {
  return withTempDir(extension, (path) =>
    pipeline(
      Readable.fromWeb(body as NodeReadableStream<Uint8Array>),
      createWriteStream(path),
    ),
  )
}
