export const demoCopy = {
  hero: {
    eyebrow: 'OPEN SOURCE · REACT · YJS',
    title: 'This page is building itself.',
    subtitle:
      "rblocks is a schema-first block editor for React. You're looking at the real thing: an agent is composing this page right now, and every block on it is yours to edit.",
    primaryCta: 'Read the docs',
    secondaryCta: 'View on GitHub',
  },
  features: {
    title: 'One editor. Humans, agents, and your components.',
    intro:
      'Describe blocks as typed React components. rblocks generates the inspector, syncs every keystroke as a CRDT, and hands models the same typed operations your UI uses.',
    items: [
      {
        icon: 'zap',
        name: 'Schema-first',
        title: 'Schema-first blocks',
        body: 'Declare props once with field builders. You get a typed component, a generated inspector form, and validation on every write.',
      },
      {
        icon: 'users',
        name: 'Multiplayer',
        title: 'Multiplayer, for real',
        body: 'Documents are Yjs CRDTs. Presence, remote cursors and per-user undo hold up while three people edit the same heading.',
      },
      {
        icon: 'bot',
        name: 'Agents',
        title: 'Agents are just another editor',
        body: 'The MCP server exposes the same operations as the UI, with editing markers so you can watch what a model touches — and undo it.',
      },
      {
        icon: 'component',
        name: 'Your components',
        title: 'Your React, your breakpoints',
        body: 'The canvas renders your real components in real iframes at real widths. Ship the same tree straight to Next.js.',
      },
    ],
  },
  quote: {
    text: 'Every block on this page is a typed React component. Select one and change it — the document is as much yours as ours.',
    author: 'You',
    role: 'Third editor in this room',
  },
  cta: {
    headline: 'Build your first block in five minutes.',
    command: 'npx @rblocks/create-app my-site',
    buttonLabel: 'Start the quickstart',
  },
} as const
