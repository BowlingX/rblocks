/** Cache profiles of rblocks. Published content refreshes by tag, so `default` gets the lifetimes of `max`: a scope without `cacheLife` keeps content long, unless a nested cache is shorter. */
export const CACHE_LIFE = {
  default: { stale: 300, revalidate: 2_592_000, expire: 31_536_000 },
  'cms-unreachable': { revalidate: 5 },
  'cms-absent': { revalidate: 60 },
  'cms-degraded': { revalidate: 30 },
}

export type CacheProfile = keyof typeof CACHE_LIFE
