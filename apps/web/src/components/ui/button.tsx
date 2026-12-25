import { Slot } from '@radix-ui/react-slot';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { buttonVariants, type ButtonVariantProps } from './button-variants';

export { buttonVariants };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  icon = false,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> &
  ButtonVariantProps & {
    asChild?: boolean;
    /** Trailing arrow (mirrored in RTL). Ignored with `asChild`: put the arrow in the child. */
    icon?: boolean;
  }) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {asChild ? (
        children
      ) : (
        <>
          {children}
          {icon ? <ArrowRight className="h-5 w-5 shrink-0 rtl:-scale-x-100" aria-hidden /> : null}
        </>
      )}
    </Comp>
  );
}
