import type { TourDraft } from '../draft/use-tour-draft';
import { ArabicLists } from './arabic-lists';
import { ArabicTexts } from './arabic-texts';
import { SeoSection } from './seo-section';

/** Arabic texts beside their English, and the search engine texts. Nothing is filled in for you. */
export function ArabicTab({ draft }: { draft: TourDraft }) {
  return (
    <div className="min-w-0 space-y-4">
      <ArabicTexts draft={draft} />
      <ArabicLists draft={draft} />
      <SeoSection draft={draft} />
    </div>
  );
}
