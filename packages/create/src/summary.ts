import type { GitRepository } from './git.ts'
import type { ResolvedOptions } from './options.ts'

import { devCommand, LOCKFILES } from './package-manager.ts'
import { localUrl } from './stack.ts'

type SummaryOptions = Pick<
  ResolvedOptions,
  | 'dir'
  | 'packageManager'
  | 'admin'
  | 'skipInstall'
  | 'skipDocker'
  | 'ports'
  | 'features'
> & {
  backendVersion?: string
  git?: GitRepository | undefined
}

const GIT_LINES: Record<GitRepository, string> = {
  committed:
    'The scaffold is the first commit of a new git repository on main.',
  uncommitted:
    'A new git repository on main holds the scaffold; commit it before pushing.',
}

function installLine({ packageManager, git }: SummaryOptions) {
  const install = `  ${packageManager} install`
  return git ? `${install}, then commit ${LOCKFILES[packageManager]}` : install
}

export function featureSteps(features: SummaryOptions['features']) {
  return features.flatMap((feature) =>
    feature.nextSteps.length > 0
      ? [
          `Next steps for ${feature.name}:`,
          ...feature.nextSteps.map((step) => `  ${step}`),
          '',
        ]
      : [],
  )
}

export function summaryLines(options: SummaryOptions) {
  const appUrl = localUrl(options.ports.app)
  const lines = ['', `Your rblocks site is ready in ${options.dir}.`, '']
  if (options.git) lines.push(GIT_LINES[options.git])
  if (options.backendVersion) {
    lines.push(
      `Backend ${options.backendVersion} is running at ${localUrl(options.ports.backend)}.`,
    )
  }
  lines.push('Next steps:', `  cd ${options.dir}`)
  if (options.skipInstall) lines.push(installLine(options))
  if (options.skipDocker) {
    lines.push(
      '  docker compose up -d, then follow "Start" in README.md to migrate and create the admin account and OAuth client',
    )
  }
  lines.push(
    `  ${devCommand(options.packageManager)}`,
    '',
    `Editor:  ${appUrl}/rblocks/editor`,
    `Login:   ${options.admin?.email ?? 'the admin account you create'}`,
    `Mail:    ${localUrl(options.ports.mail)}`,
    `Traces:  ${localUrl(options.ports.jaeger)}`,
    `MCP:     ${appUrl}/api/rblocks/mcp`,
    '',
    ...featureSteps(options.features),
  )
  return lines
}
