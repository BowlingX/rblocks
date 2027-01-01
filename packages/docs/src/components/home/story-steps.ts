export const storySteps = [
  {
    id: 'add-a-component',
    title: 'Add a component',
    description: 'Place React components into predefined slots.',
  },
  {
    id: 'write-on-the-page',
    title: 'Edit text inline',
    description: 'Write on the page and see teammates’ changes live.',
  },
  {
    id: 'change-its-fields',
    title: 'Edit component properties',
    description: 'Adjust fields with controls and validation from your schema.',
  },
  {
    id: 'work-with-an-agent',
    title: 'Collaborate with AI agents',
    description: 'Work alongside MCP agents on the same draft.',
  },
  {
    id: 'compare-screen-sizes',
    title: 'Edit across breakpoints',
    description: 'Preview and edit desktop and mobile layouts side by side.',
  },
] as const

/** The position at which the window has made room for the steps. */
export const STEPS_APPEAR = 0.8

export type StoryStepId = (typeof storySteps)[number]['id']
