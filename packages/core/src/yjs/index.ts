export {
  cloneYValue,
  type ConversionContext,
  createYMapProxy,
  getYTarget,
  isListContainer,
  isRichText,
  isRichTextPlaceholder,
  ITEM_ID_KEY,
  itemIdOf,
  listContainerToJSON,
  type RichTextPlaceholder,
  resolveListSegment,
  type ProxyConfig,
  processPendingFragments,
  RICH_TEXT_PLACEHOLDER,
  RICH_TEXT_PLACEHOLDER_KEY,
  RichText,
  type RichTextRenderer,
  serializeWithFragments,
  toYjs,
  type YArrayProxy,
  type YMapProxy,
} from './proxy/index.js'
export { isProseMirrorJson } from '#tiptap/json.js'
export { type DisposableYDoc, makeYDoc } from './make-ydoc.js'
export { Ytree } from './ytree.js'
