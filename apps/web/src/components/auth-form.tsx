'use client';

import { Check, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FormEvent, useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import {
  passwordAccepted,
  passwordStrength,
  resetChecklist,
  type StrengthLevel,
} from '@/lib/password-strength';
import { safeNext } from '@/lib/safe-next';
import { checkSession, signedIn } from '@/lib/session';
import { pullWishlist, readWishlist } from '@/lib/wishlist-sync';
import { useSiteSettings, WhatsAppLink } from './site-settings';
import { Button } from './ui/button';
import { Field, TextInput } from './ui/field';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

/** How long the reset link works; matches the API (`forgot` sets it to one hour). */
const RESET_LINK_HOURS = 1;
/** Seconds before "Send the link again" can be used again. */
const RESEND_SECONDS = 30;
/** The API takes one `name` of 2 to 80 characters. */
const NAME_MIN = 2;
const NAME_MAX = 80;

async function post(path: string, body: unknown) {
  return fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Saved safaris once signed in: the device list is added to the account, then the account list comes back. */
async function mergeWishlist() {
  const wish = readWishlist();
  if (wish.length) {
    // Adds first. If this fails the device list is left alone: replacing it with the account's
    // list now would drop what the visitor saved before logging in.
    const pushed = await post('/v1/me/wishlist', { slugs: wish }).catch(() => null);
    if (!pushed?.ok) return;
  }
  // The account list (now the union of both) becomes this device's list.
  await pullWishlist();
}

/** Where to go once signed in: a safe `?next=` path on this site, otherwise the account page. */
function afterLogin(): string {
  return safeNext(new URLSearchParams(window.location.search).get('next')) ?? '/account';
}

/** Password input with a "Show" toggle (44px) inside the field. */
function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  error,
  hint,
  name = 'password',
}: {
  id: string;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  hint?: string;
  name?: string;
}) {
  const t = useTranslations('authForm');
  const [shown, setShown] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      {(props) => (
        <div className="relative">
          <TextInput
            {...props}
            name={name}
            type={shown ? 'text' : 'password'}
            autoComplete={autoComplete}
            dir="ltr"
            value={value}
            onChange={(e) => onChange(e.currentTarget.value)}
            className="pe-20 text-start"
          />
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-pressed={shown}
            aria-label={shown ? t('hidePassword') : t('showPassword')}
            className="absolute end-1 top-1/2 inline-flex h-11 min-w-[4.25rem] -translate-y-1/2 items-center justify-center rounded-xl px-3 text-sm font-bold text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            {shown ? t('hide') : t('show')}
          </button>
        </div>
      )}
    </Field>
  );
}

function Heading({ title, lead }: { title: string; lead?: string }) {
  return (
    <header>
      <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
        {title}
      </h1>
      {lead ? <p className="mt-2.5 text-[15px] leading-relaxed text-ink-muted">{lead}</p> : null}
    </header>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button type="submit" disabled={busy} className="h-12 w-full text-base lg:h-14">
      {children}
    </Button>
  );
}

function ErrorBlock({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-medium leading-relaxed text-danger ring-1 ring-danger/30"
    >
      {children}
    </p>
  );
}

const linkClass =
  'inline-flex min-h-11 min-w-11 items-center font-bold text-terracotta-deep underline underline-offset-4';

function StrengthBar({ password }: { password: string }) {
  const t = useTranslations('authForm.strength');
  const { level, label } = passwordStrength(password);
  const colour = (n: number, l: StrengthLevel) =>
    n > l ? 'bg-line' : l === 1 ? 'bg-danger' : l === 2 ? 'bg-amber' : 'bg-success';
  return (
    <div aria-live="polite">
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={cn('h-1.5 flex-1 rounded-full', colour(n, level))} />
        ))}
      </div>
      <p className="mt-1.5 text-[12.5px] leading-snug text-ink-muted">
        {label === 'good' ? t('good', { count: password.length }) : t(label)}
      </p>
    </div>
  );
}

function LoginForm({ trade = false }: { trade?: boolean }) {
  const t = useTranslations('authForm');
  const uid = useId();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Already signed in (a confirmed 200 only, so /account cannot send us back): leave this page.
  useEffect(() => {
    let active = true;
    void checkSession().then((user) => {
      if (active && user) router.replace(afterLogin());
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await post('/v1/auth/login', { email, password });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      signedIn();
      await mergeWishlist();
      router.push(afterLogin());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {trade ? (
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
          {t('trade.kicker')}
        </p>
      ) : null}
      <Heading
        title={trade ? t('trade.title') : t('login.title')}
        lead={trade ? t('trade.lead') : t('login.lead')}
      />
      {failed ? <ErrorBlock>{t('login.error')}</ErrorBlock> : null}
      <Field id={`${uid}-email`} label={t('email')}>
        {(p) => (
          <TextInput
            {...p}
            name="email"
            type="email"
            required
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
        )}
      </Field>
      <PasswordField
        id={`${uid}-password`}
        label={t('password')}
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <p className="-mt-2 text-end">
        <Link href="/forgot" className={cn(linkClass, 'text-sm')}>
          {t('login.forgot')}
        </Link>
      </p>
      <SubmitButton busy={busy}>{busy ? t('wait') : t('login.submit')}</SubmitButton>
      {trade ? (
        <p className="text-center text-sm text-ink-muted">
          {t('trade.new')}{' '}
          <Link href="/trade#apply" className={linkClass}>
            {t('trade.apply')}
          </Link>
        </p>
      ) : (
        <>
          <div className="flex items-center gap-3 text-sm text-ink-muted" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            {t('or')}
            <span className="h-px flex-1 bg-line" />
          </div>
          <Button
            asChild
            variant="ghost"
            className="h-12 w-full gap-2 bg-stone text-ink hover:bg-line lg:h-14"
          >
            <Link href="/find-booking">
              <Search className="h-4 w-4" aria-hidden />
              {t('login.findBooking')}
            </Link>
          </Button>
          <p className="text-center text-sm text-ink-muted">
            {t('login.new')}{' '}
            <Link href="/register" className={linkClass}>
              {t('login.create')}
            </Link>
          </p>
        </>
      )}
    </form>
  );
}

function RegisterForm() {
  const t = useTranslations('authForm');
  const uid = useId();
  const router = useRouter();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<'name' | 'email' | 'weak' | 'exists' | 'failed' | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // The API takes one name; first and last are joined with a space.
    const name = `${first.trim()} ${last.trim()}`.trim();
    if (!first.trim() || !last.trim() || name.length < NAME_MIN || name.length > NAME_MAX)
      return setProblem('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setProblem('email');
    if (!passwordAccepted(password)) return setProblem('weak');
    setProblem(null);
    setBusy(true);
    try {
      const response = await post('/v1/auth/register', { name, email: email.trim(), password });
      if (!response.ok) {
        setProblem(
          response.status === 409 ? 'exists' : response.status === 400 ? 'weak' : 'failed',
        );
        return;
      }
      signedIn();
      await mergeWishlist();
      router.push(afterLogin());
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Heading title={t('register.title')} lead={t('register.lead')} />
      {problem === 'exists' ? (
        <ErrorBlock>
          {t('register.exists')}{' '}
          <Link href="/login" className="font-bold underline underline-offset-4">
            {t('register.logIn')}
          </Link>{' '}
          {t('register.or')}{' '}
          <Link href="/forgot" className="font-bold underline underline-offset-4">
            {t('register.resetIt')}
          </Link>
          .
        </ErrorBlock>
      ) : null}
      {problem === 'failed' ? <ErrorBlock>{t('register.failed')}</ErrorBlock> : null}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Field
          id={`${uid}-first`}
          label={t('register.first')}
          error={problem === 'name' && !first.trim() ? t('register.nameError') : null}
        >
          {(p) => (
            <TextInput
              {...p}
              name="first"
              autoComplete="given-name"
              value={first}
              onChange={(e) => setFirst(e.currentTarget.value)}
            />
          )}
        </Field>
        <Field
          id={`${uid}-last`}
          label={t('register.last')}
          error={
            problem === 'name' && first.trim() && !last.trim() ? t('register.nameError') : null
          }
        >
          {(p) => (
            <TextInput
              {...p}
              name="last"
              autoComplete="family-name"
              value={last}
              onChange={(e) => setLast(e.currentTarget.value)}
            />
          )}
        </Field>
      </div>
      <Field
        id={`${uid}-email`}
        label={t('email')}
        error={problem === 'email' ? t('emailError') : null}
      >
        {(p) => (
          <TextInput
            {...p}
            name="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
        )}
      </Field>
      <div className="space-y-2.5">
        <PasswordField
          id={`${uid}-password`}
          label={t('password')}
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={problem === 'weak' ? t('register.weak') : null}
        />
        <StrengthBar password={password} />
      </div>
      <SubmitButton busy={busy}>{busy ? t('wait') : t('register.submit')}</SubmitButton>
      <p className="text-center text-[13px] leading-relaxed text-ink-muted">
        {t.rich('register.agree', {
          terms: (chunks) => (
            <Link
              href="/legal/terms"
              className="font-bold text-terracotta-deep underline underline-offset-4"
            >
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link
              href="/legal/privacy"
              className="font-bold text-terracotta-deep underline underline-offset-4"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
      <p className="text-center text-sm text-ink-muted">
        {t('register.have')}{' '}
        <Link href="/login" className={linkClass}>
          {t('register.logIn')}
        </Link>
      </p>
    </form>
  );
}

function ForgotForm() {
  const t = useTranslations('authForm');
  const uid = useId();
  const { contact } = useSiteSettings();
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<'email' | 'failed' | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  // Counts the resend cooldown down once a second.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy || wait > 0) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setProblem('email');
    setProblem(null);
    setBusy(true);
    try {
      const response = await post('/v1/auth/forgot', { email: email.trim() });
      if (!response.ok) {
        setProblem('failed');
        return;
      }
      // Always the same message: it never says whether the address is registered.
      setSent(true);
      setWait(RESEND_SECONDS);
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} noValidate className="space-y-5">
      <Heading title={t('forgot.title')} lead={t('forgot.lead')} />
      {sent ? (
        <p
          role="status"
          className="rounded-2xl bg-success/10 px-4 py-3 text-sm font-medium leading-relaxed text-ink ring-1 ring-success/40"
        >
          {t('forgot.sent', { hours: RESET_LINK_HOURS })}
        </p>
      ) : null}
      {problem === 'failed' ? <ErrorBlock>{t('forgot.failed')}</ErrorBlock> : null}
      <Field
        id={`${uid}-email`}
        label={t('email')}
        error={problem === 'email' ? t('emailError') : null}
      >
        {(p) => (
          <TextInput
            {...p}
            name="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
        )}
      </Field>
      {sent ? (
        <>
          <Button
            type="submit"
            variant="ghost"
            disabled={busy || wait > 0}
            className="h-12 w-full bg-stone text-ink hover:bg-line lg:h-14"
          >
            {wait > 0 ? t('forgot.again', { seconds: wait }) : t('forgot.sendAgain')}
          </Button>
          <p className="text-[13px] leading-relaxed text-ink-muted">
            {t('forgot.spam')}{' '}
            {contact.whatsapp.trim() ? (
              <WhatsAppLink className="inline-flex min-h-11 items-center font-bold text-terracotta-deep underline underline-offset-4">
                {t('forgot.whatsapp')}
              </WhatsAppLink>
            ) : null}
          </p>
        </>
      ) : (
        <SubmitButton busy={busy}>{busy ? t('wait') : t('forgot.submit')}</SubmitButton>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className={linkClass}>
          {t('forgot.back')}
        </Link>
      </p>
    </form>
  );
}

function ResetForm() {
  const t = useTranslations('authForm');
  const uid = useId();
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [problem, setProblem] = useState<'invalid' | 'failed' | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '');
  }, []);
  const checks = resetChecklist(password, repeat);
  const ready = checks.length && checks.mix && checks.match;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready || !token) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await post('/v1/auth/reset', { token, password });
      if (response.ok) setDone(true);
      else setProblem(response.status === 400 ? 'invalid' : 'failed');
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-5">
        <Heading title={t('reset.doneTitle')} />
        <p role="status" className="text-[15px] leading-relaxed text-ink-muted">
          {t('reset.doneText')}
        </p>
        <Button asChild className="h-12 w-full lg:h-14">
          <Link href="/login">{t('reset.toLogin')}</Link>
        </Button>
      </div>
    );
  }

  const expired = token === '' || problem === 'invalid';
  const items: { ok: boolean; text: string }[] = [
    { ok: checks.length, text: t('reset.ruleLength') },
    { ok: checks.mix, text: t('reset.ruleMix') },
    { ok: checks.match, text: t('reset.ruleMatch') },
  ];
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Heading title={t('reset.title')} />
      {expired ? (
        <ErrorBlock>
          {t('reset.expired')}{' '}
          <Link href="/forgot" className="font-bold underline underline-offset-4">
            {t('reset.newLink')}
          </Link>
        </ErrorBlock>
      ) : null}
      {problem === 'failed' ? <ErrorBlock>{t('reset.failed')}</ErrorBlock> : null}
      <PasswordField
        id={`${uid}-password`}
        label={t('reset.newPassword')}
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
      />
      <PasswordField
        id={`${uid}-repeat`}
        name="repeat"
        label={t('reset.repeat')}
        autoComplete="new-password"
        value={repeat}
        onChange={setRepeat}
      />
      <ul aria-live="polite" className="grid gap-2 text-sm">
        {items.map(({ ok, text }) => (
          <li key={text} className="flex items-center gap-2.5">
            <span
              aria-hidden
              className={cn(
                'grid h-5 w-5 shrink-0 place-items-center rounded-full',
                ok ? 'bg-success text-white' : 'bg-line text-transparent',
              )}
            >
              <Check className="h-3 w-3" />
            </span>
            <span className={ok ? 'text-ink' : 'text-ink-muted'}>
              <span className="sr-only">{ok ? t('reset.met') : t('reset.notMet')} </span>
              {text}
            </span>
          </li>
        ))}
      </ul>
      <Button
        type="submit"
        disabled={busy || !ready || !token}
        className="h-12 w-full text-base lg:h-14"
      >
        {busy ? t('wait') : t('reset.submit')}
      </Button>
    </form>
  );
}

export function AuthForm({ mode, variant }: { mode: Mode; variant?: 'trade' }) {
  if (mode === 'login') return <LoginForm trade={variant === 'trade'} />;
  if (mode === 'register') return <RegisterForm />;
  if (mode === 'forgot') return <ForgotForm />;
  return <ResetForm />;
}
