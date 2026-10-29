function quoted(value: string) {
  return value
    .replaceAll(/[\\"]/gu, String.raw`\$&`)
    .replaceAll(/[^ -~]/gu, ' ')
}

/** A `WWW-Authenticate` challenge such as `DPoP error="invalid_token", algs="ES256"`; parameters without a value are left out. */
export function authChallenge(
  scheme: string,
  params: Record<string, string | undefined>,
) {
  const pairs = Object.entries(params).flatMap(([name, value]) =>
    value === undefined ? [] : [`${name}="${quoted(value)}"`],
  )
  return pairs.length > 0 ? `${scheme} ${pairs.join(', ')}` : scheme
}
