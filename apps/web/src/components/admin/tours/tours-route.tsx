'use client';

import { ProductList } from '@/components/admin/products/product-list';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource, type ModuleSource } from '@/lib/admin-api/registry';
import { ToursScreen } from './tours-screen';

function screenFor(source: ModuleSource) {
  switch (source) {
    case 'mock':
    case 'live':
      return <ToursScreen />;
    case 'legacy':
      return <ProductList />;
    case 'unavailable':
      return <StatePanel kind="unavailable" />;
    default: {
      const never: never = source;
      return never;
    }
  }
}

/** `/admin/products`: the registry decides between the new screens and the old one. */
export function ToursRoute() {
  return screenFor(moduleSource('tours'));
}
