import { TextArea, TextInput } from '@/components/ui/field';
import { tourDetailStrings as words } from './strings';

/** Longer texts get a box of several lines. */
const LONG_FROM = 300;

/** An Arabic box with its English beside it, so the translator sees what to say. */
export function ArabicPair({
  name,
  english,
  arabic,
  maxLength,
  onChange,
}: {
  /** What the text is, for the box's accessible name. */
  name: string;
  english: string;
  arabic: string;
  maxLength: number;
  onChange: (arabic: string) => void;
}) {
  const Box = maxLength > LONG_FROM ? TextArea : TextInput;
  return (
    <div className="grid gap-2 sm:grid-cols-2 sm:gap-4">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold">{name}</p>
        <p lang="en" className="whitespace-pre-line break-words text-sm text-ink-muted">
          {english || words.arabic.noEnglish}
        </p>
      </div>
      <Box
        aria-label={words.arabic.inArabic(name)}
        dir="rtl"
        lang="ar"
        maxLength={maxLength}
        value={arabic}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
