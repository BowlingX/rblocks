/** rblocks cache profiles; `default` lives as long as `max` since published content refreshes by tag. */
export const CACHE_LIFE = {
  default: { stale: 300, revalidate: 2_592_000, expire: 31_536_000 },
  'cms-unreachable': { revalidate: 5 },
  'cms-absent': { revalidate: 60 },
  'cms-degraded': { revalidate: 30 },
  'native-client': { revalidate: 300 },
}

export type CacheProfile = keyof typeof CACHE_LIFE
