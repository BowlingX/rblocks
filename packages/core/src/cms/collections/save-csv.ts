const CSV_TYPE = 'text/csv;charset=utf-8'

const MB = 1024 * 1024

const FOLD_CHARS = 8 * MB

const WRITE_CHARS = MB

/** The export size, in million characters, a browser without file system access buffers at most. */
export const MAX_BUFFERED_MB = 256

const MAX_BUFFERED_CHARS = MAX_BUFFERED_MB * MB

interface SaveFilePickerWindow {
  showSaveFilePicker(options: {
    suggestedName: string
    types: { description: string; accept: Record<string, string[]> }[]
  }): Promise<{ createWritable(): Promise<WritableStream<string>> }>
}

/** An export over `MAX_BUFFERED_MB` in a browser that can only download it as one buffered file. */
export class CsvTooLargeError extends Error {
  constructor() {
    super(`The export exceeds ${MAX_BUFFERED_MB} million characters`)
    this.name = 'CsvTooLargeError'
  }
}

const hasSavePicker = (
  target: Window,
): target is Window & SaveFilePickerWindow => 'showSaveFilePicker' in target

async function nextWrite(
  iterator: AsyncIterator<string>,
  text = '',
): Promise<{ text: string; done: boolean }> {
  if (text.length >= WRITE_CHARS) return { text, done: false }
  const next = await iterator.next()
  return next.done
    ? { text, done: true }
    : nextWrite(iterator, text + next.value)
}

function streamOf(chunks: AsyncIterable<string>) {
  const iterator = chunks[Symbol.asyncIterator]()
  return new ReadableStream<string>({
    async pull(controller) {
      const { text, done } = await nextWrite(iterator)
      if (text) controller.enqueue(text)
      if (done) controller.close()
    },
    async cancel(reason) {
      await iterator.return?.(reason)
    },
  })
}

/** Collects `chunks` into one Blob, folding the strings into it every `foldChars` so at most one buffer stays on the heap. */
export async function bufferCsv(
  chunks: AsyncIterable<string>,
  { foldChars = FOLD_CHARS, maxChars = MAX_BUFFERED_CHARS } = {},
) {
  let blob = new Blob([], { type: CSV_TYPE })
  let pending: string[] = []
  let pendingChars = 0
  let total = 0
  for await (const chunk of chunks) {
    total += chunk.length
    if (total > maxChars) throw new CsvTooLargeError()
    pending.push(chunk)
    pendingChars += chunk.length
    if (pendingChars >= foldChars) {
      blob = new Blob([blob, ...pending], { type: CSV_TYPE })
      pending = []
      pendingChars = 0
    }
  }
  return new Blob([blob, ...pending], { type: CSV_TYPE })
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}

/** Null when the user cancels; `download` when the browser refuses the picker, e.g. without user activation or in a cross-origin frame. */
async function pickFile(filename: string) {
  if (!hasSavePicker(window)) return 'download'
  try {
    return await window.showSaveFilePicker({
      suggestedName: filename,
      types: [{ description: 'CSV', accept: { 'text/csv': ['.csv'] } }],
    })
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError'
      ? null
      : 'download'
  }
}

/** Streams CSV `chunks` into a file the user picks where the browser can, else downloads them up to `MAX_BUFFERED_MB`. Call it before any await of a click handler; a cancelled picker resolves quietly. */
export async function saveCsv(chunks: AsyncIterable<string>, filename: string) {
  const file = await pickFile(filename)
  if (file === 'download') download(await bufferCsv(chunks), filename)
  else if (file) await streamOf(chunks).pipeTo(await file.createWritable())
}
