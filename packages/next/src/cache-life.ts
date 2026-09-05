export const CACHE_LIFE = {
  'cms-unreachable': { revalidate: 5 },
  'cms-absent': { revalidate: 60 },
  'cms-degraded': { revalidate: 30 },
}

export type CacheProfile = keyof typeof CACHE_LIFE
