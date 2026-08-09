import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared'

import { Logo } from '@rblocks/core/ui/layout/logo'

// fill this with your actual GitHub info, for example:
export const gitConfig = {
  user: 'fuma-nama',
  repo: 'fumadocs',
  branch: 'main',
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo size={22} title="rblocks" />,
    },
    links: [{ text: 'Example', url: '/example' }],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  }
}
