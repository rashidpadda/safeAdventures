import type { ServiceOption } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { Field, Select, TextArea, TextInput } from '@/components/ui/field';
import { withKind, withNumber } from '../draft/cancellation-edits';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { boxValue } from './number-input';
import { tourDetailStrings as words } from './strings';

const CONFIRMATIONS = ['instant', 'on_request'] as const;
const KINDS = ['free_until_hours', 'partial', 'non_refundable'] as const;

/** Where the tour lives on the website and what a guest agrees to when booking it. */
export function TermsSection({
  draft,
  services,
}: {
  draft: TourDraft;
  services: readonly ServiceOption[];
}) {
  const { values, saved, errors, edit, isBusy } = draft;
  const names = draftStrings.fields;
  const policy = values.cancellation;
  return (
    <Card title={words.terms}>
      <fieldset disabled={isBusy} className="grid gap-4 sm:grid-cols-2">
        <Field id="tour-slug" label={names.slug} error={errors.slug}>
          {(field) => (
            <TextInput
              {...field}
              maxLength={80}
              value={values.slug}
              onChange={(event) => edit('slug', event.target.value)}
            />
          )}
        </Field>
        <Field id="tour-service" label={names.categorySlug} error={errors.categorySlug}>
          {(field) => (
            <Select
              {...field}
              value={values.categorySlug}
              onChange={(event) => edit('categorySlug', event.target.value)}
            >
              {services.map((service) => (
                <option key={service.slug} value={service.slug}>
                  {service.name.en}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="tour-confirmation" label={names.confirmationType}>
          {(field) => (
            <Select
              {...field}
              value={values.confirmationType}
              onChange={(event) => {
                const next = CONFIRMATIONS.find((type) => type === event.target.value);
                if (next) edit('confirmationType', next);
              }}
            >
              {CONFIRMATIONS.map((type) => (
                <option key={type} value={type}>
                  {words.confirmations[type]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="tour-cancellation" label={names.cancellation} error={errors.cancellation}>
          {(field) => (
            <Select
              {...field}
              value={policy.kind}
              onChange={(event) => {
                const kind = KINDS.find((entry) => entry === event.target.value);
                if (kind) edit('cancellation', withKind(policy, kind, saved.cancellation));
              }}
            >
              {KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {words.cancellationKinds[kind]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {policy.kind === 'non_refundable' ? null : (
          <Field id="tour-hours" label={words.hours}>
            {(field) => (
              <TextInput
                {...field}
                type="number"
                inputMode="numeric"
                value={boxValue(policy.hours)}
                onChange={(event) =>
                  edit('cancellation', withNumber(policy, 'hours', event.target.value))
                }
              />
            )}
          </Field>
        )}
        {policy.kind === 'partial' ? (
          <Field id="tour-percent" label={words.percent}>
            {(field) => (
              <TextInput
                {...field}
                type="number"
                inputMode="numeric"
                value={boxValue(policy.percent)}
                onChange={(event) =>
                  edit('cancellation', withNumber(policy, 'percent', event.target.value))
                }
              />
            )}
          </Field>
        ) : null}
        <Field id="tour-policy" label={words.policyText} className="sm:col-span-2">
          {(field) => (
            <TextArea
              {...field}
              maxLength={300}
              value={policy.summary.en}
              onChange={(event) =>
                edit('cancellation', {
                  ...policy,
                  summary: { ...policy.summary, en: event.target.value },
                })
              }
            />
          )}
        </Field>
      </fieldset>
    </Card>
  );
}
