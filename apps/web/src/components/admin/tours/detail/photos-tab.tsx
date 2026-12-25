'use client';

import { imageKeySchema } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { ExperiencePhoto, PHOTOS } from '@/components/experience-photo';
import { Field, Select, TextInput } from '@/components/ui/field';
import { keyOfLink, linkOfKey } from '../draft/photo-link';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { PhotoUpload } from './photo-upload';
import { tourDetailStrings as words } from './strings';

const LIBRARY = [...PHOTOS].sort();

/** A tour has one photo: from the library, an upload, or a link. */
export function PhotosTab({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const key = values.imageKey;
  const isLibrary = PHOTOS.has(key);
  // A half-typed link is not given to the image.
  const shown = imageKeySchema.safeParse(key).success ? key : '';
  return (
    <Card title={draftStrings.fields.imageKey}>
      <fieldset disabled={isBusy} className="min-w-0 space-y-4">
        <span className="relative block aspect-video w-full max-w-md overflow-hidden rounded-2xl bg-ink">
          <ExperiencePhoto kind={shown} title={words.photoAlt(values.title.en)} sizes="448px" />
        </span>
        <Field id="tour-library" label={words.library}>
          {(field) => (
            <Select
              {...field}
              value={isLibrary ? key : ''}
              onChange={(event) => event.target.value && edit('imageKey', event.target.value)}
            >
              <option value="">{words.notFromLibrary}</option>
              {LIBRARY.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <PhotoUpload onUploaded={(imageKey) => edit('imageKey', imageKey)} />
        <Field id="tour-link" label={words.link} error={errors.imageKey}>
          {(field) => (
            <TextInput
              {...field}
              type="url"
              placeholder="https://"
              value={linkOfKey(key)}
              onChange={(event) => edit('imageKey', keyOfLink(event.target.value.trim()))}
            />
          )}
        </Field>
      </fieldset>
    </Card>
  );
}
