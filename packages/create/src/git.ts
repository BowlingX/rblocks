import type { Runner } from './run.ts'

import { runChecked } from './run.ts'
import { SETUP_FILE } from './setup.ts'

export type GitRepository = 'committed' | 'uncommitted'

const COMMIT_MESSAGE = 'Initial commit from create-rblocks'

function isMissingBinary(error: unknown) {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

function git(run: Runner, dir: string, args: string[]) {
  return run('git', args, { cwd: dir, capture: true })
}

const asks = (run: Runner, dir: string, question: string) =>
  git(run, dir, ['rev-parse', question])

/** The repository `dir` is in: one around it, or its own from an earlier run. */
function repositoryOf(run: Runner, dir: string) {
  if (asks(run, dir, '--is-inside-work-tree').stdout.trim() !== 'true') {
    return 'none'
  }
  if (asks(run, dir, '--show-cdup').stdout.trim() !== '') return 'around'
  return asks(run, dir, 'HEAD').status === 0 ? 'committed' : 'started'
}

/** Commits the scaffold as the first commit of a new repository; a directory inside an existing work tree is left to that repository, and without git nothing is created. */
export function initRepository(
  run: Runner,
  dir: string,
  log: (line: string) => void,
): GitRepository | undefined {
  try {
    const repository = repositoryOf(run, dir)
    if (repository === 'committed') return repository
    if (repository === 'around') {
      log('The directory is inside a git repository; skipped git init')
      return
    }
  } catch (error) {
    if (!isMissingBinary(error)) throw error
    log('git is not installed; skipped git init')
    return
  }
  const checked = { cwd: dir, capture: true }
  runChecked(run, 'git', ['init', '--initial-branch=main'], checked)
  runChecked(run, 'git', ['add', '-A', '--', '.', `:!${SETUP_FILE}`], checked)
  const commit = git(run, dir, ['commit', '--quiet', '-m', COMMIT_MESSAGE])
  if (commit.status === 0) return 'committed'
  log(
    `Created a git repository, but the first commit failed (${commit.stderr.trim()}); commit the files yourself`,
  )
  return 'uncommitted'
}
