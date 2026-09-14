/** Progress and confirmations go to stderr, so stdout carries data alone. */
export function status(line: string) {
  process.stderr.write(`${line}\n`)
}

export function emit(value: string) {
  process.stdout.write(`${value}\n`)
}

export function emitJson(value: unknown) {
  emit(JSON.stringify(value))
}
