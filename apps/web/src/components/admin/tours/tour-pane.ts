'use client';

import { createContext, useContext } from 'react';

/** Set while a tour is shown beside the list, rather than on a page of its own. */
export interface TourPane {
  /** The tour changed, so the list beside it must be read again. */
  listChanged: () => void;
}

export const TourPaneContext = createContext<TourPane | null>(null);
export const useTourPane = () => useContext(TourPaneContext);
