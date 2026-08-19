# Project: rblocks

## Commands

Run from the repo root (turbo fans out to all packages):

```bash
pnpm qa                     # Lint + format check + TypeScript (tsc --noEmit)
pnpm fix                    # oxlint/oxfmt auto-fix
pnpm test                   # Vitest (unit + Storybook tests)
pnpm test-db                # Backend tests against the local database
pnpm fallow-audit           # Fallow quality gate (dead code, dups, complexity)
```

Fallow audit is a real quality gate: refactor findings away instead of suppressing them.

## Comments Policy

- **No section banner comments** — Do not add decorative dividers like `// ===...` or `// ---...`. The code structure should speak for itself.
- **No mdashes** — Do not use mdashes (`—`) in comments or other places. Use regular dashes (`-` or `;`) instead.
- **No descriptive comments** — Do not add comments that describe what code does. No inline explanations, no function-level summaries, no "this section handles X" comments.
- **Only documentation comments** — Comments are allowed ONLY when they serve Storybook/documentation generation:
  - JSDoc on component props (`/** Description for Storybook controls */`)
  - JSDoc on the component itself (renders in Storybook docs)
  - Comments on stories or story files for documentation rendering
- **SQL: `comment on` is the documentation** — In migrations, document functions/tables/columns via `comment on ...` statements (PostGraphile surfaces them as GraphQL descriptions). Write them for API consumers: one or two sentences, including null semantics (e.g. "Null for non-page documents."). `--` comments are only for non-obvious design decisions (the why, never the what) and must stay short — a few lines, not a design document.
- When in doubt, don't comment. Clean, well-named code is preferred over commented code.
