import { isProductionBuild } from './env.js'

export const CMS_UNREACHABLE = Symbol('cms-unreachable')

/** Runs a read of published content; during `next build` a failure is logged and becomes `CMS_UNREACHABLE`, so prerendering degrades instead of failing. */
export async function readPublished<T>(scope: string, read: () => Promise<T>) {
  try {
    return await read()
  } catch (error) {
    if (!isProductionBuild()) throw error
    console.error(
      `[rblocks] CMS unreachable during build, ${scope} degraded:`,
      error,
    )
    return CMS_UNREACHABLE
  }
}
