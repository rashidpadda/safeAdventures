/** What a copy of a tour is made of: the stored records without their identity. Pure. */
import { identifiedRules, type StoredRule } from '../../catalog/price-rule-identity';

const SLUG_LENGTH = 80;
const TITLE_LENGTH = 200;

type Row = object;

/** `base-copy`, then `base-copy-2`…, cut to fit. */
export function copySlug(base: string, attempt: number): string {
  const end = attempt === 1 ? '-copy' : `-copy-${attempt}`;
  return `${base.slice(0, SLUG_LENGTH - end.length).replace(/-+$/, '')}${end}`;
}

const titled = (name: string, ending: string) =>
  name ? `${name.slice(0, TITLE_LENGTH - ending.length).trimEnd()}${ending}` : '';

/** Everything but the identity the database gives a new record. */
export function freshRow<Stored extends Row>(row: Stored): Record<string, unknown> {
  const fields = { ...row } as Record<string, unknown>;
  for (const key of ['_id', 'createdAt', 'updatedAt', '__v']) delete fields[key];
  return fields;
}

export function copiedProduct(
  source: { title: { en: string; ar: string }; order: number },
  slug: string,
) {
  const { en, ar } = source.title;
  return {
    ...freshRow(source),
    slug,
    title: { en: titled(en, ' (copy)'), ar: titled(ar, ' (نسخة)') },
    status: 'hidden',
    order: source.order + 1,
    deletedAt: null,
  };
}

/** A copied package's rules are its own: new ids. */
export function copiedVariant(source: { priceRules: StoredRule[] }, productId: string, at: Date) {
  const unnamed = source.priceRules.map((rule) => {
    const fields: StoredRule = { ...rule };
    delete fields.id;
    delete fields.updatedAt;
    return fields;
  });
  return { ...freshRow(source), productId, priceRules: identifiedRules(unnamed, at) };
}
