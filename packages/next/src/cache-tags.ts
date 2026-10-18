import { trace, type Span } from '@opentelemetry/api'
import { cacheTag as nextCacheTag } from 'next/cache'

const tagsBySpan = new WeakMap<Span, Set<string>>()

export function cacheTag(...tags: string[]) {
  nextCacheTag(...tags)
  const span = trace.getActiveSpan()
  if (!span?.isRecording()) return
  const collected = tagsBySpan.get(span) ?? new Set<string>()
  for (const tag of tags) collected.add(tag)
  tagsBySpan.set(span, collected)
  span.setAttribute('rblocks.cache.tags', [...collected])
}
