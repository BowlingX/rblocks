import { escapeRegExp } from 'es-toolkit'

const DELIMITERS = [',', ';', '\t'] as const

export type CsvDelimiter = (typeof DELIMITERS)[number]

export type CsvSource =
  | AsyncIterable<string | Uint8Array>
  | ReadableStream<string | Uint8Array>

async function* chunksOf(source: CsvSource) {
  if (!('getReader' in source)) {
    yield* source
    return
  }
  const reader = source.getReader()
  try {
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop
      const { done, value } = await reader.read()
      if (done) return
      yield value
    }
  } finally {
    reader.releaseLock()
  }
}

function detectDelimiter(text: string): CsvDelimiter {
  const header = text.slice(0, text.search(/\r?\n|$/u))
  const counts = DELIMITERS.map((d) => header.split(d).length)
  return DELIMITERS[counts.indexOf(Math.max(...counts))] ?? ','
}

function recordBoundaries() {
  let quoted = false
  let scanned = 0
  return {
    end(text: string) {
      let end = -1
      for (; scanned < text.length; scanned++) {
        if (text[scanned] === '"') quoted = !quoted
        else if (text[scanned] === '\n' && !quoted) end = scanned
      }
      return end
    },
    consumed(length: number) {
      scanned -= length
    },
  }
}

function cellPattern(delimiter: CsvDelimiter) {
  const d = escapeRegExp(delimiter)
  return new RegExp(
    `(?:"((?:[^"]|"")*)"|([^"${d}\\r\\n]*))(${d}|\\r?\\n|$)`,
    'gu',
  )
}

function* recordsOf(text: string, delimiter: CsvDelimiter) {
  let row: string[] = []
  for (const [, quoted, plain = '', end] of text.matchAll(
    cellPattern(delimiter),
  )) {
    row.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (end === delimiter) continue
    if (row.some((cell) => cell !== '')) yield row
    row = []
    if (!end) return
  }
}

/**
 * The records that end in `text` and the unfinished rest, which goes before the next part of the file; with `last`
 * the rest is read too. The delimiter is found in the first record unless given; undefined while no record ended.
 */
export function csvRecords(
  text: string,
  { delimiter, last = false }: { delimiter?: CsvDelimiter; last?: boolean },
) {
  const end = last ? text.length : recordBoundaries().end(text) + 1
  const found = delimiter ?? (end > 0 ? detectDelimiter(text) : undefined)
  return {
    records: found ? [...recordsOf(text.slice(0, end), found)] : [],
    rest: text.slice(end),
    delimiter: found,
  }
}

/** Splits streamed RFC 4180 CSV into rows of cells, buffering only the unfinished record. */
export function csvRows(options: { delimiter?: CsvDelimiter } = {}) {
  return async function* rows(source: CsvSource) {
    const decoder = new TextDecoder()
    const boundaries = recordBoundaries()
    let delimiter = options.delimiter
    let buffer = ''
    for await (const chunk of chunksOf(source)) {
      buffer +=
        typeof chunk === 'string'
          ? chunk
          : decoder.decode(chunk, { stream: true })
      const end = boundaries.end(buffer)
      if (end < 0) continue
      delimiter ??= detectDelimiter(buffer)
      yield* recordsOf(buffer.slice(0, end + 1), delimiter)
      buffer = buffer.slice(end + 1)
      boundaries.consumed(end + 1)
    }
    buffer += decoder.decode()
    yield* recordsOf(buffer, delimiter ?? detectDelimiter(buffer))
  }
}
