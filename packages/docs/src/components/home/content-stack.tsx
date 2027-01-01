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
import { ENTER, REST } from './content-steps'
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
        Use schemas to define{' '}
        <Link href="/docs/schema/collections" className="release-link">
          fields and references
        </Link>{' '}
        for any content type your project needs. Editors get sortable tables,
        tree views, forms, and a publishing workflow.
      </>
    ),
    frameTitle: 'Blog posts in the CMS, one of them being edited',
    screens: 1,
  },
  {
    id: 'assets',
    title: 'Assets',
    description: (
      <>
        Manage images, videos, and files on your own{' '}
        <Link href="/docs/self-hosting/storage" className="release-link">
          S3-compatible storage
        </Link>
        . Crop images,{' '}
        <Link href="/docs/editors/assets" className="release-link">
          replace files
        </Link>
        , and restore previous versions.
      </>
    ),
    frameTitle: 'The asset library with files being uploaded',
    screens: 1.4,
  },
  {
    id: 'administration',
    title: 'Users and access',
    description: (
      <>
        Set roles and track changes in the audit log. Support password and{' '}
        <Link href="/docs/self-hosting/auth" className="release-link">
          OpenID Connect
        </Link>{' '}
        sign-in, and issue scoped{' '}
        <Link
          href="/docs/self-hosting/auth/oauth-clients"
          className="release-link"
        >
          OAuth clients
        </Link>{' '}
        for apps and MCP agents.
      </>
    ),
    frameTitle: 'The administration with a user being invited',
    screens: 2.1,
  },
]

/** After how many screens the scene of a window plays; the window has all but settled by then. */
const PLAYS_FROM = 0.45

const HEADING_ID = 'more-than-a-page-editor'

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
  return (
    <div className={styles['texts']}>
      <h2
        id={HEADING_ID}
        className={`text-2xl font-semibold lg:text-[1.75rem] ${styles['heading']}`}
      >
        More than a page editor
      </h2>
      {contentWindows.map(({ id, title, description }, index) => (
        <div
          key={id}
          className={styles['text']}
          style={stackStyles[index]}
          data-active={index === active || undefined}
          data-window={id}
          onFocus={showFocused}
        >
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1 max-w-3xl text-fd-muted-foreground">
            {description}
          </p>
        </div>
      ))}
    </div>
  )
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
      aria-labelledby={HEADING_ID}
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
