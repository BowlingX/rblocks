import { isProductionBuild } from './env.js'

export const CMS_UNREACHABLE = Symbol('cms-unreachable')

/** During `next build`, a failed read is logged and returns `CMS_UNREACHABLE`. */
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
