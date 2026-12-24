import { Card } from '@/components/admin/ui/card';
import { CheckboxField } from '@/components/ui/field';
import { SettingBox } from './setting-box';
import { settingsStrings as words } from './strings';
import type { SettingsDraft } from './use-settings-draft';

const COMPANY = [
  'legalName',
  'licenceNo',
  'dtcmNo',
  'taxRegistrationNo',
  'addressEn',
  'addressAr',
] as const;
const CONTACT = ['whatsapp', 'phone', 'email', 'hoursEn', 'hoursAr'] as const;

export function SettingsCards({ draft }: { draft: SettingsDraft }) {
  return (
    <fieldset disabled={draft.isBusy} className="min-w-0 space-y-4">
      <Card title={words.company}>
        <div className="grid gap-4 sm:grid-cols-2">
          {COMPANY.map((field) => (
            <SettingBox key={field} draft={draft} field={field} />
          ))}
        </div>
      </Card>
      <Card title={words.contact}>
        <div className="grid gap-4 sm:grid-cols-2">
          {CONTACT.map((field) => (
            <SettingBox key={field} draft={draft} field={field} />
          ))}
        </div>
      </Card>
      <Card title={words.booking} description={words.hints.isPaused}>
        <div className="space-y-3">
          <CheckboxField
            id="setting-isPaused"
            label={words.labels.isPaused}
            checked={draft.values.isPaused}
            onChange={(event) => draft.edit('isPaused', event.target.checked)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SettingBox draft={draft} field="messageEn" />
            <SettingBox draft={draft} field="messageAr" />
          </div>
        </div>
      </Card>
    </fieldset>
  );
}
