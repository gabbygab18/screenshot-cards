'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/glint/button';
import { Input } from '@/components/glint/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/glint/tabs';
import { CopyIcon, DownloadIcon, SparklesIcon, UndoIcon, X } from '@/icons/icon';
import {
  BUILDERS, WIDGETS, emptyFields, existingGuide, imagesIn, missing, shortId, slugOf, toHtml, widgetInfo, wordCount, writeBlog,
  type Blog, type Fields, type Kind,
} from '@/lib/blog';
import { download, folderOf, hasName, uniqueNames, type Item, type Style } from '@/lib/cards';
import { loadBlogs, saveBlogs } from '@/lib/store';

type Field = [key: keyof Fields, label: string, hint: string];
const STORY: Field[] = [
  ['client', 'Client name', 'Barcel México'],
  ['about', 'What is the client?', 'a well-known snack company'],
  ['more', 'More about them (optional)', 'It offers popular brands like Takis and Hot Nuts.'],
  ['widget', 'Widget they use', 'Instagram Profile'],
  ['place', 'Where on their website? (optional)', 'homepage'],
  ['shares', 'What does it show? (optional)', 'product launches and campaigns'],
  ['visitors', 'Who visits the website? (optional)', 'snack lovers'],
  ['result', 'Result they told you (optional)', 'The team no longer copies posts by hand.'],
];
const HOWTO: Field[] = [['widget', 'Widget', 'Google Reviews'], ['audience', 'Who is it for? (optional)', 'restaurant, dental clinic, hotel']];
const KINDS: [Kind, string][] = [['story', 'Customer story'], ['howto', 'How-to']];

export default function BlogsTab({ items, style, bg, header }: { items: Item[]; style: Style; bg?: HTMLImageElement; header: ReactNode }) {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [curId, setCurId] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState('preview');
  const [undo, setUndo] = useState<{ label: string; blogs: Blog[]; id?: string }>();
  const caret = useRef<number>(undefined); // where a screenshot goes when it is added to a written draft

  const cur = blogs.find(b => b.id === curId);
  const patch = (p: Partial<Blog>) => setBlogs(list => list.map(b => (b.id === curId ? { ...b, ...p } : b)));
  const setField = (k: keyof Fields, v: string) => cur && patch({ fields: { ...cur.fields, [k]: v } });
  const find = (id: string) => items.find(it => shortId(it.id) === id);

  useEffect(() => {
    let gone = false;
    loadBlogs().then(list => {
      if (gone) return;
      setBlogs(list);
      setCurId(list[list.length - 1]?.id);
      setLoaded(true);
    }, () => setMsg('Your saved drafts could not be opened. New ones will not be saved until you restart the app.'));
    return () => { gone = true; };
  }, []);
  // Saved right away: switching back to Screenshots closes this tab.
  useEffect(() => {
    if (loaded) saveBlogs(blogs).catch(() => setMsg('Your latest changes could not be saved. This computer may be out of space.'));
  }, [blogs, loaded]);

  function add(kind: Kind) {
    const b: Blog = { id: crypto.randomUUID(), kind, fields: emptyFields, shots: [], title: '', meta: '', body: '', variant: 0 };
    setBlogs([...blogs, b]);
    setCurId(b.id);
    setMsg('');
    caret.current = undefined;
  }
  function open(id: string) { setCurId(id); setMsg(''); caret.current = undefined; }

  function write() {
    if (!cur) return;
    const need = missing(cur.kind, cur.fields);
    if (need.length) { setMsg(`Fill in first: ${need.join(', ')}.`); return; }
    setMsg('');
    if (cur.body) setUndo({ label: 'Draft rewritten.', blogs, id: cur.id });
    const pics = cur.shots.flatMap(id => { const it = find(id); return it ? [{ id, tab: it.tab, description: it.description }] : []; });
    patch({ ...writeBlog(cur.kind, cur.fields, pics, cur.variant), variant: cur.variant + 1 });
    caret.current = undefined;
  }

  function toggleShot(it: Item) {
    if (!cur) return;
    const id = shortId(it.id), on = cur.shots.includes(id);
    if (on) {
      const body = cur.body.replace(new RegExp(`\\n*!\\[[^\\]]*\\]\\(image:${id}\\)`, 'g'), '').replace(/^\n+/, '');
      patch({ shots: cur.shots.filter(s => s !== id), body });
      return;
    }
    let { body } = cur;
    if (body) {
      const end = body.indexOf('\n\n', caret.current ?? body.length), at = end < 0 ? body.length : end;
      body = `${body.slice(0, at)}\n\n![${(it.tab || 'Screenshot').replace(/[[\]]/g, '')}](image:${id})${body.slice(at)}`;
    }
    patch({ shots: [...cur.shots, id], body });
  }

  async function copy(what: string, plain: string, html?: string) {
    try {
      if (html) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plain], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
      else await navigator.clipboard.writeText(plain);
      setNote(`${what} copied`);
      setTimeout(() => setNote(''), 2000);
    } catch { setMsg('Copying was blocked. Select the text and copy it by hand.'); }
  }

  // Only screenshots still in the library and used in the draft, in reading order.
  const used = cur ? [...new Set(imagesIn(cur.body))].flatMap(id => { const it = find(id); return it ? [it] : []; }) : [];
  const start = cur ? slugOf(cur.title) || 'blog' : '';
  const names = uniqueNames(used.map((it, i) => ({ ...it, prefix: `${start}-`, tab: hasName(it) ? it.tab : String(i + 1) })));
  const nameFor = (id: string) => names[used.findIndex(it => shortId(it.id) === id)];

  function copyDraft() {
    if (!cur) return;
    const label = (id: string, alt: string) => `[Image: ${nameFor(id) ?? 'missing'} | Alt text: ${alt}]`;
    copy('Draft', cur.body.replace(/!\[([^\]]*)\]\(image:([\w-]+)\)/g, (_, alt, id) => label(id, alt)), toHtml(cur.body, (id, alt) => `<p>${label(id, alt)}</p>`));
  }
  async function downloadImages() {
    if (!bg) return;
    for (const [i, it] of used.entries()) {
      if (!(await download(it, bg, style, names[i]).catch(() => false))) { setMsg(`${names[i]} could not be saved.`); return; }
      await new Promise(r => setTimeout(r, 300)); // browsers drop downloads fired back to back
    }
  }
  function remove(b: Blog) {
    setUndo({ label: `Removed ${nameOf(b)}.`, blogs, id: b.id });
    const left = blogs.filter(x => x !== b);
    setBlogs(left);
    if (b.id === curId) setCurId(left[left.length - 1]?.id);
  }

  const nameOf = (b: Blog) => b.title || (b.kind === 'story' ? b.fields.client || 'New customer story' : b.fields.widget ? `How-to: ${b.fields.widget}` : 'New how-to');
  const words = cur ? wordCount(cur.body) : 0;
  const guide = cur?.kind === 'howto' ? existingGuide(cur.fields) : '';
  const lost = cur ? imagesIn(cur.body).filter(id => !find(id)).length : 0;
  const checks = cur?.body ? [
    cur.title.length > 60 && `Title is ${cur.title.length} characters. Google may cut it after about 60.`,
    cur.meta.length > 160 && `Description is ${cur.meta.length} characters. Keep it under 160.`,
    /\u2014/.test(cur.title + cur.meta + cur.body) && 'There is an em dash in this draft.',
    lost > 0 && `${lost} ${lost === 1 ? 'screenshot is' : 'screenshots are'} no longer in your library.`,
    !imagesIn(cur.body).length && 'No screenshots yet. Published posts have at least one.',
  ].filter(Boolean) as string[] : [];
  // Screenshots of the chosen widget come first.
  const slug = cur ? widgetInfo(cur.fields.widget).slug : '';
  const match = (it: Item) => !!slug && widgetInfo(folderOf(it)).slug === slug;
  const shelf = [...items.filter(match), ...items.filter(it => !match(it))];

  return (
    <div className="grid min-h-screen lg:h-screen lg:grid-cols-[260px_330px_minmax(0,1fr)]">
      <aside className="border-b bg-card p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <h1 className="mb-4 text-lg font-bold">Screenshot cards</h1>
        {header}
        <div className="grid gap-2">
          <h2 className="font-semibold">New blog</h2>
          {KINDS.map(([kind, label]) => <Button key={kind} variant="outline" disabled={!loaded} onClick={() => add(kind)}>{label}</Button>)}
        </div>
        {blogs.length > 0 && (
          <nav className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-1" aria-label="Drafts">
            <h2 className="mb-1 font-semibold">Drafts</h2>
            {blogs.map(b => (
              <div key={b.id} className="flex items-center gap-1">
                <button aria-current={b === cur} onClick={() => open(b.id)}
                  className="min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted aria-[current=true]:bg-secondary aria-[current=true]:font-medium">{nameOf(b)}</button>
                <button aria-label={`Remove ${nameOf(b)}`} onClick={() => remove(b)} className="grid size-6 shrink-0 place-items-center rounded-full hover:text-destructive"><X size={12} /></button>
              </div>
            ))}
            <p className="mt-1 text-sm text-muted-foreground">Saved on this computer.</p>
          </nav>
        )}
      </aside>

      {cur && (
        <section aria-label="Blog details" className="grid content-start gap-4 border-b bg-card p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
          <h2 className="font-semibold">{cur.kind === 'story' ? 'Customer story' : 'How-to'}</h2>
          {(cur.kind === 'story' ? STORY : HOWTO).map(([k, label, hint]) => (
            <div className="grid gap-1.5" key={k}>
              <label htmlFor={`f-${k}`} className="text-sm font-medium">{label}</label>
              <Input id={`f-${k}`} autoComplete="off" list={k === 'widget' ? 'widgets' : undefined} placeholder={hint} value={cur.fields[k]} onChange={e => setField(k, e.target.value)} />
            </div>
          ))}
          <datalist id="widgets">{WIDGETS.map(w => <option key={w} value={w} />)}</datalist>
          {cur.kind === 'howto' && (
            <div className="grid gap-1.5">
              <label htmlFor="f-builder" className="text-sm font-medium">Website builder</label>
              <select id="f-builder" value={cur.fields.builder} onChange={e => setField('builder', e.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                {Object.keys(BUILDERS).map(b => <option key={b}>{b}</option>)}
              </select>
            </div>
          )}
          {guide && !cur.fields.audience.trim() && (
            <p className="rounded-lg border bg-muted p-3 text-sm">
              SociableKIT already has <a className="font-medium text-primary underline" href={guide} target="_blank" rel="noreferrer">a guide for this</a>. A second one could compete with it on Google. Add who it is for, or use this draft to update that page.
            </p>
          )}

          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Screenshots</h3>
            {shelf.length ? (
              <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto p-0.5">
                {shelf.map(it => (
                  <button key={it.id} aria-pressed={cur.shots.includes(shortId(it.id))} onClick={() => toggleShot(it)} title={`${folderOf(it)}: ${it.tab || 'No name'}`}
                    className="min-w-0 rounded-lg border p-1 text-xs hover:border-primary aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:ring-1 aria-pressed:ring-primary">
                    <img src={it.shots[0].thumbUrl} alt="" className="h-12 w-full object-contain" />
                    <span className="block truncate">{it.tab || 'No name'}</span>
                  </button>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">Your library is empty. Add screenshots in the Screenshots tab first.</p>}
          </div>
          <Button startIcon={<SparklesIcon />} onClick={write}>{cur.body ? 'Rewrite' : 'Write draft'}</Button>
        </section>
      )}

      <main className={`${cur ? '' : 'lg:col-span-2'} flex min-w-0 flex-col gap-4 p-5 lg:overflow-y-auto`}>
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden">{msg}</p>
        {undo && (
          <div role="status" className="flex items-center gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-3 text-sm">
            <span className="mr-auto">{undo.label}</span>
            <Button size="sm" variant="secondary" startIcon={<UndoIcon />} onClick={() => {
              // Bring back only the draft that changed, so edits to other drafts stay.
              const old = undo.blogs.find(b => b.id === undo.id)!, at = undo.blogs.indexOf(old);
              setBlogs(blogs.some(b => b.id === old.id) ? blogs.map(b => (b.id === old.id ? { ...old, variant: b.variant } : b)) : [...blogs.slice(0, at), old, ...blogs.slice(at)]);
              setCurId(old.id);
              setUndo(undefined);
            }}>Undo</Button>
            <Button size="sm" variant="ghost" onClick={() => setUndo(undefined)}>Dismiss</Button>
          </div>
        )}
        {!cur?.body ? (
          <div className="grid flex-1 place-content-center justify-items-center gap-2 p-6 text-center">
            <p className="text-xl font-bold">{cur ? 'Your draft appears here' : 'Write a blog from your screenshots'}</p>
            <p className="text-muted-foreground">{cur ? 'Fill in the details, pick screenshots, then click Write draft.' : 'Start a customer story or a how-to on the left.'}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-sm text-muted-foreground">{words} words</span>
              <span role="status" className="text-sm text-muted-foreground">{note}</span>
              <Button variant="outline" disabled={!bg || !used.length} startIcon={<DownloadIcon />} onClick={downloadImages}>Download images</Button>
              <Button startIcon={<CopyIcon />} onClick={copyDraft}>Copy draft</Button>
            </div>
            <section aria-label="Title and description" className="grid gap-3 rounded-lg border bg-card p-4">
              {([['title', 'Title'], ['meta', 'Meta description']] as const).map(([k, label]) => (
                <div className="grid gap-1.5" key={k}>
                  <div className="flex items-center justify-between">
                    <label htmlFor={`b-${k}`} className="text-sm font-medium">{label} <span className="font-normal text-muted-foreground">{cur[k].length} characters</span></label>
                    <Button size="sm" variant="ghost" aria-label={`Copy ${label.toLowerCase()}`} startIcon={<CopyIcon />} onClick={() => copy(label, cur[k])}>Copy</Button>
                  </div>
                  <Input id={`b-${k}`} value={cur[k]} onChange={e => patch({ [k]: e.target.value })} />
                </div>
              ))}
              {checks.length > 0 && <ul aria-label="Checks" className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">{checks.map(c => <li key={c}>{c}</li>)}</ul>}
            </section>
            <Tabs value={mode} onValueChange={setMode}>
              <TabsList aria-label="Draft view"><TabsTrigger value="preview">Preview</TabsTrigger><TabsTrigger value="edit">Edit</TabsTrigger></TabsList>
            </Tabs>
            {mode === 'edit' ? (
              <textarea aria-label="Draft" value={cur.body} onChange={e => { caret.current = e.target.selectionStart; patch({ body: e.target.value }); }}
                onSelect={e => { caret.current = e.currentTarget.selectionStart; }}
                className="min-h-[60vh] w-full flex-1 resize-y rounded-lg border border-input bg-card p-4 font-mono text-sm leading-relaxed" />
            ) : (
              // toHtml escapes everything typed, and only allows web links.
              <article className="blog rounded-lg border bg-card p-6" onClick={e => { const a = (e.target as HTMLElement).closest('a'); if (a) { e.preventDefault(); window.open(a.href, '_blank', 'noreferrer'); } }}
                dangerouslySetInnerHTML={{ __html: toHtml(cur.body, (id, alt) => {
                  const it = find(id);
                  return it ? `<figure>${it.shots.map(s => `<img src="${s.url}" alt="${alt}">`).join('')}<figcaption>${alt}</figcaption></figure>` : '<p><em>This screenshot is no longer in your library.</em></p>';
                }) }} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
