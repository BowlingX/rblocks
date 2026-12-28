'use client'

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import { Editor, PresenceAvatars } from '@rblocks/core/editor'
import {
  createScenarioPlayhead,
  RoomVirtualizer,
} from '@rblocks/core/editor/virtual-room'
import { Logo } from '@rblocks/core/ui/layout/logo'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { DEFAULT_FRAMES } from '@rblocks/core/viewport'

import { createDemoDocument } from '../demo/create-demo-document'
import { demoParticipants, VISITOR_USER } from '../demo/participants'
import { demoComponents } from '../demo/registry'
import { Intro } from '../home/intro'
import { STEPS_APPEAR } from '../home/story-steps'
import { SceneApp } from './scene-app'
import styles from './scene-editor.module.css'
import {
  followFramePosition,
  markSceneIntro,
  markSceneReady,
  useFramePosition,
} from './scene-frame'
import { buildScene, type SceneLayout } from './scene-script'

const LAYERS_WIDTH = 200

const INSPECTOR_WIDTH = { phone: 200, tablet: 280, desktop: undefined }

function readLayout(): SceneLayout {
  const { innerWidth, innerHeight } = window.parent
  if (innerWidth < 768 || innerHeight < 480) return 'phone'
  return innerWidth < 1024 ? 'tablet' : 'desktop'
}

function subscribeLayout(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

/** On a tablet the layers make room for the inspector. */
function sidebarSizing(
  layout: SceneLayout,
  layersOpen: boolean,
  inspectorOpen: boolean,
) {
  return {
    left: {
      collapsed: !layersOpen || (layout === 'tablet' && inspectorOpen),
      width: layout === 'desktop' ? undefined : LAYERS_WIDTH,
    },
    right: { collapsed: !inspectorOpen, width: INSPECTOR_WIDTH[layout] },
  }
}

/** Unseen until the page scrolls: the homepage's own intro lies over it with links that work. */
function SceneIntro() {
  const scrolled = useFramePosition((position) => position > 0)
  useLayoutEffect(() => markSceneIntro(scrolled), [scrolled])
  return (
    <div className={`w-full ${scrolled ? '' : 'invisible'}`}>
      <Intro />
    </div>
  )
}

function Scene({ layout }: { layout: SceneLayout }) {
  const [doc] = useState(() => createDemoDocument('Home'))
  const [layersOpen, setLayersOpen] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [playhead] = useState(() =>
    createScenarioPlayhead(
      buildScene({
        layout,
        onLayersChange: setLayersOpen,
        onInspectorChange: setInspectorOpen,
      }),
    ),
  )
  const sidebars = useMemo(
    () => sidebarSizing(layout, layersOpen, inspectorOpen),
    [layout, layersOpen, inspectorOpen],
  )

  useEffect(() => followFramePosition(playhead.seek), [playhead])

  return (
    <RoomVirtualizer
      doc={doc}
      participants={demoParticipants}
      visitor={VISITOR_USER}
      frame={layout === 'desktop' ? 'primary' : 'secondary'}
      playhead={playhead}
    >
      <Topbar menubar={<Logo size={20} />} trailing={<PresenceAvatars />} />
      <Editor
        registry={demoComponents}
        doc={doc}
        sidebars={sidebars}
        fixedFrames={DEFAULT_FRAMES}
        emptyPlaceholder={<SceneIntro />}
        onReady={markSceneReady}
        suspendKeyBindings
      />
    </RoomVirtualizer>
  )
}

/** The editor without its app around it, building a page up to the position the homepage asks for. */
export function SceneEditor() {
  const layout = useSyncExternalStore(
    subscribeLayout,
    readLayout,
    () => 'desktop' as const,
  )

  const started = useFramePosition((position) => position >= STEPS_APPEAR)

  return (
    <SceneApp>
      <div
        className={styles['root']}
        data-layout={layout}
        data-started={started || undefined}
      >
        <Scene key={layout} layout={layout} />
      </div>
    </SceneApp>
  )
}
