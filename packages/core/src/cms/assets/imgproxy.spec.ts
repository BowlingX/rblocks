import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import {
  crop,
  dpr,
  flip,
  format,
  gravityFocus,
  gravitySmart,
  imgproxyTransform,
  parseImgproxyOptions,
  quality,
  readWatermarkPlacement,
  resize,
  rotate,
  watermarkPlacement,
  width,
} from './imgproxy.js'

describe('segment functions', () => {
  test('resize joins type and dimensions', () => {
    expect(resize({ type: 'fill', width: 64, height: 64 })).toBe(
      'rs:fill:64:64',
    )
  })

  test('resize trims trailing empty arguments', () => {
    expect(resize({ type: 'fit', width: 640 })).toBe('rs:fit:640')
    expect(resize({ type: 'fit' })).toBe('rs:fit')
  })

  test('resize keeps empty middle arguments', () => {
    expect(resize({ type: 'fill', height: 300 })).toBe('rs:fill::300')
  })

  test.each([
    [width(640), 'w:640'],
    [quality(80), 'q:80'],
    [format('webp'), 'f:webp'],
    [dpr(2), 'dpr:2'],
  ])('emits %s', (actual, expected) => {
    expect(actual).toBe(expected)
  })

  test.each([
    () => width(0),
    () => width(99_999),
    () => width(1.5),
    () => quality(0),
    () => quality(101),
    () => format('tiff' as never),
    () => dpr(5),
    () => resize({ type: 'zoom' as never, width: 100 }),
    () => resize({ type: 'fit', width: 99_999 }),
  ])('rejects invalid arguments at call time (%#)', (call) => {
    expect(call).toThrow(z.ZodError)
  })
})

describe('imgproxyTransform', () => {
  test('builds chained modifiers in insertion order', () => {
    expect(
      imgproxyTransform()
        .resize({ type: 'fill', width: 64, height: 64 })
        .format('webp')
        .dpr(2)
        .build(),
    ).toBe('rs:fill:64:64/f:webp/dpr:2')
  })

  test('later calls to the same modifier replace the earlier value in place', () => {
    expect(imgproxyTransform().width(400).quality(80).width(800).build()).toBe(
      'w:800/q:80',
    )
  })

  test('exposes modifiers keyed by segment name', () => {
    const { modifiers } = imgproxyTransform()
      .resize({ type: 'fit', width: 640, height: 640 })
      .quality(70)
    expect([...modifiers.entries()]).toEqual([
      ['rs', 'rs:fit:640:640'],
      ['q', 'q:70'],
    ])
  })
})

describe('parseImgproxyOptions', () => {
  test('accepts the modifiers the transform builder produces', () => {
    const options = parseImgproxyOptions('rs:fill:0:400/w:800/q:80/f:webp')
    expect([...options!.values()]).toEqual([
      'rs:fill:0:400',
      'w:800',
      'q:80',
      'f:webp',
    ])
  })

  test('re-serializes segments into canonical form', () => {
    expect([...parseImgproxyOptions('rs:fill::300')!.values()]).toEqual([
      'rs:fill:0:300',
    ])
    expect([...parseImgproxyOptions('dpr:2.5')!.values()]).toEqual(['dpr:2.5'])
  })

  test('later segments override earlier ones per modifier', () => {
    const options = parseImgproxyOptions('w:400/w:800')
    expect([...options!.values()]).toEqual(['w:800'])
  })

  test('an empty string yields an empty option map', () => {
    expect(parseImgproxyOptions('')?.size).toBe(0)
  })

  test.each([
    'plain',
    'plain/http:%2F%2Fevil.test',
    'aHR0cHM6Ly9ldmlsLnRlc3Q',
    'w:800/aHR0cHM6Ly9ldmlsLnRlc3Q',
    'enc/abc',
    'constructor:1',
    'foo:bar',
    'width:800',
    'quality:80',
    'preset:sharp',
    'raw:1',
    'skp:svg',
    'skip_processing:svg',
    'wmu:aHR0',
    'watermark_url:aHR0',
    'wm:1:ce',
    'wmt:aHR0',
    'cb:1',
    'wmp',
    'wmp:middle',
    'wmp:se:ne',
    'wmp:off:se',
    'wmp:on:middle',
    'wmp:on:se:ne',
    'wmp:auto',
    'fiu:aHR0',
    'fallback_image_url:aHR0',
    'w:0',
    'w:99999',
    'w:12:12',
    'q:0',
    'q:101',
    'rs:zoom:100:100',
    'rs:fit:99999',
    'dpr:5',
    'f:web p',
    'f:tiff',
    'g:<script>',
    // `g` is a known modifier now, so these must be rejected by its schema
    // rather than by the allowlist: the static gravities take pixel offsets.
    'g:ce',
    'g:ce:10:10',
    'g:no:10:20',
    'g:obj:face',
    'g:fp:1.5:0',
    'g:fp:0.5',
    'g:sm:0.5',
    // A crop extent of 1 is one pixel to imgproxy; full extent must be 0.
    'c:1:1:fp:0.5:0.5',
    'c:0.5:0.5',
    'c:0.5:0.5:sm',
    'c:0.5:0.5:ce:0:0',
    'c:0.5:0.5:fp:0.5',
    'c:200:200:fp:0.5:0.5',
    'rot:45',
    'rot:0',
    'rot:-90',
    'fl:1',
    'fl:2:0',
    'fl:1:0:1',
  ])('rejects %s', (raw) => {
    expect(parseImgproxyOptions(raw)).toBeNull()
  })

  test.each([
    ['c:0.5:0.5:fp:0.25:0.5', 'c:0.5:0.5:fp:0.25:0.5'],
    ['c:0:0.5:fp:0.5:0.5', 'c:0:0.5:fp:0.5:0.5'],
    ['g:sm', 'g:sm'],
    ['g:fp:0.2:0.3', 'g:fp:0.2:0.3'],
    ['g:fp:1:1', 'g:fp:1:1'],
    ['rot:90', 'rot:90'],
    ['rot:270', 'rot:270'],
    ['fl:1:0', 'fl:1:0'],
    ['fl:0:0', 'fl:0:0'],
    ['c:0.12345:0.5:fp:0.00005:0.99999', 'c:0.1235:0.5:fp:0.0001:1'],
    ['wmp:se', 'wmp:se'],
    ['wmp:off', 'wmp:off'],
    ['wmp:on', 'wmp:on'],
    ['wmp:on:nw', 'wmp:on:nw'],
  ])('accepts %s and re-serializes it canonically', (raw, canonical) => {
    expect([...parseImgproxyOptions(raw)!.values()]).toEqual([canonical])
  })

  test('builds a crop whose full-extent axis collapses to zero', () => {
    expect(crop({ width: 0.5, height: 1 }, { x: 0.25, y: 0.5 })).toBe(
      'c:0.5:0:fp:0.25:0.5',
    )
  })

  test('builds the orientation and gravity segments', () => {
    expect(gravityFocus({ x: 1 / 3, y: 2 / 3 })).toBe('g:fp:0.3333:0.6667')
    expect(gravitySmart()).toBe('g:sm')
    expect(rotate(270)).toBe('rot:270')
    expect(flip(true, false)).toBe('fl:1:0')
  })

  test('an edit chain stays well inside the option-length cap', () => {
    const longest = [
      crop({ width: 0.9999, height: 0.9999 }, { x: 0.9999, y: 0.9999 }),
      gravityFocus({ x: 0.9999, y: 0.9999 }),
      rotate(270),
      flip(true, true),
    ].join('/')
    expect(parseImgproxyOptions(`${longest}/w:1920/f:webp`)).not.toBeNull()
  })

  test.each([
    [{ watermarkPosition: 'se' }, 'wmp:se', { watermarkPosition: 'se' }],
    [
      { watermark: false, watermarkPosition: 'se' },
      'wmp:off',
      { watermark: false, watermarkPosition: null },
    ],
    [
      { watermark: true },
      'wmp:on',
      { watermark: true, watermarkPosition: null },
    ],
    [
      { watermark: true, watermarkPosition: 'nw' },
      'wmp:on:nw',
      { watermark: true, watermarkPosition: 'nw' },
    ],
  ] as const)(
    'the watermark placement %j travels as %s',
    (placement, segment, read) => {
      expect(watermarkPlacement(placement)).toBe(segment)
      expect(readWatermarkPlacement(parseImgproxyOptions(segment)!)).toEqual(
        read,
      )
    },
  )

  test('a placement that follows the asset adds no segment', () => {
    expect(
      watermarkPlacement({ watermark: null, watermarkPosition: null }),
    ).toBe('')
    expect(readWatermarkPlacement(parseImgproxyOptions('w:800')!)).toEqual({
      watermarkPosition: null,
    })
  })

  test('rejects overlong option strings', () => {
    expect(parseImgproxyOptions(`w:${'1'.repeat(300)}`)).toBeNull()
  })
})
