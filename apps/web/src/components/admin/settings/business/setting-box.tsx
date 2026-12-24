import { Field, TextInput } from '@/components/ui/field';
import { settingsStrings as words } from './strings';
import type { SettingsField } from './settings-form';
import type { SettingsDraft } from './use-settings-draft';

type TextField = Exclude<SettingsField, 'isPaused'>;

const HINTS: Partial<Record<TextField, string>> = {
  dtcmNo: words.hints.dtcmNo,
  taxRegistrationNo: words.hints.taxRegistrationNo,
  whatsapp: words.hints.whatsapp,
};

/** One text box of the settings, in the direction of its language. */
export function SettingBox({ draft, field }: { draft: SettingsDraft; field: TextField }) {
  const isArabic = field.endsWith('Ar');
  return (
    <Field
      id={`setting-${field}`}
      label={words.labels[field]}
      hint={HINTS[field]}
      error={field === 'email' || field === 'whatsapp' ? errorOf(draft, field) : undefined}
    >
      {(box) => (
        <TextInput
          {...box}
          dir={isArabic ? 'rtl' : undefined}
          lang={isArabic ? 'ar' : undefined}
          maxLength={200}
          value={draft.values[field]}
          onChange={(event) => draft.edit(field, event.target.value)}
        />
      )}
    </Field>
  );
}

const errorOf = (draft: SettingsDraft, field: 'email' | 'whatsapp') =>
  draft.errors[field] ? words.errors[field] : undefined;
