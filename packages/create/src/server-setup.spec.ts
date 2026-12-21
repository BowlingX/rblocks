import { execFileSync, spawnSync } from 'node:child_process'
import { beforeEach, expect, test, vi } from 'vitest'

import { protectDeployKey } from '../templates/features/vps/files/deploy/server/setup.ts'

vi.mock('node:child_process')

interface Environment {
  protection_rules: { type: string }[]
  deployment_branch_policy: { custom_branch_policies: boolean } | null
}

const UNPROTECTED: Environment = {
  protection_rules: [],
  deployment_branch_policy: null,
}
const CHOSEN_BRANCHES: Environment = {
  protection_rules: [{ type: 'branch_policy' }],
  deployment_branch_policy: { custom_branch_policies: true },
}

interface Repository {
  environment: Environment
  branches: string[]
  hasEnvironments?: boolean
}

function github({ environment, branches, hasEnvironments = true }: Repository) {
  const state = { environment, branches: [...branches], failing: false }
  const answer = (args: readonly string[]) => {
    const method = args.includes('--method')
      ? args[args.indexOf('--method') + 1]
      : 'GET'
    const listsBranches = args.some((arg) =>
      arg.endsWith('/deployment-branch-policies'),
    )
    if (method === 'PUT') {
      if (hasEnvironments) state.environment = CHOSEN_BRANCHES
      return '{}'
    }
    if (method === 'POST') {
      if (state.failing) throw new Error('HTTP 502')
      state.branches.push('main')
      return '{}'
    }
    return JSON.stringify(
      listsBranches
        ? { total_count: state.branches.length }
        : state.environment,
    )
  }
  vi.mocked(execFileSync).mockImplementation((_file, args) => answer(args!))
  vi.mocked(spawnSync).mockImplementation(
    (_file, args) => ({ status: 0, stdout: answer(args!) }) as never,
  )
  return state
}

beforeEach(() => {
  vi.resetAllMocks()
})

test('only main can deploy to an environment nothing protects yet', () => {
  const state = github({ environment: UNPROTECTED, branches: [] })
  expect(protectDeployKey()).toBe(true)
  expect(state.branches).toEqual(['main'])
})

test('running it again allows main when the first run stopped before that', () => {
  const state = github({ environment: UNPROTECTED, branches: [] })
  state.failing = true
  expect(() => protectDeployKey()).toThrow('HTTP 502')
  state.failing = false
  expect(protectDeployKey()).toBe(true)
  expect(state.branches).toEqual(['main'])
})

test.each([
  ['other branches', CHOSEN_BRANCHES, ['release']],
  [
    'reviewers instead of branches',
    {
      protection_rules: [{ type: 'required_reviewers' }],
      deployment_branch_policy: null,
    },
    [],
  ],
])(
  'an environment that already allows %s stays as it is',
  (_, environment, branches) => {
    const state = github({ environment, branches })
    expect(protectDeployKey()).toBe(true)
    expect(state).toMatchObject({ environment, branches })
  },
)

test('a plan without protected environments leaves the key unprotected', () => {
  const state = github({
    environment: UNPROTECTED,
    branches: [],
    hasEnvironments: false,
  })
  expect(protectDeployKey()).toBe(false)
  expect(state.branches).toEqual([])
})
