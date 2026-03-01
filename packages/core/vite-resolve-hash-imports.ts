import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const dirname =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

export default function resolveHashImports(): Plugin {
  return {
    name: 'resolve-hash-imports',
    enforce: 'pre',
    resolveId(source) {
      if (!source.startsWith('#')) return null;

      const bare = source.slice(1);

      if (bare.endsWith('.ts') || bare.endsWith('.tsx')) {
        const resolved = path.join(dirname, 'src', bare);
        if (fs.existsSync(resolved)) return resolved;
      }

      const indexPath = path.join(dirname, 'src', bare, 'index.ts');
      if (fs.existsSync(indexPath)) return indexPath;

      return null;
    },
  };
}
