export const storySteps = [
  {
    id: 'add-a-component',
    title: 'Add a component',
    description: 'Editors pick from the React components you registered.',
  },
  {
    id: 'write-on-the-page',
    title: 'Write on the page',
    description:
      'Everyone who has the draft open sees the text as it is typed.',
  },
  {
    id: 'change-its-fields',
    title: 'Change its fields',
    description: 'The inspector shows the fields from the component’s schema.',
  },
  {
    id: 'work-with-an-agent',
    title: 'Work with an agent',
    description: 'Agents connect through MCP and edit the same draft.',
  },
  {
    id: 'compare-screen-sizes',
    title: 'Compare screen sizes',
    description: 'The canvas renders the page for multiple breakpoints.',
  },
] as const

/** The position at which the window has made room for the steps. */
export const STEPS_APPEAR = 0.8

export type StoryStepId = (typeof storySteps)[number]['id']
