import { expect, test } from 'vitest'

import type { Ask, CheckResult, Machine } from './checks.ts'

import { runChecks } from './checks.ts'

const GIB = 1024 ** 3

/** Answers a command by the first entry it starts with; everything else fails. */
function answering(
  answers: Record<string, Awaited<ReturnType<Ask>>>,
  machine: Partial<Machine> = {},
): Machine {
  return {
    ask: (command, args) => {
      const call = [command, ...args].join(' ')
      const answer = Object.entries(answers).find(([start]) =>
        call.startsWith(start),
      )
      return Promise.resolve(answer?.[1] ?? { problem: 'failed' })
    },
    nodeVersion: '24.1.0',
    packageManager: { name: 'pnpm', version: '12.1.0' },
    freeBytes: () => Promise.resolve(50 * GIB),
    ...machine,
  }
}

async function check(machine: Machine) {
  const results = new Map<string, CheckResult>()
  const order: string[] = []
  await runChecks((item) => {
    results.set(item.id, item)
    order.push(item.state)
  }, machine)
  const problems = [...results.values()].flatMap((item) =>
    'problem' in item ? [[item.id, item.state, item.problem]] : [],
  )
  return { results, order, problems }
}

const everything = {
  'git --version': { out: 'git version 2.54.0' },
  'docker version': { out: '29.8.2' },
  'docker manifest': { out: '{}' },
  'pnpm view': { out: '0.43.2' },
}

test('a machine with everything passes, each check announced first', async () => {
  const { problems, order, results } = await check(answering(everything))
  expect(problems).toEqual([])
  expect(order.slice(0, 7)).toEqual(Array.from({ length: 7 }, () => 'checking'))
  expect(results.get('git')).toMatchObject({ state: 'ok', detail: '2.54.0' })
})

test('a bare machine learns what is missing and where to get it', async () => {
  const none = { problem: 'missing' as const }
  const { problems, results } = await check(
    answering(
      { git: none, docker: none, npm: none },
      {
        nodeVersion: '20.0.0',
        packageManager: { name: 'npm', version: undefined },
        freeBytes: () => Promise.resolve(GIB),
      },
    ),
  )
  expect(problems).toEqual([
    ['node', 'missing', 'outdated'],
    ['packageManager', 'missing', 'missing'],
    ['git', 'warning', 'missing'],
    ['docker', 'missing', 'missing'],
    ['packages', 'missing', 'missing'],
    ['image', 'missing', 'missing'],
    ['disk', 'missing', 'low'],
  ])
  expect(results.get('docker')).toHaveProperty('help')
})

test.each([
  ['denied', 'ERR_PNPM_FETCH_404  GET https://registry: Not Found - 404'],
  ['denied', 'errors: denied: requested access to the resource is denied'],
  ['timeout', 'getaddrinfo ENOTFOUND registry.npmjs.org'],
  ['timeout', 'dial tcp: lookup ghcr.io: no such host'],
  ['failed', 'something else'],
] as const)('reads %s from "%s"', async (problem, said) => {
  const failed = { problem: 'failed' as const, said }
  const { problems } = await check(
    answering({
      ...everything,
      'docker manifest': failed,
      'pnpm view': failed,
    }),
  )
  expect(problems).toEqual([
    ['packages', 'missing', problem],
    ['image', 'missing', problem],
  ])
})

test('tells a stopped Docker and a silent network from missing access', async () => {
  const silent = { problem: 'timeout' as const }
  const { problems } = await check(
    answering({
      'git --version': { out: 'git version 2.54.0' },
      'docker version': { problem: 'failed' },
      'docker manifest': silent,
      'pnpm view': silent,
    }),
  )
  expect(problems).toEqual([
    ['docker', 'missing', 'stopped'],
    ['packages', 'missing', 'timeout'],
    ['image', 'missing', 'timeout'],
  ])
})
