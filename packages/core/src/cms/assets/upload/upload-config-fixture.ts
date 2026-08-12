/**
 * Canned `assetUploadConfig` payload for mocking the upload-config query in
 * stories and demos.
 */
export const assetUploadConfigFixture = {
  __typename: 'AssetUploadConfig' as const,
  acceptedMimeTypes: ['image/jpeg', 'image/png'],
  maxBytesImage: String(50 * 1024 * 1024),
  maxBytesVideo: String(2 * 1024 * 1024 * 1024),
  maxBytesOther: String(100 * 1024 * 1024),
  maxBytesSvg: String(2 * 1024 * 1024),
}
