import { render } from '@react-email/render';
import { BookingEmail, type BookingEmailProps } from './booking';

export async function renderBookingEmail(props: BookingEmailProps): Promise<string> {
  return render(BookingEmail(props));
}

export type { BookingEmailProps };
