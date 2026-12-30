/** For a search field that keeps the focus while its keys move through a list. */
export const comboboxProps = (listId: string, activeId: string | undefined) =>
  ({
    role: 'combobox',
    'aria-expanded': true,
    'aria-controls': listId,
    'aria-activedescendant': activeId,
    'aria-autocomplete': 'list',
  }) as const
