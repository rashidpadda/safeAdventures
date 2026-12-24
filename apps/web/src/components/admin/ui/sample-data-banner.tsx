import { kitStrings } from './strings';

/** Shown on every screen that runs on sample data, so it is never taken for the real thing. */
export function SampleDataBanner() {
  return (
    <p className="rounded-xl bg-status-warning-bg px-4 py-3 text-sm font-semibold text-status-warning-text">
      <strong>{kitStrings.sample.title}.</strong> {kitStrings.sample.body}
    </p>
  );
}
