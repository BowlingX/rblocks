import { test as base } from '@playwright/test'

import { Cluster, CLUSTER_NAME } from './cluster.js'
import { Cms } from './cms.js'
import { FakeCdn } from './fake-cdn.js'
import { Jaeger } from './jaeger.js'

const BACKEND_PORT = 19_005

interface TestServices {
  gate: Cluster['gate']
}

interface WorkerServices {
  clusterName: string
  cluster: Cluster
  cms: Cms
  cdn: FakeCdn
  jaeger: Jaeger
  revalidateSecret: string
}

export const test = base.extend<TestServices, WorkerServices>({
  clusterName: [CLUSTER_NAME, { scope: 'worker', option: true }],
  cluster: [
    async ({ clusterName }, provide) => {
      const cluster = new Cluster(clusterName)
      await provide(cluster)
      await cluster.close()
    },
    { scope: 'worker' },
  ],
  cms: [
    async ({ cluster }, provide) => {
      const [backend, writer] = await Promise.all([
        cluster.forward('svc/backend', 9005, BACKEND_PORT),
        cluster.secret('e2e-writer'),
      ])
      const cms = new Cms(
        backend,
        writer['CLIENT_ID'] ?? '',
        writer['CLIENT_SECRET'] ?? '',
      )
      await cms.schemaSynced()
      await provide(cms)
    },
    { scope: 'worker' },
  ],
  cdn: [
    async ({ cluster }, provide) => {
      const [edge, api] = await Promise.all([
        cluster.forward('svc/fake-cdn', 8080),
        cluster.forward('svc/fake-cdn', 8788),
      ])
      await provide(
        new FakeCdn(edge, api, (...args) => cluster.valkey(...args)),
      )
    },
    { scope: 'worker' },
  ],
  jaeger: [
    async ({ cluster }, provide) => {
      await provide(new Jaeger(await cluster.forward('svc/jaeger', 16_686)))
    },
    { scope: 'worker' },
  ],
  revalidateSecret: [
    async ({ cluster }, provide) => {
      await provide(
        (await cluster.secret('site'))['BLOCKS_REVALIDATE_SECRET'] ?? '',
      )
    },
    { scope: 'worker' },
  ],
  gate: async ({ cluster }, provide) => {
    await provide((action) => cluster.gate(action))
    await cluster.gate('open')
  },
})

export { expect } from '@playwright/test'
