'use client';

import { useEffect, useRef, useState } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/glint/accordion';
import { Button } from '@/components/glint/button';
import { Input } from '@/components/glint/input';
import { Slider } from '@/components/glint/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/glint/tabs';
import { ColumnsIcon, CopyIcon, DownloadIcon, ScissorsIcon, SparklesIcon, UploadIcon, X } from '@/icons/icon';
import { api } from '@/lib/api';
import { DEFAULTS, H, W, copyText, download, draw, fileName, hasName, isSplit, loadItem, newItem, prefixFor, tabFromFile, type Item, type Mode, type Style } from '@/lib/cards';
import CapturePanel from './CapturePanel';
import CutEditor from './CutEditor';

const MODES: [Mode, string][] = [['auto', 'Auto'], ['one', 'One'], ['two', 'Split']];
const SLIDERS = [
  ['radius', 'Corner rounding', 0, 150],
  ['margin', 'Space around cards', 40, 500],
  ['gap', 'Space between cards', 20, 500],
  ['pad', 'Padding inside cards', 0, 200],
] as const;

/** Pasted screenshots have no settings text, so Claude reads a smaller copy of the image instead. */
function smallPng(src: HTMLCanvasElement) {
  const k = Math.min(1, 1500 / Math.max(src.width, src.height));
  const c = Object.assign(document.createElement('canvas'), { width: src.width * k, height: src.height * k });
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export default function Page() {
  const [items, setItems] = useState<Item[]>([]);
  const [curId, setCurId] = useState<number>();
  const [style, setStyle] = useState<Style>(DEFAULTS);
  const [bg, setBg] = useState<HTMLImageElement>();
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [over, setOver] = useState(false);
  const [writing, setWriting] = useState<number[]>([]);
  const prefix = useRef('linked-in-page-jobs-'); // file name start for the next pasted screenshot
  const out = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const tab = useRef<HTMLInputElement>(null);

  const index = items.findIndex(it => it.id === curId);
  const cur = items[index] as Item | undefined;
  const next = items[index + 1] as Item | undefined;
  const paired = cur?.shots.length === 2;

  const patch = (p: Partial<Item>, id = curId) => setItems(list => list.map(it => (it.id === id ? { ...it, ...p } : it)));
  const changeStyle = (s: Style) => {
    setStyle(s);
    try { localStorage.cardStyle = JSON.stringify(s); } catch {}
  };

  async function addFiles(files: File[]) {
    setMsg('');
    for (const f of files) {
      if (!f.type.startsWith('image/')) { setMsg(`${f.name} is not an image, so it was skipped.`); continue; }
      try {
        const it = await loadItem(f, { prefix: prefix.current, tab: tabFromFile(f.name) });
        setItems(list => [...list, it]);
        setCurId(it.id);
      } catch { setMsg(`${f.name} could not be opened.`); }
    }
  }

  async function addCapture({ image, ...d }: { image: string; text: string; tab: string; widget: string }) {
    const blob = await (await fetch(image)).blob();
    prefix.current = prefixFor(d.widget);
    const it = await loadItem(blob, { ...d, prefix: prefix.current });
    setItems(list => [...list, it]);
    setCurId(it.id);
  }

  async function writeCopy(list: Item[]) {
    const blank = list.find(it => !hasName(it));
    if (blank) { setCurId(blank.id); setMsg('Type the tab name first so the copy knows what it is about.'); return; }
    setMsg('');
    setWriting(list.map(it => it.id));
    // Two at a time: each one starts its own Claude process.
    const queue = [...list];
    await Promise.all([0, 1].map(async () => {
      for (let it = queue.shift(); it; it = queue.shift()) {
        const { id, widget, tab, text, prefix, shots } = it;
        try {
          patch(await api<{ title: string; description: string }>('copy', {
            tab, text, widget: widget || prefix.replace(/-/g, ' ').trim(), image: text ? undefined : smallPng(shots[0].canvas),
          }), id);
        } catch (e) { setMsg((e as Error).message); }
        setWriting(w => w.filter(x => x !== id));
      }
    }));
  }

  async function copyAll(list: Item[]) {
    try {
      await navigator.clipboard.writeText(list.map(it => copyText(it, items.indexOf(it) + 1)).join('\n\n'));
      setNote('Copied');
      setTimeout(() => setNote(''), 2000);
    } catch { setMsg('The browser blocked copying. Select the text and copy it by hand.'); }
  }

  useEffect(() => {
    try { setStyle({ ...DEFAULTS, ...JSON.parse(localStorage.cardStyle ?? '{}') }); } catch {}
    const img = new Image();
    img.onload = () => setBg(img);
    img.onerror = () => setMsg('The blue background (public/bg.png) could not be loaded.');
    img.src = '/bg.png';

    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])];
      if (f.length) { e.preventDefault(); addFiles(f); }
    };
    const dragover = (e: DragEvent) => { e.preventDefault(); setOver(true); };
    const dragleave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); addFiles([...(e.dataTransfer?.files ?? [])]); };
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

  useEffect(() => {
    if (!cur || !bg) return;
    const id = requestAnimationFrame(() => draw(cur, out.current!, bg, style));
    return () => cancelAnimationFrame(id);
  }, [cur, bg, style]);

    async function save(it: Item) {
    if (!bg) return false;
    if (!hasName(it)) {
      setCurId(it.id);
      setMsg('Type the tab name first. It becomes the last part of the file name.');
      tab.current?.focus();
      return false;
    }
    const ok = await download(it, bg, style);
    setMsg(ok ? '' : 'This browser cannot save WebP. Open this page in Chrome or Edge.');
    return ok;
  }

  async function saveAll() {
    const blank = items.find(it => !hasName(it));
    if (blank) { save(blank); return; }
    const names = items.map(it => fileName(it));
    const dup = names.find((n, i) => names.indexOf(n) !== i);
    if (dup) { setMsg(`Two images are both named ${dup}. Rename one first.`); return; }
    for (const it of items) {
      if (!(await save(it))) return;
      await new Promise(r => setTimeout(r, 300)); // browsers drop downloads fired back to back
    }
  }

  function remove(it: Item) {
    const i = items.indexOf(it);
    setItems(items.filter(x => x !== it));
    if (it === cur) setCurId((items[i + 1] ?? items[i - 1])?.id);
  }

  function togglePair() {
    if (!cur) return;
    const list = [...items];
    if (paired) list.splice(index, 1, { ...cur, shots: [cur.shots[0]] }, newItem(cur.shots[1], { prefix: cur.prefix }));
    else if (next) list.splice(index, 2, { ...cur, shots: [cur.shots[0], next.shots[0]] });
    setItems(list);
  }

  const written = items.filter(it => it.title);

  return (
    <div className="grid min-h-screen lg:h-screen lg:grid-cols-[260px_minmax(0,1fr)_330px]">
      <aside className="border-b bg-card p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <h1 className="mb-6 text-lg font-bold">Screenshot cards</h1>
        <CapturePanel onCapture={addCapture} onError={setMsg} />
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
        {cur ? (
          <canvas ref={out} className="block h-auto w-full rounded-md" width={W} height={H} role="img" aria-label="Finished image preview" />
        ) : (
          <div className="grid aspect-[3750/1963] place-content-center justify-items-center gap-2 rounded-lg bg-cover p-6 text-center text-white" style={{ backgroundImage: 'url(/bg.png)' }}>
            <p className="text-2xl font-bold">Your cards appear here</p>
            <p>Capture a widget&apos;s settings, or paste a screenshot.</p>
          </div>
        )}

        {items.length > 0 && (
          <>
            <div className="flex flex-wrap gap-3">
              {items.map((it, i) => (
                <div className="relative" key={it.id}>
                  <button aria-pressed={it === cur} onClick={() => setCurId(it.id)}
                    className="w-28 rounded-lg border bg-card p-1.5 text-sm hover:border-primary aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary">
                    <img src={it.shots[0].url} alt="" className="h-16 w-full object-contain" />
                    <span className="block truncate">{i + 1}. {it.tab || 'No name'}</span>
                  </button>
                  <button aria-label={`Remove ${it.tab || 'screenshot'}`} onClick={() => remove(it)}
                    className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border bg-card text-xs hover:text-destructive"><X size={12} /></button>
                </div>
              ))}
            </div>
            {items.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={!bg} startIcon={<DownloadIcon />} onClick={saveAll}>Download all</Button>
                <Button variant="outline" loading={writing.length > 0} startIcon={<SparklesIcon />} onClick={() => writeCopy(items.filter(it => !it.title))}
                  disabled={written.length === items.length}>Write missing copy</Button>
                <Button variant="outline" disabled={!written.length} startIcon={<CopyIcon />} onClick={() => copyAll(written)}>Copy all text</Button>
              </div>
            )}
          </>
        )}

        {cur && (
          <section className="grid gap-3 rounded-lg border bg-card p-4" aria-label="Landing page copy">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">{index + 1}. {cur.tab || 'No name'}</h2>
              <span role="status" className="text-sm text-muted-foreground">{note}</span>
              <Button size="sm" variant="ghost" disabled={!cur.title && !cur.description} startIcon={<CopyIcon />} onClick={() => copyAll([cur])}>Copy</Button>
              <Button size="sm" variant="secondary" loading={writing.includes(cur.id)} disabled={writing.length > 0} startIcon={<SparklesIcon />} onClick={() => writeCopy([cur])}>
                {cur.title ? 'Rewrite' : 'Write copy'}
              </Button>
            </div>
            <Input aria-label="Short title" placeholder="Buttons people want to press." value={cur.title} onChange={e => patch({ title: e.target.value })} />
            <textarea aria-label="Description" rows={3} value={cur.description} onChange={e => patch({ description: e.target.value })}
              placeholder="Two or three short sentences about what the reader gains."
              className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm" />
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
                <p className="text-sm text-muted-foreground">{isSplit(cur) ? 'Long screenshot, so it is split in two.' : 'Short enough for one card.'}</p>
              )}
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
                    <Input id="prefix" autoComplete="off" value={cur.prefix} onChange={e => { prefix.current = e.target.value; patch({ prefix: e.target.value }); }} />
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
    </div>
  );
}
