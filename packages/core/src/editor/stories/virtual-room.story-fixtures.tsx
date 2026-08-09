'use client'

import { type CSSProperties, type ReactNode, useEffect, useMemo } from 'react'

import * as Y from 'yjs'

import type { ComponentRegistry, PageDocument, SchemaRegistry } from '#cms'
import type { ScenarioDefinition } from '#editor/virtual-room'

import { createPageDocument } from '#cms'
import { Editor } from '#editor'
import { RoomVirtualizer, scenarioActs } from '#editor/virtual-room'
import { defineComponent, field } from '#schema'

export const noteSchema = defineComponent({
  type: 'note',
  displayLabel: 'Note',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

export const panelSchema = defineComponent({
  type: 'panel',
  displayLabel: 'Panel',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Panel' }),
  slots: {
    items: { label: 'Items', allowedTypes: [noteSchema] },
  },
})

export const virtualRoomRegistry = {
  note: noteSchema,
  panel: panelSchema,
} satisfies SchemaRegistry

const act = scenarioActs<typeof virtualRoomRegistry>()

const panelStyle: CSSProperties = {
  padding: 24,
  background: '#f3f4f6',
  margin: '8px 0',
}

const panelTitleStyle: CSSProperties = { margin: 0 }

const noteStyle: CSSProperties = {
  padding: 12,
  background: 'white',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  margin: '8px 0',
}

function Panel({
  title,
  slots,
}: {
  title: string
  slots: { items: ReactNode }
}) {
  return (
    <section style={panelStyle}>
      <h2 style={panelTitleStyle}>{title}</h2>
      {slots.items}
    </section>
  )
}

function Note({ content }: { content: ReactNode }) {
  return <div style={noteStyle}>{content}</div>
}

export const virtualRoomComponentRegistry: ComponentRegistry<
  typeof virtualRoomRegistry
> = {
  note: { schema: noteSchema, component: Note },
  panel: { schema: panelSchema, component: Panel },
}

export const AGENT_USER = {
  name: 'Ada',
  color: '#7c3aed',
  kind: 'agent',
} as const

export const HUMAN_USER = { name: 'Mara', color: '#0369a1' }

export const VIRTUAL_PARTICIPANTS = [
  { id: 'agent', user: AGENT_USER },
  { id: 'human', user: HUMAN_USER },
]

export const TYPED_NOTE_TEXT = 'Typed live by the agent.'

const VISITOR_USER = { name: 'You', color: '#16a34a' }

export function createBuildScenario(): ScenarioDefinition {
  return {
    tracks: [
      {
        participant: 'agent',
        script: function* () {
          yield act.add({
            parent: 'root',
            component: 'panel',
            as: 'panel',
            name: 'Panel',
            props: { title: 'Built live' },
          })
          yield act.wait(0)
          yield act.add({
            parent: '@panel:items',
            component: 'note',
            as: 'note',
            name: 'Note',
          })
          yield act.type({
            node: '@note',
            path: 'content',
            text: TYPED_NOTE_TEXT,
            cps: 40,
          })
        },
      },
      {
        participant: 'human',
        script: function* () {
          yield act.waitFor({ ref: '@note' })
          yield act.pointer({ to: '@note', durationMs: 300 })
          yield act.wait(30_000)
        },
      },
    ],
  }
}

export const RECOVERY_PANEL_TITLE = 'Still here'

export function createInterruptedScenario(): ScenarioDefinition {
  return {
    tracks: [
      {
        participant: 'agent',
        script: function* () {
          yield act.add({
            parent: 'root',
            component: 'panel',
            as: 'panel',
            name: 'Panel',
            props: { title: 'Built live' },
          })
          yield act.wait(1_500)
          yield act.add({
            parent: '@panel:items',
            component: 'note',
            as: 'note',
            name: 'Note',
          })
          yield act.type({
            node: '@note',
            path: 'content',
            text: TYPED_NOTE_TEXT,
            cps: 40,
          })
          yield act.add({
            parent: 'root',
            component: 'panel',
            as: 'recovery',
            name: 'Recovered',
            props: { title: RECOVERY_PANEL_TITLE },
          })
        },
      },
    ],
  }
}

let activeDoc: PageDocument<SchemaRegistry> | null = null

export function getActiveVirtualRoomDoc() {
  if (!activeDoc) throw new Error('Virtual room story not mounted')
  return activeDoc
}

export function VirtualRoomStory({
  scenario,
}: {
  scenario: ScenarioDefinition
}) {
  const doc = useMemo(
    () =>
      createPageDocument({ ydoc: new Y.Doc(), registry: virtualRoomRegistry }),
    [],
  )
  useEffect(() => {
    activeDoc = doc
    return () => {
      if (activeDoc === doc) activeDoc = null
    }
  }, [doc])
  return (
    <RoomVirtualizer
      doc={doc}
      participants={VIRTUAL_PARTICIPANTS}
      visitor={VISITOR_USER}
      scenario={scenario}
    >
      <Editor registry={virtualRoomComponentRegistry} doc={doc} />
    </RoomVirtualizer>
  )
}
