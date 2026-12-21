interface OtlpValue {
  stringValue?: string
  intValue?: string
  boolValue?: boolean
  doubleValue?: number
  arrayValue?: { values?: OtlpValue[] }
}

interface OtlpAttribute {
  key: string
  value: OtlpValue
}

interface OtlpSpan {
  traceId: string
  spanId: string
  name: string
  attributes?: OtlpAttribute[]
  links?: { traceId: string; spanId: string }[]
}

interface TracesResponse {
  result?: {
    resourceSpans?: {
      resource?: { attributes?: OtlpAttribute[] }
      scopeSpans?: { spans?: OtlpSpan[] }[]
    }[]
  }
}

export interface TracedSpan {
  traceId: string
  spanId: string
  name: string
  attributes: Record<string, unknown>
  links: { traceId: string; spanId: string }[]
  pod: unknown
}

const SERVICE = 'rblocks-next'
const LOOKAHEAD_MS = 60_000

function valueOf(value: OtlpValue): unknown {
  if (value.arrayValue)
    return (value.arrayValue.values ?? []).map((item) => valueOf(item))
  if (value.intValue !== undefined) return Number(value.intValue)
  return value.stringValue ?? value.boolValue ?? value.doubleValue
}

const attributesOf = (attributes: OtlpAttribute[] = []) =>
  Object.fromEntries(attributes.map(({ key, value }) => [key, valueOf(value)]))

export class Jaeger {
  readonly #url: string

  constructor(url: string) {
    this.#url = url
  }

  spans(operation: string, sinceMs: number) {
    const query = new URLSearchParams({
      'query.service_name': SERVICE,
      'query.operation_name': operation,
      'query.start_time_min': new Date(sinceMs).toISOString(),
      'query.start_time_max': new Date(Date.now() + LOOKAHEAD_MS).toISOString(),
      'query.num_traces': '200',
    })
    return this.#spans(
      `/api/v3/traces?${query}`,
      (span) => span.name === operation,
    )
  }

  async #spans(
    path: string,
    keep: (span: OtlpSpan) => boolean,
  ): Promise<TracedSpan[]> {
    const response = await fetch(`${this.#url}${path}`)
    if (!response.ok) return []
    const { result } = (await response.json()) as TracesResponse
    return (result?.resourceSpans ?? []).flatMap(({ resource, scopeSpans }) => {
      const pod = attributesOf(resource?.attributes)['k8s.pod.name']
      return (scopeSpans ?? [])
        .flatMap((scope) => scope.spans ?? [])
        .filter((span) => keep(span))
        .map((span) => ({
          traceId: span.traceId,
          spanId: span.spanId,
          name: span.name,
          attributes: attributesOf(span.attributes),
          links: span.links ?? [],
          pod,
        }))
    })
  }
}
