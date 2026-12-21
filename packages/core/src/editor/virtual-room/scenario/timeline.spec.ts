import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { type SchemaRegistry, createPageDocument } from '#cms'
import { defineComponent, field } from '#schema'

import type { ScenarioDefinition, ScenarioScript } from './actions.js'

import { type VirtualRoomConfig, createVirtualRoom } from '../virtual-room.js'
import { scenarioActs } from './actions.js'
import { createScenarioPlayhead } from './playhead.js'
import { createScenarioTimeline } from './timeline.js'

const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({
    text: field.string({ label: 'Text' }),
    content: field.richtext({ label: 'Content' }),
  }),
  defaultValues: () => ({ text: 'Banner' }),
})

const registry = { banner: bannerSchema } satisfies SchemaRegistry

const act = scenarioActs<typeof registry>()

const rooms: ReturnType<typeof createVirtualRoom>[] = []

function setup(config: Partial<VirtualRoomConfig> = {}) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const room = createVirtualRoom({
    ...config,
    doc,
    participants: [
      { id: 'agent', user: { name: 'Ada', color: '#7c3aed', kind: 'agent' } },
      { id: 'human', user: { name: 'Mara', color: '#0ea5e9' } },
    ],
  })
  room.attach()
  rooms.push(room)
  return { doc, room, agent: room.participants.get('agent')! }
}

function chapter(
  script: () => ScenarioScript,
  participant = 'agent',
): ScenarioDefinition {
  return { tracks: [{ participant, script }] }
}

const addBanner = chapter(function* () {
  yield act.wait(500)
  yield act.add({ parent: 'root', component: 'banner', as: 'banner' })
  yield act.wait(500)
})

const typeContent = chapter(function* () {
  yield act.type({ node: '@banner', path: 'content', text: 'Hello', cps: 5 })
})

afterEach(() => {
  for (const room of rooms.splice(0)) room.stop()
})

describe('createScenarioTimeline', () => {
  it('adds a node once its start has passed and removes it on the way back', () => {
    const { doc, room } = setup()
    const timeline = createScenarioTimeline(room, [addBanner])

    timeline.seek(0.5)
    expect(doc.getChildren('root')).toHaveLength(0)
    timeline.seek(0.6)
    timeline.seek(1)
    expect(doc.getChildren('root')).toHaveLength(1)
    timeline.seek(0.4)
    expect(doc.getChildren('root')).toHaveLength(0)
  })

  it('types as much text as the position asks for, in both directions', () => {
    const { doc, room } = setup()
    const timeline = createScenarioTimeline(room, [addBanner, typeContent])
    const content = () =>
      doc
        .getRichTextFragment(doc.getChildren('root')[0]!, 'content')
        ?.toString()

    timeline.seek(1.4)
    expect(content()).toContain('He<')
    timeline.seek(2)
    expect(content()).toContain('Hello<')
    timeline.seek(1.2)
    expect(content()).toContain('>H<')
    timeline.seek(1)
    expect(content() ?? '').not.toContain('H')
  })

  it('restores the values an earlier edit left', () => {
    const { doc, room } = setup()
    const timeline = createScenarioTimeline(room, [
      addBanner,
      chapter(function* () {
        yield act.props({ node: '@banner', values: { text: 'First' } })
        yield act.wait(500)
        yield act.props({ node: '@banner', values: { text: 'Second' } })
        yield act.wait(500)
      }),
    ])
    const text = () => doc.getNodeField(doc.getChildren('root')[0]!, 'text')

    timeline.seek(2)
    expect(text()).toBe('Second')
    timeline.seek(1.25)
    expect(text()).toBe('First')
    timeline.seek(1)
    expect(text()).toBe('Banner')
  })

  it('reaches the same page by jumping, scrubbing back and forth and resetting', () => {
    const { doc, room } = setup()
    const timeline = createScenarioTimeline(room, [addBanner, typeContent])

    for (const position of [2, 0.2, 1.7, 0.9, 2]) timeline.seek(position)
    const [bannerId, ...others] = doc.getChildren('root')
    expect(others).toHaveLength(0)
    expect(doc.getRichTextFragment(bannerId!, 'content')?.toString()).toContain(
      '>Hello<',
    )
    expect(doc.undoManager.undoStack).toHaveLength(0)

    timeline.reset()
    expect(doc.getChildren('root')).toHaveLength(0)
  })

  it('claims the field only while typing is under way', () => {
    vi.useFakeTimers()
    const { room, agent } = setup()
    const timeline = createScenarioTimeline(room, [addBanner, typeContent])
    const editing = () =>
      room.awareness.getStates().get(agent.clientId)?.editing ?? null

    timeline.seek(1.5)
    vi.advanceTimersByTime(60_000)
    expect(editing()).toMatchObject({ targets: [{ path: 'content' }] })
    timeline.seek(2)
    vi.advanceTimersByTime(60_000)
    expect(editing()).toBeNull()
    vi.useRealTimers()
  })

  it('moves the pointer along its path and hides it again', () => {
    const { room, agent } = setup()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.pointer({ to: { x: 100, y: 100 }, durationMs: 100 })
        yield act.pointer({ to: { x: 300, y: 100 }, durationMs: 100 })
        yield act.pointerAway()
        yield act.wait(100)
      }),
    ])

    timeline.seek(0.5)
    expect(agent.pointer.last()?.x).toBeCloseTo(200)
    timeline.seek(1)
    expect(agent.pointer.last()).toBeNull()
    timeline.seek(0.5)
    expect(agent.pointer.last()?.x).toBeCloseTo(200)
    timeline.seek(0)
    expect(agent.pointer.last()).toBeNull()
  })

  it('begins no clip before the ones ahead of it are applied', () => {
    const { room } = setup()
    const onChange = vi.fn()
    const timeline = createScenarioTimeline(room, [
      addBanner,
      chapter(function* () {
        yield act.pointer({ to: '@banner' })
        yield act.toggle(onChange)
        yield act.wait(100)
      }),
    ])

    vi.useFakeTimers()
    expect(timeline.seek(2)).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    vi.advanceTimersByTime(10_000)
    timeline.seek(2)
    expect(onChange).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('skips clips whose node was never added', () => {
    const { room } = setup()
    const onChange = vi.fn()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.pointer({ to: '@missing' })
        yield act.select({ node: '@missing' })
        yield act.reveal({ node: '@missing', align: 'start' })
        yield act.toggle(onChange)
        yield act.wait(100)
      }),
    ])

    timeline.seek(1)
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('runs an instant action at the end of its chapter', () => {
    const { room } = setup()
    const onChange = vi.fn()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.wait(500)
        yield act.toggle(onChange)
      }),
    ])

    timeline.seek(0.99)
    expect(onChange).not.toHaveBeenCalled()
    timeline.seek(1)
    expect(onChange).toHaveBeenLastCalledWith(true)
    timeline.seek(0.99)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('reports a clip that fails while it plays and carries on', () => {
    const onActionError = vi.fn()
    const { room, agent } = setup({ onActionError })
    const onChange = vi.fn()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.pointer({ to: { x: 0, y: 0 }, durationMs: 100 })
        yield act.toggle(onChange)
        yield act.wait(100)
      }),
    ])
    vi.spyOn(agent.pointer, 'publish').mockImplementation(() => {
      throw new Error('gone')
    })

    timeline.seek(0.25)
    timeline.seek(0.75)
    expect(onActionError).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenLastCalledWith(true)
    timeline.seek(0)
    expect(onActionError).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith(false)
    vi.restoreAllMocks()
  })

  it('takes back only its own edit when a visitor has removed the node', () => {
    const { doc, room } = setup()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.add({ parent: 'root', component: 'banner', as: 'first' })
        yield act.add({ parent: 'root', component: 'banner', as: 'second' })
        yield act.wait(500)
        yield act.props({ node: '@second', values: { text: 'Edited' } })
        yield act.wait(500)
      }),
    ])

    timeline.seek(1)
    doc.deleteNode(doc.getChildren('root')[1]!)
    timeline.seek(0.25)
    expect(doc.getChildren('root')).toHaveLength(1)
  })

  it('switches a toggle on once and back off', () => {
    const { room } = setup()
    const onChange = vi.fn()
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.toggle(onChange)
        yield act.wait(100)
      }),
    ])

    timeline.seek(0.25)
    timeline.seek(0.5)
    expect(onChange.mock.calls).toEqual([[true]])
    timeline.seek(0)
    expect(onChange.mock.calls).toEqual([[true], [false]])
  })

  it('reports a failing edit and carries on', () => {
    const onActionError = vi.fn()
    const { doc, room } = setup({ onActionError })
    const timeline = createScenarioTimeline(room, [
      chapter(function* () {
        yield act.add({ parent: 'root', component: 'missing' as 'banner' })
        yield act.add({ parent: 'root', component: 'banner' })
        yield act.wait(100)
      }),
    ])

    timeline.seek(1)
    expect(onActionError).toHaveBeenCalledOnce()
    expect(doc.getChildren('root')).toHaveLength(1)
  })

  it.each([
    ['waitFor', act.waitFor({ ref: '@banner' })],
    ['nearest', act.reveal({ node: '@banner' })],
  ])('refuses %s, which has no fixed length or camera', (name, action) => {
    const { room } = setup()
    const script = chapter(function* () {
      yield action
    })
    expect(() => createScenarioTimeline(room, [script])).toThrow(name)
  })
})

describe('createScenarioPlayhead', () => {
  it('notifies subscribers only when the position changes', () => {
    const playhead = createScenarioPlayhead([addBanner])
    const listener = vi.fn()
    const unsubscribe = playhead.subscribe(listener)

    playhead.seek(0.5)
    playhead.seek(0.5)
    expect(listener).toHaveBeenCalledOnce()
    unsubscribe()
    playhead.seek(1)
    expect(listener).toHaveBeenCalledOnce()
    expect(playhead.position()).toBe(1)
  })
})
