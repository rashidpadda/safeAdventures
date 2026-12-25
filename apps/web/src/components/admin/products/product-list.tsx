'use client';

/** The "Products and prices" screen, moved from the old console; restyled in its Phase 2 task. */
import { field, Status } from '../../admin-kit';
import { ProductEditor } from './editor/product-editor';
import { ProductRow } from './product-row';
import { useProductList } from './use-product-list';

export function ProductList() {
  const list = useProductList();
  const { categories, shown, filter, setFilter, query, setQuery } = list;
  const { editing, edit, closeEditor, duplicate, message } = list;

  if (editing)
    return <ProductEditor product={editing} categories={categories} onClose={closeEditor} />;

  return (
    <section aria-labelledby="products-heading">
      <h1 id="products-heading" className="font-display text-4xl">
        Products and prices
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        To add a new car, safari, or transfer, duplicate a similar one and edit the copy.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="sr-only">Service</span>
          <select className={field} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All services</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name.en}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="sr-only">Search</span>
          <input
            className={field}
            placeholder="Search by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="mt-3">
        <Status message={message} />
      </div>
      <ul className="mt-4 divide-y divide-sand-300 rounded-3xl border border-sand-300 bg-surface">
        {shown.map((row) => (
          <ProductRow
            key={row.id}
            row={row}
            categoryName={
              categories.find((c) => c.slug === row.categorySlug)?.name.en ?? row.categorySlug
            }
            onEdit={edit}
            onDuplicate={duplicate}
          />
        ))}
      </ul>
    </section>
  );
}
