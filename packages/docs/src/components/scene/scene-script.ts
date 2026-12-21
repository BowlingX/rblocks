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

const talks = [
  {
    icon: 'component',
    title: 'Morning talks',
    body: 'Four short talks on forms, tables, maps and charts.',
  },
  {
    icon: 'users',
    title: 'Lunch in the hall',
    body: 'Long tables, two kinds of soup and mulled wine for later.',
  },
  {
    icon: 'zap',
    title: 'Afternoon workshop',
    body: 'Bring a laptop and leave with a working component.',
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
      eyebrow: rt('inline', 'Berlin, 22 December'),
      title: rtEmpty('heading'),
      subtitle: rtEmpty('paragraph'),
      primaryCtaLabel: rt('inline', 'Get a ticket'),
      secondaryCtaLabel: rt('inline', 'See the schedule'),
    },
  })
  yield act.wait(600)
}

function* writeHero(): ScenarioScript {
  yield act.pointer({ to: '@hero', durationMs: 500 })
  yield act.type<'hero'>({
    node: '@hero',
    path: 'title',
    text: 'A day about building interfaces.',
    cps: 20,
  })
  yield act.type<'hero'>({
    node: '@hero',
    path: 'subtitle',
    text: 'Talks before lunch, one long workshop after it.',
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

function* agentAddsSchedule(): ScenarioScript {
  yield act.add({
    parent: 'root',
    component: 'features',
    as: 'schedule',
    name: 'Schedule',
    props: {
      title: rt('heading', 'Schedule', 2),
      intro: rt('paragraph', 'Doors open at nine.'),
    },
  })
  yield act.reveal({ node: '@schedule', align: 'width' })
  for (const [index, { icon, title, body }] of talks.entries()) {
    yield act.add({
      parent: '@schedule:items',
      component: 'feature',
      as: `talk-${index}`,
      name: title,
      props: { icon, title: rt('inline', title), body: rtEmpty('paragraph') },
    })
    yield act.type<'feature'>({
      node: `@talk-${index}`,
      path: 'body',
      text: body,
      cps: 60,
    })
  }
  yield act.wait(500)
}

function* humanRenamesSchedule(): ScenarioScript {
  yield act.select({ node: null })
  yield act.wait(1_600)
  yield act.pointer({ to: '@schedule', durationMs: 700 })
  yield act.type<'features'>({
    node: '@schedule',
    path: 'title',
    text: ' for the day',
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
        { participant: AGENT_ID, script: agentAddsSchedule },
        {
          participant: HUMAN_ID,
          *script() {
            if (phone) yield act.toggle((closed) => onInspectorChange(!closed))
            yield* humanRenamesSchedule()
          },
        },
      ],
    },
    'compare-screen-sizes': solo(showBothFrames),
  }
  return [intro, ...storySteps.map(({ id }) => chapters[id])]
}
