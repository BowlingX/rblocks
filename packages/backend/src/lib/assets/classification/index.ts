import type { AssetClassifier } from './types.js'

import { config } from '../../../config.js'
import { AnthropicClassifier } from './anthropic.js'

export type { AssetClassifier, ClassificationResult } from './types.js'
export { isPermanentClassificationError } from './anthropic.js'

let classifier: AssetClassifier | undefined

export function getClassifier(): AssetClassifier | null {
  if (!config.ANTHROPIC_API_KEY) return null
  classifier ??= new AnthropicClassifier(
    config.ANTHROPIC_API_KEY,
    config.ASSET_CLASSIFICATION_MODEL,
  )
  return classifier
}
