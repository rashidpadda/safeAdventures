'use client';

import { Heart, LogOut, MessageCircle, Settings, Ticket, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { tripGroup } from '@/lib/trip-dates';
import { checkSession, ensureSession, signedOut } from '@/lib/session';
import { pullWishlist } from '@/lib/wishlist-sync';
import type { OrderItem } from './order-view';
import { useSiteSettings, WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

export interface Profile {
  id: string;
  email: string;
  name: string;
  phone?: string;
  savedTravellers: { id: string; firstName: string; lastName: string }[];
  wishlist: string[];
  /** When the account was created (ISO); absent from an API older than this field. */
  createdAt?: string | null;
}

/** One order of `GET /v1/me/orders`. Its `vouchers` list is empty there: vouchers are on the order page. */
export interface AccountOrder {
  id: string;
  reference: string;
  email: string;
  status: string;
  paymentMode?: string;
  pickup?: string;
  items: OrderItem[];
  totals: { totalMinor: number };
}

export type AccountTab = 'bookings' | 'travellers' | 'profile';
type NavKey = AccountTab | 'wishlist';

interface AccountData {
  profile: Profile;
  orders: AccountOrder[];
  reload: () => void;
}

const AccountContext = createContext<AccountData | null>(null);

/** The signed-in user's data; only valid inside the shell's logged-in frame. */
export function useAccount(): AccountData {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount needs AccountShell');
  return value;
}

/** The signed-in user's data, or null outside the logged-in frame (for example a guest's wishlist). */
export function useMaybeAccount(): AccountData | null {
  return useContext(AccountContext);
}

async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(path, { credentials: 'include' });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

function useWishlistCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const sync = () => {
      try {
        setCount((JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[]).length);
      } catch {
        setCount(0);
      }
    };
    sync();
    window.addEventListener('sa-wishlist', sync);
    return () => window.removeEventListener('sa-wishlist', sync);
  }, []);
  return count;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

function HelpCard({ className }: { className?: string }) {
  const t = useTranslations('accountShell');
  const { contact } = useSiteSettings();
  if (!contact.whatsapp.trim()) return null;
  return (
    <div className={cn('rounded-2xl bg-surface p-5 shadow-card ring-1 ring-line', className)}>
      <p className="text-base font-extrabold text-ink">{t('helpTitle')}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{t('helpText')}</p>
      <Button asChild variant="whatsapp" className="mt-4 h-12 w-full">
        <WhatsAppLink>
          <MessageCircle className="h-5 w-5" aria-hidden />
          {t('helpCta')}
        </WhatsAppLink>
      </Button>
    </div>
  );
}

/**
 * Frame of /account and /wishlist when signed in. Desktop: sticky sidebar (avatar, name, nav with
 * counts, log out, help card). Phones: header with the email, a scrollable tab row and the help
 * card last. "Member since" shows the year of `createdAt` when the API sends it.
 * `/account` without a session shows the log-in prompt; `/wishlist` shows its content unframed.
 */
export function AccountShell({
  page,
  tab,
  onTab,
  children,
}: {
  page: 'account' | 'wishlist';
  tab?: AccountTab;
  onTab?: (tab: AccountTab) => void;
  children: ReactNode;
}) {
  const t = useTranslations('accountShell');
  const locale = useLocale();
  const router = useRouter();
  const wishCount = useWishlistCount();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async (fresh = false) => {
    // Shared with the header; renews an expired access cookie before giving up.
    const me = await checkSession<Profile>({ fresh });
    setProfile(me);
    // The account's saved safaris become this device's list (hearts sync to it while signed in).
    if (me) void pullWishlist();
    if (me) setOrders((await read<AccountOrder[]>('/v1/me/orders')) ?? []);
    setReady(true);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-[1320px] px-5 py-16 sm:px-10" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-xl bg-stone" />
        <div className="mt-6 h-64 animate-pulse rounded-3xl bg-stone" />
      </div>
    );
  }
  if (!profile) {
    if (page === 'wishlist') return <>{children}</>;
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center sm:px-10">
        <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
          {t('loginTitle')}
        </h1>
        <p className="mt-3 text-[15px] text-ink-muted">{t('loginText')}</p>
        <Button asChild className="mt-6 h-12 w-full sm:w-auto">
          <Link href="/login">{t('loginCta')}</Link>
        </Button>
      </div>
    );
  }

  const created = profile.createdAt ? new Date(profile.createdAt) : null;
  const memberYear =
    created && !Number.isNaN(created.getTime())
      ? new Intl.DateTimeFormat(locale, { year: 'numeric', timeZone: 'UTC' }).format(created)
      : null;
  const active: NavKey = page === 'wishlist' ? 'wishlist' : (tab ?? 'bookings');
  const nav: {
    key: NavKey;
    label: string;
    count?: number;
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }[] = [
    {
      key: 'bookings',
      label: t('bookings'),
      count: orders.filter((order) => tripGroup(order, new Date()) !== 'hidden').length,
      icon: Ticket,
    },
    { key: 'wishlist', label: t('wishlist'), count: wishCount, icon: Heart },
    {
      key: 'travellers',
      label: t('travellers'),
      count: profile.savedTravellers.length,
      icon: Users,
    },
    { key: 'profile', label: t('profile'), icon: Settings },
  ];
  const go = (key: NavKey) => {
    if (key === 'wishlist') return router.push('/wishlist');
    if (page === 'account' && onTab) {
      onTab(key);
      window.history.replaceState(null, '', `?tab=${key}`);
      return;
    }
    router.push(`/account?tab=${key}`);
  };
  async function logout() {
    // Renewed first, so the API can also revoke the refresh token.
    await ensureSession();
    await fetch('/v1/auth/logout', { method: 'POST', credentials: 'include' }).catch(
      () => undefined,
    );
    signedOut();
    router.push('/');
  }

  return (
    <AccountContext.Provider value={{ profile, orders, reload: () => void load(true) }}>
      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-6 px-5 pb-16 pt-6 sm:px-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12 lg:pt-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="flex items-center gap-3.5 lg:flex-col lg:items-start lg:gap-0">
            <span
              aria-hidden
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peach text-base font-extrabold text-terracotta-deep lg:h-16 lg:w-16 lg:text-xl"
            >
              {initials(profile.name)}
            </span>
            <div className="min-w-0 lg:mt-3">
              <p className="truncate text-lg font-extrabold text-ink">{profile.name}</p>
              {memberYear ? (
                <p className="hidden text-sm text-ink-muted lg:block">
                  {t('memberSince', { year: memberYear })}
                </p>
              ) : null}
              <p className="truncate text-sm text-ink-muted lg:hidden" dir="ltr">
                <span className="block text-start">{profile.email}</span>
              </p>
            </div>
          </div>
          <nav aria-label={t('nav')} className="mt-4 lg:mt-6">
            <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 pb-1 sm:-mx-10 sm:px-10 lg:mx-0 lg:grid lg:gap-0.5 lg:overflow-visible lg:px-0 lg:py-0">
              {nav.map(({ key, label, count, icon: Icon }) => (
                <li key={key} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => go(key)}
                    aria-current={active === key ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap ring-1 lg:rounded-xl lg:ring-0',
                      active === key
                        ? 'bg-ink text-surface ring-ink'
                        : 'bg-surface text-ink ring-line-strong hover:bg-stone',
                    )}
                  >
                    <Icon className="hidden h-[18px] w-[18px] lg:block" aria-hidden />
                    <span className="flex-1 text-start">{label}</span>
                    {count !== undefined ? (
                      <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs">
                        {count}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 hidden min-h-11 items-center gap-2.5 rounded-xl px-4 text-sm font-semibold text-ink-muted hover:text-ink lg:flex"
          >
            <LogOut className="h-[18px] w-[18px] rtl:-scale-x-100" aria-hidden />
            {t('logout')}
          </button>
          <HelpCard className="mt-6 hidden lg:block" />
        </aside>
        <div className="min-w-0">
          {children}
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-8 inline-flex min-h-11 items-center gap-2.5 rounded-xl px-1 text-sm font-semibold text-ink-muted hover:text-ink lg:hidden"
          >
            <LogOut className="h-[18px] w-[18px] rtl:-scale-x-100" aria-hidden />
            {t('logout')}
          </button>
          <HelpCard className="mt-6 lg:hidden" />
        </div>
      </div>
    </AccountContext.Provider>
  );
}
