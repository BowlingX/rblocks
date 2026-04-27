import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

type StatsLike = {
  stats: { value: string; label: string }[]
}

test('should trigger observeDeep when modifying nested object property in array', () => {
  const ymap = doc.getMap('statsTest')
  const proxy = createYMapProxy<StatsLike>(ymap, config)

  // Initialize with stats array
  proxy.stats = [
    { value: '10K+', label: 'Users' },
    { value: '99.9%', label: 'Uptime' },
  ]

  // Track observeDeep events
  const events: Y.YMapEvent<unknown>[] = []
  ymap.observeDeep((evts) => {
    events.push(...(evts as Y.YMapEvent<unknown>[]))
  })

  // Modify nested property: stats[0].value
  proxy.stats[0]!.value = '20K+'

  // Verify the change was made
  expect(proxy.stats[0]!.value).toBe('20K+')

  // Verify observeDeep was triggered
  expect(events.length).toBeGreaterThan(0)
})

test('should trigger observeDeep when observing from document values level (real structure)', () => {
  // This mimics the actual document structure:
  // values (Y.Map) <- observed here
  //   └── nodeId (Y.Map)
  //         └── props (Y.Map) <- proxy wraps this
  //               └── stats (Y.Array)
  //                     └── 0 (Y.Map)
  //                           └── value (string)

  const values = doc.getMap<Y.Map<unknown>>('values')
  const nodeId = 'test-node-123'

  // Create node structure
  const propsMap = new Y.Map<unknown>()
  const nodeMap = new Y.Map<unknown>([
    ['type', 'Stats'],
    ['props', propsMap],
  ])
  values.set(nodeId, nodeMap)

  // Create proxy for the props map (as document.getNode does)
  const proxy = createYMapProxy<StatsLike>(propsMap, config)

  // Initialize with stats array
  proxy.stats = [
    { value: '10K+', label: 'Users' },
    { value: '99.9%', label: 'Uptime' },
  ]

  // Track observeDeep events on the VALUES map (as Ytree does)
  const eventPaths: (string | number)[][] = []
  values.observeDeep((evts) => {
    for (const evt of evts) {
      eventPaths.push(evt.path.slice())
    }
  })

  // Modify nested property: stats[0].value
  proxy.stats[0]!.value = '20K+'

  // Verify the change was made
  expect(proxy.stats[0]!.value).toBe('20K+')

  // Verify observeDeep was triggered
  expect(eventPaths.length).toBeGreaterThan(0)

  // Verify the path starts with the nodeId so Ytree can extract it
  const hasPathWithNodeId = eventPaths.some(
    (path) => path.length > 0 && path[0] === nodeId,
  )
  expect(hasPathWithNodeId).toBe(true)
})

test('should trigger observeDeep when modifying any nested property', () => {
  const ymap = doc.getMap('statsTest2')
  const proxy = createYMapProxy<StatsLike>(ymap, config)

  proxy.stats = [{ value: 'initial', label: 'test' }]

  const changes: string[] = []
  ymap.observeDeep(() => {
    changes.push('changed')
  })

  // Test different modification patterns
  proxy.stats[0]!.value = 'new value'
  expect(changes.length).toBe(1)

  proxy.stats[0]!.label = 'new label'
  expect(changes.length).toBe(2)
})

test('should allow reading modified value immediately after set', () => {
  const ymap = doc.getMap('statsTest3')
  const proxy = createYMapProxy<StatsLike>(ymap, config)

  proxy.stats = [{ value: 'original', label: 'test' }]

  // This pattern simulates what happens when a form field changes
  const statItem = proxy.stats[0]!
  statItem.value = 'modified'

  // Should be able to read back the modified value
  expect(statItem.value).toBe('modified')
  expect(proxy.stats[0]!.value).toBe('modified')
})

test('should handle multiple rapid updates to same nested property', () => {
  const ymap = doc.getMap('statsTest4')
  const proxy = createYMapProxy<StatsLike>(ymap, config)

  proxy.stats = [{ value: '0', label: 'counter' }]

  const events: unknown[] = []
  ymap.observeDeep((evts) => {
    events.push(evts)
  })

  // Simulate rapid typing
  proxy.stats[0]!.value = '1'
  proxy.stats[0]!.value = '12'
  proxy.stats[0]!.value = '123'

  expect(proxy.stats[0]!.value).toBe('123')
  expect(events.length).toBe(3)
})
