export {
  cloneFragmentContent,
  cloneIfAttached,
  collectPlaceholderRefs,
  populateFragment,
  processPendingFragments,
  snapshotPlaceholderRefs,
  toYjs,
} from './proxy/conversion.js'
export {
  type FragmentSnapshot,
  cloneFragmentChildren,
  getFragmentId,
  idToFragment,
  reassignFragmentIds,
  resolveFragmentById,
} from './proxy/fragment-registry.js'
export {
  serializeWithFragments,
  yArrayToJSON,
  yMapToJSON,
  yValueToJSON,
} from './proxy/json.js'
export { createYMapProxy } from './proxy/from-yjs.js'
export { mergeIntoYArray, mergeIntoYMap } from './proxy/merge.js'
export {
  RICH_TEXT_PLACEHOLDER,
  RichText,
  type RichTextPlaceholder,
  type RichTextRenderer,
  getPlaceholderRef,
  isRichText,
  isRichTextPlaceholder,
} from './proxy/richtext.js'
export type {
  ConversionContext,
  ProxyConfig,
  YArrayProxy,
  YArrayProxyMethods,
  YMapProxy,
  YMapProxyMethods,
} from './proxy/types.js'
export { getYTarget } from './proxy/unwrap.js'
