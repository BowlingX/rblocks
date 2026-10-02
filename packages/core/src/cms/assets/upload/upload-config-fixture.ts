/**
 * Canned `assetUploadConfig` payload for mocking the upload-config query in
 * stories and demos.
 */
export const assetUploadConfigFixture = {
  __typename: 'AssetUploadConfig' as const,
  acceptedTypes: ['image/jpeg', 'image/png'].map((mimeType) => ({
    __typename: 'AcceptedAssetType' as const,
    mimeType,
    maxBytes: String(50 * 1024 * 1024),
  })),
}
