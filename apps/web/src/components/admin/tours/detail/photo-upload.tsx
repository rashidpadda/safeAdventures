'use client';

import { IMAGE_UPLOAD_TYPES, uploadProblemOf } from '@safeadventures/shared';
import { useState, type ChangeEvent } from 'react';
import { kitStrings } from '@/components/admin/ui/strings';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Field, controlClass } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { toursClient } from '../tours-client';
import { tourDetailStrings as words } from './strings';

/** Sends a photo and hands back its key. Anything that goes wrong is said under the box. */
export function PhotoUpload({ onUploaded }: { onUploaded: (imageKey: string) => void }) {
  const { isBusy, error, run, reset } = useClientAction();
  const [problem, setProblem] = useState<string | null>(null);

  async function send(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    reset();
    const found = uploadProblemOf(file);
    setProblem(found ? words.uploadProblems[found] : null);
    if (!found) {
      const result = await run(async () => (await toursClient()).uploadImage(file));
      if (result?.ok) onUploaded(result.data.imageKey);
      else if (result?.error === 'refused' && result.reason === 'upload_unavailable') {
        setProblem(words.uploadProblems.unavailable);
      }
    }
    // So the same file can be chosen again.
    input.value = '';
  }

  const failure = problem ?? (error && error !== 'refused' ? kitStrings.actionErrors[error] : null);
  return (
    <Field id="tour-upload" label={words.upload} hint={words.uploadHint} error={failure}>
      {(field) => (
        <input
          {...field}
          type="file"
          accept={IMAGE_UPLOAD_TYPES.join(',')}
          disabled={isBusy}
          className={cn(controlClass, 'py-2.5 text-sm')}
          onChange={(event) => void send(event)}
        />
      )}
    </Field>
  );
}
