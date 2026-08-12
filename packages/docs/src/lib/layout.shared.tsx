import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared'

import { Logo } from '@rblocks/core/ui/layout/logo'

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
    links: [{ text: 'Demo', url: '/demo' }],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  }
}
