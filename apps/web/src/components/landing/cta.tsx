'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { z } from 'zod';
import { PACKAGES } from '@/content/desert';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { useSiteSettings, whatsappHref, WhatsAppLink } from '@/components/site-settings';
import { SandParticles } from './effects';
import { productHref } from './types';
import { BackgroundVideo } from './video';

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
        <button
          type="submit"
          className="btn-heat inline-flex h-12 items-center gap-2 rounded-full px-6 font-display uppercase tracking-wider"
        >
          <MessageCircle className="h-5 w-5" aria-hidden />
          {t('send')}
        </button>
        <Link
          href={productHref(pkg.slug)}
          className="text-sm font-semibold text-desert-gold underline-offset-4 hover:underline"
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
  const video = useSiteSettings().home.videos.cta || 'camels-sunset';
  return (
    <section
      id="book"
      aria-labelledby="cta-title"
      className="relative isolate scroll-mt-20 overflow-hidden bg-dusk py-24 text-white"
    >
      <div className="absolute inset-0 -z-20">
        <BackgroundVideo name={video} />
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(10,10,10,0.78),rgba(10,10,10,0.2))] rtl:bg-[linear-gradient(270deg,rgba(10,10,10,0.78),rgba(10,10,10,0.2))]"
      />
      <SandParticles className="-z-10" density={50} />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 lg:grid-cols-2">
        <div>
          <h2 id="cta-title" className="font-display text-5xl uppercase leading-[0.95] md:text-7xl">
            {t('title')}
          </h2>
          <div className="mt-8 flex flex-wrap gap-4">
            <a
              href="#packages"
              className="btn-heat inline-flex h-14 items-center rounded-full px-8 font-display text-lg uppercase tracking-wider"
            >
              {t('book')}
            </a>
            <WhatsAppLink className="inline-flex h-14 items-center gap-2 rounded-full bg-[#25D366] px-7 font-display text-lg uppercase tracking-wider text-jet transition hover:scale-105">
              <MessageCircle className="h-5 w-5" aria-hidden />
              {t('whatsapp')}
            </WhatsAppLink>
          </div>
        </div>
        <QuickBooking />
      </div>
    </section>
  );
}
