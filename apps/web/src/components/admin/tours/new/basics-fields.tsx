'use client';

import { PHOTO_LIBRARY, PRODUCT_TYPES } from '@safeadventures/shared';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { toursClient } from '../tours-client';
import { CITY_SLUGS } from './new-tour-form';
import { newTourStrings as words } from './strings';
import { TourSelectField, TourTextField, type NewTourFieldsProps } from './tour-field';

export function BasicsFields(props: NewTourFieldsProps) {
  const { state } = useClientQuery('services', async () => (await toursClient()).listServices());
  const services = state.status === 'ready' ? state.data : [];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TourTextField {...props} name="title" maxLength={200} className="sm:col-span-2" />
      <TourTextField
        {...props}
        name="slug"
        maxLength={80}
        hint={words.slugHint}
        className="sm:col-span-2"
      />
      <TourSelectField {...props} name="type">
        {PRODUCT_TYPES.map((type) => (
          <option key={type} value={type}>
            {words.types[type]}
          </option>
        ))}
      </TourSelectField>
      <TourSelectField {...props} name="categorySlug">
        <option value="">{words.choose}</option>
        {services.map((service) => (
          <option key={service.slug} value={service.slug}>
            {service.name.en}
          </option>
        ))}
      </TourSelectField>
      <TourSelectField {...props} name="citySlug">
        {CITY_SLUGS.map((city) => (
          <option key={city} value={city}>
            {words.cities[city]}
          </option>
        ))}
      </TourSelectField>
      <TourSelectField {...props} name="imageKey">
        <option value="">{words.choose}</option>
        {PHOTO_LIBRARY.map((key) => (
          <option key={key} value={key}>
            {words.photoName(key)}
          </option>
        ))}
      </TourSelectField>
    </div>
  );
}
