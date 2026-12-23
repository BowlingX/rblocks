import { messageOf } from '@rblocks/cli-kit'
import { homedir } from 'node:os'

import type { AppAddress } from '../args.ts'
import type { Feature } from '../features.ts'
import type { NewSite } from './protocol.ts'

import { ownVersion } from '../versions.ts'
import { openBridge, type Send } from './bridge.ts'
import { preferredPackageManager, runChecks } from './checks.ts'
import { launch } from './process-group.ts'
import { Command, offeredFeatures } from './protocol.ts'
import { appSession } from './session.ts'
import { localSite } from './site.ts'

interface AppModeOptions {
  address: AppAddress
  cli: string
  available: Feature[]
}

const createCommand = (cli: string) => (site: NewSite) => ({
  command: process.execPath,
  args: [
    cli,
    site.dir,
    '--no-interaction',
    `--admin-email=${site.adminEmail}`,
    `--package-manager=${preferredPackageManager().name}`,
    ...site.with.map((name) => `--with=${name}`),
    ...Object.entries(site.input).map(
      ([name, value]) => `--input=${name}=${value}`,
    ),
  ],
})

async function open(
  options: AppModeOptions,
  onCommand: (data: string) => void,
) {
  const { port } = options.address
  try {
    return await openBridge({
      ...options.address,
      onCommand,
      onConnection: (isConnected) =>
        console.log(
          isConnected
            ? 'Connected to the rblocks app. Continue there.'
            : 'Waiting for the rblocks app.',
        ),
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
    throw new Error(
      `Port ${port} is in use. Make a new command in the rblocks app and paste that one.`,
      { cause: error },
    )
  }
}

/** Lets the rblocks app on this machine check, create, start and stop sites until the terminal closes. */
export async function runAppMode(options: AppModeOptions) {
  const receive = (data: string) => {
    try {
      void session.handle(Command.parse(JSON.parse(data)))
    } catch (error) {
      console.error(`Ignored a message of the app: ${messageOf(error)}`)
    }
  }
  const bridge = await open(options, receive)
  const send: Send = (event) => {
    if (event.type === 'output') process.stdout.write(event.text)
    bridge.send(event)
  }
  const session = appSession({
    send,
    launch,
    localSite,
    createCommand: createCommand(options.cli),
    async runChecks() {
      await runChecks((item) => send({ type: 'check', item }))
      send({ type: 'checked' })
    },
  })
  const leave = async () => {
    await session.close()
    bridge.close()
    process.exit(0)
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.once(signal, () => void leave())
  }
  console.log('Keep this window open while you work on your site.')
  console.log('Waiting for the rblocks app.')
  send({
    type: 'welcome',
    run: bridge.run,
    version: ownVersion(),
    home: homedir(),
  })
  send({ type: 'features', features: offeredFeatures(options.available) })
}
