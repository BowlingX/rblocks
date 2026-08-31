import type {
  AudioTrack,
  MediaInfoResult,
  Track,
  VideoTrack,
} from 'mediainfo.js'

import { mediaInfoFactory } from 'mediainfo.js'
import { open } from 'node:fs/promises'
import { createRequire } from 'node:module'

import type { VideoMetadata } from './types.js'

const wasmPath = createRequire(import.meta.url).resolve(
  'mediainfo.js/MediaInfoModule.wasm',
)

async function analyzeFile(path: string): Promise<MediaInfoResult> {
  const file = await open(path, 'r')
  try {
    const { size } = await file.stat()
    const mediaInfo = await mediaInfoFactory({
      format: 'object',
      locateFile: () => wasmPath,
    })
    try {
      return await mediaInfo.analyzeData(
        () => size,
        async (chunkSize, offset) => {
          const buffer = Buffer.alloc(chunkSize)
          const { bytesRead } = await file.read(buffer, 0, chunkSize, offset)
          return buffer.subarray(0, bytesRead)
        },
      )
    } finally {
      mediaInfo.close()
    }
  } finally {
    await file.close()
  }
}

function rotationSwapsDimensions(track: VideoTrack): boolean {
  const rotation = Number(track.Rotation ?? '0')
  if (!Number.isFinite(rotation)) {
    return false
  }
  const normalized = ((Math.round(rotation) % 360) + 360) % 360
  return normalized % 180 === 90
}

function isMediaTrack(track: Track): track is VideoTrack | AudioTrack {
  return track['@type'] === 'Video' || track['@type'] === 'Audio'
}

function trackSummary(track: VideoTrack | AudioTrack) {
  return {
    type: track['@type'].toLowerCase(),
    format: track.Format ?? null,
    width: 'Width' in track ? (track.Width ?? null) : null,
    height: 'Height' in track ? (track.Height ?? null) : null,
    bitRate: track.BitRate ?? null,
    frameRate: track.FrameRate ?? null,
  }
}

export async function extractVideoMetadata(
  path: string,
): Promise<VideoMetadata> {
  const result = await analyzeFile(path)
  const tracks = result.media?.track ?? []
  const general = tracks.find((track) => track['@type'] === 'General')
  const video = tracks.find(
    (track): track is VideoTrack => track['@type'] === 'Video',
  )
  if (!video) {
    throw new Error('no video track found')
  }
  const swapped = rotationSwapsDimensions(video)
  const width = (swapped ? video.Height : video.Width) ?? null
  const height = (swapped ? video.Width : video.Height) ?? null
  const duration = general?.Duration ?? video.Duration
  const size = Number(general?.FileSize)
  return {
    kind: 'video',
    width,
    height,
    durationSeconds:
      duration != null && Number.isFinite(duration) ? duration : null,
    exif: {
      container: {
        format: general?.Format ?? null,
        duration: general?.Duration ?? null,
        bitRate: general?.OverallBitRate ?? null,
        size: Number.isFinite(size) ? size : null,
      },
      tracks: tracks
        .filter((track) => isMediaTrack(track))
        .map((track) => trackSummary(track)),
    },
  }
}
