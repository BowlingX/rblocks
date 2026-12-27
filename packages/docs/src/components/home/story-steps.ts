export const storySteps = [
  {
    id: 'add-a-component',
    title: 'Add a component',
    description:
      'Editors place your registered React components inside allowed slots.',
  },
  {
    id: 'write-on-the-page',
    title: 'Write on the page',
    description: 'Edit rich text inline while collaborators see changes live.',
  },
  {
    id: 'change-its-fields',
    title: 'Change its fields',
    description:
      'The inspector generates controls and validation from your schema.',
  },
  {
    id: 'work-with-an-agent',
    title: 'Work with an agent',
    description: 'MCP agents edit drafts with your team.',
  },
  {
    id: 'compare-screen-sizes',
    title: 'Compare screen sizes',
    description:
      'Preview and edit desktop and mobile breakpoints side by side.',
  },
] as const

/** The position at which the window has made room for the steps. */
export const STEPS_APPEAR = 0.8

export type StoryStepId = (typeof storySteps)[number]['id']
