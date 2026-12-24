/**
 * What a save sends: the document as just read with only the typed boxes written over it. A box
 * someone else changed since it was typed in is left as they made it. Pure.
 */
import { businessSettingsSchema, type SiteDocument } from '@safeadventures/shared';
import {
  formOf,
  withForm,
  type SettingsEdits,
  type SettingsField,
  type SettingsForm,
} from './settings-form.ts';

export { formOf, type SettingsEdits };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Digits only, with the country code. */
const WHATSAPP = /^\d{8,15}$/;

export type SettingsErrors = Partial<Record<'email' | 'whatsapp', true>>;

export interface SettingsPlan {
  /** Null when there is nothing to send, or what there is was refused. */
  document: SiteDocument | null;
  errors: SettingsErrors;
  conflicts: SettingsField[];
  /** The edits that are saved once the document (if any) is accepted. */
  sent: SettingsField[];
}

const trimmed = (value: string | boolean | undefined) =>
  typeof value === 'string' ? value.trim() : value;

export function planSettingsSave(
  edits: SettingsEdits,
  froms: SettingsEdits,
  latest: SiteDocument,
): SettingsPlan {
  const current = formOf(latest);
  const typed = Object.keys(edits) as SettingsField[];
  const errors: SettingsErrors = {};
  if (edits.email !== undefined && !EMAIL.test(edits.email.trim())) errors.email = true;
  if (edits.whatsapp !== undefined && !WHATSAPP.test(edits.whatsapp.trim())) errors.whatsapp = true;
  if (Object.keys(errors).length > 0) {
    return { document: null, errors, conflicts: [], sent: [] };
  }
  const conflicts = typed.filter(
    (field) => current[field] !== froms[field] && current[field] !== trimmed(edits[field]),
  );
  const sent = typed.filter((field) => !conflicts.includes(field));
  const changed = sent.filter((field) => trimmed(edits[field]) !== current[field]);
  if (changed.length === 0) return { document: null, errors, conflicts, sent };
  const form = {
    ...current,
    ...Object.fromEntries(changed.map((field) => [field, trimmed(edits[field])])),
  } as SettingsForm;
  const document = withForm(latest, form);
  // Lengths are held by the boxes themselves; this is the last check before sending.
  if (!businessSettingsSchema.safeParse(document.business).success) {
    return { document: null, errors, conflicts, sent: [] };
  }
  return { document, errors, conflicts, sent };
}
