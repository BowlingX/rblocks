import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import {
  dpr,
  format,
  imgproxyTransform,
  parseImgproxyOptions,
  quality,
  resize,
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
  ])('rejects %s', (raw) => {
    expect(parseImgproxyOptions(raw)).toBeNull()
  })

  test('rejects overlong option strings', () => {
    expect(parseImgproxyOptions(`w:${'1'.repeat(300)}`)).toBeNull()
  })
})
