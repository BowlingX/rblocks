export const demoCopy = {
  hero: {
    eyebrow: 'OPEN SOURCE · REACT · YJS',
    title: 'Try editing this page.',
    subtitle:
      'Two scripted collaborators are building a page in the reactive blocks editor. Select a block and change the text or color while they work.',
    primaryCta: 'Read the docs',
    secondaryCta: 'View on GitHub',
  },
  features: {
    title: 'How the page comes together',
    intro:
      'Each block on this page is a React component. Its schema tells the editor which fields you can change and which blocks can go inside it.',
    items: [
      {
        icon: 'zap',
        name: 'Schema-first',
        title: 'Editable fields',
        body: 'Select this card to see its fields in the inspector. The same schema defines the TypeScript props and validates edits.',
      },
      {
        icon: 'users',
        name: 'Collaboration',
        title: 'Shared drafts',
        body: 'Watch the other cursors as you type. Yjs syncs changes so you can undo your own edits without undoing someone else’s work.',
      },
      {
        icon: 'bot',
        name: 'Agents',
        title: 'Editing with an agent',
        body: 'On your own site, connect an agent through MCP. It can read component schemas, add blocks and edit the draft alongside you.',
      },
      {
        icon: 'component',
        name: 'Your components',
        title: 'Responsive layouts',
        body: 'The canvas renders your components at different widths. Compare how the cards wrap on a phone and a desktop.',
      },
    ],
  },
  quote: {
    text: 'What would you say here? Select this quote and replace it with your own words.',
    author: 'You',
    role: 'Third editor in this room',
  },
  cta: {
    headline: 'Create your own reactive blocks site.',
    command: 'pnpm create @rblocks my-site',
    buttonLabel: 'Follow the quick start',
  },
} as const
