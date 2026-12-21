import { z } from 'zod'

import { githubUrl } from '#lib/site.ts'

export const packages = {
  core: 'Core',
  next: 'Next.js',
  backend: 'Backend',
  'native-bridge': 'Native Bridge',
  mcp: 'MCP',
  create: 'Create',
  'cli-kit': 'CLI Kit',
}

const packageName = z.enum(Object.keys(packages) as (keyof typeof packages)[])
export const packageVersion = z.object({
  name: packageName,
  version: z.string().regex(/^\d+\.\d+\.\d+$/u),
})

export const release = z.object({
  sha: z.string().regex(/^[a-f0-9]{40}$/u),
  releasedAt: z.iso.datetime(),
  headline: z.string().trim().min(1).max(100),
  packages: z
    .array(
      packageVersion.extend({
        summary: z.string().trim().min(1).max(300),
        hasRelease: z.boolean(),
        imageUrl: z
          .url({ protocol: /^https$/u, hostname: /^github\.com$/u })
          .optional(),
      }),
    )
    .min(1),
})

export type Release = z.infer<typeof release>
export type PackageVersion = z.infer<typeof packageVersion>

export function tagOf({ name, version }: PackageVersion) {
  return `@rblocks/${name}/v${version}`
}

export function packageLinks(item: Release['packages'][number]) {
  const { name, version } = item
  const imageUrl = item.imageUrl ? new URL(item.imageUrl) : undefined
  imageUrl?.searchParams.set('tag', version)
  return {
    githubRelease: item.hasRelease
      ? `${githubUrl}/releases/tag/${tagOf(item).replace('@', '%40')}`
      : undefined,
    image:
      name === 'backend'
        ? {
            url: imageUrl?.href,
            name: 'ghcr.io/bowlingx/rblocks-backend',
            tag: version,
          }
        : undefined,
  }
}
