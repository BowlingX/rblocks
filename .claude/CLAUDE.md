# Project: Blocks

A full-stack collaborative document editing CMS built with real-time CRDT synchronization.

## Tech Stack

- **Frontend:** Next.js 16.1 (App Router) + React 19 + TypeScript
- **Backend:** PostGraphile 5 (GraphQL for PostgreSQL) + Hocuspocus (WebSocket)
- **Database:** PostgreSQL 18 with PostGIS
- **Styling:** Tailwind CSS 4 (application) + CSS Modules (CMS/editor)
- **State:** Zustand
- **Validation:** Zod
- **Real-time Sync:** Yjs (CRDT) + Hocuspocus
- **Package Manager:** pnpm 10.26
- **Linting/Formatting:** oxlintrc/oxfmt

## Monorepo Structure

```
blocks/
├── packages/
│   ├── next-integration/   # Frontend Next.js app
│   ├── backend/            # GraphQL + WebSocket server
│   └── ui-components/      # Shared UI (placeholder)
├── postgres/               # DB initialization scripts
└── docker-compose.yaml     # Local PostgreSQL
```

## Commands

### Development

```bash
# Frontend (from packages/next-integration)
pnpm dev                    # Next.js with Turbopack

# Backend (from packages/backend)
pnpm dev                    # tsx watch mode (port 9000)
```

### Code Quality

```bash
pnpm qa                     # Run all linting (Typescript + Biome)
pnpm fallow audit           # Runs fallow audit (code quality, dups, complexity)
pnpm fix                    # oxlint/oxfmt auto-fix (including unsafe)
pnpm lint-ts                # TypeScript type check (tsc --noEmit)
```

### Testing

```bash
pnpm test                   # Vitest (unit + Storybook tests)
pnpm storybook              # Component development (port 6006)
```

### Database

```bash
pnpm migrate                # Run graphile-migrate
pnpm migrate:watch          # Watch mode for migrations
docker compose up -d        # Start PostgreSQL (port 5556)
```

### Build

```bash
pnpm build                  # Next.js production build
pnpm storybook:build        # Storybook static export
```

## Key Directories

### Frontend (`packages/next-integration/src/`)

- `app/` - Next.js App Router pages
- `lib/cms/` - CMS components, schemas, and registry
- `lib/components/ui/` - Reusable UI component library
- `lib/yjs/` - Custom Yjs CRDT implementations
- `lib/schema/` - Zod schemas with CMS metadata
- `components/` - Page-level components

### Backend (`packages/backend/src/`)

- `server.ts` - Main entry point (PostGraphile + Hocuspocus)

## Architecture Patterns

### Schema-Driven UI

Components are paired with Zod schemas that define both TypeScript types and UI metadata:

```typescript
const schema = z.object({
  title: z.string().cms({ label: 'Title', widget: 'input' }),
})
type Props = PropsOf<typeof schema>
```

### State Management

- Zustand stores with `useShallow()` for optimized subscriptions
- Context export pattern for backward compatibility

### Event Listeners

- Use `AbortController` for event listener cleanup instead of manual `removeEventListener`

```typescript
useEffect(() => {
  const controller = new AbortController()
  const signal = controller.signal
  window.addEventListener('click', handler, { signal })
  document.addEventListener('keydown', handler, { capture: true, signal })
  return () => controller.abort()
}, [handler])
```

### Real-time Collaboration

- `YTreeOptimized` - Custom CRDT tree with fractional indexing
- Hocuspocus server syncs Yjs state to PostgreSQL
- RichText fields use Y.XmlFragment for collaborative editing

### Component Registry

- Schema registry for validation
- Component registry for rendering
- Slot-based composition for nested components

### Styling Architecture

The project uses two styling approaches:

**Tailwind CSS** - For application-level components only:

- Page layouts in `app/`
- Application chrome (navigation, headers, etc.)
- Non-CMS related UI

**CSS Modules + Design System** - For CMS/editor components:

- All components in `lib/components/ui/`
- Scoped via `BlocksProvider` component from `lib/components/ui/theme`
- Design tokens defined as CSS custom properties (`--blocks-*`)
- Ensures editor styles are isolated and portable

**CSS Cascade Layers** - Nested sub-layers under a single `blocks` parent so consumers can position the library with one name:

```css
@layer blocks;
@layer blocks.reset, blocks.tokens, blocks.components, blocks.modifiers;
```

Consumers slot the library in via `@layer reset, blocks, app;` and only optionally reach inside.

| Layer               | Purpose                                                        |
| ------------------- | -------------------------------------------------------------- |
| `blocks.reset`      | Scoped CSS reset within `.blocks-root`                         |
| `blocks.tokens`     | Design tokens (CSS custom properties)                          |
| `blocks.components` | Component-specific styles                                      |
| `blocks.modifiers`  | Modifier classes that override component styles when composing |

**Using blocks.modifiers** - When a component composes another component and needs to override its styles:

```css
/* Component's own styles */
@layer blocks.components {
  .root { ... }
}

/* Modifier classes applied to composed components */
@layer blocks.modifiers {
  .panel { /* overrides Panel styles */ }
  .content { /* overrides Panel.Body styles */ }
}
```

For the full styling contract (tokens, variants via cva, `render` prop, namespace exports), see `packages/docs/content/docs/architecture/styling.mdx`.

**ClassName merging** - Use `clsx` for combining class names:

```typescript
import clsx from 'clsx';

<div className={clsx(styles.root, isActive && styles.active, className)} />
```

## Configuration Files

| File                  | Purpose                                   |
| --------------------- | ----------------------------------------- |
| `tsconfig.json`       | TypeScript configuration (ES2024, strict) |
| `next.config.ts`      | Next.js configuration                     |
| `vitest.config.ts`    | Test configuration (unit + Storybook)     |
| `.storybook/`         | Storybook configuration                   |
| `pnpm-workspace.yaml` | Monorepo workspace definition             |

## Path Aliases

- `@/*` → `./src/*` (in next-integration)

## Database

PostgreSQL runs on port **5556** locally via Docker.

Tables:

- `app_public.document` - Document state and collaboration data

Roles:

- `owner` - Superuser for migrations
- `client` - Restricted access for app

## Testing Strategy

All tests run via Vitest (`pnpm test`):

- **Unit tests:** `*.spec.ts` files for logic (Yjs/CRDT, utilities, etc.)
- **Component tests:** Storybook stories (`*.stories.tsx`) - automatically tested by Vitest via `@storybook/addon-vitest`
- **Browser tests:** Playwright integration for E2E scenarios

When adding new components:

1. Create a `*.stories.tsx` file with representative stories
2. Stories serve as both documentation and tests
3. Accessibility checks run automatically on all stories

## TypeScript Conventions

- **No explicit return types** unless required for type safety or public API contracts. Let TypeScript infer return types.

  ```typescript
  // Good - inferred return type
  function add(a: number, b: number) {
    return a + b
  }

  // Avoid - unnecessary explicit return type
  function add(a: number, b: number): number {
    return a + b
  }
  ```

- **Never copy types** - When forwarding props from another component, use `Pick` with `ComponentProps<typeof Component>` instead of manually copying type definitions.

  ```typescript
  // Good - derive types from the source component
  interface MyProps extends Pick<
    ComponentProps<typeof Menu.Positioner>,
    'sideOffset'
  > {
    // own props
  }

  // Avoid - manually copying type definitions
  interface MyProps {
    sideOffset?: number // copied from Menu.Positioner
  }
  ```

## Comments Policy

- **No section banner comments** — Do not add decorative dividers like `// ===...` or `// ---...`. The code structure should speak for itself.
- **No descriptive comments** — Do not add comments that describe what code does. No inline explanations, no function-level summaries, no "this section handles X" comments.
- **Only documentation comments** — Comments are allowed ONLY when they serve Storybook/documentation generation:
  - JSDoc on component props (`/** Description for Storybook controls */`)
  - JSDoc on the component itself (renders in Storybook docs)
  - Comments on stories or story files for documentation rendering
- When in doubt, don't comment. Clean, well-named code is preferred over commented code.

## Notes

- Uses Next.js App Router (not Pages Router)
- Server Components + Client Components pattern
- Build ignores TypeScript errors (`typescript.ignoreBuildErrors: true`)
