import { execFileSync } from 'node:child_process'

import { PUBLIC_DOMAINS, registeredDomains } from './railway.ts'

const registered = await registeredDomains()

for (const { service, domain, port } of PUBLIC_DOMAINS) {
  const args = registered.has(domain)
    ? ['domain', 'status', domain, '--service', service]
    : ['domain', domain, '--service', service, '--port', String(port)]
  execFileSync('railway', args, { stdio: 'inherit' })
}
