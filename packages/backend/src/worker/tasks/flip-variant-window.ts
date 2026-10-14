import type { Task } from 'graphile-worker'

/** Announces a variant window edge, so caches and listings flip without a publish, and queues the next one. */
export const flipVariantWindow: Task<'flipVariantWindow'> = async (
  { variantId },
  helpers,
) => {
  await helpers.query('select app_private.flip_variant_window($1)', [variantId])
}
