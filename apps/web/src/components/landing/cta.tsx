'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { z } from 'zod';
import { PACKAGES } from '@/content/desert';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { useSiteSettings, whatsappHref, WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { productHref } from './types';

const today = () => new Date().toISOString().slice(0, 10);

const schema = z.object({
  pkg: z.string().min(1),
  date: z
    .string()
    .min(1)
    .refine((value) => value >= today(), 'date'),
  adults: z.coerce.number().int().min(1).max(50),
  children: z.coerce.number().int().min(0).max(50),
  pickup: z.string().trim().min(2),
  name: z.string().trim().min(2),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{8,20}$/, 'phone'),
});
type Field = keyof z.infer<typeof schema>;

function QuickBooking() {
  const t = useTranslations('landing.cta');
  const pk = useTranslations('landing.packages.items');
  const settings = useSiteSettings();
  const id = useId();
  const [values, setValues] = useState<Record<Field, string>>({
    pkg: 'evening',
    date: '',
    adults: '2',
    children: '0',
    pickup: '',
    name: '',
    phone: '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sent, setSent] = useState(false);
  const set = (field: Field) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [field]: event.target.value }));
  const pkg = PACKAGES.find((item) => item.key === values.pkg) ?? PACKAGES[1]!;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = schema.safeParse(values);
    if (!result.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as Field;
        if (next[field]) continue;
        next[field] =
          issue.message === 'phone'
            ? t('phoneInvalid')
            : issue.message === 'date'
              ? t('dateInvalid')
              : t('required');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    const data = result.data;
    const message = t('message', {
      package: pk(`${data.pkg}.name`),
      date: data.date,
      adults: data.adults,
      children: data.children,
      pickup: data.pickup,
      name: data.name,
      phone: data.phone,
    });
    window.open(whatsappHref(settings, message), '_blank', 'noopener,noreferrer');
    setSent(true);
  };

  const field = (name: Field, label: string, input: React.ReactNode, wide = false) => (
    <div className={cn(wide && 'sm:col-span-2')}>
      <label
        htmlFor={`${id}-${name}`}
        className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dune"
      >
        {label}
      </label>
      {input}
      {errors[name] ? (
        <p id={`${id}-${name}-error`} className="mt-1 text-xs text-desert-gold">
          {errors[name]}
        </p>
      ) : null}
    </div>
  );
  const inputClass =
    'h-12 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-white placeholder:text-white/40 focus:border-desert-gold focus:outline-none focus:ring-2 focus:ring-desert-gold/50 [color-scheme:dark]';
  const aria = (name: Field) => ({
    id: `${id}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      className="glass-dark rounded-3xl border border-desert-gold/40 p-6 md:p-8"
    >
      <h3 className="font-display text-3xl uppercase text-white">{t('formTitle')}</h3>
      <p className="mt-1 text-sm text-white/70">{t('formLead')}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {field(
          'pkg',
          t('package'),
          <select {...aria('pkg')} value={values.pkg} onChange={set('pkg')} className={inputClass}>
            {PACKAGES.map((item) => (
              <option key={item.key} value={item.key} className="text-ink">
                {pk(`${item.key}.name`)}
              </option>
            ))}
          </select>,
          true,
        )}
        {field(
          'date',
          t('date'),
          <input
            {...aria('date')}
            type="date"
            min={today()}
            value={values.date}
            onChange={set('date')}
            className={inputClass}
          />,
        )}
        {field(
          'pickup',
          t('pickup'),
          <input
            {...aria('pickup')}
            value={values.pickup}
            onChange={set('pickup')}
            placeholder={t('pickupPlaceholder')}
            autoComplete="street-address"
            className={inputClass}
          />,
        )}
        {field(
          'adults',
          t('adults'),
          <input
            {...aria('adults')}
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            value={values.adults}
            onChange={set('adults')}
            className={inputClass}
          />,
        )}
        {field(
          'children',
          t('children'),
          <input
            {...aria('children')}
            type="number"
            inputMode="numeric"
            min={0}
            max={50}
            value={values.children}
            onChange={set('children')}
            className={inputClass}
          />,
        )}
        {field(
          'name',
          t('name'),
          <input
            {...aria('name')}
            value={values.name}
            onChange={set('name')}
            autoComplete="name"
            className={inputClass}
          />,
        )}
        {field(
          'phone',
          t('phone'),
          <input
            {...aria('phone')}
            type="tel"
            value={values.phone}
            onChange={set('phone')}
            autoComplete="tel"
            placeholder="+971"
            className={inputClass}
          />,
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button type="submit">
          <MessageCircle className="h-5 w-5" aria-hidden />
          {t('send')}
        </Button>
        <Link
          href={productHref(pkg.slug)}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-amber underline-offset-4 hover:underline"
        >
          {t('online')}
        </Link>
      </div>
      <p role="status" className="mt-4 text-sm text-dune">
        {sent ? t('sent') : ''}
      </p>
    </form>
  );
}

export function LandingCta() {
  const t = useTranslations('landing.cta');
  return (
    <section id="book" aria-labelledby="cta-title" className="bg-ink py-14 text-white sm:py-20">
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 sm:px-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <h2
            id="cta-title"
            className="text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] [text-wrap:balance] sm:text-5xl"
          >
            {t('title')}
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#packages">{t('book')}</a>
            </Button>
            <Button asChild variant="whatsapp" size="lg">
              <WhatsAppLink>
                <MessageCircle className="h-5 w-5" aria-hidden />
                {t('whatsapp')}
              </WhatsAppLink>
            </Button>
          </div>
        </div>
        <QuickBooking />
      </div>
    </section>
  );
}
