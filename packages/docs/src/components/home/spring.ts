interface Motion {
  position: number
  /** Per second. */
  velocity: number
}

/** The higher, the closer it follows; at 10 it has all but arrived after 0.7 seconds. */
const FREQUENCY = 10

const REST = 0.0005

const FIRST_FRAME = 1 / 60

/** Where a critically damped spring is after `seconds`. */
function follow(
  { position, velocity }: Motion,
  target: number,
  seconds: number,
): Motion {
  const distance = position - target
  const drift = (velocity + FREQUENCY * distance) * seconds
  const decay = Math.exp(-FREQUENCY * seconds)
  const remaining = (distance + drift) * decay
  const speed = (velocity - FREQUENCY * drift) * decay
  return Math.abs(remaining) < REST && Math.abs(speed) < REST * FREQUENCY
    ? { position: target, velocity: 0 }
    : { position: target + remaining, velocity: speed }
}

/** Follows a target from frame to frame and eases into it without swinging past it. */
export function createSpring() {
  let motion: Motion | null = null
  let previousTime: number | null = null

  return {
    /** The next step goes straight to its target. */
    reset() {
      motion = null
    },
    /** The position at `time`, in milliseconds; it equals the target once at rest. */
    step(target: number, time: number) {
      const seconds =
        previousTime === null ? FIRST_FRAME : (time - previousTime) / 1000
      motion = motion
        ? follow(motion, target, seconds)
        : { position: target, velocity: 0 }
      previousTime = motion.position === target ? null : time
      return motion.position
    },
  }
}
