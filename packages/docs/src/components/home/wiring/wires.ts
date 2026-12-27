import {
  CONNECT,
  FIELD_SHOWN,
  FIELD_STARTS,
  FLIP,
  type HeroPart,
  heroParts,
  isHeroField,
  partLines,
  progress,
} from './wiring-steps'

interface Point {
  x: number
  y: number
}

const WIRE_STAGGER = 0.08

/** How many pixels from the top of the pane the wire of a line starts to retract. */
const LINE_LEAVES = 12

const heroSelectors: Record<HeroPart, string> = {
  title: '.hero h2',
  subtitle: '.hero p',
  background: '.hero img',
  actions: '.hero .button',
}

function lineEnd(line: Element): Point {
  const range = document.createRange()
  range.selectNodeContents(line)
  const { right, top, bottom } = range.getBoundingClientRect()
  return { x: right + 8, y: (top + bottom) / 2 }
}

/** The label of a field inside the scene, on this page; null for the slot, which the form does not have. */
function formTarget(frame: HTMLIFrameElement, name: HeroPart): Point | null {
  const label = frame.contentDocument?.querySelector(`label[for$="_${name}"]`)
  if (!label) return null
  const { left, top } = frame.getBoundingClientRect()
  const rect = label.getBoundingClientRect()
  return { x: left + rect.left - 8, y: top + rect.top + rect.height / 2 }
}

function heroTarget(panel: HTMLElement, name: HeroPart): Point | null {
  const element = panel.querySelector(heroSelectors[name])
  if (!element) return null
  const { left, top, height } = element.getBoundingClientRect()
  return name === 'background'
    ? { x: left + 14, y: top + height * 0.2 }
    : { x: left - 10, y: top + height / 2 }
}

/** Keeps to its line up to `turn`, so that it never crosses other code, and curves to its target from there. */
function wirePath(from: Point, to: Point, turn: number) {
  const start = Math.max(from.x, turn)
  const middle = (start + to.x) / 2
  return `M${from.x} ${from.y}H${start}C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`
}

interface Ends {
  from: Point
  to: Point
}

interface Wire {
  drawn: number
  /** Null while one of its ends is not on the page. */
  measure: () => Ends | null
}

function between(line: Element | undefined, to: Point | null): Ends | null {
  return line && to ? { from: lineEnd(line), to } : null
}

/** A wire retracts while its line leaves the pane at the top. */
function drawWire(group: SVGGElement, { drawn, measure }: Wire, pane: DOMRect) {
  const ends = drawn > 0 ? measure() : null
  if (!ends) {
    group.style.setProperty('--drawn', '0')
    return
  }
  const { from, to } = ends
  const visible = progress(from.y, pane.top, LINE_LEAVES)
  group.style.setProperty('--drawn', (drawn * visible).toFixed(3))
  for (const stroke of group.querySelectorAll('path')) {
    stroke.setAttribute('d', wirePath(from, to, pane.right))
  }
  group.style.setProperty('--end', `${to.x}px ${to.y}px`)
}

function drawnToForm(position: number, name: HeroPart) {
  return isHeroField(name)
    ? progress(position, FIELD_STARTS[name] + FIELD_SHOWN, 0.1)
    : 0
}

interface WiredElements {
  panel: HTMLElement
  /** The box that the lines scroll in. */
  pane: Element
  frame: HTMLIFrameElement
  svg: SVGSVGElement
  lines: readonly HTMLElement[]
}

/** Draws the wires at a position: from the schema to the form first, and from the component to the page once the card has flipped. */
export function connectFields({
  panel,
  pane,
  frame,
  svg,
  lines,
}: WiredElements) {
  const texts = lines.map((line) => line.textContent)
  const wires = [...svg.querySelectorAll('g')].map((group, index) => {
    const name = heroParts[index]!
    const { schema, component } = partLines(texts, name)
    const toForm = (position: number): Wire => ({
      drawn: drawnToForm(position, name),
      measure: () => between(lines[schema], formTarget(frame, name)),
    })
    const toHero = (position: number): Wire => ({
      drawn: progress(position, CONNECT + index * WIRE_STAGGER, 0.15),
      measure: () => between(lines[component], heroTarget(panel, name)),
    })
    return { group, toForm, toHero }
  })

  return (position: number) => {
    if (!svg.checkVisibility()) return
    const { left, top } = svg.getBoundingClientRect()
    const paneRect = pane.getBoundingClientRect()
    svg.style.setProperty('--origin', `${-left}px ${-top}px`)
    for (const { group, toForm, toHero } of wires) {
      const wire = position < FLIP ? toForm(position) : toHero(position)
      drawWire(group, wire, paneRect)
    }
  }
}
