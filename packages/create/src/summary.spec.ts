import { describe, expect, test } from 'vitest'

import type { Feature } from './features.ts'

import { DEFAULT_PORTS } from './stack.ts'
import { summaryLines } from './summary.ts'

describe('summaryLines', () => {
  test('prints the dev command, login and urls', () => {
    const lines = summaryLines({
      dir: 'my-site',
      packageManager: 'pnpm',
      admin: { email: 'admin@example.com', password: 'hunter22' },
      skipInstall: false,
      skipDocker: false,
      ports: { ...DEFAULT_PORTS, app: 3001, backend: 9006 },
      features: [],
      backendVersion: '0.3.2',
    }).join('\n')
    expect(lines).toContain(
      'Backend 0.3.2 is running at http://localhost:9006.',
    )
    expect(lines).toContain('  pnpm dev')
    expect(lines).toContain('Login:   admin@example.com')
    expect(lines).toContain('Editor:  http://localhost:3001/rblocks/editor')
    expect(lines).toContain('MCP:     http://localhost:3001/api/rblocks/mcp')
    expect(lines).toContain('Traces:  http://localhost:16686')
    expect(lines).not.toContain('docker compose run')
  })

  test('lists the manual steps when install and docker were skipped', () => {
    const lines = summaryLines({
      dir: 'my-site',
      packageManager: 'npm',
      skipInstall: true,
      skipDocker: true,
      ports: DEFAULT_PORTS,
      features: [],
    }).join('\n')
    expect(lines).toContain('  npm install')
    expect(lines).toContain('README.md')
    expect(lines).toContain('  npm run dev')
  })

  test('reports the repository and the next steps of each feature', () => {
    const lines = summaryLines({
      dir: 'my-site',
      packageManager: 'pnpm',
      skipInstall: true,
      skipDocker: true,
      ports: DEFAULT_PORTS,
      git: 'committed',
      features: [
        {
          name: 'railway',
          nextSteps: ['Push the repository'],
        } as Feature,
      ],
    }).join('\n')
    expect(lines).toContain('first commit of a new git repository on main')
    expect(lines).toContain('  pnpm install, then commit pnpm-lock.yaml')
    expect(lines).toContain('Next steps for railway:\n  Push the repository')
  })
})
