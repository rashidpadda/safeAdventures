'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, emptyL, field, LocalizedInput, Status, type L } from './admin-kit';
import { Button } from './ui/button';

interface Post {
  _id?: string;
  slug: string;
  title: L;
  excerpt: L;
  body: L;
  category: L;
  publishedAt: string;
  relatedProductSlugs: string[];
}

const today = () => new Date().toISOString().slice(0, 10);
const blank = (): Post => ({
  slug: '',
  title: emptyL(),
  excerpt: emptyL(),
  body: emptyL(),
  category: emptyL(),
  publishedAt: today(),
  relatedProductSlugs: [],
});
const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/** Admin tab: write, edit and delete journal articles. */
export function JournalTab() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [products, setProducts] = useState<{ slug: string; title: string }[]>([]);
  const [draft, setDraft] = useState<Post | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(() => {
    void api<Post[]>('/admin/posts').then(setPosts);
  }, []);
  useEffect(() => {
    load();
    void api<{ slug: string; title: L }[]>('/admin/catalog/products').then((rows) =>
      setProducts(rows.map((row) => ({ slug: row.slug, title: row.title.en }))),
    );
  }, [load]);

  async function save() {
    if (!draft) return;
    try {
      if (draft._id) await api(`/admin/posts/${draft._id}`, 'PATCH', draft);
      else await api('/admin/posts', 'POST', draft);
      setMessage({ ok: true, text: `Saved “${draft.title.en}”.` });
      setDraft(null);
      load();
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  async function remove(post: Post) {
    if (!window.confirm(`Delete “${post.title.en}”? This cannot be undone.`)) return;
    try {
      await api(`/admin/posts/${post._id}`, 'DELETE');
      setMessage({ ok: true, text: `Deleted “${post.title.en}”.` });
      load();
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  if (draft) {
    const set = (patch: Partial<Post>) => setDraft({ ...draft, ...patch });
    return (
      <section aria-labelledby="journal-edit-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="journal-edit-heading" className="font-display text-4xl">
            {draft._id ? 'Edit article' : 'New article'}
          </h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="cta" onClick={() => void save()}>
              Save article
            </Button>
          </div>
        </div>
        <Status message={message} />
        <div className="space-y-4 rounded-3xl border border-sand-300 bg-surface p-5">
          <LocalizedInput
            label="Title"
            value={draft.title}
            onChange={(title) =>
              set(draft._id || draft.slug ? { title } : { title, slug: slugify(title.en) })
            }
          />
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Web address
              <input
                className={field}
                value={draft.slug}
                disabled={Boolean(draft._id)}
                placeholder="what-to-wear-on-a-desert-safari"
                onChange={(e) => set({ slug: slugify(e.target.value) })}
              />
              <span className="text-xs font-normal text-ink-muted">
                /blog/{draft.slug || '…'}
                {draft._id ? ' (fixed once published, so links keep working)' : ''}
              </span>
            </label>
            <label className="text-sm font-semibold">
              Publish date
              <input
                type="date"
                className={field}
                value={draft.publishedAt}
                onChange={(e) => set({ publishedAt: e.target.value })}
              />
            </label>
          </div>
          <LocalizedInput
            label="Category"
            placeholder="e.g. Planning"
            value={draft.category}
            onChange={(category) => set({ category })}
          />
          <LocalizedInput
            label="Summary (shown in the list)"
            multiline
            value={draft.excerpt}
            onChange={(excerpt) => set({ excerpt })}
          />
          <fieldset className="grid gap-2 md:grid-cols-2">
            <legend className="mb-1 text-sm font-semibold">Article text</legend>
            {(['en', 'ar'] as const).map((lang) => (
              <label key={lang} className="text-xs text-ink-muted">
                {lang === 'en' ? 'English' : 'Arabic'}
                <textarea
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="min-h-72 w-full rounded-xl border border-sand-300 bg-surface px-3 py-2 text-sm"
                  value={draft.body[lang]}
                  onChange={(e) => set({ body: { ...draft.body, [lang]: e.target.value } })}
                />
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">
              Related adventures (up to 6, shown under the article)
            </legend>
            <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-sand-300 p-3 sm:grid-cols-2">
              {products.map((product) => {
                const checked = draft.relatedProductSlugs.includes(product.slug);
                return (
                  <label key={product.slug} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && draft.relatedProductSlugs.length >= 6}
                      onChange={(e) =>
                        set({
                          relatedProductSlugs: e.target.checked
                            ? [...draft.relatedProductSlugs, product.slug]
                            : draft.relatedProductSlugs.filter((slug) => slug !== product.slug),
                        })
                      }
                    />
                    {product.title}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="journal-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="journal-heading" className="font-display text-4xl">
          Journal
        </h1>
        <Button variant="cta" onClick={() => setDraft(blank())}>
          <Plus className="h-4 w-4" aria-hidden /> New article
        </Button>
      </div>
      <Status message={message} />
      {posts.length === 0 ? (
        <p className="text-ink-muted">No articles yet.</p>
      ) : (
        <ul className="divide-y divide-sand-300 rounded-3xl border border-sand-300 bg-surface">
          {posts.map((post) => (
            <li key={post._id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{post.title.en}</p>
                <p className="text-xs text-ink-muted">
                  {post.publishedAt} · /blog/{post.slug}
                  {post.title.ar ? '' : ' · no Arabic title yet'}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setDraft(post)}>
                <Pencil className="h-4 w-4" aria-hidden /> Edit
              </Button>
              <Button variant="outline" size="sm" onClick={() => void remove(post)}>
                <Trash2 className="h-4 w-4" aria-hidden /> Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
