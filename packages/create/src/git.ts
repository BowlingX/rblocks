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

function insideWorkTree(run: Runner, dir: string) {
  return (
    git(run, dir, ['rev-parse', '--is-inside-work-tree']).stdout.trim() ===
    'true'
  )
}

/** Commits the scaffold as the first commit of a new repository; a directory inside an existing work tree is left to that repository, and without git nothing is created. */
export function initRepository(
  run: Runner,
  dir: string,
  log: (line: string) => void,
): GitRepository | undefined {
  try {
    if (insideWorkTree(run, dir)) {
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
