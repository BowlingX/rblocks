'use client'

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'

import Link from 'next/link'

import { EmbeddedScene } from '../../scene/embedded-scene'
import { writeScenePosition } from '../../scene/scene-frame'
import { useScrolledScreens } from '../use-scrolled-screens'
import { connectFields } from './wires'
import {
  COMPLETE,
  COMPONENT,
  CONNECT,
  FLIP,
  TYPES,
  WIDEN,
  WIRING_END,
  heroParts,
  lineStarts,
  progress,
  settledPosition,
} from './wiring-steps'
import styles from './wiring-story.module.css'

const trackStyle = { '--screens': WIRING_END } as CSSProperties

/** Each element gets its own numbers: a property on the panel would restyle every token of the snippet in each frame. */
function writeNumber(element: HTMLElement, name: string, value: number) {
  const text = value.toFixed(4)
  if (element.style.getPropertyValue(name) !== text)
    element.style.setProperty(name, text)
}

function writeCard(card: HTMLElement, position: number) {
  writeNumber(card, '--flip', progress(position, FLIP, CONNECT - FLIP))
  writeNumber(card, '--wide', progress(position, WIDEN, COMPLETE - WIDEN))
}

/** Shows the lines of the snippet, and the type below them, as far as they are written at a position. */
function connectLines(code: HTMLElement, lines: readonly HTMLElement[]) {
  const starts = lineStarts(lines.map((line) => line.textContent))
  const type = code.querySelector<HTMLElement>('.twoslash-query-line')!

  return (position: number) => {
    for (const [index, start] of starts.entries()) {
      if (start !== null)
        writeNumber(lines[index]!, '--shown', progress(position, start, 0.12))
    }
    const opened = progress(position, TYPES + 0.1, 0.12)
    const closed = progress(position, COMPONENT, 0.15)
    writeNumber(type, '--open', opened - closed)
  }
}

/** Calls `onRender` when the scene in `frame` has added or removed something. */
function observeScene(frame: HTMLIFrameElement, onRender: () => void) {
  const observer = new MutationObserver(onRender)
  const controller = new AbortController()
  const observe = () => {
    const body = frame.contentDocument?.body
    if (body) observer.observe(body, { childList: true, subtree: true })
  }
  observe()
  frame.addEventListener('load', observe, { signal: controller.signal })
  return () => {
    observer.disconnect()
    controller.abort()
  }
}

function useScrolledWiring() {
  const panelRef = useRef<HTMLDivElement>(null)
  const codeRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const wiresRef = useRef<SVGSVGElement>(null)
  const positionRef = useRef(0)
  const writeRef = useRef<(position: number) => void>(null)

  useEffect(() => {
    const code = codeRef.current!
    const frame = frameRef.current!
    const lines = [
      ...code.querySelectorAll<HTMLElement>(
        '.twoslash > div > pre > code > .line',
      ),
    ]
    const writeLines = connectLines(code, lines)
    const drawWires = connectFields({
      panel: panelRef.current!,
      pane: code.querySelector('pre')!.parentElement!,
      frame,
      svg: wiresRef.current!,
      lines,
    })
    writeRef.current = (position) => {
      writeLines(position)
      writeCard(cardRef.current!, position)
      drawWires(position)
    }
    return observeScene(frame, () => drawWires(positionRef.current))
  }, [])

  useScrolledScreens(panelRef, WIRING_END, (screens, reducedMotion) => {
    const position = reducedMotion ? settledPosition(screens) : screens
    positionRef.current = position
    codeRef.current!.toggleAttribute('data-complete', position >= COMPLETE)
    if (frameRef.current) writeScenePosition(frameRef.current, position)
    writeRef.current?.(position)
  })

  return { panelRef, codeRef, cardRef, frameRef, wiresRef }
}

interface WiringStoryProps {
  /** The snippet, highlighted. */
  code: ReactNode
  /** What the component of the snippet renders. */
  hero: ReactNode
}

/** A schema that is written while the visitor scrolls, the form it generates, and the component that renders what the form holds. */
export function WiringStory({ code, hero }: WiringStoryProps) {
  const { panelRef, codeRef, cardRef, frameRef, wiresRef } = useScrolledWiring()

  return (
    <section aria-labelledby="wire-it-up" className={styles['section']}>
      <div className={styles['text']}>
        <h2
          id="wire-it-up"
          className="text-2xl font-semibold lg:text-[1.75rem]"
        >
          Your React components are the editing tools
        </h2>
        <p className="mt-2 max-w-2xl text-fd-muted-foreground">
          Define fields, slots, and nesting rules in a{' '}
          <Link href="/docs/schema/components" className="release-link">
            schema
          </Link>
          . reactive blocks derives TypeScript props, validation, and the editor
          form from it, while your components control markup and styling in both
          the editor and production.
        </p>
      </div>
      <div className={styles['track']} style={trackStyle}>
        <div ref={panelRef} className={styles['panel']}>
          <div ref={codeRef} className={styles['code']}>
            {code}
          </div>
          <div className={styles['stage']} inert>
            <div ref={cardRef} className={styles['card']}>
              <div className={styles['form']}>
                <div className={styles['caption']}>Generated form</div>
                <div className={styles['face']}>
                  <EmbeddedScene
                    ref={frameRef}
                    path="/scene/wiring/"
                    loading="lazy"
                    title="The form generated from the schema"
                  />
                </div>
              </div>
              <div className={styles['page']}>
                <div className={styles['caption']}>Rendered component</div>
                <div className={styles['face']}>{hero}</div>
              </div>
            </div>
          </div>
          <svg ref={wiresRef} className={styles['wires']} aria-hidden="true">
            {heroParts.map((part) => (
              <g key={part}>
                <path pathLength={1} className={styles['casing']} />
                <path pathLength={1} />
                <circle r="3.5" />
              </g>
            ))}
          </svg>
        </div>
      </div>
    </section>
  )
}
