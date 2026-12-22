import Anthropic from '@anthropic-ai/sdk'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'vitest'

import { changelogPages } from '#lib/changelog.ts'
import { readReleases } from '#lib/release-files.ts'
import { packageLinks, tagOf } from '#lib/releases.ts'

import {
  assemble,
  groupTags,
  imageLinks,
  previewChanges,
  section,
  writeCopy,
} from './changelog.mts'

const sha = 'a'.repeat(40)
const core = { name: 'core', version: '1.2.0' } as const
const next = { name: 'next', version: '1.0.1' } as const
const changes = [
  { ...core, notes: '- Add page previews' },
  {
    ...next,
    notes: 'Released because its dependency `@rblocks/core` was updated.',
  },
]

test('a build includes only tags at the same commit, even for two releases on one day', () => {
  const other = 'b'.repeat(40)
  const grouped = groupTags(
    [
      `@rblocks/core/v1.1.0 ${other} 2026-12-11T12:24:36Z`,
      `@rblocks/next/v1.0.1 ${sha} 2026-12-11T18:10:36Z`,
      `@rblocks/core/v1.2.0 ${sha} 2026-12-11T18:10:36Z`,
    ].join('\n'),
  )
  assert.deepEqual(
    grouped.map((item) => item.sha),
    [sha, other],
  )
  assert.deepEqual(grouped[0]?.packages, [next, core])
})

test('the tagged changelog supplies only its matching release section', () => {
  const text =
    '# Changelog\n\n## [1.2.0] - 2026-12-11\n\n### Features\n\n- Add page previews\n## [1.1.0] - 2026-12-11\n\n- Unrelated'
  assert.equal(section(text, core), '### Features\n\n- Add page previews')
  assert.throws(() => section(text, next), /Missing notes/u)
  assert.equal(
    section(
      '## [1.2.0] - 2026-12-11\n## [1.1.0] - 2026-12-10\nOther changes',
      core,
    ),
    '',
  )
})

test('empty historical sections retain a package entry without inventing features', async () => {
  const { client, requests } = mockClient(null)
  const result = await writeCopy(client, [{ ...core, notes: '' }])
  assert.equal(requests.length, 0)
  assert.equal(result.packages[0]?.name, 'core')
  assert.match(
    result.packages[0]?.summary ?? '',
    /No package-specific changes/u,
  )
})

test('preview plans include dependency bumps', () => {
  const releases = changes.map(({ name, version, notes }) => ({
    package: '@rblocks/' + name,
    next_version: version,
    notes,
  }))
  assert.deepEqual(previewChanges(JSON.stringify({ releases })), changes)
  assert.deepEqual(previewChanges('{"releases":[]}'), [])
})

const copy = {
  headline: 'Preview draft pages',
  packages: [
    { name: 'core', summary: 'Check a draft before publishing.' },
    { name: 'next', summary: 'Includes the Core preview update.' },
  ],
}

function mockClient(...answers: unknown[]) {
  const requests: string[] = []
  const client = new Anthropic({
    apiKey: 'mock',
    fetch: (_url, init) => {
      requests.push(String(init?.body))
      const answer = answers[requests.length - 1] ?? answers.at(-1)
      return Promise.resolve(
        Response.json({
          id: 'msg_test',
          type: 'message',
          role: 'assistant',
          model: 'test',
          content: [{ type: 'text', text: JSON.stringify(answer) }],
          stop_reason: 'end_turn',
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      )
    },
  })
  return { client, requests }
}

test('one structured request covers every package and links come from the tags', async () => {
  const { client, requests } = mockClient(copy)
  const output = await writeCopy(client, changes)
  assert.deepEqual(output, copy)
  assert.equal(requests.length, 1)
  const request = JSON.parse(requests[0] ?? '')
  assert.deepEqual(JSON.parse(request.messages[0].content), changes)
  assert.equal(request.output_config.format.type, 'json_schema')
  const build = assemble(
    { sha, releasedAt: '2026-12-11T18:10:36.000Z', packages: [next, core] },
    output,
    new Set([tagOf(core)]),
  )
  const [first, second] = build.packages
  assert.ok(first && second)
  const links = packageLinks(first)
  assert.equal(
    links.githubRelease,
    'https://github.com/BowlingX/rblocks/releases/tag/%40rblocks/core/v1.2.0',
  )
  assert.equal(links.image, undefined)
  assert.equal(packageLinks(second).githubRelease, undefined)
})

test('missing and duplicate summaries fail before writing a release', async () => {
  const [first] = copy.packages
  const incomplete = mockClient({ ...copy, packages: [first] })
  await assert.rejects(writeCopy(incomplete.client, changes), /exactly/u)
  const duplicate = mockClient({ ...copy, packages: [first, first] })
  await assert.rejects(writeCopy(duplicate.client, changes), /exactly/u)
})

test('copy over the length limits goes back with the problem until it fits', async () => {
  const long = { ...copy, headline: 'x'.repeat(101) }
  const { client, requests } = mockClient(long, copy)
  assert.deepEqual(await writeCopy(client, changes), copy)
  const { messages } = JSON.parse(requests[1] ?? '')
  assert.deepEqual(JSON.parse(messages[1].content), long)
  assert.match(messages[2].content, /headline/u)

  const stubborn = mockClient(long)
  await assert.rejects(writeCopy(stubborn.client, changes), /headline/u)
  assert.equal(stubborn.requests.length, 3)
})

test('the backend links to the exact tag when a manifest has multiple tags', () => {
  const url =
    'https://github.com/BowlingX/rblocks/pkgs/container/rblocks-backend/123'
  const images = imageLinks(`0.33.1\t${url}\nlatest\t${url}\n0.33\t${url}`)
  const backend = {
    name: 'backend',
    version: '0.33.1',
    hasRelease: true,
    summary: 'Updated runtime.',
  } as const
  const links = packageLinks({
    ...backend,
    imageUrl: images.get(backend.version),
  })
  assert.deepEqual(links.image, {
    url: `${url}?tag=0.33.1`,
    name: 'ghcr.io/bowlingx/rblocks-backend',
    tag: backend.version,
  })
  assert.equal(packageLinks(backend).image?.url, undefined)
  assert.equal(packageLinks(backend).image?.tag, backend.version)
})

function buildsOf(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    sha: i.toString(16).padStart(12, '0').padEnd(40, '0'),
    releasedAt: new Date(Date.UTC(2026, 11, i + 1)).toISOString(),
    headline: `Build ${i}`,
    packages: (i % 2 === 0 ? [core, next] : [core]).map(({ name }) => ({
      name,
      version: `1.0.${i}`,
      hasRelease: true,
      summary: 'Updated.',
    })),
  }))
}

const pageAt = (count: number, href: string) => {
  const page = changelogPages(buildsOf(count)).find(
    (item) => item.href === href,
  )
  assert.ok(page, href)
  return page
}

test('the changelog opens with the latest builds and numbers its pages from the oldest', () => {
  assert.deepEqual(
    changelogPages(buildsOf(11)).map((page) => page.slug),
    [
      [],
      ['2'],
      ['1'],
      ['core'],
      ['core', '2'],
      ['core', '1'],
      ['next'],
      ['next', '1'],
    ],
  )
  const latest = pageAt(11, '/changelog')
  assert.equal(latest.entries.length, 10)
  assert.equal(latest.entries[0]?.title, 'Build 10')
  assert.equal(latest.entries[0]?.versions.length, 2)
  assert.equal(latest.older, '/changelog/1')
  assert.equal(pageAt(11, '/changelog/1').newer, '/changelog/2')
  assert.equal(pageAt(11, '/changelog/1').older, undefined)
  assert.equal(pageAt(11, '/changelog/2').newer, '/changelog')
  assert.equal(pageAt(10, '/changelog').older, undefined)
  assert.equal(pageAt(21, '/changelog').older, '/changelog/2')
})

test('the newest numbered page points search engines to the latest builds', () => {
  assert.equal(pageAt(11, '/changelog').canonical, '/changelog')
  assert.equal(pageAt(11, '/changelog/2').canonical, '/changelog')
  assert.equal(pageAt(11, '/changelog/1').canonical, '/changelog/1')
  assert.equal(pageAt(11, '/changelog/core/2').canonical, '/changelog/core')
})

test('each package has its own pages', () => {
  const { entries, older } = pageAt(11, '/changelog/next')
  assert.equal(older, undefined)
  assert.equal(entries.length, 6)
  for (const entry of entries)
    assert.deepEqual(
      entry.versions.map((item) => item.name),
      ['next'],
    )
})

test('the link of an entry still leads to it after newer builds', () => {
  for (const view of ['/changelog', '/changelog/core']) {
    const [entry] = pageAt(11, view).entries
    const [path, id] = entry?.href.split('#') ?? []
    const later = pageAt(35, path ?? '')
    assert.ok(later.entries.some((item) => item.id === id))
    assert.ok(!pageAt(35, view).entries.some((item) => item.id === id))
  }
})

test('checked-in releases have distinct package versions and match their filenames', () => {
  const dir = join(import.meta.dirname, '../content/releases')
  const seen = new Set<string>()
  for (const { file, data } of readReleases(dir)) {
    assert.equal(file, data.sha + '.json')
    for (const item of data.packages) {
      assert.ok(!seen.has(tagOf(item)), tagOf(item))
      seen.add(tagOf(item))
    }
  }
  assert.ok(seen.size > 0)
})
