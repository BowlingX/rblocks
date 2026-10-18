import type { Span } from '@opentelemetry/api'

const key = Symbol.for('@rblocks/input-capture')
const shared = globalThis as typeof globalThis & { [key]?: boolean }
const SENSITIVE =
  /password|passwd|secret|token|authorization|cookie|credential|api[-_]?key|private[-_]?key/iu
const MAX_BYTES = 4096
const TOO_LARGE = Symbol('input-too-large')
interface CaptureState {
  seen: WeakSet<object>
  remaining: number
}
const encoder = new TextEncoder()

export function configureInputCapture(enabled: boolean) {
  shared[key] = enabled
}

function scalar(value: unknown) {
  if (typeof value === 'string') return value.slice(0, 512)
  if (value === null || typeof value === 'number' || typeof value === 'boolean')
    return value
  return String(value)
}

function sanitize(value: unknown, depth: number, state: CaptureState): unknown {
  if (--state.remaining < 0) throw TOO_LARGE
  if (value === null || typeof value !== 'object') return scalar(value)
  if (state.seen.has(value)) return '[Circular]'
  if (depth >= 5) return '[Truncated]'
  state.seen.add(value)
  if (Array.isArray(value))
    return value.slice(0, 20).map((item) => sanitize(item, depth + 1, state))
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 40)
      .map(([name, item]) => [
        name,
        SENSITIVE.test(name) ? '[Redacted]' : sanitize(item, depth + 1, state),
      ]),
  )
}

export function captureInput<T>(
  span: Span,
  name: string,
  input: T,
  serialize?: (input: T) => unknown,
) {
  if (!shared[key] || !span.isRecording()) return
  try {
    const value = JSON.stringify(
      sanitize(serialize ? serialize(input) : input, 0, {
        seen: new WeakSet(),
        remaining: 256,
      }),
    )
    if (encoder.encode(value).byteLength <= MAX_BYTES)
      span.setAttribute(name, value)
    else throw TOO_LARGE
  } catch (error) {
    span.setAttribute(
      name,
      error === TOO_LARGE
        ? '[Truncated: input exceeds capture limits]'
        : '[Unserializable]',
    )
    if (error === TOO_LARGE) span.setAttribute(`${name}.truncated`, true)
  }
}
