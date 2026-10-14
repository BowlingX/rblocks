import type { Task } from 'graphile-worker'

export const flipVariantWindow: Task<'flipVariantWindow'> = async (
  { variantId },
  helpers,
) => {
  await helpers.query('select app_private.flip_variant_window($1)', [variantId])
}
