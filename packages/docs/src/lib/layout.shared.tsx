import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared'

import { Logo } from '@rblocks/core/ui/layout/logo'

import { storybookUrl } from './site'

export const gitConfig = {
  user: 'bowlingx',
  repo: 'rblocks',
  branch: 'develop',
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo size={22} title="rblocks" />,
    },
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url' },
      { text: 'Storybook', url: storybookUrl, external: true },
      { text: 'Demo', url: '/demo' },
    ],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  }
}
