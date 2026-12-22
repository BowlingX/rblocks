import { join } from 'node:path'

import { changelogPages } from './changelog'
import { readReleases } from './release-files'

export const changelog = changelogPages(
  readReleases(join(process.cwd(), 'content/releases')).map(({ data }) => data),
)
