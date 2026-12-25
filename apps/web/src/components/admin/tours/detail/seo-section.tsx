import { Card } from '@/components/admin/ui/card';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { tourDetailStrings as words } from './strings';

const FIELDS = [
  ['seoTitle', 120],
  ['seoDescription', 300],
] as const;

/** What search engines show. It has no other home, so both languages are edited here. */
export function SeoSection({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  return (
    <Card title={words.arabic.seo}>
      <fieldset disabled={isBusy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        {FIELDS.flatMap(([field, maxLength]) =>
          (['en', 'ar'] as const).map((language) => {
            const name = draftStrings.fields[field];
            const Box = field === 'seoDescription' ? TextArea : TextInput;
            return (
              <Field
                key={`${field}-${language}`}
                id={`tour-${field}-${language}`}
                label={words.arabic[language === 'en' ? 'inEnglish' : 'inArabic'](name)}
                error={language === 'en' ? errors[field] : undefined}
              >
                {(box) => (
                  <Box
                    {...box}
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    lang={language}
                    maxLength={maxLength}
                    value={values[field][language]}
                    onChange={(event) =>
                      edit(field, { ...values[field], [language]: event.target.value })
                    }
                  />
                )}
              </Field>
            );
          }),
        )}
      </fieldset>
    </Card>
  );
}
