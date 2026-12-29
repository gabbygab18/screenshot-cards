'use client';

import { useEffect, useRef, useState } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/glint/accordion';
import { Button } from '@/components/glint/button';
import { Input } from '@/components/glint/input';
import { Slider } from '@/components/glint/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/glint/tabs';
import { ColumnsIcon, CopyIcon, DownloadIcon, EditIcon, ScissorsIcon, SparklesIcon, UndoIcon, UploadIcon, X } from '@/icons/icon';
import {
  DEFAULTS, H, W, copyText, download, draw, fileName, folderOf, hasName, isSplit, loadImages, loadItem, newItem, prefixFor, remeasure, suggestCuts, tabFromFile, uniqueNames,
  type Item, type Mode, type Shot, type Style,
} from '@/lib/cards';
import { confirm, problem, toast } from '@/lib/alert';
import { STATES, loadLibrary, loadStates, saveLibrary, saveStates, type State } from '@/lib/store';
import { writeCopy, type Setting } from '@/lib/writer';
import BlogsTab from './BlogsTab';
import CapturePanel from './CapturePanel';
import FeaturesTab from './FeaturesTab';
import CutEditor from './CutEditor';
import ImageEditor from './ImageEditor';

const MODES: [Mode, string][] = [['auto', 'Auto'], ['one', 'One'], ['two', 'Split']];
const SLIDERS = [
  ['radius', 'Corner rounding', 0, 150],
  ['margin', 'Space around cards', 40, 500],
  ['gap', 'Space between cards', 20, 500],
  ['pad', 'Padding inside cards', 0, 200],
] as const;

export default function Page() {
  const [items, setItems] = useState<Item[]>([]);
  const [curId, setCurId] = useState<string>();
  const [style, setStyle] = useState<Style>(DEFAULTS);
  const [bg, setBg] = useState<HTMLImageElement>();
  const [msg, setMsg] = useState('');
  const [view, setView] = useState('screenshots');
  const [note, setNote] = useState('');
  const [over, setOver] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [states, setStates] = useState<Record<string, State>>({});
  const [adding, setAdding] = useState(false); // features are being added to the admin
  const [removed, setRemoved] = useState<{ it: Item; at: number }[]>([]); // the last thing removed, for Undo
  const [editing, setEditing] = useState<number>(); // which shot of the current item is open in the editor
  const [pics, setPics] = useState<{ shots: Shot[]; images: ImageBitmap[] }>();
  const here = useRef({ widget: '', prefix: 'linked-in-page-jobs-' }); // folder and file name start for the next pasted screenshot
  const out = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const tab = useRef<HTMLInputElement>(null);

  const cur = items.find(it => it.id === curId);
  const folders = [...new Set(items.map(folderOf))];
  const folder = cur ? items.filter(it => folderOf(it) === folderOf(cur)) : []; // everything saved for this widget
  const stateOf = (f: string): State | undefined => {
    const filled = items.some(it => folderOf(it) === f);
    return states[f] === 'done' ? 'done' : filled ? states[f] ?? 'draft' : undefined;
  };
  const setState = (f: string, s: State) => setStates(all => ({ ...all, [f]: s }));
  const index = cur ? folder.indexOf(cur) : -1;
  const next = folder[index + 1] as Item | undefined;
  const paired = cur?.shots.length === 2;

  const patch = (p: Partial<Item>) => setItems(list => list.map(it => (it.id === curId ? { ...it, ...p } : it)));
  const changeStyle = (s: Style) => {
    setStyle(s);
    try { localStorage.cardStyle = JSON.stringify(s); } catch {}
  };

  async function addFiles(files: File[]) {
    setMsg('');
    for (const f of files) {
      if (!f.type.startsWith('image/')) { problem(`${f.name} is not an image, so it was skipped.`); continue; }
      try {
        const it = await loadItem(f, { ...here.current, tab: tabFromFile(f.name) });
        setItems(list => [...list, it]);
        setCurId(it.id);
      } catch { problem(`${f.name} could not be opened.`); }
    }
  }

  async function addCapture({ image, ...d }: { image: string; settings: Setting[]; tab: string; widget: string }, follow: boolean) {
    const blob = await (await fetch(image)).blob();
    const it = await loadItem(blob, { ...d, ...writeCopy(d), variant: 1, prefix: prefixFor(d.widget) });
    setItems(list => [...list, it]);
    // While several widgets are captured, stay on the screenshot being reviewed or edited.
    setCurId(id => (id && (!follow || document.querySelector('dialog[open]')) ? id : it.id));
  }

  function write(list: Item[]) {
    const blank = list.find(it => !hasName(it));
    if (blank) { setCurId(blank.id); problem('Type the tab name first so the copy knows what it is about.'); return; }
    setMsg('');
    const ids = new Set(list.map(it => it.id));
    setItems(all => all.map(it => (ids.has(it.id)
      ? { ...it, ...writeCopy({ ...it, widget: it.widget || it.prefix.replace(/-/g, ' ').trim() }, it.variant), variant: it.variant + 1 } : it)));
  }

  const copyAll = (list: Item[]) => copy(list.map(it => copyText(it, folder.indexOf(it) + 1)).join('\n\n'));
  async function copy(text: string, what = '') {
    try {
      await navigator.clipboard.writeText(text.trim());
      setNote(what ? `${what} copied` : 'Copied');
      setTimeout(() => setNote(''), 2000);
    } catch { problem('The browser blocked copying. Select the text and copy it by hand.'); }
  }

  useEffect(() => {
    loadLibrary().then(async saved => {
      const known = await loadStates();
      setStates(now => ({ ...known, ...now }));
      const list: Item[] = [];
      for (const it of saved) list.push(await remeasure(it).catch(() => it)); // one at a time, full-size images are large
      setItems(now => [...list.filter(it => !now.some(n => n.id === it.id)), ...now]); // React runs this twice in development
      let last: string | undefined;
      try { last = localStorage.lastItem; } catch {}
      setCurId(id => id ?? (list.find(it => it.id === last) ?? list[list.length - 1])?.id);
      setLoaded(true);
    }, () => setMsg('Your saved screenshots could not be opened. New ones will not be saved until you restart the app.'));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const id = setTimeout(() => saveLibrary(items).catch(() => setMsg('Your latest changes could not be saved. This computer may be out of space.')), 300);
    return () => clearTimeout(id);
  }, [items, loaded]);

  useEffect(() => {
    if (loaded) saveStates(states).catch(() => setMsg('Your latest changes could not be saved. This computer may be out of space.'));
  }, [states, loaded]);

  useEffect(() => {
    if (!cur) return;
    here.current = { widget: cur.widget, prefix: cur.prefix };
    try { localStorage.lastItem = cur.id; } catch {}
  }, [cur]);

  useEffect(() => {
    try { setStyle({ ...DEFAULTS, ...JSON.parse(localStorage.cardStyle ?? '{}') }); } catch {}
    const img = new Image();
    img.onload = () => setBg(img);
    img.onerror = () => problem('The blue background (public/bg.png) could not be loaded.');
    img.src = '/bg.png';

    const inDialog = () => !!document.querySelector('dialog[open]');
    const paste = (e: ClipboardEvent) => {
      if (inDialog()) return;
      const f = [...(e.clipboardData?.files ?? [])];
      if (f.length) { e.preventDefault(); addFiles(f); }
    };
    const dragover = (e: DragEvent) => { e.preventDefault(); setOver(true); };
    const dragleave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (!inDialog()) addFiles([...(e.dataTransfer?.files ?? [])]); };
    addEventListener('paste', paste);
    addEventListener('dragover', dragover);
    addEventListener('dragleave', dragleave);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('paste', paste);
      removeEventListener('dragover', dragover);
      removeEventListener('dragleave', dragleave);
      removeEventListener('drop', drop);
    };
  }, []);

  // Only the open item is kept decoded: full size screenshots are large.
  const shots = cur?.shots;
  useEffect(() => {
    if (!shots) return;
    let gone = false;
    loadImages(shots).then(images => (gone ? images.forEach(i => i.close()) : setPics({ shots, images })), () => { if (!gone) problem('This screenshot could not be opened.'); });
    return () => { gone = true; };
  }, [shots]);
  useEffect(() => () => pics?.images.forEach(i => i.close()), [pics]);

  useEffect(() => {
    if (!cur || !bg || pics?.shots !== cur.shots) return;
    const id = requestAnimationFrame(() => { if (out.current) draw(cur, pics.images, out.current, bg, style); });
    return () => cancelAnimationFrame(id);
  }, [cur, pics, bg, style, view]);

  async function save(it: Item, name?: string) {
    if (!bg) return false;
    if (!hasName(it)) {
      setCurId(it.id);
      problem('Type the tab name first. It becomes the last part of the file name.');
      tab.current?.focus();
      return false;
    }
    const ok = await download(it, bg, style, name);
    if (!ok) problem('This browser cannot save WebP. Open this page in Chrome or Edge.');
    return ok;
  }

  async function saveAll() {
    const blank = folder.find(it => !hasName(it));
    if (blank) { save(blank); return; }
    const names = uniqueNames(folder);
    for (const [i, it] of folder.entries()) {
      if (!(await save(it, names[i]))) return;
      await new Promise(r => setTimeout(r, 300)); // browsers drop downloads fired back to back
    }
    toast(`${folder.length} ${folder.length === 1 ? 'image' : 'images'} downloaded`);
  }

  function remove(list: Item[]) {
    setRemoved(items.flatMap((it, at) => (list.includes(it) ? [{ it, at }] : [])));
    const left = items.filter(it => !list.includes(it));
    setItems(left);
    if (cur && list.includes(cur)) setCurId((folder.slice(index + 1).find(it => left.includes(it)) ?? folder.slice(0, index).reverse().find(it => left.includes(it)) ?? left[left.length - 1])?.id);
  }
  async function removeFolder() {
    if (cur && await confirm(`Remove all ${folder.length} screenshots?`, `This empties ${folderOf(cur)} in your library, with its titles and descriptions. Features already on SociableKIT stay there. You can undo it right after.`, 'Remove all')) remove(folder);
  }
  function undoRemove() {
    const list = [...items];
    for (const { it, at } of removed) list.splice(at, 0, it);
    setItems(list);
    setCurId(removed[0].it.id);
    setRemoved([]);
  }

  function applyEdit(shot: Shot) {
    if (!cur || editing === undefined) return;
    const list = cur.shots.map((s, i) => (i === editing ? shot : s));
    patch({ shots: list, cuts: suggestCuts(list[0], cur.cuts.length + 1) });
    setEditing(undefined);
  }

  function togglePair() {
    if (!cur) return;
    const list = [...items], at = items.indexOf(cur);
    if (paired) list.splice(at, 1, { ...cur, shots: [cur.shots[0]] }, newItem(cur.shots[1], { prefix: cur.prefix, widget: cur.widget }));
    else if (next) { list[at] = { ...cur, shots: [cur.shots[0], next.shots[0]] }; list.splice(items.indexOf(next), 1); }
    setItems(list);
  }

  function toggleDone() {
    if (!cur) return;
    const f = folderOf(cur), done = stateOf(f) === 'done';
    setState(f, done ? 'draft' : 'done');
    if (done) return;
    // Go straight to the next draft, starting after this one.
    const at = folders.indexOf(f), to = [...folders.slice(at + 1), ...folders.slice(0, at)].find(x => stateOf(x) !== 'done');
    if (to) setCurId(items.find(it => folderOf(it) === to)?.id);
  }

  const undoBar = removed.length > 0 && (
    <div role="status" className="flex items-center gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-3 text-sm">
      <span className="mr-auto">Removed {removed.length === 1 ? removed[0].it.tab || 'screenshot' : `${removed.length} screenshots`}.</span>
      <Button size="sm" variant="secondary" startIcon={<UndoIcon />} onClick={undoRemove}>Undo</Button>
      <Button size="sm" variant="ghost" onClick={() => setRemoved([])}>Dismiss</Button>
    </div>
  );
  const written = folder.filter(it => it.title);
  const views = (
    <Tabs value={view} onValueChange={setView} className="mb-6">
      <TabsList aria-label="Section" className="w-full">
        <TabsTrigger value="screenshots" className="flex-1 px-1.5">Screenshots</TabsTrigger>
        <TabsTrigger value="features" className="flex-1 px-1.5">Features</TabsTrigger>
        <TabsTrigger value="blogs" className="flex-1 px-1.5">Blogs</TabsTrigger>
      </TabsList>
    </Tabs>
  );
  // The screenshots view stays alive behind Blogs, so a capture keeps running.
  return (<>
    {view === 'blogs' && <BlogsTab items={items} style={style} bg={bg} header={views} />}
    {(view === 'features' || adding) && (
      <FeaturesTab items={items} cur={cur} style={style} bg={bg} header={views} hidden={view !== 'features'} stateOf={stateOf} onBusy={setAdding} undoBar={undoBar} onDelete={it => remove([it])} onDeleteAll={removeFolder}
        onOpen={it => setCurId(it.id)} onEdit={it => { setCurId(it.id); setView('screenshots'); }} onDone={f => setState(f, 'done')}
        onAdded={(it, added = true) => setItems(all => all.map(x => (x.id === it.id ? { ...x, added: added ? it.title.trim() : undefined } : x)))} />
    )}
    <div hidden={view !== 'screenshots'} className="grid min-h-screen lg:h-screen lg:grid-cols-[260px_minmax(0,1fr)_330px]">
      <aside className="border-b bg-card p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <h1 className="mb-4 text-lg font-bold">Screenshot cards</h1>
        {views}
        <CapturePanel onCapture={addCapture} stateOf={stateOf} onState={setState} has={(widget, t) => items.some(it => it.widget === widget && it.tab === t)} />
        {folders.length > 0 && (
          <nav className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-1" aria-label="Library">
            <h2 className="mb-1 font-semibold">Library</h2>
            {folders.map(f => (
              <button key={f} aria-current={!!cur && folderOf(cur) === f} onClick={() => setCurId(items.find(it => folderOf(it) === f)?.id)}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted aria-[current=true]:bg-secondary aria-[current=true]:font-medium">
                <span className="min-w-0"><span className="block truncate">{f}</span><span className="block text-xs font-normal text-muted-foreground">{STATES[stateOf(f)!]}</span></span>
                <span className="text-muted-foreground">{items.filter(it => folderOf(it) === f).length}</span>
              </button>
            ))}
            <p className="mt-1 text-sm text-muted-foreground">Saved on this computer.</p>
          </nav>
        )}
        <div className="mt-8 grid gap-3">
          <h2 className="font-semibold">Or use your own</h2>
          <Button variant="outline" startIcon={<UploadIcon />} onClick={() => file.current?.click()}>Add screenshots</Button>
          <p className="text-sm text-muted-foreground">Ctrl+V and drag and drop work anywhere on this page.</p>
        </div>
        <input ref={file} type="file" accept="image/*" multiple hidden aria-label="Add screenshots"
          onChange={e => { addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </aside>

      <main className={`${cur ? "" : "lg:col-span-2"} flex min-w-0 flex-col gap-4 p-5 lg:overflow-y-auto ${over ? 'ring-4 ring-primary ring-inset' : ''}`}>
        <p role="status" className="text-sm font-medium text-destructive empty:hidden">{msg}</p>
        {undoBar}
        {cur ? (
          <canvas ref={out} className="block h-auto w-full rounded-md" width={W} height={H} role="img" aria-label="Finished image preview" />
        ) : (
          <div className="grid aspect-[3750/1963] place-content-center justify-items-center gap-2 rounded-lg bg-cover p-6 text-center text-white" style={{ backgroundImage: 'url(/bg.png)' }}>
            <p className="text-2xl font-bold">Your cards appear here</p>
            <p>Capture a widget&apos;s settings, or paste a screenshot.</p>
          </div>
        )}

        {cur && folder.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{folderOf(cur)}</h2>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-sm">{STATES[stateOf(folderOf(cur))!]}</span>
              <Button className="ml-auto" size="sm" variant="secondary" onClick={toggleDone}>{stateOf(folderOf(cur)) === 'done' ? 'Move back to draft' : 'Mark as done'}</Button>
            </div>
            <div className="flex flex-wrap gap-3">
              {folder.map((it, i) => (
                <div className="relative" key={it.id}>
                  <button aria-pressed={it === cur} onClick={() => setCurId(it.id)}
                    className="w-28 rounded-lg border bg-card p-1.5 text-sm hover:border-primary aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary">
                    <img src={it.shots[0].thumbUrl} alt="" className="h-16 w-full object-contain" />
                    <span className="block truncate">{i + 1}. {it.tab || 'No name'}</span>
                  </button>
                  <button aria-label={`Remove ${it.tab || 'screenshot'}`} onClick={() => remove([it])}
                    className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border bg-card text-xs hover:text-destructive"><X size={12} /></button>
                </div>
              ))}
            </div>
            {folder.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={!bg} startIcon={<DownloadIcon />} onClick={saveAll}>Download all</Button>
                <Button variant="outline" startIcon={<SparklesIcon />} onClick={() => write(folder.filter(it => !it.title))}
                  disabled={written.length === folder.length}>Write missing copy</Button>
                <Button variant="outline" disabled={!written.length} startIcon={<CopyIcon />} onClick={() => copyAll(written)}>Copy all text</Button>
                <Button variant="ghost" className="ml-auto text-destructive" startIcon={<X />} onClick={removeFolder}>Remove all {folder.length}</Button>
              </div>
            )}
          </>
        )}

        {cur && (
          <section className="grid gap-3 rounded-lg border bg-card p-4" aria-label="Landing page copy">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">{index + 1}. {cur.tab || 'No name'}</h2>
              <span role="status" className="text-sm text-muted-foreground">{note}</span>
              <Button size="sm" variant="ghost" disabled={!cur.title && !cur.description} startIcon={<CopyIcon />} onClick={() => copyAll([cur])}>Copy both</Button>
              <Button size="sm" variant="secondary" startIcon={<SparklesIcon />} onClick={() => write([cur])}>
                {cur.title ? 'Rewrite' : 'Write copy'}
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input aria-label="Short title" placeholder="Buttons people want to press." value={cur.title} onChange={e => patch({ title: e.target.value })} />
              </div>
              <Button size="sm" variant="outline" disabled={!cur.title} startIcon={<CopyIcon />} onClick={() => copy(cur.title, 'Title')}>Copy title</Button>
            </div>
            <textarea aria-label="Description" rows={3} value={cur.description} onChange={e => patch({ description: e.target.value })}
              placeholder="Two or three short sentences about what the reader gains."
              className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            <Button className="justify-self-end" size="sm" variant="outline" disabled={!cur.description} startIcon={<CopyIcon />} onClick={() => copy(cur.description, 'Description')}>Copy description</Button>
          </section>
        )}
      </main>

      {cur && (
        <aside className="grid content-start gap-6 border-t bg-card p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l">
          <div className="grid gap-2">
            <label htmlFor="tab" className="font-semibold">Tab name</label>
            <Input id="tab" ref={tab} placeholder="colors, header, job card" autoComplete="off" value={cur.tab}
              onChange={e => patch({ tab: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') save(cur); }} />
            <p className="text-sm wrap-anywhere text-muted-foreground">{fileName(cur)}</p>
            <Button disabled={!bg} startIcon={<DownloadIcon />} onClick={() => save(cur)}>Download WebP</Button>
            {cur.shots.map((s, i) => (
              <Button key={s.url} variant="outline" startIcon={<EditIcon />} onClick={() => setEditing(i)}>
                {paired ? `Edit ${i ? 'right' : 'left'} screenshot` : 'Edit screenshot'}
              </Button>
            ))}
          </div>
          <div className="grid gap-2">
            <label htmlFor="folder" className="font-semibold">Library folder</label>
            <Input id="folder" key={cur.id + cur.widget} list="folders" autoComplete="off" placeholder="My screenshots" defaultValue={cur.widget}
              onBlur={e => { const widget = e.target.value.trim(); if (widget !== cur.widget) patch({ widget: widget === 'My screenshots' ? '' : widget }); }}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <datalist id="folders">{folders.map(f => <option key={f} value={f} />)}</datalist>
          </div>

          {!paired && (
            <div className="grid gap-2">
              <h2 className="font-semibold">Cards</h2>
              <Tabs value={cur.mode} onValueChange={v => patch({ mode: v as Mode })}>
                <TabsList aria-label="Cards" className="w-full">
                  {MODES.map(([mode, label]) => <TabsTrigger key={mode} value={mode} className="flex-1">{label}</TabsTrigger>)}
                </TabsList>
              </Tabs>
              {cur.mode === 'auto' && (
                <p className="text-sm text-muted-foreground">{isSplit(cur) ? `Long screenshot, so it is split into ${cur.cuts.length + 1} cards.` : 'Short enough for one card.'}</p>
              )}
            </div>
          )}
          {isSplit(cur) && (
            <div className="grid gap-2">
              <h2 className="font-semibold">Number of cards</h2>
              <Tabs value={String(cur.cuts.length + 1)} onValueChange={v => patch({ cuts: suggestCuts(cur.shots[0], Number(v)) })}>
                <TabsList aria-label="Number of cards" className="w-full">
                  {['2', '3', '4'].map(n => <TabsTrigger key={n} value={n} className="flex-1">{n}</TabsTrigger>)}
                </TabsList>
              </Tabs>
            </div>
          )}
          {(paired || next?.shots.length === 1) && (
            <Button variant="outline" startIcon={paired ? <ScissorsIcon /> : <ColumnsIcon />} onClick={togglePair}>
              {paired ? 'Separate these screenshots' : 'Put next one beside this'}
            </Button>
          )}
          {isSplit(cur) && <CutEditor shot={cur.shots[0]} cuts={cur.cuts} onChange={cuts => patch({ cuts })} />}

          <Accordion type="single" collapsible>
            <AccordionItem value="style">
              <AccordionTrigger>Style and file name</AccordionTrigger>
              <AccordionContent>
                <div className="grid gap-5">
                  <div className="grid gap-2">
                    <label htmlFor="prefix">File name start</label>
                    <Input id="prefix" autoComplete="off" value={cur.prefix} onChange={e => patch({ prefix: e.target.value })} />
                  </div>
                  {SLIDERS.map(([key, label, min, max]) => (
                    <div className="grid gap-3" key={key}>
                      <div className="flex justify-between"><span>{label}</span><span>{style[key]} px</span></div>
                      <Slider min={min} max={max} value={[style[key]]} thumbLabels={[label]} tooltip="never" onValueChange={([v]) => changeStyle({ ...style, [key]: v })} />
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={() => changeStyle(DEFAULTS)}>Reset style</Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </aside>
      )}
      {cur && editing !== undefined && cur.shots[editing] && (
        <ImageEditor shot={cur.shots[editing]} name={cur.tab || 'screenshot'} onApply={applyEdit} onClose={() => setEditing(undefined)} />
      )}
    </div>
  </>);
}
