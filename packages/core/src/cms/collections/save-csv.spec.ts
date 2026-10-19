import { Blob as NodeBlob } from 'node:buffer'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { bufferCsv, CsvTooLargeError, saveCsv } from './save-csv.js'

async function* chunks(...parts: string[]) {
  yield* parts
}

async function* failing() {
  yield 'a'
  throw new Error('offline')
}

function pickedFile() {
  const file = {
    write: vi.fn(),
    close: vi.fn(),
    abort: vi.fn(),
  }
  const picker = vi.fn(async () => ({
    createWritable: async () => new WritableStream<string>(file),
  }))
  vi.stubGlobal('showSaveFilePicker', picker)
  return { file, picker }
}

describe('saveCsv', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('streams the chunks into the picked file and closes it', async () => {
    const { file, picker } = pickedFile()
    await saveCsv(chunks('a', 'b'), 'posts.csv')
    expect(picker).toHaveBeenCalledWith(
      expect.objectContaining({ suggestedName: 'posts.csv' }),
    )
    expect(file.write.mock.calls.map(([chunk]) => chunk)).toEqual(['ab'])
    expect(file.close).toHaveBeenCalled()
  })

  it('aborts the picked file when the export fails', async () => {
    const { file } = pickedFile()
    await expect(saveCsv(failing(), 'posts.csv')).rejects.toThrow('offline')
    expect(file.abort).toHaveBeenCalledWith(new Error('offline'))
    expect(file.close).not.toHaveBeenCalled()
  })

  it('ends quietly when the picker is cancelled', async () => {
    vi.stubGlobal(
      'showSaveFilePicker',
      vi.fn(async () => {
        throw new DOMException('cancelled', 'AbortError')
      }),
    )
    await expect(saveCsv(failing(), 'posts.csv')).resolves.toBeUndefined()
  })

  it('downloads the file when the browser refuses the picker', async () => {
    vi.stubGlobal(
      'showSaveFilePicker',
      vi.fn(async () => {
        throw new DOMException('cross-origin frame', 'SecurityError')
      }),
    )
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: () => 'blob:posts',
        revokeObjectURL: vi.fn(),
      }),
    )
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    await saveCsv(chunks('a'), 'posts.csv')
    expect(click).toHaveBeenCalled()
  })
})

describe('bufferCsv', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('folds chunks into one Blob', async () => {
    vi.stubGlobal('Blob', NodeBlob)
    const blob = await bufferCsv(chunks('ab', 'cd', 'e'), { foldChars: 2 })
    expect(await blob.text()).toBe('abcde')
  })

  it('stops above the cap', async () => {
    await expect(
      bufferCsv(chunks('ab', 'cd'), { maxChars: 3 }),
    ).rejects.toBeInstanceOf(CsvTooLargeError)
  })
})
