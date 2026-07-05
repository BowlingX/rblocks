export interface ClassificationResult {
  alt: string
  tags: string[]
}

export interface AssetClassifier {
  readonly provider: string
  readonly model: string
  classifyImage(image: {
    data: Uint8Array
    mediaType: 'image/jpeg'
  }): Promise<ClassificationResult>
}
