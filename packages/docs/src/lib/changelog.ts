import { packages, type Release } from '#lib/releases.ts'

export interface TimelineEntry {
  id: string
  date: Date
  title: string
  href: string
  versions: Release['packages']
}

const pageSize = 10

const changelogPath = (name: string, page?: number) =>
  ['/changelog', name, page].filter(Boolean).join('/')

function packagePages(name: string, label: string, builds: Release[]) {
  const entries: TimelineEntry[] = builds.map((build, index) => {
    const id = `release-${build.sha.slice(0, 12)}`
    const page = Math.floor(index / pageSize) + 1
    return {
      id,
      href: `${changelogPath(name, page)}#${id}`,
      date: new Date(build.releasedAt),
      title: build.headline,
      versions: build.packages,
    }
  })
  const count = Math.ceil(entries.length / pageSize)
  const hrefOf = (page: number) =>
    page >= 1 && page <= count ? changelogPath(name, page) : undefined
  const numbered = Array.from({ length: count }, (_, index) => {
    const page = index + 1
    return {
      name,
      label,
      page,
      slug: [name, String(page)].filter(Boolean),
      href: changelogPath(name, page),
      canonical: changelogPath(name, page < count ? page : undefined),
      newer: hrefOf(page + 1) ?? changelogPath(name),
      older: hrefOf(page - 1),
      entries: entries.slice(index * pageSize, page * pageSize).toReversed(),
    }
  })
  const latest = {
    name,
    label,
    page: undefined,
    slug: name ? [name] : [],
    href: changelogPath(name),
    canonical: changelogPath(name),
    newer: undefined,
    older: hrefOf(Math.ceil((entries.length - pageSize) / pageSize)),
    entries: entries.slice(-pageSize).toReversed(),
  }
  return [latest, ...numbered.toReversed()]
}

/** The latest builds of all packages and of each one, and numbered pages counted from the oldest build, so an entry keeps its page. The newest numbered page repeats the latest builds, so its canonical address is theirs. */
export function changelogPages(builds: Release[]) {
  const oldestFirst = builds.toSorted((a, b) =>
    a.releasedAt.localeCompare(b.releasedAt),
  )
  return Object.entries({ '': 'All packages', ...packages }).flatMap(
    ([name, label]) => {
      const matching = name
        ? oldestFirst.flatMap((build) => {
            const versions = build.packages.filter((item) => item.name === name)
            return versions.length > 0 ? [{ ...build, packages: versions }] : []
          })
        : oldestFirst
      return matching.length > 0 ? packagePages(name, label, matching) : []
    },
  )
}
