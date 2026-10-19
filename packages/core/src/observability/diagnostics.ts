type LogMethod = (fields: Record<string, unknown>, message: string) => void

export interface Diagnostics {
  warn: LogMethod
  error: LogMethod
}

const key = Symbol.for('@rblocks/diagnostics')
const shared = globalThis as typeof globalThis & { [key]?: Diagnostics }

export function configureDiagnostics(logger: Diagnostics) {
  shared[key] = logger
}

const emit =
  (level: keyof Diagnostics): LogMethod =>
  (fields, message) => {
    const logger = shared[key]
    if (logger) logger[level](fields, message)
    else console[level](message, fields)
  }

export const diagnostics: Diagnostics = {
  warn: emit('warn'),
  error: emit('error'),
}
