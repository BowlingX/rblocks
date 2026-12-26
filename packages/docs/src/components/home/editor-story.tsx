'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'

import { ArrowDown } from 'lucide-react'

import { EmbeddedScene } from '../scene/embedded-scene'
import { writeScenePosition } from '../scene/scene-frame'
import { easeOut } from './ease-out'
import styles from './editor-story.module.css'
import { Intro } from './intro'
import { storySteps } from './story-steps'
import { useScrolledScreens } from './use-scrolled-screens'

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

/** How many screens the story scrolls while it is pinned. */
const PINNED_SCREENS = INTRO_STEPS + storySteps.length

/** How far the story has been scrolled when what follows it has almost reached the top. */
const STORY_ENDS = PINNED_SCREENS + 0.9

/** 0 to 1 while the window grows, then one more for each step. */
function storyPosition(screens: number) {
  return screens < INTRO_STEPS
    ? screens / INTRO_STEPS
    : 1 + Math.min(screens - INTRO_STEPS, storySteps.length)
}

/** Whether the story has the screen to itself, without the site header. */
function isRunning(screens: number) {
  return screens > 0 && screens < STORY_ENDS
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
  const panelRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [running, setRunning] = useState(false)

  useScrolledScreens(panelRef, PINNED_SCREENS + 1, (screens, reducedMotion) => {
    const position = scenePosition(storyPosition(screens), reducedMotion)
    const panelStyle = panelRef.current?.style
    panelStyle?.setProperty('--position', position.toFixed(4))
    panelStyle?.setProperty('--grow', easeOut(position).toFixed(4))
    if (frameRef.current) writeScenePosition(frameRef.current, position)
    setActive(activeStep(position))
    setRunning(isRunning(screens))
  })

  return { panelRef, frameRef, active, running }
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
  const { panelRef, frameRef, active, running } = useScrolledScene()
  const path = useScenePath()

  return (
    <section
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
        <div className={styles['window']}>
          <EmbeddedScene
            ref={frameRef}
            path={path}
            title="The reactive blocks editor building a page"
            className={styles['frame']}
          />
          <div className={styles['cover']}>
            <div className={styles['page']}>
              <Intro />
            </div>
            <a href={`#${storySteps[0].id}`} className={styles['hint']}>
              Scroll down
              <ArrowDown />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
