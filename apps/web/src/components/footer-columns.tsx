import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';

/** One footer column: small uppercase title and a list of links. Presentational. */
export function FooterColumn({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <nav aria-label={title} className={className}>
      <p className="text-[11px] font-medium uppercase leading-none tracking-[0.2em] text-amber rtl:tracking-normal">
        {title}
      </p>
      <ul className="mt-4 grid gap-0 text-sm leading-snug">{children}</ul>
    </nav>
  );
}

const linkClass =
  'inline-flex min-h-11 min-w-11 items-center py-1.5 text-white/80 transition-colors hover:text-white hover:underline';

export function FooterLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <li>
      <Link href={href} className={cn(linkClass, className)}>
        {children}
      </Link>
    </li>
  );
}

/** External or tel/mailto link in the same list style. */
export function FooterAnchor({
  href,
  children,
  external = false,
  dir,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <li>
      <a
        href={href}
        dir={dir}
        className={linkClass}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    </li>
  );
}
