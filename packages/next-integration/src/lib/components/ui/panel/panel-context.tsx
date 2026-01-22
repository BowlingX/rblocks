'use client';

import { createContext, useContext } from 'react';

interface PanelContextValue {
  collapsible: boolean;
  disabled: boolean;
}

export const PanelContext = createContext<PanelContextValue>({
  collapsible: false,
  disabled: false,
});

export function usePanelContext() {
  return useContext(PanelContext);
}
