'use client';

import type { Me } from '@safeadventures/shared';
import { createContext, useContext } from 'react';

export const StaffContext = createContext<Me | null>(null);

/** The signed-in staff member. Only usable inside the access gate. */
export function useStaff(): Me {
  const staff = useContext(StaffContext);
  if (!staff) throw new Error('useStaff needs the admin access gate above it.');
  return staff;
}
