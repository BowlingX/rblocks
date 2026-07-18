import ffprobe from '@ffprobe-installer/ffprobe'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import type { VideoMetadata } from './types.js'

const execFileAsync = promisify(execFile)

interface FfprobeStream {
  codec_type?: string
  codec_name?: string
  width?: number
  height?: number
  duration?: string
  bit_rate?: string
  avg_frame_rate?: string
  side_data_list?: { rotation?: number }[]
}

interface FfprobeResult {
  format?: {
    format_name?: string
    duration?: string
    bit_rate?: string
    size?: string
  }
  streams?: FfprobeStream[]
}

function streamRotation(stream: FfprobeStream): number {
  const rotation = stream.side_data_list?.find(
    (entry) => entry.rotation != null,
  )?.rotation
  return rotation == null ? 0 : Math.abs(rotation) % 360
}

export async function extractVideoMetadata(
  path: string,
): Promise<VideoMetadata> {
  const { stdout } = await execFileAsync(
    ffprobe.path,
    [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      path,
    ],
    { timeout: 60000, maxBuffer: 16 * 1024 * 1024 },
  )
  const probe = JSON.parse(stdout) as FfprobeResult
  const video = probe.streams?.find((s) => s.codec_type === 'video')
  const swapped = video ? streamRotation(video) % 180 === 90 : false
  const width = (swapped ? video?.height : video?.width) ?? null
  const height = (swapped ? video?.width : video?.height) ?? null
  const duration = Number(probe.format?.duration ?? video?.duration)
  return {
    kind: 'video',
    width,
    height,
    durationSeconds: Number.isFinite(duration) ? duration : null,
    exif: {
      format: probe.format
        ? {
            format_name: probe.format.format_name ?? null,
            duration: probe.format.duration ?? null,
            bit_rate: probe.format.bit_rate ?? null,
            size: probe.format.size ?? null,
          }
        : null,
      streams: (probe.streams ?? []).map((stream) => ({
        codec_type: stream.codec_type,
        codec_name: stream.codec_name,
        width: stream.width,
        height: stream.height,
        bit_rate: stream.bit_rate,
        avg_frame_rate: stream.avg_frame_rate,
      })),
    },
  }
}
