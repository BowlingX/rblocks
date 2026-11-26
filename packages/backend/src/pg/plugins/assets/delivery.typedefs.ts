import { gql } from 'postgraphile/utils'

export const deliveryTypeDefs = gql`
  """
  How the server watermarks images, the same for every asset.
  """
  type AssetWatermarkConfig {
    """
    Whether watermarks are switched on. While false no rendition carries one, whatever an asset or a placement stores.
    """
    enabled: Boolean!
    """
    Position used unless the asset or a placement picks one of \`positions\`.
    """
    position: AssetAnchor!
    """
    Positions an asset or a placement may move the watermark to. Any other position falls back to \`position\`.
    """
    positions: [AssetAnchor!]!
  }

  extend type Query {
    """
    Whether the server watermarks images, and the positions a watermark may take.
    """
    assetWatermarkConfig: AssetWatermarkConfig!
  }

  extend interface Asset {
    """
    Signed rendition URL sized for gallery tiles (WebP). Null unless the asset is a ready image and image delivery is configured.
    """
    thumbnailUrl: String

    """
    Signed rendition URL sized for detail previews (WebP). Null unless the asset is a ready image and image delivery is configured.
    """
    previewUrl: String

    """
    Public URL of the original file, streamed through the backend. It changes when the file is replaced. Null until the upload is verified or when storage is not configured.
    """
    downloadUrl: String
  }

  extend type ImageAsset {
    thumbnailUrl: String
    previewUrl: String
    downloadUrl: String
  }

  extend type VideoAsset {
    thumbnailUrl: String
    previewUrl: String
    downloadUrl: String
  }

  extend type FileAsset {
    thumbnailUrl: String
    previewUrl: String
    downloadUrl: String
  }

  extend type AssetVersion {
    """
    Signed rendition URL of this file sized for gallery tiles (WebP), watermarked like the asset. Null unless the asset is an image and image delivery is configured.
    """
    thumbnailUrl: String

    """
    URL of this file as it was uploaded, streamed through the backend to a session or an access token with \`asset_read\`. Null when storage is not configured.
    """
    downloadUrl: String
  }
`
