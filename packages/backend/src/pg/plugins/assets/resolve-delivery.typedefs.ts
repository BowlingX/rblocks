import { gql } from 'postgraphile/utils'

export const resolveDeliveryTypeDefs = gql`
  input ImageDeliveryInput {
    """
    Responsive widths (px). The largest becomes the default \`src\`; all
    become \`sources\` entries. Defaults to a standard responsive set.
    """
    widths: [Int!]
    """
    Raw imgproxy processing options applied to every rendition (e.g.
    \`rs:fill:0:400/q:80\`), validated against the transform modifier
    schemas server-side. A per-rendition \`w:\` segment is appended after
    these, and the output format defaults to \`f:webp\` when no format
    option is given. Invalid options fail the request.
    """
    transform: String
  }

  input AssetDeliveryRequest {
    """
    Id of the asset to resolve.
    """
    id: UUID!
    """
    Per-placement imgproxy options (e.g. \`c:0.5:0:fp:0.25:0.5/rot:90\`)
    plus an optional watermark override (\`wmp:off\`, \`wmp:on\`,
    \`wmp:on:<anchor>\` or \`wmp:<anchor>\`; without it the asset decides),
    applied after \`image.transform\` and validated against the same
    allowlist. Echoed back on the row, so one asset can be requested
    several times with different edits and each result paired with its
    request. A request with invalid options is skipped.
    """
    transform: String
  }

  type AssetDeliverySource {
    """
    Target width in pixels of this rendition.
    """
    width: Int!
    """
    Imgproxy-signed URL for this width. Safe to embed in public pages.
    """
    url: String!
  }

  type AssetDeliveryRow {
    id: UUID!
    """
    Media category of the asset (image, video or other).
    """
    kind: AssetCategory!
    """
    Detected MIME type. Null before processing.
    """
    mimeType: String
    """
    Intrinsic pixel width. Null for non-images or before processing.
    """
    width: Int
    """
    Intrinsic pixel height. Null for non-images or before processing.
    """
    height: Int
    """
    Base64 ThumbHash placeholder. Null before processing.
    """
    thumbhash: String
    """
    Default (largest) imgproxy-signed rendition URL. Null unless the asset
    is a ready image and image delivery is configured.
    """
    src: String
    """
    One imgproxy-signed rendition URL per requested width, ascending. Empty
    unless the asset is a ready image and image delivery is configured.
    """
    sources: [AssetDeliverySource!]!
    """
    Stable public download URL of the original file. Null until the upload
    is verified or when storage is not configured.
    """
    downloadUrl: String
    """
    Alternative text as stored on the asset. Null when unset.
    """
    altText: String
    """
    Caption as stored on the asset. Null when unset.
    """
    caption: String
    """
    App-defined metadata JSON stored on the asset.
    """
    customMetadata: JSON
    """
    The \`transform\` of the request that produced this row, echoed
    verbatim. Null when it carried none.
    """
    transform: String
  }

  extend type Query {
    """
    Resolves a batch of assets to imgproxy-signed, secret-free delivery
    rows for static rendering. Requests are deduped by \`(id, transform)\`
    and returned in first-occurrence order. Unknown ids, deleted ids and
    invalid transforms are skipped, so the result may be shorter than
    \`requests\`; callers map back by \`(id, transform)\`.
    \`src\`/\`sources\` are set only for ready image assets.
    """
    assetDelivery(
      requests: [AssetDeliveryRequest!]!
      image: ImageDeliveryInput
    ): [AssetDeliveryRow!]!

    """
    Resolves a batch of asset ids to the assets themselves, for the picker
    and for editor enrichment. Unknown and soft-deleted ids are skipped, so
    the result may be shorter than \`ids\` and is not ordered by it; callers
    map back by \`rowId\`. Empty without the \`asset_read\` permission.
    """
    assetPreviews(ids: [UUID!]!): [Asset!]!
  }
`
