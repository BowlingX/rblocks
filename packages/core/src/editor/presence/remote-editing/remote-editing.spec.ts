import { describe, expect, it } from 'vitest'

import { CLIENT_GROUP_FIELD } from '#sync/client-group.js'
import { MAX_EDITING_TARGETS } from '#sync/editing-awareness.js'

import { awarenessOf } from '../__tests__/awareness.js'
import {
  computeRemoteEditingTargets,
  MAX_REMOTE_EDITING_TARGETS,
  NO_EDITING_TARGETS,
  readEditingClaims,
} from './remote-editing.js'

const USER = { name: 'Agent', color: '#123456' }

describe('computeRemoteEditingTargets', () => {
  it('reports remote node and field targets joined with the user', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: USER,
          editing: {
            doc: 'root',
            targets: [{ node: 'a' }, { node: 'b', path: 'content' }],
          },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      { name: 'Agent', color: '#123456', node: 'a', parallel: false },
      {
        name: 'Agent',
        color: '#123456',
        node: 'b',
        path: 'content',
        parallel: false,
      },
    ])
  })

  it("shows the own client's claims an agent holds on its behalf", () => {
    const awareness = awarenessOf([
      [
        1,
        {
          user: USER,
          editing: {
            doc: 'root',
            targets: [{ node: 'a' }, { node: 'b', via: 'WebMCP' }],
          },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      {
        name: 'Agent',
        color: '#123456',
        kind: 'agent',
        via: 'WebMCP',
        node: 'b',
        parallel: false,
      },
    ])
  })

  it('keeps a machine client its own actor even on a claim naming a via', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: { ...USER, kind: 'machine' },
          editing: { doc: 'root', targets: [{ node: 'a', via: 'WebMCP' }] },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      {
        name: 'Agent',
        color: '#123456',
        kind: 'machine',
        node: 'a',
        parallel: false,
      },
    ])
  })

  it('skips the own client', () => {
    const awareness = awarenessOf([
      [
        1,
        {
          user: USER,
          editing: { doc: 'root', targets: [{ node: 'a' }] },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toBe(
      NO_EDITING_TARGETS,
    )
  })

  it('skips the clients of the own group', () => {
    const editing = { doc: 'root', targets: [{ node: 'a' }] }
    const awareness = awarenessOf([
      [2, { user: USER, editing, [CLIENT_GROUP_FIELD]: 'editor' }],
      [3, { user: USER, editing, [CLIENT_GROUP_FIELD]: 'other' }],
    ])
    awareness.setLocalStateField(CLIENT_GROUP_FIELD, 'editor')
    expect(
      computeRemoteEditingTargets(awareness, 'root').map((t) => t.node),
    ).toEqual(['a'])
    awareness.setLocalStateField(CLIENT_GROUP_FIELD, 'mine')
    expect(computeRemoteEditingTargets(awareness, 'root')[0]?.parallel).toBe(
      true,
    )
  })

  it('skips states with an invalid user or editing shape', () => {
    const awareness = awarenessOf([
      [98, { editing: { doc: 'root', targets: [{ node: 'a' }] } }],
      [99, { user: USER, editing: { doc: 'root', targets: 'a' } }],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toBe(
      NO_EDITING_TARGETS,
    )
  })

  it('filters states published for another doc key', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: USER,
          editing: { doc: 'symbol-1', targets: [{ node: 'a' }] },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toBe(
      NO_EDITING_TARGETS,
    )
  })

  it('drops a field target when the same client also claims the whole node', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: USER,
          editing: {
            doc: 'root',
            targets: [{ node: 'a', path: 'content' }, { node: 'a' }],
          },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      { name: 'Agent', color: '#123456', node: 'a', parallel: false },
    ])
  })

  it('clusters the same target from several clients into one parallel marker', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: { name: 'Late', color: '#999999' },
          editing: { doc: 'root', targets: [{ node: 'a', path: 'content' }] },
        },
      ],
      [
        98,
        {
          user: { name: 'Early', color: '#654321' },
          editing: { doc: 'root', targets: [{ node: 'a', path: 'content' }] },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      {
        name: 'Early',
        color: '#654321',
        node: 'a',
        path: 'content',
        parallel: true,
      },
    ])
  })

  it('keeps distinct targets on the same node separate', () => {
    const awareness = awarenessOf([
      [
        98,
        {
          user: USER,
          editing: { doc: 'root', targets: [{ node: 'a' }] },
        },
      ],
      [
        99,
        {
          user: { name: 'Other', color: '#654321' },
          editing: { doc: 'root', targets: [{ node: 'a', path: 'content' }] },
        },
      ],
    ])
    const targets = computeRemoteEditingTargets(awareness, 'root')
    expect(targets).toHaveLength(2)
    expect(targets.every((target) => !target.parallel)).toBe(true)
  })

  it('skips a client publishing more targets than the cap', () => {
    const targets = Array.from({ length: MAX_EDITING_TARGETS + 1 }, (_, i) => ({
      node: `node-${i}`,
    }))
    const awareness = awarenessOf([
      [99, { user: USER, editing: { doc: 'root', targets } }],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toBe(
      NO_EDITING_TARGETS,
    )
  })

  it('bounds the markers read across all clients', () => {
    const states: [number, Record<string, unknown>][] = []
    for (let client = 2; client < 22; client++) {
      const targets = Array.from({ length: MAX_EDITING_TARGETS }, (_, i) => ({
        node: `node-${client}-${i}`,
      }))
      states.push([client, { user: USER, editing: { doc: 'root', targets } }])
    }
    expect(
      computeRemoteEditingTargets(awarenessOf(states), 'root'),
    ).toHaveLength(MAX_REMOTE_EDITING_TARGETS)
  })

  it('still clusters a claim on a shown marker once the cap is reached', () => {
    const claims = (client: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({ node: `node-${client}-${i}` }))
    const states: [number, Record<string, unknown>][] = []
    let shown = 0
    for (let client = 2; shown < MAX_REMOTE_EDITING_TARGETS - 1; client++) {
      const count = Math.min(
        MAX_EDITING_TARGETS,
        MAX_REMOTE_EDITING_TARGETS - 1 - shown,
      )
      states.push([
        client,
        {
          user: USER,
          editing: { doc: 'root', targets: claims(client, count) },
        },
      ])
      shown += count
    }
    states.push([
      999,
      {
        user: USER,
        editing: {
          doc: 'root',
          targets: [{ node: 'node-999-0' }, { node: 'node-2-0' }],
        },
      },
    ])

    const targets = computeRemoteEditingTargets(awarenessOf(states), 'root')
    expect(targets).toHaveLength(MAX_REMOTE_EDITING_TARGETS)
    expect(targets.find((target) => target.node === 'node-2-0')).toMatchObject({
      parallel: true,
    })
  })

  it('clusters a later peer onto a shown marker after earlier peers filled the cap', () => {
    const states: [number, Record<string, unknown>][] = []
    for (
      let client = 2;
      states.length * MAX_EDITING_TARGETS < MAX_REMOTE_EDITING_TARGETS;
      client++
    ) {
      const targets = Array.from({ length: MAX_EDITING_TARGETS }, (_, i) => ({
        node: `node-${client}-${i}`,
      }))
      states.push([client, { user: USER, editing: { doc: 'root', targets } }])
    }
    states.push([
      999,
      { user: USER, editing: { doc: 'root', targets: [{ node: 'node-2-0' }] } },
    ])

    const targets = computeRemoteEditingTargets(awarenessOf(states), 'root')
    expect(targets).toHaveLength(MAX_REMOTE_EDITING_TARGETS)
    expect(targets.find((target) => target.node === 'node-2-0')).toMatchObject({
      parallel: true,
    })
  })

  it('trims a claim via and treats a blank one as absent', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: USER,
          editing: {
            doc: 'root',
            targets: [
              { node: 'a', via: '  WebMCP  ' },
              { node: 'b', via: '   ' },
            ],
          },
        },
      ],
    ])
    expect(computeRemoteEditingTargets(awareness, 'root')).toEqual([
      {
        name: 'Agent',
        color: '#123456',
        kind: 'agent',
        via: 'WebMCP',
        node: 'a',
        parallel: false,
      },
      { name: 'Agent', color: '#123456', node: 'b', parallel: false },
    ])
  })

  it('sorts by node and path for stable comparison', () => {
    const awareness = awarenessOf([
      [
        99,
        {
          user: USER,
          editing: { doc: 'root', targets: [{ node: 'b' }, { node: 'a' }] },
        },
      ],
      [
        98,
        {
          user: USER,
          editing: { doc: 'root', targets: [{ node: 'z' }] },
        },
      ],
    ])
    expect(
      computeRemoteEditingTargets(awareness, 'root').map(
        (target) => target.node,
      ),
    ).toEqual(['a', 'b', 'z'])
  })
})

describe('readEditingClaims', () => {
  const state = {
    user: { name: 'Ada', color: '#123456' },
    editing: {
      doc: 'root',
      targets: [{ node: 'a' }, { node: 'b', path: 'title', via: 'Claude' }],
    },
  }

  it("reads one peer's claims, an agent's claim shown as the agent", () => {
    expect(readEditingClaims(state, 'root')).toEqual([
      { name: 'Ada', color: '#123456', node: 'a' },
      {
        name: 'Ada',
        color: '#123456',
        kind: 'agent',
        via: 'Claude',
        node: 'b',
        path: 'title',
      },
    ])
  })

  it('keeps only agent claims of the own client and none of another doc', () => {
    expect(readEditingClaims(state, 'root', true)).toMatchObject([
      { node: 'b', via: 'Claude' },
    ])
    expect(readEditingClaims(state, 'symbol-1')).toEqual([])
    expect(readEditingClaims({ editing: state.editing }, 'root')).toEqual([])
  })
})
