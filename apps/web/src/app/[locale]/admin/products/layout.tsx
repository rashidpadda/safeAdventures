import type { ReactNode } from 'react';
import { TourWorkspace } from '@/components/admin/tours/tour-workspace';

export default function Layout({ children }: { children: ReactNode }) {
  return <TourWorkspace>{children}</TourWorkspace>;
}
