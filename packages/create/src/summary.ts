import type { ResolvedOptions } from './options.ts'

import { devCommand } from './package-manager.ts'
import { APP_URL, localUrl } from './stack.ts'

type SummaryOptions = Pick<
  ResolvedOptions,
  'dir' | 'packageManager' | 'admin' | 'skipInstall' | 'skipDocker' | 'ports'
> & { backendVersion?: string }

export function summaryLines(options: SummaryOptions) {
  const lines = ['', `Your rblocks site is ready in ${options.dir}.`, '']
  if (options.backendVersion) {
    lines.push(
      `Backend ${options.backendVersion} is running at ${localUrl(options.ports.backend)}.`,
    )
  }
  lines.push('Next steps:', `  cd ${options.dir}`)
  if (options.skipInstall) lines.push(`  ${options.packageManager} install`)
  if (options.skipDocker) {
    lines.push(
      '  docker compose up -d, then follow "Start" in README.md to migrate and create the admin account and OAuth client',
    )
  }
  lines.push(
    `  ${devCommand(options.packageManager)}`,
    '',
    `Editor:  ${APP_URL}/rblocks/editor`,
    `Login:   ${options.admin?.email ?? 'the admin account you create'}`,
    `Mail:    ${localUrl(options.ports.mail)}`,
    `Traces:  ${localUrl(options.ports.jaeger)}`,
    `MCP:     ${APP_URL}/api/rblocks/mcp`,
    '',
  )
  return lines
}
