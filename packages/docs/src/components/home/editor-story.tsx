'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'

import { basePath } from '@/lib/site'

import { writeScenePosition } from '../scene/scene-frame'
import styles from './editor-story.module.css'
import { Intro } from './intro'
import { storySteps } from './story-steps'

/** Where a step link lands: its chapter is done and the next one has not begun. */
const STEP_LANDING = 0.98

/** How far the window grows, in steps, before the first one starts. */
const INTRO_STEPS = 0.5

/** The position at which the window has made room for the steps. */
const STEPS_APPEAR = 0.8

const trackStyle = {
  '--steps': storySteps.length,
  '--intro': INTRO_STEPS,
} as CSSProperties

const stepStyles = storySteps.map(
  (_step, index) =>
    ({
      '--index': index,
      '--landing': INTRO_STEPS + index + STEP_LANDING,
    }) as CSSProperties,
)

/** 0 to 1 while the window grows, then one more for each step. */
function readPosition(track: HTMLElement, panel: HTMLElement) {
  const { scrollY } = window
  const stepHeight =
    (track.offsetHeight - panel.offsetHeight) /
    (INTRO_STEPS + storySteps.length)
  const introEnd =
    scrollY + track.getBoundingClientRect().top + INTRO_STEPS * stepHeight
  return scrollY < introEnd
    ? Math.max(0, scrollY / introEnd)
    : 1 + Math.min((scrollY - introEnd) / stepHeight, storySteps.length)
}

function snapToStep(position: number) {
  if (position < 0.5) return 0
  return position <= 1 ? 1 : Math.ceil(position) - 1 + STEP_LANDING
}

function useScrolledScene() {
  const trackRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const track = trackRef.current
    const panel = panelRef.current
    const scene = frameRef.current
    if (!track || !panel || !scene) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const controller = new AbortController()
    let request: number | null = null

    const update = () => {
      request = null
      const scrolled = readPosition(track, panel)
      const position = reducedMotion.matches ? snapToStep(scrolled) : scrolled
      panel.style.setProperty('--position', position.toFixed(4))
      writeScenePosition(scene, position)
      setActive(
        position < STEPS_APPEAR ? null : Math.max(0, Math.ceil(position) - 2),
      )
    }
    const schedule = () => {
      request ??= requestAnimationFrame(update)
    }

    const { signal } = controller
    window.addEventListener('scroll', schedule, { passive: true, signal })
    window.addEventListener('resize', schedule, { signal })
    reducedMotion.addEventListener('change', schedule, { signal })
    schedule()
    return () => {
      controller.abort()
      if (request !== null) cancelAnimationFrame(request)
    }
  }, [])

  return { trackRef, panelRef, frameRef, active }
}

/** Starts the editor once the homepage itself has loaded. */
function useSceneSource() {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    const load = () => setSrc(`${basePath}/scene/`)
    if (document.readyState === 'complete') {
      load()
      return
    }
    window.addEventListener('load', load, { once: true })
    return () => window.removeEventListener('load', load)
  }, [])
  return src
}

/** The editor building a page while the visitor scrolls, with a link to each step. */
export function EditorStory() {
  const { trackRef, panelRef, frameRef, active } = useScrolledScene()
  const src = useSceneSource()

  return (
    <section
      ref={trackRef}
      aria-label="How a page is built"
      className={`editor-story ${styles['track']}`}
      style={trackStyle}
    >
      {storySteps.map((step, index) => (
        <div
          key={step.id}
          id={step.id}
          className={styles['landing']}
          style={stepStyles[index]}
        />
      ))}
      <div ref={panelRef} className={styles['panel']}>
        <ol
          className={styles['steps']}
          data-visible={active !== null || undefined}
        >
          {storySteps.map((step, index) => (
            <li
              key={step.id}
              className={styles['step']}
              style={stepStyles[index]}
              data-active={index === active || undefined}
            >
              <a
                href={`#${step.id}`}
                aria-current={index === active ? 'step' : undefined}
              >
                <span className={styles['title']}>{step.title}</span>
              </a>
              <p className={styles['description']}>{step.description}</p>
            </li>
          ))}
        </ol>
        <div className={styles['window']}>
          {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page of this site that runs scripts and reads its position from this element, which a sandbox cannot allow and still restrict anything */}
          <iframe
            ref={frameRef}
            src={src}
            title="The rblocks editor building a page"
            className={styles['frame']}
            inert
          />
          <div className={styles['cover']}>
            <Intro />
          </div>
        </div>
      </div>
    </section>
  )
}
