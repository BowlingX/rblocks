type LogMethod = (fields: Record<string, unknown>, message: string) => void

export interface Diagnostics {
  debug: LogMethod
  info: LogMethod
  warn: LogMethod
  error: LogMethod
}

const key = Symbol.for('@rblocks/diagnostics')
const shared = globalThis as typeof globalThis & { [key]?: Diagnostics }

export function configureDiagnostics(logger: Diagnostics) {
  shared[key] = logger
}

function emit(
  level: keyof Diagnostics,
  fields: Record<string, unknown>,
  message: string,
) {
  const logger = shared[key]
  if (logger) logger[level](fields, message)
  else if (level !== 'debug') console[level](message, fields)
}

export const diagnostics: Diagnostics = {
  debug: (fields, message) => emit('debug', fields, message),
  info: (fields, message) => emit('info', fields, message),
  warn: (fields, message) => emit('warn', fields, message),
  error: (fields, message) => emit('error', fields, message),
}
