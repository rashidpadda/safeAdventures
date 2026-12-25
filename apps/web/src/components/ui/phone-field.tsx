'use client';

import { useLocale } from 'next-intl';
import { Field, Select, TextInput } from './field';

/** Dial codes offered (no "+"). The visitor's own country is usually in this short list. */
export const DIAL_COUNTRIES = [
  { region: 'AE', dial: '971' },
  { region: 'GB', dial: '44' },
  { region: 'US', dial: '1' },
  { region: 'SA', dial: '966' },
  { region: 'QA', dial: '974' },
  { region: 'KW', dial: '965' },
  { region: 'BH', dial: '973' },
  { region: 'OM', dial: '968' },
  { region: 'EG', dial: '20' },
  { region: 'JO', dial: '962' },
  { region: 'LB', dial: '961' },
  { region: 'IN', dial: '91' },
  { region: 'PK', dial: '92' },
  { region: 'BD', dial: '880' },
  { region: 'PH', dial: '63' },
  { region: 'DE', dial: '49' },
  { region: 'FR', dial: '33' },
  { region: 'IT', dial: '39' },
  { region: 'ES', dial: '34' },
  { region: 'NL', dial: '31' },
  { region: 'CH', dial: '41' },
  { region: 'RU', dial: '7' },
  { region: 'CN', dial: '86' },
  { region: 'AU', dial: '61' },
] as const;

const flag = (region: string) =>
  String.fromCodePoint(...[...region].map((char) => 0x1f1a5 + char.charCodeAt(0)));

/**
 * Phone with country code: a country select (flag and dial code) and the number. The form builds
 * the E.164 value (`+` dial digits) from the two, see `toE164` in lib/checkout-schema. Both parts
 * stay left to right in Arabic, as phone numbers read.
 */
export function PhoneField({
  id,
  label,
  countryLabel,
  hint,
  error,
  dial,
  national,
  onDialChange,
  onNationalChange,
}: {
  id: string;
  label: string;
  countryLabel: string;
  hint?: string;
  error?: string | null;
  dial: string;
  national: string;
  onDialChange: (dial: string) => void;
  onNationalChange: (value: string) => void;
}) {
  const locale = useLocale();
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale], { type: 'region' });
  } catch {
    names = null;
  }
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(control) => (
        <div className="flex gap-2" dir="ltr">
          <Select
            aria-label={countryLabel}
            value={dial}
            onChange={(event) => onDialChange(event.target.value)}
            className="w-[132px] shrink-0 pe-6"
          >
            {DIAL_COUNTRIES.map((country) => (
              <option
                key={country.region}
                value={country.dial}
                title={names?.of(country.region) ?? country.region}
              >
                {flag(country.region)} +{country.dial}
              </option>
            ))}
          </Select>
          <TextInput
            {...control}
            name="phone-national"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={national}
            onChange={(event) => onNationalChange(event.target.value)}
          />
        </div>
      )}
    </Field>
  );
}
