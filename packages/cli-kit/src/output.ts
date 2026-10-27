interface StatusWriter {
  info: (line: string) => void
  error: (line: string) => void
}

const toStderr = (line: string) => {
  process.stderr.write(`${line}\n`)
}

let writer: StatusWriter = { info: toStderr, error: toStderr }

/** Sends status lines and error reports somewhere else than plain stderr, such as a structured logger. */
export function writeStatusTo(target: StatusWriter) {
  writer = target
}

/** Progress and confirmations go to stderr, so stdout carries data alone. */
export function status(line: string) {
  writer.info(line)
}

export function statusError(line: string) {
  writer.error(line)
}

export function emit(value: string) {
  process.stdout.write(`${value}\n`)
}

export function emitJson(value: unknown) {
  emit(JSON.stringify(value))
}
