import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const NAMESPACE = 'rblocks-e2e'
const SITE_PORT = 3000

/** The kind cluster the tests run against, `rblocks-e2e` unless `E2E_CLUSTER` names another. */
export const CLUSTER_NAME = process.env['E2E_CLUSTER'] ?? 'rblocks-e2e'

export type Release = 'a' | 'b'

export interface SitePod {
  name: string
  ip: string
  release: Release
}

interface PodList {
  items: {
    metadata: { name: string; deletionTimestamp?: string }
    spec: { containers: { image: string }[] }
    status: {
      phase: string
      podIP?: string
      conditions?: { type: string; status: string }[]
    }
  }[]
}

interface Forward {
  url: string
  close: () => void
}

const releaseOf = (image = '') => image.replace(/^.*:e2e-/u, '') as Release

const serving = ({ metadata, status }: PodList['items'][number]) =>
  status.phase === 'Running' &&
  metadata.deletionTimestamp === undefined &&
  (status.conditions ?? []).some(
    (condition) => condition.type === 'Ready' && condition.status === 'True',
  )

export class Cluster {
  readonly #context: string
  readonly #forwards = new Map<string, Promise<Forward>>()

  constructor(name = CLUSTER_NAME) {
    this.#context = `kind-${name}`
  }

  async kubectl(...args: string[]) {
    const { stdout } = await run('kubectl', this.#args(args), {
      maxBuffer: 32 * 1024 * 1024,
    })
    return stdout.trim()
  }

  async forward(target: string, port: number, localPort = 0) {
    const key = `${target}:${port}:${localPort}`
    const opened =
      this.#forwards.get(key) ?? this.#open(target, port, localPort)
    this.#forwards.set(key, opened)
    return (await opened).url
  }

  siteUrl(pod: SitePod) {
    return this.forward(`pod/${pod.name}`, SITE_PORT)
  }

  async secret(name: string) {
    const { data } = JSON.parse(
      await this.kubectl('get', 'secret', name, '-o', 'json'),
    ) as { data: Record<string, string> }
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        Buffer.from(value, 'base64').toString(),
      ]),
    )
  }

  valkey(...args: string[]) {
    return this.kubectl(
      'exec',
      'deployment/valkey',
      '--',
      'valkey-cli',
      ...args,
    )
  }

  async gate(action: 'open' | 'close') {
    const control = await this.forward('svc/gate', 9090)
    await fetch(`${control}/${action}`, { method: 'POST' })
  }

  async sitePods(): Promise<SitePod[]> {
    const list = JSON.parse(
      await this.kubectl('get', 'pods', '-l', 'app=site', '-o', 'json'),
    ) as PodList
    return list.items.filter(serving).map(({ metadata, spec, status }) => ({
      name: metadata.name,
      ip: status.podIP ?? '',
      release: releaseOf(spec.containers[0]?.image),
    }))
  }

  async release() {
    return releaseOf(
      await this.kubectl(
        'get',
        'deployment/site',
        '-o',
        'jsonpath={.spec.template.spec.containers[0].image}',
      ),
    )
  }

  async rollOut(release: Release) {
    await this.kubectl(
      'set',
      'image',
      'deployment/site',
      `site=rblocks-frontend:e2e-${release}`,
    )
    await this.kubectl('rollout', 'status', 'deployment/site', '--timeout=300s')
  }

  async close() {
    for (const opened of await Promise.allSettled(this.#forwards.values())) {
      if (opened.status === 'fulfilled') opened.value.close()
    }
  }

  #open(target: string, port: number, localPort: number) {
    const child = spawn(
      'kubectl',
      this.#args([
        'port-forward',
        '--address',
        '127.0.0.1',
        target,
        `${localPort || ''}:${port}`,
      ]),
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    return new Promise<Forward>((resolve, reject) => {
      let errors = ''
      child.stderr.on('data', (chunk: Buffer) => {
        errors += chunk.toString()
      })
      child.stdout.on('data', (chunk: Buffer) => {
        const local = /Forwarding from 127\.0\.0\.1:(\d+)/u.exec(
          chunk.toString(),
        )
        if (local) {
          resolve({
            url: `http://127.0.0.1:${local[1]}`,
            close: () => child.kill(),
          })
        }
      })
      child.on('exit', (code) =>
        reject(
          new Error(`port-forward to ${target} ended (${code}): ${errors}`),
        ),
      )
    })
  }

  #args(args: string[]) {
    return ['--context', this.#context, '-n', NAMESPACE, ...args]
  }
}
