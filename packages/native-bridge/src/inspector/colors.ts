import { formatRgb, parse } from 'culori'

const PROBE = 'rblocks-color-probe'

const SENTINELS = ['rgb(1, 2, 3)', 'rgb(4, 5, 6)'] as const

const RECHECK_DELAY_MS = 100

export interface ColorChanges {
  values: string[]
  colors: (string | null)[]
}

/** `color` as `rgb()` or `rgba()`, clamped to sRGB; null when it is no color. */
export function rgbOf(color: string): string | null {
  const parsed = parse(color)
  return parsed ? formatRgb(parsed) : null
}

/**
 * The colors `values` draw as inside `container`, by default the page's document, as `rgb()` or `rgba()` in order.
 * A value whose color follows its parent's (`currentColor`, `inherit`, an undefined variable, text that is no color)
 * answers null.
 */
export function resolveColors(
  values: readonly string[],
  container: HTMLElement = document.body,
): (string | null)[] {
  const { ownerDocument: document } = container
  const view = document.defaultView!
  const parent = document.createElement(PROBE)
  parent.style.setProperty('display', 'none', 'important')
  const probes = values.map((value) => {
    const probe = document.createElement(PROBE)
    probe.style.setProperty('color', value, 'important')
    return probe
  })
  parent.append(...probes)
  container.append(parent)
  try {
    const [first = [], second = []] = SENTINELS.map((sentinel) => {
      parent.style.setProperty('color', sentinel, 'important')
      return probes.map((probe) => view.getComputedStyle(probe).color)
    })
    return first.map((color, index) =>
      color === second[index] ? rgbOf(color) : null,
    )
  } finally {
    parent.remove()
  }
}

/** Calls `onChange` once the color scheme, a stylesheet, or the classes and styles of `html` and `body` changed. */
function watchStyles(onChange: () => void) {
  const scheme = matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', onChange)
  const observer = new MutationObserver(onChange)
  observer.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  })
  for (const root of [document.documentElement, document.body]) {
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    })
  }
  const loaded = (event: Event) => {
    if (event.target instanceof HTMLLinkElement) onChange()
  }
  document.addEventListener('load', loaded, true)
  return () => {
    scheme.removeEventListener('change', onChange)
    observer.disconnect()
    document.removeEventListener('load', loaded, true)
  }
}

/**
 * Resolves colors and reports the answers that change later: `watch()` checks them again after the color scheme, a
 * stylesheet, or the classes and styles of `html` and `body` changed, and calls `report` with those that differ.
 */
export function createColorWatch(report: (changes: ColorChanges) => void) {
  const answered = new Map<string, string | null>()
  let timer: ReturnType<typeof setTimeout> | undefined

  const recheck = () => {
    timer = undefined
    const values = [...answered.keys()]
    const colors = resolveColors(values)
    const changes: ColorChanges = { values: [], colors: [] }
    values.forEach((value, index) => {
      const color = colors[index] ?? null
      if (answered.get(value) === color) return
      answered.set(value, color)
      changes.values.push(value)
      changes.colors.push(color)
    })
    if (changes.values.length > 0) report(changes)
  }

  const schedule = () => {
    if (answered.size === 0 || timer !== undefined) return
    timer = setTimeout(recheck, RECHECK_DELAY_MS)
  }

  return {
    resolve(values: readonly string[]) {
      const colors = resolveColors(values)
      values.forEach((value, index) =>
        answered.set(value, colors[index] ?? null),
      )
      return colors
    },
    watch() {
      const unwatch = watchStyles(schedule)
      return () => {
        clearTimeout(timer)
        timer = undefined
        unwatch()
      }
    },
  }
}
