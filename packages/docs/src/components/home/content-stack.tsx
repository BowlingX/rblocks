'use client'

import {
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  useRef,
  useState,
} from 'react'

import { clamp } from '@rblocks/core/internal/ui/canvas/geometry.js'
import Link from 'next/link'

import { EmbeddedScene } from '../scene/embedded-scene'
import { useReadyScenes, writeScenePosition } from '../scene/scene-frame'
import styles from './content-stack.module.css'
import { easeOut } from './ease-out'
import { useScrolledScreens } from './use-scrolled-screens'

interface ContentWindow {
  /** Names the anchor and the scene. */
  id: string
  title: string
  description: ReactNode
  frameTitle: string
  /** How many screens its step takes to scroll. */
  screens: number
}

const contentWindows: ContentWindow[] = [
  {
    id: 'collections',
    title: 'Collections',
    description: (
      <>
        Content that several pages share, such as talks or blog posts, lives in
        a{' '}
        <Link href="/docs/schema/collections" className="release-link">
          collection
        </Link>
        . You define its fields, and editors get a table and a form.
      </>
    ),
    frameTitle: 'Talks in the CMS, one of them being edited',
    screens: 1,
  },
  {
    id: 'assets',
    title: 'Assets',
    description: (
      <>
        You can manage{' '}
        <Link href="/docs/editors/assets" className="release-link">
          assets
        </Link>{' '}
        like images, videos and other files centrally across all fields.
      </>
    ),
    frameTitle: 'The asset library with files being uploaded',
    screens: 1.4,
  },
  {
    id: 'administration',
    title: 'Users and access',
    description:
      'You can invite users, see who changed what in the audit log, and give apps and agents access as OAuth clients.',
    frameTitle: 'The administration with a user being invited',
    screens: 2.1,
  },
]

/** How many screens a scene rests at the end of its step, where links to it land. */
const REST = 0.1

/** How many screens a window or text takes to enter. */
const ENTER = 0.55

/** After how many screens the scene of a window plays; the window has all but settled by then. */
const PLAYS_FROM = 0.45

const CREATE_SITE_ID = 'create-a-site'

const lastStep = { id: CREATE_SITE_ID, screens: ENTER + REST }

const steps = [...contentWindows, lastStep].map(({ id, screens }, index) => {
  const start = contentWindows
    .slice(0, index)
    .reduce((sum, window) => sum + window.screens, 0)
  const end = start + screens
  return { id, start, end, landing: end - REST }
})

const STACK_END = steps.at(-1)!.end

const trackStyle = {
  '--screens': STACK_END,
  '--windows': contentWindows.length,
} as CSSProperties

const stackStyles = steps.map(
  ({ landing }, index) =>
    ({
      '--index': index,
      '--landing': landing,
    }) as CSSProperties,
)

const activeStep = (screens: number) =>
  steps.findLastIndex(({ start }) => screens >= start)

/** How many steps have entered: the first one is there from the start, the others enter when theirs begins. */
function enteredSteps(screens: number, active: number) {
  const entered = easeOut((screens - steps[active]!.start) / ENTER)
  return Math.max(1, active + entered)
}

function playScenes(panel: HTMLElement, screens: number) {
  for (const [index, frame] of panel.querySelectorAll('iframe').entries()) {
    const { start, landing } = steps[index]!
    const from = index === 0 ? start : start + PLAYS_FROM
    writeScenePosition(frame, clamp((screens - from) / (landing - from), 0, 1))
  }
}

/** What belongs to another window can be reached with the keyboard while it is hidden. */
function showFocused({ currentTarget }: FocusEvent<HTMLElement>) {
  const { active, window: id } = currentTarget.dataset
  if (id && !active) document.querySelector(`#${id}`)?.scrollIntoView()
}

function useScrolledStack() {
  const panelRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [furthest, setFurthest] = useState(0)

  useScrolledScreens(panelRef, STACK_END, (scrolled, reducedMotion) => {
    const panel = panelRef.current
    if (!panel) return
    const current = activeStep(scrolled)
    const screens = reducedMotion ? steps[current]!.landing : scrolled
    setActive(current)
    setFurthest((step) => Math.max(step, current))
    panel.style.setProperty(
      '--entered',
      enteredSteps(screens, current).toFixed(4),
    )
    playScenes(panel, screens)
  })

  const loaded = Math.max(useReadyScenes(panelRef), furthest) + 1
  return { panelRef, active, loaded }
}

function WindowTexts({ active }: { active: number }) {
  return contentWindows.map(({ id, title, description }, index) => (
    <div
      key={id}
      className={styles['text']}
      style={stackStyles[index]}
      data-active={index === active || undefined}
      data-window={id}
      onFocus={showFocused}
    >
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-2xl text-fd-muted-foreground">{description}</p>
    </div>
  ))
}

interface WindowsProps {
  /** How many of them load their scene. */
  loaded: number
}

function Windows({ loaded }: WindowsProps) {
  return (
    <div className={styles['windows']}>
      {contentWindows.map(({ id, frameTitle }, index) => (
        <div key={id} className={styles['window']} style={stackStyles[index]}>
          <EmbeddedScene
            path={index < loaded ? `/scene/${id}/` : undefined}
            loading="lazy"
            title={frameTitle}
          />
        </div>
      ))}
    </div>
  )
}

interface ContentStackProps {
  /** Fades in as the last step, once the windows have faded out. */
  children: ReactNode
}

/** Windows that stack on top of each other while the page scrolls, and a last step that replaces them all. */
export function ContentStack({ children }: ContentStackProps) {
  const { panelRef, active, loaded } = useScrolledStack()

  return (
    <section
      aria-label="Content"
      className={styles['track']}
      style={trackStyle}
    >
      {steps.map(({ id }, index) => (
        <div
          key={id}
          id={id}
          className={styles['landing']}
          style={stackStyles[index]}
        />
      ))}
      <div ref={panelRef} className={styles['panel']}>
        <WindowTexts active={active} />
        <Windows loaded={loaded} />
        <div
          className={styles['finish']}
          style={stackStyles.at(-1)}
          data-active={active === contentWindows.length || undefined}
          data-window={CREATE_SITE_ID}
          onFocus={showFocused}
        >
          {children}
        </div>
      </div>
    </section>
  )
}
