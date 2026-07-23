import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, assertType, beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { SlotContent } from '#schema'

import { type PropsOf, defineComponent, field } from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import { type ComponentRegistry, PageRenderer } from './index.js'
import { slotFixture } from './slot-fixture.js'
import { useSlotChildCount } from './use-slot-child-count.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

const stackSchema = defineComponent({
  type: 'stack',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    children: { label: 'Children' },
  },
})

const plainStackSchema = defineComponent({
  type: 'plainStack',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    children: { label: 'Children' },
  },
})

const twoSlotSchema = defineComponent({
  type: 'twoSlot',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    a: { label: 'A' },
    b: { label: 'B' },
  },
})

const renders = { stack: 0, plain: 0, twoSlot: 0 }

function TextComponent({ content }: PropsOf<typeof textSchema>) {
  return <span data-testid="text">{content}</span>
}

function StackComponent({ slots }: PropsOf<typeof stackSchema>) {
  renders.stack++
  const count = useSlotChildCount(slots, 'children')
  return (
    <div data-testid="stack" data-count={count}>
      {slots.children}
    </div>
  )
}

function PlainStackComponent({ slots }: PropsOf<typeof plainStackSchema>) {
  renders.plain++
  return <div data-testid="plain">{slots.children}</div>
}

function TwoSlotComponent({ slots }: PropsOf<typeof twoSlotSchema>) {
  renders.twoSlot++
  const count = useSlotChildCount(slots, 'a')
  return (
    <div data-testid="two-slot" data-count={count}>
      {slots.a}
      {slots.b}
    </div>
  )
}

const schemaRegistry = {
  text: textSchema,
  stack: stackSchema,
  plainStack: plainStackSchema,
  twoSlot: twoSlotSchema,
} satisfies SchemaRegistry

const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  text: { schema: textSchema, component: TextComponent },
  stack: { schema: stackSchema, component: StackComponent },
  plainStack: { schema: plainStackSchema, component: PlainStackComponent },
  twoSlot: { schema: twoSlotSchema, component: TwoSlotComponent },
}

function setup(type: 'stack' | 'plainStack' | 'twoSlot') {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  const nodeId = doc.addNode('root', type, { title: 'Stack' })
  render(<PageRenderer doc={doc} registry={componentRegistry} />)
  return { doc, nodeId, slotId: `${nodeId}:children` }
}

function stackCount() {
  return screen.getByTestId('stack').dataset['count']
}

describe('useSlotChildCount', () => {
  beforeEach(() => {
    renders.stack = 0
    renders.plain = 0
    renders.twoSlot = 0
  })

  afterEach(cleanup)

  it('tracks add and remove with exactly one consumer re-render each', () => {
    const { doc, slotId } = setup('stack')
    expect(stackCount()).toBe('0')

    let before = renders.stack
    let childA = ''
    act(() => {
      childA = doc.addNode(slotId, 'text', { content: 'a' })
    })
    expect(stackCount()).toBe('1')
    expect(renders.stack).toBe(before + 1)

    act(() => {
      doc.addNode(slotId, 'text', { content: 'b' })
    })
    expect(stackCount()).toBe('2')

    before = renders.stack
    act(() => {
      doc.deleteNode(childA)
    })
    expect(stackCount()).toBe('1')
    expect(renders.stack).toBe(before + 1)
  })

  it('does not re-render the consumer on reorder or child prop edits', () => {
    const { doc, slotId } = setup('stack')
    let childA = ''
    let childB = ''
    act(() => {
      childA = doc.addNode(slotId, 'text', { content: 'a' })
      childB = doc.addNode(slotId, 'text', { content: 'b' })
    })
    expect(stackCount()).toBe('2')

    const before = renders.stack
    act(() => {
      doc.moveNodeRelativeTo(childB, childA, 'before')
    })
    expect(renders.stack).toBe(before)

    act(() => {
      doc.updateNode(childA, { content: 'edited' })
    })
    expect(screen.getAllByTestId('text').map((el) => el.textContent)).toContain(
      'edited',
    )
    expect(renders.stack).toBe(before)
    expect(stackCount()).toBe('2')
  })

  it('does not re-render a consumer when a sibling slot changes', () => {
    const { doc, nodeId } = setup('twoSlot')
    const twoSlotCount = () => screen.getByTestId('two-slot').dataset['count']
    const before = renders.twoSlot

    act(() => {
      doc.addNode(`${nodeId}:b`, 'text', { content: 'b' })
    })
    expect(screen.getByTestId('text')).toHaveTextContent('b')
    expect(renders.twoSlot).toBe(before)
    expect(twoSlotCount()).toBe('0')

    act(() => {
      doc.addNode(`${nodeId}:a`, 'text', { content: 'a' })
    })
    expect(renders.twoSlot).toBe(before + 1)
    expect(twoSlotCount()).toBe('1')
  })

  it('does not re-render a slotted parent that does not consume counts', () => {
    const { doc, slotId } = setup('plainStack')
    const before = renders.plain

    act(() => {
      doc.addNode(slotId, 'text', { content: 'a' })
    })

    expect(screen.getByTestId('text')).toHaveTextContent('a')
    expect(renders.plain).toBe(before)
  })

  it('reads counts from fixtures and $counts and returns 0 for anything else', () => {
    type ProbeSlots = { children?: SlotContent<'children'> | null }
    function Probe({ slots }: { slots?: ProbeSlots | null }) {
      const count = useSlotChildCount(slots, 'children')
      return <div data-testid="probe" data-count={count} />
    }
    const probeCount = () => screen.getByTestId('probe').dataset['count']

    const { rerender } = render(
      <Probe
        slots={{
          children: slotFixture('children', [<i key="a" />, <i key="b" />]),
        }}
      />,
    )
    expect(probeCount()).toBe('2')

    rerender(
      <Probe
        slots={{ children: slotFixture('children', [<i key="a" />], 5) }}
      />,
    )
    expect(probeCount()).toBe('5')

    rerender(
      <Probe
        slots={
          {
            children: null,
            $counts: { children: 7 },
          } as unknown as ProbeSlots
        }
      />,
    )
    expect(probeCount()).toBe('7')

    rerender(<Probe slots={null} />)
    expect(probeCount()).toBe('0')

    rerender(<Probe />)
    expect(probeCount()).toBe('0')

    rerender(
      <Probe
        slots={{ children: (<i />) as unknown as SlotContent<'children'> }}
      />,
    )
    expect(probeCount()).toBe('0')
  })

  it('rejects unbranded records and unknown slot names at compile time', () => {
    type Slots = { children: SlotContent<'children'> }
    type Hook = typeof useSlotChildCount<Slots>

    assertType<Parameters<Hook>[1]>('children')
    assertType<Parameters<Hook>[0]>(null)
    assertType<Parameters<Hook>[0]>({ children: slotFixture('children') })

    // @ts-expect-error -- unknown slot names are rejected
    assertType<Parameters<Hook>[1]>('childrn')
    // @ts-expect-error -- unbranded records are rejected
    assertType<Parameters<Hook>[0]>({ children: <div /> })
  })
})
