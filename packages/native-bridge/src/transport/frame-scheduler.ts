import type { Catalog, EventType, PageMessages, PayloadInput } from '#protocol'

type Emit<C extends Catalog> = <T extends EventType<C>>(
  type: T,
  payload: PayloadInput<C, T>,
) => void | Promise<unknown>

export interface FrameSchedulerOptions<C extends Catalog> {
  /** Sends a measured payload that differs from the last one sent for its type, e.g. a client's `emit`. */
  send: Emit<C>
  /** Takes a send that threw or rejected; the channel then sends again on its next report. */
  onError: (error: unknown) => void
  /** Defaults to `requestAnimationFrame`. */
  requestFrame?: (callback: () => void) => number
  /** Defaults to `cancelAnimationFrame`. */
  cancelFrame?: (handle: number) => void
}

/** The reporter of one event type. */
export interface FrameChannel {
  /** Measures and reports on the next frame. */
  invalidate(): void
  dispose(): void
}

export interface FrameScheduler<C extends Catalog> {
  /** Registers the reporter of `type`, which reports its first measure on the next frame unless it equals `sent`, what another message told already. */
  channel<T extends EventType<C>>(
    type: T,
    measure: () => PayloadInput<C, T>,
    sent?: PayloadInput<C, T>,
  ): FrameChannel
  /** Reports the invalidated channels now instead of on the next frame. */
  flush(): void
  /** Reports every channel on the next frame, even unchanged, e.g. after the other side reloaded. */
  resend(): void
  dispose(): void
}

interface Sink {
  send: (type: string, payload: unknown) => unknown
  onError: (error: unknown) => void
}

interface Channel {
  readonly type: string
  readonly measure: () => unknown
  dirty: boolean
  sent: string | undefined
}

async function deliver(
  entry: Channel,
  json: string,
  payload: unknown,
  sink: Sink,
) {
  try {
    await sink.send(entry.type, payload)
  } catch (error) {
    if (entry.sent === json) entry.sent = undefined
    sink.onError(error)
  }
}

function report(entry: Channel, sink: Sink) {
  entry.dirty = false
  const payload = entry.measure()
  const json = JSON.stringify(payload)
  if (json === entry.sent) return
  entry.sent = json
  void deliver(entry, json, payload, sink)
}

function reportDirty(channels: Iterable<Channel>, sink: Sink) {
  const errors: unknown[] = []
  for (const entry of channels) {
    if (!entry.dirty) continue
    try {
      report(entry, sink)
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length > 0) throw errors[0]
}

function frameRequest(
  requestFrame: (callback: () => void) => number,
  cancelFrame: (handle: number) => void,
  onFrame: () => void,
) {
  let handle: number | null = null
  return {
    schedule() {
      handle ??= requestFrame(() => {
        handle = null
        onFrame()
      })
    },
    cancel() {
      if (handle !== null) cancelFrame(handle)
      handle = null
    },
  }
}

function openChannel(
  channels: Map<string, Channel>,
  entry: Channel,
  schedule: () => void,
): FrameChannel {
  if (channels.has(entry.type)) {
    throw new Error(`A frame channel for ${entry.type} exists already`)
  }
  channels.set(entry.type, entry)
  schedule()
  const live = () => channels.get(entry.type) === entry
  return {
    invalidate() {
      if (!live()) return
      entry.dirty = true
      schedule()
    },
    dispose() {
      if (!live()) return
      channels.delete(entry.type)
      entry.sent = undefined
    },
  }
}

function forgetSent(channels: Iterable<Channel>, dirty: boolean) {
  for (const entry of channels) {
    entry.dirty = dirty
    entry.sent = undefined
  }
}

/**
 * Coalesces reports into one per animation frame: each channel measures at
 * most once per frame after an invalidation and sends only when its payload
 * changed. A throwing measure does not stop the other channels; the first
 * error is rethrown after all ran.
 */
export function createFrameScheduler<C extends Catalog = PageMessages>({
  send,
  onError,
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (handle) => cancelAnimationFrame(handle),
}: FrameSchedulerOptions<C>): FrameScheduler<C> {
  const channels = new Map<string, Channel>()
  const sink: Sink = { send: send as Sink['send'], onError }
  const run = () => reportDirty(channels.values(), sink)
  const frame = frameRequest(requestFrame, cancelFrame, run)
  return {
    channel: (type, measure, sent) =>
      openChannel(
        channels,
        {
          type,
          measure,
          dirty: true,
          sent: sent === undefined ? undefined : JSON.stringify(sent),
        },
        frame.schedule,
      ),
    flush() {
      frame.cancel()
      run()
    },
    resend() {
      forgetSent(channels.values(), true)
      frame.schedule()
    },
    dispose() {
      frame.cancel()
      forgetSent(channels.values(), false)
      channels.clear()
    },
  }
}
