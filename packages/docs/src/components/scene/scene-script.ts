import type {
  ScenarioDefinition,
  ScenarioScript,
} from '@rblocks/core/editor/virtual-room'

import { scenarioActs } from '@rblocks/core/editor/virtual-room'
import { getActiveEditorStore } from '@rblocks/core/internal/editor/editor-store-context.jsx'

import type { demoSchemas } from '../demo/registry'

import { AGENT_ID, HUMAN_ID } from '../demo/participants'
import { rt, rtEmpty } from '../demo/richtext'
import { type StoryStepId, storySteps } from '../home/story-steps'

const act = scenarioActs<typeof demoSchemas>()

export type SceneLayout = 'phone' | 'tablet' | 'desktop'

interface SceneOptions {
  layout: SceneLayout
  onLayersChange: (open: boolean) => void
  onInspectorChange: (open: boolean) => void
}

const capabilities = [
  {
    icon: 'component',
    title: 'Symbols and templates',
    body: 'Reuse shared sections across pages or copy starter layouts.',
  },
  {
    icon: 'zap',
    title: 'Scheduled variants',
    body: 'Run a timed version at the same URL without replacing the page.',
  },
  {
    icon: 'users',
    title: 'Publish queue and history',
    body: 'Pick which pending edits go live and restore earlier versions.',
  },
] as const

function openComponentList(open: boolean) {
  const store = getActiveEditorStore().getState()
  if (open) store.openAddComponent()
  else store.closeAddComponent()
}

function* insertHero(): ScenarioScript {
  yield act.wait(100)
  yield act.toggle(openComponentList)
  yield act.wait(900)
  yield act.toggle((closed) => openComponentList(!closed))
  yield act.add({
    parent: 'root',
    component: 'hero',
    as: 'hero',
    name: 'Hero',
    props: {
      eyebrow: rt('inline', 'REACT · ZOD SCHEMAS · MCP'),
      title: rtEmpty('heading'),
      subtitle: rtEmpty('paragraph'),
      primaryCtaLabel: rt('inline', 'Read the docs'),
      secondaryCtaLabel: rt('inline', 'View the schema'),
    },
  })
  yield act.wait(600)
}

function* writeHero(): ScenarioScript {
  yield act.pointer({ to: '@hero', durationMs: 500 })
  yield act.type<'hero'>({
    node: '@hero',
    path: 'title',
    text: 'Edit real React pages together.',
    cps: 20,
  })
  yield act.type<'hero'>({
    node: '@hero',
    path: 'subtitle',
    text: 'Write inline, adjust typed props, and publish when ready.',
    cps: 40,
  })
  yield act.pointerAway()
  yield act.wait(400)
}

function* restyleHero(): ScenarioScript {
  yield act.select({ node: '@hero' })
  yield act.wait(500)
  yield act.props<'hero'>({ node: '@hero', values: { accent: '#0ea5e9' } })
  yield act.wait(500)
  yield act.props<'hero'>({ node: '@hero', values: { accent: '#22c55e' } })
  yield act.wait(500)
  yield act.props<'hero'>({ node: '@hero', values: { density: 9 } })
  yield act.wait(700)
}

function* agentAddsCapabilities(): ScenarioScript {
  yield act.add({
    parent: 'root',
    component: 'features',
    as: 'capabilities',
    name: 'Capabilities',
    props: {
      title: rt('heading', 'What editors can do', 2),
      intro: rt(
        'paragraph',
        'Edits stay in draft until a publisher chooses what goes live.',
      ),
    },
  })
  yield act.reveal({ node: '@capabilities', align: 'width' })
  for (const [index, { icon, title, body }] of capabilities.entries()) {
    yield act.add({
      parent: '@capabilities:items',
      component: 'feature',
      as: `capability-${index}`,
      name: title,
      props: { icon, title: rt('inline', title), body: rtEmpty('paragraph') },
    })
    yield act.type<'feature'>({
      node: `@capability-${index}`,
      path: 'body',
      text: body,
      cps: 60,
    })
  }
  yield act.wait(500)
}

function* humanRenamesCapabilities(): ScenarioScript {
  yield act.select({ node: null })
  yield act.wait(1_600)
  yield act.pointer({ to: '@capabilities', durationMs: 700 })
  yield act.type<'features'>({
    node: '@capabilities',
    path: 'title',
    text: ' without a deploy',
    cps: 12,
  })
}

function* showBothFrames(): ScenarioScript {
  yield act.fit()
  yield act.wait(600)
}

function solo(script: () => ScenarioScript): ScenarioDefinition {
  return { tracks: [{ participant: HUMAN_ID, script }] }
}

export function buildScene({
  layout,
  onLayersChange,
  onInspectorChange,
}: SceneOptions): ScenarioDefinition[] {
  const phone = layout === 'phone'

  function* openLayers(): ScenarioScript {
    yield act.wait(850)
    if (!phone) yield act.toggle(onLayersChange)
    yield act.wait(150)
  }

  const intro = solo(openLayers)
  const chapters: Record<StoryStepId, ScenarioDefinition> = {
    'add-a-component': solo(insertHero),
    'write-on-the-page': solo(writeHero),
    'change-its-fields': solo(function* () {
      yield act.toggle(onInspectorChange)
      yield* restyleHero()
    }),
    'work-with-an-agent': {
      tracks: [
        { participant: AGENT_ID, script: agentAddsCapabilities },
        {
          participant: HUMAN_ID,
          *script() {
            if (layout !== 'desktop')
              yield act.toggle((closed) => onInspectorChange(!closed))
            yield* humanRenamesCapabilities()
          },
        },
      ],
    },
    'compare-screen-sizes': solo(showBothFrames),
  }
  return [intro, ...storySteps.map(({ id }) => chapters[id])]
}
