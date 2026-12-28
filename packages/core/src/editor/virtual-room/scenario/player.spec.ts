import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { type SchemaRegistry, createPageDocument } from '#cms'
import { defineComponent, field } from '#schema'
import { HOLD_MS } from '#sync/awareness'

import type { ScenarioActionErrorEvent, ScenarioDefinition } from './actions.js'

import { clearCanvas, showFrame } from '../../presence/__tests__/frames.js'
import { createVirtualRoom } from '../virtual-room.js'
import { scenarioActs } from './actions.js'
import { runScenario } from './player.js'

const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({
    text: field.string({ label: 'Text' }),
    content: field.richtext({ label: 'Content' }),
  }),
  defaultValues: () => ({ text: 'Banner' }),
})

const cardSchema = defineComponent({
  type: 'card',
  displayLabel: 'Card',
  props: field.object({
    label: field.string({ label: 'Label' }),
  }),
  defaultValues: () => ({ label: 'Card' }),
})

const sectionSchema = defineComponent({
  type: 'section',
  displayLabel: 'Section',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Section' }),
  slots: {
    content: { label: 'Content', allowedTypes: [bannerSchema] },
  },
})

const registry = {
  banner: bannerSchema,
  card: cardSchema,
  section: sectionSchema,
} satisfies SchemaRegistry

const act = scenarioActs<typeof registry>()

function setup(onActionError?: (event: ScenarioActionErrorEvent) => void) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const room = createVirtualRoom({
    doc,
    participants: [
      { id: 'agent', user: { name: 'Agent', color: '#7c3aed', kind: 'agent' } },
      { id: 'human', user: { name: 'Mara', color: '#0ea5e9' } },
    ],
    onActionError,
  })
  room.attach()
  return { doc, room }
}

async function playOut(run: Promise<void>, ms = 60_000) {
  await vi.advanceTimersByTimeAsync(ms)
  await run
}

describe('runScenario', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    clearCanvas()
    vi.useRealTimers()
  })

  it('runs concurrent tracks that synchronize through refs', async () => {
    const { doc, room } = setup()
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.wait(200)
            yield act.add({
              parent: 'root',
              component: 'section',
              as: 'sec',
              name: 'Section',
            })
            yield act.wait(100)
            yield act.props({ node: '@sec', values: { title: 'Hello' } })
            yield act.name({ node: '@sec', name: 'Renamed' })
          },
        },
        {
          participant: 'human',
          script: function* () {
            yield act.waitFor({ ref: '@sec' })
            yield act.add({
              parent: '@sec:content',
              component: 'banner',
              as: 'ban',
              props: { text: 'Inner' },
            })
          },
        },
      ],
    }

    await playOut(runScenario(room, scenario))

    const sectionId = room.refs.resolve('@sec')!
    const bannerId = room.refs.resolve('@ban')!
    expect(doc.getNodeField(sectionId, 'title')).toBe('Hello')
    expect(doc.getNodeName(sectionId)).toBe('Renamed')
    expect(doc.getNodeField(bannerId, 'text')).toBe('Inner')
    expect(doc.getChildren(`${sectionId}:content`)).toContain(bannerId)
  })

  it('skips actions whose target is gone and continues the track', async () => {
    const errors: ScenarioActionErrorEvent[] = []
    const { doc, room } = setup((event) => errors.push(event))
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.add({ parent: '@missing', component: 'banner' })
            yield act.props({ node: '@missing', values: { text: 'x' } })
            yield act.type({ node: '@missing', path: 'content', text: 'x' })
            yield act.add({
              parent: 'root',
              component: 'banner',
              as: 'survivor',
            })
          },
        },
      ],
    }

    await playOut(runScenario(room, scenario))

    expect(errors).toHaveLength(0)
    expect(room.refs.resolve('@survivor')).not.toBeNull()
    expect(doc.getChildren('root')).toHaveLength(1)
  })

  it('reports thrown edits through onActionError and continues', async () => {
    const errors: ScenarioActionErrorEvent[] = []
    const { doc, room } = setup((event) => errors.push(event))
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.add({ parent: 'root', component: 'section', as: 'sec' })
            yield act.add({ parent: '@sec:content', component: 'card' })
            yield act.add({ parent: 'root', component: 'banner', as: 'after' })
          },
        },
      ],
    }

    await playOut(runScenario(room, scenario))

    expect(errors).toHaveLength(1)
    expect(errors[0]!.action.type).toBe('add')
    expect(room.refs.resolve('@after')).not.toBeNull()
    const sectionId = room.refs.resolve('@sec')!
    expect(doc.getChildren(`${sectionId}:content`)).toHaveLength(0)
  })

  it('publishes editing claims around edits and settles them', async () => {
    const { room } = setup()
    const agent = room.participants.get('agent')!
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.add({ parent: 'root', component: 'banner', as: 'ban' })
          },
        },
      ],
    }

    const run = runScenario(room, scenario)
    await vi.advanceTimersByTimeAsync(0)

    const bannerId = room.refs.resolve('@ban')!
    expect(room.awareness.getStates().get(agent.clientId)?.editing).toEqual({
      doc: 'root',
      targets: [{ node: bannerId }],
    })

    await vi.advanceTimersByTimeAsync(HOLD_MS)
    expect(
      room.awareness.getStates().get(agent.clientId)?.editing ?? null,
    ).toBeNull()

    await run
  })

  it('stops mid-run when the room is stopped', async () => {
    const { doc, room } = setup()
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.wait(1_000)
            yield act.add({ parent: 'root', component: 'banner' })
          },
        },
      ],
    }

    const run = runScenario(room, scenario)
    await vi.advanceTimersByTimeAsync(500)
    room.stop()
    await run

    expect(doc.getChildren('root')).toHaveLength(0)
  })

  it('clears the participant pointer when a track finishes', async () => {
    const { room } = setup()
    const agent = room.participants.get('agent')!
    showFrame('page-1', { left: 0, top: 0, width: 1024, height: 600 })
    agent.pointer.publish({ x: 5, y: 6 })
    expect(room.awareness.getStates().get(agent.clientId)?.pointer).toEqual({
      frame: 1024,
      node: null,
      x: 5,
      y: 6,
      doc: 'root',
    })

    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.wait(10)
          },
        },
      ],
    }
    await playOut(runScenario(room, scenario))

    expect(
      room.awareness.getStates().get(agent.clientId)?.pointer ?? null,
    ).toBeNull()
  })

  it('switches a toggle on', async () => {
    const { room } = setup()
    const onChange = vi.fn()
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'agent',
          script: function* () {
            yield act.toggle(onChange)
          },
        },
      ],
    }

    await playOut(runScenario(room, scenario), 1_000)

    expect(onChange.mock.calls).toEqual([[true]])
  })

  it('ignores tracks for unknown participants', async () => {
    const { room } = setup()
    const scenario: ScenarioDefinition = {
      tracks: [
        {
          participant: 'nobody',
          script: function* () {
            yield act.add({ parent: 'root', component: 'banner' })
          },
        },
      ],
    }

    await expect(playOut(runScenario(room, scenario))).resolves.toBeUndefined()
  })
})
