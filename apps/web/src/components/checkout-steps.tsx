import { Check } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

const STEPS = ['cart', 'details', 'payment', 'booked'] as const;

/**
 * The booking stepper band under the header: Cart, Your details, Payment, Booked. The current step
 * has a filled terracotta circle and its label; on phones only the current label shows (the rest
 * are numbers). Shared by cart, checkout and the confirmation page. The order follows the page
 * direction, so it mirrors in Arabic.
 */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const t = useTranslations('steps');
  return (
    <div className="border-b border-line bg-ivory">
      <nav
        aria-label={t('label')}
        className="mx-auto max-w-[760px] px-5 py-4 sm:px-10 lg:py-[22px]"
      >
        <ol className="flex items-center gap-1.5 sm:gap-3.5">
          {STEPS.map((key, index) => {
            const number = index + 1;
            const on = number === current;
            const done = number < current;
            return (
              <Fragment key={key}>
                {index > 0 ? (
                  <li
                    aria-hidden
                    className={cn(
                      'h-0.5 min-w-2 flex-1 rounded-full',
                      number < current
                        ? 'bg-ink'
                        : number === current
                          ? 'bg-terracotta'
                          : 'bg-line-strong',
                    )}
                  />
                ) : null}
                <li
                  aria-current={on ? 'step' : undefined}
                  className="flex shrink-0 items-center gap-1.5 sm:gap-2.5"
                >
                  <span
                    aria-hidden
                    dir="ltr"
                    className={cn(
                      'grid h-7 w-7 place-items-center sm:h-8 sm:w-8 rounded-full text-sm font-bold tabular-nums',
                      on
                        ? 'bg-terracotta text-white'
                        : done
                          ? 'bg-ink text-white'
                          : 'bg-stone text-ink-muted',
                    )}
                  >
                    {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : number}
                  </span>
                  <span
                    className={cn(
                      'text-sm font-bold',
                      on ? 'text-ink' : 'hidden text-ink-muted sm:inline',
                    )}
                  >
                    {t(key)}
                  </span>
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
