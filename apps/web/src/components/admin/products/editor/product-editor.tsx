'use client';

/** The product editor, moved from the old console; restyled in its Phase 2 task. */
import { Trash2 } from 'lucide-react';
import { Status } from '../../../admin-kit';
import { Button } from '../../../ui/button';
import type { AdminCategory, AdminProduct } from '../../catalog-types';
import { BasicsCard } from './basics-card';
import { ExtrasCard } from './extras-card';
import { ListsCard } from './lists-card';
import { PackagesCard } from './packages-card';
import { PhotoCard } from './photo-card';
import { useProductEditor } from './use-product-editor';
import { VehicleCard } from './vehicle-card';

export function ProductEditor({
  product,
  categories,
  onClose,
}: {
  product: AdminProduct;
  categories: AdminCategory[];
  onClose: (message?: string) => void;
}) {
  const editor = useProductEditor(product, onClose);
  const { draft, set } = editor;
  const saveButton = (
    <Button variant="cta" onClick={() => void editor.save()} disabled={editor.isBusy}>
      {editor.isBusy ? 'Saving…' : 'Save changes'}
    </Button>
  );
  return (
    <section aria-labelledby="editor-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="editor-heading" className="font-display text-4xl">
          {draft.title.en || 'Untitled'}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onClose()}>
            Back without saving
          </Button>
          {saveButton}
        </div>
      </div>
      <Status message={editor.message} />
      <BasicsCard draft={draft} set={set} categories={categories} />
      <PhotoCard draft={draft} set={set} onUpload={editor.upload} />
      {draft.vehicle ? (
        <VehicleCard vehicle={draft.vehicle} onChange={(vehicle) => set('vehicle', vehicle)} />
      ) : null}
      <PackagesCard draft={draft} onVariantChange={editor.setVariant} />
      <ExtrasCard draft={draft} set={set} onAddonChange={editor.setAddon} />
      <ListsCard listText={editor.listText} onChange={editor.setList} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={() => void editor.remove()} className="text-danger">
          <Trash2 className="h-4 w-4" aria-hidden />
          Delete product
        </Button>
        {saveButton}
      </div>
    </section>
  );
}
