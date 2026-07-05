import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface TempFile extends AsyncDisposable {
  path: string
}

export async function createTempFile(
  bytes: Uint8Array,
  extension: string,
): Promise<TempFile> {
  const dir = await mkdtemp(join(tmpdir(), 'rblocks-asset-'))
  const path = join(dir, `file.${extension}`)
  try {
    await writeFile(path, bytes)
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
