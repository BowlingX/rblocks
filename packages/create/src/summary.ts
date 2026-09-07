import type { ResolvedOptions } from './options.ts'

import { devCommand } from './package-manager.ts'
import { APP_URL, BACKEND_URL, MAIL_URL } from './stack.ts'

type SummaryOptions = Pick<
  ResolvedOptions,
  'dir' | 'packageManager' | 'admin' | 'skipInstall' | 'skipDocker'
> & { backendVersion?: string }

export function summaryLines(options: SummaryOptions) {
  const lines = ['', `Your rblocks site is ready in ${options.dir}.`, '']
  if (options.backendVersion) {
    lines.push(
      `Backend ${options.backendVersion} is running at ${BACKEND_URL}.`,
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
    `Mail:    ${MAIL_URL}`,
    `MCP:     ${APP_URL}/api/rblocks/mcp`,
    '',
  )
  return lines
}
