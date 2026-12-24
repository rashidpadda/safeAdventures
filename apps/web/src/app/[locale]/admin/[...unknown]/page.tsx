import { notFound } from 'next/navigation';

/** Catches unknown admin addresses, so their "not found" renders inside the admin shell. */
export default function Page(): never {
  notFound();
}
