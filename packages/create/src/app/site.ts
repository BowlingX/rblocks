import { devCommand } from '../package-manager.ts'
import { readProject } from '../project.ts'

const REQUEST_TIMEOUT_MS = 60_000
const READY_TIMEOUT_MS = 240_000
const POLL_MS = 1000

/** The address and dev command of a site on this machine. */
export function localSite(dir: string) {
  const project = readProject(dir, {
    oauthClientId: undefined,
    backendImage: undefined,
    packageManager: undefined,
  })
  const [command = '', ...args] = devCommand(project.packageManager).split(' ')
  return {
    url: project.env['BLOCKS_SELF_URL'] ?? 'http://localhost:3000',
    command,
    args,
  }
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

async function answers(url: string, fetchFn: typeof fetch) {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const response = await fetchFn(url, { signal }).catch(() => null)
  return response?.status
}

/** Waits until the native app can connect to the site; false when it couldn't in time or `isOver`. */
export async function siteIsReady(
  url: string,
  isOver: () => boolean,
  fetchFn: typeof fetch = fetch,
  deadline = Date.now() + READY_TIMEOUT_MS,
): Promise<boolean> {
  if (isOver() || Date.now() > deadline) return false
  if ((await answers(`${url}/.well-known/rblocks`, fetchFn)) === 200) {
    return !isOver()
  }
  await wait(POLL_MS)
  return siteIsReady(url, isOver, fetchFn, deadline)
}
