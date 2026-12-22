'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'

import { ArrowDown } from 'lucide-react'

import { EmbeddedScene } from '../scene/embedded-scene'
import { writeScenePosition } from '../scene/scene-frame'
import styles from './editor-story.module.css'
import { Intro } from './intro'
import { storySteps } from './story-steps'
import { useScrollFrame } from './use-scroll-frame'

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

/** Whether the story has the screen to itself: from the first scroll until what follows it has almost reached the top. */
function isRunning(track: HTMLElement, panel: HTMLElement, position: number) {
  const { bottom } = track.getBoundingClientRect()
  return position > 0 && bottom >= panel.offsetHeight * 0.1
}

/** With reduced motion the scene jumps from one finished step to the next. */
function scenePosition(scrolled: number, reducedMotion: boolean) {
  if (!reducedMotion) return scrolled
  if (scrolled < 0.5) return 0
  return scrolled <= 1 ? 1 : Math.ceil(scrolled) - 1 + STEP_LANDING
}

function activeStep(position: number) {
  return position < STEPS_APPEAR ? null : Math.max(0, Math.ceil(position) - 2)
}

function useScrolledScene() {
  const trackRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [running, setRunning] = useState(false)

  useScrollFrame((reducedMotion) => {
    const track = trackRef.current
    const panel = panelRef.current
    const scene = frameRef.current
    if (!track || !panel || !scene) return
    const scrolled = readPosition(track, panel)
    const position = scenePosition(scrolled, reducedMotion)
    panel.style.setProperty('--position', position.toFixed(4))
    writeScenePosition(scene, position)
    setActive(activeStep(position))
    setRunning(isRunning(track, panel, scrolled))
  })

  return { trackRef, panelRef, frameRef, active, running }
}

/** Starts the editor once the homepage itself has loaded. */
function useScenePath() {
  const [path, setPath] = useState<string>()
  useEffect(() => {
    const load = () => setPath('/scene/')
    if (document.readyState === 'complete') {
      load()
      return
    }
    window.addEventListener('load', load, { once: true })
    return () => window.removeEventListener('load', load)
  }, [])
  return path
}

/** The editor building a page while the visitor scrolls, with a link to each step. */
export function EditorStory() {
  const { trackRef, panelRef, frameRef, active, running } = useScrolledScene()
  const path = useScenePath()

  return (
    <section
      ref={trackRef}
      aria-label="How a page is built"
      className={`editor-story ${styles['track']}`}
      style={trackStyle}
      data-running={running || undefined}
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
        <a href={`#${storySteps[0].id}`} className={styles['hint']}>
          Scroll down
          <ArrowDown />
        </a>
        <div className={styles['window']}>
          <EmbeddedScene
            ref={frameRef}
            path={path}
            title="The rblocks editor building a page"
            className={styles['frame']}
          />
          <div className={styles['cover']}>
            <Intro />
          </div>
        </div>
      </div>
    </section>
  )
}
