import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Vercel services do not support the Edge runtime.
  runtime: 'nodejs',
  matcher: ['/((?!v1|api|_next|_vercel|.*\\..*).*)'],
};
