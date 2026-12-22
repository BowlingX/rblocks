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
import { writeScenePosition } from '../scene/scene-frame'
import styles from './content-stack.module.css'
import { useScrollFrame } from './use-scroll-frame'

interface ContentWindow {
  /** Names the anchor and the scene. */
  id: string
  title: string
  description: ReactNode
  frameTitle: string
  /** The part of its step after which the window is in place and its scene plays. */
  playsFrom: number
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
    playsFrom: 0,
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
    playsFrom: 0.35,
  },
]

/** The part of a step at which its scene is done, and where links to it land. */
const STEP_DONE = 0.9

const CREATE_SITE_ID = 'create-a-site'

const stackIds = [...contentWindows.map(({ id }) => id), CREATE_SITE_ID]

/** The last step only fades in, which takes less than a whole one. */
const STEPS = contentWindows.length + 0.4

const trackStyle = { '--steps': STEPS } as CSSProperties

const stackStyles = stackIds.map(
  (_id, index) =>
    ({
      '--index': index,
      '--enters': index === 0 ? -1 : index,
      '--landing': Math.min(index + STEP_DONE, STEPS),
    }) as CSSProperties,
)

const windowClasses = contentWindows.map((_window, index) =>
  index === contentWindows.length - 1
    ? `${styles['window']} ${styles['lastWindow']}`
    : styles['window'],
)

function readPosition(track: HTMLElement, panel: HTMLElement) {
  const pinned = track.offsetHeight - panel.offsetHeight
  const scrolled = -track.getBoundingClientRect().top / pinned
  return clamp(scrolled, 0, 1) * STEPS
}

function playScenes(panel: HTMLElement, position: number) {
  for (const [index, frame] of panel.querySelectorAll('iframe').entries()) {
    const { playsFrom } = contentWindows[index]!
    const played = (position - index - playsFrom) / (STEP_DONE - playsFrom)
    writeScenePosition(frame, clamp(played, 0, 1))
  }
}

/** What belongs to another window can be reached with the keyboard while it is hidden. */
function showFocused({ currentTarget }: FocusEvent<HTMLElement>) {
  const { active, window: id } = currentTarget.dataset
  if (id && !active) document.querySelector(`#${id}`)?.scrollIntoView()
}

interface ContentStackProps {
  /** Fades in as the last step, once the asset library has faded out. */
  children: ReactNode
}

/** The collections in a window that stays in place while the asset library stacks on top of it, and a last step that replaces both. */
export function ContentStack({ children }: ContentStackProps) {
  const trackRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  useScrollFrame((reducedMotion) => {
    const track = trackRef.current
    const panel = panelRef.current
    if (!track || !panel) return
    const scrolled = readPosition(track, panel)
    const current = Math.floor(scrolled)
    const position = reducedMotion ? current + STEP_DONE : scrolled
    setActive(current)
    panel.style.setProperty('--position', position.toFixed(4))
    playScenes(panel, position)
  })

  return (
    <section
      ref={trackRef}
      aria-label="Content"
      className={styles['track']}
      style={trackStyle}
    >
      {stackIds.map((id, index) => (
        <div
          key={id}
          id={id}
          className={styles['landing']}
          style={stackStyles[index]}
        />
      ))}
      <div ref={panelRef} className={styles['panel']}>
        {contentWindows.map(({ id, title, description }, index) => (
          <div
            key={id}
            className={styles['text']}
            style={stackStyles[index]}
            data-active={index === active || undefined}
            data-window={id}
            onFocus={showFocused}
          >
            <h2 className="text-2xl font-semibold">{title}</h2>
            <p className="mt-2 max-w-2xl text-fd-muted-foreground">
              {description}
            </p>
          </div>
        ))}
        {contentWindows.map(({ id, frameTitle }, index) => (
          <div
            key={id}
            className={windowClasses[index]}
            style={stackStyles[index]}
          >
            <EmbeddedScene
              path={`/scene/${id}/`}
              loading="lazy"
              title={frameTitle}
              className={styles['frame']}
            />
          </div>
        ))}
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
