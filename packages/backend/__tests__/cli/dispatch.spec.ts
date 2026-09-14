import { UsageError } from '@rblocks/cli-kit'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { CliModule, GroupSpec } from '#cli/lib/dispatch.js'

import { createGroup, dispatch } from '#cli/lib/dispatch.js'

const leafRun = vi.fn<(argv: string[]) => Promise<void>>()

function leaf(help: string): CliModule {
  return { help, run: leafRun }
}

const group = createGroup({
  path: 'rblocks user',
  commands: {
    create: { description: 'Create a user', load: async () => leaf('LEAF') },
  },
})

const root: GroupSpec = {
  path: 'rblocks',
  commands: {
    user: { description: 'Manage users', load: async () => group },
    migrate: { description: 'Apply migrations', load: async () => leaf('MIG') },
  },
  aliases: { 'create-user': 'user create' },
}

let printed: string[] = []

beforeEach(() => {
  printed = []
  leafRun.mockReset()
  leafRun.mockResolvedValue()
  vi.spyOn(process.stdout, 'write').mockImplementation((line) => {
    printed.push(String(line).trimEnd())
    return true
  })
})

describe('help', () => {
  test.each([[[]], [['--help']], [['-h']], [['help']]])(
    'prints the group listing for %j',
    async (argv) => {
      await dispatch(root, argv)
      expect(printed.join('\n')).toContain('Usage: rblocks <command>')
      expect(printed.join('\n')).toContain('create-user  user create')
      expect(leafRun).not.toHaveBeenCalled()
    },
  )

  test.each([[['help', 'user']], [['user', '--help']], [['user', 'help']]])(
    'reaches the nested group for %j',
    async (argv) => {
      await dispatch(root, argv)
      expect(printed.join('\n')).toContain('Usage: rblocks user <command>')
    },
  )

  test.each([[['help', 'user', 'create']], [['user', 'create', '--help']]])(
    'reaches the leaf for %j',
    async (argv) => {
      await dispatch(root, argv)
      expect(printed).toEqual(['LEAF'])
      expect(leafRun).not.toHaveBeenCalled()
    },
  )

  test('is not intercepted past the command name', async () => {
    await dispatch(root, ['migrate', '--current', '--help'])
    expect(leafRun).toHaveBeenCalledWith(['--current', '--help'])
  })
})

describe('dispatch', () => {
  test('forwards the remaining arguments to the leaf', async () => {
    await dispatch(root, ['user', 'create', '--email', 'a@b.c'])
    expect(leafRun).toHaveBeenCalledWith(['--email', 'a@b.c'])
  })

  test('resolves an alias to the same leaf', async () => {
    await dispatch(root, ['create-user', '--email', 'a@b.c'])
    expect(leafRun).toHaveBeenCalledWith(['--email', 'a@b.c'])
  })

  test('names the available commands on an unknown one', async () => {
    await expect(dispatch(root, ['nope'])).rejects.toThrow(
      'Unknown command "nope". Available: user, migrate',
    )
  })

  test('points an unknown verb at its own group', async () => {
    await expect(dispatch(root, ['user', 'nope'])).rejects.toMatchObject({
      hint: 'rblocks user --help',
    })
  })

  test('points a leaf usage error at the full command path', async () => {
    leafRun.mockRejectedValue(new UsageError('bad flag'))
    await expect(dispatch(root, ['user', 'create'])).rejects.toMatchObject({
      message: 'bad flag',
      hint: 'rblocks user create --help',
    })
  })

  test('leaves a non-usage failure alone', async () => {
    leafRun.mockRejectedValue(new Error('boom'))
    await expect(dispatch(root, ['migrate'])).rejects.toThrow('boom')
  })
})
