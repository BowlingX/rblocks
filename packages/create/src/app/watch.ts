interface WatchOptions {
  stalledMs: number
  giveUpMs: number
  onStalled: (seconds: number) => void
  onGiveUp: () => void
}

/** Notices when a running step has gone quiet. */
export function watchSilence(options: WatchOptions) {
  const { stalledMs, giveUpMs, onStalled, onGiveUp } = options
  let timers: NodeJS.Timeout[] = []
  const stop = () => {
    for (const timer of timers) clearTimeout(timer)
  }
  const heard = () => {
    stop()
    timers = [
      setTimeout(() => onStalled(stalledMs / 1000), stalledMs),
      setTimeout(onGiveUp, giveUpMs),
    ]
  }
  heard()
  return { heard, stop }
}
