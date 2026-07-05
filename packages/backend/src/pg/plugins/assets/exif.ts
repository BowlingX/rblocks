import { access, lambda, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import { toExifSummary } from '#lib/assets/metadata/exif-summary.js'

interface AssetStep extends Step {
  get(column: 'exif'): Step
}

const assetPlans = {
  exif($asset: AssetStep) {
    return lambda($asset.get('exif'), toExifSummary)
  },
}

const summaryPlans = {
  camera($summary: Step) {
    return access($summary, 'camera')
  },
  lens($summary: Step) {
    return access($summary, 'lens')
  },
  aperture($summary: Step) {
    return access($summary, 'aperture')
  },
  exposure($summary: Step) {
    return access($summary, 'exposure')
  },
  iso($summary: Step) {
    return access($summary, 'iso')
  },
  focalLength($summary: Step) {
    return access($summary, 'focalLength')
  },
  capturedAt($summary: Step) {
    return access($summary, 'capturedAt')
  },
}

export const AssetExifPlugin = extendSchema(
  () => ({
    typeDefs: gql`
      type AssetExif {
        """
        Camera make and model, e.g. "FUJIFILM X-T5".
        """
        camera: String

        """
        Lens model, e.g. "XF23mmF1.4 R".
        """
        lens: String

        """
        Aperture as an f-number, e.g. "f/1.4".
        """
        aperture: String

        """
        Exposure time, e.g. "1/250 s".
        """
        exposure: String

        """
        ISO sensitivity, e.g. "320".
        """
        iso: String

        """
        Focal length, e.g. "23.0 mm".
        """
        focalLength: String

        """
        Capture timestamp as recorded by the camera, without timezone
        normalization. Clients format it for display.
        """
        capturedAt: String
      }

      extend interface Asset {
        """
        Human-readable highlights from the file's embedded metadata. Null before processing or when the file carries no recognizable photo tags.
        """
        exif: AssetExif
      }

      extend type ImageAsset {
        exif: AssetExif
      }

      extend type VideoAsset {
        exif: AssetExif
      }

      extend type FileAsset {
        exif: AssetExif
      }
    `,
    objects: {
      ImageAsset: { plans: assetPlans },
      VideoAsset: { plans: assetPlans },
      FileAsset: { plans: assetPlans },
      AssetExif: { plans: summaryPlans },
    },
  }),
  'AssetExifPlugin',
)
