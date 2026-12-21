import { Cluster } from './cluster.js'

/** Puts the cluster back on release A with the backend reachable, as a run that failed halfway may have left it. */
export default async function globalSetup() {
  const cluster = new Cluster()
  try {
    if ((await cluster.release()) !== 'a') await cluster.rollOut('a')
    await cluster.gate('open')
  } finally {
    await cluster.close()
  }
}
